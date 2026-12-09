import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowUp, BellOff, ChevronLeft, ExternalLink, Loader2, Mail, MessageSquarePlus, Search, User } from 'lucide-react';
import { rpc } from '@/lib/adminApi';
import { callFn } from '@/lib/serverActions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { PLACEHOLDERS, SavedMessages, type SavedMessage } from './SavedMessages';

type Person = { user_id: string; name?: string | null; email?: string | null; team?: boolean } | null;
type Fundraiser = { id: string; title: string; unique_slug: string | null; status?: string | null } | null;
type Row = {
  id: string; status: string; last_message_at: string; team_read_at: string | null; person: Person; avatar_url: string | null; fundraiser: Fundraiser;
  last: { body: string; deleted: boolean; created_at: string; from_team: boolean } | null; waiting: boolean; unread: number;
};
type Inbox = { rows: Row[]; total: number; counts: { all: number; waiting: number; unread: number } };
type Msg = { id: string; body: string; created_at: string; status: string; from_team: boolean; sender: Person; edited_at: string | null; deleted_at: string | null;
  reactions: Record<string, string> | null; broadcast_id: string | null };
type Thread = { id: string; status: string; person: Person; avatar_url: string | null; fundraiser: Fundraiser; person_read_at: string | null; muted: boolean; email_notices: boolean; messages: Msg[] };
type Target = { conversation_id: string | null; person: Person; avatar_url: string | null; fundraiser: Fundraiser };
type Hit = { user_id: string; name: string | null; email: string | null; avatar_url: string | null; fundraiser: { id: string; title: string } | null };

