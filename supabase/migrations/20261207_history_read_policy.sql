-- MÍDIA UMADCEL: garante leitura do histórico apenas para administradores globais.
-- Execute no SQL Editor do Supabase conectado ao projeto do aplicativo.
GRANT SELECT ON TABLE public.schedule_history TO authenticated;
DROP POLICY IF EXISTS "Admins visualizam histórico" ON public.schedule_history;
CREATE POLICY "Admins visualizam histórico"
ON public.schedule_history
FOR SELECT
TO authenticated
USING (public.is_global_admin());
