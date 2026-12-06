UPDATE public.profiles
SET
  role = 'admin',
  full_name = 'MDRRMO Admin',
  updated_at = NOW()
WHERE id = (
  SELECT id FROM auth.users WHERE email = 'goresq@yahoo.com'
);

SELECT
  u.email,
  p.full_name,
  p.role,
  p.created_at
FROM auth.users u
JOIN public.profiles p ON p.id = u.id
WHERE u.email = 'goresq@yahoo.com';
