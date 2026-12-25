'use client';
import { useLanguage } from '../../language';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BriefcaseBusiness,
  Building2,
  Calendar,
  Clock,
  Edit3,
  Flag,
  Globe,
  MapPin,
  MessageSquare,
  Phone,
  Sparkles,
  Star,
  UserCheck,
} from 'lucide-react';
import AppShell from '../../app-shell';
import {
  API_BASE,
  CopyShareBar,
  ReviewsSection,
  WeeklyScheduleBoard,
  availabilityMeta,
  formatRelativeDate,
  getCoverStyle,
  publicKaamHref,
  publicProfileHref,
  publicSkillHref,
  usePublicActionDialog,
} from '../../public-shared';

const PROFILE_TABS = [
  { id: 'overview', label: 'Overview & Experience' },
  { id: 'slots', label: 'Slots & Availability' },
  { id: 'skills', label: 'Skills' },
  { id: 'kaam', label: 'Kaam Posts' },
  { id: 'reviews', label: 'Reviews' },
];

export default function PublicUserProfilePage() {
  const { tr } = useLanguage();
  const params = useParams();
  const identifier = decodeURIComponent(String(params?.id || ''));
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('overview');
  const [toast, setToast] = useState('');
  const toastRef = useRef(null);

  const showToast = (msg) => {
    setToast(msg);
    if (toastRef.current) clearTimeout(toastRef.current);
    toastRef.current = setTimeout(() => setToast(''), 2800);
  };

  const { me, openAction, dialogElement } = usePublicActionDialog({ onToast: showToast });

  useEffect(() => {
    if (!identifier) return;
    let alive = true;
    setLoading(true);
    setError('');
    fetch(`${API_BASE}/users/${encodeURIComponent(identifier)}/public`)
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || tr("Profile not found"));
        if (alive) setData(json);
      })
      .catch((err) => {
        if (alive) setError(err?.message || 'Could not load public profile');
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
      if (toastRef.current) clearTimeout(toastRef.current);
    };
  }, [identifier]);

  const user = data?.user;
  const avail = data?.availability;
  const listings = data?.listings || [];
  const workPosts = data?.work_posts || [];
  const organizations = data?.organizations || [];
  const reviews = data?.reviews || [];
  const ratingSummary = data?.rating_summary || { count: 0, average: null };
  const stats = data?.stats || {};
  const isOwner = Boolean(me?.id && user?.id && me.id === user.id);
  const statusInfo = availabilityMeta(avail?.status);

  return (
    <AppShell activeNav="" title={user ? `${user.name}` : tr("Public Profile")}>
      <div className="pub-main">
        <div className="pub-breadcrumb">
          <Link href="/" className="pub-back-link">
            <ArrowLeft size={15} aria-hidden="true" />
            <span>{tr("Back to Explore")}</span>
          </Link>
          {user && (
            <CopyShareBar
              shareTitle={`${user.name} (${user.user_code}) on KaamSang`}
              shareUrlPath={publicProfileHref(user.user_code || user.id)}
              codeToCopy={user.user_code}
            />
          )}
        </div>

        {loading ? (
          <div className="pub-loading-card" aria-busy="true">
            <div className="pub-skeleton-cover" />
            <div className="pub-skeleton-body">
              <span className="skeleton-line title" />
              <span className="skeleton-line mid" />
              <span className="skeleton-line short" />
            </div>
          </div>
        ) : error || !user ? (
          <div className="pub-error-card">
            <UserCheck size={28} aria-hidden="true" />
            <h1>{tr("Public profile not found")}</h1>
            <p>{error || 'This member link may be invalid or no longer active.'}</p>
            <Link href="/" className="button dark small">
              {tr("Browse KaamSang")}
            </Link>
          </div>
        ) : (
          <>
            {/* Hero Profile Banner */}
            <section className="pub-profile-hero">
              <div className="pub-cover" style={getCoverStyle(user.cover_url)} />
              <div className="pub-profile-top">
                <div className="pub-avatar-wrap">
                  {user.avatar_url ? (
                    <img src={user.avatar_url} alt={user.name} />
                  ) : (
                    <span>{(user.name || 'K').charAt(0).toUpperCase()}</span>
                  )}
                </div>

                <div className="pub-identity">
                  <div className="pub-title-row">
                    <h1>{user.name}</h1>
                    <span className={`worker-status ${statusInfo.tone}`}>
                      <i aria-hidden="true" />
                      {statusInfo.label}
                    </span>
                  </div>
                  <p className="pub-subline">
                    {user.primary_skill || 'KaamSang Member'}
                    {Number.isFinite(user.experience_years) ? ` · ${user.experience_years} yrs experience` : ''}
                  </p>
                  <div className="pub-meta-pills">
                    {[user.city, user.state, user.pincode, user.country].filter(Boolean).length > 0 && (
                      <span className="detail-meta-chip">
                        <MapPin size={13} aria-hidden="true" />
                        {[user.city, user.state, user.pincode, user.country].filter(Boolean).join(', ')}
                      </span>
                    )}
                    {user.language && (
                      <span className="detail-meta-chip">
                        <Globe size={13} aria-hidden="true" />
                        {user.language}
                      </span>
                    )}
                    {ratingSummary.average ? (
                      <span className="detail-meta-chip">
                        <Star size={13} fill="currentColor" aria-hidden="true" />
                        {ratingSummary.average.toFixed(1)} ({ratingSummary.count} reviews)
                      </span>
                    ) : null}
                  </div>
                </div>

                <div className="pub-hero-cta">
                  {isOwner ? (
                    <Link href="/dashboard/profile" className="button dark small">
                      <Edit3 size={14} aria-hidden="true" />
                      <span>{tr("Edit My Profile")}</span>
                    </Link>
                  ) : (
                    <>
                      {user.is_available && listings[0] && (
                        <button
                          type="button"
                          className="button dark small"
                          onClick={() => openAction('booking', listings[0])}
                        >
                          <span>{tr("Request Booking")}</span>
                          <ArrowRight size={14} aria-hidden="true" />
                        </button>
                      )}
                      {user.is_available && listings[0] && (
                        <button
                          type="button"
                          className="button outline small"
                          onClick={() => openAction('contact', listings[0])}
                        >
                          <MessageSquare size={14} aria-hidden="true" />
                          <span>{tr("Request Contact")}</span>
                        </button>
                      )}
                      {user.is_available && user.phone && /^\+[1-9]\d{7,14}$/.test(user.phone) && (
                        <a href={`tel:${user.phone}`} className="button outline small">
                          <Phone size={14} aria-hidden="true" />
                          <span>{tr("Call")} {user.phone}</span>
                        </a>
                      )}
                      <button
                        type="button"
                        className="text-btn"
                        onClick={() => openAction('report', { id: user.id, _targetType: 'user' })}
                      >
                        <Flag size={13} aria-hidden="true" />
                        <span>{tr("Report")}</span>
                      </button>
                    </>
                  )}
                </div>
              </div>

              <div className="pub-stats-grid">
                <div className="pub-stat-box">
                  <small>{tr("Completed Kaam")}</small>
                  <strong>{stats.completed_bookings || 0}</strong>
                </div>
                <div className="pub-stat-box">
                  <small>{tr("Active Skills")}</small>
                  <strong>{stats.active_listings || 0}</strong>
                </div>
                <div className="pub-stat-box">
                  <small>{tr("Published Kaam")}</small>
                  <strong>{stats.published_posts || 0}</strong>
                </div>
                <div className="pub-stat-box">
                  <small>{tr("Weekly Slots")}</small>
                  <strong>{avail?.slots?.length || 0}</strong>
                </div>
                <div className="pub-stat-box">
                  <small>{tr("Member Since")}</small>
                  <strong>
                    {stats.member_since
                      ? new Date(stats.member_since).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })
                      : tr("Verified")}
                  </strong>
                </div>
              </div>
            </section>

            {/* Single-row Accessible Tab Bar */}
            <div className="pub-tablist-scroller" role="tablist" aria-label="Public profile sections">
              {PROFILE_TABS.map((t) => {
                const count =
                  t.id === 'slots'
                    ? avail?.slots?.length
                    : t.id === 'skills'
                    ? listings.length
                    : t.id === 'kaam'
                    ? workPosts.length
                    : t.id === 'reviews'
                    ? reviews.length
                    : null;
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    id={`pub-tab-${t.id}`}
                    aria-selected={activeTab === t.id}
                    className="pub-tab"
                    onClick={(e) => {
                      setActiveTab(t.id);
                      e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' });
                    }}
                  >
                    <span>{t.label}</span>
                    {count !== null && count !== undefined && <span className="pub-tab-count">{count}</span>}
                  </button>
                );
              })}
            </div>

            {/* Tab Panels */}
            {activeTab === 'overview' && (
              <div className="pub-grid-two" role="tabpanel" aria-labelledby="pub-tab-overview">
                <section className="pub-panel-card">
                  <h2>About {user.name}</h2>
                  <p className="pub-bio">
                    {user.bio ? user.bio : 'No detailed bio added yet. Explore skills, kaam posts, or schedule slots below.'}
                  </p>

                  {Array.isArray(user.experiences) && user.experiences.length > 0 && (
                    <div className="pub-subsection">
                      <h3>
                        <Award size={16} aria-hidden="true" />
                        {tr("Work Experience History")}
                      </h3>
                      <div className="pub-timeline">
                        {user.experiences.map((exp) => (
                          <article key={exp.id} className="pub-exp-item">
                            <div className="pub-exp-head">
                              <strong>{exp.title}</strong>
                              <span className="detail-meta-chip">{exp.years} yrs</span>
                            </div>
                            {(exp.organization || exp.location) && (
                              <small className="pub-exp-org">
                                {[exp.organization, exp.location].filter(Boolean).join(' · ')}
                              </small>
                            )}
                            {exp.description && <p>{exp.description}</p>}
                          </article>
                        ))}
                      </div>
                    </div>
                  )}

                  {organizations.length > 0 && (
                    <div className="pub-subsection">
                      <h3>
                        <Building2 size={16} aria-hidden="true" />
                        {tr("Organizations & Teams")}
                      </h3>
                      <div className="pub-org-grid">
                        {organizations.map((org) => (
                          <article key={org.id} className="pub-org-card">
                            <div className="pub-org-head">
                              <strong>{org.name}</strong>
                              <span className="tag">{org.role}</span>
                            </div>
                            <small>
                              {org.business_type} · {org.city}
                            </small>
                            {org.description && <p>{org.description}</p>}
                          </article>
                        ))}
                      </div>
                    </div>
                  )}
                </section>

                <aside className="pub-panel-card">
                  <div className="pub-panel-head-row">
                    <h2>
                      <Calendar size={17} aria-hidden="true" />
                      {tr("Availability & Slots")}
                    </h2>
                    <button type="button" className="text-btn" onClick={() => setActiveTab('slots')}>
                      Full week →
                    </button>
                  </div>
                  <WeeklyScheduleBoard
                    slots={avail?.slots || []}
                    upcomingBookings={avail?.upcoming_bookings || []}
                    availabilityStatus={avail?.status}
                  />
                </aside>
              </div>
            )}

            {activeTab === 'slots' && (
              <section className="pub-panel-card" role="tabpanel" aria-labelledby="pub-tab-slots">
                <div className="pub-panel-head-row">
                  <div>
                    <h2>Weekly Working Slots &amp; Reserved Times</h2>
                    <p className="pub-muted-note">
                      Public schedule shown in IST so customers &amp; hirers know exact open hours.
                    </p>
                  </div>
                  {isOwner && (
                    <Link href="/dashboard/profile" className="button outline small">
                      {tr("Manage My Slots")}
                    </Link>
                  )}
                </div>
                <WeeklyScheduleBoard
                  slots={avail?.slots || []}
                  upcomingBookings={avail?.upcoming_bookings || []}
                  availabilityStatus={avail?.status}
                />
              </section>
            )}

            {activeTab === 'skills' && (
              <section className="pub-panel-card" role="tabpanel" aria-labelledby="pub-tab-skills">
                <div className="pub-panel-head-row">
                  <h2>Offered Skills ({listings.length})</h2>
                  {isOwner && (
                    <Link href="/dashboard/posts" className="button outline small">
                      {tr("Manage Skills")}
                    </Link>
                  )}
                </div>

                {listings.length === 0 ? (
                  <div className="pub-empty-inline">
                    <Sparkles size={16} aria-hidden="true" />
                    <span>No active skill listings published yet.</span>
                  </div>
                ) : (
                  <div className="pub-cards-grid">
                    {listings.map((item) => (
                      <article key={item.id} className="pub-entity-card">
                        <div className="pub-entity-head">
                          <span className="tag">{item.category}</span>
                          <strong>
                            ₹{Number(item.rate || 0).toLocaleString('en-IN')} / {item.rate_type}
                          </strong>
                        </div>
                        <h3>
                          <Link href={publicSkillHref(item.id)} prefetch={false} className="pub-entity-link">
                            {item.title}
                          </Link>
                        </h3>
                        <p>{item.description}</p>
                        <div className="job-badges">
                          <span>
                            <MapPin size={13} aria-hidden="true" />
                            {[item.locality, item.city].filter(Boolean).join(', ')}
                          </span>
                          {Number.isFinite(item.experience_years) && (
                            <span>
                              <Award size={13} aria-hidden="true" />
                              {item.experience_years} {tr("yrs exp")}
                            </span>
                          )}
                        </div>
                        <footer className="pub-entity-actions">
                          <Link href={publicSkillHref(item.id)} prefetch={false} className="button outline small">
                            {tr("View Full Skill Page")}
                          </Link>
                          {!isOwner && user.is_available && (
                            <button
                              type="button"
                              className="button dark small"
                              onClick={() => openAction('booking', item)}
                            >
                              {tr("Request Booking")}
                            </button>
                          )}
                        </footer>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            )}

            {activeTab === 'kaam' && (
              <section className="pub-panel-card" role="tabpanel" aria-labelledby="pub-tab-kaam">
                <div className="pub-panel-head-row">
                  <h2>Published Kaam ({workPosts.length})</h2>
                  {isOwner && (
                    <Link href="/dashboard/posts" className="button outline small">
                      {tr("Manage Kaam Posts")}
                    </Link>
                  )}
                </div>

                {workPosts.length === 0 ? (
                  <div className="pub-empty-inline">
                    <BriefcaseBusiness size={16} aria-hidden="true" />
                    <span>No active kaam opportunities posted by this member right now.</span>
                  </div>
                ) : (
                  <div className="pub-cards-grid">
                    {workPosts.map((post) => (
                      <article key={post.id} className="pub-entity-card">
                        <div className="pub-entity-head">
                          <span className="tag">{post.category}</span>
                          <strong>
                            ₹{Number(post.budget || 0).toLocaleString('en-IN')} / {post.work_type}
                          </strong>
                        </div>
                        <h3>
                          <Link href={publicKaamHref(post.id)} prefetch={false} className="pub-entity-link">
                            {post.title}
                          </Link>
                        </h3>
                        <p>{post.description}</p>
                        <div className="job-badges">
                          <span>
                            <MapPin size={13} aria-hidden="true" />
                            {[post.locality, post.city].filter(Boolean).join(', ')}
                          </span>
                          <span>
                            <Clock size={13} aria-hidden="true" />
                            {post.open_slots ?? post.headcount ?? 1} of {post.headcount || 1} slots open
                          </span>
                          {post.organization_name && (
                            <span>
                              <Building2 size={13} aria-hidden="true" />
                              {post.organization_name}
                            </span>
                          )}
                        </div>
                        <footer className="pub-entity-actions">
                          <Link href={publicKaamHref(post.id)} prefetch={false} className="button outline small">
                            {tr("View Full Kaam Page")}
                          </Link>
                          {!isOwner && user.is_available && (
                            <button
                              type="button"
                              className="button dark small"
                              onClick={() => openAction('apply', post)}
                            >
                              {tr("Apply for Kaam")}
                            </button>
                          )}
                        </footer>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            )}

            {activeTab === 'reviews' && (
              <section className="pub-panel-card" role="tabpanel" aria-labelledby="pub-tab-reviews">
                <h2>{tr("Public Reviews & Trust Rating")}</h2>
                <ReviewsSection reviews={reviews} ratingSummary={ratingSummary} />
              </section>
            )}
          </>
        )}
      </div>

      {dialogElement}

      {toast && (
        <div className="tb-toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </AppShell>
  );
}
