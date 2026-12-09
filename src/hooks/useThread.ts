import { useCallback, useEffect, useRef, useState } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { callFn } from '@/lib/serverActions';
import type { ThreadMessage } from '@/lib/messaging';

const COLUMNS = 'id,conversation_id,sender_id,body,flags,status,created_at,ref_label,reply_to_id,edited_at,deleted_at,reactions';
// Before the premium-messages migration reaches a database, the old columns still load.
const OLD_COLUMNS = 'id,conversation_id,sender_id,body,flags,status,created_at,ref_label';
const PAGE = 200;
const TYPING_SHOWN_MS = 4500;
const TYPING_SEND_EVERY_MS = 2500;

type Result<T> = { data?: T; error?: string; blocked?: boolean };

// Conversations already seen in this visit open at once from here, then refresh (Dec 9, 2026: "messages should
// open fast and smooth"). Hovering a conversation in the list fills it ahead of the click.
const seen = new Map<string, ThreadMessage[]>();
let preferred = COLUMNS;
async function firstPage(cid: string): Promise<ThreadMessage[] | null> {
  const run = (cols: string) => supabase.from('messages').select(cols).eq('conversation_id', cid).order('created_at', { ascending: false }).limit(PAGE);
  let { data, error } = await run(preferred);
  if (error && preferred === COLUMNS) { preferred = OLD_COLUMNS; ({ data, error } = await run(OLD_COLUMNS)); }
  return error ? null : ((data ?? []) as unknown as ThreadMessage[]).reverse();
}
const warming = new Set<string>();
/** Loads a conversation before it's opened (once; safe to call on every hover). */
export function prefetchThread(cid: string) {
  if (seen.has(cid) || warming.has(cid)) return;
  warming.add(cid);
  void firstPage(cid).then((rows) => { if (rows && !seen.has(cid)) seen.set(cid, rows); }).finally(() => warming.delete(cid));
}

const byTime = (a: ThreadMessage, b: ThreadMessage) => Date.parse(a.created_at) - Date.parse(b.created_at) || a.id.localeCompare(b.id);
function merge(list: ThreadMessage[], incoming: ThreadMessage[]): ThreadMessage[] {
  // A message that arrives over realtime before the send call answers replaces its "Sending…" copy.
  const arrived = new Set(incoming.map((m) => `${m.sender_id}\u0000${m.body}`));
  const map = new Map(list.filter((m) => !(m.pending === 'sending' && arrived.has(`${m.sender_id}\u0000${m.body}`))).map((m) => [m.id, m]));
  for (const m of incoming) map.set(m.id, { ...map.get(m.id), ...m, pending: undefined });
  return [...map.values()].filter((m) => m.status !== 'removed').sort(byTime);
}

/**
 * One conversation: its messages (realtime inserts and changes: edits, deletions, reactions), the people
 * actions (send with an optional reply, edit, delete, react; all through send-message, which moderates),
 * and the live bits that never touch the database: who is in the conversation right now, who is typing,
 * and when the other side read it (Supabase Realtime presence and broadcast on a channel named after the
 * conversation's id, which only its people know).
 */
