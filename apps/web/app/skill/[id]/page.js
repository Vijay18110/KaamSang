'use client';
import { useLanguage } from '../../language';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Clock,
  Flag,
  MapPin,
  MessageSquare,
  Phone,
  ShieldCheck,
  Sparkles,
  Star,
} from 'lucide-react';
import AppShell from '../../app-shell';
import {
  API_BASE,
  CopyShareBar,
  ReviewsSection,
  WeeklyScheduleBoard,
  availabilityMeta,
  formatRelativeDate,
  publicProfileHref,
  publicSkillHref,
  usePublicActionDialog,
} from '../../public-shared';

export default function PublicSkillDetailPage() {
  const { tr, language, localize } = useLanguage();
  const params = useParams();
  const listingId = decodeURIComponent(String(params?.id || ''));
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
    if (!listingId) return;
    let alive = true;
    setLoading(true);
    setError('');
    fetch(`${API_BASE}/listings/${encodeURIComponent(listingId)}`)
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || tr("Skill listing not found"));
        if (alive) setData(json);
      })
      .catch((err) => {
        if (alive) setError(err?.message || 'Could not load skill listing');
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
      if (toastRef.current) clearTimeout(toastRef.current);
    };
  }, [listingId]);

  const listing = data?.listing;
  const provider = data?.provider;
  const avail = data?.availability;
  const reviews = data?.reviews || [];
  const ratingSummary = data?.rating_summary || { count: 0, average: null };
  const otherListings = data?.other_listings || [];
  const isOwner = Boolean(me?.id && provider?.id && me.id === provider.id);
  const isUnavailable = avail?.status === 'unavailable' || listing?.status === 'paused';
  const statusInfo = availabilityMeta(avail?.status);

  return (
    <AppShell activeNav="" title={listing ? localize(listing.title) : tr("Skill Details")}>
      <div className="pub-main">
        <div className="pub-breadcrumb">
          <Link href="/" className="pub-back-link">
            <ArrowLeft size={15} aria-hidden="true" />
            <span>{tr("Back to Explore")}</span>
          </Link>
          {listing && (
            <CopyShareBar
              shareTitle={`${listing.title} by ${provider?.name || tr("Worker")} on KaamSang`}
              shareUrlPath={publicSkillHref(listing.id)}
              codeToCopy={provider?.user_code}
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
        ) : error || !listing ? (
          <div className="pub-error-card">
            <Sparkles size={28} aria-hidden="true" />
            <h1>{tr("Skill listing not found")}</h1>
            <p>{error || 'This skill page may be unavailable or removed.'}</p>
            <Link href="/" className="button dark small">
              {tr("Browse Workers & Kaam")}
            </Link>
          </div>
        ) : (
          <div className="pub-detail-layout">
            <div className="pub-detail-main">
              <section className="pub-panel-card pub-kaam-hero">
                <div className="pub-entity-head">
                  <div className="pub-tag-row">
                    <span className="tag">{tr(listing.category)}</span>
                    <span className={`worker-status ${statusInfo.tone}`}>
                      <i aria-hidden="true" />
                      {statusInfo.label}
                    </span>
                    <span className="detail-meta-chip">{language === 'en' && 'Per '}{tr(listing.rate_type)}</span>
                  </div>
                  {listing.created_at && (
                    <span className="pub-muted-note">{language === 'en' ? 'Listed' : tr("Posted")} {formatRelativeDate(listing.created_at, language)}</span>
                  )}
                </div>

                <h1>{localize(listing.title)}</h1>

                <div className="pub-price-banner">
                  <div>
                    <small>{tr("Service Rate")}</small>
                    <strong>₹{Number(listing.rate || 0).toLocaleString('en-IN')}</strong>
                    <span> / {tr(listing.rate_type)}</span>
                  </div>
                  {Number.isFinite(listing.experience_years ?? provider?.experience_years) && (
                    <div className="pub-slot-pill-strong">
                      <Award size={16} aria-hidden="true" />
                      <span>{listing.experience_years ?? provider.experience_years} yrs experience</span>
                    </div>
                  )}
                </div>

                <div className="pub-facts-grid">
                  <div className="pub-fact">
                    <small>{tr("Base Location")}</small>
                    <strong>
                      <MapPin size={14} aria-hidden="true" />
                      {[listing.address, listing.locality, listing.city, listing.state, listing.pincode, listing.country]
                        .map(localize).filter(Boolean)
                        .join(', ')}
                    </strong>
                  </div>
                  <div className="pub-fact">
                    <small>{tr("Rate Basis")}</small>
                    <strong>
                      <Clock size={14} aria-hidden="true" />
                      {language === 'en' && 'Per '}{tr(listing.rate_type)}
                    </strong>
                  </div>
                </div>

                <div className="pub-subsection">
                  <h2>{tr("About This Skill & Kaam Scope")}</h2>
                  {listing.photo_id && <img alt={localize(listing.title)} src={API_BASE+'/listings/'+listing.id+'/photo?v='+listing.photo_id}
              style={{maxWidth:'100%',maxHeight:360,objectFit:'contain'}} />}
            <p className="pub-bio">{localize(listing.description)}</p>
                  {listing.experience_note && (
                    <p className="pub-muted-note">
                      <strong>{tr("Experience highlight:")}</strong> {listing.experience_note}
                    </p>
                  )}
                </div>

                {listing.tags?.length > 0 && <p>Tags · {listing.tags.join(', ')}</p>}
                {listing.service_radius_km && <p>Travel distance · {listing.service_radius_km} km</p>}
                {Array.isArray(listing.service_areas) && listing.service_areas.length > 0 && (
                  <div className="pub-subsection">
                    <h3>{tr("Areas Covered")}</h3>
                    <div className="detail-area-chips">
                      {listing.service_areas.map((a) => (
                        <span key={a}>{a}</span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="pub-action-bar">
                  {isOwner ? (
                    <Link href="/dashboard/posts" className="button dark small">
                      {tr("Edit Skill in Dashboard")}
                    </Link>
                  ) : (
                    <>
                      <button
                        type="button"
                        className="button dark"
                        disabled={isUnavailable}
                        onClick={() => openAction('booking', listing)}
                      >
                        <span>{isUnavailable ? tr("Currently Unavailable") : tr("Request Booking")}</span>
                        {!isUnavailable && <ArrowRight size={15} aria-hidden="true" />}
                      </button>
                      <button
                        type="button"
                        className="button outline"
                        disabled={isUnavailable}
                        onClick={() => openAction('contact', listing)}
                      >
                        <MessageSquare size={15} aria-hidden="true" />
                        <span>{tr("Request Contact")}</span>
                      </button>
                      <button
                        type="button"
                        className="text-btn"
                        onClick={() => openAction('report', { id: listing.id, _targetType: 'listing' })}
                      >
                        <Flag size={14} aria-hidden="true" />
                        <span>{tr("Report")}</span>
                      </button>
                    </>
                  )}
                </div>
              </section>

              <section className="pub-panel-card">
                <div className="pub-panel-head-row">
                  <div>
                    <h2>{tr("Worker Slots, Availability & Booked Windows")}</h2>
                    <p className="pub-muted-note">{tr("Check weekly hours and reserved slots before booking.")}</p>
                  </div>
                  {provider && (
                    <Link href={publicProfileHref(provider.user_code || provider.id)} className="button outline small">
                      {tr("All Worker Details")}
                    </Link>
                  )}
                </div>
                <WeeklyScheduleBoard
                  slots={avail?.slots || []}
                  upcomingBookings={avail?.upcoming_bookings || []}
                  availabilityStatus={avail?.status}
                />
              </section>

              <section className="pub-panel-card">
                <h2>{tr("Customer Reviews")}</h2>
                <ReviewsSection reviews={reviews} ratingSummary={ratingSummary} />
              </section>
            </div>

            <aside className="pub-detail-side">
              {provider && (
                <section className="pub-panel-card pub-poster-card">
                  <div className="pub-poster-top">
                    <Link href={publicProfileHref(provider.user_code || provider.id)} className="pub-mini-avatar lg">
                      {provider.avatar_url ? (
                        <img src={provider.avatar_url} alt={provider.name} />
                      ) : (
                        <span>{(provider.name || 'K').charAt(0).toUpperCase()}</span>
                      )}
                    </Link>
                    <div>
                      <small className="pub-role-kicker">
                        <ShieldCheck size={13} aria-hidden="true" />
                        {tr("Skill Provider")}
                      </small>
                      <h3>
                        <Link href={publicProfileHref(provider.user_code || provider.id)} className="pub-entity-link">
                          {provider.name}
                        </Link>
                      </h3>
                      <span className={`worker-status ${statusInfo.tone}`}>
                        <i aria-hidden="true" />
                        {statusInfo.label}
                      </span>
                    </div>
                  </div>

                  {provider.bio && <p className="pub-muted-note">{provider.bio}</p>}

                  <div className="pub-poster-meta">
                    {provider.user_code && <span>Member ID: {provider.user_code}</span>}
                    {provider.primary_skill && <span>Primary Skill: {provider.primary_skill}</span>}
                    {ratingSummary.average && (
                      <span>
                        <Star size={12} fill="currentColor" aria-hidden="true" /> {ratingSummary.average.toFixed(1)} rating (
                        {ratingSummary.count})
                      </span>
                    )}
                  </div>

                  <div className="pub-poster-actions">
                    <Link href={publicProfileHref(provider.user_code || provider.id)} className="button dark small">
                      {tr("View Full Public Profile")}
                    </Link>
                    {!isUnavailable && provider.phone && /^\+[1-9]\d{7,14}$/.test(provider.phone) && (
                      <a href={`tel:${provider.phone}`} className="button outline small">
                        <Phone size={14} aria-hidden="true" />
                        {tr("Call")} {provider.phone}
                      </a>
                    )}
                  </div>
                </section>
              )}

              {otherListings.length > 0 && (
                <section className="pub-panel-card">
                  <h3>More Skills by {provider?.name || 'Provider'}</h3>
                  <div className="pub-mini-list">
                    {otherListings.map((other) => (
                      <Link key={other.id} href={publicSkillHref(other.id)} className="pub-mini-item">
                        <strong>{localize(other.title)}</strong>
                        <span>
                          ₹{Number(other.rate || 0).toLocaleString('en-IN')}/{tr(other.rate_type)} · {localize(other.city)}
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
