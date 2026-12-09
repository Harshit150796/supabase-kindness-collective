import { memo, useEffect, useState } from 'react';
import { AlertCircle, Check, CheckCheck, Clock3, Copy, CornerUpLeft, Flag, MoreHorizontal, Pencil, Plus, SmilePlus, Trash2 } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { safeHref } from '@/lib/safeUrl';
import { bigEmoji, fullStamp, linkParts, reactionSummary, timeOfDay, type Person, type ThreadMessage } from '@/lib/messaging';
import { QUICK_REACTIONS } from '../../../supabase/functions/_shared/message-rules.ts';
import { EmojiPicker } from './EmojiPicker';
import { PersonAvatar } from './PersonAvatar';

export type BubbleActions = {
  onReply: (m: ThreadMessage) => void;
  onEdit: (m: ThreadMessage) => void;
  onDelete: (m: ThreadMessage) => void;
  onReact: (m: ThreadMessage, emoji: string | null) => void;
  onReport: (m: ThreadMessage) => void;
  onCopy: (m: ThreadMessage) => void;
  onRetry: (m: ThreadMessage) => void;
  onJump: (id: string) => void;
};

function Body({ text, mine }: { text: string; mine: boolean }) {
  return (
    <>
      {linkParts(text).map((p, i) => {
        const href = p.href ? safeHref(p.href) : undefined;
        return href
          ? <a key={i} href={href} target="_blank" rel="noopener noreferrer nofollow ugc" className={`break-all underline underline-offset-2 ${mine ? 'decoration-primary-foreground/60' : 'text-verify decoration-verify/40'}`}>{p.text}</a>
          : <span key={i}>{p.text}</span>;
      })}
    </>
  );
}

/**
 * One message, WhatsApp-style: joined bubbles within a group, the time and ticks inside the bubble, a
 * quoted reply, reactions under it, and its actions on hover (or a tap on touch screens): react, reply,
 * copy, and for one's own messages edit (15 minutes) and delete; others' can be reported.
 */
