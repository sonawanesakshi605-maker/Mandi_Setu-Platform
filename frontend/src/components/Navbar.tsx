import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Sprout,
  Menu,
  X,
  Globe,
  LogOut,
  User as UserIcon,
  Radio
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useRealtime } from '../context/RealtimeContext';
import { LangCode } from '../i18n/translations';

export function Navbar() {
  const { user, logout } = useAuth();
  const { lang, setLang, t } = useLanguage();
  const { connected } = useRealtime();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = React.useState(false);

  const navItems = [
    { to: '/', label: t('navHome') },
    { to: '/markets', label: t('navMarkets') },
    { to: '/compare', label: t('navCompare') },
    { to: '/ai-assistant', label: t('navAi') },
    { to: '/fpo', label: t('navFpo') },
    { to: '/buyers', label: t('navBuyers') },
    ...(user ? [{ to: '/dashboard', label: t('navDashboard') }, { to: '/orders', label: t('navOrders') }] : []),
    ...(user?.role === 'admin' ? [{ to: '/admin', label: t('navAdmin') }] : [])
  ];

  const handleLogout = () => {
    logout();
    navigate('/');
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#E3E9DC] bg-white/95 backdrop-blur">
      <a href="#main-content" className="skip-link">
        {t('skipToContent')}
      </a>
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5 text-[#123D2B] focus-visible:rounded-lg">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#123D2B] text-[#F4B942]">
            <Sprout className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <span className="font-heading block text-lg font-bold leading-none tracking-tight">
              MANDISETU
            </span>
            <span className="hidden text-[11px] font-medium text-[#657367] sm:block">
              {t('tagline')}
            </span>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav aria-label="Main navigation" className="hidden items-center gap-1 lg:flex">
          {navItems.map((item) => {
            const active = location.pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-[#123D2B] text-white'
                    : 'text-[#18251C] hover:bg-[#F5F7F1] hover:text-[#123D2B]'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-2">
          <div
            className="hidden items-center gap-1.5 rounded-full border border-[#E3E9DC] bg-[#F5F7F1] px-2.5 py-1 text-xs font-medium text-[#18251C] sm:flex"
            title={connected ? 'Real-time updates connected' : 'Real-time channel offline'}
          >
            <Radio
              className={`h-3.5 w-3.5 ${connected ? 'text-[#218653]' : 'text-[#657367]'}`}
              aria-hidden="true"
            />
            <span>{connected ? 'WS Connected' : 'WS Offline'}</span>
          </div>

          <label className="sr-only" htmlFor="lang-select">
            {t('languageLabel')}
          </label>
          <div className="relative flex items-center">
            <Globe className="pointer-events-none absolute left-2.5 h-4 w-4 text-[#123D2B]" aria-hidden="true" />
            <select
              id="lang-select"
              aria-label={t('languageLabel')}
              value={lang}
              onChange={(e) => setLang(e.target.value as LangCode)}
              className="min-h-[40px] rounded-lg border border-[#CED8C5] bg-white pl-8 pr-2.5 text-sm font-medium text-[#18251C]"
            >
              <option value="en">EN</option>
              <option value="hi">हिन्दी</option>
              <option value="mr">मराठी</option>
            </select>
          </div>

          {user ? (
            <div className="hidden items-center gap-2 sm:flex">
              <Link
                to="/profile"
                className="flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#CED8C5] px-3 py-1.5 text-sm font-medium text-[#123D2B] hover:bg-[#F5F7F1]"
              >
                <UserIcon className="h-4 w-4" aria-hidden="true" />
                <span>{user.name.split(' ')[0]}</span>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="flex min-h-[40px] items-center gap-1 rounded-lg bg-[#F5F7F1] px-3 py-1.5 text-sm font-medium text-[#D64545] hover:bg-[#FDECEC]"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>{t('navLogout')}</span>
              </button>
            </div>
          ) : (
            <Link to="/auth" className="ms-btn-primary hidden text-sm sm:inline-flex sm:items-center">
              {t('navLogin')}
            </Link>
          )}

          <button
            type="button"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen(!mobileOpen)}
            className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#CED8C5] text-[#123D2B] lg:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Nav */}
      {mobileOpen && (
        <nav aria-label="Mobile navigation" className="border-t border-[#E3E9DC] bg-white px-4 py-3 lg:hidden">
          <div className="flex flex-col gap-1.5">
            {navItems.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={`rounded-lg px-3 py-2.5 text-base font-medium ${
                  location.pathname === item.to ? 'bg-[#123D2B] text-white' : 'text-[#18251C] hover:bg-[#F5F7F1]'
                }`}
              >
                {item.label}
              </Link>
            ))}
            {user ? (
              <>
                <Link
                  to="/profile"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg px-3 py-2.5 text-base font-medium text-[#123D2B] hover:bg-[#F5F7F1]"
                >
                  {t('navProfile')} ({user.role.toUpperCase()})
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="rounded-lg px-3 py-2.5 text-left text-base font-medium text-[#D64545] hover:bg-[#FDECEC]"
                >
                  {t('navLogout')}
                </button>
              </>
            ) : (
              <Link
                to="/auth"
                onClick={() => setMobileOpen(false)}
                className="ms-btn-primary mt-2 text-center"
              >
                {t('navLogin')}
              </Link>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}
