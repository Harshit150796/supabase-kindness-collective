import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { ChevronDown, ChevronUp, Copy, FileText, ImageIcon, Loader2, Paperclip, Reply, RotateCcw, ShieldAlert } from 'lucide-react';
import { fmtDate } from '@/lib/adminApi';
import { sentThrough, topicLabel, type EmailRow } from '@/lib/emailTopics';
import { EmailStatus, PROBLEM, opensTracked } from '@/components/admin/EmailStatus';
import { emailLinks, fileSize, prefetchEmail, useEmailContent } from '@/components/admin/emails/useEmailContent';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { toast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

const stamp = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const full = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });
const short = (s: string) => stamp.format(new Date(s));

/** Our own picture hosts: the logo, share previews and fundraiser photos. Never trackers, so they always load. */
const OWN_IMAGES = 'https://share.coupondonation.com https://vbnbacowuoeeojjdrzzp.supabase.co';
const OWN_IMG = /^https:\/\/((www\.|share\.)?coupondonation\.com|vbnbacowuoeeojjdrzzp\.supabase\.co)\//i;

/**
 * The email inside a frame that can't run anything or follow a link (so a look never counts as a click, and never
 * uses a link meant for the recipient). Pictures from our own sites and pictures sent inside the email load;
 * pictures from anywhere else (which could tell the sender it was opened) load only after "Show all pictures".
 */
export function emailFrameDoc(html: string, allImages = false) {
  const img = allImages ? 'https: data:' : `https://coupondonation.com https://www.coupondonation.com data: ${OWN_IMAGES}`;
  const csp = allImages
    ? `default-src 'none'; img-src ${img}; style-src 'unsafe-inline'; font-src data:`
    : "default-src 'none'; img-src https://coupondonation.com https://www.coupondonation.com data: " + OWN_IMAGES + "; style-src 'unsafe-inline'; font-src data:";
  const head = `<meta http-equiv="Content-Security-Policy" content="${csp}">`
    + '<style>a{pointer-events:none;cursor:default}html,body{margin:0!important;height:auto!important;min-height:0!important}img{max-width:100%;height:auto}</style>';
  return /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, (m) => m + head) : `<!doctype html><html><head>${head}</head><body>${html}</body></html>`;
}

/** Pictures in the email from sites other than ours (shown only on request). */
export const outsideImages = (html: string) => [...html.matchAll(/<img\b[^>]*?\ssrc="(https?:[^"]+)"/gi)].filter((m) => !OWN_IMG.test(m[1])).length;

/** The sender as people saw it: "CouponDonation <support@…>" becomes a name and an address. */
export function splitSender(from: string | null | undefined) {
  const m = (from ?? '').match(/^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/);
  return m ? { name: m[1].trim() || null, address: m[2].trim() } : { name: null, address: (from ?? '').trim() || null };
}

function Frame({ html, allImages }: { html: string; allImages: boolean }) {
  const ref = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState(320);
  const fit = () => {
    const doc = ref.current?.contentDocument;
    // The body's own height: the page's would never be smaller than the frame.
    const h = Math.max(doc?.body?.scrollHeight ?? 0, doc?.body?.offsetHeight ?? 0);
    if (h) setHeight(Math.min(Math.max(h + 8, 200), 6000));
    // Pictures arrive after the first layout; fit again once they have.
    doc?.querySelectorAll('img').forEach((im) => { if (!im.complete) im.addEventListener('load', fit, { once: true }); });
  };
  return <iframe ref={ref} title="The email as it was sent" sandbox="allow-same-origin" srcDoc={emailFrameDoc(html, allImages)} onLoad={fit} style={{ height }} className="block w-full bg-white" />;
}

