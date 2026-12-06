CREATE TYPE user_role AS ENUM ('resident', 'staff', 'admin', 'responder');
CREATE TYPE incident_status AS ENUM ('pending', 'verified', 'responding', 'resolved');

CREATE TABLE public.profiles (
  id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  role user_role DEFAULT 'resident',
  full_name TEXT,
  phone_number TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE public.incidents (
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

CREATE TABLE public.call_logs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  encoded_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  caller_name TEXT,
  caller_number TEXT,
  incident_id UUID REFERENCES public.incidents(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.incidents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.call_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public profiles are viewable by everyone" ON public.profiles FOR SELECT USING (true);
CREATE POLICY "Users can insert their own profile" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE USING (auth.uid() = id);

CREATE POLICY "Incidents are viewable by everyone" ON public.incidents FOR SELECT USING (true);
CREATE POLICY "Residents can insert incidents" ON public.incidents FOR INSERT WITH CHECK (auth.uid() = reported_by);
CREATE POLICY "Users can update their own pending incidents" ON public.incidents FOR UPDATE USING (auth.uid() = reported_by AND status = 'pending');

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, phone_number, role)
  VALUES (
    new.id,
    new.raw_user_meta_data->>'full_name',
    new.raw_user_meta_data->>'phone_number',
    'resident'
  );
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();

INSERT INTO storage.buckets (id, name, public) VALUES ('incident_photos', 'incident_photos', true);

CREATE TABLE public.responders (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  full_name TEXT NOT NULL,
  phone_number TEXT NOT NULL,
  unit TEXT NOT NULL DEFAULT 'Rescue',
  quick_info TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.responders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Responders are viewable by authenticated" ON public.responders FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admin can insert responders" ON public.responders FOR INSERT TO authenticated WITH CHECK (
  EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'staff'))
);
CREATE POLICY "Admin can update responders" ON public.responders FOR UPDATE TO authenticated USING (
  EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'staff'))
);
CREATE POLICY "Admin can delete responders" ON public.responders FOR DELETE TO authenticated USING (
  EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'staff'))
);

ALTER TABLE public.incidents REPLICA IDENTITY FULL;
ALTER TABLE public.responders REPLICA IDENTITY FULL;
ALTER PUBLICATION supabase_realtime ADD TABLE public.incidents;
ALTER PUBLICATION supabase_realtime ADD TABLE public.responders;

CREATE TABLE public.system_settings (
  id TEXT PRIMARY KEY DEFAULT 'default',
  coverage_name TEXT NOT NULL DEFAULT 'North Cotabato',
  hq_name TEXT NOT NULL DEFAULT 'MDRRMO M''lang',
  center_lat DOUBLE PRECISION NOT NULL DEFAULT 6.9480,
  center_lng DOUBLE PRECISION NOT NULL DEFAULT 124.8819,
  radius_km NUMERIC NOT NULL DEFAULT 70,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
INSERT INTO public.system_settings (id) VALUES ('default');
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Settings are viewable by authenticated" ON public.system_settings FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admin can update settings" ON public.system_settings FOR UPDATE TO authenticated USING (
  EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'staff'))
);
ALTER TABLE public.system_settings REPLICA IDENTITY FULL;
ALTER PUBLICATION supabase_realtime ADD TABLE public.system_settings;
