DO $$ BEGIN
  CREATE TYPE public.user_role AS ENUM ('resident', 'staff', 'admin', 'responder');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.incident_status AS ENUM ('pending', 'verified', 'responding', 'resolved');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  role user_role DEFAULT 'resident',
  full_name TEXT,
  phone_number TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS phone_number TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS avatar_url TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS push_token TEXT;

CREATE TABLE IF NOT EXISTS public.incidents (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  reported_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  assigned_to UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  incident_type TEXT NOT NULL,
  description TEXT NOT NULL,
  contact_number TEXT,
  location_lat DOUBLE PRECISION,
  location_lng DOUBLE PRECISION,
  photo_url TEXT,
  status incident_status DEFAULT 'pending',
  remarks TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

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

CREATE TABLE IF NOT EXISTS public.responders (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  full_name TEXT NOT NULL,
  phone_number TEXT NOT NULL,
  unit TEXT NOT NULL DEFAULT 'Rescue',
  quick_info TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.incidents
  ADD COLUMN IF NOT EXISTS assigned_responder_id UUID REFERENCES public.responders(id) ON DELETE SET NULL;

ALTER TABLE public.incidents
  ADD COLUMN IF NOT EXISTS source TEXT DEFAULT 'app';

CREATE TABLE IF NOT EXISTS public.system_settings (
  id TEXT PRIMARY KEY DEFAULT 'default',
  coverage_name TEXT NOT NULL DEFAULT 'North Cotabato',
  hq_name TEXT NOT NULL DEFAULT 'MDRRMO M''lang',
  center_lat DOUBLE PRECISION NOT NULL DEFAULT 6.9480,
  center_lng DOUBLE PRECISION NOT NULL DEFAULT 124.8819,
  radius_km NUMERIC NOT NULL DEFAULT 70,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

INSERT INTO public.system_settings (id, coverage_name, hq_name, center_lat, center_lng, radius_km)
VALUES ('default', 'North Cotabato', 'MDRRMO M''lang', 6.9480, 124.8819, 70)
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.case_notes (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  incident_id UUID NOT NULL REFERENCES public.incidents(id) ON DELETE CASCADE,
  author_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  note TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, phone_number, role)
  VALUES (
    new.id,
    new.raw_user_meta_data->>'full_name',
    new.raw_user_meta_data->>'phone_number',
    'resident'
  )
  ON CONFLICT (id) DO UPDATE
    SET
      full_name = COALESCE(EXCLUDED.full_name, public.profiles.full_name),
      phone_number = COALESCE(EXCLUDED.phone_number, public.profiles.phone_number),
      updated_at = NOW();
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();

UPDATE public.profiles p
SET
  phone_number = u.raw_user_meta_data->>'phone_number',
  updated_at = NOW()
FROM auth.users u
WHERE p.id = u.id
  AND (p.phone_number IS NULL OR p.phone_number = '')
  AND COALESCE(u.raw_user_meta_data->>'phone_number', '') <> '';

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
$$;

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

CREATE OR REPLACE FUNCTION public.can_update_incidents()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role IN ('admin', 'staff', 'responder')
  );
$$;

GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_command_staff() TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_update_incidents() TO authenticated;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.incidents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.call_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.responders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.case_notes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public profiles are viewable by everyone" ON public.profiles;
CREATE POLICY "Public profiles are viewable by everyone"
  ON public.profiles FOR SELECT USING (true);

DROP POLICY IF EXISTS "Users can insert their own profile" ON public.profiles;
CREATE POLICY "Users can insert their own profile"
  ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE USING (auth.uid() = id);

DROP POLICY IF EXISTS "Admin can update any profile" ON public.profiles;
CREATE POLICY "Admin can update any profile"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Incidents are viewable by everyone" ON public.incidents;
CREATE POLICY "Incidents are viewable by everyone"
  ON public.incidents FOR SELECT USING (true);

DROP POLICY IF EXISTS "Residents can insert incidents" ON public.incidents;
DROP POLICY IF EXISTS "Authenticated users can insert incidents" ON public.incidents;
CREATE POLICY "Authenticated users can insert incidents"
  ON public.incidents
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = reported_by);

DROP POLICY IF EXISTS "Users can update their own pending incidents" ON public.incidents;
CREATE POLICY "Users can update their own pending incidents"
  ON public.incidents
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = reported_by AND status = 'pending');

