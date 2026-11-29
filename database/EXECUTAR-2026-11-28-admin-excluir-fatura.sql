-- =============================================================================
-- ADMIN — EXCLUIR FATURA (com limpeza de referências)
-- Data: 28/11/2026
-- =============================================================================
--
-- Motivo: `billing_cycles.invoice_id` aponta para invoices(id) com ON DELETE
-- NO ACTION. Um DELETE direto na fatura falhava quando existia ciclo de
-- cobrança ligado a ela. A RPC desfaz essas referências e apaga a fatura numa
-- transação só, com checagem de admin.
--
-- Edição NÃO precisa de RPC: a policy "Admins gerenciam faturas" já cobre
-- UPDATE/DELETE. A RPC existe só para o DELETE não quebrar na FK.
--
-- COMO APLICAR: SQL Editor do Supabase -> colar o arquivo -> Run.
-- Idempotente (pode rodar de novo).
-- =============================================================================

CREATE OR REPLACE FUNCTION public.admin_delete_invoice(
    p_invoice_id uuid
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_ciclos integer := 0;
BEGIN
    IF NOT public.is_admin() THEN
        RAISE EXCEPTION 'Apenas administradores podem excluir faturas';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM public.invoices WHERE id = p_invoice_id) THEN
        RAISE EXCEPTION 'Fatura % não encontrada', p_invoice_id;
    END IF;

    -- Ciclos de cobrança ficam sem invoice_id (o histórico do ciclo, com
    -- gateway/erro/tentativa, continua intacto).
    UPDATE public.billing_cycles
       SET invoice_id = NULL,
           updated_at = NOW()
     WHERE invoice_id = p_invoice_id;

    GET DIAGNOSTICS v_ciclos = ROW_COUNT;

    DELETE FROM public.invoices
     WHERE id = p_invoice_id;

    RETURN jsonb_build_object(
        'success', TRUE,
        'billing_cycles_unlinked', v_ciclos
    );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_delete_invoice(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_delete_invoice(uuid) TO authenticated, service_role;

COMMENT ON FUNCTION public.admin_delete_invoice(uuid) IS
  'Exclusão administrativa de fatura com desvinculação atômica de billing_cycles.';

-- VERIFICAÇÃO:
-- SELECT proname, prosecdef FROM pg_proc WHERE proname='admin_delete_invoice';
