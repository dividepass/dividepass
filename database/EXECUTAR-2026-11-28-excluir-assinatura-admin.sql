-- =============================================================================
-- ADMIN — EXCLUIR ASSINATURA E REMOVER O MEMBRO DO GRUPO
-- Data: 28/11/2026
-- =============================================================================
--
-- Motivo: quando o usuário pede cancelamento, o admin precisa apagar a
-- assinatura em /admin/subscriptions/:id/edit. Antes não havia botão, e
-- mesmo apagando a linha o `group_members` ficava preso (o usuário continuava
-- aparecendo como membro e podia ver credenciais).
--
-- A RPC faz tudo em UMA transação:
--   1) confere que quem chama é admin (is_admin());
--   2) libera perfil/credencial que estavam atribuídos ao usuário no grupo;
--   3) apaga a assinatura;
--   4) apaga o vínculo de membro, SALVO se ainda existir outra assinatura
--      ativa do mesmo usuário no mesmo grupo.
--
-- Histórico (payments, invoices, billing_logs) fica: os FKs usam ON DELETE
-- SET NULL. A recorrência no gateway (IOPay/Mercado Pago) não é cancelada aqui.
--
-- COMO APLICAR: SQL Editor do Supabase -> colar o arquivo -> Run.
-- Idempotente (pode rodar de novo).
-- =============================================================================

CREATE OR REPLACE FUNCTION public.admin_delete_subscription(
    p_subscription_id uuid
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_sub            public.user_subscriptions%ROWTYPE;
    v_member_removed boolean := FALSE;
BEGIN
    IF NOT public.is_admin() THEN
        RAISE EXCEPTION 'Apenas administradores podem excluir assinaturas';
    END IF;

    SELECT * INTO v_sub
      FROM public.user_subscriptions
     WHERE id = p_subscription_id
       FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Assinatura % não encontrada', p_subscription_id;
    END IF;

    -- Perfil/credencial voltam para o pool do grupo antes de soltar o membro.
    UPDATE public.group_profiles
       SET assigned_to = NULL
     WHERE group_id = v_sub.group_id
       AND assigned_to = v_sub.user_id;

    UPDATE public.group_credentials
       SET assigned_to = NULL
     WHERE group_id = v_sub.group_id
       AND assigned_to = v_sub.user_id;

    DELETE FROM public.user_subscriptions
     WHERE id = p_subscription_id;

    -- Só remove o membro se não sobrar outra assinatura ativa no mesmo grupo.
    IF NOT EXISTS (
        SELECT 1
          FROM public.user_subscriptions
         WHERE user_id = v_sub.user_id
           AND group_id = v_sub.group_id
           AND status = 'active'
    ) THEN
        DELETE FROM public.group_members
         WHERE group_id = v_sub.group_id
           AND user_id = v_sub.user_id;

        v_member_removed := TRUE;
    END IF;

    RETURN jsonb_build_object(
        'success', TRUE,
        'member_removed', v_member_removed
    );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_delete_subscription(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_delete_subscription(uuid) TO authenticated, service_role;

COMMENT ON FUNCTION public.admin_delete_subscription(uuid) IS
  'Exclusão administrativa de assinatura com remoção atômica do vínculo group_members.';

-- VERIFICAÇÃO:
-- SELECT proname, prosecdef FROM pg_proc WHERE proname='admin_delete_subscription';
