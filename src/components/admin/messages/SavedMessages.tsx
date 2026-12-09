import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bookmark, BookmarkPlus, MoreHorizontal, Pencil, Pin, PinOff, Plus, Search, Trash2 } from 'lucide-react';
import { rpc } from '@/lib/adminApi';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

export type SavedMessage = { id: string; title: string; body: string; pinned: boolean; use_count: number; last_used_at: string | null; updated_at: string };
export const savedKey = ['adm-saved-messages'] as const;
export const PLACEHOLDERS: [string, string][] = [['{first_name}', 'their first name'], ['{fundraiser}', 'their fundraiser’s title']];

export function useSavedMessages() {
  return useQuery({ queryKey: savedKey, queryFn: () => rpc<SavedMessage[]>('admin_message_templates'), staleTime: 5 * 60_000 });
}

/** Create or change one saved message. */
export function SavedMessageDialog({ open, onOpenChange, start }: { open: boolean; onOpenChange: (o: boolean) => void; start: Partial<SavedMessage> | null }) {
  const qc = useQueryClient();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [pinned, setPinned] = useState(false);
  const [busy, setBusy] = useState(false);
  const [seen, setSeen] = useState<Partial<SavedMessage> | null>(null);
  if (open && start !== seen) { setSeen(start); setTitle(start?.title ?? ''); setBody(start?.body ?? ''); setPinned(!!start?.pinned); }
  const save = async () => {
    setBusy(true);
    try {
      await rpc('admin_save_message_template', { _id: start?.id ?? null, _title: title, _body: body, _pinned: pinned });
      await qc.invalidateQueries({ queryKey: savedKey });
      toast({ title: start?.id ? 'Saved message updated' : 'Message saved', description: title });
      onOpenChange(false);
    } catch (e) { toast({ title: 'Could not save', description: (e as Error).message, variant: 'destructive' }); }
    finally { setBusy(false); }
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{start?.id ? 'Edit saved message' : 'New saved message'}</DialogTitle>
          <DialogDescription>Saved messages are shared by the whole team. {PLACEHOLDERS.map(([p, w]) => `${p} becomes ${w}`).join('; ')}.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div><Label htmlFor="sm-title">Name</Label><Input id="sm-title" className="mt-1" value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} placeholder="Holiday thank-you" /></div>
          <div><Label htmlFor="sm-body">Message</Label><Textarea id="sm-body" className="mt-1" rows={7} value={body} maxLength={2000} onChange={(e) => setBody(e.target.value)} placeholder="Hi {first_name}, …" />
            <p className="mt-1 text-right text-xs tabular-nums text-muted-foreground">{body.length} / 2,000</p></div>
          <label className="flex items-center gap-2 text-sm"><Checkbox checked={pinned} onCheckedChange={(v) => setPinned(!!v)} />Pin it to the top</label>
        </div>
        <DialogFooter><Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button><Button onClick={save} disabled={busy || !title.trim() || !body.trim()}>Save</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/**
 * The team's clipboard of saved messages (founder request, Dec 9, 2026: "pre messages … its own clipboard to keep
 * sending the same message again and again"). Pick one to put it in the message box; save what you wrote for
 * next time; pin, edit or delete. The most used and pinned ones come first.
 */
export function SavedMessages({ onUse, current, align = 'start', className }: {
  onUse: (m: SavedMessage) => void; current?: string; align?: 'start' | 'end'; className?: string;
}) {
  const qc = useQueryClient();
  const list = useSavedMessages();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState<Partial<SavedMessage> | null>(null);
  const shown = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    return (list.data ?? []).filter((m) => words.every((w) => `${m.title} ${m.body}`.toLowerCase().includes(w)));
  }, [list.data, q]);
  const pin = async (m: SavedMessage) => {
    try { await rpc('admin_save_message_template', { _id: m.id, _title: m.title, _body: m.body, _pinned: !m.pinned }); await qc.invalidateQueries({ queryKey: savedKey }); }
    catch (e) { toast({ title: 'Could not save', description: (e as Error).message, variant: 'destructive' }); }
  };
  const remove = async (m: SavedMessage) => {
    try { await rpc('admin_delete_message_template', { _id: m.id }); await qc.invalidateQueries({ queryKey: savedKey }); toast({ title: 'Saved message deleted', description: m.title }); }
    catch (e) { toast({ title: 'Could not delete', description: (e as Error).message, variant: 'destructive' }); }
  };

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button type="button" size="sm" variant="outline" className={cn('h-8 gap-1.5', className)}><Bookmark className="h-3.5 w-3.5" aria-hidden="true" />Saved messages</Button>
        </PopoverTrigger>
        <PopoverContent align={align} collisionPadding={12} className="flex max-h-[min(30rem,calc(100dvh-8rem))] w-[min(26rem,calc(100vw-1.5rem))] flex-col rounded-2xl p-0">
          <div className="border-b border-border p-2.5">
            <div className="relative"><Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" aria-hidden="true" />
              <Input autoFocus className="h-9 pl-8" aria-label="Find a saved message" placeholder="Find a saved message" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          </div>
          <ul className="min-h-0 flex-1 overflow-y-auto p-1.5">
            {list.isLoading && <li className="px-3 py-6 text-center text-sm text-muted-foreground">Loading…</li>}
            {!list.isLoading && !shown.length && <li className="px-3 py-6 text-center text-sm text-muted-foreground">{q ? 'Nothing matches.' : 'No saved messages yet.'}</li>}
            {shown.map((m) => (
              <li key={m.id} className="group relative">
                <button type="button" onClick={() => { onUse(m); setOpen(false); }} className="w-full rounded-xl px-3 py-2.5 pr-10 text-left hover:bg-muted">
                  <span className="flex items-center gap-1.5 text-sm font-medium text-foreground">{m.pinned && <Pin className="h-3 w-3 text-primary" aria-label="Pinned" />}{m.title}</span>
                  <span className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{m.body}</span>
                  {m.use_count > 0 && <span className="mt-1 block text-[11px] text-muted-foreground/80">Used {m.use_count} {m.use_count === 1 ? 'time' : 'times'}</span>}
                </button>
                <DropdownMenu modal={false}>
                  <DropdownMenuTrigger asChild>
                    <button type="button" aria-label={`Options for ${m.title}`} className="absolute right-1.5 top-2 rounded-md p-1.5 text-muted-foreground opacity-70 hover:bg-background hover:text-foreground group-hover:opacity-100"><MoreHorizontal className="h-4 w-4" /></button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-44">
                    <DropdownMenuItem onSelect={() => { setOpen(false); setEditing(m); }}><Pencil className="mr-2 h-4 w-4" />Edit</DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => void pin(m)}>{m.pinned ? <><PinOff className="mr-2 h-4 w-4" />Unpin</> : <><Pin className="mr-2 h-4 w-4" />Pin to top</>}</DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={() => void remove(m)}><Trash2 className="mr-2 h-4 w-4" />Delete</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-1.5 border-t border-border p-2">
            {current?.trim() && <Button size="sm" variant="ghost" className="h-8" onClick={() => { setOpen(false); setEditing({ body: current.trim(), title: '' }); }}><BookmarkPlus className="mr-1.5 h-4 w-4" />Save what I wrote</Button>}
            <Button size="sm" variant="ghost" className="h-8" onClick={() => { setOpen(false); setEditing({}); }}><Plus className="mr-1.5 h-4 w-4" />New</Button>
          </div>
        </PopoverContent>
      </Popover>
      <SavedMessageDialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)} start={editing} />
    </>
  );
}
