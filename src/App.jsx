// DividePass v2026.08.25 - build fix for TDZ and vercel.json routing
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthProvider';
import { AppDataProvider } from './contexts/AppDataContext';
import { ProtectedRoute, PublicRoute } from './components/ProtectedRoute';
import AvatarGate from './components/AvatarGate';
import ImpersonationExitButton from './components/ImpersonationExitButton';
import ErrorBoundary from './components/ErrorBoundary';
import { TooltipProvider } from './components/ui/tooltip';
import { Toaster } from './components/ui/sonner';
import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import PaymentReturn from './pages/PaymentReturn';
import NotFound from './pages/NotFound';
import Sobre from './pages/Sobre';
import Faq from './pages/Faq';
import PlatformPage from './pages/PlatformPage';

// User Imports
import UserLayout from './pages/user/UserLayout';
import UserDashboard from './pages/user/UserDashboard';
import OnboardingPage from './pages/user/OnboardingPage';
import Catalog from './pages/user/Catalog';
import MyCredentials from './pages/user/MyCredentials';
// Entregas da revenda (Pulse Coding): a conta que o cliente comprou.
import MyDeliveries from './pages/user/MyDeliveries';
import Billing from './pages/user/Billing';
import Checkout from './pages/user/Checkout';
import CheckoutLink from './pages/public/CheckoutLink';
import ServiceCredentials from './pages/user/ServiceCredentials';
import UserSupport from './pages/user/Support';
import CreateTicket from './pages/user/CreateTicket';
import TicketDetail from './pages/user/TicketDetail';
import Share from './pages/user/Share';
import UserProfile from './pages/user/UserProfile';
import GroupDetail from './pages/user/GroupDetail';
import UserPublicProfile from './pages/user/UserPublicProfile';
import SubscriptionManage from './pages/user/SubscriptionManage';
import SubscriptionHistory from './pages/user/SubscriptionHistory';
import TestimonialForm from './pages/user/TestimonialForm';
import CreateGroup from './pages/user/CreateGroup';
import ManageGroup from './pages/user/ManageGroup';
import Wallet from './pages/user/Wallet';
import MyGroups from './pages/user/MyGroups';
import MyCards from './pages/user/MyCards';
import MyCupons from './pages/user/MyCupons';

// Admin Imports
import AdminLayout from './pages/admin/AdminLayout';
import AdminDashboard from './pages/admin/AdminDashboard';
import Users from './pages/admin/Users';
import UserDetail from './pages/admin/UserDetail';
import Platforms from './pages/admin/Platforms';
import PlatformForm from './pages/admin/PlatformForm';
import Subscriptions from './pages/admin/Subscriptions';
import SubscriptionEdit from './pages/admin/SubscriptionEdit/SubscriptionEdit';
import Groups from './pages/admin/Groups';
import GroupForm from './pages/admin/GroupForm';
import Support from './pages/admin/Support';
import AdminTicketDetail from './pages/admin/AdminTicketDetail';
import Announcements from './pages/admin/Announcements';
import SponsoredOffers from './pages/admin/SponsoredOffers';
import InterestList from './pages/admin/InterestList';
import Settings from './pages/admin/Settings';
import AdminWallets from './pages/admin/Wallets';
import BillingDashboard from './pages/admin/billing/BillingDashboard';
import BillingCalendar from './pages/admin/billing/BillingCalendar';
import BillingFailures from './pages/admin/billing/BillingFailures';
import CronManagement from './pages/admin/billing/CronManagement';
import Coupons from './pages/admin/Coupons';
import PlatformEvents from './pages/admin/PlatformEvents';
import Surveys from './pages/admin/Surveys';
import SurveyResults from './pages/admin/SurveyResults';
import OnboardingReport from './pages/admin/OnboardingReport';
import TestimonialsAdmin from './pages/admin/TestimonialsAdmin';
import FeedbackAdmin from './pages/admin/FeedbackAdmin';
import SavingsStats from './pages/admin/SavingsStats';
import ServicePlans from './pages/admin/ServicePlans';
import Expenses from './pages/admin/Expenses';
import EmailManagement from './pages/admin/EmailManagement';
// Pulse Coding (revenda): catálogo importado + pedidos
import PulseCatalog from './pages/admin/PulseCatalog';
import PulseOrderDetail from './pages/admin/PulseOrderDetail';

