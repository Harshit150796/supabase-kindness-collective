import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, MessageSquare, PenLine, Search, X } from 'lucide-react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { PageHeader, useTeamRole } from '@/components/admin/AdminLayout';
import { TOPICS, type EmailContact, type EmailRow } from '@/lib/emailTopics';
import { CouponFollowups } from '@/components/admin/CouponFollowups';
import { AutomaticEmails } from '@/components/admin/emails/AutomaticEmails';
import { EmailComposer, type ComposerStart } from '@/components/admin/emails/EmailComposer';
import { EmailInbox, inboxKey, loadInbox } from '@/components/admin/emails/EmailInbox';
import { EmailViewer } from '@/components/admin/emails/EmailViewer';
import { EmailList } from '@/components/admin/emails/EmailList';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { rpc, fmtDate } from '@/lib/adminApi';
import { cn } from '@/lib/utils';

const PAGE = 30;
const CATEGORIES: Array<[string, string]> = [['all', 'Everything'], ['site', 'Automatic'], ['team', 'Written by the team'], ['outreach', 'Church outreach']];
const STATUSES: Array<[string, string]> = [['all', 'Any status'], ['opened', 'Opened'], ['not_opened', 'Delivered, not opened'], ['delivered', 'Delivered'], ['problem', 'Bounced or blocked'], ['pending', 'Not confirmed yet']];
const PERIODS: Array<[string, string]> = [['all', 'Any time'], ['1', 'Last 24 hours'], ['7', 'Last 7 days'], ['30', 'Last 30 days'], ['90', 'Last 90 days']];
type Totals = { sent: number; delivered: number; opened: number; tracked?: number; problem: number; zoho?: number };
type Log = {
  rows: EmailRow[]; total: number; totals: Totals; synced_at: string | null; history_complete: boolean; oldest: string | null; open_tracking?: boolean | null;
  contact: EmailContact | null; mailboxes: { address: string; count: number }[];
};
const count = new Intl.NumberFormat('en-US');
const day = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

/** Who a follow-up to this email goes to: the fundraiser's organizer, the account, or the bare address. */
function followUp(e: EmailRow): ComposerStart {
  const subject = e.subject ? (/^re:/i.test(e.subject) ? e.subject : `Re: ${e.subject}`).slice(0, 150) : '';
  if (e.category === 'team' && e.fundraiser) return { subject, to: { kind: 'fundraiser', fundraiserId: e.fundraiser.id, title: e.fundraiser.title, name: e.to?.name ?? null, email: e.to_email } };
  if (e.to?.user_id) return { subject, to: { kind: 'person', userId: e.to.user_id, name: e.to.name ?? null, email: e.to_email } };
  return { subject, to: { kind: 'address', email: e.to_email } };
}

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded-xl bg-muted/50 px-4 py-3">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 flex items-baseline gap-2"><span className="text-2xl font-medium tabular-nums text-foreground">{value}</span>{note && <span className="text-xs text-muted-foreground">{note}</span>}</dd>
    </div>
  );
}