export function useThread(cid: string | null, me: string | undefined) {
  const [messages, setMessages] = useState<ThreadMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [hasEarlier, setHasEarlier] = useState(false);
  const [othersHere, setOthersHere] = useState(false);
  const [typing, setTyping] = useState<string | null>(null);
  const [liveReadAt, setLiveReadAt] = useState<string | null>(null);
  const live = useRef<RealtimeChannel | null>(null);
  const typingTimer = useRef<number>();
  const lastTypingSent = useRef(0);
  const columns = useRef(COLUMNS);

  useEffect(() => { if (cid && !loading) seen.set(cid, messages.filter((m) => !m.pending)); }, [cid, messages, loading]);

  const fetchPage = useCallback(async (before?: string) => {
    if (!cid) return [] as ThreadMessage[];
    const run = (cols: string) => {
      let q = supabase.from('messages').select(cols).eq('conversation_id', cid).order('created_at', { ascending: false }).limit(PAGE);
      if (before) q = q.lt('created_at', before);
      return q;
    };
    let { data, error } = await run(columns.current);
    if (error && columns.current === COLUMNS) { columns.current = OLD_COLUMNS; ({ data, error } = await run(OLD_COLUMNS)); }
    const rows = ((data ?? []) as unknown as ThreadMessage[]).reverse();
    setHasEarlier(rows.length === PAGE);
    return rows;
  }, [cid]);

  // Load the conversation (from memory first when it was seen before) and listen for changes to it.
  useEffect(() => {
    const cached = cid ? seen.get(cid) : undefined;
    setMessages(cached ?? []); setTyping(null); setOthersHere(false); setLiveReadAt(null);
    if (!cid || !me) return;
    let alive = true;
    setLoading(!cached);
    void fetchPage().then((rows) => {
      if (!alive) return;
      setMessages((list) => { const pending = list.filter((m) => m.pending); return pending.length ? [...rows, ...pending].sort(byTime) : rows; });
      setLoading(false);
    });

    const changes = supabase.channel(`thread-${cid}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `conversation_id=eq.${cid}` },
        (p) => setMessages((list) => merge(list, [p.new as ThreadMessage])))
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'messages', filter: `conversation_id=eq.${cid}` },
        (p) => setMessages((list) => merge(list, [p.new as ThreadMessage])))
      .subscribe();

    const room = supabase.channel(`convo:${cid}`, { config: { presence: { key: me }, broadcast: { self: false } } });
    room
      .on('presence', { event: 'sync' }, () => setOthersHere(Object.keys(room.presenceState()).some((k) => k !== me)))
      .on('broadcast', { event: 'typing' }, ({ payload }) => {
        if (!payload?.uid || payload.uid === me) return;
        setTyping(payload.uid);
        window.clearTimeout(typingTimer.current);
        typingTimer.current = window.setTimeout(() => setTyping(null), TYPING_SHOWN_MS);
      })
      .on('broadcast', { event: 'read' }, ({ payload }) => {
        if (payload?.uid && payload.uid !== me && typeof payload.at === 'string') setLiveReadAt((prev) => (!prev || payload.at > prev ? payload.at : prev));
      })
      .on('broadcast', { event: 'sent' }, () => { setTyping(null); })
      .subscribe((status) => { if (status === 'SUBSCRIBED') void room.track({ since: Date.now() }); });
    live.current = room;

    return () => {
      alive = false;
      window.clearTimeout(typingTimer.current);
      supabase.removeChannel(changes);
      supabase.removeChannel(room);
      live.current = null;
    };
  }, [cid, me, fetchPage]);

  const loadEarlier = useCallback(async () => {
    const oldest = messages.find((m) => !m.pending);
    if (!oldest) return;
    const rows = await fetchPage(oldest.created_at);
    setMessages((list) => merge(list, rows));
  }, [messages, fetchPage]);

  /** Tells the others this person is typing (at most every 2.5 seconds). */
  const sendTyping = useCallback(() => {
    const now = Date.now();
    if (!me || now - lastTypingSent.current < TYPING_SEND_EVERY_MS) return;
    lastTypingSent.current = now;
    void live.current?.send({ type: 'broadcast', event: 'typing', payload: { uid: me } });
  }, [me]);

  /** Tells the others this person has read up to now (for their "Seen"). */
  const sendRead = useCallback((at: string) => {
    if (me) void live.current?.send({ type: 'broadcast', event: 'read', payload: { uid: me, at } });
  }, [me]);

  const send = useCallback(async (body: string, replyTo?: string | null): Promise<Result<ThreadMessage>> => {
    if (!cid || !me) return { error: 'Please sign in again.' };
    const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const temp: ThreadMessage = { id: tempId, conversation_id: cid, sender_id: me, body, flags: [], status: 'delivered', created_at: new Date().toISOString(), reply_to_id: replyTo ?? null, reactions: {}, pending: 'sending' };
    setMessages((list) => [...list, temp]);
    const r = await callFn<{ message: ThreadMessage; redacted: boolean }>('send-message', { conversation_id: cid, body, ...(replyTo ? { reply_to_id: replyTo } : {}) });
    if (r.error || !r.data?.message) {
      // Refused by the safety check: the text goes back to the box. Anything else: "Not sent", tap to retry.
      setMessages((list) => (r.blocked ? list.filter((m) => m.id !== tempId) : list.map((m) => (m.id === tempId ? { ...m, pending: 'failed' } : m))));
      return { error: r.error ?? 'Your message wasn’t sent.', blocked: r.blocked };
    }
    const real = r.data.message;
    setMessages((list) => merge(list.filter((m) => m.id !== tempId), [real]));
    void live.current?.send({ type: 'broadcast', event: 'sent', payload: { uid: me } });
    return { data: { ...real, flags: real.flags ?? [] }, error: r.data.redacted ? 'redacted' : undefined };
  }, [cid, me]);

  /** Drops a message that failed to send (so the person can send it again or let it go). */
  const discard = useCallback((id: string) => setMessages((list) => list.filter((m) => m.id !== id)), []);

  const edit = useCallback(async (id: string, body: string): Promise<Result<ThreadMessage>> => {
    const r = await callFn<{ message: ThreadMessage; redacted?: boolean }>('send-message', { action: 'edit', message_id: id, body });
    if (r.error || !r.data?.message) return { error: r.error ?? 'Your change wasn’t saved.', blocked: r.blocked };
    setMessages((list) => merge(list, [r.data!.message]));
    return { data: r.data.message, error: r.data.redacted ? 'redacted' : undefined };
  }, []);

  const remove = useCallback(async (id: string): Promise<Result<ThreadMessage>> => {
    const r = await callFn<{ message: ThreadMessage }>('send-message', { action: 'delete', message_id: id });
    if (r.error || !r.data?.message) return { error: r.error ?? 'The message wasn’t deleted.' };
    setMessages((list) => merge(list, [r.data!.message]));
    return { data: r.data.message };
  }, []);

  const react = useCallback(async (id: string, emoji: string | null): Promise<Result<Record<string, string>>> => {
    if (!me) return { error: 'Please sign in again.' };
    // Show it at once; the realtime change or the answer confirms it.
    let before: Record<string, string> | undefined;
    setMessages((list) => list.map((m) => {
      if (m.id !== id) return m;
      before = m.reactions ?? {};
      const next = { ...before };
      if (emoji) next[me] = emoji; else delete next[me];
      return { ...m, reactions: next };
    }));
    const r = await callFn<{ reactions: Record<string, string> }>('send-message', { action: 'react', message_id: id, emoji });
    if (r.error) {
      setMessages((list) => list.map((m) => (m.id === id ? { ...m, reactions: before ?? m.reactions } : m)));
      return { error: r.error };
    }
    setMessages((list) => list.map((m) => (m.id === id ? { ...m, reactions: r.data?.reactions ?? m.reactions } : m)));
    return { data: r.data?.reactions };
  }, [me]);

  return { messages, loading, hasEarlier, loadEarlier, othersHere, typing, liveReadAt, sendTyping, sendRead, send, discard, edit, remove, react };
}