function Steps({ e }: { e: EmailRow }) {
  const bad = !!e.last_event && PROBLEM.has(e.last_event);
  const tracked = opensTracked(e);
  const unreported = e.provider === 'cpaas' || e.provider === 'zoho';
  const steps: Array<{ label: string; at?: string | null; done: boolean; note?: string; bad?: boolean }> = bad
    ? [{ label: 'Sent', at: e.sent_at, done: true }, { label: e.last_event === 'complained' ? 'Marked as spam' : e.last_event === 'suppressed' ? 'Not sent: address bounced before' : 'Bounced', at: e.problem_at, done: true, bad: true }]
    : [
      { label: 'Sent', at: e.sent_at, done: true },
      unreported ? { label: 'Delivered', done: false, note: 'Zoho doesn’t report it' }
        : { label: 'Delivered', at: e.delivered_at, done: !!e.delivered_at || ['delivered', 'opened', 'clicked'].includes(e.last_event ?? '') },
      e.opened_at || ['opened', 'clicked'].includes(e.last_event ?? '')
        ? { label: e.clicked_at ? 'Opened, link clicked' : 'Opened', at: e.opened_at, done: true }
        : { label: 'Opened', done: false, note: tracked ? 'Not yet' : 'Not tracked' },
    ];
  return (
    <ol className="grid grid-cols-3 gap-2" aria-label="Delivery">
      {steps.map((s) => (
        <li key={s.label} className={cn('border-t-2 pt-2', s.bad ? 'border-destructive' : s.done ? 'border-primary' : 'border-border')}>
          <p className={cn('text-sm font-medium', s.bad && 'text-destructive', !s.done && 'text-muted-foreground')}>{s.label}</p>
          <p className="text-xs text-muted-foreground">{s.done ? (s.at ? short(s.at) : 'Yes') : s.note}</p>
        </li>
      ))}
    </ol>
  );
}

const copy = async (text: string) => {
  try { await navigator.clipboard.writeText(text); toast({ title: 'Copied', description: text }); }
  catch { toast({ title: 'Could not copy', description: text, variant: 'destructive' }); }
};

function Address({ name, address }: { name?: string | null; address: string | null }) {
  return (
    <span className="group inline-flex max-w-full flex-wrap items-center gap-x-1.5">
      {name && <span className="font-medium text-foreground">{name}</span>}
      <span className={cn('break-all', name && 'text-muted-foreground')}>{address ?? '—'}</span>
      {address && <button type="button" onClick={() => copy(address)} aria-label={`Copy ${address}`}
        className="rounded p-0.5 text-muted-foreground opacity-60 hover:bg-muted hover:text-foreground group-hover:opacity-100"><Copy className="h-3 w-3" /></button>}
    </span>
  );
}

/**
 * One sent email, opened from Admin > Emails, a person's history or a fundraiser's Contact & emails tab: who
 * sent it, from which mailbox and through which service, who got it (and copies), what happened to it, the
 * email itself exactly as it went out (sign-in codes and one-time links hidden), its attachments and links.
 * J and K step through the list; the next email loads while this one is read.
 */
