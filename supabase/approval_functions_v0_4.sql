-- MÍDIA UMADCEL v0.4
-- Execute no Supabase SQL Editor com uma conta proprietária do projeto.
-- Estas funções permitem que administradores consultem e decidam cadastros pendentes.

CREATE OR REPLACE FUNCTION public.get_pending_registrations()
RETURNS TABLE (
  id uuid,
  full_name text,
  phone text,
  email text,
  created_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT
    p.id,
    p.full_name,
    p.phone,
    u.email::text,
    p.created_at
  FROM public.profiles AS p
  LEFT JOIN auth.users AS u ON u.id = p.id
  WHERE p.approval_status = 'pending'
    AND public.is_global_admin()
  ORDER BY p.created_at ASC;
$function$;

CREATE OR REPLACE FUNCTION public.approve_department_registration(
  target_user_id uuid,
  dept_id uuid,
  dept_member_role text DEFAULT 'Membro'
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF NOT public.is_global_admin() THEN
    RAISE EXCEPTION 'Apenas administradores podem aprovar cadastros.';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.departments d WHERE d.id = dept_id) THEN
    RAISE EXCEPTION 'Departamento não encontrado.';
  END IF;

  UPDATE public.profiles
     SET approval_status = 'approved',
         approved_at = now()
   WHERE id = target_user_id
     AND approval_status = 'pending';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Cadastro não encontrado ou não está pendente.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.department_members dm
    WHERE dm.department_id = dept_id AND dm.user_id = target_user_id
  ) THEN
    INSERT INTO public.department_members (department_id, user_id, member_role)
    VALUES (dept_id, target_user_id, COALESCE(NULLIF(dept_member_role, ''), 'Membro'));
  END IF;
END;
$function$;

CREATE OR REPLACE FUNCTION public.reject_registration(target_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF NOT public.is_global_admin() THEN
    RAISE EXCEPTION 'Apenas administradores podem rejeitar cadastros.';
  END IF;

  UPDATE public.profiles
     SET approval_status = 'rejected'
   WHERE id = target_user_id
     AND approval_status = 'pending';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Cadastro não encontrado ou não está pendente.';
  END IF;
END;
$function$;

REVOKE ALL ON FUNCTION public.get_pending_registrations() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.approve_department_registration(uuid, uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.reject_registration(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_pending_registrations() TO authenticated;
GRANT EXECUTE ON FUNCTION public.approve_department_registration(uuid, uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reject_registration(uuid) TO authenticated;
