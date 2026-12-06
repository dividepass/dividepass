import { Link } from 'react-router-dom';
import { Compass, Users, PlusCircle, KeyRound } from 'lucide-react';
import './dashboard-insights.css';

/**
 * ATALHOS — as quatro ações que resolvem o dia a dia no DividePass.
 *
 * A ordem segue a prioridade do produto: primeiro descobrir grupos, depois
 * os meus, criar um novo e, por fim, as credenciais. Todos têm nome escrito
 * embaixo do ícone: nada de ícone sozinho.
 *
 * Rotas conferidas no App.jsx:
 *   /dashboard/catalog           -> Explorar grupos
 *   /dashboard/my-groups         -> Meus grupos (os que eu criei)
 *   /dashboard/my-groups/create  -> Criar grupo
 *   /dashboard/credentials       -> Minhas credenciais
 */
const ATALHOS = [
  {
    label: 'Explorar grupos',
    to: '/dashboard/catalog',
    Icon: Compass,
    cor: '#733AEF',
  },
  {
    label: 'Meus grupos',
    to: '/dashboard/my-groups',
    Icon: Users,
    cor: '#087EF6',
  },
  {
    label: 'Criar grupo',
    to: '/dashboard/my-groups/create',
    Icon: PlusCircle,
    cor: '#10B981',
  },
  {
    label: 'Credenciais',
    to: '/dashboard/credentials',
    Icon: KeyRound,
    cor: '#FA6F0B',
  },
];

export default function QuickShortcuts() {
  return (
    <section className="quick-shortcuts" aria-label="Atalhos principais">
      <div className="quick-shortcuts-track">
        {ATALHOS.map(({ label, to, Icon, cor }) => (
          <Link key={to} to={to} className="quick-card">
            <span
              className="quick-card-icon"
              style={{ '--quick-cor': cor, backgroundColor: `${cor}1F`, color: cor }}
            >
              <Icon size={21} strokeWidth={2} aria-hidden />
            </span>
            <span className="quick-card-label">{label}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
