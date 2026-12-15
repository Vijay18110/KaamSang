'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Bell, Compass, LogOut, MapPin } from 'lucide-react';
import { clearSession } from './auth-client';
import GlassNav from './glass-nav';

const base = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

export default function DashboardShell({ section, title, description, stats, unreadCount = 0, headerAction = null, children }) {
  const router = useRouter();
  const [area, setArea] = useState(null);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('ks-area') || 'null');
      if (saved && (saved.city || Number.isFinite(saved.lat))) {
        setArea(saved);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  async function signOut() {
    try {
      const token = localStorage.getItem('ks-token');
      if (token) {
        await fetch(`${base}/auth/logout`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        }).catch(() => {});
      }
    } finally {
      clearSession();
      router.push('/');
    }
  }

  const areaLabel = area
    ? [area.locality, area.city].filter(Boolean).join(', ') || 'Selected map pin'
    : 'Choose your area';

  return (
    <div className="app-page-shell">
      <header className="header top-bar">
        <div className="header-inner">
          <div className="header-left">
            <Link className="brand" href="/">
              <span className="brandmark" aria-hidden="true">✳</span>
              <span>
                kaam<span>sang</span>
                <small>कामसंग</small>
              </span>
            </Link>

            <Link
              href="/#discover"
              className="location-pill"
              data-tip="Change city or search radius on Explore"
              data-tip-pos="bottom"
              aria-label={`Search area: ${areaLabel}${area ? ` within ${area.radiusKm || 10} km` : ''}`}
            >
              <MapPin size={15} aria-hidden="true" />
              <span>{areaLabel}</span>
              {area && <em className="location-radius-tag">{area.radiusKm || 10} km</em>}
            </Link>
          </div>

          <div className="page-header-actions">
            <Link
              href="/"
              className="text-btn hide-sm"
              data-tip="Browse nearby kaam & skills"
              data-tip-pos="bottom"
            >
              <Compass size={15} aria-hidden="true" />
              <span>Explore</span>
            </Link>
            <Link
              href="/dashboard/activity"
              className="icon-bell-btn"
              aria-label={unreadCount > 0 ? `${unreadCount} unread notifications` : 'Activity and notifications'}
              data-tip="Notifications & activity"
              data-tip-pos="bottom"
            >
              <Bell size={16} aria-hidden="true" />
              {unreadCount > 0 && <span className="bell-badge">{unreadCount > 99 ? '99+' : unreadCount}</span>}
            </Link>
            <button
              type="button"
              className="text-btn signout-btn"
              aria-label="Sign out"
              data-tip="Sign out of your account"
              data-tip-pos="bottom-left"
              onClick={signOut}
            >
              <LogOut size={15} aria-hidden="true" />
              <span className="signout-label">Sign out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="page-container">
        <section className="page-hero-head">
          <div className="intro-copy">
            <div className="intro-kicker">
              <span className="pulse" aria-hidden="true" />
              KAAM BHI, KAAMGAR BHI
            </div>
            <h1>
              {title}
              <span>.</span>
            </h1>
            <p>{description}</p>
          </div>

          <div className="page-hero-aside">
            {headerAction}
            {stats && stats.length > 0 && (
              <div className="page-summary-pills" aria-label="Quick summary">
                {stats.map((s) => (
                  <div className="summary-pill" key={s.label}>
                    <strong>{s.value}</strong>
                    <span>{s.label}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {section === 'profile' ? (
          <section className="page-body-stack">{children}</section>
        ) : (
          <section className="page-card-body">{children}</section>
        )}
      </main>

      <footer>
        <Link className="brand" href="/">
          <span className="brandmark" aria-hidden="true">✳</span>
          <span>
            kaam<span>sang</span>
          </span>
        </Link>
        <p>Kaam Bhi, Kaamgar Bhi.</p>
        <span>Made for every skill &amp; every opportunity.</span>
      </footer>

      <GlassNav active={section} unreadCount={unreadCount} />
    </div>
  );
}
