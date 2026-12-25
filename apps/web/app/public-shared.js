'use client';
import { relativeTime } from './localize.mjs';
import { useLanguage } from './language';
import { checkout } from './checkout';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Calendar, Clock, Copy, Check, Star, UserRound, ArrowUpRight, Share2 } from 'lucide-react';
import ModalDialog from './ui-dialog';
import ActionModalForm from './action-modal-form';
import AuthShowcase from './auth-showcase';
import { apiFetch, friendlyError, saveSession } from './auth-client';
import { getCoverStyle } from './form-kit';

export const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

export const DAYS_FULL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const DAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function publicProfileHref(userOrCode) {
  if (!userOrCode) return '/';
  if (typeof userOrCode === 'string') return `/u/${encodeURIComponent(userOrCode)}`;
  const key = userOrCode.user_code || userOrCode.provider_code || userOrCode.hirer_code || userOrCode.user_id || userOrCode.id;
  return key ? `/u/${encodeURIComponent(key)}` : '/';
}

export function publicKaamHref(id) {
  return id ? `/kaam/${encodeURIComponent(id)}` : '/';
}

export function publicSkillHref(id) {
  return id ? `/skill/${encodeURIComponent(id)}` : '/';
}

export function formatTime12(hhmm) {
  if (!hhmm || typeof hhmm !== 'string') return '';
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr || 0);
  if (!Number.isFinite(h)) return hhmm;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 || 12;
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
}

