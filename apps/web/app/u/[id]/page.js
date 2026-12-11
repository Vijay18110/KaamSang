'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Clock, MapPin, Phone, ShieldCheck, Sparkles, Star } from 'lucide-react';
import UserAvatar from '../../user-avatar';

const base = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const STATUS_LABEL = {
  available_now: 'Available now',
  outside_schedule: 'Outside working hours',
  schedule_not_set: 'Schedule not set',
};

function formatDate(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
}

function formatTime(value) {
  const [hour, minute] = String(value || '').split(':').map(Number);
  if (!Number.isFinite(hour)) return value;
  const suffix = hour < 12 ? 'AM' : 'PM';
  const display = hour % 12 === 0 ? 12 : hour % 12;
  return `${display}${minute ? `:${String(minute).padStart(2, '0')}` : ''} ${suffix}`;
}

function weeklyHours(slots = []) {
  return DAYS.map((label, day) => {
    const ranges = slots
      .filter((slot) => Number(slot.day) === day)
      .sort((a, b) => String(a.start).localeCompare(String(b.start)))
      .map((slot) => `${formatTime(slot.start)} – ${formatTime(slot.end)}`);
    return { label, day, ranges };
  });
}

export default function PublicProfilePage() {
  const params = useParams();
  const id = params?.id;
  const [profile, setProfile] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [state, setState] = useState('loading');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    setState('loading');
    fetch(`${base}/users/${encodeURIComponent(id)}`)
      .then(async (response) => {
        const body = await response.json().catch(() => ({}));
        if (response.status === 404) throw Error('not_found');
        if (!response.ok) throw Error(body.error || 'Could not load this profile');
        return body;
      })
      .then((body) => {
        if (cancelled) return;
        setProfile(body);
        setState('ready');
        return fetch(`${base}/users/${encodeURIComponent(id)}/reviews`)
          .then((response) => (response.ok ? response.json() : { data: [] }))
          .then((data) => {
            if (!cancelled) setReviews(Array.isArray(data.data) ? data.data : []);
          })
          .catch(() => {});
      })
      .catch((e) => {
        if (cancelled) return;
        setError(e.message);
        setState(e.message === 'not_found' ? 'missing' : 'error');
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  const hours = profile ? weeklyHours(profile.availability?.slots || []) : [];
  const listedSince = profile ? formatDate(profile.member_since) : null;
  const rating = profile?.review_summary;
  const status = profile?.availability?.status || 'schedule_not_set';

  return (
    <div className="profile-page">
      <header className="profile-topbar">
        <Link href="/" className="workspace-brand">
          <span aria-hidden="true">✳</span>
          <strong>
            kaam<span>sang</span>
          </strong>
        </Link>
        <Link href="/" className="profile-back">
          <ArrowLeft size={15} aria-hidden="true" /> Marketplace
        </Link>
      </header>

      <main className="profile-main">
        {state === 'loading' && (
          <div className="profile-hero card" aria-busy="true">
            <div className="profile-hero-main">
              <span className="skeleton-avatar large" />
              <div className="skeleton-lines">
                <span className="skeleton-line title" />
                <span className="skeleton-line short" />
                <span className="skeleton-line mid" />
              </div>
            </div>
          </div>
        )}

        {state === 'missing' && (
          <div className="empty profile-empty">
            <Sparkles size={24} aria-hidden="true" />
            <strong>This profile does not exist.</strong>
            <span>The account may have been removed, or the link may be wrong.</span>
            <div className="empty-actions">
              <Link href="/" className="button dark small">
                Back to marketplace
              </Link>
            </div>
          </div>
        )}

        {state === 'error' && (
          <div className="empty profile-empty">
            <strong>{error}</strong>
            <span>Check your connection and try again.</span>
          </div>
        )}

        {state === 'ready' && profile && (
          <>
            <section className="profile-hero card" aria-labelledby="profile-name">
              <div className="profile-hero-main">
                <UserAvatar name={profile.name} src={profile.avatar_url} size="xl" />
                <div className="profile-identity">
                  <h1 id="profile-name">{profile.name}</h1>
                  <div className="profile-meta">
                    {profile.city && (
                      <span>
                        <MapPin size={14} aria-hidden="true" /> {profile.city}
                      </span>
                    )}
                    {listedSince && (
                      <span>
                        <ShieldCheck size={14} aria-hidden="true" /> Member since {listedSince}
                      </span>
                    )}
                  </div>
                  <div className="profile-meta">
                    <span className={`worker-status ${status}`}>
                      <i aria-hidden="true" />
                      {STATUS_LABEL[status] || 'Schedule not set'}
                    </span>
                    {rating && rating.count > 0 && (
                      <span className="profile-rating">
                        <Star size={14} aria-hidden="true" /> {rating.average} · {rating.count}{' '}
                        {rating.count === 1 ? 'review' : 'reviews'}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {profile.bio ? <p className="profile-bio">{profile.bio}</p> : null}

              <div className="profile-actions">
                {profile.phone && (
                  <a className="button dark small" href={`tel:${profile.phone}`}>
                    <Phone size={15} aria-hidden="true" /> {profile.phone}
                  </a>
                )}
                <Link href="/" className="button outline small">
                  Browse marketplace
                </Link>
              </div>
            </section>

            <div className="profile-columns">
              <section className="profile-panel card" aria-labelledby="profile-hours">
                <div className="profile-panel-head">
                  <h2 id="profile-hours">
                    <Clock size={16} aria-hidden="true" /> Weekly availability
                  </h2>
                  <span className={`profile-status-pill ${status}`}>{STATUS_LABEL[status]}</span>
                </div>
                <ul className="profile-hours">
                  {hours.map((day) => (
                    <li key={day.day} className={day.ranges.length ? 'is-open' : ''}>
                      <span>{day.label}</span>
                      <strong>{day.ranges.length ? day.ranges.join(', ') : '—'}</strong>
                    </li>
                  ))}
                </ul>
                <p className="profile-hint">Times are shown in India Standard Time (Asia/Kolkata).</p>
              </section>

              <section className="profile-panel card" aria-labelledby="profile-reviews">
                <div className="profile-panel-head">
                  <h2 id="profile-reviews">
                    <Star size={16} aria-hidden="true" /> Reviews
                  </h2>
                  {rating && rating.count > 0 && (
                    <span className="profile-review-score">
                      {rating.average} <small>/ 5 · {rating.count}</small>
                    </span>
                  )}
                </div>
                {reviews.length === 0 ? (
                  <p className="profile-hint">No completed-booking reviews yet.</p>
                ) : (
                  <div className="profile-reviews">
                    {reviews.map((review) => (
                      <article className="profile-review" key={review.id}>
                        <div className="profile-review-head">
                          <UserAvatar name={review.reviewer_name || 'KaamSang member'} src={review.reviewer_avatar_url} size="sm" />
                          <div>
                            {review.reviewer_id ? (
                              <Link href={`/u/${review.reviewer_id}`} className="profile-review-name">
                                {review.reviewer_name || 'KaamSang member'}
                              </Link>
                            ) : (
                              <strong>{review.reviewer_name || 'KaamSang member'}</strong>
                            )}
                            <small>
                              {formatDate(review.created_at)} · {review.rating} / 5 ★
                            </small>
                          </div>
                        </div>
                        {review.review_text ? <p>{review.review_text}</p> : null}
                      </article>
                    ))}
                  </div>
                )}
              </section>
            </div>

            <section className="profile-listings" aria-labelledby="profile-skills">
              <div className="profile-section-head">
                <h2 id="profile-skills">Active skill listings</h2>
                <span>{profile.listings.length}</span>
              </div>
              {profile.listings.length === 0 ? (
                <p className="profile-hint">No active skill listings yet.</p>
              ) : (
                <div className="profile-listing-grid">
                  {profile.listings.map((listing) => (
                    <article className="profile-listing card" key={listing.id}>
                      <div className="profile-listing-tags">
                        <span className="tag">{listing.category}</span>
                        {listing.availability_status === 'available_now' && (
                          <span className="worker-status available_now">
                            <i aria-hidden="true" /> Available now
                          </span>
                        )}
                      </div>
                      <h3>{listing.title}</h3>
                      <p>{listing.description}</p>
                      <div className="profile-listing-foot">
                        <span>
                          <strong>₹{listing.rate}</strong> / {listing.rate_type}
                        </span>
                        <span>
                          <MapPin size={13} aria-hidden="true" /> {listing.locality ? `${listing.locality}, ` : ''}
                          {listing.city}
                        </span>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
