CREATE OR REPLACE FUNCTION public.is_command_staff()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role IN ('admin', 'staff')
  );
$$;

GRANT EXECUTE ON FUNCTION public.is_command_staff() TO authenticated;

ALTER TABLE public.incidents
  ADD COLUMN IF NOT EXISTS source TEXT DEFAULT 'app';

CREATE TABLE IF NOT EXISTS public.call_logs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  encoded_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  caller_name TEXT,
  caller_number TEXT,
  incident_id UUID REFERENCES public.incidents(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.call_logs ADD COLUMN IF NOT EXISTS received_at TIMESTAMPTZ DEFAULT NOW();
ALTER TABLE public.call_logs ADD COLUMN IF NOT EXISTS channel TEXT DEFAULT 'Hotline';
ALTER TABLE public.call_logs ADD COLUMN IF NOT EXISTS priority TEXT DEFAULT 'Urgent';
ALTER TABLE public.call_logs ADD COLUMN IF NOT EXISTS caller_alt_number TEXT;
ALTER TABLE public.call_logs ADD COLUMN IF NOT EXISTS caller_barangay TEXT;
ALTER TABLE public.call_logs ADD COLUMN IF NOT EXISTS caller_address TEXT;
ALTER TABLE public.call_logs ADD COLUMN IF NOT EXISTS incident_barangay TEXT;
ALTER TABLE public.call_logs ADD COLUMN IF NOT EXISTS sitio TEXT;
ALTER TABLE public.call_logs ADD COLUMN IF NOT EXISTS landmark TEXT;
ALTER TABLE public.call_logs ADD COLUMN IF NOT EXISTS people_count INTEGER;
ALTER TABLE public.call_logs ADD COLUMN IF NOT EXISTS injuries TEXT;
ALTER TABLE public.call_logs ADD COLUMN IF NOT EXISTS action_taken TEXT;
ALTER TABLE public.call_logs ADD COLUMN IF NOT EXISTS dispatcher_notes TEXT;

ALTER TABLE public.call_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Call logs are viewable by authenticated" ON public.call_logs;
CREATE POLICY "Call logs are viewable by authenticated"
  ON public.call_logs
  FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Staff can insert call logs" ON public.call_logs;
CREATE POLICY "Staff can insert call logs"
  ON public.call_logs
  FOR INSERT
  TO authenticated
  WITH CHECK (
    encoded_by = auth.uid()
    AND public.is_command_staff()
  );

ALTER TABLE public.call_logs REPLICA IDENTITY FULL;

DO $$
BEGIN
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.call_logs;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
END $$;