export function formatDateTimeShort(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatRelativeDate(iso, language = 'en') {
  if (language !== 'en') return relativeTime(iso, language);
  if (!iso) return '';
  const ms = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(ms) || ms < 0) return '';
  const mins = Math.floor(ms / 60000);
  if (mins < 60) return `${Math.max(1, mins)}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function availabilityMeta(status) {
  if (status === 'available_now') {
    return { label: 'Available now', tone: 'available_now', note: 'Active within scheduled working hours right now.' };
  }
  if (status === 'unavailable') {
    return { label: 'Unavailable', tone: 'unavailable', note: 'Member has paused new bookings and requests.' };
  }
  if (status === 'outside_schedule') {
    return { label: 'Outside hours', tone: 'outside_schedule', note: 'Currently outside weekly schedule hours.' };
  }
  return { label: 'Schedule open', tone: 'schedule_not_set', note: 'Open to flexible timings — request directly.' };
}

export function WeeklyScheduleBoard({ slots = [], upcomingBookings = [], availabilityStatus }) {
  const grouped = DAYS_FULL.map((dayName, dayIdx) => ({
    dayIdx,
    dayName,
    shortName: DAYS_SHORT[dayIdx],
    items: (slots || [])
      .filter((s) => s.day === dayIdx)
      .sort((a, b) => a.start.localeCompare(b.start)),
  }));

  const istToday = (() => {
    try {
      const part = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Kolkata', weekday: 'short' }).format(new Date());
      return DAYS_SHORT.indexOf(part);
    } catch {
      return new Date().getDay();
    }
  })();

  const meta = availabilityMeta(availabilityStatus);

  return (
    <div className="pub-schedule-wrap">
      <div className="pub-schedule-head">
        <span className={`worker-status ${meta.tone}`}>
          <i aria-hidden="true" />
          {meta.label}
        </span>
        <span className="pub-muted-note">{meta.note}</span>
      </div>

      {slots.length === 0 ? (
        <div className="pub-empty-inline">
          <Clock size={16} aria-hidden="true" />
          <span>No fixed weekly slots set yet — member accepts flexible booking requests.</span>
        </div>
      ) : (
        <div className="pub-week-grid">
          {grouped.map((d) => (
            <div
              key={d.dayIdx}
              className={`pub-day-card ${d.dayIdx === istToday ? 'is-today' : ''} ${d.items.length === 0 ? 'is-off' : ''}`}
            >
              <div className="pub-day-head">
                <strong>{d.dayName}</strong>
                {d.dayIdx === istToday && <span className="pub-today-pill">Today</span>}
              </div>
              {d.items.length === 0 ? (
                <span className="pub-day-off">Off / No slots</span>
              ) : (
                <div className="pub-slot-list">
                  {d.items.map((slot, idx) => (
                    <span key={`${d.dayIdx}-${idx}`} className="pub-slot-pill">
                      <Clock size={12} aria-hidden="true" />
                      {formatTime12(slot.start)} – {formatTime12(slot.end)}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {Array.isArray(upcomingBookings) && upcomingBookings.length > 0 && (
        <div className="pub-booked-windows">
          <strong>
            <Calendar size={14} aria-hidden="true" />
            Reserved time windows ({upcomingBookings.length})
          </strong>
          <div className="pub-booked-chips">
            {upcomingBookings.slice(0, 8).map((b) => (
              <span key={b.id} className="pub-booked-chip">
                {formatDateTimeShort(b.start_at)} → {formatDateTimeShort(b.end_at)} ({b.status.replace('_', ' ')})
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function ReviewsSection({ reviews = [], ratingSummary = { count: 0, average: null }, emptyLabel = 'No public reviews yet.' }) {
  const { tr, language } = useLanguage();
  return (
    <div className="pub-reviews-block">
      <div className="pub-reviews-summary">
        <span className="pub-rating-badge">
          <Star size={15} fill="currentColor" aria-hidden="true" />
          <strong>{ratingSummary?.average ? ratingSummary.average.toFixed(1) : tr("New")}</strong>
        </span>
        <span>
          {ratingSummary?.count
            ? language !== 'en' ? `${ratingSummary.count} ${tr("verified reviews")}`
              : `${ratingSummary.count} verified ${ratingSummary.count === 1 ? 'review' : 'reviews'}`
            : tr(emptyLabel)}
        </span>
      </div>

      {reviews.length > 0 && (
        <div className="pub-reviews-list">
          {reviews.map((rev) => (
            <article key={rev.id} className="pub-review-card">
              <div className="pub-review-head">
                <Link href={publicProfileHref(rev.reviewer_code || rev.reviewer_id)} className="pub-reviewer-link">
                  <span className="pub-mini-avatar" aria-hidden="true">
                    {rev.reviewer_avatar ? <img src={rev.reviewer_avatar} alt="" /> : (rev.reviewer_name || 'K').charAt(0).toUpperCase()}
                  </span>
                  <span>
                    <strong>{rev.reviewer_name || 'KaamSang Member'}</strong>
                    {rev.reviewer_code && <small>{rev.reviewer_code}</small>}
                  </span>
                </Link>
                <span className="pub-review-stars" aria-label={`${rev.rating} out of 5 stars`}>
                  {'★'.repeat(Math.max(1, Math.min(5, Number(rev.rating) || 5)))}
                </span>
              </div>
              {rev.review_text && <p>{rev.review_text}</p>}
              {rev.created_at && <time className="pub-review-time">{formatRelativeDate(rev.created_at, language)}</time>}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export function CopyShareBar({ shareTitle, shareUrlPath, codeToCopy }) {
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  async function handleShare() {
    const fullUrl = typeof window !== 'undefined' ? `${window.location.origin}${shareUrlPath}` : shareUrlPath;
    try {
      if (navigator.share) {
        await navigator.share({ title: shareTitle, url: fullUrl });
        return;
      }
      await navigator.clipboard.writeText(fullUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // ignore cancel
    }
  }

  async function handleCopyCode() {
    if (!codeToCopy) return;
    try {
      await navigator.clipboard.writeText(codeToCopy);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // ignore
    }
  }

  return (
    <div className="pub-share-bar">
      {codeToCopy && (
        <button type="button" className="detail-code-pill" onClick={handleCopyCode} title="Copy Member ID">
          <span>{codeToCopy}</span>
          {copiedCode ? <Check size={12} aria-hidden="true" /> : <Copy size={12} aria-hidden="true" />}
        </button>
      )}
      <button type="button" className="button outline small" onClick={handleShare}>
        {copiedLink ? <Check size={14} aria-hidden="true" /> : <Share2 size={14} aria-hidden="true" />}
        <span>{copiedLink ? 'Link Copied' : 'Share Link'}</span>
      </button>
    </div>
  );
}

export function PublicHeader({ backLabel = "Explore Kaam", backHref = '/' }) {
  const { tr } = useLanguage();
  return (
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
        </div>

        <nav className="header-actions" aria-label="Public page navigation" style={{ display: 'flex' }}>
          <Link href={backHref} className="button outline small">
            <span>{tr(backLabel)}</span>
          </Link>
          <Link href="/theme-builder" className="text-btn hide-sm">
            <span>Theme</span>
          </Link>
          <Link href="/dashboard/profile" className="button dark small">
            <UserRound size={14} aria-hidden="true" />
            <span>Dashboard</span>
            <ArrowUpRight size={14} aria-hidden="true" />
          </Link>
        </nav>
      </div>
    </header>
  );
}

export function usePublicActionDialog({ onToast }) {
  const pendingPayment = useRef(null);
  const [token, setToken] = useState('');
  const [me, setMe] = useState(null);
  const [area, setArea] = useState(null);
  const [modal, setModal] = useState('');
  const [target, setTarget] = useState(null);
  const [pendingAction, setPendingAction] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    const syncToken = () => setToken(localStorage.getItem('ks-token') || '');
    syncToken();
    try {
      setArea(JSON.parse(localStorage.getItem('ks-area') || 'null'));
    } catch {
      setArea(null);
    }
    window.addEventListener('ks-session', syncToken);
    return () => window.removeEventListener('ks-session', syncToken);
  }, []);

  useEffect(() => {
    if (!token) {
      setMe(null);
      return;
    }
    apiFetch(`${API_BASE}/me`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setMe(data);
      })
      .catch(() => {});
  }, [token]);

  function openAction(kind, nextTarget) {
    setFormError('');
    setTarget(nextTarget || null);
    if (token || kind.startsWith('auth/')) {
      setModal(kind);
    } else {
      setPendingAction(kind);
      setModal('auth/login');
    }
  }

  function closeModal() {
    setModal('');
    setFormError('');
    setPendingAction('');
  }

  async function handleSubmitPayload(payload) {
    setFormError('');
    setSubmitting(true);

    let path = modal;
    let body = { ...payload };
    if (modal === 'contact') {
      path = 'contact-requests';
      body = { listingId: target?.id, message: payload.message };
    } else if (modal === 'apply') {
      path = `work-posts/${target?.id}/applications`;
      body = { message: payload.message, screeningAnswer: payload.screeningAnswer };
    } else if (modal === 'booking') {
      path = 'bookings';
      body = { listingId: target?.id, ...payload };
    } else if (modal === 'booking-work') {
      path = `work-posts/${target?.id}/booking-requests`;
      body = { ...payload };
    } else if (modal === 'report') {
      path = 'reports';
      body = {
        targetType: target?._targetType || 'user',
        targetId: target?.id,
        reason: payload.reason,
      };
    }

    try {
      if (modal === 'booking' || modal === 'booking-work') {
        const result = await checkout(API_BASE, token, modal, target.id, payload, pendingPayment);
        body = result.body;
      }
      const r = await apiFetch(`${API_BASE}/${path}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(body),
      });
      const data = await r.json();
      if (r.ok || r.status === 402) pendingPayment.current = null;
      if (!r.ok) throw new Error(data.error || 'Request failed');

      if (modal === 'auth/login') {
        saveSession(data);
        setToken(data.accessToken);
        const next = pendingAction;
        setPendingAction('');
        setModal(next || '');
        onToast?.('Signed in! You can continue your request.');
      } else if (modal === 'auth/register') {
        setModal('auth/login');
        onToast?.(`Account created! Your Member Code is ${data.user_code || ''}. Sign in to continue.`);
      } else {
        setModal('');
        const msg = ['booking', 'booking-work'].includes(modal)
          ? 'Booking request sent! Track progress in Activity.'
          : modal === 'report'
          ? 'Report submitted. Thank you for keeping KaamSang safe.'
          : 'Request sent! Track responses in Activity.';
        onToast?.(msg);
      }
    } catch (err) {
      setFormError(friendlyError(err));
    } finally {
      setSubmitting(false);
    }
  }

  const areaLabel = area
    ? [area.locality, area.city].filter(Boolean).join(', ') || 'Selected location'
    : 'Choose your area';

  const modalTitle =
    modal === 'auth/login'
      ? 'Sign in to continue'
      : modal === 'auth/register'
      ? 'Create KaamSang account'
      : modal === 'contact'
      ? 'Request contact'
      : ['booking', 'booking-work'].includes(modal)
      ? 'Request a booking'
      : modal === 'report'
      ? 'Report this page'
      : 'Apply for kaam';

  const dialogElement = (
    <ModalDialog
      open={Boolean(modal)}
      onClose={closeModal}
      title={modalTitle}
      className={modal.startsWith('auth/') ? 'auth-dialog' : ''}
    >
      {modal && modal.startsWith('auth/') ? (
        <AuthShowcase
          compact
          initialMode={modal === 'auth/register' ? 'register' : 'login'}
          onModeChange={(nextMode) => setModal(nextMode === 'register' ? 'auth/register' : 'auth/login')}
          onSuccess={(data) => {
            setToken(data.accessToken);
            const next = pendingAction;
            setPendingAction('');
            setModal(next || '');
            onToast?.('Signed in! You can continue your request.');
          }}
        />
      ) : modal ? (
        <ActionModalForm
          selectedItem={target}
          modal={modal}
          area={area}
          areaLabel={areaLabel}
          me={me}
          token={token}
          organizations={[]}
          submitting={submitting}
          formError={formError}
          onSubmitPayload={handleSubmitPayload}
        />
      ) : null}
    </ModalDialog>
  );

  return { token, me, openAction, dialogElement };
}

export { getCoverStyle };
