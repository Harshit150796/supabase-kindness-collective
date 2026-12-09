import { BellOff, Pin, Search, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Skeleton } from '@/components/ui/skeleton';
import { filterInbox, listTime, previewLine, type InboxFilter, type InboxRow } from '@/lib/messaging';
import { PersonAvatar } from './PersonAvatar';
import { prefetchThread } from '@/hooks/useThread';

const FILTERS: [InboxFilter, string][] = [['all', 'All'], ['unread', 'Unread'], ['organizing', 'Your fundraisers'], ['supporting', 'Supporting'], ['archived', 'Archived']];

/** The conversations column: search, filters and one row per conversation (who, about what, the last words, when). */
export function ConversationList({ rows, me, active, filter, query, onFilter, onQuery, onOpen, compact = false }: {
  rows: InboxRow[] | null; me: string; active: string | null; filter: InboxFilter; query: string;
  onFilter: (f: InboxFilter) => void; onQuery: (q: string) => void; onOpen: (id: string) => void; compact?: boolean;
}) {
  const list = rows ? filterInbox(rows, filter, query) : null;
  const now = new Date();
  const hasOrganizing = rows?.some((r) => r.role === 'organizer');
  const hasSupporting = rows?.some((r) => r.role === 'supporter');
  const hasArchived = rows?.some((r) => r.archived);
  const shown = FILTERS.filter(([f]) => (f === 'organizing' ? hasOrganizing && hasSupporting : f === 'supporting' ? hasOrganizing && hasSupporting : f === 'archived' ? hasArchived || filter === 'archived' : true));

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {!compact && (
        <div className="space-y-3 px-4 pb-3 pt-1 md:px-5">
          <label className="relative block">
            <span className="sr-only">Search messages</span>
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <input value={query} onChange={(e) => onQuery(e.target.value)} placeholder="Search people, fundraisers, messages" type="search"
              className="h-11 w-full rounded-full bg-secondary pl-10 pr-10 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-search-cancel-button]:hidden" />
            {query && <button type="button" onClick={() => onQuery('')} aria-label="Clear search" className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-muted-foreground hover:bg-background"><X className="h-4 w-4" /></button>}
          </label>
          {shown.length > 1 && (
            <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5 [scrollbar-width:none] md:flex-wrap md:overflow-visible" role="tablist" aria-label="Show">
              {shown.map(([f, label]) => (
                <button key={f} type="button" role="tab" aria-selected={filter === f} onClick={() => onFilter(f)}
                  className={`h-8 shrink-0 rounded-full px-3.5 text-sm font-medium transition-colors ${filter === f ? 'bg-ink text-ink-foreground' : 'bg-secondary text-foreground hover:bg-secondary/70'}`}>
                  {label}{f === 'unread' && rows ? ` ${rows.filter((r) => r.unread > 0 && !r.archived).length || ''}`.trimEnd() : ''}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <nav aria-label="Conversations" className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-4 md:px-3">
        {!list ? (
          <ul className="space-y-1" aria-busy="true">
            {Array.from({ length: compact ? 4 : 7 }).map((_, i) => (
              <li key={i} className="flex items-center gap-3 rounded-2xl p-3"><Skeleton className="h-12 w-12 rounded-full" /><div className="flex-1 space-y-2"><Skeleton className="h-4 w-2/5" /><Skeleton className="h-3 w-4/5" /></div></li>
            ))}
          </ul>
        ) : list.length === 0 ? (
          rows!.length === 0 ? (
            <div className="px-3 py-10">
              <p className="font-display text-3xl text-foreground">No messages yet</p>
              <p className="mt-2 max-w-xs text-sm text-muted-foreground">Write to an organizer from any fundraiser page, and messages about fundraisers you run show up here too.</p>
              <Link to="/search" className="mt-5 inline-flex h-10 items-center rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground">Find a fundraiser</Link>
            </div>
          ) : (
            <p className="px-3 py-10 text-center text-sm text-muted-foreground">{query ? `Nothing matches “${query.trim()}”.` : filter === 'unread' ? 'You’re all caught up.' : 'Nothing here.'}</p>
          )
        ) : (
          <ul className="space-y-0.5">
            {list.slice(0, compact ? 6 : undefined).map((r) => {
              const unread = r.unread > 0;
              const selected = r.id === active;
              return (
                <li key={r.id}>
                  <button type="button" onClick={() => onOpen(r.id)} onMouseEnter={() => prefetchThread(r.id)} onFocus={() => prefetchThread(r.id)} aria-current={selected ? 'true' : undefined}
                    className={`flex w-full items-center gap-3 rounded-2xl p-3 text-left transition-colors ${selected ? 'bg-secondary' : 'hover:bg-secondary/60'}`}>
                    <PersonAvatar person={r.other} size="lg" fundraiser={r.fundraiser} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline gap-2">
                        <span className={`min-w-0 flex-1 truncate ${unread ? 'font-semibold text-foreground' : 'font-medium text-foreground'}`}>{r.other?.name ?? 'Conversation'}</span>
                        <span className={`shrink-0 text-xs tabular-nums ${unread ? 'font-semibold text-primary' : 'text-muted-foreground'}`}>{listTime(r.last?.created_at ?? r.last_message_at, now)}</span>
                      </span>
                      <span className="mt-0.5 flex items-center gap-2">
                        <span className={`min-w-0 flex-1 truncate text-sm ${unread ? 'text-foreground' : 'text-muted-foreground'} ${r.last?.deleted ? 'italic' : ''}`}>{previewLine(r, me)}</span>
                        {r.muted && <BellOff className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-label="Muted" />}
                        {r.pinned && <Pin className="h-3.5 w-3.5 shrink-0 rotate-45 text-muted-foreground" aria-label="Pinned" />}
                        {unread && <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-semibold tabular-nums text-primary-foreground" aria-label={`${r.unread} unread`}>{r.unread > 99 ? '99+' : r.unread}</span>}
                      </span>
                      {!compact && (
                        <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                          {r.kind === 'team' ? 'Team · ' : r.role === 'organizer' ? 'Your fundraiser · ' : 'You support · '}{r.fundraiser?.title ?? (r.kind === 'team' ? 'Messages for you' : 'Fundraiser')}{r.closed ? ' · closed' : ''}
                        </span>
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </nav>
    </div>
  );
}
