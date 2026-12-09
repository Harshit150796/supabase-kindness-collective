-- Premium messages (founder request, Dec 9, 2026): "make the inbox very premium, with emoji, the person's
-- name, clear messages, time, date and all such features, like GoFundMe, Snapchat and WhatsApp", and a
-- Messages button in the header.
--
-- The house rules stay: conversations are still tied to fundraisers (supporters and organizers, plus the
-- CouponDonation team thread), browsers only read, and every write goes through the send-message function
-- after the server's moderation. What this adds:
--   * replies that quote an earlier message, edits within 15 minutes, delete for everyone, and one
--     reaction per person per message (an emoji from the site's own list, message-rules.ts);
--   * a sealed history of edited and deleted text that only admins read (Admin > Messages), so removing
--     your words never hides them from the safety team;
--   * per-person pin, mute (no email for that conversation) and archive, kept on conversation_reads;
--   * my_inbox(): the signed-in person's conversations with names, photos, previews, unread counts and
--     when the other side last read, and my_unread_count() for the header.

-- ---------------------------------------------------------------- messages
ALTER TABLE public.messages
  ADD COLUMN IF NOT EXISTS reply_to_id uuid REFERENCES public.messages(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS edited_at timestamptz,
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz,
  -- { "<user id>": "<emoji>" }: one reaction per person; changed only through svc_set_reaction.
  ADD COLUMN IF NOT EXISTS reactions jsonb NOT NULL DEFAULT '{}'::jsonb;

-- Earlier text of edited and deleted messages. No browser access at all; send-message writes it with the
-- service role and admins read it through admin_conversation_thread (audited). It goes with its
-- conversation when purge_removed_conversations deletes one.
CREATE TABLE IF NOT EXISTS public.message_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id uuid NOT NULL REFERENCES public.messages(id) ON DELETE CASCADE,
  conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('edit', 'delete')),
  previous_body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS message_history_message_idx ON public.message_history (message_id, created_at);
CREATE INDEX IF NOT EXISTS message_history_sender_idx ON public.message_history (sender_id, created_at);
REVOKE ALL ON public.message_history FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.message_history TO service_role;
ALTER TABLE public.message_history ENABLE ROW LEVEL SECURITY;

-- One reaction per person per message, set or cleared in one statement (two people reacting at once never
-- lose each other's). Service role only: send-message has already checked who may react.
CREATE OR REPLACE FUNCTION public.svc_set_reaction(_mid uuid, _uid uuid, _emoji text)
RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE public.messages
     SET reactions = CASE WHEN _emoji IS NULL THEN reactions - _uid::text
                          ELSE reactions || jsonb_build_object(_uid::text, _emoji) END
   WHERE id = _mid
  RETURNING reactions
$$;
REVOKE ALL ON FUNCTION public.svc_set_reaction(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.svc_set_reaction(uuid, uuid, text) TO service_role;

-- ---------------------------------------------------------------- per-person conversation settings
ALTER TABLE public.conversation_reads
  ADD COLUMN IF NOT EXISTS pinned boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS muted boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS archived boolean NOT NULL DEFAULT false;

-- ---------------------------------------------------------------- the inbox
-- A person in a conversation, as the other side sees them: the shown name (display name or a short form
-- of the real name), the photo, and the username only for a public profile. Nothing else.
CREATE OR REPLACE FUNCTION public.message_person(_uid uuid, _viewer uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE WHEN _uid = public.team_inbox_id()
    THEN jsonb_build_object('id', _uid, 'name', 'CouponDonation team', 'team', true)
    ELSE coalesce((
      SELECT jsonb_build_object(
        'id', p.user_id,
        'name', public.profile_public_name(p.display_name, p.full_name),
        'avatar_url', p.avatar_url,
        'username', CASE WHEN p.profile_visibility = 'public' AND NOT p.profile_hidden
                          AND NOT public.is_blocked_pair(_viewer, p.user_id) THEN p.username END)
      FROM public.profiles p WHERE p.user_id = _uid),
      jsonb_build_object('id', _uid, 'name', 'CouponDonation member')) END
$$;
REVOKE ALL ON FUNCTION public.message_person(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.message_person(uuid, uuid) TO service_role;

-- The signed-in person's conversations (the ones they are part of; an admin's own inbox no longer lists
-- every conversation on the site, which is what Admin > Messages is for, with its audit log).
CREATE OR REPLACE FUNCTION public.my_inbox()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE me uuid := auth.uid(); rows jsonb;
BEGIN
  IF me IS NULL THEN RETURN '[]'::jsonb; END IF;
  WITH c AS (
    SELECT c.id, c.kind, c.status, c.supporter_id, c.fundraiser_id, c.last_message_at, c.created_at,
           f.title, f.unique_slug, f.status AS f_status, f.user_id AS owner_id,
           (c.supporter_id = me) AS i_support,
           r.last_read_at, coalesce(r.pinned, false) AS pinned, coalesce(r.muted, false) AS muted,
           coalesce(r.archived, false) AS archived
      FROM public.conversations c
      JOIN public.fundraisers f ON f.id = c.fundraiser_id
      LEFT JOIN public.conversation_reads r ON r.conversation_id = c.id AND r.user_id = me
     WHERE c.status <> 'removed'
       AND (c.supporter_id = me OR public.is_fundraiser_team(c.fundraiser_id, me))
     ORDER BY c.last_message_at DESC
     LIMIT 300)
  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'id', c.id, 'kind', c.kind, 'status', c.status, 'role', CASE WHEN c.i_support THEN 'supporter' ELSE 'organizer' END,
    'last_message_at', c.last_message_at, 'created_at', c.created_at,
    'fundraiser', public.fundraiser_card(c.fundraiser_id) || jsonb_build_object('status', c.f_status),
    'other', CASE WHEN c.kind = 'team' THEN public.message_person(public.team_inbox_id(), me)
                  WHEN c.i_support THEN public.message_person(c.owner_id, me)
                  ELSE public.message_person(c.supporter_id, me) END,
    -- Everyone who can write here, so each message shows who sent it (co-organizers included).
    'people', (SELECT jsonb_object_agg(u.uid::text, public.message_person(u.uid, me)) FROM (
                 SELECT c.supporter_id AS uid
                 UNION SELECT c.owner_id
                 UNION SELECT t.user_id FROM public.fundraiser_team t
                  WHERE t.fundraiser_id = c.fundraiser_id AND t.status = 'accepted' AND t.user_id IS NOT NULL) u),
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

-- The header's number: conversations with a message from someone else since the person last read them
-- (archived ones left out, like WhatsApp).
CREATE OR REPLACE FUNCTION public.my_unread_count()
RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT count(*)::integer FROM public.conversations c
    LEFT JOIN public.conversation_reads r ON r.conversation_id = c.id AND r.user_id = auth.uid()
   WHERE auth.uid() IS NOT NULL AND c.status <> 'removed'
     AND (c.supporter_id = auth.uid() OR public.is_fundraiser_team(c.fundraiser_id, auth.uid()))
     AND NOT coalesce(r.archived, false)
     AND EXISTS (SELECT 1 FROM public.messages m
                  WHERE m.conversation_id = c.id AND m.status <> 'removed' AND m.deleted_at IS NULL
                    AND m.sender_id <> auth.uid() AND m.created_at > coalesce(r.last_read_at, '-infinity'::timestamptz))
$$;
REVOKE ALL ON FUNCTION public.my_unread_count() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_unread_count() TO authenticated, service_role;

-- ---------------------------------------------------------------- admin view
-- Same as before (20261103212333), plus replies, edits, deletions, reactions and the sealed history, so
-- the safety team always sees what was said even after the sender changed or deleted it.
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
    'side', CASE WHEN c.kind = 'team' AND NOT public.is_fundraiser_team(c.fundraiser_id, m.sender_id) THEN 'team'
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
    'fundraiser', jsonb_build_object('id', f.id, 'title', f.title, 'unique_slug', f.unique_slug),
    'supporter', public.admin_person(c.supporter_id), 'organizer', public.admin_person(f.user_id),
    'messages', msgs);
END $$;
REVOKE ALL ON FUNCTION public.admin_conversation_thread(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_conversation_thread(uuid) TO authenticated, service_role;
