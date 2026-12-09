import { useQuery, type QueryClient } from '@tanstack/react-query';
import { rpc } from '@/lib/adminApi';
import { callFn } from '@/lib/serverActions';

/** One email as it went out (admin_email_view; codes and one-time links already hidden). */
export type EmailContent = {
  html: string | null; text: string | null; reply_to: string | null; from_email: string | null; written: string | null;
  cc: string | null; attachments: { filename: string; content_type: string | null; size: number | null }[]; verified: boolean | null;
  provider: 'resend' | 'cpaas' | 'zoho'; provider_id: string | null; resend_id: string | null;
  state: 'saved' | 'gone' | 'missing'; fetchable: boolean; hidden: boolean;
};

const key = (id: string) => ['adm-email-view', id] as const;

/**
 * Straight from the database, so it opens at once (Dec 9, 2026). Only an email from the last month whose copy
 * isn't saved yet takes the slower trip through admin-contact, which fetches it from Resend and saves it.
 */
async function load(id: string): Promise<EmailContent> {
  const c = await rpc<EmailContent>('admin_email_view', { _id: id });
  if (c.state !== 'missing' || !c.fetchable) return c;
  const r = await callFn<{ html: string | null; text: string | null; reply_to: string | null; state: EmailContent['state']; hidden: boolean }>('admin-contact', { action: 'email_view', id });
  if (r.error || !r.data) return c;
  return { ...c, html: r.data.html, text: r.data.text, reply_to: r.data.reply_to ?? c.reply_to, state: r.data.state, hidden: r.data.hidden };
}

export function useEmailContent(id: string | null) {
  return useQuery({ queryKey: key(id ?? ''), queryFn: () => load(id!), enabled: !!id, staleTime: 10 * 60_000 });
}

/** Starts loading an email before it's clicked (hover, focus, the next one in the list). */
export function prefetchEmail(qc: QueryClient, id: string) {
  return qc.prefetchQuery({ queryKey: key(id), queryFn: () => load(id), staleTime: 10 * 60_000 });
}

/** Links a reader can follow in the email (buttons and links, not pictures), as plain addresses. */
export function emailLinks(c: Pick<EmailContent, 'html' | 'text'> | undefined): string[] {
  if (!c) return [];
  const out = new Set<string>();
  if (c.html) for (const m of c.html.matchAll(/href="(https?:[^"]+)"/gi)) out.add(m[1].replace(/&amp;/g, '&'));
  else if (c.text) for (const m of c.text.matchAll(/https?:\/\/[^\s"'<>()]+[^\s"'<>().,;:!?]/gi)) out.add(m[0]);
  return [...out];
}

const sizeFmt = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });
/** "52 KB", "1.4 MB". */
export function fileSize(bytes: number | null | undefined) {
  if (!bytes && bytes !== 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${sizeFmt.format(bytes / 1024)} KB`;
  return `${sizeFmt.format(bytes / (1024 * 1024))} MB`;
}
