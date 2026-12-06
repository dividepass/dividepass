import { Link } from 'react-router-dom';
import { ArrowRight, CreditCard, KeyRound, RefreshCw } from 'lucide-react';
import {
  needsRenewalReminder,
  sortSubscriptionsByUrgency,
  subscriptionCardStatus,
  subscriptionCardStatusLabel,
  subscriptionRenewalDate,
} from '../lib/subscriptionAccess';
import { fmtBRL } from '../lib/dashboardInsights';
import './ActiveGroupsCard.css';

/**
 * Data curta (dd/mm) do vencimento.
 *
 * `expires_at` é coluna DATE (yyyy-mm-dd): meio-dia evita o dia "voltar" um
 * quando o fuso do navegador está atrás do UTC.
 */
function fmtRenewal(value) {
  if (!value) return null;
  const raw = String(value).trim();
  const date = /^\d{4}-\d{2}-\d{2}$/.test(raw)
    ? new Date(`${raw}T12:00:00`)
    : new Date(raw);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
}

/**
 * "Seu grupo ativo" — o cartão do topo da home.
 *
 * Antes a home abria com um carrossel de assinaturas no meio de outras sete
 * seções. Aqui fica só o essencial de cada grupo ativo: qual serviço, quanto
 * paga, quando renova e o botão para as credenciais. A lista completa e a
 * renovação detalhada continuam em /dashboard/billing.
 */
export default function ActiveGroupsCard({ items = [], onOpen, onRenew }) {
  if (!items.length) return null;

  return (
    <section className="home-active" aria-label="Seus grupos ativos">
      <div className="home-active-head">
        <h2>{items.length === 1 ? 'Seu grupo ativo' : 'Seus grupos ativos'}</h2>
        <Link to="/dashboard/billing" className="home-active-all">
          Ver todas <ArrowRight size={14} />
        </Link>
      </div>

      <div className="home-active-track">
        {sortSubscriptionsByUrgency(items).map((item) => {
          const { service, group } = item;
          const status = subscriptionCardStatus(item);
          const statusLabel = subscriptionCardStatusLabel(item);
          const overdue = status === 'overdue';
          const expiring = status === 'expiring';
          const reminder = needsRenewalReminder(item);
          const renewal = fmtRenewal(subscriptionRenewalDate(item));

          return (
            <article
              key={item.id}
              className={`home-active-card ${overdue ? 'is-overdue' : expiring ? 'is-expiring' : ''}`}
            >
              <div className="home-active-card-top">
                <span
                  className="home-active-logo"
                  style={{ backgroundColor: service?.color || 'var(--primary)' }}
                >
                  {service?.icon_url ? (
                    <img src={service.icon_url} alt="" />
                  ) : (
                    <span>{service?.icon || (service?.name || '?').charAt(0).toUpperCase()}</span>
                  )}
                </span>

                <div className="home-active-info">
                  <strong>{service?.full_name || service?.name || group?.name || 'Assinatura'}</strong>
                  {group?.name && <span className="home-active-group">{group.name}</span>}
                </div>

                <span className={`home-active-badge is-${status}`}>
                  <span className="home-active-dot" />
                  {statusLabel}
                </span>
              </div>

              <div className="home-active-meta">
                <span className="home-active-price">
                  {fmtBRL(item.amount)}<small>/mês</small>
                </span>
                {renewal && <span className="home-active-renewal">Renovação: {renewal}</span>}
              </div>

              <div className={`home-active-actions ${reminder && !overdue ? 'is-compact' : ''}`}>
                {overdue ? (
                  <button
                    type="button"
                    className="home-active-cta is-pay"
                    onClick={() => onRenew?.(item)}
                  >
                    <CreditCard size={16} />
                    Pagar agora
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      className="home-active-cta"
                      onClick={() => onOpen?.(item)}
                    >
                      <KeyRound size={16} />
                      {/* Com o botão Renovar na mesma linha, o texto longo
                          quebrava em duas linhas. Compacta para "Credenciais". */}
                      {reminder ? 'Credenciais' : 'Ver minhas credenciais'}
                    </button>
                    {reminder && (
                      <button
                        type="button"
                        className="home-active-renew"
                        onClick={() => onRenew?.(item)}
                      >
                        <RefreshCw size={14} /> Renovar
                      </button>
                    )}
                  </>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
