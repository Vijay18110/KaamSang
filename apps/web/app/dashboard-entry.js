'use client';

import { useEffect, useState } from 'react';
import Activity from './activity';
import Manage from './manage';
import Profile from './profile';
import Business from './business';
import DashboardShell from './dashboard-shell';
import AuthShowcase from './auth-showcase';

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
      <DashboardShell section={section} title="Loading workspace" description="Fetching your latest kaam & profile updates.">
        <div className="page-loading">Loading…</div>
      </DashboardShell>
    );
  }

  if (!token) {
    return (
      <DashboardShell
        section={section}
        title="Sign in to continue"
        description="Unlock your bookings, kaam posts, weekly slots & team workspace."
      >
        <AuthShowcase
          initialMode="login"
          onSuccess={(data) => {
            if (data?.accessToken) setToken(data.accessToken);
          }}
        />
      </DashboardShell>
    );
  }

  return <Component token={token} />;
}
