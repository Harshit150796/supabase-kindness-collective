// Team inbox, messages to many, saved messages and the email tracker (founder request, Dec 9, 2026).
import { assert, assertEquals, assertStringIncludes } from 'jsr:@std/assert@1';

const read = (path: string) => Deno.readTextFileSync(path);
const MIGRATION = read('supabase/migrations/20261209200000_team_inbox_email_tracker.sql');
const fn = (name: string) => {
  const start = MIGRATION.indexOf(`FUNCTION public.${name}(`);
  assert(start >= 0, `${name} is defined`);
  return MIGRATION.slice(start, MIGRATION.indexOf('$$;', MIGRATION.indexOf('$$', start) + 2) + 3);
};

Deno.test('server-only team functions can only be called by server code', () => {
  for (const name of ['svc_team_post', 'svc_team_broadcast', 'svc_use_message_template', 'team_audience', 'team_thread_fundraiser', 'team_message_from_team', 'email_log_fundraiser']) {
    assert(new RegExp(`REVOKE ALL ON FUNCTION public\\.${name}\\([^)]*\\) FROM PUBLIC, anon, authenticated;`).test(MIGRATION), `${name} is closed to browsers`);
    assert(new RegExp(`GRANT EXECUTE ON FUNCTION public\\.${name}\\([^)]*\\) TO service_role;`).test(MIGRATION), `${name} is open to the server`);
  }
});

Deno.test('every team function a browser calls checks the caller is on the team', () => {
  for (const name of ['admin_email_log', 'admin_email_view', 'admin_message_templates', 'admin_save_message_template', 'admin_delete_message_template',
    'admin_team_audience', 'admin_team_broadcasts', 'admin_team_inbox', 'admin_team_thread', 'admin_team_thread_for', 'admin_find_people']) {
    assertStringIncludes(fn(name), "IF NOT public.is_admin_staff(auth.uid()) THEN RAISE EXCEPTION 'Staff access required'", name);
  }
  // Reading other people's conversations stays admin-only and audited.
  assertStringIncludes(fn('admin_conversation_thread'), "PERFORM public.log_admin_action('conversation.view'");
  assertStringIncludes(fn('admin_email_view'), "PERFORM public.log_admin_action('email.view'");
});

Deno.test('a message to many leaves out the team and people whose messaging was turned off', () => {
  const audience = fn('team_audience');
  assertStringIncludes(audience, "NOT ('messaging' = ANY (coalesce(p.restrictions, '{}'::text[])))");
  assertStringIncludes(audience, "r.role::text IN ('admin', 'staff', 'viewer')");
  assertStringIncludes(fn('svc_team_broadcast'), "That is more than 5,000 people");
  // Muted conversations get no email notice.
  assertStringIncludes(fn('svc_team_post'), 'r.muted');
});

Deno.test('people reach their own team thread, and only theirs', () => {
  assertStringIncludes(MIGRATION, "CHECK (\n  (fundraiser_id IS NOT NULL AND member_id IS NULL) OR (kind = 'team' AND fundraiser_id IS NULL AND member_id IS NOT NULL))");
  assertStringIncludes(fn('can_access_conversation'), 'c.member_id = _uid');
  assertStringIncludes(fn('my_inbox'), "WHEN c.i_member THEN 'member'");
  const send = read('supabase/functions/send-message/index.ts');
  assertStringIncludes(send, "if (conv.member_id) return conv.member_id === uid ? { msg, conv, isTeam: false } : null;");
  assertStringIncludes(send, "if (conv.member_id !== uid) return json({ error: 'Conversation not found' }, 404);");
});

Deno.test('the notice email is the founder-approved short note with a link, never the message', () => {
  const notify = read('supabase/functions/notify-dispatch/index.ts');
  const block = notify.slice(notify.indexOf("if (n.kind === 'team_broadcast'"), notify.indexOf('continue;', notify.indexOf("if (n.kind === 'team_broadcast'")));
  assertStringIncludes(block, "subject: 'New message from the CouponDonation team'");
  assertStringIncludes(block, "intro: 'The CouponDonation team sent you a message. Open your messages to read it and reply.'");
  assertStringIncludes(block, "ctaLabel: 'Open messages'");
  assertStringIncludes(block, "footerNote: 'You can turn account notification emails off in Settings.'");
  assert(!/quote|body/.test(block.replace(/\.\.\.notice/, '')), 'the message itself is not in the email');
  // Unsubscribed addresses don't get notices for messages to many.
  assertStringIncludes(notify, "n.kind === 'team_broadcast' && await isSuppressed(admin, email)");
});

Deno.test('sending to many is staff-only, rate-limited and audited', () => {
  const contact = read('supabase/functions/admin-contact/index.ts');
  assertStringIncludes(contact, "if (!(await teamRpc(req, 'is_admin_staff', { _uid: user.id }))) return fail('Staff access required', 403);");
  assertStringIncludes(contact, "overLimit(admin, 'admin-broadcast', user.id, 10, HOUR)");
  assertStringIncludes(contact, "action: 'messages.broadcast'");
  assertStringIncludes(contact, "action: 'team.message'");
});

Deno.test('the email viewer loads only our pictures unless asked, and the portal keeps its own cache', () => {
  const viewer = read('src/components/admin/emails/EmailViewer.tsx');
  assertStringIncludes(viewer, "img-src https://coupondonation.com https://www.coupondonation.com data: ");
  assertStringIncludes(viewer, 'sandbox="allow-same-origin"');
  assert(!viewer.includes('allow-scripts'));
  const shell = read('src/components/admin/AdminShell.tsx');
  assertStringIncludes(shell, 'const adminCache = new QueryClient(');
  assertStringIncludes(shell, 'useEffect(() => { adminCache.clear(); }, [uid]);');
  const content = read('src/components/admin/emails/useEmailContent.ts');
  assertStringIncludes(content, "rpc<EmailContent>('admin_email_view'");
});

Deno.test('starter saved messages make no claims the site does not', () => {
  const seed = MIGRATION.slice(MIGRATION.indexOf('INSERT INTO public.team_message_templates'), MIGRATION.indexOf('WHERE NOT EXISTS (SELECT 1 FROM public.team_message_templates)'));
  for (const banned of [/tax[- ]deductible/i, /nonprofit/i, /charity/i, /verified famil/i]) assert(!banned.test(seed), String(banned));
  assertEquals((seed.match(/\{first_name\}/g) ?? []).length, 7);
});
