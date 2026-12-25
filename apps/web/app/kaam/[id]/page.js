'use client';
import { useLanguage } from '../../language';
import { applicationClosed } from '../../deadline';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BriefcaseBusiness,
  Building2,
  CalendarClock,
  CheckCircle2,
  Clock,
  Flag,
  MapPin,
  Phone,
  ShieldCheck,
  Star,
  Users,
} from 'lucide-react';
import AppShell from '../../app-shell';
import {
  API_BASE,
  CopyShareBar,
  ReviewsSection,
  WeeklyScheduleBoard,
  availabilityMeta,
  formatRelativeDate,
  publicKaamHref,
  publicProfileHref,
  usePublicActionDialog,
} from '../../public-shared';

export default function PublicKaamDetailPage() {
  const { tr, language, localize } = useLanguage();
  const params = useParams();
  const postId = decodeURIComponent(String(params?.id || ''));
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const toastRef = useRef(null);

  const showToast = (msg) => {
    setToast(msg);
    if (toastRef.current) clearTimeout(toastRef.current);
    toastRef.current = setTimeout(() => setToast(''), 2800);
  };

  const { me, openAction, dialogElement } = usePublicActionDialog({ onToast: showToast });

  useEffect(() => {
    if (!postId) return;
    let alive = true;
    setLoading(true);
    setError('');
    fetch(`${API_BASE}/work-posts/${encodeURIComponent(postId)}`)
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || tr("Kaam post not found"));
        if (alive) setData(json);
      })
      .catch((err) => {
        if (alive) setError(err?.message || 'Could not load kaam details');
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
      if (toastRef.current) clearTimeout(toastRef.current);
    };
  }, [postId]);

  const post = data?.post;
  const poster = data?.poster;
  const organization = data?.organization;
  const avail = data?.availability;
  const slotSummary = data?.slot_summary || { headcount: 1, filled_slots: 0, open_slots: 1, applications_count: 0 };
  const reviews = data?.reviews || [];
  const ratingSummary = data?.rating_summary || { count: 0, average: null };
  const otherPosts = data?.other_posts || [];
  const isOwner = Boolean(me?.id && poster?.id && me.id === poster.id);
  const isUnavailable = avail?.status === 'unavailable' || post?.status !== 'published';
  const statusInfo = availabilityMeta(avail?.status);

  const slotPercent =
    slotSummary.headcount > 0
      ? Math.min(100, Math.round((slotSummary.filled_slots / slotSummary.headcount) * 100))
      : 0;

  return (
    <AppShell activeNav="" title={post ? localize(post.title) : tr("Kaam Details")}>
      <div className="pub-main">
        <div className="pub-breadcrumb">
          <Link href="/" className="pub-back-link">
            <ArrowLeft size={15} aria-hidden="true" />
            <span>{tr("Back to Explore")}</span>
          </Link>
          {post && (
            <CopyShareBar
              shareTitle={`${post.title} — ₹${post.budget}/${post.work_type} on KaamSang`}
              shareUrlPath={publicKaamHref(post.id)}
              codeToCopy={poster?.user_code}
            />
          )}
        </div>

        {loading ? (
          <div className="pub-loading-card" aria-busy="true">
            <div className="pub-skeleton-body">
              <span className="skeleton-line title" />
              <span className="skeleton-line mid" />
              <span className="skeleton-line short" />
            </div>
          </div>
        ) : error || !post ? (
          <div className="pub-error-card">
            <BriefcaseBusiness size={28} aria-hidden="true" />
            <h1>{tr("Kaam post not found")}</h1>
            <p>{error || 'This kaam post may have been removed or the link is incorrect.'}</p>
            <Link href="/" className="button dark small">
              {tr("Explore Active Kaam")}
            </Link>
          </div>
        ) : (
          <div className="pub-detail-layout">
            {/* Primary Kaam Detail Column */}
            <div className="pub-detail-main">
              <section className="pub-panel-card pub-kaam-hero">
                <div className="pub-entity-head">
                  <div className="pub-tag-row">
                    <span className="tag">{tr(post.category)}</span>
                    <span
                      className={`pub-status-badge ${
                        post.status === 'published' && avail?.status !== 'unavailable' ? 'is-open' : 'is-closed'
                      }`}
                    >
                      {post.status !== 'published'
                        ? post.status
                        : avail?.status === 'unavailable'
                        ? tr("Hirer Unavailable")
                        : tr("Accepting Applications")}
                    </span>
                    <span className="detail-meta-chip">{tr(post.work_type)}</span>
                  </div>
                  {post.created_at && (
                    <span className="pub-muted-note">{tr("Posted")} {formatRelativeDate(post.created_at, language)}</span>
                  )}
                </div>

                <h1>{localize(post.title)}</h1>

                <div className="pub-price-banner">
                  <div>
                    <small>{tr("Kaam Budget / Pay")}</small>
                    <strong>₹{Number(post.budget || 0).toLocaleString('en-IN')}</strong>
                    <span> / {tr(post.work_type)}</span>
                  </div>
                  <div className="pub-slot-pill-strong">
                    <Users size={16} aria-hidden="true" />
                    <span>
                      {slotSummary.open_slots} of {slotSummary.headcount} slots open
                    </span>
                  </div>
                </div>

                <div className="pub-slot-meter-card">
                  <div className="pub-slot-meter-head">
                    <strong>
                      <CalendarClock size={15} aria-hidden="true" />
                      {tr("Openings & Applicant Slots")}
                    </strong>
                    <span>
                      {slotSummary.filled_slots} filled · {slotSummary.applications_count} applications received
                    </span>
                  </div>
                  <div className="pub-progress-track" aria-hidden="true">
                    <div className="pub-progress-fill" style={{ width: `${slotPercent}%` }} />
                  </div>
                </div>

                <div className="pub-facts-grid">
                  <div className="pub-fact">
                    <small>{tr("Location")}</small>
                    <strong>
                      <MapPin size={14} aria-hidden="true" />
                      {[post.address, post.locality, post.city, post.state, post.pincode, post.country]
                        .map(localize).filter(Boolean)
                        .join(', ')}
                    </strong>
                  </div>
                  <div className="pub-fact">
                    <small>{tr("Kaam Type")}</small>
                    <strong>
                      <Clock size={14} aria-hidden="true" />
                      {tr(post.work_type)}
                    </strong>
                  </div>
                  <div className="pub-fact">
                    <small>{tr("Team Size Needed")}</small>
                    <strong>
                      <Users size={14} aria-hidden="true" />
                      {slotSummary.headcount} {slotSummary.headcount === 1 ? 'person' : 'people'}
                    </strong>
                  </div>
                  <div className="pub-fact">
                    <small>{tr("Negotiation")}</small>
                    <strong>
                      <CheckCircle2 size={14} aria-hidden="true" />
                      {post.work_type === 'full-time'
                        ? tr("Direct application & offer")
                        : tr("Application or direct booking with terms")}
                    </strong>
                  </div>
                </div>

                <div className="pub-subsection">
                  <h2>{tr("Complete Kaam Description")}</h2>
                  <p className="pub-bio">{localize(post.description)}</p>
                </div>

                {post.apply_by && <p>Apply by {post.apply_by} (India time)</p>}
                <div className="pub-action-bar">
                  {isOwner ? (
                    <Link href="/dashboard/posts" className="button dark small">
                      Manage This Kaam in Dashboard
                    </Link>
                  ) : (
                    <>
                      <button
                        type="button"
                        className="button dark"
                        disabled={isUnavailable || applicationClosed(post)}
                        onClick={() => openAction('apply', post)}
                      >
                        <span>
                          {applicationClosed(post) ? tr("Applications Closed") : !isUnavailable
                            ? tr("Apply for This Kaam")
                            : post.status !== 'published'
                            ? tr("Applications Closed")
                            : tr("Hirer Unavailable")}
                        </span>
                        {!applicationClosed(post) && !isUnavailable && <ArrowRight size={15} aria-hidden="true" />}
                      </button>
                      {post.work_type !== 'full-time' && (
                        <button
                          type="button"
                          className="button outline"
                          disabled={isUnavailable}
                          onClick={() => openAction('booking-work', post)}
                        >
                          <CalendarClock size={15} aria-hidden="true" />
                          <span>{tr("Request Booking Slot")}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        className="text-btn"
                        onClick={() => openAction('report', { id: post.id, _targetType: 'work_post' })}
                      >
                        <Flag size={14} aria-hidden="true" />
                        <span>{tr("Report Kaam")}</span>
                      </button>
                    </>
                  )}
                </div>
              </section>

              {/* Poster Weekly Schedule & Slots */}
              <section className="pub-panel-card">
                <div className="pub-panel-head-row">
                  <div>
                    <h2>{tr("Hirer Schedule & Contact Hours")}</h2>
                    <p className="pub-muted-note">
                      Weekly availability slots set by {poster?.name || 'the hirer'} for coordination.
                    </p>
                  </div>
                  {poster && (
                    <Link href={publicProfileHref(poster.user_code || poster.id)} className="button outline small">
                      {tr("Full Profile & Slots")}
                    </Link>
                  )}
                </div>
                <WeeklyScheduleBoard slots={avail?.slots || []} availabilityStatus={avail?.status} />
              </section>

              {/* Reviews */}
              <section className="pub-panel-card">
                <h2>Reviews for {poster?.name || tr("Hirer")}</h2>
                <ReviewsSection
                  reviews={reviews}
                  ratingSummary={ratingSummary}
                  emptyLabel="No reviews recorded for this hirer yet."
                />
              </section>
            </div>

            {/* Sidebar: Poster / Organization Public Card + More Kaam */}
            <aside className="pub-detail-side">
              {poster && (
                <section className="pub-panel-card pub-poster-card">
                  <div className="pub-poster-top">
                    <Link href={publicProfileHref(poster.user_code || poster.id)} className="pub-mini-avatar lg">
                      {poster.avatar_url ? (
                        <img src={poster.avatar_url} alt={poster.name} />
                      ) : (
                        <span>{(poster.name || 'K').charAt(0).toUpperCase()}</span>
                      )}
                    </Link>
                    <div>
                      <small className="pub-role-kicker">
                        <ShieldCheck size={13} aria-hidden="true" />
                        {tr("Posted By")}
                      </small>
                      <h3>
                        <Link href={publicProfileHref(poster.user_code || poster.id)} className="pub-entity-link">
                          {poster.name}
                        </Link>
                      </h3>
                      <span className={`worker-status ${statusInfo.tone}`}>
                        <i aria-hidden="true" />
                        {statusInfo.label}
                      </span>
                    </div>
                  </div>

                  {poster.bio && <p className="pub-muted-note">{poster.bio}</p>}

                  <div className="pub-poster-meta">
                    {poster.user_code && <span>Member ID: {poster.user_code}</span>}
                    {poster.city && (
                      <span>
                        Location: {[poster.city, poster.state].filter(Boolean).join(', ')}
                      </span>
                    )}
                    {ratingSummary.average && (
                      <span>
                        <Star size={12} fill="currentColor" aria-hidden="true" /> {ratingSummary.average.toFixed(1)} rating (
                        {ratingSummary.count})
                      </span>
                    )}
                  </div>

                  <div className="pub-poster-actions">
                    <Link href={publicProfileHref(poster.user_code || poster.id)} className="button dark small">
                      {tr("View Full Public Profile")}
                    </Link>
                    {!isUnavailable && poster.phone && /^\+[1-9]\d{7,14}$/.test(poster.phone) && (
                      <a href={`tel:${poster.phone}`} className="button outline small">
                        <Phone size={14} aria-hidden="true" />
                        {tr("Call")} {poster.phone}
                      </a>
                    )}
                  </div>
                </section>
              )}

              {organization && (
                <section className="pub-panel-card">
                  <small className="pub-role-kicker">
                    <Building2 size={13} aria-hidden="true" />
                    {tr("Hiring Organization")}
                  </small>
                  <h3>{organization.name}</h3>
                  <span className="pub-muted-note">
                    {organization.business_type} · {organization.city}
                  </span>
                  {organization.description && <p className="pub-muted-note">{organization.description}</p>}
                </section>
              )}

              {otherPosts.length > 0 && (
                <section className="pub-panel-card">
                  <h3>More Kaam by {poster?.name || 'this hirer'}</h3>
                  <div className="pub-mini-list">
                    {otherPosts.map((other) => (
                      <Link key={other.id} href={publicKaamHref(other.id)} className="pub-mini-item">
                        <strong>{localize(other.title)}</strong>
                        <span>
                          ₹{Number(other.budget || 0).toLocaleString('en-IN')}/{tr(other.work_type)} · {localize(other.city)}
                        </span>
                      </Link>
                    ))}
                  </div>
                </section>
              )}
            </aside>
          </div>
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
