-- Text message consent (founder request, Dec 10, 2026: RingCentral's SMS registration).
-- People agree to texts only with the optional, unchecked box next to the phone field on the website
-- contact form. Each agreement is kept as proof twice: on the contact message (sms_consent, when and
-- which wording) and as its own row in sms_consents with the exact words shown, the number, the page,
-- a scrambled network address and the browser. Only public-submit (service role) writes it; nobody can
-- change a row afterwards; the team reads it in Admin > Contact messages.

ALTER TABLE public.contact_messages
  ADD COLUMN IF NOT EXISTS sms_consent boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS sms_consent_at timestamptz,
  ADD COLUMN IF NOT EXISTS sms_consent_version text;

DO $$ BEGIN
  ALTER TABLE public.contact_messages ADD CONSTRAINT contact_messages_sms_consent_check
    CHECK (NOT sms_consent OR (phone IS NOT NULL AND sms_consent_at IS NOT NULL AND sms_consent_version IS NOT NULL));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE INDEX IF NOT EXISTS contact_messages_sms_idx ON public.contact_messages (created_at DESC) WHERE sms_consent;

CREATE TABLE IF NOT EXISTS public.sms_consents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  phone text NOT NULL CHECK (phone ~ '^\+1[2-9][0-9]{2}[2-9][0-9]{6}$'),
  name text CHECK (name IS NULL OR char_length(name) <= 120),
  email text CHECK (email IS NULL OR char_length(email) <= 255),
  source text NOT NULL CHECK (source IN ('contact_form')),
  page text CHECK (page IS NULL OR char_length(page) <= 300),
  consent_version text NOT NULL CHECK (char_length(consent_version) BETWEEN 1 AND 40),
  consent_text text NOT NULL CHECK (char_length(consent_text) BETWEEN 50 AND 2000),
  ip_hash text CHECK (ip_hash IS NULL OR char_length(ip_hash) <= 128),
  user_agent text CHECK (user_agent IS NULL OR char_length(user_agent) <= 300),
  user_id uuid,
  contact_message_id uuid REFERENCES public.contact_messages(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS sms_consents_phone_idx ON public.sms_consents (phone, created_at DESC);
CREATE INDEX IF NOT EXISTS sms_consents_created_idx ON public.sms_consents (created_at DESC);
CREATE INDEX IF NOT EXISTS sms_consents_message_idx ON public.sms_consents (contact_message_id);

ALTER TABLE public.sms_consents ENABLE ROW LEVEL SECURITY;
-- Proof stays as it was written: no browser writes, and no updates from anyone but the table owner.
REVOKE ALL ON public.sms_consents FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.sms_consents TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.sms_consents TO service_role;
DROP POLICY IF EXISTS "Team reads text message consents" ON public.sms_consents;
CREATE POLICY "Team reads text message consents" ON public.sms_consents
  FOR SELECT TO authenticated USING (public.is_admin_any(auth.uid()));

COMMENT ON TABLE public.sms_consents IS
  'Proof of text message consent from the website contact form (RingCentral SMS registration, Dec 2026). Written only by public-submit; never updated.';
