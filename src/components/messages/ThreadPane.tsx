import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Archive, ArchiveRestore, ArrowDown, Ban, Bell, BellOff, ChevronDown, ChevronLeft, ChevronUp, ExternalLink, Flag, MoreVertical, Pin, PinOff, Search, X } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { useThread } from '@/hooks/useThread';
import type { InboxPrefs } from '@/hooks/useInbox';
import { callFn } from '@/lib/serverActions';
import { resolveFundraiserImage, transformedFundraiserImage } from '@/lib/fundraiserImages';
import { seenByOther, threadItems, type InboxRow, type Person, type ThreadMessage } from '@/lib/messaging';
import { canEditAt } from '../../../supabase/functions/_shared/message-rules.ts';
import { ReportDialog } from '@/components/fundraiser/campaign/ReportDialog';
import { Composer, type ComposerHandle } from './Composer';
import { MessageBubble, type BubbleActions } from './MessageBubble';
import { PersonAvatar } from './PersonAvatar';

const NEAR_BOTTOM_PX = 160;
const TEAM: Person = { id: 'team', name: 'CouponDonation team', team: true };

/**
 * One conversation, open: who it is with and what it is about, the messages (days, groups, times, ticks,
 * replies, reactions), live "typing…" and "Active now", search within it, the person's own settings
 * (pin, mute, archive), report and block, and the composer.
 */