export const MessageBubble = memo(function MessageBubble({
  message: m, me, sender, mine, first, last, seen, canEdit, replyTo, replySender, team, highlight, actions,
}: {
  message: ThreadMessage; me: string; sender: Person | null; mine: boolean; first: boolean; last: boolean; seen: boolean; canEdit: boolean;
  replyTo: ThreadMessage | null; replySender: string | null; team: boolean; highlight: boolean; actions: BubbleActions;
}) {
  const [open, setOpen] = useState(false); // touch: a tap shows the actions
  const [picker, setPicker] = useState(false);
  useEffect(() => {
    if (!open) return;
    // A tap anywhere else (outside this message and its menus) puts the actions away again.
    const away = (e: PointerEvent) => {
      const t = e.target as Element | null;
      if (t?.closest(`[id="msg-${m.id}"], [data-radix-popper-content-wrapper]`)) return;
      setOpen(false);
    };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [open, m.id]);
  const deleted = !!m.deleted_at;
  const big = !deleted && bigEmoji(m.body);
  const reactions = reactionSummary(m.reactions, me);
  const myReaction = me ? m.reactions?.[me] ?? null : null;
  const shape = mine
    ? `rounded-[1.35rem] ${first ? '' : 'rounded-tr-md'} ${last ? '' : 'rounded-br-md'}`
    : `rounded-[1.35rem] ${first ? '' : 'rounded-tl-md'} ${last ? '' : 'rounded-bl-md'}`;
  const tone = mine ? 'bg-primary text-primary-foreground' : 'bg-card text-foreground ring-1 ring-border/70';
  const meta = (
    <span className={`ml-2 inline-flex translate-y-0.5 items-center gap-1 whitespace-nowrap align-bottom text-[11px] leading-none ${mine && !big ? 'text-primary-foreground/80' : 'text-muted-foreground'}`}>
      {m.edited_at && !deleted && <span>Edited</span>}
      <time dateTime={m.created_at} title={fullStamp(m.created_at)}>{timeOfDay(m.created_at)}</time>
      {mine && !deleted && (m.pending === 'sending' ? <Clock3 className="h-3 w-3" aria-label="Sending" />
        : m.pending === 'failed' ? <AlertCircle className="h-3.5 w-3.5 text-destructive" aria-label="Not sent" />
        : seen ? <CheckCheck className="h-3.5 w-3.5" aria-label="Seen" /> : <Check className="h-3.5 w-3.5" aria-label="Sent" />)}
    </span>
  );

  const toolbar = !deleted && !m.pending && (
    // Phones: floats above the bubble after a tap, so it never squeezes the text. Laptops: beside it on hover.
    <div className={`${open || picker ? 'flex' : 'hidden md:flex'} absolute bottom-full z-20 mb-1 items-center gap-0.5 rounded-full bg-background p-0.5 shadow-md ring-1 ring-border md:static md:shadow-sm md:mb-0 md:self-center md:opacity-0 md:transition-opacity md:group-hover:opacity-100 md:group-focus-within:opacity-100 ${open || picker ? 'md:opacity-100' : ''} ${mine ? 'right-0 md:order-first md:mr-1' : 'left-0 md:ml-1'}`}>
      <Popover open={picker} onOpenChange={setPicker}>
        <PopoverTrigger asChild>
          <button type="button" aria-label="React" className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground"><SmilePlus className="h-4 w-4" /></button>
        </PopoverTrigger>
        <PopoverContent side="top" align={mine ? 'end' : 'start'} collisionPadding={12} className="w-auto max-w-[calc(100vw-1.5rem)] rounded-2xl p-1.5 sm:p-2">
          <ReactionChooser current={myReaction} onPick={(e) => { setPicker(false); setOpen(false); actions.onReact(m, e === myReaction ? null : e); }} />
        </PopoverContent>
      </Popover>
      <button type="button" aria-label="Reply" onClick={() => { setOpen(false); actions.onReply(m); }} className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground"><CornerUpLeft className="h-4 w-4" /></button>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <button type="button" aria-label="More actions" className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground"><MoreHorizontal className="h-4 w-4" /></button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align={mine ? 'end' : 'start'} className="w-48">
          <DropdownMenuItem onSelect={() => { setOpen(false); actions.onCopy(m); }}><Copy className="mr-2 h-4 w-4" />Copy text</DropdownMenuItem>
          {mine && canEdit && <DropdownMenuItem onSelect={() => { setOpen(false); actions.onEdit(m); }}><Pencil className="mr-2 h-4 w-4" />Edit</DropdownMenuItem>}
          {mine && <><DropdownMenuSeparator /><DropdownMenuItem onSelect={() => { setOpen(false); actions.onDelete(m); }} className="text-destructive focus:text-destructive"><Trash2 className="mr-2 h-4 w-4" />Delete for everyone</DropdownMenuItem></>}
          {!mine && !team && <><DropdownMenuSeparator /><DropdownMenuItem onSelect={() => { setOpen(false); actions.onReport(m); }}><Flag className="mr-2 h-4 w-4" />Report message</DropdownMenuItem></>}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );

  return (
    <div id={`msg-${m.id}`} className={`group flex w-full ${mine ? 'justify-end' : 'justify-start'} ${first ? 'mt-3' : 'mt-0.5'} ${reactions.length ? 'mb-4' : ''}`}>
      {!mine && (
        <div className="mr-2 w-8 shrink-0 self-end">{last && <PersonAvatar person={sender} size="sm" />}</div>
      )}
      <div className={`flex max-w-[min(34rem,82%)] flex-col ${mine ? 'items-end' : 'items-start'}`}>
        {!mine && first && sender && <p className="mb-1 ml-3 text-xs font-medium text-muted-foreground">{sender.team ? 'CouponDonation team' : sender.name}</p>}
        <div className="relative flex max-w-full items-center">
          {mine && toolbar}
          <div
            className={`relative min-w-0 ${big ? 'px-1' : `${shape} ${tone} px-3.5 py-2`} ${m.pending === 'sending' ? 'opacity-70' : ''} ${highlight ? 'ring-2 ring-verify ring-offset-2 ring-offset-background' : ''} transition-shadow`}
            onClick={(e) => { if ((e.target as HTMLElement).closest('a,button')) return; setOpen((o) => !o); }}
          >
            {replyTo !== null && !deleted && (
              <button type="button" onClick={(e) => { e.stopPropagation(); actions.onJump(replyTo.id); }}
                className={`mb-1.5 block w-full rounded-lg border-l-[3px] px-2.5 py-1.5 text-left text-xs ${mine ? 'border-primary-foreground/70 bg-primary-foreground/15' : 'border-verify bg-secondary'}`}>
                <span className={`block font-semibold ${mine ? '' : 'text-verify'}`}>{replySender ?? 'Message'}</span>
                <span className="line-clamp-2 opacity-90">{replyTo.deleted_at ? 'Message deleted' : replyTo.body}</span>
              </button>
            )}
            {m.ref_label && !deleted && <p className={`mb-1 text-xs font-medium ${mine ? 'text-primary-foreground/80' : 'text-muted-foreground'}`}>About: {m.ref_label}</p>}
            {deleted ? (
              <p className={`text-sm italic ${mine ? 'text-primary-foreground/80' : 'text-muted-foreground'}`}>{mine ? 'You deleted this message' : 'This message was deleted'}{meta}</p>
            ) : big ? (
              <>
                <p className="text-5xl leading-tight">{m.body}</p>
                <p className="mt-0.5 text-right leading-none">{meta}</p>
              </>
            ) : (
              <p className="whitespace-pre-wrap break-words text-[0.95rem] leading-relaxed"><Body text={m.body} mine={mine} />{meta}</p>
            )}
            {m.status === 'redacted' && !deleted && <p className={`mt-1 text-[11px] ${mine ? 'text-primary-foreground/75' : 'text-muted-foreground'}`}>Contact details were removed for safety</p>}
            {reactions.length > 0 && (
              <div className={`absolute -bottom-4 flex gap-1 ${mine ? 'right-2' : 'left-2'}`}>
                {reactions.map((r) => (
                  <button key={r.emoji} type="button" onClick={(e) => { e.stopPropagation(); actions.onReact(m, r.mine ? null : r.emoji); }}
                    aria-label={`${r.emoji} ${r.count}${r.mine ? ', yours. Remove' : ''}`} aria-pressed={r.mine}
                    className={`inline-flex h-6 items-center gap-1 rounded-full bg-background px-1.5 text-sm leading-none shadow-sm ring-1 ${r.mine ? 'ring-verify' : 'ring-border'}`}>
                    <span>{r.emoji}</span>{r.count > 1 && <span className="text-[11px] font-medium tabular-nums text-muted-foreground">{r.count}</span>}
                  </button>
                ))}
              </div>
            )}
          </div>
          {!mine && toolbar}
        </div>
        {m.pending === 'failed' && (
          <button type="button" onClick={() => actions.onRetry(m)} className="mt-1 text-xs font-medium text-destructive underline-offset-2 hover:underline">Not sent. Tap to try again</button>
        )}
      </div>
    </div>
  );
});

/** The quick reactions, plus every emoji behind the plus. */
export function ReactionChooser({ current, onPick }: { current: string | null; onPick: (emoji: string) => void }) {
  const [more, setMore] = useState(false);
  if (more) return <EmojiPicker autoFocus onPick={onPick} />;
  return (
    <div className="flex items-center gap-0.5">
      {QUICK_REACTIONS.map((e) => (
        <button key={e} type="button" onClick={() => onPick(e)} aria-label={`React ${e}`} aria-pressed={current === e}
          className={`flex h-9 w-9 items-center justify-center rounded-full text-[1.6rem] leading-none transition-transform hover:scale-125 sm:h-10 sm:w-10 sm:text-2xl ${current === e ? 'bg-verify/15' : 'hover:bg-secondary'}`}>{e}</button>
      ))}
      <button type="button" onClick={() => setMore(true)} aria-label="More reactions" className="ml-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary text-muted-foreground hover:text-foreground"><Plus className="h-4 w-4" /></button>
    </div>
  );
}
