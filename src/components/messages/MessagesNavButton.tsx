import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { MessageCircle } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useAuth } from '@/hooks/useAuth';
import { useInbox } from '@/hooks/useInbox';
import { useSiteMenu } from '@/components/navigation/menuContext';
import { ConversationList } from './ConversationList';

const badge = (n: number) => (n > 9 ? '9+' : String(n));

/**
 * The header's Messages button (founder request, Dec 9, 2026: messages must be easy to find from the
 * homepage), beside the search magnifier and in the header's own ink, with the unread count. On laptops it
 * opens a preview of the latest conversations; on phones, and on /messages itself, it goes to the inbox.
 * Signed-in people only: there is nothing to read before signing in.
 */
export function MessagesNavButton() {
  const { user } = useAuth();
  const { unread } = useSiteMenu();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const inbox = useInbox({ enabled: open });
  if (!user) return null;
  const here = pathname === '/messages';
  const label = unread > 0 ? `Messages, ${unread} unread` : 'Messages';
  const icon = (
    <>
      <MessageCircle aria-hidden="true" strokeWidth={1.75} />
      {unread > 0 && <span aria-hidden="true" className="nav-messages-badge">{badge(unread)}</span>}
    </>
  );

  return (
    <>
      {/* .nav-search sets its own display, so the phone and laptop versions are switched on wrappers. */}
      <span className="contents md:hidden"><Link to="/messages" className="nav-search nav-messages" aria-label={label} aria-current={here ? 'page' : undefined}>{icon}</Link></span>
      <span className="hidden md:contents">
      {here ? (
        <Link to="/messages" className="nav-search nav-messages" aria-label={label} aria-current="page">{icon}</Link>
      ) : (
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <button type="button" className="nav-search nav-messages" aria-label={label} aria-expanded={open}>{icon}</button>
          </PopoverTrigger>
          <PopoverContent align="end" sideOffset={12} className="flex max-h-[min(34rem,calc(100dvh-7rem))] w-[23rem] flex-col rounded-2xl p-0">
            <div className="flex items-baseline justify-between px-5 pb-2 pt-4">
              <p className="font-display text-3xl leading-none text-foreground">Messages</p>
              {unread > 0 && <p className="text-sm font-medium text-primary">{unread} unread</p>}
            </div>
            <ConversationList compact rows={inbox.rows} me={user.id} active={null} filter="all" query="" onFilter={() => undefined} onQuery={() => undefined}
              onOpen={(id) => { setOpen(false); navigate(`/messages?c=${id}`); }} />
            <div className="border-t border-border/70 p-2">
              <Link to="/messages" onClick={() => setOpen(false)} className="flex h-10 items-center justify-center rounded-xl text-sm font-medium text-primary hover:bg-secondary">See all messages</Link>
            </div>
          </PopoverContent>
        </Popover>
      )}
      </span>
    </>
  );
}