export function ThreadPane({ row, me, onBack, onRead, onPrefs, onChanged }: {
  row: InboxRow; me: string; onBack: () => void; onRead: (cid: string) => Promise<void>; onPrefs: (cid: string, p: InboxPrefs) => Promise<boolean>; onChanged: () => void;
}) {
  const { toast } = useToast();
  const t = useThread(row.id, me);
  const live = useRef(t);
  live.current = t;
  const { sendRead } = t;
  const [replyTo, setReplyTo] = useState<ThreadMessage | null>(null);
  const [editing, setEditing] = useState<ThreadMessage | null>(null);
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState<{ type: 'message' | 'conversation'; id: string } | null>(null);
  const [toDelete, setToDelete] = useState<ThreadMessage | null>(null);
  const [blockAsk, setBlockAsk] = useState(false);
  const [searching, setSearching] = useState(false);
  const [q, setQ] = useState('');
  const [hit, setHit] = useState(0);
  const [highlight, setHighlight] = useState<string | null>(null);
  const [atBottom, setAtBottom] = useState(true);
  const [newBelow, setNewBelow] = useState(0);
  const scroller = useRef<HTMLDivElement>(null);
  const composer = useRef<ComposerHandle>(null);
  const firstScroll = useRef(true);
  const lastCount = useRef(0);
  // The read marker when the conversation opened, so the "new messages" line stays put while reading.
  const [unreadSince] = useState(row.unread > 0 ? row.my_read_at ?? new Date(0).toISOString() : null);

  const team = row.kind === 'team';
  const other = row.other ?? TEAM;
  const firstName = (other.name ?? '').split(' ')[0] || 'them';
  const otherReadAt = [row.other_read_at, t.liveReadAt].filter(Boolean).sort().pop() ?? null;
  const person = useCallback((uid: string): Person | null => {
    if (uid === me) return null;
    const p = row.people?.[uid];
    if (p) return p.team ? TEAM : p;
    if (team) return TEAM; // staff write as the CouponDonation team
    return uid === other.id ? other : { id: uid, name: 'CouponDonation member' };
  }, [row.people, me, team, other]);

  const items = useMemo(() => threadItems(t.messages, me, unreadSince), [t.messages, me, unreadSince]);
  const days = useMemo(() => {
    const out: { key: string; label: string; items: typeof items }[] = [];
    for (const it of items) {
      if (it.type === 'day') out.push({ key: it.key, label: it.label, items: [] });
      else if (out.length) out[out.length - 1].items.push(it);
    }
    return out;
  }, [items]);
  const byId = useMemo(() => new Map(t.messages.map((m) => [m.id, m])), [t.messages]);
  const lastMineSeen = useMemo(() => [...t.messages].reverse().find((m) => m.sender_id === me && !m.deleted_at && seenByOther(m, otherReadAt))?.id, [t.messages, me, otherReadAt]);
  const lastMine = useMemo(() => [...t.messages].reverse().find((m) => m.sender_id === me && !m.pending)?.id, [t.messages, me]);
  const matches = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? t.messages.filter((m) => !m.deleted_at && m.body.toLowerCase().includes(s)).map((m) => m.id) : [];
  }, [q, t.messages]);

  // Reading: on open and whenever something new arrives while this tab is in front.
  const read = useCallback(() => {
    if (document.visibilityState !== 'visible') return;
    const at = new Date().toISOString();
    void onRead(row.id);
    sendRead(at);
  }, [onRead, row.id, sendRead]);
  useEffect(() => {
    const newest = t.messages[t.messages.length - 1];
    if (newest && newest.sender_id !== me && !newest.pending && atBottom) read();
  }, [t.messages.length]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const onVis = () => { if (document.visibilityState === 'visible' && atBottom) read(); };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [read, atBottom]);
  useEffect(() => { read(); setReplyTo(null); setEditing(null); setSearching(false); setQ(''); firstScroll.current = true; }, [row.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Scrolling: open at the "new messages" line (or the end), follow new messages while at the end, and
  // otherwise count them on the "jump to latest" button.
  useLayoutEffect(() => {
    const el = scroller.current; if (!el || t.loading || !t.messages.length) return;
    if (firstScroll.current) {
      firstScroll.current = false;
      const line = el.querySelector('[data-unread-line]') as HTMLElement | null;
      if (line) el.scrollTop = line.offsetTop - 80; else el.scrollTop = el.scrollHeight;
      lastCount.current = t.messages.length;
      return;
    }
    const added = t.messages.length - lastCount.current;
    lastCount.current = t.messages.length;
    if (added <= 0) return;
    const newest = t.messages[t.messages.length - 1];
    if (atBottom || newest.sender_id === me) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    else setNewBelow((n) => n + added);
  }, [t.messages, t.loading]); // eslint-disable-line react-hooks/exhaustive-deps
  const onScroll = () => {
    const el = scroller.current; if (!el) return;
    const bottom = el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_BOTTOM_PX;
    if (bottom !== atBottom) setAtBottom(bottom);
    if (bottom && newBelow) { setNewBelow(0); read(); }
  };
  const toBottom = () => { const el = scroller.current; if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' }); setNewBelow(0); };

  const jump = useCallback((id: string) => {
    const el = document.getElementById(`msg-${id}`);
    if (!el) { toast({ title: 'That message is further back', description: 'Load earlier messages to see it.' }); return; }
    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    setHighlight(id);
    window.setTimeout(() => setHighlight((h) => (h === id ? null : h)), 1800);
  }, [toast]);
  useEffect(() => { if (matches.length) jump(matches[Math.min(hit, matches.length - 1)]); }, [hit, matches.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const fail = (error: string, blocked?: boolean) => toast({ title: blocked ? 'Not sent' : 'Something went wrong', description: error, variant: 'destructive' });

  const submit = async (text: string): Promise<boolean> => {
    if (editing) {
      setBusy(true);
      const r = await t.edit(editing.id, text);
      setBusy(false);
      if (r.data) { setEditing(null); if (r.error === 'redacted') toast({ title: 'Saved', description: 'Contact details were removed for safety.' }); return true; }
      fail(r.error ?? 'Your change wasn’t saved.', r.blocked);
      return false;
    }
    const reply = replyTo;
    setReplyTo(null);
    const pending = t.send(text, reply?.id);
    // The text moves into the conversation at once; a message the safety check refuses comes back to the box.
    void pending.then((r) => {
      if (r.data) { onChanged(); if (r.error === 'redacted') toast({ title: 'Sent', description: 'Contact details were removed for safety.' }); return; }
      if (r.blocked) {
        composer.current?.setText(text);
        fail(r.error ?? 'This message can’t be sent.', true);
      }
    });
    return true;
  };

  const actions: BubbleActions = useMemo(() => ({
    onReply: (m) => { setEditing(null); setReplyTo(m); },
    onEdit: (m) => { setReplyTo(null); setEditing(m); },
    onDelete: (m) => setToDelete(m),
    onReact: (m, emoji) => { void live.current.react(m.id, emoji).then((r) => { if (r.error) fail(r.error); }); },
    onReport: (m) => setReport({ type: 'message', id: m.id }),
    onCopy: (m) => { void navigator.clipboard?.writeText(m.body).then(() => toast({ title: 'Copied' }), () => toast({ title: 'Couldn’t copy', variant: 'destructive' })); },
    onRetry: (m) => { live.current.discard(m.id); void live.current.send(m.body, m.reply_to_id).then((r) => { if (r.error && r.error !== 'redacted' && !r.data) fail(r.error, r.blocked); }); },
    onJump: jump,
  }), [jump]); // eslint-disable-line react-hooks/exhaustive-deps

  const editLast = () => {
    const m = [...t.messages].reverse().find((x) => x.sender_id === me && !x.deleted_at && !x.pending);
    if (m && canEditAt(m.created_at, Date.now())) { setReplyTo(null); setEditing(m); }
  };

  const toggleBlock = async () => {
    setBlockAsk(false);
    const r = await callFn('fundraiser-actions', { action: 'block', conversation_id: row.id, blocked: row.status !== 'blocked' });
    if (r.error) fail(r.error); else { toast({ title: row.status === 'blocked' ? 'Conversation reopened' : 'Conversation closed' }); onChanged(); }
  };
  const pref = async (p: InboxPrefs, done: string) => { if (await onPrefs(row.id, p)) toast({ title: done }); else fail('That setting wasn’t saved.'); };

  const fundraiserPhoto = row.fundraiser ? transformedFundraiserImage(resolveFundraiserImage(row.fundraiser), 240, 72) : null;
  const fundraiserLink = row.fundraiser?.unique_slug ? `/f/${row.fundraiser.unique_slug}` : null;
  const status = t.typing ? 'typing…' : t.othersHere && !team ? 'Active now'
    : team ? (row.fundraiser ? `About ${row.fundraiser.title}` : 'Your messages with our team')
    : row.role === 'organizer' ? `Supporter · ${row.fundraiser?.title ?? ''}` : `Organizer · ${row.fundraiser?.title ?? ''}`;
  const closedText = row.closed === 'closed' ? (row.role === 'organizer' ? 'You closed this conversation. Reopen it from the menu to reply.' : 'The organizer closed this conversation.')
    : row.closed === 'blocked' ? 'You can’t message this person.' : row.closed === 'fundraiser' ? 'This fundraiser is no longer open for messages.' : null;

  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col bg-secondary/40" aria-label={`Conversation with ${other.name}`}>
      {/* header */}
      <header className="flex items-center gap-2 border-b border-border/70 bg-background/95 px-2 py-2 backdrop-blur md:px-4">
        <button type="button" onClick={onBack} aria-label="All conversations" className="flex h-10 w-10 items-center justify-center rounded-full text-foreground hover:bg-secondary md:hidden"><ChevronLeft className="h-5 w-5" /></button>
        <PersonAvatar person={other} size="md" online={t.othersHere && !team} />
        <div className="min-w-0 flex-1 px-1">
          <p className="truncate font-semibold leading-tight text-foreground">{other.name}</p>
          <p className={`truncate text-xs leading-tight ${t.typing ? 'font-medium text-primary' : 'text-muted-foreground'}`} aria-live="polite">{status}</p>
        </div>
        <button type="button" onClick={() => { setSearching((s) => !s); setQ(''); setHit(0); }} aria-label="Search this conversation" aria-pressed={searching}
          className={`flex h-10 w-10 items-center justify-center rounded-full hover:bg-secondary ${searching ? 'bg-secondary text-foreground' : 'text-muted-foreground'}`}><Search className="h-[1.15rem] w-[1.15rem]" /></button>
        {fundraiserLink && <Link to={fundraiserLink} aria-label="Open the fundraiser" className="hidden h-10 w-10 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground sm:flex"><ExternalLink className="h-[1.15rem] w-[1.15rem]" /></Link>}
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <button type="button" aria-label="Conversation options" className="flex h-10 w-10 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground"><MoreVertical className="h-5 w-5" /></button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            {fundraiserLink && <DropdownMenuItem asChild><Link to={fundraiserLink}><ExternalLink className="mr-2 h-4 w-4" />View fundraiser</Link></DropdownMenuItem>}
            <DropdownMenuItem onSelect={() => void pref({ pinned: !row.pinned }, row.pinned ? 'Unpinned' : 'Pinned to the top')}>{row.pinned ? <PinOff className="mr-2 h-4 w-4" /> : <Pin className="mr-2 h-4 w-4" />}{row.pinned ? 'Unpin' : 'Pin to top'}</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => void pref({ muted: !row.muted }, row.muted ? 'Email alerts are back on' : 'Muted: no emails about this conversation')}>{row.muted ? <Bell className="mr-2 h-4 w-4" /> : <BellOff className="mr-2 h-4 w-4" />}{row.muted ? 'Unmute' : 'Mute email alerts'}</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => void pref({ archived: !row.archived }, row.archived ? 'Moved back to your inbox' : 'Archived')}>{row.archived ? <ArchiveRestore className="mr-2 h-4 w-4" /> : <Archive className="mr-2 h-4 w-4" />}{row.archived ? 'Unarchive' : 'Archive'}</DropdownMenuItem>
            {!team && <>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => setReport({ type: 'conversation', id: row.id })}><Flag className="mr-2 h-4 w-4" />Report conversation</DropdownMenuItem>
              {row.role === 'organizer' && <DropdownMenuItem onSelect={() => row.status === 'blocked' ? void toggleBlock() : setBlockAsk(true)} className={row.status === 'blocked' ? '' : 'text-destructive focus:text-destructive'}><Ban className="mr-2 h-4 w-4" />{row.status === 'blocked' ? 'Reopen conversation' : 'Close conversation'}</DropdownMenuItem>}
            </>}
          </DropdownMenuContent>
        </DropdownMenu>
      </header>

      {searching && (
        <div className="flex items-center gap-2 border-b border-border/70 bg-background px-3 py-2 md:px-5">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <input autoFocus value={q} onChange={(e) => { setQ(e.target.value); setHit(0); }} placeholder="Search this conversation" aria-label="Search this conversation"
            onKeyDown={(e) => { if (e.key === 'Enter' && matches.length) setHit((h) => (h + 1) % matches.length); if (e.key === 'Escape') setSearching(false); }}
            className="h-9 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground" />
          <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{q.trim() ? (matches.length ? `${Math.min(hit, matches.length - 1) + 1} of ${matches.length}` : 'No results') : ''}</span>
          <button type="button" disabled={!matches.length} onClick={() => setHit((h) => (h - 1 + matches.length) % matches.length)} aria-label="Previous result" className="rounded-full p-1.5 text-muted-foreground hover:bg-secondary disabled:opacity-40"><ChevronUp className="h-4 w-4" /></button>
          <button type="button" disabled={!matches.length} onClick={() => setHit((h) => (h + 1) % matches.length)} aria-label="Next result" className="rounded-full p-1.5 text-muted-foreground hover:bg-secondary disabled:opacity-40"><ChevronDown className="h-4 w-4" /></button>
          <button type="button" onClick={() => setSearching(false)} aria-label="Close search" className="rounded-full p-1.5 text-muted-foreground hover:bg-secondary"><X className="h-4 w-4" /></button>
        </div>
      )}

      {/* messages */}
      <div className="relative min-h-0 flex-1">
        <div ref={scroller} onScroll={onScroll} role="log" aria-label="Messages" aria-live="polite" className="h-full overflow-y-auto overscroll-contain px-3 pb-6 md:px-6">
          {/* what this conversation is about */}
          <div className="mx-auto mb-2 mt-5 flex max-w-md flex-col items-center text-center">
            {t.hasEarlier ? (
              <button type="button" onClick={() => void t.loadEarlier()} className="rounded-full bg-background px-4 py-1.5 text-sm font-medium text-foreground ring-1 ring-border hover:bg-secondary">Load earlier messages</button>
            ) : (
              <>
                <PersonAvatar person={other} size="lg" />
                <p className="mt-3 font-display text-2xl leading-tight text-foreground">{other.name}</p>
                <p className="mt-1 text-sm text-muted-foreground">{team ? (row.fundraiser ? 'Messages from the CouponDonation team about your fundraiser' : 'Messages from the CouponDonation team. Reply here and a person on our team will answer.') : row.role === 'organizer' ? 'A supporter of your fundraiser' : 'Organizer of the fundraiser you wrote about'}</p>
                {fundraiserLink && (
                  <Link to={fundraiserLink} className="mt-4 flex w-full items-center gap-3 rounded-2xl bg-background p-2.5 text-left ring-1 ring-border/70 transition-colors hover:bg-secondary">
                    {fundraiserPhoto ? <img src={fundraiserPhoto} alt="" className="h-14 w-14 shrink-0 rounded-xl object-cover" loading="lazy" decoding="async" /> : <span className="h-14 w-14 shrink-0 rounded-xl bg-primary-20" aria-hidden="true" />}
                    <span className="min-w-0 flex-1"><span className="block truncate font-medium text-foreground">{row.fundraiser?.title}</span><span className="text-xs text-muted-foreground">View fundraiser</span></span>
                    <ExternalLink className="mr-1 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  </Link>
                )}
                {!team && <p className="mt-3 max-w-sm text-xs text-muted-foreground">Keep help on CouponDonation: payment apps, gift card codes and bank details are blocked here, and our safety team can review reported conversations.</p>}
              </>
            )}
          </div>

          {t.loading ? (
            <div className="space-y-3 pt-4">{[60, 40, 72, 52].map((w, i) => <div key={i} className={`flex ${i % 2 ? 'justify-end' : ''}`}><Skeleton className="h-10 rounded-2xl" style={{ width: `${w}%` }} /></div>)}</div>
          ) : days.map((day) => (
            // Each day is its own block, so its date pill stays pinned only while that day is on screen.
            <div key={day.key}>
              <div className="sticky top-2 z-10 my-3 flex justify-center"><span className="rounded-full bg-background/95 px-3 py-1 text-xs font-medium text-muted-foreground shadow-sm ring-1 ring-border/60 backdrop-blur">{day.label}</span></div>
              {day.items.map((it) => {
            if (it.type === 'day') return null;
            if (it.type === 'unread') return (
              <div key={it.key} data-unread-line className="my-4 flex items-center gap-3 text-xs font-semibold text-verify"><span className="h-px flex-1 bg-verify/40" />{it.count === 1 ? '1 new message' : `${it.count} new messages`}<span className="h-px flex-1 bg-verify/40" /></div>
            );
            const m = it.message;
            const mine = m.sender_id === me;
            const replyTarget = m.reply_to_id ? byId.get(m.reply_to_id) ?? null : null;
            return (
              <div key={it.key}>
                <MessageBubble message={m} me={me} sender={person(m.sender_id)} mine={mine} first={it.first} last={it.last}
                  seen={mine && seenByOther(m, otherReadAt)} canEdit={mine && canEditAt(m.created_at, Date.now())}
                  replyTo={replyTarget ?? (m.reply_to_id ? { ...m, id: m.reply_to_id, body: 'An earlier message', deleted_at: null } : null)}
                  replySender={replyTarget ? (replyTarget.sender_id === me ? 'You' : person(replyTarget.sender_id)?.name ?? null) : null}
                  team={team} highlight={highlight === m.id || (searching && matches[Math.min(hit, matches.length - 1)] === m.id)} actions={actions} />
                {mine && m.id === lastMine && (
                  <p className="mt-1 pr-1 text-right text-[11px] text-muted-foreground">{m.id === lastMineSeen ? 'Seen' : team ? 'Sent to the team' : 'Sent'}</p>
                )}
              </div>
            );
          })}
            </div>
          ))}

          {t.typing && (
            <div className="mt-3 flex items-end gap-2" aria-label={`${person(t.typing)?.name ?? 'Someone'} is typing`}>
              <PersonAvatar person={person(t.typing)} size="sm" />
              <span className="msg-typing inline-flex items-center gap-1 rounded-[1.35rem] bg-card px-4 py-3 ring-1 ring-border/70"><span /><span /><span /></span>
            </div>
          )}
        </div>

        {!atBottom && (
          <button type="button" onClick={toBottom} aria-label={newBelow ? `${newBelow} new messages. Jump to the latest` : 'Jump to the latest message'}
            className="absolute bottom-4 right-4 flex h-11 w-11 items-center justify-center rounded-full bg-background text-foreground shadow-md ring-1 ring-border transition-transform hover:-translate-y-0.5">
            <ArrowDown className="h-5 w-5" />
            {newBelow > 0 && <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[11px] font-semibold text-primary-foreground">{newBelow}</span>}
          </button>
        )}
      </div>

      {closedText ? (
        <p className="border-t border-border/70 bg-background px-5 py-4 text-center text-sm text-muted-foreground">{closedText}</p>
      ) : (
        <Composer ref={composer} conversationId={row.id} busy={busy}
          placeholder={team ? 'Reply to the CouponDonation team' : `Message ${firstName}`}
          replyTo={replyTo} replyName={replyTo ? (replyTo.sender_id === me ? 'yourself' : person(replyTo.sender_id)?.name ?? null) : null}
          editing={editing} onCancel={() => { setReplyTo(null); setEditing(null); }} onSubmit={submit} onTyping={t.sendTyping} onEditLast={editLast}
          note={team ? 'A person on the CouponDonation team reads your reply. You can also email support@coupondonation.com.' : 'Payment apps, codes and bank details are blocked. All support goes through CouponDonation.'} />
      )}

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this message for everyone?</AlertDialogTitle>
            <AlertDialogDescription>{team ? 'It disappears from this conversation for you and the team.' : `It disappears for you and ${other.name}.`} The CouponDonation safety team can still see deleted messages if a conversation is reported.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => { const m = toDelete; setToDelete(null); if (m) void t.remove(m.id).then((r) => { if (r.error) fail(r.error); else onChanged(); }); }}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={blockAsk} onOpenChange={setBlockAsk}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Close this conversation?</AlertDialogTitle>
            <AlertDialogDescription>{other.name} won’t be able to send you more messages about this fundraiser. You can reopen it later from this menu.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => void toggleBlock()}>Close conversation</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {report && <ReportDialog open onOpenChange={(o) => !o && setReport(null)} targetType={report.type} targetId={report.id} fundraiserId={row.fundraiser?.id} />}
    </section>
  );
}

export function ThreadPlaceholder() {
  return (
    <div className="hidden flex-1 flex-col items-center justify-center bg-secondary/40 px-8 text-center md:flex">
      <p className="font-display text-4xl text-foreground">Your messages</p>
      <p className="mt-2 max-w-sm text-sm text-muted-foreground">Pick a conversation to read it. Messages are about fundraisers: between organizers and the people who support them, and with the CouponDonation team.</p>
    </div>
  );
}
