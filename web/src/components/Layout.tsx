import { NavLink, Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../auth/AuthContext';
import { IconBag, IconReceipt, IconSearch, IconScan, IconShield, IconUser } from './Icons';
import { CategoryIcon } from './CategoryIcon';
import { Footer } from './Footer';
import type { ReactNode } from 'react';
import { DemoPasswordBanner } from '../pages/Account';

export function Logo() {
  const { t } = useTranslation();
  return (
    <Link to="/" className="flex items-center gap-2" aria-label={t('app.name')}>
      <img src="/icon.svg" alt="" className="h-10 w-10" />
      <span className="flex flex-col leading-none" dir="ltr">
        <span className="font-['Nunito'] text-[22px] font-black tracking-tight text-brand-700">goodie</span>
        <span className="font-sans text-[13px] font-bold text-accent-500" lang="ar">قوتي</span>
      </span>
    </Link>
  );
}

export function LangToggle() {
  const { i18n, t } = useTranslation();
  const { changeLanguage } = useAuth();
  return (
    <button type="button" onClick={() => changeLanguage(i18n.language === 'ar' ? 'en' : 'ar')} data-testid="lang-toggle"
      className="min-h-[40px] rounded-full border-2 border-cream-200 bg-white px-3 text-sm font-semibold text-brand-800 hover:border-brand-200"
      lang={i18n.language === 'ar' ? 'en' : 'ar'}>
      {t('app.language')}
    </button>
  );
}

function Tab({ to, icon, label, end, badge }: { to: string; icon: ReactNode; label: string; end?: boolean; badge?: number }) {
  return (
    <NavLink to={to} end={end}
      className={({ isActive }) => `relative flex min-h-[56px] flex-1 flex-col items-center justify-center gap-0.5 text-xs font-semibold ${isActive ? 'text-brand-700' : 'text-ink-soft'}`}>
      <span className="relative">{icon}
        {badge ? <span className="absolute -top-1.5 start-4 min-w-[20px] rounded-full bg-accent-500 px-1 text-center text-[11px] leading-5 text-white" data-testid="nav-badge">{badge > 99 ? '99+' : badge}</span> : null}
      </span>
      <span>{label}</span>
    </NavLink>
  );
}

/** Pending applications, refreshed when the admin moves between pages. */
function usePendingCount(enabled: boolean) {
  const loc = useLocation();
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    api<{ counts: Record<string, number> }>('/admin/vendors/counts').then((r) => setN(r.counts.PENDING ?? 0)).catch(() => {});
  }, [enabled, loc.pathname, loc.search]);
  return enabled ? n : 0;
}

export function Layout() {
  const { t } = useTranslation();
  const { user, vendor, logout } = useAuth();
  const nav = useNavigate();
  const pending = usePendingCount(user?.role === 'ADMIN');
  const tabs: { to: string; icon: ReactNode; label: string; end?: boolean; badge?: number }[] =
    user?.role === 'VENDOR' ? [
      { to: '/vendor', icon: <IconBag />, label: t('nav.bags'), end: true },
      { to: '/vendor/pickups', icon: <IconScan />, label: t('nav.pickups') },
      { to: '/vendor/profile', icon: <CategoryIcon category={vendor?.category ?? 'BAKERY'} size={22} />, label: t('nav.shop') },
    ] : user?.role === 'ADMIN' ? [
      { to: '/admin', icon: <IconShield />, label: t('nav.admin'), badge: pending },
      { to: '/explore', icon: <IconSearch />, label: t('nav.browse'), end: true },
    ] : [
      { to: '/explore', icon: <IconSearch />, label: t('nav.browse'), end: true },
      { to: '/orders', icon: <IconReceipt />, label: t('nav.orders') },
    ];

  return (
    <div className="flex min-h-[100dvh] flex-col">
      <header className="sticky top-0 z-[600] border-b border-cream-200 bg-cream/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between gap-2 px-4">
          <Logo />
          <div className="flex items-center gap-2">
            <LangToggle />
            {user ? (<>
              <NavLink to="/account" aria-label={t('nav.account')} title={t('nav.account')} data-testid="account"
                className={({ isActive }) => `grid h-10 w-10 place-items-center rounded-full ${isActive ? 'bg-brand-50 text-brand-700' : 'text-ink-soft hover:bg-cream-100'}`}>
                <IconUser width={20} height={20} />
              </NavLink>
              <button onClick={() => { logout(); nav('/'); }} className="min-h-[40px] rounded-full px-3 text-sm font-semibold text-ink-soft hover:bg-cream-100" data-testid="logout">
                {t('nav.logout')}
              </button>
            </>) : (
              <Link to="/login" className="flex min-h-[40px] items-center gap-1 rounded-full bg-brand-700 px-4 text-sm font-semibold text-white"><IconUser width={18} height={18} />{t('nav.login')}</Link>
            )}
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 pb-24"><DemoPasswordBanner /><Outlet /><Footer /></main>
      <nav className="fixed inset-x-0 bottom-0 z-[600] border-t border-cream-200 bg-white pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto flex max-w-3xl">{tabs.map((x) => <Tab key={x.to} {...x} />)}</div>
      </nav>
    </div>
  );
}
