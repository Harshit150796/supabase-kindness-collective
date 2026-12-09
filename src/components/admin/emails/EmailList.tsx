import { useMemo } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Inbox, Mail, Paperclip, PenLine } from 'lucide-react';
import { EmailStatus } from '@/components/admin/EmailStatus';
import { prefetchEmail } from '@/components/admin/emails/useEmailContent';
import { topicLabel, type EmailRow } from '@/lib/emailTopics';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

const time = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' });
const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
const dated = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
const count = new Intl.NumberFormat('en-US');

/** "Today", "Yesterday", "Monday, December 7", or with the year when it isn't this year. */
export function emailDay(iso: string, now = new Date()) {
  const d = new Date(iso);
  const days = Math.round((new Date(now.toDateString()).getTime() - new Date(d.toDateString()).getTime()) / 86_400_000);
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  return d.getFullYear() === now.getFullYear() ? weekday.format(d) : dated.format(d);
}

const initials = (s: string) => {
  const words = s.replace(/@.*$/, '').split(/[\s._-]+/).filter(Boolean);
  return ((words[0]?.[0] ?? '?') + (words.length > 1 ? words[words.length - 1][0] : '')).toUpperCase();
};

/** Which mailbox it left from, in a few words: "hello@ · Zoho Mail", "support@ · automatic". */
export function mailboxLabel(e: EmailRow) {
  const box = (e.from_address ?? '').replace(/@coupondonation\.com$/, '@').replace(/@outreach\.coupondonation\.com$/, '@outreach');
  if (e.provider === 'zoho') return `${box} · Zoho Mail`;
  if (e.category === 'team') return `${box} · written in the admin`;
  if (e.category === 'outreach') return `${box} · outreach`;
  return `${box} · automatic`;
}

/**
 * Sent emails as a mail client lists them (Dec 9, 2026): grouped by day, each with who got it, the subject and
 * its first words, which mailbox sent it, what it's about, the fundraiser, delivery, and the time. Hovering one
 * loads it, so it opens at once.
 */
export function EmailList({ rows, loading, selected, onOpen, compact, empty = 'No emails match this view.', total }: {
  rows: EmailRow[] | undefined; loading?: boolean; selected?: string | null; onOpen: (e: EmailRow) => void; compact?: boolean; empty?: string; total?: number;
}) {
  const qc = useQueryClient();
  const groups = useMemo(() => {
    const out: { day: string; rows: EmailRow[] }[] = [];
    for (const r of rows ?? []) {
      const day = emailDay(r.sent_at);
      if (out[out.length - 1]?.day === day) out[out.length - 1].rows.push(r); else out.push({ day, rows: [r] });
    }
    return out;
  }, [rows]);

  if (loading && !rows) return (
    <div className="space-y-2" aria-busy="true" aria-label="Loading emails">
      {[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-[4.5rem] w-full rounded-xl" />)}
    </div>
  );
  if (!rows?.length) return (
    <div className="flex flex-col items-center rounded-xl border border-dashed border-border px-6 py-14 text-center">
      <Inbox className="h-8 w-8 text-muted-foreground" aria-hidden="true" />
      <p className="mt-3 text-sm text-muted-foreground">{empty}</p>
    </div>
  );

  return (
    <div className={cn('space-y-5', loading && 'opacity-70 transition-opacity')}>
      {groups.map((g) => (
        <section key={g.day} aria-label={g.day}>
          <h3 className="sticky top-0 z-[1] mb-1.5 flex items-baseline gap-2 bg-background/95 py-1 font-sans text-xs font-semibold text-muted-foreground backdrop-blur">
            {g.day}<span className="font-normal">{count.format(g.rows.length)} {g.rows.length === 1 ? 'email' : 'emails'}</span>
          </h3>
          <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-background">
            {g.rows.map((r) => {
              const who = r.to?.name || r.to_email;
              const active = selected === r.id;
              return (
                <li key={r.id}>
                  <button type="button" onClick={() => onOpen(r)} onMouseEnter={() => void prefetchEmail(qc, r.id)} onFocus={() => void prefetchEmail(qc, r.id)}
                    className={cn('flex w-full items-start gap-3 px-3 py-3 text-left transition-colors hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:outline-none sm:px-4',
                      active && 'bg-primary/[0.06] hover:bg-primary/[0.08]')}>
                    {!compact && (
                      <span aria-hidden="true" className={cn('mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold',
                        r.category === 'outreach' ? 'bg-muted text-muted-foreground' : 'bg-verify text-verify-foreground')}>
                        {r.category === 'outreach' && !r.to?.name ? <Mail className="h-4 w-4" /> : initials(who)}
                      </span>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline gap-2">
                        <span className="min-w-0 truncate text-sm font-semibold text-foreground">{who}</span>
                        {r.to?.name && <span className="hidden min-w-0 truncate text-xs text-muted-foreground sm:inline">{r.to_email}</span>}
                        <time dateTime={r.sent_at} className="ml-auto shrink-0 text-xs tabular-nums text-muted-foreground">{time.format(new Date(r.sent_at))}</time>
                      </span>
                      <span className="mt-0.5 flex items-center gap-1.5">
                        <span className="min-w-0 truncate text-sm text-foreground">{r.subject || '(no subject)'}</span>
                        {!!r.attachments && <Paperclip className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-label={`${r.attachments} attachment${r.attachments === 1 ? '' : 's'}`} />}
                      </span>
                      {r.snippet && <span className="mt-0.5 block truncate text-xs text-muted-foreground">{r.snippet}</span>}
                      <span className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                        <EmailStatus row={r} short />
                        <span className="inline-flex items-center gap-1 rounded bg-muted px-1.5 py-0.5 text-muted-foreground">
                          {r.category === 'team' && <PenLine className="h-3 w-3" aria-hidden="true" />}{mailboxLabel(r)}
                        </span>
                        {r.category === 'team' && r.sent_by?.name && <span className="text-muted-foreground">by {r.sent_by.name}</span>}
                        {r.category !== 'team' && <span className="text-muted-foreground">{topicLabel(r.topic)}</span>}
                        {r.fundraiser && !compact && <span className="max-w-[16rem] truncate rounded bg-primary/[0.07] px-1.5 py-0.5 text-primary">{r.fundraiser.title}</span>}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      {typeof total === 'number' && total > (rows?.length ?? 0) && compact && (
        <p className="text-xs text-muted-foreground">Showing the latest {rows!.length} of {count.format(total)}.</p>
      )}
    </div>
  );
}
