ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS phone_number TEXT;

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

SELECT
  u.email,
  p.full_name,
  p.phone_number,
  p.role
FROM auth.users u
JOIN public.profiles p ON p.id = u.id
ORDER BY p.created_at DESC;
