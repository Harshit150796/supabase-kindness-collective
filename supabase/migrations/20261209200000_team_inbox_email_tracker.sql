-- Team inbox, messages to many people, saved messages, and the full email tracker (founder request,
-- Dec 9, 2026): "I should be able to see what email is sent to whom, when and all those details …
-- keep the message option in the admin portal easy to use with some pre messages … its own clipboard to
-- keep sending the same message again and again like a promotion to everyone … everyone receives an email
-- saying they received a new message with the link to the messages portal".
--
-- Founder's choices (Dec 9, 2026): the team picks the audience on each send (organizers, donors or
-- everyone); the email is the short notice with a link (not the message itself); emails written in the
-- Zoho mailboxes reach the log through a Zoho rule that BCCs every sent email to a logging address.
--
-- What this adds:
--   * team threads for a person, not tied to a fundraiser (member_id), so donors and anyone else can hear
--     from the team; organizers still get the team in their fundraiser's thread;
--   * team_read_at, team_message_templates (saved messages), team_broadcasts, messages.broadcast_id;
--   * staff functions for the team inbox, sending to many, saved messages and history;
--   * email_log: Zoho mailbox copies (provider 'zoho', cc, attachments, verified), the email's fundraiser
--     worked out from the automatic email that sent it, a richer admin_email_log (snippet, mailbox filter,
--     a person's whole history with a summary), and admin_email_view (fast, audited, no function call).

-- ---------------------------------------------------------------- email_log: Zoho mailbox copies
-- "CouponDonation Support <support@coupondonation.com>" -> "support@coupondonation.com".
CREATE OR REPLACE FUNCTION public.email_address(_s text)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT nullif(lower(btrim(coalesce(substring(_s from '<\s*([^<>\s]+)\s*>'), _s, ''))), '')
$$;

ALTER TABLE public.email_log DROP CONSTRAINT IF EXISTS email_log_provider_check;
ALTER TABLE public.email_log ADD CONSTRAINT email_log_provider_check CHECK (provider IN ('resend', 'cpaas', 'zoho'));
ALTER TABLE public.email_log
  ADD COLUMN IF NOT EXISTS cc_emails text,
  -- [{filename, content_type, size}]: what was attached. The files themselves are not kept.
  ADD COLUMN IF NOT EXISTS attachments jsonb,
  -- Zoho copies: whether the receiving server confirmed coupondonation.com really sent it (DMARC/DKIM pass).
  ADD COLUMN IF NOT EXISTS verified boolean;
CREATE INDEX IF NOT EXISTS account_emails_resend_idx ON public.account_emails (resend_id) WHERE resend_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS email_log_from_idx ON public.email_log (public.email_address(from_email), sent_at DESC);

-- Received mail from our own addresses that admin-dispatch has already looked at (so each is fetched once),
-- and whether it was a sent copy it logged. Server only.
CREATE TABLE IF NOT EXISTS public.email_sent_copies (
  resend_id text PRIMARY KEY,
  logged boolean NOT NULL DEFAULT false,
  seen_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON public.email_sent_copies FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.email_sent_copies TO service_role;
ALTER TABLE public.email_sent_copies ENABLE ROW LEVEL SECURITY;


-- The fundraiser an email is about: its own column, or the automatic email that sent it (organizer emails
-- carry the fundraiser or the gift; donor receipts carry the gift).
CREATE OR REPLACE FUNCTION public.email_log_fundraiser(_fid uuid, _resend_id text, _provider text, _provider_id text)
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT coalesce(_fid, (
    SELECT coalesce((SELECT f.id FROM public.fundraisers f WHERE f.id = a.source_id),
                    (SELECT d.fundraiser_id FROM public.donations d WHERE d.id = a.source_id))
      FROM public.account_emails a
     WHERE a.resend_id IS NOT NULL
       AND (a.resend_id = _resend_id OR (_provider = 'cpaas' AND a.resend_id = 'cpaas:' || _provider_id))
     LIMIT 1))
$$;
REVOKE ALL ON FUNCTION public.email_log_fundraiser(uuid, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.email_log_fundraiser(uuid, text, text, text) TO service_role;

-- The list (Admin > Emails, a fundraiser's Contact & emails, a person's history). Same as 20261208140000 plus:
-- _to (one address's whole history), _from (one sending mailbox), each row's snippet, cc, attachments,
-- provider and fundraiser, the mailboxes seen lately (for the filter), and a summary of the person.
DROP FUNCTION IF EXISTS public.admin_email_log(text, text, text, uuid, uuid, int, int, text, int);
CREATE OR REPLACE FUNCTION public.admin_email_log(_search text DEFAULT '', _category text DEFAULT 'all', _status text DEFAULT 'all',
  _user uuid DEFAULT NULL, _fundraiser uuid DEFAULT NULL, _limit int DEFAULT 25, _offset int DEFAULT 0, _topic text DEFAULT 'all', _days int DEFAULT NULL,
  _to text DEFAULT NULL, _from text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE rows jsonb; n bigint; totals jsonb; pat text := public.like_pattern(_search); people uuid[]; owner_email text;
  to_addr text := public.email_address(_to); from_addr text := public.email_address(_from); contact jsonb; who uuid;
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
      AND (to_addr IS NULL OR lower(e.to_email) = to_addr)
      AND (from_addr IS NULL OR public.email_address(e.from_email) = from_addr)
      AND (_fundraiser IS NULL OR e.fundraiser_id = _fundraiser OR e.to_user_id = ANY (people) OR lower(e.to_email) = owner_email)
      AND (coalesce(btrim(_search), '') = '' OR e.to_email ILIKE pat OR coalesce(e.subject, '') ILIKE pat OR coalesce(e.from_email, '') ILIKE pat
           OR coalesce(e.cc_emails, '') ILIKE pat OR coalesce(e.body, '') ILIKE pat OR coalesce(e.content_text, '') ILIKE pat)),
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
      'cpaas', (SELECT count(*) FROM e WHERE provider = 'cpaas'),
      'zoho', (SELECT count(*) FROM e WHERE provider = 'zoho')),
    coalesce((SELECT jsonb_agg(jsonb_build_object(
        'id', x.id, 'sent_at', x.sent_at, 'to_email', x.to_email, 'to', public.admin_person(x.to_user_id), 'from_email', x.from_email,
        'from_address', public.email_address(x.from_email), 'cc', x.cc_emails,
        'subject', x.subject, 'category', x.category, 'topic', x.topic, 'last_event', x.last_event,
        'delivered_at', x.delivered_at, 'opened_at', x.opened_at, 'clicked_at', x.clicked_at, 'problem_at', x.problem_at,
        'opens_tracked', coalesce(x.opens_tracked, false), 'has_content', (x.content_state = 'saved' OR x.body IS NOT NULL), 'provider', x.provider,
        'verified', x.verified, 'attachments', coalesce(jsonb_array_length(x.attachments), 0),
        'snippet', left(btrim(regexp_replace(coalesce(nullif(x.body, ''), x.content_text, ''), '\s+', ' ', 'g')), 180),
        'fundraiser', (SELECT jsonb_build_object('id', f.id, 'title', f.title) FROM public.fundraisers f
                        WHERE f.id = public.email_log_fundraiser(x.fundraiser_id, x.resend_id, x.provider, x.provider_id)),
        'sent_by', public.admin_person(x.sent_by), 'body', x.body) ORDER BY x.sent_at DESC)
      FROM (SELECT * FROM s ORDER BY sent_at DESC, id LIMIT least(greatest(_limit, 1), 100) OFFSET greatest(_offset, 0)) x), '[]'::jsonb)
  INTO n, totals, rows;

  -- One person's (or one address's) history gets a summary card.
  IF _user IS NOT NULL OR to_addr IS NOT NULL THEN
    who := coalesce(_user, (SELECT p.user_id FROM public.profiles p WHERE lower(btrim(p.email)) = to_addr LIMIT 1));
    SELECT jsonb_build_object(
      'person', public.admin_person(who),
      'email', coalesce(to_addr, (SELECT lower(btrim(p.email)) FROM public.profiles p WHERE p.user_id = who)),
      'total', count(*), 'first_at', min(e.sent_at), 'last_at', max(e.sent_at),
      'opened', count(*) FILTER (WHERE e.last_event IN ('opened', 'clicked')),
      'problem', count(*) FILTER (WHERE e.last_event IN ('bounced', 'complained', 'suppressed', 'failed', 'canceled')),
      'from_team', count(*) FILTER (WHERE e.category = 'team'),
      'replies', (SELECT count(*) FROM public.email_inbox i WHERE (who IS NOT NULL AND i.from_user_id = who)
                    OR lower(i.from_email) = coalesce(to_addr, (SELECT lower(btrim(p.email)) FROM public.profiles p WHERE p.user_id = who))),
      'fundraisers', coalesce((SELECT jsonb_agg(jsonb_build_object('id', f.id, 'title', f.title, 'status', f.status) ORDER BY f.created_at DESC)
                                 FROM public.fundraisers f WHERE who IS NOT NULL AND f.user_id = who), '[]'::jsonb),
      'suppressed', EXISTS (SELECT 1 FROM public.email_suppressions x
                             WHERE x.email = coalesce(to_addr, (SELECT lower(btrim(p.email)) FROM public.profiles p WHERE p.user_id = who))))
    INTO contact
    FROM public.email_log e
    WHERE (who IS NOT NULL AND e.to_user_id = who) OR (to_addr IS NOT NULL AND lower(e.to_email) = to_addr);
  END IF;

  RETURN jsonb_build_object('rows', rows, 'total', n, 'totals', totals, 'contact', contact,
    'mailboxes', (SELECT coalesce(jsonb_agg(jsonb_build_object('address', m.address, 'count', m.n) ORDER BY m.n DESC), '[]'::jsonb) FROM (
                    SELECT public.email_address(from_email) AS address, count(*) AS n FROM public.email_log
                     WHERE sent_at > now() - interval '180 days' AND from_email IS NOT NULL GROUP BY 1 ORDER BY 2 DESC LIMIT 30) m),
    'synced_at', (SELECT last_run_at FROM public.email_log_sync WHERE id = 1),
    'history_complete', (SELECT backfill_done FROM public.email_log_sync WHERE id = 1),
    'oldest', (SELECT min(sent_at) FROM public.email_log),
    'opens_since', (SELECT min(opened_at) FROM public.email_log WHERE category <> 'outreach'),
    'open_tracking', (SELECT open_tracking FROM public.email_log_sync WHERE id = 1),
    'open_tracking_checked_at', (SELECT open_tracking_checked_at FROM public.email_log_sync WHERE id = 1));
END $$;
REVOKE ALL ON FUNCTION public.admin_email_log(text, text, text, uuid, uuid, int, int, text, int, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_email_log(text, text, text, uuid, uuid, int, int, text, int, text, text) TO authenticated, service_role;

-- One email as it went out, straight from the database (no function call, so it opens at once). Every look
-- is audited, as before. `fetchable` tells the page to ask admin-contact to fetch it from Resend (an email
-- from the last month whose copy isn't saved yet).
CREATE OR REPLACE FUNCTION public.admin_email_view(_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE e public.email_log;
BEGIN
  IF NOT public.is_admin_staff(auth.uid()) THEN RAISE EXCEPTION 'Staff access required'; END IF;
  SELECT * INTO e FROM public.email_log WHERE id = _id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Unknown email'; END IF;
  PERFORM public.log_admin_action('email.view', 'email_log', _id::text, NULL, NULL);
  RETURN jsonb_build_object(
    'html', e.content_html, 'text', e.content_text, 'reply_to', e.reply_to, 'from_email', e.from_email, 'written', e.body,
    'cc', e.cc_emails, 'attachments', coalesce(e.attachments, '[]'::jsonb), 'verified', e.verified,
    'provider', e.provider, 'provider_id', e.provider_id, 'resend_id', e.resend_id,
    'state', CASE WHEN e.content_html IS NOT NULL OR e.content_text IS NOT NULL THEN 'saved'
                  WHEN e.content_state = 'gone' OR e.sent_at < now() - interval '29 days' THEN 'gone' ELSE 'missing' END,
    'fetchable', e.content_state IS NULL AND e.resend_id IS NOT NULL AND e.sent_at > now() - interval '29 days',
    'hidden', (coalesce(e.content_html, '') || coalesce(e.content_text, '')) ~ '\[hidden\]|••••••');
END $$;
REVOKE ALL ON FUNCTION public.admin_email_view(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_email_view(uuid) TO authenticated, service_role;

-- ---------------------------------------------------------------- team threads for a person
-- A team thread is either about a fundraiser (the organizer's, as before) or with one person (member_id),
-- for donors and anyone else the team writes to. The person reads and replies in /messages like any thread.
ALTER TABLE public.conversations ALTER COLUMN fundraiser_id DROP NOT NULL;
ALTER TABLE public.conversations
  ADD COLUMN IF NOT EXISTS member_id uuid,
  -- When the team last read the thread (Admin > Messages > Team inbox shows what came in after).
  ADD COLUMN IF NOT EXISTS team_read_at timestamptz;
ALTER TABLE public.conversations DROP CONSTRAINT IF EXISTS conversations_subject_check;
ALTER TABLE public.conversations ADD CONSTRAINT conversations_subject_check CHECK (
  (fundraiser_id IS NOT NULL AND member_id IS NULL) OR (kind = 'team' AND fundraiser_id IS NULL AND member_id IS NOT NULL));
CREATE UNIQUE INDEX IF NOT EXISTS conversations_one_member_thread ON public.conversations (member_id) WHERE kind = 'team' AND fundraiser_id IS NULL;
CREATE INDEX IF NOT EXISTS conversations_team_idx ON public.conversations (last_message_at DESC) WHERE kind = 'team';

CREATE OR REPLACE FUNCTION public.can_access_conversation(_cid uuid, _uid uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.conversations c WHERE c.id = _cid
    AND ((c.status <> 'removed' AND (c.supporter_id = _uid OR c.member_id = _uid
                                     OR (c.fundraiser_id IS NOT NULL AND public.is_fundraiser_team(c.fundraiser_id, _uid))))
         OR public.has_role(_uid, 'admin')))
$$;
DROP POLICY IF EXISTS "Participants view conversations" ON public.conversations;
CREATE POLICY "Participants view conversations" ON public.conversations FOR SELECT TO authenticated
  USING ((status <> 'removed' AND (supporter_id = auth.uid() OR member_id = auth.uid()
                                   OR (fundraiser_id IS NOT NULL AND public.is_fundraiser_team(fundraiser_id, auth.uid()))))
         OR public.has_role(auth.uid(), 'admin'));

-- The signed-in person's conversations: as in 20261209170000, plus their own thread with the team.
CREATE OR REPLACE FUNCTION public.my_inbox()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE me uuid := auth.uid(); rows jsonb;
BEGIN
  IF me IS NULL THEN RETURN '[]'::jsonb; END IF;
  WITH c AS (
    SELECT c.id, c.kind, c.status, c.supporter_id, c.member_id, c.fundraiser_id, c.last_message_at, c.created_at,
           f.title, f.unique_slug, f.status AS f_status, f.user_id AS owner_id,
           (c.supporter_id = me) AS i_support, (c.member_id IS NOT NULL AND c.member_id = me) AS i_member,
           r.last_read_at, coalesce(r.pinned, false) AS pinned, coalesce(r.muted, false) AS muted,
           coalesce(r.archived, false) AS archived
      FROM public.conversations c
      LEFT JOIN public.fundraisers f ON f.id = c.fundraiser_id
      LEFT JOIN public.conversation_reads r ON r.conversation_id = c.id AND r.user_id = me
     WHERE c.status <> 'removed'
       AND (c.supporter_id = me OR c.member_id = me OR (c.fundraiser_id IS NOT NULL AND public.is_fundraiser_team(c.fundraiser_id, me)))
     ORDER BY c.last_message_at DESC
     LIMIT 300)
  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'id', c.id, 'kind', c.kind, 'status', c.status,
    'role', CASE WHEN c.i_member THEN 'member' WHEN c.i_support THEN 'supporter' ELSE 'organizer' END,
    'last_message_at', c.last_message_at, 'created_at', c.created_at,
    'fundraiser', CASE WHEN c.fundraiser_id IS NOT NULL THEN public.fundraiser_card(c.fundraiser_id) || jsonb_build_object('status', c.f_status) END,
    'other', CASE WHEN c.kind = 'team' THEN public.message_person(public.team_inbox_id(), me)
                  WHEN c.i_support THEN public.message_person(c.owner_id, me)
                  ELSE public.message_person(c.supporter_id, me) END,
    -- Everyone who can write here, so each message shows who sent it (co-organizers included).
    'people', (SELECT jsonb_object_agg(u.uid::text, public.message_person(u.uid, me)) FROM (
                 SELECT c.supporter_id AS uid
                 UNION SELECT c.owner_id
                 UNION SELECT c.member_id
                 UNION SELECT t.user_id FROM public.fundraiser_team t
                  WHERE t.fundraiser_id = c.fundraiser_id AND t.status = 'accepted' AND t.user_id IS NOT NULL) u
               WHERE u.uid IS NOT NULL),
    'last', (SELECT jsonb_build_object('id', m.id, 'sender_id', m.sender_id, 'mine', m.sender_id = me,
                      'body', CASE WHEN m.deleted_at IS NULL THEN left(m.body, 160) ELSE '' END,
                      'deleted', m.deleted_at IS NOT NULL, 'created_at', m.created_at)
               FROM public.messages m WHERE m.conversation_id = c.id AND m.status <> 'removed'
              ORDER BY m.created_at DESC LIMIT 1),
    'unread', (SELECT count(*) FROM public.messages m
                WHERE m.conversation_id = c.id AND m.status <> 'removed' AND m.deleted_at IS NULL
                  AND m.sender_id <> me AND m.created_at > coalesce(c.last_read_at, '-infinity'::timestamptz)),
    'my_read_at', c.last_read_at,
    -- When the other side last read (for "Seen"). The team reads in the admin portal, so team threads have none.
    'other_read_at', CASE WHEN c.kind = 'team' THEN NULL ELSE (
                       SELECT max(r2.last_read_at) FROM public.conversation_reads r2
                        WHERE r2.conversation_id = c.id AND r2.user_id <> me
                          AND (CASE WHEN c.i_support THEN public.is_fundraiser_team(c.fundraiser_id, r2.user_id)
                                    ELSE r2.user_id = c.supporter_id END)) END,
    'pinned', c.pinned, 'muted', c.muted, 'archived', c.archived,
    -- Why the box is closed, if it is: the conversation was closed, one person blocked the other, or the
    -- fundraiser is no longer open. send-message checks all of this again.
    'closed', CASE WHEN c.status = 'blocked' THEN 'closed'
                   WHEN c.fundraiser_id IS NULL THEN NULL
                   WHEN c.kind <> 'team' AND public.is_blocked_pair(me, CASE WHEN c.i_support THEN c.owner_id ELSE c.supporter_id END) THEN 'blocked'
                   WHEN c.kind = 'team' AND c.f_status NOT IN ('active', 'pending', 'paused', 'rejected', 'completed') THEN 'fundraiser'
                   WHEN c.kind <> 'team' AND c.f_status NOT IN ('active', 'pending') THEN 'fundraiser'
              END)
    ORDER BY c.last_message_at DESC), '[]'::jsonb)
  INTO rows FROM c;
  RETURN rows;
END $$;
REVOKE ALL ON FUNCTION public.my_inbox() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_inbox() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.my_unread_count()
RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT count(*)::integer FROM public.conversations c
    LEFT JOIN public.conversation_reads r ON r.conversation_id = c.id AND r.user_id = auth.uid()
   WHERE auth.uid() IS NOT NULL AND c.status <> 'removed'
     AND (c.supporter_id = auth.uid() OR c.member_id = auth.uid()
          OR (c.fundraiser_id IS NOT NULL AND public.is_fundraiser_team(c.fundraiser_id, auth.uid())))
     AND NOT coalesce(r.archived, false)
     AND EXISTS (SELECT 1 FROM public.messages m
                  WHERE m.conversation_id = c.id AND m.status <> 'removed' AND m.deleted_at IS NULL
                    AND m.sender_id <> auth.uid() AND m.created_at > coalesce(r.last_read_at, '-infinity'::timestamptz))
$$;
REVOKE ALL ON FUNCTION public.my_unread_count() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_unread_count() TO authenticated, service_role;

-- Admin > Messages > All conversations: as in 20261103212333, with person threads (no fundraiser) listed too.
CREATE OR REPLACE FUNCTION public.admin_list_conversations(_search text DEFAULT '', _status text DEFAULT 'all', _limit int DEFAULT 25, _offset int DEFAULT 0, _user uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE rows jsonb; n bigint; pat text := public.like_pattern(_search);
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Admin access required'; END IF;
  IF _status NOT IN ('all', 'open', 'blocked', 'removed', 'flagged', 'team') THEN RAISE EXCEPTION 'Invalid status'; END IF;
  WITH c AS (
    SELECT c.*, f.title AS fundraiser_title, f.unique_slug, coalesce(f.user_id, c.member_id) AS organizer_id,
           sp.full_name AS s_name, sp.email AS s_email, op.full_name AS o_name, op.email AS o_email
    FROM public.conversations c
    LEFT JOIN public.fundraisers f ON f.id = c.fundraiser_id
    LEFT JOIN public.profiles sp ON sp.user_id = c.supporter_id
    LEFT JOIN public.profiles op ON op.user_id = coalesce(f.user_id, c.member_id)
    WHERE (_status = 'all' OR c.status = _status OR (_status = 'team' AND c.kind = 'team')
           OR (_status = 'flagged' AND EXISTS (SELECT 1 FROM public.messages m WHERE m.conversation_id = c.id AND m.status = 'redacted')))
      AND (_user IS NULL OR c.supporter_id = _user OR c.member_id = _user OR f.user_id = _user
           OR EXISTS (SELECT 1 FROM public.fundraiser_team t WHERE t.fundraiser_id = f.id AND t.user_id = _user AND t.status = 'accepted'))
      AND (coalesce(btrim(_search), '') = ''
           OR coalesce(f.title, '') ILIKE pat OR coalesce(sp.full_name, '') ILIKE pat OR coalesce(sp.email, '') ILIKE pat
           OR coalesce(op.full_name, '') ILIKE pat OR coalesce(op.email, '') ILIKE pat OR coalesce(sp.username, '') ILIKE pat))
  SELECT (SELECT count(*) FROM c),
    coalesce((SELECT jsonb_agg(jsonb_build_object(
      'id', x.id, 'kind', x.kind, 'status', x.status, 'created_at', x.created_at, 'last_message_at', x.last_message_at,
      'removed_at', x.removed_at, 'removed_reason', x.removed_reason,
      'fundraiser', CASE WHEN x.fundraiser_id IS NOT NULL THEN jsonb_build_object('id', x.fundraiser_id, 'title', x.fundraiser_title, 'unique_slug', x.unique_slug) END,
      'supporter', public.admin_person(x.supporter_id),
      'organizer', public.admin_person(x.organizer_id),
      'message_count', (SELECT count(*) FROM public.messages m WHERE m.conversation_id = x.id),
      'flagged_count', (SELECT count(*) FROM public.messages m WHERE m.conversation_id = x.id AND m.status = 'redacted'),
      'removed_count', (SELECT count(*) FROM public.messages m WHERE m.conversation_id = x.id AND m.status = 'removed'))
      ORDER BY x.last_message_at DESC)
      FROM (SELECT * FROM c ORDER BY last_message_at DESC, id LIMIT least(greatest(_limit, 1), 100) OFFSET greatest(_offset, 0)) x), '[]'::jsonb)
  INTO n, rows;
  RETURN jsonb_build_object('rows', rows, 'total', n);
END $$;
REVOKE ALL ON FUNCTION public.admin_list_conversations(text, text, int, int, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_conversations(text, text, int, int, uuid) TO authenticated, service_role;

-- Same as 20261209170000, with person threads (no fundraiser; the person shows as "organizer").
CREATE OR REPLACE FUNCTION public.admin_conversation_thread(_cid uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE c public.conversations; f public.fundraisers; msgs jsonb;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Admin access required'; END IF;
  SELECT * INTO c FROM public.conversations WHERE id = _cid;
  IF NOT FOUND THEN RAISE EXCEPTION 'Conversation not found'; END IF;
  SELECT * INTO f FROM public.fundraisers WHERE id = c.fundraiser_id;
  PERFORM public.log_admin_action('conversation.view', 'conversations', _cid::text, NULL, NULL);
  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'id', m.id, 'sender', public.admin_person(m.sender_id),
    'side', CASE WHEN c.member_id IS NOT NULL THEN CASE WHEN m.sender_id = c.member_id THEN 'person' ELSE 'team' END
                 WHEN c.kind = 'team' AND NOT public.is_fundraiser_team(c.fundraiser_id, m.sender_id) THEN 'team'
                 WHEN m.sender_id = c.supporter_id THEN 'supporter' WHEN m.sender_id = f.user_id THEN 'organizer' ELSE 'co-organizer' END,
    'body', m.body, 'status', m.status, 'flags', to_jsonb(m.flags), 'created_at', m.created_at,
    'removed_at', m.removed_at, 'removed_reason', m.removed_reason, 'ref_label', m.ref_label,
    'reply_to_id', m.reply_to_id, 'edited_at', m.edited_at, 'deleted_at', m.deleted_at, 'reactions', m.reactions,
    'history', (SELECT coalesce(jsonb_agg(jsonb_build_object('kind', h.kind, 'previous_body', h.previous_body, 'created_at', h.created_at)
                                          ORDER BY h.created_at), '[]'::jsonb)
                  FROM public.message_history h WHERE h.message_id = m.id)) ORDER BY m.created_at), '[]'::jsonb)
  INTO msgs FROM public.messages m WHERE m.conversation_id = _cid;
  RETURN jsonb_build_object(
    'id', c.id, 'kind', c.kind, 'status', c.status, 'created_at', c.created_at, 'removed_at', c.removed_at, 'removed_reason', c.removed_reason,
    'fundraiser', CASE WHEN f.id IS NOT NULL THEN jsonb_build_object('id', f.id, 'title', f.title, 'unique_slug', f.unique_slug) END,
    'supporter', public.admin_person(c.supporter_id), 'organizer', public.admin_person(coalesce(f.user_id, c.member_id)),
    'messages', msgs);
END $$;
REVOKE ALL ON FUNCTION public.admin_conversation_thread(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_conversation_thread(uuid) TO authenticated, service_role;

-- ---------------------------------------------------------------- saved messages and messages to many
CREATE TABLE IF NOT EXISTS public.team_message_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 80),
  body text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 2000),
  pinned boolean NOT NULL DEFAULT false,
  use_count int NOT NULL DEFAULT 0,
  last_used_at timestamptz,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON public.team_message_templates FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.team_message_templates TO service_role;
ALTER TABLE public.team_message_templates ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.team_broadcasts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sent_by uuid NOT NULL,
  audience text NOT NULL CHECK (audience IN ('organizers', 'donors', 'everyone')),
  body text NOT NULL,
  template_id uuid REFERENCES public.team_message_templates(id) ON DELETE SET NULL,
  recipients int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON public.team_broadcasts FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.team_broadcasts TO service_role;
ALTER TABLE public.team_broadcasts ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS broadcast_id uuid REFERENCES public.team_broadcasts(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS messages_broadcast_idx ON public.messages (broadcast_id) WHERE broadcast_id IS NOT NULL;

-- Starter saved messages (the team edits or deletes them in Admin > Messages). {first_name} and {fundraiser}
-- are filled in for each person.
INSERT INTO public.team_message_templates (title, body, pinned)
SELECT t.title, t.body, t.pinned FROM (VALUES
  ('Welcome', E'Hi {first_name}, welcome to CouponDonation! If you have any question about giving or about starting a fundraiser, reply here and a person on our team will answer.', true),
  ('Checking in', E'Hi {first_name}, just checking in from the CouponDonation team. Is there anything we can help with? Reply here and we''ll get back to you within one working day.', true),
  ('Share your fundraiser', E'Hi {first_name}, the first gifts usually come from people who know you. Try texting your fundraiser link to five people today, one at a time. Want help with the words? Reply here.', false),
  ('Add a photo', E'Hi {first_name}, fundraisers with a clear photo get more gifts. You can add one from your fundraiser dashboard. Reply here if you''d like a hand.', false),
  ('Post an update', E'Hi {first_name}, a short update brings people back to “{fundraiser}”. Two or three lines about how things are going is plenty.', false),
  ('Thank you for giving', E'Hi {first_name}, thank you for giving through CouponDonation. Your gift becomes coupons the family can use for what they need. Reply here anytime.', false),
  ('Holiday Giving Drive', E'Hi {first_name}, our Holiday Giving Drive is on until January 15: donate $10 and stand a chance to win a real gold coin, a $1,000 gift or a $500 gift card. Prizes and terms are on coupondonation.com.', false)
) AS t(title, body, pinned)
WHERE NOT EXISTS (SELECT 1 FROM public.team_message_templates);

CREATE OR REPLACE FUNCTION public.admin_message_templates()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.is_admin_staff(auth.uid()) THEN RAISE EXCEPTION 'Staff access required'; END IF;
  RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('id', t.id, 'title', t.title, 'body', t.body, 'pinned', t.pinned, 'use_count', t.use_count,
                                                       'last_used_at', t.last_used_at, 'updated_at', t.updated_at, 'created_by', public.admin_person(t.created_by))
                                    ORDER BY t.pinned DESC, t.last_used_at DESC NULLS LAST, t.title)
                     FROM public.team_message_templates t), '[]'::jsonb);
END $$;
REVOKE ALL ON FUNCTION public.admin_message_templates() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_message_templates() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.admin_save_message_template(_id uuid, _title text, _body text, _pinned boolean DEFAULT false)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE out_id uuid; before jsonb;
BEGIN
  IF NOT public.is_admin_staff(auth.uid()) THEN RAISE EXCEPTION 'Staff access required'; END IF;
  IF char_length(btrim(coalesce(_title, ''))) NOT BETWEEN 1 AND 80 THEN RAISE EXCEPTION 'Give it a name of up to 80 characters'; END IF;
  IF char_length(btrim(coalesce(_body, ''))) NOT BETWEEN 1 AND 2000 THEN RAISE EXCEPTION 'Write the message (up to 2,000 characters)'; END IF;
  IF _id IS NULL THEN
    INSERT INTO public.team_message_templates (title, body, pinned, created_by) VALUES (btrim(_title), btrim(_body), coalesce(_pinned, false), auth.uid())
    RETURNING id INTO out_id;
  ELSE
    SELECT jsonb_build_object('title', title, 'body', body, 'pinned', pinned) INTO before FROM public.team_message_templates WHERE id = _id;
    IF before IS NULL THEN RAISE EXCEPTION 'Saved message not found'; END IF;
    UPDATE public.team_message_templates SET title = btrim(_title), body = btrim(_body), pinned = coalesce(_pinned, false), updated_at = now()
     WHERE id = _id RETURNING id INTO out_id;
  END IF;
  PERFORM public.log_admin_action('message_template.save', 'team_message_templates', out_id::text, before,
                                  jsonb_build_object('title', btrim(_title), 'body', btrim(_body), 'pinned', coalesce(_pinned, false)));
  RETURN out_id;
END $$;
REVOKE ALL ON FUNCTION public.admin_save_message_template(uuid, text, text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_save_message_template(uuid, text, text, boolean) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.admin_delete_message_template(_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE before jsonb;
BEGIN
  IF NOT public.is_admin_staff(auth.uid()) THEN RAISE EXCEPTION 'Staff access required'; END IF;
  SELECT jsonb_build_object('title', title, 'body', body) INTO before FROM public.team_message_templates WHERE id = _id;
  IF before IS NULL THEN RETURN; END IF;
  DELETE FROM public.team_message_templates WHERE id = _id;
  PERFORM public.log_admin_action('message_template.delete', 'team_message_templates', _id::text, before, NULL);
END $$;
REVOKE ALL ON FUNCTION public.admin_delete_message_template(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_delete_message_template(uuid) TO authenticated, service_role;

-- A saved message was used (it moves up the list). Server only: admin-contact calls it after sending.
CREATE OR REPLACE FUNCTION public.svc_use_message_template(_id uuid)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE public.team_message_templates SET use_count = use_count + 1, last_used_at = now() WHERE id = _id
$$;
REVOKE ALL ON FUNCTION public.svc_use_message_template(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.svc_use_message_template(uuid) TO service_role;

-- Whose thread a person's team messages go to: their newest fundraiser that is still around, or none
-- (then their own thread with the team).
CREATE OR REPLACE FUNCTION public.team_thread_fundraiser(_uid uuid)
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT f.id FROM public.fundraisers f
   WHERE f.user_id = _uid AND NOT coalesce(f.is_example, false) AND f.status IN ('active', 'pending', 'paused', 'completed')
   ORDER BY (f.status = 'active') DESC, f.created_at DESC LIMIT 1
$$;
REVOKE ALL ON FUNCTION public.team_thread_fundraiser(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.team_thread_fundraiser(uuid) TO service_role;

-- Who a message to many reaches. Team members and people whose messaging the team turned off are left out.
CREATE OR REPLACE FUNCTION public.team_audience(_audience text)
RETURNS TABLE (user_id uuid) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT DISTINCT p.user_id FROM public.profiles p
   WHERE NOT ('messaging' = ANY (coalesce(p.restrictions, '{}'::text[])))
     AND NOT EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = p.user_id AND r.role::text IN ('admin', 'staff', 'viewer'))
     AND (
       (_audience IN ('organizers', 'everyone') AND public.team_thread_fundraiser(p.user_id) IS NOT NULL)
       OR (_audience IN ('donors', 'everyone') AND EXISTS (SELECT 1 FROM public.donations d WHERE d.donor_id = p.user_id AND d.status = 'completed'))
       OR (_audience = 'everyone' AND coalesce(btrim(p.email), '') <> ''))
$$;
REVOKE ALL ON FUNCTION public.team_audience(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.team_audience(text) TO service_role;

CREATE OR REPLACE FUNCTION public.admin_team_audience()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.is_admin_staff(auth.uid()) THEN RAISE EXCEPTION 'Staff access required'; END IF;
  RETURN jsonb_build_object(
    'organizers', (SELECT count(*) FROM public.team_audience('organizers')),
    'donors', (SELECT count(*) FROM public.team_audience('donors')),
    'everyone', (SELECT count(*) FROM public.team_audience('everyone')));
END $$;
REVOKE ALL ON FUNCTION public.admin_team_audience() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_team_audience() TO authenticated, service_role;

-- One team message: into a given team thread, a fundraiser's team thread, or a person's (created when
-- needed). {first_name} and {fundraiser} are filled in. The person gets the usual "new message" email
-- notice (kind team_message, or team_broadcast for a message to many), unless they muted the thread.
-- Service role only: admin-contact has already checked that the sender is staff.
CREATE OR REPLACE FUNCTION public.svc_team_post(_sender uuid, _body text, _conversation uuid DEFAULT NULL, _fundraiser uuid DEFAULT NULL,
  _member uuid DEFAULT NULL, _broadcast uuid DEFAULT NULL, _notify boolean DEFAULT true, _delay_minutes int DEFAULT 0)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE c public.conversations; fid uuid := _fundraiser; mid uuid := _member; person uuid; title text; first text; txt text; msg public.messages;
BEGIN
  IF char_length(btrim(coalesce(_body, ''))) = 0 THEN RAISE EXCEPTION 'Write a message'; END IF;
  IF _conversation IS NOT NULL THEN
    SELECT * INTO c FROM public.conversations WHERE id = _conversation AND kind = 'team';
    IF NOT FOUND THEN RAISE EXCEPTION 'Conversation not found'; END IF;
  ELSE
    -- A person with an open fundraiser hears from the team in that fundraiser's thread.
    IF fid IS NULL AND mid IS NOT NULL THEN fid := public.team_thread_fundraiser(mid); IF fid IS NOT NULL THEN mid := NULL; END IF; END IF;
    IF fid IS NULL AND mid IS NULL THEN RAISE EXCEPTION 'Choose who to write to'; END IF;
    IF fid IS NOT NULL THEN
      SELECT * INTO c FROM public.conversations WHERE fundraiser_id = fid AND kind = 'team';
      IF NOT FOUND THEN
        BEGIN
          INSERT INTO public.conversations (fundraiser_id, supporter_id, kind) VALUES (fid, public.team_inbox_id(), 'team') RETURNING * INTO c;
        EXCEPTION WHEN unique_violation THEN
          SELECT * INTO c FROM public.conversations WHERE fundraiser_id = fid AND kind = 'team';
        END;
      END IF;
    ELSE
      SELECT * INTO c FROM public.conversations WHERE member_id = mid AND kind = 'team' AND fundraiser_id IS NULL;
      IF NOT FOUND THEN
        BEGIN
          INSERT INTO public.conversations (fundraiser_id, supporter_id, kind, member_id) VALUES (NULL, public.team_inbox_id(), 'team', mid) RETURNING * INTO c;
        EXCEPTION WHEN unique_violation THEN
          SELECT * INTO c FROM public.conversations WHERE member_id = mid AND kind = 'team' AND fundraiser_id IS NULL;
        END;
      END IF;
    END IF;
  END IF;
  IF c.status = 'removed' THEN RAISE EXCEPTION 'This conversation was removed'; END IF;

  SELECT f.user_id, f.title INTO person, title FROM public.fundraisers f WHERE f.id = c.fundraiser_id;
  person := coalesce(c.member_id, person);
  SELECT nullif(split_part(btrim(coalesce(nullif(btrim(p.full_name), ''), p.display_name, '')), ' ', 1), '') INTO first
    FROM public.profiles p WHERE p.user_id = person;
  txt := replace(replace(btrim(_body), '{first_name}', coalesce(first, 'there')), '{fundraiser}', coalesce(title, 'your fundraiser'));

  INSERT INTO public.messages (conversation_id, sender_id, body, flags, status, broadcast_id)
  VALUES (c.id, _sender, left(txt, 4000), '{}'::text[], 'delivered', _broadcast) RETURNING * INTO msg;
  UPDATE public.conversations SET last_message_at = msg.created_at, team_read_at = msg.created_at,
         status = CASE WHEN status = 'blocked' THEN 'open' ELSE status END
   WHERE id = c.id;

  IF _notify AND person IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM public.conversation_reads r WHERE r.conversation_id = c.id AND r.user_id = person AND r.muted) THEN
    UPDATE public.notification_queue SET scheduled_for = now() + make_interval(mins => greatest(_delay_minutes, 0)),
           kind = CASE WHEN _broadcast IS NOT NULL THEN 'team_broadcast' ELSE kind END
     WHERE recipient_user_id = person AND ref_id = c.id AND sent_at IS NULL;
    IF NOT FOUND THEN
      INSERT INTO public.notification_queue (recipient_user_id, kind, ref_id, fundraiser_id, scheduled_for)
      VALUES (person, CASE WHEN _broadcast IS NOT NULL THEN 'team_broadcast' ELSE 'team_message' END, c.id, c.fundraiser_id,
              now() + make_interval(mins => greatest(_delay_minutes, 0)));
    END IF;
  END IF;
  RETURN jsonb_build_object('conversation_id', c.id, 'message_id', msg.id, 'person', person, 'created_at', msg.created_at);
END $$;
REVOKE ALL ON FUNCTION public.svc_team_post(uuid, text, uuid, uuid, uuid, uuid, boolean, int) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.svc_team_post(uuid, text, uuid, uuid, uuid, uuid, boolean, int) TO service_role;

-- One message to many people, each in their own thread with the team, each with the email notice.
CREATE OR REPLACE FUNCTION public.svc_team_broadcast(_sender uuid, _audience text, _body text, _template uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE b uuid; u uuid; n int := 0;
BEGIN
  IF _audience NOT IN ('organizers', 'donors', 'everyone') THEN RAISE EXCEPTION 'Choose who gets it'; END IF;
  IF char_length(btrim(coalesce(_body, ''))) NOT BETWEEN 1 AND 2000 THEN RAISE EXCEPTION 'Write the message (up to 2,000 characters)'; END IF;
  IF (SELECT count(*) FROM public.team_audience(_audience)) > 5000 THEN RAISE EXCEPTION 'That is more than 5,000 people; ask for a bigger send'; END IF;
  INSERT INTO public.team_broadcasts (sent_by, audience, body, template_id) VALUES (_sender, _audience, btrim(_body), _template) RETURNING id INTO b;
  FOR u IN SELECT a.user_id FROM public.team_audience(_audience) a LOOP
    PERFORM public.svc_team_post(_sender, _body, NULL, NULL, u, b, true, 0);
    n := n + 1;
  END LOOP;
  UPDATE public.team_broadcasts SET recipients = n WHERE id = b;
  IF _template IS NOT NULL THEN
    UPDATE public.team_message_templates SET use_count = use_count + 1, last_used_at = now() WHERE id = _template;
  END IF;
  RETURN jsonb_build_object('broadcast_id', b, 'recipients', n);
END $$;
REVOKE ALL ON FUNCTION public.svc_team_broadcast(uuid, text, text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.svc_team_broadcast(uuid, text, text, uuid) TO service_role;

-- Messages to many, newest first, with how many people have read and answered each.
CREATE OR REPLACE FUNCTION public.admin_team_broadcasts(_limit int DEFAULT 20)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.is_admin_staff(auth.uid()) THEN RAISE EXCEPTION 'Staff access required'; END IF;
  RETURN coalesce((SELECT jsonb_agg(x.j ORDER BY x.created_at DESC) FROM (
    SELECT b.created_at, jsonb_build_object('id', b.id, 'created_at', b.created_at, 'audience', b.audience, 'body', b.body, 'recipients', b.recipients,
      'sent_by', public.admin_person(b.sent_by),
      'read', (SELECT count(*) FROM public.messages m JOIN public.conversations c ON c.id = m.conversation_id
                 LEFT JOIN public.fundraisers f ON f.id = c.fundraiser_id
                WHERE m.broadcast_id = b.id AND EXISTS (SELECT 1 FROM public.conversation_reads r WHERE r.conversation_id = c.id
                                                          AND r.user_id = coalesce(c.member_id, f.user_id) AND r.last_read_at >= m.created_at)),
      'replied', (SELECT count(*) FROM public.messages m JOIN public.conversations c ON c.id = m.conversation_id
                   LEFT JOIN public.fundraisers f ON f.id = c.fundraiser_id
                  WHERE m.broadcast_id = b.id AND EXISTS (SELECT 1 FROM public.messages r WHERE r.conversation_id = c.id
                                                            AND r.sender_id = coalesce(c.member_id, f.user_id) AND r.created_at > m.created_at))) AS j
    FROM public.team_broadcasts b ORDER BY b.created_at DESC LIMIT least(greatest(_limit, 1), 100)) x), '[]'::jsonb);
END $$;
REVOKE ALL ON FUNCTION public.admin_team_broadcasts(int) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_team_broadcasts(int) TO authenticated, service_role;

-- ---------------------------------------------------------------- the team inbox
-- A message in a team thread is from the team when its sender isn't the person (or their fundraiser's team).
CREATE OR REPLACE FUNCTION public.team_message_from_team(_member uuid, _fid uuid, _sender uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE WHEN _member IS NOT NULL THEN _sender <> _member ELSE NOT public.is_fundraiser_team(_fid, _sender) END
$$;
REVOKE ALL ON FUNCTION public.team_message_from_team(uuid, uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.team_message_from_team(uuid, uuid, uuid) TO service_role;

-- Every team thread (organizers about their fundraiser, and people), newest first, with what came in since
-- the team last read it. _filter: all | waiting (their message is the last one) | unread.
CREATE OR REPLACE FUNCTION public.admin_team_inbox(_filter text DEFAULT 'all', _search text DEFAULT '', _limit int DEFAULT 50, _offset int DEFAULT 0)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE rows jsonb; n bigint; counts jsonb; pat text := public.like_pattern(_search);
BEGIN
  IF NOT public.is_admin_staff(auth.uid()) THEN RAISE EXCEPTION 'Staff access required'; END IF;
  IF _filter NOT IN ('all', 'waiting', 'unread') THEN RAISE EXCEPTION 'Invalid filter'; END IF;
  WITH t AS (
    SELECT c.id, c.status, c.fundraiser_id, c.member_id, c.last_message_at, c.team_read_at, c.created_at,
           coalesce(c.member_id, f.user_id) AS person_id, f.title, f.unique_slug, f.status AS f_status,
           lm.id AS last_id, lm.body AS last_body, lm.deleted_at AS last_deleted, lm.created_at AS last_at, lm.sender_id AS last_sender,
           (lm.id IS NOT NULL AND NOT public.team_message_from_team(c.member_id, c.fundraiser_id, lm.sender_id)) AS waiting,
           (SELECT count(*) FROM public.messages m WHERE m.conversation_id = c.id AND m.status <> 'removed' AND m.deleted_at IS NULL
               AND m.created_at > coalesce(c.team_read_at, '-infinity'::timestamptz)
               AND NOT public.team_message_from_team(c.member_id, c.fundraiser_id, m.sender_id)) AS unread
      FROM public.conversations c
      LEFT JOIN public.fundraisers f ON f.id = c.fundraiser_id
      LEFT JOIN LATERAL (SELECT m.* FROM public.messages m WHERE m.conversation_id = c.id AND m.status <> 'removed'
                          ORDER BY m.created_at DESC LIMIT 1) lm ON true
      LEFT JOIN public.profiles p ON p.user_id = coalesce(c.member_id, f.user_id)
     WHERE c.kind = 'team' AND c.status <> 'removed'
       AND (coalesce(btrim(_search), '') = '' OR coalesce(f.title, '') ILIKE pat OR coalesce(p.full_name, '') ILIKE pat
            OR coalesce(p.display_name, '') ILIKE pat OR coalesce(p.email, '') ILIKE pat)),
  s AS (SELECT * FROM t WHERE _filter = 'all' OR (_filter = 'waiting' AND t.waiting) OR (_filter = 'unread' AND t.unread > 0))
  SELECT (SELECT count(*) FROM s),
    jsonb_build_object('all', (SELECT count(*) FROM t), 'waiting', (SELECT count(*) FROM t WHERE waiting), 'unread', (SELECT count(*) FROM t WHERE unread > 0)),
    coalesce((SELECT jsonb_agg(jsonb_build_object(
      'id', x.id, 'status', x.status, 'last_message_at', x.last_message_at, 'team_read_at', x.team_read_at,
      'person', public.admin_person(x.person_id),
      'avatar_url', (SELECT p.avatar_url FROM public.profiles p WHERE p.user_id = x.person_id),
      'fundraiser', CASE WHEN x.fundraiser_id IS NOT NULL THEN jsonb_build_object('id', x.fundraiser_id, 'title', x.title, 'unique_slug', x.unique_slug, 'status', x.f_status) END,
      'last', CASE WHEN x.last_id IS NOT NULL THEN jsonb_build_object('body', CASE WHEN x.last_deleted IS NULL THEN left(x.last_body, 160) ELSE '' END,
                     'deleted', x.last_deleted IS NOT NULL, 'created_at', x.last_at, 'from_team', NOT x.waiting) END,
      'waiting', x.waiting, 'unread', x.unread) ORDER BY x.last_message_at DESC)
      FROM (SELECT * FROM s ORDER BY last_message_at DESC, id LIMIT least(greatest(_limit, 1), 100) OFFSET greatest(_offset, 0)) x), '[]'::jsonb)
  INTO n, counts, rows;
  RETURN jsonb_build_object('rows', rows, 'total', n, 'counts', counts);
END $$;
REVOKE ALL ON FUNCTION public.admin_team_inbox(text, text, int, int) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_team_inbox(text, text, int, int) TO authenticated, service_role;

-- One team thread for the team (its own conversation, so reading it isn't an audited look into someone
-- else's). Opening it marks it read for the team.
CREATE OR REPLACE FUNCTION public.admin_team_thread(_cid uuid, _mark_read boolean DEFAULT true)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE c public.conversations; f public.fundraisers; person uuid; msgs jsonb;
BEGIN
  IF NOT public.is_admin_staff(auth.uid()) THEN RAISE EXCEPTION 'Staff access required'; END IF;
  SELECT * INTO c FROM public.conversations WHERE id = _cid AND kind = 'team' AND status <> 'removed';
  IF NOT FOUND THEN RAISE EXCEPTION 'Conversation not found'; END IF;
  SELECT * INTO f FROM public.fundraisers WHERE id = c.fundraiser_id;
  person := coalesce(c.member_id, f.user_id);
  IF _mark_read THEN UPDATE public.conversations SET team_read_at = now() WHERE id = _cid; END IF;
  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'id', m.id, 'body', CASE WHEN m.deleted_at IS NULL THEN m.body ELSE '' END, 'created_at', m.created_at, 'status', m.status,
    'from_team', public.team_message_from_team(c.member_id, c.fundraiser_id, m.sender_id),
    'sender', public.admin_person(m.sender_id), 'edited_at', m.edited_at, 'deleted_at', m.deleted_at,
    'reactions', m.reactions, 'reply_to_id', m.reply_to_id, 'broadcast_id', m.broadcast_id) ORDER BY m.created_at), '[]'::jsonb)
  INTO msgs FROM (SELECT * FROM public.messages WHERE conversation_id = _cid AND status <> 'removed' ORDER BY created_at DESC LIMIT 300) m;
  RETURN jsonb_build_object('id', c.id, 'status', c.status, 'created_at', c.created_at,
    'person', public.admin_person(person),
    'avatar_url', (SELECT p.avatar_url FROM public.profiles p WHERE p.user_id = person),
    'fundraiser', CASE WHEN f.id IS NOT NULL THEN jsonb_build_object('id', f.id, 'title', f.title, 'unique_slug', f.unique_slug, 'status', f.status) END,
    'person_read_at', (SELECT r.last_read_at FROM public.conversation_reads r WHERE r.conversation_id = c.id AND r.user_id = person),
    'muted', coalesce((SELECT r.muted FROM public.conversation_reads r WHERE r.conversation_id = c.id AND r.user_id = person), false),
    'email_notices', coalesce((SELECT mp.email_notifications FROM public.messaging_preferences mp WHERE mp.user_id = person), true),
    'messages', msgs);
END $$;
REVOKE ALL ON FUNCTION public.admin_team_thread(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_team_thread(uuid, boolean) TO authenticated, service_role;

-- Where the team writes to one person: their fundraiser's team thread (if they run one) or their own, and
-- whether it exists yet (Admin > Messages opened from someone's email history or a search).
CREATE OR REPLACE FUNCTION public.admin_team_thread_for(_uid uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE fid uuid; cid uuid;
BEGIN
  IF NOT public.is_admin_staff(auth.uid()) THEN RAISE EXCEPTION 'Staff access required'; END IF;
  fid := public.team_thread_fundraiser(_uid);
  SELECT c.id INTO cid FROM public.conversations c
   WHERE c.kind = 'team' AND c.status <> 'removed'
     AND ((fid IS NOT NULL AND c.fundraiser_id = fid) OR (fid IS NULL AND c.fundraiser_id IS NULL AND c.member_id = _uid))
   LIMIT 1;
  RETURN jsonb_build_object('conversation_id', cid, 'person', public.admin_person(_uid),
    'avatar_url', (SELECT p.avatar_url FROM public.profiles p WHERE p.user_id = _uid),
    'fundraiser', (SELECT jsonb_build_object('id', f.id, 'title', f.title, 'unique_slug', f.unique_slug, 'status', f.status) FROM public.fundraisers f WHERE f.id = fid));
END $$;
REVOKE ALL ON FUNCTION public.admin_team_thread_for(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_team_thread_for(uuid) TO authenticated, service_role;

-- A team member looking a person up to write to them (Admin > Messages > New message).
CREATE OR REPLACE FUNCTION public.admin_find_people(_search text, _limit int DEFAULT 8)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE pat text := public.like_pattern(_search);
BEGIN
  IF NOT public.is_admin_staff(auth.uid()) THEN RAISE EXCEPTION 'Staff access required'; END IF;
  IF char_length(btrim(coalesce(_search, ''))) < 2 THEN RETURN '[]'::jsonb; END IF;
  RETURN coalesce((SELECT jsonb_agg(x.j) FROM (
    SELECT jsonb_build_object('user_id', p.user_id, 'name', coalesce(nullif(btrim(p.full_name), ''), p.display_name), 'email', p.email,
             'avatar_url', p.avatar_url, 'fundraiser', (SELECT jsonb_build_object('id', f.id, 'title', f.title) FROM public.fundraisers f
                                                        WHERE f.id = public.team_thread_fundraiser(p.user_id))) AS j
      FROM public.profiles p
     WHERE p.full_name ILIKE pat OR p.display_name ILIKE pat OR p.email ILIKE pat OR p.username ILIKE pat
     ORDER BY p.full_name NULLS LAST LIMIT least(greatest(_limit, 1), 20)) x), '[]'::jsonb);
END $$;
REVOKE ALL ON FUNCTION public.admin_find_people(text, int) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_find_people(text, int) TO authenticated, service_role;
