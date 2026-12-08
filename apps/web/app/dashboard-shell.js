'use client';
import Link from 'next/link';
import {
  Activity,
  ArrowLeft,
  ArrowUpRight,
  BriefcaseBusiness,
  Building2,
  ClipboardList,
  Compass,
  Sparkles,
  UserRound,
} from 'lucide-react';

const links = [
  ['activity', 'My activity', Activity],
  ['posts', 'My posts', ClipboardList],
  ['business', 'Business', Building2],
  ['profile', 'Profile', UserRound],
];

export default function DashboardShell({ section, title, description, stats, chart, unreadCount = 0, children }) {
  const max = Math.max(1, ...(chart?.items || []).map((item) => item.value));

  return (
    <div className="workspace">
      <aside className="workspace-sidebar">
        <Link href="/" className="workspace-brand">
          <span aria-hidden="true">✳</span>
          <strong>
            kaam<span>sang</span>
          </strong>
        </Link>
        <div className="workspace-side-label">YOUR WORKSPACE</div>
        <nav aria-label="Dashboard navigation">
          {links.map(([key, label, Icon]) => (
            <Link
              key={key}
              href={`/dashboard/${key}`}
              className={section === key ? 'active' : ''}
              aria-current={section === key ? 'page' : undefined}
            >
              <Icon size={18} aria-hidden="true" />
              <span>{label}</span>
              {key === 'activity' && unreadCount > 0 && (
                <span className="nav-badge" aria-label={`${unreadCount} unread notifications`}>
                  {unreadCount}
                </span>
              )}
              {section === key && !(key === 'activity' && unreadCount > 0) && (
                <span className="workspace-nav-dot" aria-hidden="true" />
              )}
            </Link>
          ))}
        </nav>
        <div className="workspace-side-bottom">
          <div className="workspace-side-note">
            <Sparkles size={19} aria-hidden="true" />
            <strong>Good work starts here.</strong>
            <p>Track bookings, manage posts, and respond quickly.</p>
          </div>
          <Link href="/" className="workspace-back">
            <ArrowLeft size={16} aria-hidden="true" /> Back to marketplace
          </Link>
        </div>
      </aside>

      <div className="workspace-main">
        <header className="workspace-top">
          <span>
            YOUR KAAMSANG <span className="workspace-top-slash">/</span> {title.toUpperCase()}
          </span>
          <Link href="/">
            Marketplace <ArrowUpRight size={15} aria-hidden="true" />
          </Link>
        </header>

        <main className="workspace-content">
          <div className="workspace-heading">
            <div>
              <div className="workspace-kicker">
                <span aria-hidden="true" /> YOUR SPACE TO GROW
              </div>
              <h1>
                {title}
                <span>.</span>
              </h1>
              <p>{description}</p>
            </div>
            <div className="workspace-heading-icon" aria-hidden="true">
              <BriefcaseBusiness size={26} />
            </div>
          </div>

          {stats && (
            <div className="workspace-overview">
              <div className="workspace-stats">
                {stats.map((s, i) => (
                  <div className="workspace-stat" key={s.label}>
                    <div className="workspace-stat-top">
                      <span>{s.label}</span>
                      <span className={`workspace-stat-icon tone-${i}`} aria-hidden="true">
                        {['↗', '✳', '◉'][i % 3]}
                      </span>
                    </div>
                    <strong>{s.value}</strong>
                    <small>{s.note}</small>
                  </div>
                ))}
              </div>
              {chart && (
                <section className="workspace-chart" aria-label={chart.title}>
                  <div className="workspace-chart-head">
                    <div>
                      <span>AT A GLANCE</span>
                      <h2>{chart.title}</h2>
                    </div>
                    <span className="workspace-live">LIVE DATA</span>
                  </div>
                  <div className="workspace-bars">
                    {chart.items.map((item) => (
                      <div className="workspace-bar" key={item.label}>
                        <div>
                          <span>{item.label}</span>
                          <strong>{item.value}</strong>
                        </div>
                        <div className="workspace-track">
                          <span style={{ width: `${(item.value / max) * 100}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}

          <section className="workspace-detail">
            <div className="workspace-detail-header">
              <div>
                <span>THE DETAILS</span>
                <h2>
                  {section === 'posts'
                    ? 'Manage your posts'
                    : section === 'profile'
                    ? 'Your account'
                    : section === 'business'
                    ? 'Your organizations'
                    : 'Recent activity'}
                </h2>
              </div>
              <span className="workspace-detail-mark" aria-hidden="true">
                ✳
              </span>
            </div>
            <div className="dialog workspace-dialog">{children}</div>
          </section>
        </main>
      </div>

      {/* Mobile bottom navigation bar for smooth dashboard switching */}
      <nav className="mobile-bottom-nav" aria-label="Dashboard quick navigation">
        <Link href="/">
          <Compass size={18} aria-hidden="true" />
          <span>Explore</span>
        </Link>
        {links.map(([key, label, Icon]) => (
          <Link key={key} href={`/dashboard/${key}`} className={section === key ? 'is-active' : ''}>
            <Icon size={18} aria-hidden="true" />
            <span>{label.replace('My ', '')}</span>
            {key === 'activity' && unreadCount > 0 && <em className="bottom-badge">{unreadCount}</em>}
          </Link>
        ))}
      </nav>
    </div>
  );
}
