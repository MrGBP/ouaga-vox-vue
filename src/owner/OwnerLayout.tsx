import { rememberReturnTab } from '@/lib/returnTo';
import { useEffect } from 'react';
import { Routes, Route, NavLink, Navigate, useNavigate, Link } from 'react-router-dom';
import { Loader2, LayoutDashboard, Home, Calendar, MessageSquare, ArrowLeft, LogOut, BarChart3, CalendarDays, ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import NotificationBell from '@/components/NotificationBell';

import { useOwnerNotifications } from './lib/useOwnerNotifications';
import OwnerDashboard from './pages/OwnerDashboard';
import OwnerProperties from './pages/OwnerProperties';
import OwnerReservations from './pages/OwnerReservations';
import OwnerMessages from './pages/OwnerMessages';
import OwnerAnalytics from './pages/OwnerAnalytics';
import OwnerCalendar from './pages/OwnerCalendar';
import StaffValidation from './pages/StaffValidation';


export default function OwnerLayout() {
  const { t } = useTranslation();
  const { user, isOwner, isAgent, loading, signOut } = useAuth();
  // A collaborator without an owner account only publishes and validates listings.
  const agentOnly = isAgent && !isOwner;
  const navigate = useNavigate();
  const notif = useOwnerNotifications(user?.id);

  const FULL_NAV = [
    { to: '/proprietaire', label: t('owner.nav.vue'), icon: LayoutDashboard, end: true, badgeKey: null as null | 'total' },
    { to: '/proprietaire/biens', label: t('owner.nav.biens'), icon: Home, badgeKey: null },
    { to: '/proprietaire/reservations', label: t('owner.nav.reservations'), icon: Calendar, badgeKey: 'pendingReservations' as const },
    { to: '/proprietaire/calendrier', label: 'Calendrier', icon: CalendarDays, badgeKey: null },
    { to: '/proprietaire/messages', label: t('owner.nav.messages'), icon: MessageSquare, badgeKey: 'unreadMessages' as const },
    { to: '/proprietaire/analyses', label: t('owner.nav.analytics'), icon: BarChart3, badgeKey: null },
  ];
  const VALIDATION = { to: '/proprietaire/validation', label: 'Validation', icon: ShieldCheck, end: false, badgeKey: null as null | 'total' };
  const NAV = agentOnly
    ? [{ ...FULL_NAV[1], end: false }, VALIDATION]
    : isAgent ? [...FULL_NAV, VALIDATION] : FULL_NAV;

  useEffect(() => {
    if (!loading && !user) navigate('/auth?redirect=/proprietaire');
  }, [user, loading, navigate]);

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>;
  }
  if (!user) return null;
  if (!isOwner && !isAgent) return <Navigate to="/mon-compte" replace />;

  return (
    <div className="min-h-screen bg-muted/30 flex flex-col">
      {/* Topbar */}
      <header className="bg-card border-b sticky top-0 z-30">
        <div className="container mx-auto px-4 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button type="button" aria-label="Retour" onClick={() => { rememberReturnTab('profile'); navigate('/'); }} className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground">
              <ArrowLeft className="h-4 w-4" /> {t('owner.site')}
            </button>
            <span className="h-5 w-px bg-border" />
            <h1 className="text-sm font-bold text-foreground truncate">{agentOnly ? 'Espace publication' : t('owner.espace')}</h1>
            {notif.total > 0 && (
              <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-secondary text-secondary-foreground text-[10px] font-bold">
                {notif.total}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <NotificationBell />
            <Button variant="ghost" size="sm" onClick={signOut} className="gap-1.5">
              <LogOut className="h-4 w-4" /><span className="hidden sm:inline">{t('owner.deconnexion')}</span>
            </Button>
          </div>
        </div>
        {/* Tabs */}
        <nav className="container mx-auto px-2 sm:px-4 flex gap-1 overflow-x-auto scrollbar-none">
          {NAV.map(({ to, label, icon: Icon, end, badgeKey }) => {
            const count = badgeKey ? (notif as any)[badgeKey] as number : 0;
            return (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `flex items-center gap-1.5 px-3 py-2.5 text-xs font-medium border-b-2 whitespace-nowrap transition ${
                    isActive
                      ? 'border-primary text-primary'
                      : 'border-transparent text-muted-foreground hover:text-foreground'
                  }`
                }
              >
                <Icon className="h-3.5 w-3.5" /> {label}
                {count > 0 && (
                  <span className="ml-1 inline-flex items-center justify-center min-w-[16px] h-4 px-1 rounded-full bg-secondary text-secondary-foreground text-[9px] font-bold">
                    {count}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>
      </header>

      <main className="flex-1 container mx-auto px-4 py-5 max-w-6xl w-full">
        <Routes>
          {isAgent && <Route path="validation" element={<StaffValidation />} />}
          <Route path="biens" element={<OwnerProperties />} />
          {!agentOnly && <>
            <Route index element={<OwnerDashboard />} />
            <Route path="reservations" element={<OwnerReservations />} />
            <Route path="calendrier" element={<OwnerCalendar />} />
            <Route path="messages" element={<OwnerMessages />} />
            <Route path="analyses" element={<OwnerAnalytics />} />
          </>}
          <Route path="*" element={<Navigate to={agentOnly ? '/proprietaire/biens' : '/proprietaire'} replace />} />
        </Routes>
      </main>
    </div>
  );
}
