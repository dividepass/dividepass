-- =============================================================================
-- FIX: onboarding webhook trigger apontava coluna inexistente
-- Data: 05/12/2026
-- =============================================================================
--
-- O trigger `on_users_onboarding_completed` foi criado com um SELECT em
-- `user_onboarding_profiles` que incluía `wants_to_invite`. Essa coluna não
-- existe na tabela (o campo equivalente é gravado via `group_intent`/fluxo), e
-- o Postgres só descobre isso em runtime — depois que o UPDATE de
-- `onboarding_completed_at` já tinha sido aceito.
--
-- Resultado: o trigger explodia no meio do UPDATE final do onboarding, o
-- statement era revertido e o usuário ficava sem `onboarding_completed_at`,
-- mesmo com `onboarding_step` já limpo.
--
-- COMO APLICAR: SQL Editor do Supabase -> colar este arquivo -> Run.
-- Idempotente: recria a mesma função corrigida.

CREATE OR REPLACE FUNCTION public.notify_onboarding_completed()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
    v_profile jsonb;
    v_interests jsonb;
    v_invites jsonb;
BEGIN
    -- Só na transição null -> concluído.
    IF NEW.onboarding_completed_at IS NULL OR OLD.onboarding_completed_at IS NOT NULL THEN
        RETURN NEW;
    END IF;

    SELECT jsonb_build_object(
        'user_id', user_id,
        'group_intent', group_intent,
        'expectations', expectations,
        'subscriptions_count_band', subscriptions_count_band,
        'monthly_spend_band', monthly_spend_band,
        'already_shares', already_shares,
        'shares_with', shares_with,
        'main_barrier', main_barrier,
        'main_barrier_other', main_barrier_other,
        'group_interest', group_interest,
        'would_recommend', would_recommend,
        'created_at', created_at,
        'updated_at', updated_at
    ) INTO v_profile
    FROM public.user_onboarding_profiles
    WHERE user_id = NEW.id;

    SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'platform_id', platform_id,
        'platform_name', platform_name,
        'kind', kind,
        'is_custom', is_custom
    )), '[]'::jsonb) INTO v_interests
    FROM public.user_onboarding_interests
    WHERE user_id = NEW.id;

    SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'name', name,
        'phone', phone
    )), '[]'::jsonb) INTO v_invites
    FROM public.user_onboarding_invites
    WHERE user_id = NEW.id;

    PERFORM net.http_post(
        url := 'https://signal.openbot.run/v1/webhooks/08304a67-a081-4d9d-966a-ea83d66b432f',
        headers := jsonb_build_object('Content-Type', 'application/json'),
        body := jsonb_build_object(
            'event', 'onboarding.completed',
            'event_id', 'onboarding_completed:' || NEW.id::text,
            'occurred_at', NEW.onboarding_completed_at::text,
            'user', jsonb_build_object(
                'id', NEW.id::text,
                'name', NEW.name,
                'email', NEW.email,
                'phone', NEW.phone,
                'lead_source', NEW.lead_source,
                'lead_source_other', NEW.lead_source_other,
                'onboarding_started_at', NEW.onboarding_started_at::text,
                'onboarding_completed_at', NEW.onboarding_completed_at::text,
                'created_at', NEW.created_at::text
            ),
            'onboarding', COALESCE(v_profile, '{}'::jsonb),
            'interests', COALESCE(v_interests, '[]'::jsonb),
            'invites', COALESCE(v_invites, '[]'::jsonb),
            'whatsapp', jsonb_build_object('phone', NEW.phone::text)
        )
    );

    RETURN NEW;
END;
$$;
