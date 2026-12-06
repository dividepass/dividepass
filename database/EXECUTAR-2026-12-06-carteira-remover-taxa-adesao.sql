-- =============================================================================
-- CARTEIRA: remover a taxa de adesão dos créditos do dono do grupo
-- Data: 06/12/2026
-- =============================================================================
--
-- A taxa de adesão é receita da plataforma: ela não é repassada ao dono do
-- grupo. A regra nova já vale para os próximos pagamentos (só a assinatura
-- líquida é creditada), mas 7 créditos antigos de "Taxa de adesão - iopay"
-- (R$ 28,06 em 4 usuários) continuam no extrato e, em parte, no saldo.
--
-- O QUE FAZ
--   1) marca esses créditos como 'cancelled' (o CHECK da tabela só aceita
--      pending/completed/cancelled) e mantém a linha para auditoria;
--   2) desconta do saldo o valor que ainda está parado na carteira,
--      limitado a zero (quem já sacou o dinheiro não fica com saldo negativo:
--      o prejuízo da plataforma não vira dívida do cliente).
--
-- SITUAÇÃO ENCONTRADA (06/12/2026)
--   Jean Charles  saldo 26,57  taxa 9,02   -> saldo 17,55
--   Damares       saldo  1,51  taxa 0,91   -> saldo  0,60
--   Bruno Luiz    saldo  0,03  taxa 0,09   -> saldo  0,00
--   Pedro Marques saldo  0,00  taxa 18,04  -> saldo  0,00 (já sacou)
--
-- COMO APLICAR: SQL Editor do Supabase -> colar -> Run.
-- Idempotente: o desconto usa só as linhas marcadas NESTA execução.
-- =============================================================================

BEGIN;

WITH estornadas AS (
  UPDATE public.wallet_transactions
  SET
    status = 'cancelled',
    admin_notes = COALESCE(NULLIF(admin_notes, '') || ' | ', '') ||
      'Taxa de adesao e receita da plataforma; credito estornado em 06/12/2026'
  WHERE description ILIKE '%taxa de ades%'
    AND COALESCE(status, '') <> 'cancelled'
  RETURNING user_id, amount
)
UPDATE public.user_wallets w
SET balance = GREATEST(0, w.balance - f.total)
FROM (
  SELECT user_id, SUM(amount) AS total
  FROM estornadas
  GROUP BY user_id
) f
WHERE w.user_id = f.user_id
  AND w.balance > 0;

COMMIT;

-- Verificação:
--   1) nenhuma taxa de adesão ainda 'completed':
--      SELECT * FROM wallet_transactions
--       WHERE description ILIKE '%taxa de ades%' AND status <> 'cancelled';
--   2) saldos esperados: 17.55 / 0.60 / 0.00 / 0.00
--      SELECT user_id, balance FROM user_wallets
--       WHERE user_id IN (
--         SELECT user_id FROM wallet_transactions WHERE description ILIKE '%taxa de ades%'
--       );