const time = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' });
const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'short' });
const short = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });
const longDay = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
const daysAgo = (iso: string) => Math.round((new Date(new Date().toDateString()).getTime() - new Date(new Date(iso).toDateString()).getTime()) / 86_400_000);
const listTime = (iso: string) => { const d = daysAgo(iso); return d === 0 ? time.format(new Date(iso)) : d === 1 ? 'Yesterday' : d < 7 ? weekday.format(new Date(iso)) : short.format(new Date(iso)); };
const dayLabel = (iso: string) => { const d = daysAgo(iso); return d === 0 ? 'Today' : d === 1 ? 'Yesterday' : longDay.format(new Date(iso)); };
const nameOf = (p: Person) => p?.name || p?.email || 'Someone';
const initials = (s: string) => s.replace(/@.*$/, '').split(/[\s._-]+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?';

function Avatar({ name, url, size = 'md' }: { name: string; url?: string | null; size?: 'md' | 'lg' }) {
  const cls = size === 'lg' ? 'h-11 w-11 text-sm' : 'h-10 w-10 text-xs';
  return url ? <img src={url} alt="" className={cn(cls, 'shrink-0 rounded-full bg-muted object-cover')} loading="lazy" decoding="async" />
    : <span aria-hidden="true" className={cn(cls, 'flex shrink-0 items-center justify-center rounded-full bg-verify font-semibold text-verify-foreground')}>{initials(name)}</span>;
}

/** Finds a person to write to (name, email or @username). */
function NewMessageDialog({ open, onOpenChange, onPick }: { open: boolean; onOpenChange: (o: boolean) => void; onPick: (uid: string) => void }) {
  const [q, setQ] = useState('');
  const [dq, setDq] = useState('');
  useEffect(() => { const t = setTimeout(() => setDq(q), 200); return () => clearTimeout(t); }, [q]);
  const hits = useQuery({ queryKey: ['adm-find-people', dq], queryFn: () => rpc<Hit[]>('admin_find_people', { _search: dq, _limit: 8 }), enabled: dq.trim().length >= 2 });
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader><DialogTitle>New message</DialogTitle><DialogDescription>Write to anyone with an account. Organizers get it in their fundraiser’s thread with the team.</DialogDescription></DialogHeader>
        <div className="relative"><Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" aria-hidden="true" />
          <Input autoFocus className="pl-8" placeholder="Name, email or @username" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Find a person" /></div>
        <ul className="max-h-80 space-y-0.5 overflow-y-auto">
          {hits.isFetching && !hits.data && <li className="px-2 py-4 text-sm text-muted-foreground">Searching…</li>}
          {dq.trim().length >= 2 && hits.data?.length === 0 && <li className="px-2 py-4 text-sm text-muted-foreground">No one matches.</li>}
          {(hits.data ?? []).map((h) => (
            <li key={h.user_id}><button type="button" onClick={() => { onPick(h.user_id); onOpenChange(false); setQ(''); }} className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-muted">
              <Avatar name={h.name || h.email || '?'} url={h.avatar_url} />
              <span className="min-w-0"><span className="block truncate text-sm font-medium">{h.name || h.email}</span>
                <span className="block truncate text-xs text-muted-foreground">{h.email}{h.fundraiser ? ` · runs “${h.fundraiser.title}”` : ''}</span></span>
            </button></li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}

/** The team's side of a thread: the person on the left, the team on the right, newest at the bottom. */
function ThreadView({ cid, target, onBack, onSent }: { cid: string | null; target: Target | null; onBack: () => void; onSent: (cid: string) => void }) {
  const qc = useQueryClient();
  const t = useQuery({ queryKey: ['adm-team-thread', cid], queryFn: () => rpc<Thread>('admin_team_thread', { _cid: cid, _mark_read: true }), enabled: !!cid, refetchInterval: 10_000 });
  const [text, setText] = useState('');
  const [template, setTemplate] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLTextAreaElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const th = t.data;
  const person = th?.person ?? target?.person ?? null;
  const fundraiser = th ? th.fundraiser : target?.fundraiser ?? null;
  const avatar = th?.avatar_url ?? target?.avatar_url ?? null;
  const msgs = th?.messages ?? [];
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [msgs.length, cid]);
  useEffect(() => { setText(''); setTemplate(null); }, [cid, target?.person?.user_id]);
  // Opening a conversation marks it read for the team at once (even when it was loaded ahead on hover).
  useEffect(() => {
    if (!cid) return;
    void rpc<Thread>('admin_team_thread', { _cid: cid, _mark_read: true })
      .then((d) => { qc.setQueryData(['adm-team-thread', cid], d); void qc.invalidateQueries({ queryKey: ['adm-team-inbox'] }); })
      .catch(() => undefined);
  }, [cid, qc]);
  useEffect(() => { if (t.data) void qc.invalidateQueries({ queryKey: ['adm-team-inbox'] }); }, [t.data?.messages.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const lastTeam = [...msgs].reverse().find((m) => m.from_team);
  const seen = !!(lastTeam && th?.person_read_at && th.person_read_at >= lastTeam.created_at);

  const send = async () => {
    const body = text.trim();
    if (!body || busy) return;
    setBusy(true);
    const r = await callFn<{ conversation_id: string }>('admin-contact', { action: 'message', body, template_id: template,
      ...(cid ? { conversation_id: cid } : { user_id: person?.user_id }) });
    setBusy(false);
    if (r.error || !r.data) return toast({ title: 'Not sent', description: r.error ?? 'Please try again.', variant: 'destructive' });
    setText(''); setTemplate(null);
    if (!cid) onSent(r.data.conversation_id);
    await qc.invalidateQueries({ queryKey: ['adm-team-thread', r.data.conversation_id] });
    void qc.invalidateQueries({ queryKey: ['adm-team-inbox'] });
    box.current?.focus();
  };
  const use = (m: SavedMessage) => { setText(m.body); setTemplate(m.id); requestAnimationFrame(() => box.current?.focus()); };

  if (!cid && !target) return (
    <div className="hidden flex-1 flex-col items-center justify-center px-8 text-center md:flex">
      <img src="/brand/logo-256.webp" alt="" width={56} height={56} className="h-14 w-14 opacity-90" />
      <p className="mt-4 font-display text-3xl text-foreground">Team inbox</p>
      <p className="mt-2 max-w-sm text-sm text-muted-foreground">Everything organizers and other people write to the CouponDonation team, and what the team sends them. Pick a conversation or start a new one.</p>
    </div>
  );

  let lastDay = '';
  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col bg-muted/30" aria-label={`Conversation with ${nameOf(person)}`}>
      <header className="flex items-center gap-3 border-b border-border bg-background px-3 py-2.5 md:px-5">
        <Button size="icon" variant="ghost" className="md:hidden" onClick={onBack} aria-label="All conversations"><ChevronLeft className="h-5 w-5" /></Button>
        <Avatar name={nameOf(person)} url={avatar} size="lg" />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold text-foreground">{nameOf(person)}</p>
          <p className="truncate text-xs text-muted-foreground">{person?.email}{fundraiser ? ` · organizer of “${fundraiser.title}”` : ' · their own thread with the team'}</p>
        </div>
        <div className="flex shrink-0 gap-1">
          {person && <Button size="sm" variant="ghost" asChild className="hidden sm:inline-flex"><Link to={`/admin/emails?user=${person.user_id}`}><Mail className="mr-1.5 h-4 w-4" />Emails</Link></Button>}
          {fundraiser && <Button size="sm" variant="ghost" asChild><Link to={`/admin/fundraisers?id=${fundraiser.id}&tab=contact`} aria-label="Open the fundraiser"><ExternalLink className="h-4 w-4 sm:mr-1.5" /><span className="hidden sm:inline">Fundraiser</span></Link></Button>}
          {person && <Button size="sm" variant="ghost" asChild><Link to={`/admin/profiles?uid=${person.user_id}`} aria-label="Their profile"><User className="h-4 w-4" /></Link></Button>}
        </div>
      </header>
      {th && (!th.email_notices || th.muted) && (
        <p className="flex items-center gap-2 border-b border-border bg-background px-5 py-2 text-xs text-muted-foreground"><BellOff className="h-3.5 w-3.5" aria-hidden="true" />
          {th.muted ? 'They muted this conversation, so they won’t get an email about new messages.' : 'They turned off message emails, so they’ll only see new messages on the site.'}</p>
      )}
      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-4 md:px-6">
        {cid && t.isLoading ? <div className="space-y-3">{[50, 70, 40].map((w, i) => <div key={i} className={cn('flex', i % 2 && 'justify-end')}><Skeleton className="h-12 rounded-2xl" style={{ width: `${w}%` }} /></div>)}</div>
          : !msgs.length ? <p className="mx-auto mt-16 max-w-xs text-center text-sm text-muted-foreground">No messages with {nameOf(person)} yet. What you send shows in their CouponDonation messages, and they get an email saying they have a new message.</p>
          : msgs.map((m) => {
            const d = dayLabel(m.created_at);
            const head = d !== lastDay ? d : null;
            lastDay = d;
            return (
              <div key={m.id}>
                {head && <p className="my-3 text-center"><span className="rounded-full bg-background px-3 py-1 text-xs font-medium text-muted-foreground shadow-sm ring-1 ring-border/60">{head}</span></p>}
                <div className={cn('mt-1.5 flex', m.from_team ? 'justify-end' : 'justify-start')}>
                  <div className={cn('max-w-[min(34rem,85%)] rounded-[1.25rem] px-3.5 py-2', m.from_team ? 'rounded-br-md bg-primary text-primary-foreground' : 'rounded-bl-md bg-background ring-1 ring-border/70')}>
                    {m.from_team && <p className="mb-0.5 text-[11px] font-medium opacity-80">{m.sender?.name || 'CouponDonation team'}{m.broadcast_id ? ' · sent to many' : ''}</p>}
                    <p className={cn('whitespace-pre-wrap break-words text-[0.95rem] leading-relaxed', m.deleted_at && 'italic opacity-75')}>{m.deleted_at ? 'Deleted by the sender' : m.body}</p>
                    <p className={cn('mt-0.5 text-right text-[11px]', m.from_team ? 'text-primary-foreground/75' : 'text-muted-foreground')}>
                      {m.edited_at && !m.deleted_at ? 'Edited · ' : ''}{time.format(new Date(m.created_at))}
                      {m.reactions && Object.keys(m.reactions).length > 0 && <span className="ml-1.5">{Object.values(m.reactions).join(' ')}</span>}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        {lastTeam && msgs[msgs.length - 1]?.id === lastTeam.id && <p className="mt-1 pr-1 text-right text-[11px] text-muted-foreground">{seen ? 'Seen' : 'Sent'}</p>}
        <div ref={end} />
      </div>
      <div className="border-t border-border bg-background px-3 py-3 md:px-5">
        <div className="mb-2 flex flex-wrap items-center gap-1.5">
          <SavedMessages onUse={use} current={text} />
          {PLACEHOLDERS.map(([p, w]) => (
            <button key={p} type="button" title={`Becomes ${w}`} onClick={() => { setText((s) => `${s}${s && !s.endsWith(' ') ? ' ' : ''}${p}`); box.current?.focus(); }}
              className="hidden h-8 rounded-full bg-muted px-2.5 font-mono text-xs text-muted-foreground hover:text-foreground sm:inline-block">{p}</button>
          ))}
        </div>
        <div className="flex items-end gap-2">
          <textarea ref={box} value={text} rows={2} maxLength={2000} onChange={(e) => setText(e.target.value)} aria-label={`Message ${nameOf(person)}`}
            onKeyDown={(e) => {
              // Enter sends with a keyboard; on phones Return starts a new line and the button sends.
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && window.matchMedia('(pointer: fine)').matches) { e.preventDefault(); void send(); }
            }}
            placeholder={`Write to ${nameOf(person).split(' ')[0]} as the CouponDonation team`}
            className="max-h-48 min-h-[2.75rem] flex-1 resize-y rounded-2xl bg-muted/70 px-4 py-2.5 text-[0.95rem] outline-none ring-primary/30 placeholder:text-muted-foreground focus-visible:ring-2" />
          <Button size="icon" className="h-11 w-11 shrink-0 rounded-full" onClick={() => void send()} disabled={busy || !text.trim()} aria-label="Send">
            {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <ArrowUp className="h-5 w-5" />}
          </Button>
        </div>
        <p className="mt-1.5 hidden text-[11px] text-muted-foreground sm:block">Enter sends, Shift+Enter starts a new line. They see it in their CouponDonation messages and get an email saying they have a new message.</p>
      </div>
    </section>
  );
}

/**
 * Admin > Messages > Team inbox (founder request, Dec 9, 2026: "keep the message option in the admin portal easy
 * to use"). Every conversation with the CouponDonation team, WhatsApp-style: who wrote last, what's waiting for an
 * answer and what's unread, and the conversation beside it with a reply box, saved messages and name fill-ins.
 */
export function TeamInbox() {
  const [params, setParams] = useSearchParams();
  const cid = params.get('c');
  const forUser = params.get('user');
  const [filter, setFilter] = useState<'all' | 'waiting' | 'unread'>('all');
  const [search, setSearch] = useState('');
  const [dq, setDq] = useState('');
  const [newOpen, setNewOpen] = useState(false);
  useEffect(() => { const t = setTimeout(() => setDq(search), 250); return () => clearTimeout(t); }, [search]);
  const inbox = useQuery({ queryKey: ['adm-team-inbox', filter, dq], queryFn: () => rpc<Inbox>('admin_team_inbox', { _filter: filter, _search: dq, _limit: 100, _offset: 0 }),
    placeholderData: keepPreviousData, refetchInterval: 15_000 });
  // Opened for one person (from their emails or a search): their thread if it exists, or a fresh one.
  const target = useQuery({ queryKey: ['adm-team-target', forUser], queryFn: () => rpc<Target>('admin_team_thread_for', { _uid: forUser }), enabled: !!forUser && !cid });
  useEffect(() => {
    if (target.data?.conversation_id && !cid) setParams((p) => { p.set('c', target.data!.conversation_id!); p.delete('user'); return p; }, { replace: true });
  }, [target.data, cid, setParams]);
  const go = (id: string | null) => setParams((p) => { if (id) p.set('c', id); else p.delete('c'); p.delete('user'); return p; });
  const qc = useQueryClient();
  const prefetch = (id: string) => void qc.prefetchQuery({ queryKey: ['adm-team-thread', id], queryFn: () => rpc<Thread>('admin_team_thread', { _cid: id, _mark_read: false }), staleTime: 15_000 });
  const counts = inbox.data?.counts;
  const active = !!cid || !!forUser;
  const rows = useMemo(() => inbox.data?.rows ?? [], [inbox.data]);

  return (
    <div className="flex h-[calc(100dvh-19rem)] min-h-[28rem] overflow-hidden rounded-2xl border border-border bg-background md:h-[calc(100dvh-13rem)] md:min-h-[32rem]">
      <aside className={cn('w-full shrink-0 flex-col border-r border-border md:flex md:w-[22rem]', active ? 'hidden' : 'flex')} aria-label="Team conversations">
        <div className="space-y-2.5 border-b border-border p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="font-display text-2xl leading-none">Team inbox</p>
            <Button size="sm" onClick={() => setNewOpen(true)}><MessageSquarePlus className="mr-1.5 h-4 w-4" />New</Button>
          </div>
          <div className="relative"><Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" aria-hidden="true" />
            <Input className="h-9 rounded-full pl-8" placeholder="Search people and fundraisers" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search team conversations" /></div>
          <div className="flex gap-1.5" role="tablist" aria-label="Show">
            {([['all', 'All'], ['waiting', 'Needs a reply'], ['unread', 'Unread']] as const).map(([v, l]) => (
              <button key={v} type="button" role="tab" aria-selected={filter === v} onClick={() => setFilter(v)}
                className={cn('h-7 rounded-full px-3 text-xs font-medium', filter === v ? 'bg-ink text-ink-foreground' : 'bg-muted text-foreground hover:bg-muted/70')}>
                {l}{counts && v !== 'all' && counts[v] > 0 ? ` ${counts[v]}` : ''}
              </button>
            ))}
          </div>
        </div>
        <nav className="min-h-0 flex-1 overflow-y-auto p-1.5">
          {inbox.isLoading ? [0, 1, 2, 3].map((i) => <Skeleton key={i} className="m-1.5 h-16 rounded-xl" />)
            : !rows.length ? <p className="px-4 py-10 text-center text-sm text-muted-foreground">{filter === 'waiting' ? 'Nothing is waiting for an answer.' : filter === 'unread' ? 'You’re all caught up.' : 'No conversations yet. Start one with New.'}</p>
            : rows.map((r) => (
              <button key={r.id} type="button" onClick={() => go(r.id)} onMouseEnter={() => prefetch(r.id)} onFocus={() => prefetch(r.id)}
                className={cn('flex w-full items-start gap-3 rounded-xl px-2.5 py-2.5 text-left transition-colors hover:bg-muted/60', cid === r.id && 'bg-primary/[0.07] hover:bg-primary/10')}>
                <Avatar name={nameOf(r.person)} url={r.avatar_url} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline gap-2">
                    <span className={cn('min-w-0 flex-1 truncate text-sm', r.unread ? 'font-semibold text-foreground' : 'font-medium text-foreground')}>{nameOf(r.person)}</span>
                    <span className={cn('shrink-0 text-[11px] tabular-nums', r.unread ? 'font-semibold text-primary' : 'text-muted-foreground')}>{listTime(r.last?.created_at ?? r.last_message_at)}</span>
                  </span>
                  <span className="mt-0.5 flex items-center gap-2">
                    <span className={cn('min-w-0 flex-1 truncate text-xs', r.unread ? 'text-foreground' : 'text-muted-foreground')}>
                      {r.last ? `${r.last.from_team ? 'Team: ' : ''}${r.last.deleted ? 'Message deleted' : r.last.body}` : 'No messages yet'}
                    </span>
                    {r.unread > 0 ? <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-semibold text-primary-foreground">{r.unread}</span>
                      : r.waiting ? <span className="h-2 w-2 rounded-full bg-verify" aria-label="Needs a reply" /> : null}
                  </span>
                  <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">{r.fundraiser ? r.fundraiser.title : 'Personal'}</span>
                </span>
              </button>
            ))}
        </nav>
      </aside>
      <div className={cn('min-h-0 min-w-0 flex-1', active ? 'flex' : 'hidden md:flex')}>
        {!cid && forUser && target.isLoading
          ? <div className="flex flex-1 items-center justify-center text-sm text-muted-foreground"><Loader2 className="mr-2 h-4 w-4 animate-spin" />Opening…</div>
          : <ThreadView cid={cid} target={!cid && forUser ? target.data ?? null : null} onBack={() => go(null)} onSent={(id) => go(id)} />}
      </div>
      <NewMessageDialog open={newOpen} onOpenChange={setNewOpen} onPick={(uid) => setParams((p) => { p.delete('c'); p.set('user', uid); return p; })} />
    </div>
  );
}