DROP POLICY IF EXISTS "Admin can update all incidents" ON public.incidents;
CREATE POLICY "Admin can update all incidents"
  ON public.incidents
  FOR UPDATE
  TO authenticated
  USING (public.can_update_incidents())
  WITH CHECK (public.can_update_incidents());

DROP POLICY IF EXISTS "Responders are viewable by authenticated" ON public.responders;
CREATE POLICY "Responders are viewable by authenticated"
  ON public.responders FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Admin can insert responders" ON public.responders;
CREATE POLICY "Admin can insert responders"
  ON public.responders FOR INSERT TO authenticated
  WITH CHECK (public.is_command_staff());

DROP POLICY IF EXISTS "Admin can update responders" ON public.responders;
CREATE POLICY "Admin can update responders"
  ON public.responders FOR UPDATE TO authenticated
  USING (public.is_command_staff());

DROP POLICY IF EXISTS "Admin can delete responders" ON public.responders;
CREATE POLICY "Admin can delete responders"
  ON public.responders FOR DELETE TO authenticated
  USING (public.is_command_staff());

DROP POLICY IF EXISTS "Settings are viewable by authenticated" ON public.system_settings;
CREATE POLICY "Settings are viewable by authenticated"
  ON public.system_settings FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Admin can update settings" ON public.system_settings;
CREATE POLICY "Admin can update settings"
  ON public.system_settings FOR UPDATE TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS "Case notes are viewable by authenticated" ON public.case_notes;
CREATE POLICY "Case notes are viewable by authenticated"
  ON public.case_notes FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Admin can insert case notes" ON public.case_notes;
CREATE POLICY "Admin can insert case notes"
  ON public.case_notes FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role IN ('admin', 'staff', 'responder')
    )
  );

DROP POLICY IF EXISTS "Call logs are viewable by authenticated" ON public.call_logs;
CREATE POLICY "Call logs are viewable by authenticated"
  ON public.call_logs FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Staff can insert call logs" ON public.call_logs;
CREATE POLICY "Staff can insert call logs"
  ON public.call_logs FOR INSERT TO authenticated
  WITH CHECK (encoded_by = auth.uid() AND public.is_command_staff());

INSERT INTO storage.buckets (id, name, public)
VALUES ('incident_photos', 'incident_photos', true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public)
VALUES ('avatars', 'avatars', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Authenticated users can upload incident photos" ON storage.objects;
CREATE POLICY "Authenticated users can upload incident photos"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'incident_photos');

DROP POLICY IF EXISTS "Anyone can view incident photos" ON storage.objects;
CREATE POLICY "Anyone can view incident photos"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'incident_photos');

DROP POLICY IF EXISTS "Users can delete their own photos" ON storage.objects;
CREATE POLICY "Users can delete their own photos"
  ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'incident_photos' AND auth.uid()::text = (storage.foldername(name))[1]);

DROP POLICY IF EXISTS "Avatar images are publicly accessible." ON storage.objects;
CREATE POLICY "Avatar images are publicly accessible."
  ON storage.objects FOR SELECT
  USING (bucket_id = 'avatars');

DROP POLICY IF EXISTS "Users can upload their own avatar." ON storage.objects;
CREATE POLICY "Users can upload their own avatar."
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'avatars' AND auth.uid()::text = (storage.foldername(name))[1]);

DROP POLICY IF EXISTS "Users can update their own avatar." ON storage.objects;
CREATE POLICY "Users can update their own avatar."
  ON storage.objects FOR UPDATE
  USING (bucket_id = 'avatars' AND auth.uid()::text = (storage.foldername(name))[1]);

DROP POLICY IF EXISTS "Users can delete their own avatar." ON storage.objects;
CREATE POLICY "Users can delete their own avatar."
  ON storage.objects FOR DELETE
  USING (bucket_id = 'avatars' AND auth.uid()::text = (storage.foldername(name))[1]);

ALTER TABLE public.incidents REPLICA IDENTITY FULL;
ALTER TABLE public.responders REPLICA IDENTITY FULL;
ALTER TABLE public.system_settings REPLICA IDENTITY FULL;
ALTER TABLE public.case_notes REPLICA IDENTITY FULL;
ALTER TABLE public.call_logs REPLICA IDENTITY FULL;

DO $$
BEGIN
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.incidents;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.responders;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.system_settings;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.case_notes;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.call_logs;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
END $$;