export function EmailViewer({ email, onClose, onPrev, onNext, onFollowUp, next }: {
  email: EmailRow | null; onClose: () => void; onPrev?: (() => void) | null; onNext?: (() => void) | null; onFollowUp?: ((e: EmailRow) => void) | null;
  /** The emails just before and after this one, to load ahead. */
  next?: (string | undefined)[];
}) {
  const qc = useQueryClient();
  const [view, setView] = useState<'email' | 'text'>('email');
  const [allImages, setAllImages] = useState(false);
  useEffect(() => { setView('email'); setAllImages(false); }, [email?.id]);
  const q = useEmailContent(email?.id ?? null);
  useEffect(() => { for (const id of next ?? []) if (id) void prefetchEmail(qc, id); }, [qc, next]);
  useEffect(() => {
    if (!email) return;
    const key = (ev: KeyboardEvent) => {
      const t = ev.target as HTMLElement | null;
      if (ev.metaKey || ev.ctrlKey || ev.altKey || (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      if (ev.key === 'j' && onNext) { ev.preventDefault(); onNext(); }
      if (ev.key === 'k' && onPrev) { ev.preventDefault(); onPrev(); }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [email, onNext, onPrev]);

  const c = q.data;
  const from = splitSender(c?.from_email ?? email?.from_email);
  const hasHtml = !!c?.html;
  const shown = view === 'text' || !hasHtml ? 'text' : 'email';
  const blocked = hasHtml && !allImages ? outsideImages(c!.html!) : 0;
  const links = emailLinks(c);
  const cc = (c?.cc ?? email?.cc ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  const history = email?.to?.user_id ? `/admin/emails?user=${email.to.user_id}` : email ? `/admin/emails?to=${encodeURIComponent(email.to_email)}` : '';

  return (
    <Sheet open={!!email} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full overflow-y-auto p-0 sm:max-w-3xl">
        {email && <div className="flex min-h-full flex-col">
          <SheetHeader className="space-y-1.5 border-b border-border px-5 pb-4 pt-5 text-left sm:px-7">
            <div className="flex items-center gap-1 pr-8">
              <p className="mr-auto text-xs text-muted-foreground">{email.category === 'team' ? 'Written by the team' : topicLabel(email.topic)}</p>
              {(onPrev || onNext) && <>
                <Button size="icon" variant="ghost" className="h-7 w-7" disabled={!onPrev} onClick={() => onPrev?.()} aria-label="Newer email (K)"><ChevronUp className="h-4 w-4" /></Button>
                <Button size="icon" variant="ghost" className="h-7 w-7" disabled={!onNext} onClick={() => onNext?.()} aria-label="Older email (J)"><ChevronDown className="h-4 w-4" /></Button>
              </>}
            </div>
            <SheetTitle className="break-words font-serif text-[1.7rem] font-normal leading-tight">{email.subject || '(no subject)'}</SheetTitle>
            <SheetDescription className="flex flex-wrap items-center gap-2"><EmailStatus row={email} /><span>{full.format(new Date(email.sent_at))}</span></SheetDescription>
          </SheetHeader>

          <div className="space-y-6 px-5 py-5 sm:px-7">
            <dl className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-x-3 gap-y-2.5 text-sm">
              <dt className="text-muted-foreground">From</dt>
              <dd><Address name={from.name} address={from.address} /></dd>
              {c?.reply_to && c.reply_to !== from.address && <><dt className="text-muted-foreground">Replies to</dt><dd><Address address={c.reply_to} /></dd></>}
              <dt className="text-muted-foreground">To</dt>
              <dd>
                <Address name={email.to?.name} address={email.to_email} />
                <Link to={history} onClick={onClose} className="mt-0.5 block w-fit text-xs text-primary underline-offset-4 hover:underline">Every email to them</Link>
              </dd>
              {cc.length > 0 && <><dt className="text-muted-foreground">Copy (cc)</dt><dd className="space-y-0.5">{cc.map((a) => <div key={a}><Address address={a} /></div>)}</dd></>}
              {email.sent_by?.name && <><dt className="text-muted-foreground">Written by</dt><dd>{email.sent_by.name}</dd></>}
              <dt className="text-muted-foreground">Sent through</dt><dd>{sentThrough({ provider: c?.provider ?? email.provider, from_address: email.from_address ?? from.address, category: email.category })}</dd>
              {email.fundraiser && <><dt className="text-muted-foreground">Fundraiser</dt><dd className="break-words"><Link className="text-primary underline-offset-4 hover:underline" to={`/admin/fundraisers?id=${email.fundraiser.id}&tab=contact`} onClick={onClose}>{email.fundraiser.title}</Link></dd></>}
            </dl>

            {(c?.provider ?? email.provider) === 'zoho' && c?.verified !== true && (
              <p className="flex items-start gap-2 rounded-lg bg-muted/60 px-3 py-2.5 text-xs text-muted-foreground">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                The receiving server couldn’t confirm this copy came from our Zoho mailbox. Copies that fail the check are never listed.
              </p>
            )}

            <Steps e={email} />

            <section aria-label="The email">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-sans text-sm font-medium">The email</h3>
                <div className="flex items-center gap-2">
                  {blocked > 0 && shown === 'email' && (
                    <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => setAllImages(true)}>
                      <ImageIcon className="mr-1 h-3.5 w-3.5" aria-hidden="true" />Show {blocked === 1 ? 'the picture' : `${blocked} pictures`} from other sites
                    </Button>
                  )}
                  {hasHtml && c?.text && (
                    <div className="inline-flex rounded-md bg-muted p-0.5 text-xs" role="tablist" aria-label="Show as">
                      {(['email', 'text'] as const).map((v) => (
                        <button key={v} type="button" role="tab" aria-selected={shown === v} onClick={() => setView(v)}
                          className={cn('rounded px-2.5 py-1 font-medium transition-colors', shown === v ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground')}>
                          {v === 'email' ? 'As sent' : 'Plain text'}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              <div className="overflow-hidden rounded-xl border border-border bg-white shadow-sm">
                {q.isLoading ? <p className="flex items-center gap-2 px-4 py-16 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Loading the email…</p>
                  : q.error ? <div className="px-4 py-10 text-center text-sm"><p className="text-destructive">{(q.error as Error).message}</p>
                    <Button size="sm" variant="outline" className="mt-3" onClick={() => q.refetch()}><RotateCcw className="mr-1.5 h-4 w-4" />Try again</Button></div>
                  : shown === 'email' && c?.html ? <Frame key={`${email.id}-${allImages}`} html={c.html} allImages={allImages} />
                  : c?.text ? <pre className="whitespace-pre-wrap break-words px-5 py-4 font-sans text-sm leading-relaxed text-[#1f2421]">{c.text}</pre>
                  : c?.written ? <pre className="whitespace-pre-wrap break-words px-5 py-4 font-sans text-sm leading-relaxed text-[#1f2421]">{c.written}</pre>
                  : <p className="px-4 py-10 text-center text-sm text-muted-foreground">{c?.state === 'gone'
                    ? 'Resend keeps an email’s text for about 30 days, and this one is older. Its sender, recipient and delivery are above.'
                    : 'The text of this email isn’t available right now. Try again in a few minutes.'}</p>}
              </div>
              {c?.hidden && <p className="mt-2 text-xs text-muted-foreground">Sign-in codes and one-time links are hidden here, so only the person it was sent to can use them.</p>}
            </section>

            {!!c?.attachments.length && (
              <section aria-label="Attachments">
                <h3 className="mb-1.5 flex items-center gap-1.5 font-sans text-sm font-medium"><Paperclip className="h-4 w-4" aria-hidden="true" />Attachments</h3>
                <ul className="grid gap-2 sm:grid-cols-2">
                  {c.attachments.map((f, i) => (
                    <li key={i} className="flex items-center gap-2.5 rounded-lg border border-border px-3 py-2 text-sm">
                      <FileText className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                      <span className="min-w-0 flex-1 truncate">{f.filename}</span>
                      <span className="shrink-0 text-xs text-muted-foreground">{fileSize(f.size)}</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-1.5 text-xs text-muted-foreground">Only the names are kept. The files stay in the sender’s mailbox.</p>
              </section>
            )}

            {links.length > 0 && (
              <section aria-label="Links in this email">
                <h3 className="mb-1.5 font-sans text-sm font-medium">Links in this email</h3>
                <ul className="space-y-1 text-xs">
                  {links.map((l) => <li key={l} className="break-all text-muted-foreground">{l}</li>)}
                </ul>
              </section>
            )}

            {(c?.provider_id || c?.resend_id) && (
              <p className="break-all text-[11px] text-muted-foreground/80">Reference: {c.resend_id ?? c.provider_id} · logged {fmtDate(email.sent_at)}</p>
            )}
          </div>

          <div className="sticky bottom-0 mt-auto flex flex-wrap gap-2 border-t border-border bg-background px-5 py-3 sm:px-7">
            {onFollowUp && <Button size="sm" onClick={() => onFollowUp(email)}><Reply className="mr-1.5 h-4 w-4" aria-hidden="true" />Follow up</Button>}
            <Button size="sm" variant="outline" onClick={() => copy(email.to_email)}><Copy className="mr-1.5 h-4 w-4" aria-hidden="true" />Copy address</Button>
            <Button size="sm" variant="ghost" asChild><Link to={history} onClick={onClose}>Their email history</Link></Button>
          </div>
        </div>}
      </SheetContent>
    </Sheet>
  );
}
