'use client';
import PaymentMode from './payment-mode';
import { verifyCheckout } from './checkout';
import { apiFetch, friendlyError } from './auth-client';
import { useEffect, useMemo, useState } from 'react';
import Select from './select';
import DashboardShell from './dashboard-shell';
import DateTimeField from './date-time-field';
import ModalDialog from './ui-dialog';
import Link from 'next/link';
import { Bell, CalendarCheck, CheckCheck, Clock, Compass, CreditCard, History, MessageSquare, Search, Send, ShieldCheck, Star, Users } from 'lucide-react';

const base = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

export default function Activity({ token }) {
  const [data, setData] = useState(null);
  const [me, setMe] = useState(null);
  const [error, setError] = useState('');
  const [contact, setContact] = useState('');
  const [review, setReview] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [thread, setThread] = useState(null);
  const [message, setMessage] = useState('');
  const [offer, setOffer] = useState(null);
  const [selection, setSelection] = useState([]);
  const [shortlisting, setShortlisting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [assignment, setAssignment] = useState(null);
  const [history, setHistory] = useState(null);
  const [cancellation, setCancellation] = useState(null);
  const [activeTab, setActiveTab] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [payments, setPayments] = useState([]);
  const [settleTarget, setSettleTarget] = useState(null);
  const [settleMethod, setSettleMethod] = useState('upi');
  const [settleRef, setSettleRef] = useState('');

  async function call(path, method = 'GET', body) {
    const r = await apiFetch(base + path, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const result = r.status === 204 ? {} : await r.json();
    if (!r.ok) throw Error(result.error || 'Request failed');
    return result;
  }

  async function refresh() {
    try {
      const [a, m, n, p] = await Promise.all([
        call('/activity'),
        call('/me'),
        call('/notifications'),
        call('/payments').catch(() => ({ data: [] })),
      ]);
      setData(a);
      setMe(m);
      setNotifications(n.data || []);
      setPayments(p.data || []);
      setError('');
    } catch (e) {
      setError(friendlyError(e));
    }
  }

  useEffect(() => {
    refresh();
  }, [token]);

  async function action(path, body) {
    try {
      await call(path, 'POST', body);
      await refresh();
    } catch (e) {
      setError(friendlyError(e));
    }
  }

  async function markAllRead() {
    const unread = notifications.filter((n) => !n.read);
    if (!unread.length) return;
    try {
      await call('/notifications/read-all', 'POST', {});
      await refresh();
    } catch (e) {
      setError(friendlyError(e));
    }
  }

  function localDate(value) {
    const d = new Date(value);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  }

  async function sendOffer(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await call(`/bookings/${offer.id}/counteroffers`, 'POST', {
        startAt: new Date(offer.start).toISOString(),
        endAt: new Date(offer.end).toISOString(),
        amount: Number(offer.amount),
        note: offer.note,
      });
      setOffer(null);
      await refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function createAssignment(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await call(`/applications/${assignment.id}/assignment`, 'POST', {
        startAt: new Date(assignment.start).toISOString(),
        endAt: new Date(assignment.end).toISOString(),
        description: assignment.description,
        location: assignment.location,
        allowNegotiation: assignment.allowNegotiation,
      });
      setAssignment(null);
      await refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function openHistory(id) {
    try {
      const result = await call(`/bookings/${id}/history`);
      setHistory({ id, events: result.data });
      setError('');
    } catch (e) {
      setError(e.message);
    }
  }

  async function cancelBooking(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await call(`/bookings/${cancellation.id}/transition`, 'POST', {
        status: 'cancelled',
        ...(cancellation.reason.trim() ? { reason: cancellation.reason.trim() } : {}),
      });
      setCancellation(null);
      await refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function openThread(id) {
    try {
      const result = await call(`/bookings/${id}/messages`);
      setThread({ id, messages: result.data });
      setError('');
    } catch (e) {
      setError(e.message);
    }
  }

  async function sendMessage(e) {
    e.preventDefault();
    if (!message.trim()) return;
    try {
      await call(`/bookings/${thread.id}/messages`, 'POST', { message });
      setMessage('');
      await openThread(thread.id);
    } catch (err) {
      setError(err.message);
    }
  }

  async function showContact(id) {
    try {
      const result = await call(`/contact-requests/${id}/contact`);
      setContact(`${result.name}: ${result.email}`);
    } catch (e) {
      setError(e.message);
    }
  }

  const unreadCount = useMemo(() => notifications.filter((n) => !n.read).length, [notifications]);
  const qNorm = searchQuery.trim().toLowerCase();
  const matchesTerm = (...fields) =>
    !qNorm || fields.some((val) => String(val || '').toLowerCase().includes(qNorm));
  const filteredNotifications = useMemo(
    () => notifications.filter((n) => matchesTerm(n.type, n.sms_status, n.reference_id)),
    [notifications, qNorm]
  );
  const filteredBookings = useMemo(
    () =>
      (data?.bookings || []).filter((x) =>
        matchesTerm(x.description, x.location, x.status, x.requester_code, x.counterparty_name, x.counterparty_code, x.contact_phone)
      ),
    [data, qNorm]
  );
  const filteredApplications = useMemo(
    () =>
      (data?.applications || []).filter((x) =>
        matchesTerm(x.title, x.message, x.status, x.counterparty_name, x.counterparty_code)
      ),
    [data, qNorm]
  );
  const selected = filteredApplications.filter(x=>x.can_manage && ['viewed','submitted'].includes(x.status) && selection.includes(x.id));
  async function shortlistSelected() {
    setShortlisting(true);
    const failed = [];
    for (const row of selected) {
      try { await call('/applications/'+row.id+'/respond','POST',{status:'shortlisted'}); }
      catch { failed.push(row.id); }
    }
    setSelection(failed);
    await refresh();
    if (failed.length) setError(failed.length+' applications could not be shortlisted.');
    setShortlisting(false);
  }
  const filteredContacts = useMemo(
    () =>
      (data?.contacts || []).filter((x) =>
        matchesTerm(x.message, x.status, x.counterparty_name, x.counterparty_code)
      ),
    [data, qNorm]
  );

  const showSection = (name) => activeTab === 'all' || activeTab === name;

  return (
    <DashboardShell
      section="activity"
      title="My activity"
      description="Follow your notifications, applications, bookings, and conversations in one place."
      unreadCount={unreadCount}
      stats={
        data
          ? [
              { label: 'Bookings', value: data.bookings.length, note: 'Work agreements' },
              { label: 'Applications', value: data.applications.length, note: 'Kaam in motion' },
              { label: 'Contact requests', value: data.contacts.length, note: 'Direct connections' },
            ]
          : null
      }
      chart={
        data
          ? {
              title: 'Booking pipeline',
              items: [
                { label: 'Requested', value: data.bookings.filter((x) => x.status === 'requested').length },
                { label: 'Negotiating', value: data.bookings.filter((x) => x.status === 'negotiating').length },
                {
                  label: 'Active',
                  value: data.bookings.filter((x) => ['confirmed', 'in_progress'].includes(x.status)).length,
                },
                { label: 'Completed', value: data.bookings.filter((x) => x.status === 'completed').length },
                {
                  label: 'Closed / Cancelled',
                  value: data.bookings.filter((x) => ['cancelled', 'declined'].includes(x.status)).length,
                },
              ],
            }
          : null
      }
    >
      {error && (
        <p className="notice error" role="alert">
          {error}
        </p>
      )}
      {contact && (
        <p className="notice" role="status">
          {contact}
        </p>
      )}

      <div className="dashboard-search-bar">
        <Search size={16} aria-hidden="true" />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search name, KS code…"
          aria-label="Search activity by name, member code, or keyword"
        />
      </div>

      <div className="segmented-tabs" role="tablist" aria-label="Filter activity sections">
        {[
          ['all', 'All', null],
          ['bookings', 'Bookings', data?.bookings.length ?? 0],
          ['applications', 'Applications', data?.applications.length ?? 0],
          ['contacts', 'Contacts', data?.contacts.length ?? 0],
          ['payments', 'Payments', payments.length],
          ['notifications', 'Alerts', unreadCount || notifications.length],
        ].map(([key, label, count]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={activeTab === key}
            className={activeTab === key ? 'is-active' : ''}
            onClick={() => setActiveTab(key)}
          >
            <span>{label}</span>
            {count !== null && <em>{count}</em>}
          </button>
        ))}
      </div>

      {!data ? (
        <p className="activity-empty">Loading activity…</p>
      ) : (
        <>
          {showSection('notifications') && (
            <section className="activity-section">
              <div className="section-header-row">
                <h3>
                  <Bell size={16} aria-hidden="true" /> Notifications
                </h3>
                {unreadCount > 0 && (
                  <button type="button" className="text-link-btn" onClick={markAllRead}>
                    <CheckCheck size={14} aria-hidden="true" /> Mark all read
                  </button>
                )}
              </div>
              {filteredNotifications.length === 0 ? (
                <p className="activity-empty">{qNorm ? 'No matching notifications.' : 'No notifications yet.'}</p>
              ) : (
                filteredNotifications.map((n) => (
                  <div className={`activity-row ${!n.read ? 'is-unread' : ''}`} key={n.id}>
                    <div>
                      <p className="row-title">{n.type.replaceAll('_', ' ')}</p>
                      <small>
                        <span className={`status-pill ${n.read ? 'muted' : 'active'}`}>
                          {n.read ? 'Read' : 'Unread'}
                        </span>
                        {n.sms_status && n.sms_status !== 'not_enabled'
                          ? ` · SMS: ${n.sms_status.replaceAll('_', ' ')}`
                          : ''}
                      </small>
                    </div>
                    {!n.read && (
                      <div className="row-actions">
                        <button type="button" onClick={() => action(`/notifications/${n.id}/read`, {})}>
                          Mark read
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </section>
          )}

          {showSection('bookings') && (
            <section className="activity-section">
              <h3>
                <CalendarCheck size={16} aria-hidden="true" /> Bookings
              </h3>
              {filteredBookings.length === 0 ? (
                <div className="empty-inline-card">
                  <p className="activity-empty">{qNorm ? 'No matching bookings.' : 'No bookings yet. Find skilled people or kaam near you to get started.'}</p>
                  {!qNorm && (
                    <Link href="/" className="button outline small">
                      <Compass size={14} aria-hidden="true" /> Explore KaamSang
                    </Link>
                  )}
                </div>
              ) : (
                filteredBookings.map((x) => (
                  <div className="activity-row" key={x.id}>
                    <div className="row-main">
                      <p className="row-title">
                        {new Date(x.start_at).toLocaleString()} – {new Date(x.end_at).toLocaleString()}
                      </p>
                      {(x.counterparty_name || x.counterparty_code) && (
                        <small>
                          With: <strong>{x.counterparty_name || 'Member'}</strong>
                          {x.counterparty_code ? ` (${x.counterparty_code})` : ''}
                        </small>
                      )}
                      {x.description && <small>Work: {x.description}</small>}
                      {x.location && <small>Location: {x.location}</small>}
                      {(x.contact_phone || x.requester_code) && (
                        <small>
                          {[x.requester_code ? `Member ID: ${x.requester_code}` : '', x.contact_phone ? `Mobile: ${x.contact_phone}` : '']
                            .filter(Boolean)
                            .join(' · ')}
                        </small>
                      )}
                      <small className="row-meta-line">
                        <span className={`status-pill status-${x.status}`}>{x.status.replaceAll('_', ' ')}</span>
                        {x.payment_status && (
                          <span
                            className={`pay-pill ${
                              x.payment_status === 'advance_paid' || x.payment_status === 'settled_full'
                                ? 'is-settled'
                                : 'is-fee'
                            }`}
                          >
                            <ShieldCheck size={11} aria-hidden="true" />
                            {x.payment_status === 'advance_paid'
                              ? `Advance Paid (₹${Number(x.amount_paid || 0).toLocaleString('en-IN')})`
                              : x.payment_status === 'settled_full'
                              ? `Settled Full (₹${Number(x.amount_paid || 0).toLocaleString('en-IN')})`
                              : `Fee Paid ₹${Number(x.platform_fee || 0).toLocaleString('en-IN')} · Due ₹${Number(
                                  x.balance_due || 0
                                ).toLocaleString('en-IN')}`}
                          </span>
                        )}
                        {x.receipt_no && <span> · {x.receipt_no}</span>}
                        {x.post_id && <span> · Work assignment</span>}
                        {x.agreed_amount !== undefined && <span> · Agreed ₹{x.agreed_amount}</span>}
                        <span> · Negotiation: {x.allow_negotiation === false ? 'Locked' : 'Allowed'}</span>
                      </small>
                      {x.current_offer && (
                        <small className="offer-callout">
                          Proposed terms: {new Date(x.current_offer.start_at).toLocaleString()} –{' '}
                          {new Date(x.current_offer.end_at).toLocaleString()} · ₹{x.current_offer.amount}
                          {x.current_offer.note ? ` · "${x.current_offer.note}"` : ''}
                        </small>
                      )}
                    </div>
                    <div className="row-actions">
                      <button type="button" data-tip="View status timeline" onClick={() => openHistory(x.id)}>
                        <History size={13} aria-hidden="true" /> History
                      </button>
                      <button type="button" data-tip="Open booking messages" onClick={() => openThread(x.id)}>
                        <MessageSquare size={13} aria-hidden="true" /> Chat
                      </button>
                      {x.allow_negotiation !== false &&
                        ['requested', 'negotiating'].includes(x.status) &&
                        (!x.current_offer || x.current_offer.proposed_by !== me?.id) && (
                          <button
                            type="button"
                            onClick={() =>
                              setOffer({
                                id: x.id,
                                start: localDate(x.current_offer?.start_at || x.start_at),
                                end: localDate(x.current_offer?.end_at || x.end_at),
                                amount: x.current_offer?.amount ?? '',
                                note: '',
                              })
                            }
                          >
                            Propose terms
                          </button>
                        )}
                      {x.status === 'negotiating' &&
                        x.current_offer &&
                        x.current_offer.proposed_by !== me?.id && (
                          <>
                            <button
                              type="button"
                              className="btn-primary-sm"
                              onClick={() =>
                                action(`/bookings/${x.id}/counteroffers/${x.current_offer.id}/respond`, {
                                  status: 'accepted',
                                })
                              }
                            >
                              Accept terms
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                action(`/bookings/${x.id}/counteroffers/${x.current_offer.id}/respond`, {
                                  status: 'declined',
                                })
                              }
                            >
                              Decline terms
                            </button>
                          </>
                        )}
                      {(x.requested_by === x.worker_id ? x.customer_id === me?.id : x.worker_id === me?.id) &&
                        x.status === 'requested' && (
                          <>
                            <button
                              type="button"
                              className="btn-primary-sm"
                              onClick={() => action(`/bookings/${x.id}/respond`, { status: 'confirmed' })}
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => action(`/bookings/${x.id}/respond`, { status: 'declined' })}
                            >
                              Decline
                            </button>
                          </>
                        )}
                      {x.worker_id === me?.id && x.status === 'confirmed' && (
                        <button
                          type="button"
                          className="btn-primary-sm"
                          onClick={() => action(`/bookings/${x.id}/transition`, { status: 'in_progress' })}
                        >
                          Start work
                        </button>
                      )}
                      {x.worker_id === me?.id && x.status === 'in_progress' && (
                        <button
                          type="button"
                          className="btn-primary-sm"
                          onClick={() => action(`/bookings/${x.id}/transition`, { status: 'completed' })}
                        >
                          Complete
                        </button>
                      )}
                      {x.status === 'completed' && (
                        <button type="button" onClick={() => setReview({ id: x.id, rating: '5', text: '' })}>
                          <Star size={13} aria-hidden="true" /> Review
                        </button>
                      )}
                      {Number(x.balance_due) > 0 &&
                        (x.requested_by === x.worker_id ? x.worker_id : x.customer_id) === me?.id &&
                        ['requested', 'negotiating', 'confirmed', 'in_progress', 'completed'].includes(x.status) && (
                          <button
                            type="button"
                            className="btn-primary-sm"
                            onClick={() => {
                              setSettleMethod('upi');
                              setSettleRef('');
                              setSettleTarget(x);
                            }}
                          >
                            <CreditCard size={13} aria-hidden="true" /> Pay balance ₹
                            {Number(x.balance_due).toLocaleString('en-IN')}
                          </button>
                        )}
                      {['requested', 'negotiating', 'confirmed'].includes(x.status) && (
                        <button type="button" onClick={() => setCancellation({ id: x.id, reason: '' })}>
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </section>
          )}

          {showSection('applications') && (
            <section className="activity-section">
              <h3>
                <Users size={16} aria-hidden="true" /> Applications
              </h3>
              {selected.length > 0 && (
                <button className="button dark small" type="button" disabled={shortlisting} onClick={shortlistSelected}>
                  Shortlist selected ({selected.length})
                </button>
              )}
              {filteredApplications.length === 0 ? (
                <div className="empty-inline-card">
                  <p className="activity-empty">{qNorm ? 'No matching applications.' : 'No kaam applications yet.'}</p>
                  {!qNorm && (
                    <Link href="/" className="button dark small">
                      <Compass size={14} aria-hidden="true" /> Browse open kaam
                    </Link>
                  )}
                </div>
              ) : (
                filteredApplications.map((x) => (
                  <div className="activity-row" key={x.id}>
                    <div className="row-main">
                      <p className="row-title">
                        {x.can_manage && ['submitted','viewed'].includes(x.status) && (
                          <input type="checkbox" aria-label={'Select application for '+x.title}
                            disabled={shortlisting} checked={selection.includes(x.id)}
                            onChange={event=>setSelection(event.target.checked ? [...selection,x.id] : selection.filter(id=>id!==x.id))} />
                        )}
                        {x.title}: {x.message}
                        {x.screening_question && <><br /><strong>{x.screening_question}</strong> {x.screening_answer}</>}
                      </p>
                      {(x.counterparty_name || x.counterparty_code) && (
                        <small>
                          Member: <strong>{x.counterparty_name || 'Account'}</strong>
                          {x.counterparty_code ? ` (${x.counterparty_code})` : ''}
                        </small>
                      )}
                      <small>
                        <span className={`status-pill status-${x.status}`}>{x.status}</span>
                      </small>
                    </div>
                    <div className="row-actions">
                      {x.user_id === me?.id && x.status === 'offered' && (
                        <>
                          <button
                            type="button"
                            className="btn-primary-sm"
                            onClick={() => action(`/applications/${x.id}/offer-response`, { status: 'accepted' })}
                          >
                            Accept offer
                          </button>
                          <button
                            type="button"
                            onClick={() => action(`/applications/${x.id}/offer-response`, { status: 'declined' })}
                          >
                            Decline offer
                          </button>
                        </>
                      )}
                      {x.user_id === me?.id && ['submitted', 'viewed', 'shortlisted', 'offered'].includes(x.status) && (
                        <button type="button" onClick={() => action(`/applications/${x.id}/withdraw`, {})}>
                          Withdraw
                        </button>
                      )}
                      {x.can_manage && x.status === 'accepted' && (
                        <button
                          type="button"
                          className="btn-primary-sm"
                          onClick={() =>
                            setAssignment({
                              id: x.id,
                              title: x.title,
                              start: '',
                              end: '',
                              description: '',
                              location: '',
                              allowNegotiation: true,
                            })
                          }
                        >
                          Schedule assignment
                        </button>
                      )}
                      {x.can_manage && ['submitted', 'viewed'].includes(x.status) && (
                        <button
                          type="button"
                          onClick={() => action(`/applications/${x.id}/respond`, { status: 'shortlisted' })}
                        >
                          Shortlist
                        </button>
                      )}
                      {x.can_manage && x.status === 'shortlisted' && (
                        <button
                          type="button"
                          className="btn-primary-sm"
                          onClick={() => action(`/applications/${x.id}/respond`, { status: 'offered' })}
                        >
                          Send offer
                        </button>
                      )}
                      {x.can_manage && ['submitted', 'viewed', 'shortlisted'].includes(x.status) && (
                        <button
                          type="button"
                          onClick={() => action(`/applications/${x.id}/respond`, { status: 'rejected' })}
                        >
                          Reject
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </section>
          )}

          {showSection('contacts') && (
            <section className="activity-section">
              <h3>
                <MessageSquare size={16} aria-hidden="true" /> Contact requests
              </h3>
              {filteredContacts.length === 0 ? (
                <p className="activity-empty">{qNorm ? 'No matching contact requests.' : 'No contact requests yet.'}</p>
              ) : (
                filteredContacts.map((x) => (
                  <div className="activity-row" key={x.id}>
                    <div className="row-main">
                      <p className="row-title">{x.message}</p>
                      {(x.counterparty_name || x.counterparty_code) && (
                        <small>
                          Member: <strong>{x.counterparty_name || 'Account'}</strong>
                          {x.counterparty_code ? ` (${x.counterparty_code})` : ''}
                        </small>
                      )}
                      <small>
                        <span className={`status-pill status-${x.status}`}>{x.status}</span>
                      </small>
                    </div>
                    <div className="row-actions">
                      {x.target_id === me?.id && x.status === 'pending' && (
                        <>
                          <button
                            type="button"
                            className="btn-primary-sm"
                            onClick={() => action(`/contact-requests/${x.id}/respond`, { status: 'accepted' })}
                          >
                            Accept &amp; share email
                          </button>
                          <button
                            type="button"
                            onClick={() => action(`/contact-requests/${x.id}/respond`, { status: 'declined' })}
                          >
                            Decline
                          </button>
                        </>
                      )}
                      {x.requester_id === me?.id && x.status === 'accepted' && (
                        <button type="button" className="btn-primary-sm" onClick={() => showContact(x.id)}>
                          View contact
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </section>
          )}
          {showSection('payments') && (
            <section className="activity-section">
              <h3>
                <CreditCard size={16} aria-hidden="true" /> Payment receipts
              </h3>
              {payments.length === 0 ? (
                <p className="activity-empty">No payment receipts yet.</p>
              ) : (
                payments.map((p) => (
                  <div className="activity-row" key={p.id}>
                    <div className="row-main">
                      <p className="row-title">
                        {p.receipt_no} · {p.target_title || 'Booking payment'}
                      </p>
                      <small>
                        <span className={`pay-pill ${p.balance_due === 0 ? 'is-settled' : 'is-fee'}`}>
                          {p.payment_mode === 'full_advance'
                            ? 'Full Advance'
                            : p.payment_mode === 'balance_settlement'
                            ? 'Balance Settled'
                            : 'Platform Fee Paid'}
                        </span>
                        <span>
                          {' '}
                          · Paid ₹{Number(p.amount_paid_now || 0).toLocaleString('en-IN')} via{' '}
                          {String(p.payment_method || 'upi').toUpperCase()}
                        </span>
                        {Number(p.balance_due) > 0 && (
                          <span> · Due later ₹{Number(p.balance_due).toLocaleString('en-IN')}</span>
                        )}
                      </small>
                    </div>
                  </div>
                ))
              )}
            </section>
          )}
        </>
      )}

      <ModalDialog
        open={Boolean(settleTarget)}
        onClose={() => setSettleTarget(null)}
        eyebrow="SETTLE BALANCE"
        title="Pay remaining booking balance"
        idPrefix="settle-modal"
      >
        {settleTarget && (
          <form
            className="manage-form"
            onSubmit={async (e) => {
              e.preventDefault();
              setSaving(true);
              try {
                const result = await call(`/bookings/${settleTarget.id}/settle-balance`, 'POST', {
                  paymentMethod: settleMethod,
                  paymentAccount: settleRef.trim(),
                });
                if (result.razorpay) await verifyCheckout(base, token, result.razorpay);
                setSettleTarget(null);
                await refresh();
              } catch (err) {
                setError(friendlyError(err));
              } finally {
                setSaving(false);
              }
            }}
          >
            <p className="activity-empty">
              Remaining service balance: <strong>₹{Number(settleTarget.balance_due || 0).toLocaleString('en-IN')}</strong>
            </p>
            <PaymentMode />
            <Select
              showLabel
              label="Payment method"
              value={settleMethod}
              onChange={setSettleMethod}
              options={[
                { value: 'upi', label: 'UPI (GPay / PhonePe / Paytm)' },
                { value: 'card', label: 'Debit / Credit Card' },
                { value: 'netbanking', label: 'NetBanking' },
                { value: 'wallet', label: 'Wallet' },
              ]}
            />
            <label>
              <span>Reference / UPI ID (optional)</span>
              <input
                maxLength={80}
                placeholder="e.g. vijay@upi"
                value={settleRef}
                onChange={(e) => setSettleRef(e.target.value)}
              />
            </label>
            <button disabled={saving} type="submit" className="button dark">
              {saving ? 'Processing…' : `Pay ₹${Number(settleTarget.balance_due || 0).toLocaleString('en-IN')} now`}
            </button>
          </form>
        )}
      </ModalDialog>

      {/* Modal: Booking History Timeline */}
      <ModalDialog
        open={Boolean(history)}
        onClose={() => setHistory(null)}
        eyebrow="TIMELINE"
        title="Booking history"
        idPrefix="history-modal"
      >
        {history && (
          <div className="timeline-list">
            {history.events.length === 0 ? (
              <p className="activity-empty">No recorded history is available for this booking.</p>
            ) : (
              history.events.map((event) => (
                <div className="timeline-item" key={event.id}>
                  <span className="timeline-dot" aria-hidden="true" />
                  <div>
                    <strong>
                      {event.type.replaceAll('_', ' ')} → {event.to_status}
                    </strong>
                    <small>
                      {event.actor_id === me?.id ? 'You' : 'Other party'} ·{' '}
                      {new Date(event.created_at).toLocaleString()}
                    </small>
                    {event.reason && <small>Reason: {event.reason}</small>}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </ModalDialog>

      {/* Modal: Booking Chat Thread */}
      <ModalDialog
        open={Boolean(thread)}
        onClose={() => setThread(null)}
        eyebrow="CONVERSATION"
        title="Booking messages"
        idPrefix="thread-modal"
      >
        {thread && (
          <div className="chat-thread">
            <div className="chat-messages">
              {thread.messages.length === 0 ? (
                <p className="activity-empty">No messages yet. Say hello!</p>
              ) : (
                thread.messages.map((m) => {
                  const mine = m.sender_id === me?.id;
                  return (
                    <div key={m.id} className={`chat-bubble ${mine ? 'is-mine' : 'is-theirs'}`}>
                      <small>{mine ? 'You' : 'Other party'}</small>
                      <p>{m.message}</p>
                    </div>
                  );
                })
              )}
            </div>
            <form className="chat-compose" onSubmit={sendMessage}>
              <input
                aria-label="Message"
                placeholder="Write a message..."
                value={message}
                required
                maxLength={2000}
                onChange={(e) => setMessage(e.target.value)}
              />
              <button type="submit" className="button dark small">
                <Send size={14} aria-hidden="true" /> Send
              </button>
            </form>
          </div>
        )}
      </ModalDialog>

      {/* Modal: Propose Counteroffer Terms */}
      <ModalDialog
        open={Boolean(offer)}
        onClose={() => setOffer(null)}
        eyebrow="NEGOTIATE"
        title="Propose booking terms"
        className="booking-dialog"
        idPrefix="offer-modal"
      >
        {offer && (
          <form className="booking-form" onSubmit={sendOffer}>
            <DateTimeField
              label="Start"
              required
              value={offer.start}
              onChange={(value) => setOffer({ ...offer, start: value })}
            />
            <DateTimeField
              label="End"
              required
              value={offer.end}
              onChange={(value) => setOffer({ ...offer, end: value })}
            />
            <label>
              <span>Total amount in ₹</span>
              <input
                type="number"
                min="0"
                step="any"
                required
                value={offer.amount}
                onChange={(e) => setOffer({ ...offer, amount: e.target.value })}
              />
            </label>
            <label>
              <span>Note</span>
              <input
                maxLength={500}
                placeholder="Optional terms note"
                value={offer.note}
                onChange={(e) => setOffer({ ...offer, note: e.target.value })}
              />
            </label>
            <button disabled={saving} type="submit" className="button dark">
              {saving ? 'Sending…' : 'Send proposal'}
            </button>
          </form>
        )}
      </ModalDialog>

      {/* Modal: Cancel Booking */}
      <ModalDialog
        open={Boolean(cancellation)}
        onClose={() => setCancellation(null)}
        eyebrow="CANCELLATION"
        title="Cancel booking"
        idPrefix="cancel-modal"
      >
        {cancellation && (
          <form onSubmit={cancelBooking}>
            <label>
              <span>Reason (optional)</span>
              <input
                maxLength={500}
                placeholder="Let the other person know why"
                value={cancellation.reason}
                onChange={(e) => setCancellation({ ...cancellation, reason: e.target.value })}
              />
            </label>
            <button disabled={saving} type="submit" className="button dark">
              {saving ? 'Cancelling…' : 'Confirm cancellation'}
            </button>
          </form>
        )}
      </ModalDialog>

      {/* Modal: Review */}
      <ModalDialog
        open={Boolean(review)}
        onClose={() => setReview(null)}
        eyebrow="FEEDBACK"
        title="Write a review"
        idPrefix="review-modal"
      >
        {review && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await call(`/bookings/${review.id}/reviews`, 'POST', {
                  rating: Number(review.rating),
                  reviewText: review.text,
                });
                setReview(null);
                setContact('Review submitted. Thank you!');
              } catch (err) {
                setError(err.message);
              }
            }}
          >
            <Select
              showLabel
              label="Rating"
              value={review.rating}
              onChange={(value) => setReview({ ...review, rating: value })}
              options={[5, 4, 3, 2, 1].map((n) => ({
                value: String(n),
                label: `${n} ${n === 1 ? 'star' : 'stars'}`,
              }))}
            />
            <label>
              <span>Review comment</span>
              <textarea
                value={review.text}
                maxLength={1000}
                placeholder="Share your experience working together"
                onChange={(e) => setReview({ ...review, text: e.target.value })}
              />
            </label>
            <button type="submit" className="button dark">
              Submit review
            </button>
          </form>
        )}
      </ModalDialog>

      {/* Modal: Schedule Assignment */}
      <ModalDialog
        open={Boolean(assignment)}
        onClose={() => setAssignment(null)}
        eyebrow="ASSIGNMENT"
        title="Schedule assignment"
        className="booking-dialog"
        idPrefix="assign-modal"
      >
        {assignment && (
          <form className="booking-form" onSubmit={createAssignment}>
            <label>
              <span>Work description</span>
              <textarea
                required
                maxLength={2000}
                value={assignment.description}
                onChange={(e) => setAssignment({ ...assignment, description: e.target.value })}
              />
            </label>
            <label>
              <span>Work location</span>
              <input
                required
                maxLength={200}
                placeholder="City, area or Remote"
                value={assignment.location}
                onChange={(e) => setAssignment({ ...assignment, location: e.target.value })}
              />
            </label>
            <DateTimeField
              label="Start"
              required
              value={assignment.start}
              onChange={(value) => setAssignment({ ...assignment, start: value })}
            />
            <DateTimeField
              label="End"
              required
              value={assignment.end}
              onChange={(value) => setAssignment({ ...assignment, end: value })}
            />
            <label className="booking-toggle">
              <input
                type="checkbox"
                checked={assignment.allowNegotiation}
                onChange={(e) => setAssignment({ ...assignment, allowNegotiation: e.target.checked })}
              />
              <span>Allow negotiation</span>
            </label>
            <button disabled={saving} type="submit" className="button dark">
              {saving ? 'Scheduling…' : 'Request assignment'}
            </button>
          </form>
        )}
      </ModalDialog>
    </DashboardShell>
  );
}
