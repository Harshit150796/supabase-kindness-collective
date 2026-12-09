import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { TablesInsert } from '@/integrations/supabase/types';
import { useAuth } from '@/hooks/useAuth';
import type { InboxRow } from '@/lib/messaging';

/** Calls a database function the generated types don't list yet (added in 20261209170000_premium_messages). */
const looseRpc = supabase.rpc.bind(supabase) as unknown as (fn: string) => PromiseLike<{ data: unknown; error: { message: string } | null }>;

export type InboxPrefs = Partial<Pick<InboxRow, 'pinned' | 'muted' | 'archived'>>;

/**
 * The signed-in person's conversations (my_inbox: names, photos, previews, unread counts), kept fresh by
 * realtime. Browsers only read messages; the per-person settings (pin, mute, archive, read) live on
 * conversation_reads, which people write for themselves under RLS.
 */
export function useInbox({ enabled = true }: { enabled?: boolean } = {}) {
  const { user } = useAuth();
  const [rows, setRows] = useState<InboxRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<number>();

  const load = useCallback(async () => {
    if (!user) { setRows([]); return; }
    const { data, error: e } = await looseRpc('my_inbox');
    if (e) { setError('Your messages could not be loaded. Check your connection and try again.'); setRows((r) => r ?? []); return; }
    setError(null);
    setRows(Array.isArray(data) ? (data as InboxRow[]) : []);
  }, [user]);

  const soon = useCallback(() => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => { void load(); }, 250);
  }, [load]);

  useEffect(() => {
    if (!enabled) return;
    void load();
    if (!user) return;
    const ch = supabase.channel(`inbox-${user.id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, soon)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'messages' }, soon)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'conversations' }, soon)
      .subscribe();
    const onRead = () => soon();
    window.addEventListener('cd:read', onRead);
    return () => { window.clearTimeout(timer.current); supabase.removeChannel(ch); window.removeEventListener('cd:read', onRead); };
  }, [enabled, user, load, soon]);

  /** Marks a conversation read up to now (and tells the header and the other side). */
  const markRead = useCallback(async (cid: string) => {
    if (!user) return;
    const at = new Date().toISOString();
    setRows((rs) => rs?.map((r) => (r.id === cid ? { ...r, unread: 0, my_read_at: at } : r)) ?? rs);
    await supabase.from('conversation_reads').upsert({ conversation_id: cid, user_id: user.id, last_read_at: at });
    window.dispatchEvent(new Event('cd:read'));
  }, [user]);

  /** Pin, mute or archive a conversation for this person only. */
  const setPrefs = useCallback(async (cid: string, prefs: InboxPrefs) => {
    if (!user) return false;
    const row = rows?.find((r) => r.id === cid);
    setRows((rs) => rs?.map((r) => (r.id === cid ? { ...r, ...prefs } : r)) ?? rs);
    // Keep the read marker as it was (a new row must not mark unread messages as read).
    const { error: e } = await supabase.from('conversation_reads').upsert({
      conversation_id: cid, user_id: user.id, last_read_at: row?.my_read_at ?? new Date(0).toISOString(), ...prefs,
    } as TablesInsert<'conversation_reads'>);
    if (e) { void load(); return false; }
    window.dispatchEvent(new Event('cd:read'));
    return true;
  }, [user, rows, load]);

  return { rows, error, reload: load, markRead, setPrefs, setRows };
}
