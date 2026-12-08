-- Site emails through Zoho CPaaS (founder decision, Dec 8, 2026; _shared/mailer.ts).
-- Every site email (sign-in codes, "you're live", welcome, receipts, organizer notes, team alerts, team-written
-- emails) goes out through Zoho CPaaS (formerly ZeptoMail) from the same @coupondonation.com addresses while the
-- ZEPTOMAIL_TOKEN secret is set; Resend sends anything CPaaS can't take. The newsletter and outreach stay on Resend.
-- Resend's log never sees CPaaS emails, so each is written to email_log as it goes out:
--  provider     'resend' (default, from Resend's log) or 'cpaas'
--  provider_id  CPaaS's request id
-- CPaaS doesn't report delivery to us yet, so its emails stay 'sent' (not "waiting"); open tracking is off.

ALTER TABLE public.email_log
  ADD COLUMN IF NOT EXISTS provider text NOT NULL DEFAULT 'resend' CHECK (provider IN ('resend', 'cpaas')),
  ADD COLUMN IF NOT EXISTS provider_id text;
CREATE UNIQUE INDEX IF NOT EXISTS email_log_provider_id_idx ON public.email_log (provider_id) WHERE provider <> 'resend' AND provider_id IS NOT NULL;

-- The list: same as 20261123100000, plus each row's provider and a CPaaS count; CPaaS emails aren't "waiting".
CREATE OR REPLACE FUNCTION public.admin_email_log(_search text DEFAULT '', _category text DEFAULT 'all', _status text DEFAULT 'all',
  _user uuid DEFAULT NULL, _fundraiser uuid DEFAULT NULL, _limit int DEFAULT 25, _offset int DEFAULT 0, _topic text DEFAULT 'all', _days int DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE rows jsonb; n bigint; totals jsonb; pat text := public.like_pattern(_search); people uuid[]; owner_email text;
BEGIN
  IF NOT public.is_admin_staff(auth.uid()) THEN RAISE EXCEPTION 'Staff access required'; END IF;
  IF _category NOT IN ('all', 'site', 'team', 'outreach', 'not_outreach') THEN RAISE EXCEPTION 'Invalid category'; END IF;
  IF _status NOT IN ('all', 'delivered', 'opened', 'not_opened', 'problem', 'pending') THEN RAISE EXCEPTION 'Invalid status'; END IF;
  IF _topic NOT IN ('all', 'account', 'donor', 'family', 'fundraiser', 'messages', 'team', 'alerts', 'outreach', 'other') THEN RAISE EXCEPTION 'Invalid topic'; END IF;
  IF _fundraiser IS NOT NULL THEN
    SELECT array_agg(DISTINCT u) INTO people FROM (
      SELECT f.user_id u FROM public.fundraisers f WHERE f.id = _fundraiser
      UNION SELECT t.user_id FROM public.fundraiser_team t WHERE t.fundraiser_id = _fundraiser AND t.status = 'accepted' AND t.user_id IS NOT NULL) x;
    SELECT lower(btrim(p.email)) INTO owner_email FROM public.fundraisers f JOIN public.profiles p ON p.user_id = f.user_id WHERE f.id = _fundraiser;
  END IF;
  WITH e AS (
    SELECT e.* FROM public.email_log e
    WHERE (_category = 'all' OR e.category = _category OR (_category = 'not_outreach' AND e.category <> 'outreach'))
      AND (_topic = 'all' OR e.topic = _topic)
      AND (_days IS NULL OR e.sent_at >= now() - make_interval(days => greatest(_days, 1)))
      AND (_user IS NULL OR e.to_user_id = _user)
      AND (_fundraiser IS NULL OR e.fundraiser_id = _fundraiser OR e.to_user_id = ANY (people) OR lower(e.to_email) = owner_email)
      AND (coalesce(btrim(_search), '') = '' OR e.to_email ILIKE pat OR coalesce(e.subject, '') ILIKE pat OR coalesce(e.from_email, '') ILIKE pat)),
  s AS (
    SELECT * FROM e WHERE _status = 'all'
       OR (_status = 'delivered' AND e.last_event IN ('delivered', 'opened', 'clicked'))
       OR (_status = 'opened' AND e.last_event IN ('opened', 'clicked'))
       OR (_status = 'not_opened' AND e.last_event = 'delivered' AND coalesce(e.opens_tracked, false))
       OR (_status = 'problem' AND e.last_event IN ('bounced', 'complained', 'suppressed', 'failed', 'canceled'))
       OR (_status = 'pending' AND e.provider = 'resend' AND (e.last_event IS NULL OR e.last_event IN ('queued', 'scheduled', 'sent', 'delivery_delayed'))))
  SELECT (SELECT count(*) FROM s),
    jsonb_build_object(
      'sent', (SELECT count(*) FROM e),
      'delivered', (SELECT count(*) FROM e WHERE last_event IN ('delivered', 'opened', 'clicked')),
      'opened', (SELECT count(*) FROM e WHERE last_event IN ('opened', 'clicked')),
      'tracked', (SELECT count(*) FROM e WHERE last_event IN ('delivered', 'opened', 'clicked') AND coalesce(opens_tracked, false)),
      'problem', (SELECT count(*) FROM e WHERE last_event IN ('bounced', 'complained', 'suppressed', 'failed', 'canceled')),
      'cpaas', (SELECT count(*) FROM e WHERE provider = 'cpaas')),
    coalesce((SELECT jsonb_agg(jsonb_build_object(
        'id', x.id, 'sent_at', x.sent_at, 'to_email', x.to_email, 'to', public.admin_person(x.to_user_id), 'from_email', x.from_email,
        'subject', x.subject, 'category', x.category, 'topic', x.topic, 'last_event', x.last_event,
        'delivered_at', x.delivered_at, 'opened_at', x.opened_at, 'clicked_at', x.clicked_at, 'problem_at', x.problem_at,
        'opens_tracked', coalesce(x.opens_tracked, false), 'has_content', (x.content_state = 'saved' OR x.body IS NOT NULL), 'provider', x.provider,
        'fundraiser', CASE WHEN x.fundraiser_id IS NOT NULL THEN (SELECT jsonb_build_object('id', f.id, 'title', f.title) FROM public.fundraisers f WHERE f.id = x.fundraiser_id) END,
        'sent_by', public.admin_person(x.sent_by), 'body', x.body) ORDER BY x.sent_at DESC)
      FROM (SELECT * FROM s ORDER BY sent_at DESC, id LIMIT least(greatest(_limit, 1), 100) OFFSET greatest(_offset, 0)) x), '[]'::jsonb)
  INTO n, totals, rows;
  RETURN jsonb_build_object('rows', rows, 'total', n, 'totals', totals,
    'synced_at', (SELECT last_run_at FROM public.email_log_sync WHERE id = 1),
    'history_complete', (SELECT backfill_done FROM public.email_log_sync WHERE id = 1),
    'oldest', (SELECT min(sent_at) FROM public.email_log),
    'opens_since', (SELECT min(opened_at) FROM public.email_log WHERE category <> 'outreach'),
    'open_tracking', (SELECT open_tracking FROM public.email_log_sync WHERE id = 1),
    'open_tracking_checked_at', (SELECT open_tracking_checked_at FROM public.email_log_sync WHERE id = 1));
END $$;
REVOKE ALL ON FUNCTION public.admin_email_log(text, text, text, uuid, uuid, int, int, text, int) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_email_log(text, text, text, uuid, uuid, int, int, text, int) TO authenticated, service_role;
