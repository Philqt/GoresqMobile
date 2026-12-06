DROP POLICY IF EXISTS "Incidents are viewable by everyone" ON public.incidents;
DROP POLICY IF EXISTS "Residents can insert incidents" ON public.incidents;
DROP POLICY IF EXISTS "Users can update their own pending incidents" ON public.incidents;

CREATE POLICY "Incidents are viewable by everyone"
  ON public.incidents
  FOR SELECT
  USING (true);

CREATE POLICY "Authenticated users can insert incidents"
  ON public.incidents
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = reported_by);

CREATE POLICY "Users can update their own pending incidents"
  ON public.incidents
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = reported_by AND status = 'pending');

CREATE POLICY "Admin can update all incidents"
  ON public.incidents
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid()
      AND role IN ('admin', 'staff', 'responder')
    )
  );

DROP POLICY IF EXISTS "Authenticated users can upload incident photos" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can view incident photos" ON storage.objects;

CREATE POLICY "Authenticated users can upload incident photos"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'incident_photos');

CREATE POLICY "Anyone can view incident photos"
  ON storage.objects
  FOR SELECT
  USING (bucket_id = 'incident_photos');

CREATE POLICY "Users can delete their own photos"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (bucket_id = 'incident_photos' AND auth.uid()::text = (storage.foldername(name))[1]);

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
  ON CONFLICT (id) DO NOTHING;
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();
