'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import Activity from './activity';
import Manage from './manage';
import Profile from './profile';
import Business from './business';
import DashboardShell from './dashboard-shell';
import GlassNav from './glass-nav';

const components = { activity: Activity, posts: Manage, profile: Profile, business: Business };

export default function DashboardEntry({ section }) {
  const [token, setToken] = useState(null);

  useEffect(() => {
    const sync = () => setToken(localStorage.getItem('ks-token') || '');
    sync();
    window.addEventListener('ks-session', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('ks-session', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const Component = components[section];

  if (token === null) {
    return (
      <div className="app-page-shell">
        <div className="page-loading">Loading…</div>
        <GlassNav active={section} />
      </div>
    );
  }

  if (!token) {
    return (
      <DashboardShell
        section={section}
        title="Sign in required"
        description="Log in on the marketplace to access your personal pages."
      >
        <div className="empty">
          <strong>You are not signed in</strong>
          <span>Go to Explore and log in or create an account to view this page.</span>
          <Link href="/" className="button dark small">
            Go to Explore
          </Link>
        </div>
      </DashboardShell>
    );
  }

  return <Component token={token} />;
}
