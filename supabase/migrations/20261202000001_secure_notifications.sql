-- Keep the notification table for system-generated user alerts only.
-- Convert the legacy enum so the new system types can be stored safely.
ALTER TABLE public.notifications
  ALTER COLUMN type TYPE text USING type::text;

DROP POLICY IF EXISTS "Users can view their own notifications" ON public.notifications;
DROP POLICY IF EXISTS "Users can update their own notifications" ON public.notifications;
DROP POLICY IF EXISTS "Users can delete their own notifications" ON public.notifications;
DROP POLICY IF EXISTS "Service role can insert notifications" ON public.notifications;

CREATE POLICY "Users can view own system notifications"
  ON public.notifications FOR SELECT
  TO authenticated
  USING (
    user_id = auth.uid()
    AND type IN ('job_match', 'sync_complete', 'system_alert')
  );

CREATE POLICY "Users can update own system notifications"
  ON public.notifications FOR UPDATE
  TO authenticated
  USING (
    user_id = auth.uid()
    AND type IN ('job_match', 'sync_complete', 'system_alert')
  )
  WITH CHECK (
    user_id = auth.uid()
    AND type IN ('job_match', 'sync_complete', 'system_alert')
  );

CREATE POLICY "Service role inserts notifications"
  ON public.notifications FOR INSERT
  TO service_role
  WITH CHECK (true);

REVOKE ALL ON public.notifications FROM anon, authenticated;
GRANT SELECT ON public.notifications TO authenticated;
GRANT UPDATE (read) ON public.notifications TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.notifications TO service_role;

-- Retain legacy data for PR-12 cleanup, but remove application-role access now.
REVOKE ALL ON public.messages, public.conversations,
  public.conversation_participants FROM anon, authenticated;

DROP POLICY IF EXISTS "Allow public inserts to contact_submissions"
  ON public.contact_submissions;
DROP POLICY IF EXISTS "Allow authenticated users to view contact_submissions"
  ON public.contact_submissions;
REVOKE ALL ON public.contact_submissions FROM anon, authenticated;
