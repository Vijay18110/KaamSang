'use client';
import { LanguageSwitch, useLanguage } from './language';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  Bell,
  ChevronDown,
  LogIn,
  LogOut,
  Moon,
  Palette,
  Search,
  Sun,
} from 'lucide-react';
import { apiFetch, clearSession } from './auth-client';
import {
  THEME_CHANGE_EVENT,
  loadSavedTheme,
  switchLightDarkMode,
} from './theme-config';
import GlassNav from './glass-nav';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

export default function AppShell({
  activeNav = '',
  title = 'KaamSang',
  unreadCount: unreadProp,
  headerSearch = null,
  headerExtra = null,
  onRequestAuth = null,
  onSignOut = null,
  user: userProp = undefined,
  children,
}) {
  const { tr } = useLanguage();
  const router = useRouter();
  const [quickQuery, setQuickQuery] = useState('');
  const [token, setToken] = useState('');
  const [me, setMe] = useState(null);
  const [unreadLocal, setUnreadLocal] = useState(0);
  const [appearanceMode, setAppearanceMode] = useState('light');

  useEffect(() => {
    const syncSession = () => setToken(localStorage.getItem('ks-token') || '');
    syncSession();
    window.addEventListener('ks-session', syncSession);

    const syncTheme = () => {
      const saved = loadSavedTheme();
      setAppearanceMode(saved.colorScheme === 'dark' ? 'dark' : 'light');
    };
    syncTheme();
    window.addEventListener(THEME_CHANGE_EVENT, syncTheme);

    return () => {
      window.removeEventListener('ks-session', syncSession);
      window.removeEventListener(THEME_CHANGE_EVENT, syncTheme);
    };
  }, []);

  useEffect(() => {
    if (userProp !== undefined) {
      setMe(userProp);
      return;
    }
    if (!token) {
      setMe(null);
      setUnreadLocal(0);
      return;
    }
    let alive = true;
    apiFetch(`${API_BASE}/me`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (alive && d) setMe(d);
      })
      .catch(() => {});

    if (unreadProp === undefined) {
      apiFetch(`${API_BASE}/notifications`, { headers: { Authorization: `Bearer ${token}` } })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (alive && Array.isArray(d?.data)) {
            setUnreadLocal(d.data.filter((n) => !n.read).length);
          }
        })
        .catch(() => {});
    }
    return () => {
      alive = false;
    };
  }, [token, userProp, unreadProp]);

  const effectiveUnread = typeof unreadProp === 'number' ? unreadProp : unreadLocal;
  const activeUser = userProp !== undefined ? userProp : me;
  const shortName =
    (activeUser?.name || '').trim().split(/\s+/)[0] ||
    activeUser?.user_code ||
    tr("Profile");
  const initial = (activeUser?.name || activeUser?.email || 'K').trim().charAt(0).toUpperCase();

  async function handleSignOut() {
    if (onSignOut) {
      await onSignOut();
      return;
    }
    try {
      const t = localStorage.getItem('ks-token');
      if (t) {
        await apiFetch(`${API_BASE}/auth/logout`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${t}` },
        }).catch(() => {});
      }
    } finally {
      clearSession();
      setToken('');
      setMe(null);
      router.push('/');
    }
  }

  function handleDefaultSearch(event) {
    event.preventDefault();
    const cleaned = quickQuery.trim();
    router.push(cleaned ? `/?q=${encodeURIComponent(cleaned)}` : '/');
  }

  function handleAppearanceSelect(nextMode) {
    switchLightDarkMode(nextMode);
    setAppearanceMode(nextMode);
  }

  function triggerAuth(kind) {
    if (onRequestAuth) {
      onRequestAuth(kind);
    } else {
      router.push(kind === 'auth/register' ? '/auth?mode=register' : '/auth');
    }
  }

  return (
    <div className="ks-market-shell">
      <a href="#ks-page-content" className="ks-pulse-skip">
        {tr("Skip to content")}
      </a>

      <header className="ks-pulse-header">
        <div className="ks-pulse-header-inner">
          <div className="ks-pulse-header-left">
            <Link href="/" className="ks-pulse-brand" aria-label={tr("KaamSang Home")}>
              <span className="ks-pulse-brand-icon" aria-hidden="true">
                <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
                </svg>
              </span>
              <span className="ks-pulse-brand-text">
                <strong>
                  kaam<span>sang</span>
                </strong>
                <small>{tr("WORK & TALENT")}</small>
              </span>
            </Link>

            {title && title !== tr('Explore Kaam') && (
              <span className="ks-header-crumb" aria-hidden="true">
                <span>/</span>
                <strong>{title}</strong>
              </span>
            )}
          </div>

          <div className="ks-pulse-header-right">
            {headerSearch ? (
              <form className="ks-pulse-search" onSubmit={headerSearch.onSubmit}>
                <Search size={15} className="ks-pulse-search-icon" aria-hidden="true" />
                <input
                  type="search"
                  aria-label={headerSearch.ariaLabel || tr("Search kaam or workers")}
                  placeholder={headerSearch.placeholder || 'Search kaam, KS code…'}
                  value={headerSearch.value}
                  onChange={(e) => headerSearch.onChange(e.target.value)}
                />
              </form>
            ) : (
              <form className="ks-pulse-search" onSubmit={handleDefaultSearch}>
                <Search size={15} className="ks-pulse-search-icon" aria-hidden="true" />
                <input
                  type="search"
                  aria-label="Search workspace"
                  placeholder="Search kaam, KS code…"
                  value={quickQuery}
                  onChange={(e) => setQuickQuery(e.target.value)}
                />
              </form>
            )}

            {headerExtra}

            <div className="ks-pulse-actions">
              <LanguageSwitch />
              <div className="ks-appearance-switch" role="radiogroup" aria-label={tr("Workspace appearance")}>
                <button
                  type="button"
                  role="radio"
                  aria-checked={appearanceMode === 'light'}
                  aria-label={tr("Light mode")}
                  title={tr("Light mode")}
                  onClick={() => handleAppearanceSelect('light')}
                >
                  <Sun size={15} aria-hidden="true" />
                  <span>{tr("Light")}</span>
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={appearanceMode === 'dark'}
                  aria-label={tr("Dark mode")}
                  title={tr("Dark mode")}
                  onClick={() => handleAppearanceSelect('dark')}
                >
                  <Moon size={15} aria-hidden="true" />
                  <span>{tr("Dark")}</span>
                </button>
              </div>

              <Link
                href="/theme-builder"
                className={`ks-pulse-icon-btn ${activeNav === 'theme' ? 'is-active' : ''}`}
                aria-label={tr("Theme Studio")}
                data-tip={tr("Theme Studio")}
                data-tip-pos="bottom"
              >
                <Palette size={16} aria-hidden="true" />
              </Link>

              {activeUser && (
                <Link
                  href="/dashboard/activity"
                  className="ks-pulse-icon-btn"
                  aria-label={effectiveUnread > 0 ? `${effectiveUnread} unread notifications` : tr("Notifications & activity")}
                  data-tip={tr("Notifications & activity")}
                  data-tip-pos="bottom"
                >
                  <Bell size={16} aria-hidden="true" />
                  {effectiveUnread > 0 && (
                    <span className="ks-pulse-bell-badge">{effectiveUnread > 99 ? '99+' : effectiveUnread}</span>
                  )}
                </Link>
              )}

              <span className="ks-pulse-divider" aria-hidden="true" />

              {activeUser ? (
                <>
                  <Link href="/dashboard/profile" className="ks-pulse-profile-btn" title={tr("Open profile & slots")}>
                    <span className="ks-pulse-avatar sm" aria-hidden="true">
                      {activeUser.avatar_url ? <img src={activeUser.avatar_url} alt="" /> : initial}
                    </span>
                    <span className="ks-pulse-profile-name">{shortName}</span>
                    <ChevronDown size={13} className="ks-pulse-chevron" aria-hidden="true" />
                  </Link>
                  <button
                    type="button"
                    className="ks-pulse-icon-btn hide-xs"
                    aria-label={tr("Sign out")}
                    title={tr("Sign out")}
                    onClick={handleSignOut}
                  >
                    <LogOut size={15} aria-hidden="true" />
                  </button>
                </>
              ) : (
                <div className="ks-auth-header-btns">
                  <button
                    type="button"
                    className="button outline small"
                    onClick={() => triggerAuth('auth/login')}
                  >
                    <LogIn size={14} aria-hidden="true" />
                    <span>{tr("Log in")}</span>
                  </button>
                  <button
                    type="button"
                    className="button dark small hide-sm"
                    onClick={() => triggerAuth('auth/register')}
                  >
                    <span>{tr("Join Free")}</span>
                    <ArrowUpRight size={14} aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      <main id="ks-page-content" tabIndex={-1} className="ks-pulse-content">
        {children}
        <footer className="ks-pulse-footer">
          <p>{tr("kaamsang · Work & Talent Marketplace")}</p>
          <span>{tr("Transparent local kaam, verified skills, live slots & theme customization")}</span>
        </footer>
      </main>

      <GlassNav active={activeNav} unreadCount={effectiveUnread} />
    </div>
  );
}
