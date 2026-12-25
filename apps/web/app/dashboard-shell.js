'use client';
import { useLanguage } from './language';

import { Activity, ArrowUpRight, BriefcaseBusiness, Layers, Sparkles } from 'lucide-react';
import AppShell from './app-shell';

const STAT_ICONS = [Activity, BriefcaseBusiness, Sparkles, Layers];

export default function DashboardShell({
  section,
  title,
  description,
  stats,
  unreadCount = 0,
  headerAction = null,
  children,
}) {
  const { tr } = useLanguage();
  return (
    <AppShell activeNav={section} title={title} unreadCount={unreadCount}>
      <div className="ks-pulse-page">
        <div className="ks-pulse-heading">
          <div>
            <span className="ks-pulse-eyebrow">
              <Activity size={13} aria-hidden="true" />
              {tr("KAAM BHI, KAAMGAR BHI")}
            </span>
            <h1>{title}</h1>
            <p>{description}</p>
          </div>
          {headerAction && <div className="ks-pulse-heading-action">{headerAction}</div>}
        </div>

        {stats && stats.length > 0 && (
          <div className="ks-pulse-stats" aria-label="Workspace summary">
            {stats.map((item, idx) => {
              const Icon = STAT_ICONS[idx % STAT_ICONS.length];
              return (
                <section key={item.label} className="ks-pulse-stat" data-tone={idx % 2}>
                  <div className="ks-pulse-stat-top">
                    <span className="ks-pulse-icon-wrap" aria-hidden="true">
                      <Icon size={19} />
                    </span>
                    <span>{item.label}</span>
                    <ArrowUpRight size={15} className="ks-pulse-stat-arrow" aria-hidden="true" />
                  </div>
                  <strong>{item.value}</strong>
                  <p>{item.note || 'Live workspace metric'}</p>
                  <span className="ks-stat-corner" aria-hidden="true" />
                </section>
              );
            })}
          </div>
        )}

        {section === 'profile' ? (
          <section className="page-body-stack">{children}</section>
        ) : (
          <section className="page-card-body">{children}</section>
        )}
      </div>
    </AppShell>
  );
}
