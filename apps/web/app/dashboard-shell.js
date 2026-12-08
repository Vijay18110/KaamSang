'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowUpRight, Compass, LogOut } from 'lucide-react';
import { clearSession } from './auth-client';
import GlassNav from './glass-nav';

const base = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

export default function DashboardShell({ section, title, description, stats, unreadCount = 0, children }) {
  const router = useRouter();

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
            <span className="page-crumb" aria-hidden="true">
              / {title}
            </span>
          </div>

          <div className="page-header-actions">
            <Link href="/" className="text-btn" data-tip="Back to jobs & workers feed" data-tip-pos="bottom">
              <Compass size={15} aria-hidden="true" />
              Explore
            </Link>
            <button
              type="button"
              className="text-btn"
              data-tip="Sign out of your account"
              data-tip-pos="bottom-left"
              onClick={signOut}
            >
              <LogOut size={15} aria-hidden="true" />
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="page-container">
        <div className="page-hero-head">
          <div>
            <Link href="/" className="page-back-link">
              <ArrowLeft size={14} aria-hidden="true" /> Back to marketplace
            </Link>
            <h1>
              {title}
              <span>.</span>
            </h1>
            <p>{description}</p>
          </div>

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

        <section className="page-card-body">{children}</section>
      </main>

      <GlassNav active={section} unreadCount={unreadCount} />
    </div>
  );
}
