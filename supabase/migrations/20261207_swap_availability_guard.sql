-- MÍDIA UMADCEL v0.9
-- Atualiza o aceite para impedir troca para um membro indisponível na data do plantão.
CREATE OR REPLACE FUNCTION public.respond_to_swap_request(
    target_request_id uuid,
    accept_request boolean
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    current_user_id uuid := auth.uid();
    request_row public.swap_requests%ROWTYPE;
    schedule_row public.schedules%ROWTYPE;
BEGIN
    IF current_user_id IS NULL THEN
        RAISE EXCEPTION 'Usuário não autenticado';
    END IF;

    SELECT * INTO request_row
    FROM public.swap_requests
    WHERE id = target_request_id
    FOR UPDATE;

    IF NOT FOUND THEN RAISE EXCEPTION 'Solicitação não encontrada'; END IF;
    IF request_row.recipient_id <> current_user_id THEN
        RAISE EXCEPTION 'Somente o destinatário pode responder';
    END IF;
    IF request_row.status <> 'pending' THEN
        RAISE EXCEPTION 'Esta solicitação já foi respondida';
    END IF;

    IF accept_request THEN
        SELECT * INTO schedule_row
        FROM public.schedules
        WHERE id = request_row.schedule_id
        FOR UPDATE;

        IF NOT FOUND THEN RAISE EXCEPTION 'Plantão não encontrado'; END IF;
        IF schedule_row.assigned_user_id <> request_row.requester_id THEN
            RAISE EXCEPTION 'O responsável pelo plantão foi alterado';
        END IF;
        IF NOT public.is_department_member(schedule_row.department_id) THEN
            RAISE EXCEPTION 'Você não pertence mais à equipe deste plantão';
        END IF;
        IF EXISTS (
            SELECT 1 FROM public.availability a
            WHERE a.user_id = request_row.recipient_id
              AND a.department_id = schedule_row.department_id
              AND a.unavailable_date = schedule_row.service_date
        ) THEN
            RAISE EXCEPTION 'Você informou indisponibilidade nesta data';
        END IF;

        UPDATE public.schedules
        SET assigned_user_id = request_row.recipient_id,
            updated_at = now()
        WHERE id = request_row.schedule_id;

        UPDATE public.swap_requests
        SET status = 'accepted', responded_at = now()
        WHERE id = target_request_id;
    ELSE
        UPDATE public.swap_requests
        SET status = 'rejected', responded_at = now()
        WHERE id = target_request_id;
    END IF;
END;
$$;
