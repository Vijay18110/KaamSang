'use client';
import { useLanguage } from '../language';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import AppShell from '../app-shell';
import AuthShowcase from '../auth-showcase';

export default function AuthPage() {
  const { tr } = useLanguage();
  const router = useRouter();
  const [initialMode, setInitialMode] = useState('login');

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('mode') === 'register') {
        setInitialMode('register');
      }
      if (localStorage.getItem('ks-token')) {
        router.replace('/dashboard/profile');
      }
    } catch {
      // ignore
    }
  }, [router]);

  return (
    <AppShell activeNav="" title={initialMode === 'register' ? tr("Create Account") : tr("Sign In")}>
      <div className="ks-auth-page-wrap">
        <AuthShowcase
          initialMode={initialMode}
          onModeChange={(next) => setInitialMode(next)}
          onSuccess={() => router.push('/dashboard/profile')}
        />
      </div>
    </AppShell>
  );
}
