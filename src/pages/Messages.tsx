import { useCallback, useEffect, useState } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';
import { Navbar } from '@/components/layout/Navbar';
import { SEO } from '@/components/SEO';
import { useAuth } from '@/hooks/useAuth';
import { useInbox } from '@/hooks/useInbox';
import { signInPath } from '@/lib/serverActions';
import type { InboxFilter } from '@/lib/messaging';
import { ConversationList } from '@/components/messages/ConversationList';
import { ThreadPane, ThreadPlaceholder } from '@/components/messages/ThreadPane';

/**
 * Messages (founder request, Dec 9, 2026: "very premium, like GoFundMe, Snapchat and WhatsApp"): an app-like
 * two-pane inbox under the site header. Conversations stay tied to fundraisers (supporters and organizers,
 * and the organizer's thread with the CouponDonation team); every write goes through send-message.
 * Phones show the list, then the open conversation full screen. ?c=<id> opens one.
 */
export default function Messages() {
  const { user, loading } = useAuth();
  const [params, setParams] = useSearchParams();
  const active = params.get('c');
  const inbox = useInbox({ enabled: !!user });
  const [filter, setFilter] = useState<InboxFilter>('all');
  const [query, setQuery] = useState('');
  const open = useCallback((id: string | null) => setParams(id ? { c: id } : {}, { replace: !!active && !!id }), [setParams, active]);

  const row = inbox.rows?.find((r) => r.id === active) ?? null;
  const unread = inbox.rows?.filter((r) => r.unread > 0 && !r.archived).length ?? 0;
  // An archived conversation opened from a link shows under Archived.
  useEffect(() => { if (row?.archived && filter !== 'archived' && row.unread === 0) setFilter('archived'); }, [row?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (loading) return null;
  if (!user) return <Navigate to={signInPath(`/messages${active ? `?c=${active}` : ''}`)} replace />;

  return (
    <div className="flex h-dvh flex-col bg-background">
      <SEO title={unread ? `(${unread}) Messages` : 'Messages'} description="Your CouponDonation conversations." path="/messages" noindex />
      <Navbar autoHide={false} />
      <main className="mx-auto flex min-h-0 w-full max-w-[1440px] flex-1 overflow-hidden md:px-4 md:pb-4 lg:px-8">
        <div className="flex min-h-0 min-w-0 flex-1 overflow-hidden bg-background md:rounded-[1.75rem] md:ring-1 md:ring-border/70">
          {/* conversations */}
          <aside className={`min-h-0 w-full flex-col border-border/70 md:flex md:w-[360px] md:shrink-0 md:border-r lg:w-[400px] ${active ? 'hidden' : 'flex'}`}>
            <div className="flex items-baseline justify-between px-4 pb-3 pt-4 md:px-5 md:pt-5">
              <h1 className="font-display text-4xl font-normal leading-none text-foreground md:text-[2.75rem]">Messages</h1>
              {unread > 0 && <p className="text-sm font-medium text-primary">{unread} unread</p>}
            </div>
            {inbox.error && <p className="mx-4 mb-3 rounded-xl bg-destructive/10 p-3 text-sm text-destructive md:mx-5">{inbox.error} <button type="button" className="font-medium underline" onClick={() => void inbox.reload()}>Try again</button></p>}
            <ConversationList rows={inbox.rows} me={user.id} active={active} filter={filter} query={query} onFilter={setFilter} onQuery={setQuery} onOpen={(id) => open(id)} />
          </aside>

          {/* the open conversation */}
          {active && !inbox.rows ? (
            <div className="flex flex-1 items-center justify-center bg-secondary/40 text-sm text-muted-foreground" aria-busy="true">Opening your conversation…</div>
          ) : row ? (
            <div className={`min-h-0 min-w-0 flex-1 ${active ? 'flex' : 'hidden md:flex'}`}>
              <ThreadPane key={row.id} row={row} me={user.id} onBack={() => open(null)} onRead={inbox.markRead} onPrefs={inbox.setPrefs} onChanged={() => void inbox.reload()} />
            </div>
          ) : active && inbox.rows && !inbox.rows.some((r) => r.id === active) ? (
            <div className="flex flex-1 flex-col items-center justify-center bg-secondary/40 px-8 text-center">
              <p className="font-display text-3xl text-foreground">This conversation isn’t available</p>
              <p className="mt-2 max-w-sm text-sm text-muted-foreground">It may have been closed or removed.</p>
              <button type="button" onClick={() => open(null)} className="mt-5 h-10 rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground">Back to messages</button>
            </div>
          ) : (
            <ThreadPlaceholder />
          )}
        </div>
      </main>
    </div>
  );
}