/** One person's (or address's) whole email history, summed up above their list. */
function ContactCard({ c, onWrite, onClear }: { c: EmailContact; onWrite: () => void; onClear: () => void }) {
  const name = c.person?.name || c.email || 'This address';
  return (
    <section className="mb-5 rounded-2xl border border-border bg-background p-4 sm:p-5" aria-label="Their email history">
      <div className="flex flex-wrap items-start gap-4">
        <span aria-hidden="true" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-verify text-base font-semibold text-verify-foreground">
          {name.replace(/@.*$/, '').split(/[\s._-]+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?'}
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-display text-2xl leading-tight text-foreground">{name}</p>
          <p className="break-all text-sm text-muted-foreground">{c.email}{c.person ? '' : ' · no CouponDonation account'}</p>
          {c.fundraisers.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {c.fundraisers.map((f) => <Link key={f.id} to={`/admin/fundraisers?id=${f.id}&tab=contact`} className="max-w-[18rem] truncate rounded-full bg-primary/[0.08] px-2.5 py-0.5 text-xs text-primary hover:bg-primary/15">{f.title}</Link>)}
            </div>
          )}
          {c.suppressed && <p className="mt-2 text-xs text-muted-foreground">They unsubscribed from optional emails. Account emails still reach them.</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={onWrite}><PenLine className="mr-1.5 h-4 w-4" aria-hidden="true" />Write an email</Button>
          {c.person && <Button size="sm" variant="outline" asChild><Link to={`/admin/messages?user=${c.person.user_id}`}><MessageSquare className="mr-1.5 h-4 w-4" aria-hidden="true" />Message</Link></Button>}
          <Button size="sm" variant="ghost" onClick={onClear}><X className="mr-1 h-4 w-4" aria-hidden="true" />Everyone</Button>
        </div>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-2 text-sm sm:grid-cols-5">
        {([['Emails', count.format(c.total)], ['First', c.first_at ? day.format(new Date(c.first_at)) : '—'], ['Latest', c.last_at ? day.format(new Date(c.last_at)) : '—'],
          ['Written by the team', count.format(c.from_team)], ['Replies to us', count.format(c.replies)]] as const).map(([l, v]) => (
          <div key={l} className="rounded-lg bg-muted/50 px-3 py-2"><dt className="text-xs text-muted-foreground">{l}</dt><dd className="font-medium tabular-nums">{v}</dd></div>
        ))}
      </dl>
      {c.problem > 0 && <p className="mt-2 text-xs text-destructive">{c.problem} {c.problem === 1 ? 'email' : 'emails'} to them bounced or were blocked.</p>}
    </section>
  );
}

/**
 * Every email we send, in one place (founder request, Dec 9, 2026: "what email is sent to whom, when and all
 * those details"): the site's automatic emails (Resend and Zoho CPaaS), what the team writes here, church
 * outreach, and emails written in the Zoho mailboxes (from their hidden copies). Each shows who got it, the
 * subject and first words, which mailbox sent it, the fundraiser, delivery and the time; clicking one shows it
 * exactly as it went out. A person's or an address's whole history has its own summary. The team also writes
 * emails here, answers replies (Inbox), manages the automatic emails and follows coupons (Coupon follow-ups).
 */
export default function AdminEmails() {
  const { isStaff, canWrite } = useTeamRole();
  const [params, setParams] = useSearchParams();
  const view = params.get('view') === 'followups' ? 'followups' : params.get('view') === 'automatic' ? 'automatic' : params.get('view') === 'inbox' ? 'inbox' : 'all';
  const qc = useQueryClient();
  // How many replies are waiting, for the Inbox tab.
  const waiting = useQuery({ queryKey: [...inboxKey, 'open', 0], queryFn: () => loadInbox('open', 0), enabled: isStaff, refetchInterval: 60_000 });
  const [compose, setCompose] = useState<ComposerStart | null>(null);
  const [search, setSearch] = useState(params.get('q') ?? '');
  const [dq, setDq] = useState(search);
  const category = params.get('category') ?? 'all';
  const status = params.get('status') ?? 'all';
  const topic = params.get('topic') ?? 'all';
  const days = params.get('days') ?? 'all';
  const user = params.get('user');
  const to = params.get('to');
  const from = params.get('from');
  const fundraiser = params.get('fundraiser');
  const page = Math.max(0, Number(params.get('page')) || 0);
  const [openId, setOpenId] = useState<string | null>(null);
  const set = (key: string, value: string | null) => setParams((p) => { if (value) p.set(key, value); else p.delete(key); if (key !== 'page') p.delete('page'); return p; });
  useEffect(() => { const t = setTimeout(() => { setDq(search); if (search !== (params.get('q') ?? '')) set('q', search || null); }, 300); return () => clearTimeout(t); }, [search]); // eslint-disable-line react-hooks/exhaustive-deps
  const filtered = !!(dq || status !== 'all' || topic !== 'all' || days !== 'all' || category !== 'all' || user || to || from || fundraiser);
  const clear = () => { setSearch(''); setDq(''); setParams((p) => { for (const k of ['q', 'status', 'topic', 'days', 'category', 'user', 'to', 'from', 'fundraiser', 'page']) p.delete(k); return p; }); };

  const q = useQuery({
    queryKey: ['adm-emails', dq, category, status, topic, days, user, to, from, fundraiser, page], enabled: isStaff && view === 'all',
    queryFn: () => rpc<Log>('admin_email_log', {
      _search: dq, _category: topic === 'outreach' ? 'all' : category, _status: status, _topic: topic, _days: days === 'all' ? null : Number(days),
      _user: user, _fundraiser: fundraiser, _to: to, _from: from, _limit: PAGE, _offset: page * PAGE }),
    placeholderData: keepPreviousData, refetchInterval: 60_000,
  });
  const rows = useMemo(() => q.data?.rows ?? [], [q.data]);
  const t = q.data?.totals;
  const pct = (a?: number, b?: number) => (b ? `${Math.round(((a ?? 0) / b) * 100)}%` : undefined);
  const trackingOff = q.data?.open_tracking === false;
  const at = rows.findIndex((r) => r.id === openId);
  const open = at >= 0 ? rows[at] : null;
  const pages = Math.max(1, Math.ceil((q.data?.total ?? 0) / PAGE));
  // The next page loads while this one is read.
  useEffect(() => {
    if (!isStaff || view !== 'all' || page + 1 >= pages) return;
    void qc.prefetchQuery({ queryKey: ['adm-emails', dq, category, status, topic, days, user, to, from, fundraiser, page + 1],
      queryFn: () => rpc<Log>('admin_email_log', { _search: dq, _category: topic === 'outreach' ? 'all' : category, _status: status, _topic: topic,
        _days: days === 'all' ? null : Number(days), _user: user, _fundraiser: fundraiser, _to: to, _from: from, _limit: PAGE, _offset: (page + 1) * PAGE }) });
  }, [qc, isStaff, view, page, pages, dq, category, status, topic, days, user, to, from, fundraiser]);
  const contact = q.data?.contact;

  return (
    <DashboardLayout>
      <PageHeader title="Emails" description="Every email we send, to whom, from which mailbox and when, exactly as it went out. Answer replies, write to anyone, and manage the automatic emails."
        actions={isStaff && canWrite ? <Button onClick={() => setCompose({})}><PenLine className="mr-1.5 h-4 w-4" aria-hidden="true" />Write an email</Button> : undefined} />
      {!isStaff ? <p className="text-sm text-muted-foreground">Staff access is required to see emails.</p> : <>
        <Tabs className="-mx-4 mb-5 overflow-x-auto px-4 sm:mx-0 sm:px-0" value={view} onValueChange={(v) => setParams((p) => { if (v === 'all') p.delete('view'); else p.set('view', v); p.delete('page'); p.delete('stage'); return p; })}>
          <TabsList><TabsTrigger value="all">Sent</TabsTrigger><TabsTrigger value="inbox">Inbox{waiting.data?.open ? ` (${waiting.data.open})` : ''}</TabsTrigger><TabsTrigger value="automatic">Automatic emails</TabsTrigger><TabsTrigger value="followups">Coupon follow-ups</TabsTrigger></TabsList>
        </Tabs>
        {view === 'followups' ? <CouponFollowups /> : view === 'automatic' ? <AutomaticEmails canWrite={canWrite} /> : view === 'inbox' ? <EmailInbox canWrite={canWrite} onReply={setCompose} /> : <>
          {contact && <ContactCard c={contact} onClear={() => setParams((p) => { p.delete('user'); p.delete('to'); p.delete('page'); return p; })}
            onWrite={() => setCompose(contact.person ? { to: { kind: 'person', userId: contact.person.user_id, name: contact.person.name ?? null, email: contact.email ?? '' } } : { to: { kind: 'address', email: contact.email ?? '' } })} />}
          {t && !contact && <dl className="mb-4 grid grid-cols-2 gap-2 lg:grid-cols-5">
            <Stat label="Sent" value={count.format(t.sent)} />
            <Stat label="Delivered" value={count.format(t.delivered)} note={pct(t.delivered, t.sent)} />
            <Stat label="Opened" value={t.tracked ? count.format(t.opened) : '—'} note={t.tracked ? `${pct(t.opened, t.tracked)} of tracked` : 'Not tracked'} />
            <Stat label="Bounced or blocked" value={count.format(t.problem)} note={pct(t.problem, t.sent)} />
            <Stat label="From Zoho mailboxes" value={count.format(t.zoho ?? 0)} />
          </dl>}
          {trackingOff && !contact && (
            <p className="mb-4 rounded-lg bg-verify/10 px-4 py-3 text-sm text-foreground">
              <span className="font-medium">Opens aren’t being tracked right now.</span> Open tracking is off for our emails, so emails sent since then show as Delivered or Sent, not “not opened”. Opens seen before stay as they were.
            </p>
          )}
          <div className="mb-3 flex flex-wrap gap-1.5" role="tablist" aria-label="Which emails">
            {CATEGORIES.map(([v, l]) => (
              <button key={v} type="button" role="tab" aria-selected={category === v} onClick={() => set('category', v === 'all' ? null : v)}
                className={cn('h-8 rounded-full px-3.5 text-sm font-medium transition-colors', category === v ? 'bg-ink text-ink-foreground' : 'bg-muted text-foreground hover:bg-muted/70')}>{l}</button>
            ))}
          </div>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-80"><Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" aria-hidden="true" />
              <Input className="h-9 pl-8" aria-label="Search emails" placeholder="Search people, subjects and what emails say" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
            <Select value={from ?? 'any'} onValueChange={(v) => set('from', v === 'any' ? null : v)}><SelectTrigger className="h-9 w-full sm:w-60" aria-label="Sent from"><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="any">From any mailbox</SelectItem>{(q.data?.mailboxes ?? []).map((m) => <SelectItem key={m.address} value={m.address}>{m.address} ({count.format(m.count)})</SelectItem>)}
                {from && !(q.data?.mailboxes ?? []).some((m) => m.address === from) && <SelectItem value={from}>{from}</SelectItem>}</SelectContent></Select>
            <Select value={topic} onValueChange={(v) => set('topic', v === 'all' ? null : v)}><SelectTrigger className="h-9 w-full sm:w-48" aria-label="Topic"><SelectValue /></SelectTrigger>
              <SelectContent>{TOPICS.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent></Select>
            <Select value={status} onValueChange={(v) => set('status', v === 'all' ? null : v)}><SelectTrigger className="h-9 w-[calc(50%-0.25rem)] sm:w-48" aria-label="Status"><SelectValue /></SelectTrigger>
              <SelectContent>{STATUSES.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent></Select>
            <Select value={days} onValueChange={(v) => set('days', v === 'all' ? null : v)}><SelectTrigger className="h-9 w-[calc(50%-0.25rem)] sm:w-40" aria-label="When"><SelectValue /></SelectTrigger>
              <SelectContent>{PERIODS.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent></Select>
            {filtered && <Button size="sm" variant="ghost" onClick={clear}><X className="mr-1 h-4 w-4" aria-hidden="true" />Clear</Button>}
          </div>
          {q.error ? (
            <div className="rounded-xl border border-border px-4 py-10 text-center text-sm"><p className="text-destructive">{(q.error as Error).message}</p>
              <Button size="sm" variant="outline" className="mt-3" onClick={() => q.refetch()}>Try again</Button></div>
          ) : <EmailList rows={q.data?.rows} loading={q.isFetching} selected={openId} onOpen={(r) => setOpenId(r.id)} />}
          {(q.data?.total ?? 0) > PAGE && (
            <div className="mt-4 flex items-center justify-between gap-3 text-sm">
              <p className="text-muted-foreground">{count.format(page * PAGE + 1)}–{count.format(Math.min((page + 1) * PAGE, q.data!.total))} of {count.format(q.data!.total)}</p>
              <div className="flex gap-1.5">
                <Button size="sm" variant="outline" disabled={page === 0} onClick={() => set('page', page > 1 ? String(page - 1) : null)}><ChevronLeft className="mr-1 h-4 w-4" />Newer</Button>
                <Button size="sm" variant="outline" disabled={page + 1 >= pages} onClick={() => set('page', String(page + 1))}>Older<ChevronRight className="ml-1 h-4 w-4" /></Button>
              </div>
            </div>
          )}
          {q.data && <p className="mt-4 text-xs text-muted-foreground">
            {q.data.synced_at ? `Delivery updated ${fmtDate(q.data.synced_at)}. Emails written in the Zoho mailboxes appear within about 5 minutes of being sent.` : 'Waiting for the first update from our email service.'}
            {q.data.oldest && ` Emails since ${fmtDate(q.data.oldest)}${q.data.history_complete ? '' : '; older history is still loading'}.`}
            {' '}Click an email to see it as it went out. Sign-in codes and one-time links are always hidden.</p>}
        </>}
      </>}

      <EmailViewer email={open} onClose={() => setOpenId(null)}
        onPrev={at > 0 ? () => setOpenId(rows[at - 1].id) : null}
        onNext={at >= 0 && at < rows.length - 1 ? () => setOpenId(rows[at + 1].id) : null}
        next={at >= 0 ? [rows[at + 1]?.id, rows[at - 1]?.id] : []}
        onFollowUp={canWrite && open && open.category !== 'outreach' && open.topic !== 'alerts' ? (e) => { setCompose(followUp(e)); setOpenId(null); } : null} />
      <EmailComposer open={!!compose} onOpenChange={(o) => !o && setCompose(null)} start={compose} onSent={() => { q.refetch(); qc.invalidateQueries({ queryKey: inboxKey }); }} />
    </DashboardLayout>
  );
}
