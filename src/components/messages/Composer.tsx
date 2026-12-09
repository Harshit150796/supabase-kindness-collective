import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { ArrowUp, Check, Pencil, Smile, X, CornerUpLeft } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import type { ThreadMessage } from '@/lib/messaging';
import { MESSAGE_MAX } from '../../../supabase/functions/_shared/message-rules.ts';
import { EmojiPicker } from './EmojiPicker';

export type ComposerHandle = { focus: () => void; setText: (t: string) => void };

/**
 * Where a message is written: grows with the text (up to about six lines), emoji picker, Enter to send on
 * computers (Shift+Enter for a new line; on phones Enter is a new line), Esc to stop replying or editing,
 * and ↑ in an empty box to edit your last message (as in Slack). Drafts are kept per conversation.
 */
export const Composer = forwardRef<ComposerHandle, {
  conversationId: string; placeholder: string; disabled?: boolean; busy?: boolean;
  replyTo: ThreadMessage | null; replyName: string | null; editing: ThreadMessage | null;
  onCancel: () => void; onSubmit: (text: string) => Promise<boolean>; onTyping: () => void; onEditLast: () => void; note?: string;
}>(function Composer({ conversationId, placeholder, disabled, busy, replyTo, replyName, editing, onCancel, onSubmit, onTyping, onEditLast, note }, ref) {
  const draftKey = `cd:draft:${conversationId}`;
  const [text, setText] = useState(() => { try { return sessionStorage.getItem(draftKey) ?? ''; } catch { return ''; } });
  const [emoji, setEmoji] = useState(false);
  const box = useRef<HTMLTextAreaElement>(null);

  useImperativeHandle(ref, () => ({ focus: () => box.current?.focus(), setText }), []);
  // A new conversation brings its own draft.
  useEffect(() => { try { setText(sessionStorage.getItem(draftKey) ?? ''); } catch { setText(''); } }, [draftKey]);
  useEffect(() => { if (!editing) { try { if (text) sessionStorage.setItem(draftKey, text); else sessionStorage.removeItem(draftKey); } catch { /* private window */ } } }, [text, draftKey, editing]);
  useEffect(() => { if (editing) { setText(editing.body); requestAnimationFrame(() => { const el = box.current; if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } }); } }, [editing]);
  useEffect(() => { if (replyTo) box.current?.focus(); }, [replyTo]);
  // Grow with the text.
  useEffect(() => {
    const el = box.current; if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 168)}px`;
  }, [text]);

  const submit = async () => {
    const t = text.trim();
    if (!t || busy || disabled) return;
    const ok = await onSubmit(t);
    if (ok) { setText(''); try { sessionStorage.removeItem(draftKey); } catch { /* ignore */ } }
  };
  const insert = (e: string) => {
    const el = box.current;
    const start = el?.selectionStart ?? text.length, end = el?.selectionEnd ?? text.length;
    const next = (text.slice(0, start) + e + text.slice(end)).slice(0, MESSAGE_MAX);
    setText(next);
    requestAnimationFrame(() => { el?.focus(); const p = start + e.length; el?.setSelectionRange(p, p); });
  };
  const fine = typeof window !== 'undefined' && window.matchMedia?.('(pointer: fine)').matches;
  const left = MESSAGE_MAX - text.length;

  return (
    <div className="border-t border-border/70 bg-background px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 md:px-5">
      {(replyTo || editing) && (
        <div className="mb-2 flex items-start gap-3 rounded-xl bg-secondary px-3 py-2">
          {editing ? <Pencil className="mt-0.5 h-4 w-4 shrink-0 text-verify" aria-hidden="true" /> : <CornerUpLeft className="mt-0.5 h-4 w-4 shrink-0 text-verify" aria-hidden="true" />}
          <div className="min-w-0 flex-1 text-sm">
            <p className="font-semibold text-verify">{editing ? 'Editing your message' : `Replying to ${replyName ?? 'message'}`}</p>
            <p className="truncate text-muted-foreground">{(editing ?? replyTo)!.body}</p>
          </div>
          <button type="button" onClick={() => { onCancel(); if (editing) setText(''); }} aria-label={editing ? 'Stop editing' : 'Stop replying'} className="rounded-full p-1 text-muted-foreground hover:bg-background hover:text-foreground"><X className="h-4 w-4" /></button>
        </div>
      )}
      <div className="flex items-end gap-2">
        <Popover open={emoji} onOpenChange={setEmoji}>
          <PopoverTrigger asChild>
            <button type="button" disabled={disabled} aria-label="Add an emoji" className="mb-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground disabled:opacity-40"><Smile className="h-[1.35rem] w-[1.35rem]" /></button>
          </PopoverTrigger>
          <PopoverContent side="top" align="start" collisionPadding={12} className="w-auto rounded-2xl p-3"><EmojiPicker autoFocus={!!fine} onPick={insert} /></PopoverContent>
        </Popover>
        <div className="flex min-h-[2.75rem] flex-1 items-center rounded-[1.4rem] bg-secondary px-4 py-2 focus-within:ring-2 focus-within:ring-ring">
          <label className="sr-only" htmlFor={`composer-${conversationId}`}>Message</label>
          <textarea
            id={`composer-${conversationId}`} ref={box} value={text} rows={1} maxLength={MESSAGE_MAX} disabled={disabled}
            placeholder={placeholder} enterKeyHint="send"
            onChange={(e) => { setText(e.target.value); if (e.target.value) onTyping(); }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && fine && !e.nativeEvent.isComposing) { e.preventDefault(); void submit(); }
              else if (e.key === 'Escape' && (replyTo || editing)) { e.preventDefault(); onCancel(); if (editing) setText(''); }
              else if (e.key === 'ArrowUp' && !text && !editing) { e.preventDefault(); onEditLast(); }
            }}
            className="max-h-[10.5rem] w-full resize-none bg-transparent text-[0.95rem] leading-relaxed outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed"
          />
        </div>
        <button type="button" onClick={() => void submit()} disabled={!text.trim() || busy || disabled} aria-label={editing ? 'Save change' : 'Send'}
          className="mb-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition-transform enabled:hover:-translate-y-0.5 disabled:bg-muted disabled:text-muted-foreground">
          {editing ? <Check className="h-5 w-5" /> : <ArrowUp className="h-5 w-5" />}
        </button>
      </div>
      <div className="mt-1.5 flex items-start justify-between gap-3 px-1 text-[11px] text-muted-foreground">
        <p className="min-w-0 leading-snug md:truncate">{note}</p>
        {left < 200 && <p className={`shrink-0 tabular-nums ${left < 20 ? 'text-destructive' : ''}`}>{left} left</p>}
      </div>
    </div>
  );
});