// Pesquisa (public)
import Pesquisa from './pages/user/Pesquisa';
import ScrollToTop from './components/ScrollToTop';

import './App.css';

// Build marker: confirms new code is running
if (typeof window !== 'undefined') {
  window.__BUILD_MARKER__ = 'DIVIDEPASS_v20260825_FIXED';
}

function App() {
  return (
    <AuthProvider>
      <AppDataProvider>
        <Router>
          {/* Toda troca de rota começa no topo da página. */}
          <ScrollToTop />
          {/* TooltipProvider: exigido pelo Radix Tooltip (delay 0 para
              resposta imediata). */}
          <TooltipProvider>
          <ErrorBoundary>
          {/* Avatar obrigatório: entra antes das rotas para cobrir QUALQUER
              página logo após o login (inclusive a home e o onboarding).
              O gate em si só aparece para quem ainda não tem avatar. */}
          <AvatarGate />
          {/* Saída da impersonação fora do painel do cliente (onboarding,
              gate de avatar, login): dentro de /dashboard quem impersona
              usa o ícone amarelo do menu lateral. */}
          <ImpersonationExitButton />
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/login" element={<PublicRoute><Login /></PublicRoute>} />
            <Route path="/register" element={<PublicRoute><Register /></PublicRoute>} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/payment/return" element={<PaymentReturn />} />
            <Route path="/checkout/:groupSlug" element={<Checkout />} />
            {/* Checkout V2 — o de TESTE da integração Woovi. O /checkout acima
                continua exatamente como está (é o que está em produção). */}
            <Route path="/v2/checkout/:groupSlug" element={<Checkout variante="v2" />} />
            <Route path="/checkout-link/:referenceCode" element={<CheckoutLink />} />
            <Route path="/pesquisa/:slug" element={<Pesquisa />} />

            {/* Onboarding: fora do bloco /dashboard de propósito, para não
                ter cabeçalho nem menu. O UserLayout redireciona pra cá
                enquanto onboarding_completed_at estiver nulo. */}
            <Route path="/onboarding" element={<ProtectedRoute><OnboardingPage /></ProtectedRoute>} />

            {/* SEO Public Pages */}
            <Route path="/sobre" element={<Sobre />} />
            <Route path="/faq" element={<Faq />} />

            {/* User Routes */}
            <Route path="/dashboard" element={<ProtectedRoute><UserLayout /></ProtectedRoute>}>
              <Route index element={<UserDashboard />} />
              <Route path="catalog" element={<Catalog />} />
              <Route path="catalog/:serviceId" element={<Catalog />} />
              <Route path="checkout/:groupSlug" element={<Checkout />} />
              {/* Checkout V2 (teste) — mesma tela, mas com a divisão de
                  gateway por método. */}
              <Route path="v2/checkout/:groupSlug" element={<Checkout variante="v2" />} />
              <Route path="credentials" element={<MyCredentials />} />
              <Route path="credentials/:serviceId" element={<ServiceCredentials />} />
              <Route path="entregas" element={<MyDeliveries />} />
              <Route path="billing" element={<Billing />} />
              <Route path="wallet" element={<Wallet />} />
              <Route path="my-cards" element={<MyCards />} />
              <Route path="my-cupons" element={<MyCupons />} />
              <Route path="my-groups" element={<MyGroups />} />
              <Route path="my-groups/create" element={<CreateGroup />} />
              <Route path="my-groups/:groupId/manage" element={<ManageGroup />} />
              <Route path="support" element={<UserSupport />} />
              <Route path="support/new" element={<CreateTicket />} />
              <Route path="support/:ticketId" element={<TicketDetail />} />
              <Route path="share" element={<Share />} />
              <Route path="profile" element={<UserProfile />} />
              <Route path="groups/:groupSlug" element={<GroupDetail />} />
              <Route path="user/:userId" element={<UserPublicProfile />} />
              <Route path="subscription/:subscriptionId" element={<SubscriptionManage />} />
              <Route path="subscription-history" element={<SubscriptionHistory />} />
              <Route path="testimonial" element={<TestimonialForm />} />
            </Route>

            {/* Admin Routes */}
            <Route path="/admin" element={<ProtectedRoute requireAdmin><AdminLayout /></ProtectedRoute>}>
            <Route index element={<AdminDashboard />} />
            <Route path="users" element={<Users />} />
            <Route path="users/:userId" element={<UserDetail />} />
            <Route path="platforms" element={<Platforms />} />
            <Route path="platforms/new" element={<PlatformForm />} />
            {/* A plataforma é identificada pelo SLUG na URL (netflix, spotify);
                o id uuid continua valendo para links antigos. */}
            <Route path="platforms/:platformKey/new" element={<PlatformForm />} />
            <Route path="platforms/:platformKey/edit" element={<PlatformForm />} />
            <Route path="subscriptions" element={<Subscriptions />} />
            <Route path="subscriptions/:id/edit" element={<SubscriptionEdit />} />
            <Route path="groups" element={<Navigate to="/admin/platforms" replace />} />
            <Route path="groups/new" element={<GroupForm />} />
            <Route path="groups/:groupId/edit" element={<GroupForm />} />
            {/* O admin abre o MESMO "Gerenciar Grupo" do usuário, mas vendo o
                grupo de qualquer dono (a tela ajusta o que é do dono). */}
            <Route path="groups/:groupId/manage" element={<ManageGroup />} />
            <Route path="support" element={<Support />} />
            <Route path="support/:ticketId" element={<AdminTicketDetail />} />
            <Route path="announcements" element={<Announcements />} />
            <Route path="sponsored-offers" element={<SponsoredOffers />} />
            <Route path="interest" element={<InterestList />} />
            <Route path="wallets" element={<AdminWallets />} />
            <Route path="settings" element={<Settings />} />
            <Route path="billing" element={<BillingDashboard />} />
            <Route path="billing/calendar" element={<BillingCalendar />} />
            <Route path="billing/failures" element={<BillingFailures />} />
            <Route path="billing/crons" element={<CronManagement />} />
            <Route path="coupons" element={<Coupons />} />
            <Route path="events" element={<PlatformEvents />} />
            <Route path="surveys" element={<Surveys />} />
            <Route path="onboarding" element={<OnboardingReport />} />
            <Route path="surveys/:id/edit" element={<Surveys />} />
            <Route path="surveys/:id/results" element={<SurveyResults />} />
            <Route path="testimonials" element={<TestimonialsAdmin />} />
            <Route path="feedback" element={<FeedbackAdmin />} />
            <Route path="savings" element={<SavingsStats />} />
            <Route path="service-plans" element={<ServicePlans />} />
            <Route path="expenses" element={<Expenses />} />
            {/* Evolução virou SEÇÃO do Painel (/admin): a rota antiga
                redireciona para não quebrar favoritos e links salvos. */}
            <Route path="evolution" element={<Navigate to="/admin" replace />} />
            <Route path="emails" element={<EmailManagement />} />
            {/* Pulse Coding: o detalhe do pedido é PÁGINA com id na URL
                (nunca drawer), para o operador saber onde está. */}
            <Route path="pulse" element={<PulseCatalog />} />
            <Route path="pulse/pedidos/:id" element={<PulseOrderDetail />} />
            </Route>

            {/* Platform SEO pages - any single-segment path matches here */}
            <Route path="/:slug" element={<PlatformPage />} />

            <Route path="*" element={<NotFound />} />
          </Routes>
          </ErrorBoundary>
          {/* Toasts: fica fora do ErrorBoundary para que uma falha em uma
              tela nao derrube as notificacoes. O tema segue o atributo
              `data-theme` do app (ver `useAppTheme`). */}
          <Toaster position="top-right" richColors closeButton />
          </TooltipProvider>
        </Router>
      </AppDataProvider>
    </AuthProvider>
  );
}

export default App;
