-- Idempotent test user seed for Supabase login flow
-- Frontend login checks users.username + users.password directly.

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.users WHERE username = 'admin') THEN
    UPDATE public.users SET password='admin123', role='admin', full_name='System Administrator', phone=NULL, active=true WHERE username='admin';
  ELSE
    INSERT INTO public.users (username, password, role, full_name, phone, active)
    VALUES ('admin', 'admin123', 'admin', 'System Administrator', NULL, true);
  END IF;

  IF EXISTS (SELECT 1 FROM public.users WHERE username = 'agent1') THEN
    UPDATE public.users SET password='agent123', role='agent', full_name='Test Agent', phone='+90 555 123 4567', active=true WHERE username='agent1';
  ELSE
    INSERT INTO public.users (username, password, role, full_name, phone, active)
    VALUES ('agent1', 'agent123', 'agent', 'Test Agent', '+90 555 123 4567', true);
  END IF;

  IF EXISTS (SELECT 1 FROM public.users WHERE username = 'landlord1') THEN
    UPDATE public.users SET password='landlord123', role='landlord', full_name='John Smith', phone='+90 555 111 2222', active=true WHERE username='landlord1';
  ELSE
    INSERT INTO public.users (username, password, role, full_name, phone, active)
    VALUES ('landlord1', 'landlord123', 'landlord', 'John Smith', '+90 555 111 2222', true);
  END IF;

  IF EXISTS (SELECT 1 FROM public.users WHERE username = 'tenant1') THEN
    UPDATE public.users SET password='tenant123', role='tenant', full_name='Sarah Johnson', phone='+90 555 333 4444', active=true WHERE username='tenant1';
  ELSE
    INSERT INTO public.users (username, password, role, full_name, phone, active)
    VALUES ('tenant1', 'tenant123', 'tenant', 'Sarah Johnson', '+90 555 333 4444', true);
  END IF;

  IF EXISTS (SELECT 1 FROM public.users WHERE username = 'evsahibi') THEN
    UPDATE public.users SET password='landlord123', role='landlord', full_name='Ev Sahibi', phone='+90 555 111 2222', active=true WHERE username='evsahibi';
  ELSE
    INSERT INTO public.users (username, password, role, full_name, phone, active)
    VALUES ('evsahibi', 'landlord123', 'landlord', 'Ev Sahibi', '+90 555 111 2222', true);
  END IF;
END $$;

-- Optional quick check
-- SELECT username, role, active FROM public.users
-- WHERE username IN ('admin','agent1','landlord1','tenant1','evsahibi')
-- ORDER BY username;
