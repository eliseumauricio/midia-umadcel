-- MÍDIA UMADCEL: histórico automático de criação e mudança de responsável.
-- Executar no SQL Editor do projeto Supabase conectado ao aplicativo.

CREATE OR REPLACE FUNCTION public.record_schedule_history()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.schedule_history (
      schedule_id, previous_user_id, new_user_id, changed_by, change_type
    ) VALUES (
      NEW.id, NULL, NEW.assigned_user_id,
      COALESCE((SELECT auth.uid()), NEW.created_by), 'created'
    );
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE'
     AND OLD.assigned_user_id IS DISTINCT FROM NEW.assigned_user_id THEN
    INSERT INTO public.schedule_history (
      schedule_id, previous_user_id, new_user_id, changed_by, change_type
    ) VALUES (
      NEW.id, OLD.assigned_user_id, NEW.assigned_user_id,
      COALESCE((SELECT auth.uid()), NEW.created_by), 'assignment_changed'
    );
  END IF;

  RETURN NEW;
END;
$function$;

-- A função é chamada pelos gatilhos; usuários não podem executá-la diretamente.
REVOKE ALL ON FUNCTION public.record_schedule_history() FROM PUBLIC, anon, authenticated;

-- A leitura continua limitada pela política RLS existente para administradores globais.
REVOKE ALL ON TABLE public.schedule_history FROM authenticated;
GRANT SELECT ON TABLE public.schedule_history TO authenticated;

DROP TRIGGER IF EXISTS schedules_record_history_after_insert ON public.schedules;
DROP TRIGGER IF EXISTS schedules_record_history_after_assignment_update ON public.schedules;

CREATE TRIGGER schedules_record_history_after_insert
AFTER INSERT ON public.schedules
FOR EACH ROW
EXECUTE FUNCTION public.record_schedule_history();

CREATE TRIGGER schedules_record_history_after_assignment_update
AFTER UPDATE OF assigned_user_id ON public.schedules
FOR EACH ROW
EXECUTE FUNCTION public.record_schedule_history();

-- Histórico é append-only: não criar políticas de UPDATE ou DELETE para usuários.
-- O trigger SECURITY DEFINER registra eventos mesmo com RLS habilitado.

-- Índices para consultas frequentes do calendário, disponibilidade e auditoria.
CREATE INDEX IF NOT EXISTS schedules_department_date_assignee_idx
  ON public.schedules (department_id, service_date, assigned_user_id);
CREATE INDEX IF NOT EXISTS availability_department_date_idx
  ON public.availability (department_id, unavailable_date);
CREATE INDEX IF NOT EXISTS schedule_history_schedule_changed_idx
  ON public.schedule_history (schedule_id, changed_at DESC);
CREATE INDEX IF NOT EXISTS swap_requests_recipient_status_idx
  ON public.swap_requests (recipient_id, status, requested_at DESC);
