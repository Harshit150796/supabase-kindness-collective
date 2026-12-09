import { useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { HeartHandshake, Loader2, Megaphone, RotateCcw, Send, Users } from 'lucide-react';
import { rpc } from '@/lib/adminApi';
import { callFn } from '@/lib/serverActions';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { toast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { PLACEHOLDERS, SavedMessages, type SavedMessage } from './SavedMessages';

type Audience = 'organizers' | 'donors' | 'everyone';
type Sizes = Record<Audience, number>;
type Sent = { id: string; created_at: string; audience: Audience; body: string; recipients: number; read: number; replied: number; sent_by: { name?: string | null } | null };

const AUDIENCES: { id: Audience; label: string; note: string; icon: typeof Users }[] = [
  { id: 'organizers', label: 'Fundraiser organizers', note: 'In each fundraiser’s thread with the team', icon: HeartHandshake },
  { id: 'donors', label: 'Donors', note: 'People who gave while signed in', icon: Users },
  { id: 'everyone', label: 'Everyone', note: 'Every account, organizers and donors included', icon: Megaphone },
];
const count = new Intl.NumberFormat('en-US');
const when = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const fill = (text: string, name: string, fundraiser: string | null) => text.replaceAll('{first_name}', name).replaceAll('{fundraiser}', fundraiser ?? 'your fundraiser');

/**
 * Admin > Messages > Send to many (founder request, Dec 9, 2026: "send the same message to everyone at once …
 * everyone receives an email saying they received a new message with the link"). Pick who gets it (organizers,
 * donors or everyone, with how many people that is), write it or take a saved message, see how it reads for one
 * person and the email they'll get, and send. Each person gets it in their own thread with the team, so replies
 * come back to the Team inbox. Earlier sends show how many people read and answered, and can be sent again.
 */
export function Broadcast() {
  const qc = useQueryClient();
  const sizes = useQuery({ queryKey: ['adm-team-audience'], queryFn: () => rpc<Sizes>('admin_team_audience') });
  const history = useQuery({ queryKey: ['adm-team-broadcasts'], queryFn: () => rpc<Sent[]>('admin_team_broadcasts', { _limit: 30 }), refetchInterval: 30_000 });
  const [audience, setAudience] = useState<Audience>('organizers');
  const [text, setText] = useState('');
  const [template, setTemplate] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLTextAreaElement>(null);
  const n = sizes.data?.[audience] ?? 0;
  const preview = useMemo(() => fill(text.trim(), 'Maria', audience === 'donors' ? null : 'Groceries for the Lopez family'), [text, audience]);
  const fundraiserWarning = text.includes('{fundraiser}') && audience !== 'organizers';

  const use = (m: SavedMessage) => { setText(m.body); setTemplate(m.id); requestAnimationFrame(() => box.current?.focus()); };
  const send = async () => {
    setBusy(true);
    const r = await callFn<{ recipients: number }>('admin-contact', { action: 'broadcast', audience, body: text.trim(), template_id: template });
    setBusy(false);
    setConfirm(false);
    if (r.error || !r.data) return toast({ title: 'Not sent', description: r.error ?? 'Please try again.', variant: 'destructive' });
    toast({ title: `Sent to ${count.format(r.data.recipients)} ${r.data.recipients === 1 ? 'person' : 'people'}`, description: 'Each gets an email saying they have a new message, within about 5 minutes.' });
    setText(''); setTemplate(null);
    void qc.invalidateQueries({ queryKey: ['adm-team-broadcasts'] });
    void qc.invalidateQueries({ queryKey: ['adm-team-inbox'] });
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
      <section className="space-y-5" aria-label="Write a message to many people">
        <div>
          <h2 className="font-sans text-sm font-medium">Who gets it</h2>
          <div className="mt-2 grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Who gets it">
            {AUDIENCES.map((a) => (
              <button key={a.id} type="button" role="radio" aria-checked={audience === a.id} onClick={() => setAudience(a.id)}
                className={cn('rounded-2xl border px-4 py-3 text-left transition-colors', audience === a.id ? 'border-primary bg-primary/[0.06] ring-1 ring-primary' : 'border-border hover:bg-muted/50')}>
                <a.icon className={cn('h-5 w-5', audience === a.id ? 'text-primary' : 'text-muted-foreground')} aria-hidden="true" />
                <span className="mt-2 block text-sm font-semibold text-foreground">{a.label}</span>
                <span className="mt-0.5 block font-display text-3xl leading-none tabular-nums text-foreground">{sizes.isLoading ? '…' : count.format(sizes.data?.[a.id] ?? 0)}</span>
                <span className="mt-1 block text-xs text-muted-foreground">{a.note}</span>
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">The team and people whose messaging was turned off are left out.</p>
        </div>

        <div>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-sans text-sm font-medium">Message</h2>
            <div className="flex flex-wrap items-center gap-1.5">
              {PLACEHOLDERS.map(([p, w]) => (
                <button key={p} type="button" title={`Becomes ${w}`} onClick={() => { setText((s) => `${s}${s && !s.endsWith(' ') ? ' ' : ''}${p}`); box.current?.focus(); }}
                  className="h-8 rounded-full bg-muted px-2.5 font-mono text-xs text-muted-foreground hover:text-foreground">{p}</button>
              ))}
              <SavedMessages onUse={use} current={text} align="end" />
            </div>
          </div>
          <textarea ref={box} value={text} onChange={(e) => { setText(e.target.value); if (!e.target.value) setTemplate(null); }} rows={8} maxLength={2000}
            placeholder="Hi {first_name}, …" aria-label="Message"
            className="w-full resize-y rounded-2xl border border-border bg-background px-4 py-3 text-[0.95rem] leading-relaxed outline-none ring-primary/30 focus-visible:ring-2" />
          <div className="mt-1 flex items-center justify-between text-xs text-muted-foreground">
            <span>{fundraiserWarning ? 'People without a fundraiser see “your fundraiser” in place of {fundraiser}.' : 'Write as the CouponDonation team. Replies come back to the Team inbox.'}</span>
            <span className="tabular-nums">{text.length} / 2,000</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button size="lg" onClick={() => setConfirm(true)} disabled={!text.trim() || !n || busy}>
            {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}Send to {count.format(n)} {n === 1 ? 'person' : 'people'}
          </Button>
          {text && <Button variant="ghost" onClick={() => { setText(''); setTemplate(null); }}>Clear</Button>}
        </div>
      </section>

      <aside className="space-y-5" aria-label="Preview and earlier messages">
        <div className="rounded-2xl bg-muted/40 p-4">
          <p className="text-xs font-medium text-muted-foreground">How Maria sees it on CouponDonation</p>
          <div className="mt-3 flex items-end gap-2">
            <img src="/brand/logo-256.webp" alt="" width={32} height={32} className="h-8 w-8 rounded-full bg-background p-0.5 ring-1 ring-border" />
            <div className="max-w-[85%] rounded-[1.25rem] rounded-bl-md bg-background px-3.5 py-2 text-[0.95rem] leading-relaxed ring-1 ring-border/70">
              <p className="mb-0.5 text-[11px] font-medium text-muted-foreground">CouponDonation team</p>
              <p className="whitespace-pre-wrap break-words">{preview || <span className="text-muted-foreground">Your message shows here.</span>}</p>
            </div>
          </div>
          <div className="mt-4 rounded-xl bg-background p-3.5 text-sm ring-1 ring-border/70">
            <p className="text-xs text-muted-foreground">And the email she gets, from support@coupondonation.com</p>
            <p className="mt-1.5 font-medium">New message from the CouponDonation team</p>
            <p className="mt-1.5 text-muted-foreground">Hi Maria, the CouponDonation team sent you a message. Open your messages to read it and reply.</p>
            <span className="mt-2 inline-block rounded-full bg-primary px-3 py-1 text-xs font-medium text-primary-foreground">Open messages</span>
          </div>
        </div>

        <div>
          <h2 className="font-sans text-sm font-medium">Sent before</h2>
          {history.isLoading ? <Skeleton className="mt-2 h-24 rounded-xl" />
            : !history.data?.length ? <p className="mt-2 text-sm text-muted-foreground">Nothing sent to many people yet.</p>
            : (
              <ul className="mt-2 space-y-2">
                {history.data.map((b) => (
                  <li key={b.id} className="rounded-xl border border-border p-3">
                    <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs text-muted-foreground">
                      <span>{AUDIENCES.find((a) => a.id === b.audience)?.label} · {when.format(new Date(b.created_at))}{b.sent_by?.name ? ` · ${b.sent_by.name}` : ''}</span>
                      <span className="tabular-nums">{count.format(b.recipients)} sent · {count.format(b.read)} read · {count.format(b.replied)} replied</span>
                    </div>
                    <p className="mt-1.5 line-clamp-3 whitespace-pre-wrap text-sm">{b.body}</p>
                    <Button size="sm" variant="ghost" className="mt-1 h-7 px-2 text-xs" onClick={() => { setText(b.body); setAudience(b.audience); setTemplate(null); box.current?.focus(); }}>
                      <RotateCcw className="mr-1 h-3.5 w-3.5" />Use again
                    </Button>
                  </li>
                ))}
              </ul>
            )}
        </div>
      </aside>

      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Send to {count.format(n)} {n === 1 ? 'person' : 'people'}?</AlertDialogTitle>
            <AlertDialogDescription>
              {AUDIENCES.find((a) => a.id === audience)?.label}: each gets this message in their CouponDonation messages and an email saying they have a new message. It can’t be unsent.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <p className="max-h-40 overflow-y-auto whitespace-pre-wrap rounded-lg bg-muted/60 px-3 py-2 text-sm">{preview}</p>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={(e) => { e.preventDefault(); void send(); }} disabled={busy}>{busy ? 'Sending…' : 'Send'}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
