import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { EMOJI_GROUPS } from '../../../supabase/functions/_shared/message-rules.ts';

const RECENT_KEY = 'cd:recent-emoji';
function readRecent(): string[] {
  try { const v = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]'); return Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, 16) : []; } catch { return []; }
}
function saveRecent(emoji: string) {
  try { localStorage.setItem(RECENT_KEY, JSON.stringify([emoji, ...readRecent().filter((e) => e !== emoji)].slice(0, 16))); } catch { /* private window */ }
}

/**
 * The emoji picker for messages and reactions: recently used first, then groups, with a search by name.
 * Every emoji here is one the server accepts as a reaction (message-rules.ts).
 */
export function EmojiPicker({ onPick, autoFocus = false }: { onPick: (emoji: string) => void; autoFocus?: boolean }) {
  const [q, setQ] = useState('');
  const [tab, setTab] = useState(EMOJI_GROUPS[0].id);
  const recent = useMemo(readRecent, []);
  const found = useMemo(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return null;
    return EMOJI_GROUPS.flatMap((g) => g.emojis).filter(([, k]) => words.every((w) => k.includes(w))).map(([e]) => e);
  }, [q]);
  const pick = (e: string) => { saveRecent(e); onPick(e); };
  const group = EMOJI_GROUPS.find((g) => g.id === tab) ?? EMOJI_GROUPS[0];

  const grid = (list: string[], label: string) => (
    <div role="group" aria-label={label} className="grid grid-cols-8 gap-0.5">
      {list.map((e) => (
        <button key={e} type="button" onClick={() => pick(e)} aria-label={`${e}`}
          className="flex h-9 w-9 items-center justify-center rounded-md text-[1.375rem] leading-none transition-transform hover:scale-110 hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          {e}
        </button>
      ))}
    </div>
  );

  return (
    <div className="w-[19.5rem] max-w-[calc(100vw-2rem)]">
      <label className="relative mb-2 block">
        <span className="sr-only">Find an emoji</span>
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <input autoFocus={autoFocus} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find an emoji"
          className="h-9 w-full rounded-lg bg-secondary pl-9 pr-3 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring" />
      </label>
      {found ? (
        <div className="max-h-60 overflow-y-auto pr-1">{found.length ? grid(found, 'Results') : <p className="px-2 py-6 text-center text-sm text-muted-foreground">No emoji matches “{q.trim()}”.</p>}</div>
      ) : (
        <>
          <div className="mb-2 flex gap-1 overflow-x-auto pb-1" role="tablist" aria-label="Emoji groups">
            {EMOJI_GROUPS.map((g) => (
              <button key={g.id} type="button" role="tab" aria-selected={tab === g.id} onClick={() => setTab(g.id)}
                className={`h-8 shrink-0 rounded-md px-2.5 text-xs font-medium transition-colors ${tab === g.id ? 'bg-ink text-ink-foreground' : 'text-muted-foreground hover:bg-secondary hover:text-foreground'}`}>
                {g.label}
              </button>
            ))}
          </div>
          <div className="max-h-60 space-y-3 overflow-y-auto pr-1">
            {recent.length > 0 && tab === EMOJI_GROUPS[0].id && (
              <div><p className="mb-1 px-1 text-xs font-medium text-muted-foreground">Recently used</p>{grid(recent, 'Recently used')}</div>
            )}
            <div role="tabpanel" aria-label={group.label}>{grid(group.emojis.map(([e]) => e), group.label)}</div>
          </div>
        </>
      )}
    </div>
  );
}
