import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';

/** Calls a database function the generated types don't list yet (added in 20261209170000_premium_messages). */
const looseRpc = supabase.rpc.bind(supabase) as unknown as (fn: string) => PromiseLike<{ data: unknown; error: { message: string } | null }>;

/**
 * Conversations with a message from someone else since the person last read them (my_unread_count: their
 * own conversations only, archived ones left out). Realtime on messaging tables only. Before the
 * premium-messages migration reaches a database, it counts the old way.
 */
export function useUnreadMessages() {
  const { user } = useAuth();
  const [count, setCount] = useState(0);
  const timer = useRef<number>();
  const load = useCallback(async () => {
    if (!user) { setCount(0); return; }
    const { data, error } = await looseRpc('my_unread_count');
    if (!error && typeof data === 'number') { setCount(data); return; }
    const [{ data: convs }, { data: reads }] = await Promise.all([
      supabase.from('conversations').select('id,last_message_at').limit(200),
      supabase.from('conversation_reads').select('conversation_id,last_read_at').eq('user_id', user.id),
    ]);
    const map = new Map((reads ?? []).map((r) => [r.conversation_id, r.last_read_at]));
    setCount((convs ?? []).filter((c) => { const r = map.get(c.id); return !r || new Date(c.last_message_at) > new Date(r); }).length);
  }, [user]);
  useEffect(() => {
    void load();
    if (!user) return;
    const soon = () => { window.clearTimeout(timer.current); timer.current = window.setTimeout(() => { void load(); }, 400); };
    const ch = supabase.channel(`unread-${user.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'conversations' }, soon)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'conversation_reads', filter: `user_id=eq.${user.id}` }, soon)
      .subscribe();
    window.addEventListener('cd:read', soon);
    return () => { window.clearTimeout(timer.current); supabase.removeChannel(ch); window.removeEventListener('cd:read', soon); };
  }, [user, load]);
  return count;
}
