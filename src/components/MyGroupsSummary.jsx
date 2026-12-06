import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, KeyRound, RefreshCw, Search, History } from 'lucide-react';
import {
  ACCESS_ACTIVE,
  ACCESS_CANCELLED,
  ACCESS_OVERDUE,
  ACCESS_PENDING,
  sortSubscriptionsByUrgency,
  subscriptionCardStatus,
  subscriptionCardStatusLabel,
  subscriptionAccessState,
} from '../lib/subscriptionAccess';
import { fmtBRL } from '../lib/dashboardInsights';
import './MyGroupsSummary.css';

const TABS = [
  { id: 'ativos', label: 'Ativos' },
  { id: 'pendentes', label: 'Pendentes' },
  { id: 'encerrados', label: 'Encerrados' },
];

const estadoDoGrupo = (item) => {
  const state = subscriptionAccessState(item);
  if (state === ACCESS_ACTIVE) return 'ativos';
  if (state === ACCESS_PENDING || state === ACCESS_OVERDUE) return 'pendentes';
  if (state === ACCESS_CANCELLED) return 'encerrados';
  return 'pendentes';
};

/**
 * MEUS GRUPOS (resumo da home).
 *
 * Lista curta das assinaturas da pessoa separadas por situação, para ela
 * achar rápido o que está ativo, o que precisa de pagamento e o que acabou.
 * A tela completa continua em /dashboard/billing (assinaturas) e
 * /dashboard/my-groups (grupos que a pessoa criou).
 */
export default function MyGroupsSummary({
  items = [],
  onOpenCredentials,
  onRenew,
  limit = 3,
  title = 'Minhas assinaturas',
  linkTo = '/dashboard/billing',
  linkLabel = 'Ver todos',
}) {
  const porAba = useMemo(() => {
    const map = { ativos: [], pendentes: [], encerrados: [] };
    for (const item of items) map[estadoDoGrupo(item)].push(item);
    for (const key of Object.keys(map)) {
      // Vencida primeiro, depois Vencendo, depois em dia.
      map[key] = sortSubscriptionsByUrgency(map[key]);
    }
    return map;
  }, [items]);

  /* A aba é derivada: até a pessoa escolher uma, abre a primeira que tem
     conteúdo. Se existe alguma VENCIDA, ela abre em "Pendentes" para o
     problema aparecer antes de qualquer coisa. */
  const temVencida = items.some((item) => subscriptionCardStatus(item) === 'overdue');
  const primeiraComConteudo = (temVencida ? 'pendentes' : null)
    || TABS.map((t) => t.id).find((id) => porAba[id].length)
    || 'ativos';
  const [pickedTab, setPickedTab] = useState(null);
  const tab = pickedTab ?? primeiraComConteudo;

  const lista = porAba[tab] || [];
  const visiveis = lista.slice(0, limit);
  const temAlgum = items.length > 0;

  return (
    <section className="mgs" aria-label="Minhas assinaturas">
      <div className="mgs-head">
        <h2>{title}</h2>
        <Link to={linkTo} className="mgs-all">
          {linkLabel} <ArrowRight size={14} />
        </Link>
      </div>

      <div className="mgs-tabs" role="tablist" aria-label="Situação dos grupos">
        {TABS.map((t) => {
          const count = porAba[t.id].length;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              className={`mgs-tab ${tab === t.id ? 'active' : ''}`}
              onClick={() => setPickedTab(t.id)}
            >
              {t.label}
              {count > 0 && <span className="mgs-tab-count">{count}</span>}
            </button>
          );
        })}
      </div>

      {!temAlgum ? (
        <div className="mgs-empty">
          <p>Você ainda não possui grupos.</p>
          <Link to="/dashboard/catalog" className="mgs-empty-cta">
            <Search size={15} /> Explorar grupos
          </Link>
        </div>
      ) : visiveis.length === 0 ? (
        <p className="mgs-empty-line">Nenhum grupo {TABS.find((t) => t.id === tab)?.label.toLowerCase()}.</p>
      ) : (
        <ul className="mgs-list">
          {visiveis.map((item) => {
            const { service, group } = item;
            const state = subscriptionAccessState(item);
            const cardStatus = subscriptionCardStatus(item);
            const statusLabel = subscriptionCardStatusLabel(item);
            const overdue = cardStatus === 'overdue';
            const canOpen = state === ACCESS_ACTIVE;
            const canRenew = state === ACCESS_OVERDUE || state === ACCESS_PENDING;

            return (
              <li key={item.id} className={`mgs-row ${overdue ? 'is-overdue' : cardStatus === 'expiring' ? 'is-expiring' : ''}`}>
                <span
                  className="mgs-logo"
                  style={{ backgroundColor: service?.color || 'var(--primary)' }}
                >
                  {service?.icon_url ? (
                    <img src={service.icon_url} alt="" />
                  ) : (
                    <span>{service?.icon || (service?.name || '?').charAt(0).toUpperCase()}</span>
                  )}
                </span>

                <div className="mgs-info">
                  <strong>{service?.full_name || service?.name || group?.name || 'Assinatura'}</strong>
                  <span className="mgs-group">{group?.name || 'Grupo'}</span>
                </div>

                <div className="mgs-right">
                  <span className={`mgs-badge is-${cardStatus}`}>
                    {statusLabel}
                  </span>
                  <span className="mgs-price">{fmtBRL(item.amount)}<small>/mês</small></span>
                </div>

                <div className="mgs-actions">
                  {canOpen && (
                    <button type="button" className="mgs-btn" onClick={() => onOpenCredentials?.(item)}>
                      <KeyRound size={14} /> Credenciais
                    </button>
                  )}
                  {canRenew && (
                    <button
                      type="button"
                      className={`mgs-btn ${overdue ? 'mgs-btn-pay' : 'mgs-btn-renew'}`}
                      onClick={() => onRenew?.(item)}
                    >
                      <RefreshCw size={14} /> {overdue ? 'Pagar agora' : 'Renovar'}
                    </button>
                  )}
                  {state === ACCESS_CANCELLED && (
                    <Link to="/dashboard/subscription-history" className="mgs-btn">
                      <History size={14} /> Histórico
                    </Link>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {lista.length > limit && (
        <Link to="/dashboard/billing" className="mgs-more">
          Ver mais {lista.length - limit} {tab === 'encerrados' ? 'encerrados' : tab}
        </Link>
      )}
    </section>
  );
}
