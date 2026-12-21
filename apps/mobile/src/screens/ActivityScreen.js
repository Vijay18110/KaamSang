import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  Bell,
  CalendarCheck,
  CheckCheck,
  Copy,
  CreditCard,
  History,
  MessageSquare,
  Phone,
  Search,
  Send,
  ShieldCheck,
  Star,
  Users,
  X,
} from 'lucide-react-native';
import { apiRequest, friendlyError } from '../api/client';
import { useApp } from '../context/AppContext';
import { COLORS as DEFAULT_COLORS, RADII } from '../theme';
import { formatLocalDateTime, formatTimeAgo, MAX_CONTENT_WIDTH, useResponsive } from '../utils/responsive';
import BrandHeader from '../components/BrandHeader';
import AreaPickerModal from '../components/AreaPickerModal';
import ActionSheetModal from '../components/ActionSheetModal';
import GuestShowcaseCard from '../components/GuestShowcaseCard';

const ALERT_LABELS = {
  booking_request: 'New booking request',
  booking_response: 'Booking response received',
  booking_counteroffer: 'New rate/time counteroffer',
  booking_offer_response: 'Counteroffer response',
  booking_update: 'Booking status updated',
  booking_message: 'New booking chat message',
  assignment_request: 'New work assignment request',
  application_update: 'Application status updated',
  offer_response: 'Kaam offer response',
  contact_request: 'New contact details request',
  contact_response: 'Contact request response',
  organization_invitation: 'Business team invitation',
  organization_invitation_response: 'Team invitation response',
};

function getStatusStyle(status, t = DEFAULT_COLORS) {
  const s = String(status || '').toLowerCase();
  if (['confirmed', 'completed', 'accepted', 'shortlisted', 'offered'].includes(s)) {
    return { bg: t.greenHalo, text: t.greenText };
  }
  if (['declined', 'cancelled', 'rejected', 'withdrawn'].includes(s)) {
    return { bg: t.redHalo, text: t.redText };
  }
  if (['negotiating', 'in_progress', 'viewed'].includes(s)) {
    return { bg: t.amberBg, text: t.amberText };
  }
  return { bg: t.surfaceTint, text: t.brand };
}

export default function ActivityScreen({ navigation }) {
  const { token, me, showToast, refreshUnreadCount, copyMemberCode, theme: COLORS } = useApp();
  const { horizontalPad } = useResponsive();
  const styles = useMemo(() => makeStyles(COLORS), [COLORS]);
  const [data, setData] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [areaModal, setAreaModal] = useState(false);
  const [authModal, setAuthModal] = useState('');

  const [thread, setThread] = useState(null);
  const [chatText, setChatText] = useState('');
  const [sendingChat, setSendingChat] = useState(false);
  const [history, setHistory] = useState(null);
  const [offerModal, setOfferModal] = useState(null);
  const [reviewModal, setReviewModal] = useState(null);
  const [cancelModal, setCancelModal] = useState(null);
  const [settleModal, setSettleModal] = useState(null);
  const [settling, setSettling] = useState(false);

  const loadActivity = useCallback(async () => {
    if (!token) {
      setData(null);
      setNotifications([]);
      setPayments([]);
      return;
    }
    setLoading(true);
    try {
      const [act, notif, pay] = await Promise.all([
        apiRequest('/activity', { auth: true }),
        apiRequest('/notifications', { auth: true }),
        apiRequest('/payments', { auth: true }).catch(() => ({ data: [] })),
      ]);
      setData(act);
      setNotifications(notif.data || []);
      setPayments(pay.data || []);
      refreshUnreadCount();
    } catch (err) {
      showToast(friendlyError(err), 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [refreshUnreadCount, showToast, token]);

  useEffect(() => {
    loadActivity();
  }, [loadActivity]);

  async function postAction(path, body = {}) {
    try {
      await apiRequest(path, { method: 'POST', auth: true, body });
      showToast('Updated.');
      await loadActivity();
    } catch (err) {
      showToast(friendlyError(err), 'error');
    }
  }

  async function openThread(booking) {
    try {
      const res = await apiRequest(`/bookings/${booking.id}/messages`, { auth: true });
      setThread({
        id: booking.id,
        title: booking.counterparty_name || 'Booking Chat',
        items: res.data || [],
      });
      setChatText('');
    } catch (err) {
      showToast(friendlyError(err), 'error');
    }
  }

  async function sendThreadMessage() {
    if (!thread || !chatText.trim() || sendingChat) return;
    setSendingChat(true);
    try {
      await apiRequest(`/bookings/${thread.id}/messages`, {
        method: 'POST',
        auth: true,
        body: { message: chatText.trim() },
      });
      setChatText('');
      const res = await apiRequest(`/bookings/${thread.id}/messages`, { auth: true });
      setThread((prev) => (prev ? { ...prev, items: res.data || [] } : prev));
    } catch (err) {
      showToast(friendlyError(err), 'error');
    } finally {
      setSendingChat(false);
    }
  }

  async function openHistory(bookingId) {
    try {
      const res = await apiRequest(`/bookings/${bookingId}/history`, { auth: true });
      setHistory({ id: bookingId, events: res.data || res.events || [] });
    } catch (err) {
      showToast(friendlyError(err), 'error');
    }
  }

  async function markNotifRead(n) {
    if (n.read) return;
    try {
      await apiRequest(`/notifications/${n.id}/read`, { method: 'POST', auth: true });
      setNotifications((prev) => prev.map((x) => (x.id === n.id ? { ...x, read: true } : x)));
      refreshUnreadCount();
    } catch {}
  }

  const qNorm = searchQuery.trim().toLowerCase();
  const match = (...vals) => !qNorm || vals.some((v) => String(v || '').toLowerCase().includes(qNorm));

  const filteredBookings = useMemo(
    () =>
      (data?.bookings || []).filter((x) =>
        match(x.description, x.location, x.status, x.requester_code, x.counterparty_name, x.counterparty_code)
      ),
    [data, qNorm]
  );
  const filteredApps = useMemo(
    () =>
      (data?.applications || []).filter((x) =>
        match(x.title, x.message, x.status, x.counterparty_name, x.counterparty_code)
      ),
    [data, qNorm]
  );
  const filteredContacts = useMemo(
    () =>
      (data?.contacts || []).filter((x) =>
        match(x.message, x.status, x.counterparty_name, x.counterparty_code)
      ),
    [data, qNorm]
  );
  const filteredNotifs = useMemo(
    () => notifications.filter((n) => match(n.type, ALERT_LABELS[n.type], n.sms_status)),
    [notifications, qNorm]
  );
  const filteredPayments = useMemo(
    () => payments.filter((p) => match(p.receipt_no, p.target_title, p.payment_method, p.payment_mode, p.status)),
    [payments, qNorm]
  );

  async function submitSettleBalance() {
    if (!settleModal || settling) return;
    setSettling(true);
    try {
      await apiRequest(`/bookings/${settleModal.id}/settle-balance`, {
        method: 'POST',
        auth: true,
        body: {
          paymentMethod: settleModal.method,
          paymentAccount: settleModal.account,
        },
      });
      showToast(`Settled ₹${settleModal.balance} in full.`);
      setSettleModal(null);
      await loadActivity();
    } catch (err) {
      showToast(friendlyError(err), 'error');
    } finally {
      setSettling(false);
    }
  }

  const unreadNotifs = notifications.filter((n) => !n.read).length;

  return (
    <View style={styles.container}>
      <BrandHeader
        onOpenArea={() => setAreaModal(true)}
        onOpenAuth={() => setAuthModal('auth/login')}
        onOpenProfile={() => navigation.navigate('Profile')}
      />

      {!token ? (
        <GuestShowcaseCard
          icon={CalendarCheck}
          eyebrow="LIVE ACTIVITY HUB"
          title="Track bookings & payments"
          subtitle="Manage upcoming bookings, negotiate rates in real time, and track platform fee & balance receipts."
          highlights={[
            'Live 1-on-1 chat & counteroffer proposals with members',
            'Instant fee receipts & one-tap balance settlement',
            'Real-time job application & contact request updates',
          ]}
          onSignIn={() => setAuthModal('auth/login')}
          onRegister={() => setAuthModal('auth/register')}
        />
      ) : (
        <ScrollView
          contentContainerStyle={[styles.scrollContent, { paddingHorizontal: horizontalPad }]}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadActivity();
              }}
            />
          }
        >
          <Text style={styles.pageTitle}>My activity</Text>

          <View style={styles.kpiRow}>
            <Pressable onPress={() => setActiveTab('bookings')} style={styles.kpiCard}>
              <Text style={styles.kpiNum}>{data?.bookings?.length ?? 0}</Text>
              <Text style={styles.kpiLabel}>Bookings</Text>
            </Pressable>
            <Pressable onPress={() => setActiveTab('applications')} style={styles.kpiCard}>
              <Text style={styles.kpiNum}>{data?.applications?.length ?? 0}</Text>
              <Text style={styles.kpiLabel}>Applications</Text>
            </Pressable>
            <Pressable onPress={() => setActiveTab('alerts')} style={[styles.kpiCard, unreadNotifs > 0 && styles.kpiCardHighlight]}>
              <Text style={[styles.kpiNum, unreadNotifs > 0 && { color: COLORS.greenText }]}>{unreadNotifs}</Text>
              <Text style={styles.kpiLabel}>Unread Alerts</Text>
            </Pressable>
          </View>

          <View style={styles.searchBar}>
            <Search size={16} color={COLORS.muted} />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search by name, KS code (KS9880668), or work..."
              placeholderTextColor={COLORS.mutedLight}
              style={styles.searchInput}
            />
            {!!searchQuery && (
              <Pressable onPress={() => setSearchQuery('')}>
                <X size={15} color={COLORS.muted} />
              </Pressable>
            )}
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14 }}>
            {[
              ['all', 'All'],
              ['bookings', `Bookings (${filteredBookings.length})`],
              ['payments', `Payments (${filteredPayments.length})`],
              ['applications', `Applications (${filteredApps.length})`],
              ['contacts', `Contacts (${filteredContacts.length})`],
              ['alerts', `Alerts (${filteredNotifs.length})`],
            ].map(([key, label]) => (
              <Pressable
                key={key}
                onPress={() => setActiveTab(key)}
                style={[styles.tabPill, activeTab === key && styles.tabPillActive]}
              >
                <Text style={[styles.tabPillText, activeTab === key && styles.tabPillTextActive]}>{label}</Text>
              </Pressable>
            ))}
          </ScrollView>

          {loading && !data ? (
            <ActivityIndicator size="large" color={COLORS.brand} style={{ marginTop: 30 }} />
          ) : (
            <>
              {(activeTab === 'all' || activeTab === 'alerts') && (
                <View style={styles.section}>
                  <View style={styles.sectionHead}>
                    <View style={styles.sectionTitleRow}>
                      <Bell size={16} color={COLORS.brand} />
                      <Text style={styles.sectionTitle}>Alerts</Text>
                    </View>
                    {unreadNotifs > 0 && (
                      <Pressable
                        onPress={async () => {
                          await Promise.all(
                            notifications
                              .filter((n) => !n.read)
                              .map((n) => apiRequest(`/notifications/${n.id}/read`, { method: 'POST', auth: true }))
                          );
                          loadActivity();
                        }}
                        style={styles.linkBtn}
                      >
                        <CheckCheck size={14} color={COLORS.greenText} />
                        <Text style={styles.linkBtnText}>Mark all read</Text>
                      </Pressable>
                    )}
                  </View>
                  {filteredNotifs.length === 0 ? (
                    <Text style={styles.emptySmall}>No alerts yet.</Text>
                  ) : (
                    filteredNotifs.slice(0, 12).map((n) => (
                      <Pressable
                        key={n.id}
                        onPress={() => markNotifRead(n)}
                        style={[styles.rowCard, !n.read && styles.unreadCard]}
                      >
                        <View style={styles.rowTop}>
                          <Text style={styles.rowTitle}>
                            {ALERT_LABELS[n.type] || n.type.replaceAll('_', ' ')}
                          </Text>
                          <Text style={styles.timeTiny}>{formatTimeAgo(n.created_at)}</Text>
                        </View>
                        <Text style={styles.rowMeta}>
                          {n.read ? 'Read' : 'Tap to mark as read'}
                          {n.sms_status ? ` · SMS: ${n.sms_status}` : ''}
                        </Text>
                      </Pressable>
                    ))
                  )}
                </View>
              )}

              {(activeTab === 'all' || activeTab === 'bookings') && (
                <View style={styles.section}>
                  <View style={styles.sectionTitleRow}>
                    <CalendarCheck size={16} color={COLORS.brand} />
                    <Text style={styles.sectionTitle}>Bookings</Text>
                  </View>
                  {filteredBookings.length === 0 ? (
                    <Text style={styles.emptySmall}>No bookings found.</Text>
                  ) : (
                    filteredBookings.map((x) => {
                      const badge = getStatusStyle(x.status, COLORS);
                      const canRespond =
                        (x.requested_by === x.worker_id ? x.customer_id === me?.id : x.worker_id === me?.id) &&
                        x.status === 'requested';
                      const canNegotiate =
                        x.allow_negotiation !== false &&
                        ['requested', 'negotiating'].includes(x.status) &&
                        (!x.current_offer || x.current_offer.proposed_by !== me?.id);
                      const canAcceptCounter =
                        x.status === 'negotiating' && x.current_offer && x.current_offer.proposed_by !== me?.id;

                      return (
                        <View key={x.id} style={styles.rowCard}>
                          <View style={styles.rowTop}>
                            <Text style={styles.rowTitle} numberOfLines={1}>
                              {formatLocalDateTime(x.start_at) || new Date(x.start_at).toLocaleDateString()}
                            </Text>
                            <View style={[styles.statusBadge, { backgroundColor: badge.bg }]}>
                              <Text style={[styles.statusBadgeText, { color: badge.text }]}>
                                {x.status.replaceAll('_', ' ')}
                              </Text>
                            </View>
                          </View>

                          {(x.counterparty_name || x.counterparty_code) && (
                            <View style={styles.peerRow}>
                              <Text style={styles.rowMeta}>With: {x.counterparty_name || 'Member'}</Text>
                              {!!x.counterparty_code && (
                                <Pressable onPress={() => copyMemberCode(x.counterparty_code)} style={styles.codeMini}>
                                  <Text style={styles.codeMiniText}>{x.counterparty_code}</Text>
                                  <Copy size={9} color={COLORS.greenText} />
                                </Pressable>
                              )}
                            </View>
                          )}
                          {!!x.description && <Text style={styles.rowDesc}>{x.description}</Text>}
                          {!!x.location && <Text style={styles.rowMeta}>Location: {x.location}</Text>}
                          {!!x.payment_status && (
                            <View style={styles.payStrip}>
                              <View
                                style={[
                                  styles.payBadge,
                                  (x.payment_status === 'advance_paid' || x.payment_status === 'settled_full')
                                    ? styles.payBadgeFull
                                    : styles.payBadgeFee,
                                ]}
                              >
                                <ShieldCheck
                                  size={12}
                                  color={
                                    (x.payment_status === 'advance_paid' || x.payment_status === 'settled_full')
                                      ? COLORS.greenText
                                      : '#92400e'
                                  }
                                />
                                <Text
                                  style={[
                                    styles.payBadgeText,
                                    (x.payment_status === 'advance_paid' || x.payment_status === 'settled_full')
                                      ? styles.payBadgeTextFull
                                      : styles.payBadgeTextFee,
                                  ]}
                                >
                                  {x.payment_status === 'advance_paid'
                                    ? `Advance paid ₹${x.amount_paid || 0}`
                                    : x.payment_status === 'settled_full'
                                    ? `Paid in full ₹${x.amount_paid || 0}`
                                    : `Fee paid ₹${x.amount_paid || x.platform_fee || 0} · Balance ₹${x.balance_due || 0}`}
                                </Text>
                              </View>
                              {!!x.receipt_no && (
                                <Text style={styles.receiptMeta}>Receipt {x.receipt_no}</Text>
                              )}
                            </View>
                          )}
                          {!!x.agreed_amount && (
                            <Text style={styles.offerCallout}>Agreed amount: ₹{x.agreed_amount}</Text>
                          )}
                          {!!x.current_offer && (
                            <Text style={styles.offerCallout}>
                              Proposed offer: ₹{x.current_offer.amount}
                              {x.current_offer.note ? ` · "${x.current_offer.note}"` : ''}
                            </Text>
                          )}

                          <View style={styles.actionWrap}>
                            <Pressable onPress={() => openHistory(x.id)} style={styles.smallBtn}>
                              <History size={12} color={COLORS.inkSoft} />
                              <Text style={styles.smallBtnText}>Timeline</Text>
                            </Pressable>
                            <Pressable onPress={() => openThread(x)} style={styles.smallBtn}>
                              <MessageSquare size={12} color={COLORS.inkSoft} />
                              <Text style={styles.smallBtnText}>Chat</Text>
                            </Pressable>
                            {!!x.contact_phone && (
                              <Pressable
                                onPress={() => Linking.openURL(`tel:${x.contact_phone}`)}
                                style={styles.smallBtn}
                              >
                                <Phone size={12} color={COLORS.greenText} />
                                <Text style={[styles.smallBtnText, { color: COLORS.greenText }]}>Call</Text>
                              </Pressable>
                            )}
                            {canRespond && (
                              <>
                                <Pressable
                                  onPress={() => postAction(`/bookings/${x.id}/respond`, { status: 'confirmed' })}
                                  style={styles.smallPrimaryBtn}
                                >
                                  <Text style={styles.smallPrimaryText}>Confirm</Text>
                                </Pressable>
                                <Pressable
                                  onPress={() => postAction(`/bookings/${x.id}/respond`, { status: 'declined' })}
                                  style={styles.smallBtn}
                                >
                                  <Text style={styles.smallBtnText}>Decline</Text>
                                </Pressable>
                              </>
                            )}
                            {canNegotiate && (
                              <Pressable
                                onPress={() =>
                                  setOfferModal({
                                    id: x.id,
                                    startAt: x.current_offer?.start_at || x.start_at,
                                    endAt: x.current_offer?.end_at || x.end_at,
                                    amount: String(x.current_offer?.amount ?? ''),
                                    note: '',
                                  })
                                }
                                style={styles.smallBtn}
                              >
                                <Text style={styles.smallBtnText}>Propose terms</Text>
                              </Pressable>
                            )}
                            {canAcceptCounter && (
                              <>
                                <Pressable
                                  onPress={() =>
                                    postAction(`/bookings/${x.id}/counteroffers/${x.current_offer.id}/respond`, {
                                      status: 'accepted',
                                    })
                                  }
                                  style={styles.smallPrimaryBtn}
                                >
                                  <Text style={styles.smallPrimaryText}>Accept offer</Text>
                                </Pressable>
                                <Pressable
                                  onPress={() =>
                                    postAction(`/bookings/${x.id}/counteroffers/${x.current_offer.id}/respond`, {
                                      status: 'declined',
                                    })
                                  }
                                  style={styles.smallBtn}
                                >
                                  <Text style={styles.smallBtnText}>Decline offer</Text>
                                </Pressable>
                              </>
                            )}
                            {x.worker_id === me?.id && x.status === 'confirmed' && (
                              <Pressable
                                onPress={() => postAction(`/bookings/${x.id}/transition`, { status: 'in_progress' })}
                                style={styles.smallPrimaryBtn}
                              >
                                <Text style={styles.smallPrimaryText}>Start work</Text>
                              </Pressable>
                            )}
                            {x.worker_id === me?.id && x.status === 'in_progress' && (
                              <Pressable
                                onPress={() => postAction(`/bookings/${x.id}/transition`, { status: 'completed' })}
                                style={styles.smallPrimaryBtn}
                              >
                                <Text style={styles.smallPrimaryText}>Complete</Text>
                              </Pressable>
                            )}
                            {(x.requested_by === x.worker_id ? x.worker_id : x.customer_id) === me?.id &&
                              Number(x.balance_due) > 0 &&
                              ['requested', 'negotiating', 'confirmed', 'in_progress', 'completed'].includes(x.status) && (
                              <Pressable
                                onPress={() =>
                                  setSettleModal({
                                    id: x.id,
                                    title: x.counterparty_name || x.description || 'Booking',
                                    balance: Number(x.balance_due),
                                    method: 'upi',
                                    account: '',
                                  })
                                }
                                style={[styles.smallBtn, styles.payBalanceBtn]}
                              >
                                <CreditCard size={12} color={COLORS.greenText} />
                                <Text style={styles.payBalanceBtnText}>Pay balance ₹{x.balance_due}</Text>
                              </Pressable>
                            )}
                            {x.status === 'completed' && (
                              <Pressable
                                onPress={() => setReviewModal({ id: x.id, rating: 5, comment: '' })}
                                style={styles.smallBtn}
                              >
                                <Star size={12} color={COLORS.accent} />
                                <Text style={styles.smallBtnText}>Leave Review</Text>
                              </Pressable>
                            )}
                            {['requested', 'negotiating', 'confirmed'].includes(x.status) && (
                              <Pressable
                                onPress={() => setCancelModal({ id: x.id, reason: '' })}
                                style={styles.smallBtn}
                              >
                                <Text style={[styles.smallBtnText, { color: COLORS.redText }]}>Cancel</Text>
                              </Pressable>
                            )}
                          </View>
                        </View>
                      );
                    })
                  )}
                </View>
              )}

              {(activeTab === 'all' || activeTab === 'applications') && (
                <View style={styles.section}>
                  <View style={styles.sectionTitleRow}>
                    <Users size={16} color={COLORS.brand} />
                    <Text style={styles.sectionTitle}>Applications</Text>
                  </View>
                  {filteredApps.length === 0 ? (
                    <Text style={styles.emptySmall}>No applications found.</Text>
                  ) : (
                    filteredApps.map((x) => {
                      const badge = getStatusStyle(x.status, COLORS);
                      return (
                        <View key={x.id} style={styles.rowCard}>
                          <View style={styles.rowTop}>
                            <Text style={[styles.rowTitle, { flex: 1 }]}>{x.title || 'Work Application'}</Text>
                            <View style={[styles.statusBadge, { backgroundColor: badge.bg }]}>
                              <Text style={[styles.statusBadgeText, { color: badge.text }]}>{x.status}</Text>
                            </View>
                          </View>
                          {(x.counterparty_name || x.counterparty_code) && (
                            <View style={styles.peerRow}>
                              <Text style={styles.rowMeta}>Member: {x.counterparty_name}</Text>
                              {!!x.counterparty_code && (
                                <Pressable onPress={() => copyMemberCode(x.counterparty_code)} style={styles.codeMini}>
                                  <Text style={styles.codeMiniText}>{x.counterparty_code}</Text>
                                  <Copy size={9} color={COLORS.greenText} />
                                </Pressable>
                              )}
                            </View>
                          )}
                          <Text style={styles.rowDesc}>{x.message}</Text>
                          <View style={styles.actionWrap}>
                            {x.can_manage && x.status === 'submitted' && (
                              <Pressable
                                onPress={() => postAction(`/applications/${x.id}/respond`, { status: 'shortlisted' })}
                                style={styles.smallPrimaryBtn}
                              >
                                <Text style={styles.smallPrimaryText}>Shortlist</Text>
                              </Pressable>
                            )}
                            {x.can_manage && x.status === 'shortlisted' && (
                              <Pressable
                                onPress={() => postAction(`/applications/${x.id}/respond`, { status: 'offered' })}
                                style={styles.smallPrimaryBtn}
                              >
                                <Text style={styles.smallPrimaryText}>Send offer</Text>
                              </Pressable>
                            )}
                            {x.user_id === me?.id && x.status === 'offered' && (
                              <>
                                <Pressable
                                  onPress={() => postAction(`/applications/${x.id}/offer-response`, { status: 'accepted' })}
                                  style={styles.smallPrimaryBtn}
                                >
                                  <Text style={styles.smallPrimaryText}>Accept offer</Text>
                                </Pressable>
                                <Pressable
                                  onPress={() => postAction(`/applications/${x.id}/offer-response`, { status: 'declined' })}
                                  style={styles.smallBtn}
                                >
                                  <Text style={styles.smallBtnText}>Decline</Text>
                                </Pressable>
                              </>
                            )}
                            {x.user_id === me?.id && ['submitted', 'viewed', 'shortlisted'].includes(x.status) && (
                              <Pressable
                                onPress={() => postAction(`/applications/${x.id}/withdraw`)}
                                style={styles.smallBtn}
                              >
                                <Text style={styles.smallBtnText}>Withdraw</Text>
                              </Pressable>
                            )}
                          </View>
                        </View>
                      );
                    })
                  )}
                </View>
              )}

              {(activeTab === 'all' || activeTab === 'contacts') && (
                <View style={styles.section}>
                  <View style={styles.sectionTitleRow}>
                    <MessageSquare size={16} color={COLORS.brand} />
                    <Text style={styles.sectionTitle}>Contact requests</Text>
                  </View>
                  {filteredContacts.length === 0 ? (
                    <Text style={styles.emptySmall}>No contact requests found.</Text>
                  ) : (
                    filteredContacts.map((x) => {
                      const badge = getStatusStyle(x.status, COLORS);
                      return (
                        <View key={x.id} style={styles.rowCard}>
                          <View style={styles.rowTop}>
                            <Text style={[styles.rowTitle, { flex: 1 }]}>{x.message}</Text>
                            <View style={[styles.statusBadge, { backgroundColor: badge.bg }]}>
                              <Text style={[styles.statusBadgeText, { color: badge.text }]}>{x.status}</Text>
                            </View>
                          </View>
                          {(x.counterparty_name || x.counterparty_code) && (
                            <View style={styles.peerRow}>
                              <Text style={styles.rowMeta}>Member: {x.counterparty_name}</Text>
                              {!!x.counterparty_code && (
                                <Pressable onPress={() => copyMemberCode(x.counterparty_code)} style={styles.codeMini}>
                                  <Text style={styles.codeMiniText}>{x.counterparty_code}</Text>
                                  <Copy size={9} color={COLORS.greenText} />
                                </Pressable>
                              )}
                            </View>
                          )}
                          <View style={styles.actionWrap}>
                            {x.target_id === me?.id && x.status === 'pending' && (
                              <>
                                <Pressable
                                  onPress={() => postAction(`/contact-requests/${x.id}/respond`, { status: 'accepted' })}
                                  style={styles.smallPrimaryBtn}
                                >
                                  <Text style={styles.smallPrimaryText}>Accept & share email</Text>
                                </Pressable>
                                <Pressable
                                  onPress={() => postAction(`/contact-requests/${x.id}/respond`, { status: 'declined' })}
                                  style={styles.smallBtn}
                                >
                                  <Text style={styles.smallBtnText}>Decline</Text>
                                </Pressable>
                              </>
                            )}
                            {x.requester_id === me?.id && x.status === 'accepted' && (
                              <Pressable
                                onPress={async () => {
                                  try {
                                    const u = await apiRequest(`/contact-requests/${x.id}/contact`, { auth: true });
                                    showToast(`${u.name}: ${u.email}`);
                                  } catch (err) {
                                    showToast(friendlyError(err), 'error');
                                  }
                                }}
                                style={styles.smallPrimaryBtn}
                              >
                                <Text style={styles.smallPrimaryText}>View email</Text>
                              </Pressable>
                            )}
                          </View>
                        </View>
                      );
                    })
                  )}
                </View>
              )}

              {(activeTab === 'all' || activeTab === 'payments') && (
                <View style={styles.section}>
                  <View style={styles.sectionTitleRow}>
                    <CreditCard size={16} color={COLORS.accent} />
                    <Text style={styles.sectionTitle}>Payment receipts ({filteredPayments.length})</Text>
                  </View>
                  {filteredPayments.length === 0 ? (
                    <Text style={styles.emptySmall}>No booking payments yet.</Text>
                  ) : (
                    filteredPayments.map((p) => {
                      const isFull = p.payment_mode === 'full_advance' || Number(p.balance_due) === 0;
                      return (
                        <View key={p.id} style={styles.rowCard}>
                          <View style={styles.rowTop}>
                            <Text style={[styles.rowTitle, { flex: 1 }]} numberOfLines={1}>
                              {p.target_title || 'KaamSang Booking'}
                            </Text>
                            <View style={[styles.payBadge, isFull ? styles.payBadgeFull : styles.payBadgeFee]}>
                              <Text style={[styles.payBadgeText, isFull ? styles.payBadgeTextFull : styles.payBadgeTextFee]}>
                                ₹{p.amount_paid_now}
                              </Text>
                            </View>
                          </View>
                          <Text style={styles.rowMeta}>
                            {p.receipt_no} · {p.payment_method} ·{' '}
                            {p.payment_mode === 'full_advance' ? 'Full Advance' : 'Platform Fee'}
                            {Number(p.balance_due) > 0 ? ` · Balance due ₹${p.balance_due}` : ' · ₹0 due'}
                          </Text>
                          {!!p.created_at && (
                            <Text style={styles.timeTiny}>{formatTimeAgo(p.created_at)}</Text>
                          )}
                        </View>
                      );
                    })
                  )}
                </View>
              )}
            </>
          )}
        </ScrollView>
      )}

      {/* Chat Modal */}
      <Modal visible={Boolean(thread)} animationType="slide" transparent onRequestClose={() => setThread(null)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.handle} />
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>Chat · {thread?.title}</Text>
              <Pressable onPress={() => setThread(null)} style={styles.closeIconBtn}>
                <X size={18} color={COLORS.ink} />
              </Pressable>
            </View>
            <ScrollView style={{ maxHeight: 320 }} contentContainerStyle={{ paddingVertical: 6 }}>
              {(thread?.items || []).length === 0 ? (
                <Text style={styles.emptySmall}>No messages yet. Say hello!</Text>
              ) : (
                thread.items.map((m) => {
                  const isMine = m.sender_id === me?.id;
                  return (
                    <View key={m.id} style={[styles.chatBubble, isMine && styles.chatBubbleMine]}>
                      <Text style={[styles.chatText, isMine && { color: COLORS.white }]}>
                        {m.message || m.text}
                      </Text>
                      <Text style={[styles.chatTime, isMine && { color: 'rgba(255,255,255,0.75)' }]}>
                        {new Date(m.created_at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}
                      </Text>
                    </View>
                  );
                })
              )}
            </ScrollView>
            <View style={styles.chatComposer}>
              <TextInput
                value={chatText}
                onChangeText={setChatText}
                placeholder="Write a message..."
                placeholderTextColor={COLORS.mutedLight}
                style={[styles.input, { flex: 1, marginBottom: 0 }]}
              />
              <Pressable onPress={sendThreadMessage} disabled={sendingChat} style={styles.sendBtn}>
                {sendingChat ? (
                  <ActivityIndicator size="small" color={COLORS.white} />
                ) : (
                  <Send size={16} color={COLORS.white} />
                )}
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* History Modal */}
      <Modal visible={Boolean(history)} animationType="slide" transparent onRequestClose={() => setHistory(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.handle} />
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>Booking Timeline</Text>
              <Pressable onPress={() => setHistory(null)} style={styles.closeIconBtn}>
                <X size={18} color={COLORS.ink} />
              </Pressable>
            </View>
            <ScrollView style={{ maxHeight: 340 }}>
              {(history?.events || []).length === 0 ? (
                <Text style={styles.emptySmall}>No timeline events recorded yet.</Text>
              ) : (
                history.events.map((ev, i) => (
                  <View key={ev.id || i} style={styles.timelineRow}>
                    <View style={styles.timelineDot} />
                    <View style={styles.timelineCard}>
                      <Text style={styles.rowTitle}>{ev.type?.replaceAll('_', ' ')}</Text>
                      <Text style={styles.rowMeta}>
                        {ev.from_status ? `${ev.from_status} → ` : ''}
                        {ev.to_status || ''} · {new Date(ev.created_at).toLocaleString('en-IN')}
                      </Text>
                      {!!ev.reason && <Text style={styles.rowDesc}>Reason: {ev.reason}</Text>}
                    </View>
                  </View>
                ))
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Counteroffer Modal */}
      <Modal visible={Boolean(offerModal)} animationType="slide" transparent onRequestClose={() => setOfferModal(null)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.handle} />
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>Propose Terms</Text>
              <Pressable onPress={() => setOfferModal(null)} style={styles.closeIconBtn}>
                <X size={18} color={COLORS.ink} />
              </Pressable>
            </View>
            <TextInput
              value={offerModal?.amount || ''}
              onChangeText={(v) => setOfferModal((p) => ({ ...p, amount: v }))}
              keyboardType="numeric"
              placeholder="Amount (₹)"
              placeholderTextColor={COLORS.mutedLight}
              style={styles.input}
            />
            <TextInput
              value={offerModal?.note || ''}
              onChangeText={(v) => setOfferModal((p) => ({ ...p, note: v }))}
              placeholder="Optional note (e.g. includes material)"
              placeholderTextColor={COLORS.mutedLight}
              style={styles.input}
            />
            <Pressable
              onPress={async () => {
                await postAction(`/bookings/${offerModal.id}/counteroffers`, {
                  startAt: offerModal.startAt,
                  endAt: offerModal.endAt,
                  amount: Number(offerModal.amount),
                  note: offerModal.note,
                });
                setOfferModal(null);
              }}
              style={styles.primaryBtn}
            >
              <Text style={styles.primaryBtnText}>Send counteroffer</Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Review Modal */}
      <Modal visible={Boolean(reviewModal)} animationType="slide" transparent onRequestClose={() => setReviewModal(null)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.handle} />
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>Leave a Review</Text>
              <Pressable onPress={() => setReviewModal(null)} style={styles.closeIconBtn}>
                <X size={18} color={COLORS.ink} />
              </Pressable>
            </View>
            <Text style={styles.starPrompt}>Tap to rate ({reviewModal?.rating || 5} / 5)</Text>
            <View style={styles.starRow}>
              {[1, 2, 3, 4, 5].map((num) => {
                const active = num <= (reviewModal?.rating || 5);
                return (
                  <Pressable
                    key={num}
                    onPress={() => setReviewModal((p) => ({ ...p, rating: num }))}
                    style={styles.starBtn}
                  >
                    <Star
                      size={28}
                      color={active ? '#d97706' : COLORS.borderStrong}
                      fill={active ? '#f59e0b' : 'none'}
                    />
                  </Pressable>
                );
              })}
            </View>
            <TextInput
              value={reviewModal?.comment || ''}
              onChangeText={(v) => setReviewModal((p) => ({ ...p, comment: v }))}
              placeholder="Share your experience..."
              placeholderTextColor={COLORS.mutedLight}
              multiline
              numberOfLines={3}
              style={[styles.input, { minHeight: 80, textAlignVertical: 'top' }]}
            />
            <Pressable
              onPress={async () => {
                await postAction(`/bookings/${reviewModal.id}/reviews`, {
                  rating: Math.max(1, Math.min(5, Number(reviewModal.rating) || 5)),
                  reviewText: String(reviewModal.comment || '').trim(),
                });
                setReviewModal(null);
              }}
              style={styles.primaryBtn}
            >
              <Text style={styles.primaryBtnText}>Submit review</Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Cancel Modal */}
      <Modal visible={Boolean(cancelModal)} animationType="slide" transparent onRequestClose={() => setCancelModal(null)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.handle} />
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>Cancel Booking</Text>
              <Pressable onPress={() => setCancelModal(null)} style={styles.closeIconBtn}>
                <X size={18} color={COLORS.ink} />
              </Pressable>
            </View>
            <TextInput
              value={cancelModal?.reason || ''}
              onChangeText={(v) => setCancelModal((p) => ({ ...p, reason: v }))}
              placeholder="Reason for cancellation (optional)"
              placeholderTextColor={COLORS.mutedLight}
              style={styles.input}
            />
            <Pressable
              onPress={async () => {
                const payload = { status: 'cancelled' };
                if (cancelModal.reason?.trim()) payload.reason = cancelModal.reason.trim();
                await postAction(`/bookings/${cancelModal.id}/transition`, payload);
                setCancelModal(null);
              }}
              style={[styles.primaryBtn, { backgroundColor: '#9f1239' }]}
            >
              <Text style={styles.primaryBtnText}>Confirm cancellation</Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Settle Balance Modal */}
      <Modal visible={Boolean(settleModal)} animationType="slide" transparent onRequestClose={() => setSettleModal(null)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.handle} />
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>Settle Balance</Text>
              <Pressable onPress={() => setSettleModal(null)} style={styles.closeIconBtn}>
                <X size={18} color={COLORS.ink} />
              </Pressable>
            </View>
            <Text style={styles.rowMeta}>
              Pay remaining ₹{settleModal?.balance || 0} for {settleModal?.title || 'this booking'}.
            </Text>
            <Text style={[styles.starPrompt, { marginTop: 10 }]}>Payment method</Text>
            <View style={styles.methodRow}>
              {[
                ['upi', 'UPI'],
                ['card', 'Card'],
                ['netbanking', 'Bank'],
                ['wallet', 'Wallet'],
              ].map(([mVal, mLabel]) => {
                const active = settleModal?.method === mVal;
                return (
                  <Pressable
                    key={mVal}
                    onPress={() => setSettleModal((p) => ({ ...p, method: mVal }))}
                    style={[styles.methodChip, active && styles.methodChipActive]}
                  >
                    <Text style={[styles.methodChipText, active && styles.methodChipTextActive]}>{mLabel}</Text>
                  </Pressable>
                );
              })}
            </View>
            <TextInput
              value={settleModal?.account || ''}
              onChangeText={(v) => setSettleModal((p) => ({ ...p, account: v }))}
              placeholder="UPI ID / Last 4 digits (optional)"
              placeholderTextColor={COLORS.mutedLight}
              style={styles.input}
            />
            <Pressable
              onPress={submitSettleBalance}
              disabled={settling}
              style={[styles.primaryBtn, settling && { opacity: 0.7 }]}
            >
              <Text style={styles.primaryBtnText}>
                {settling ? 'Processing...' : `Pay remaining ₹${settleModal?.balance || 0}`}
              </Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <AreaPickerModal visible={areaModal} onClose={() => setAreaModal(false)} />
      <ActionSheetModal modal={authModal} onClose={() => setAuthModal('')} onSuccess={loadActivity} />
    </View>
  );
}

function makeStyles(COLORS) {
  return StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.cream },
  scrollContent: {
    width: '100%',
    maxWidth: MAX_CONTENT_WIDTH,
    alignSelf: 'center',
    paddingTop: 14,
    paddingBottom: 118,
  },
  pageTitle: { fontSize: 23, fontWeight: '800', color: COLORS.ink, marginBottom: 12 },
  kpiRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  kpiCard: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 10,
    alignItems: 'center',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: COLORS.colorScheme === 'dark' ? 0.25 : 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  kpiCardHighlight: {
    backgroundColor: COLORS.accentSoft,
  },
  kpiNum: { fontSize: 19, fontWeight: '800', color: COLORS.ink },
  kpiLabel: { fontSize: 11, fontWeight: '700', color: COLORS.muted, marginTop: 2 },
  guestBox: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 10 },
  guestTitle: { fontSize: 20, fontWeight: '800', color: COLORS.ink },
  guestSub: { fontSize: 13.5, color: COLORS.muted, textAlign: 'center', marginBottom: 6 },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.surface,
    borderRadius: 15,
    paddingHorizontal: 12,
    marginBottom: 12,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: COLORS.colorScheme === 'dark' ? 0.2 : 0.04,
    shadowRadius: 10,
    elevation: 2,
  },
  searchInput: { flex: 1, fontSize: 13.5, color: COLORS.ink, paddingVertical: 10 },
  tabPill: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.pill,
    paddingHorizontal: 13,
    paddingVertical: 7,
    marginRight: 7,
  },
  tabPillActive: { backgroundColor: COLORS.brand },
  tabPillText: { fontSize: 12, fontWeight: '700', color: COLORS.inkSoft },
  tabPillTextActive: { color: COLORS.white },
  section: { marginBottom: 18 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 },
  sectionTitle: { fontSize: 15.5, fontWeight: '800', color: COLORS.ink },
  linkBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  linkBtnText: { fontSize: 12, fontWeight: '700', color: COLORS.greenText },
  emptySmall: { fontSize: 13, color: COLORS.muted, marginBottom: 8 },
  rowCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: 15,
    marginBottom: 11,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: COLORS.colorScheme === 'dark' ? 0.24 : 0.05,
    shadowRadius: 14,
    elevation: 3,
  },
  unreadCard: { backgroundColor: COLORS.accentSoft },
  rowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  rowTitle: { fontSize: 13.5, fontWeight: '800', color: COLORS.ink },
  timeTiny: { fontSize: 11, fontWeight: '600', color: COLORS.mutedLight },
  statusBadge: {
    borderRadius: RADII.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  statusBadgeText: {
    fontSize: 10.5,
    fontWeight: '800',
    textTransform: 'capitalize',
  },
  peerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
  },
  codeMini: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: COLORS.surfaceTint,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADII.pill,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  codeMiniText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: COLORS.greenText,
  },
  rowMeta: { fontSize: 12, color: COLORS.muted, marginTop: 3 },
  rowDesc: { fontSize: 12.5, color: COLORS.inkSoft, marginTop: 4, lineHeight: 18 },
  offerCallout: { fontSize: 12, fontWeight: '700', color: COLORS.brand, marginTop: 5 },
  actionWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  smallBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.cream,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  smallBtnText: { fontSize: 11.5, fontWeight: '700', color: COLORS.inkSoft },
  smallPrimaryBtn: {
    backgroundColor: COLORS.brand,
    borderRadius: 8,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  smallPrimaryText: { fontSize: 11.5, fontWeight: '700', color: COLORS.white },
  primaryBtn: {
    backgroundColor: COLORS.brandDark,
    borderRadius: RADII.md,
    paddingHorizontal: 18,
    paddingVertical: 13,
    alignItems: 'center',
    marginBottom: 8,
  },
  primaryBtnText: { color: COLORS.white, fontSize: 13.5, fontWeight: '800' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(14,34,24,0.48)',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  modalSheet: {
    width: '100%',
    maxWidth: 620,
    backgroundColor: COLORS.cream,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 18,
    paddingTop: 10,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 99,
    backgroundColor: COLORS.borderStrong,
    alignSelf: 'center',
    marginBottom: 10,
  },
  modalHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  modalTitle: { fontSize: 18, fontWeight: '800', color: COLORS.ink, flex: 1 },
  closeIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: COLORS.ink,
    marginBottom: 10,
  },
  chatBubble: {
    alignSelf: 'flex-start',
    maxWidth: '82%',
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 10,
    marginBottom: 8,
  },
  chatBubbleMine: {
    alignSelf: 'flex-end',
    backgroundColor: COLORS.brand,
    borderColor: COLORS.brand,
  },
  chatText: { fontSize: 13.5, color: COLORS.ink },
  chatTime: { fontSize: 10, color: COLORS.mutedLight, marginTop: 3 },
  chatComposer: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  sendBtn: {
    backgroundColor: COLORS.brand,
    borderRadius: RADII.sm,
    padding: 12,
  },
  timelineRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginBottom: 10,
  },
  timelineDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: COLORS.accent,
    marginTop: 6,
  },
  timelineCard: {
    flex: 1,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.sm,
    padding: 10,
  },
  starPrompt: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.inkSoft,
    marginBottom: 8,
  },
  starRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 12,
    marginBottom: 14,
  },
  starBtn: {
    padding: 4,
  },
  payStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
  },
  payBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: RADII.pill,
    borderWidth: 1,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  payBadgeFull: {
    backgroundColor: '#f0fdf4',
    borderColor: '#bbf7d0',
  },
  payBadgeFee: {
    backgroundColor: '#fffbeb',
    borderColor: '#fde68a',
  },
  payBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  payBadgeTextFull: {
    color: COLORS.greenText,
  },
  payBadgeTextFee: {
    color: '#92400e',
  },
  receiptMeta: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.muted,
  },
  payBalanceBtn: {
    backgroundColor: '#f0fdf4',
    borderColor: '#86efac',
  },
  payBalanceBtnText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: COLORS.greenText,
  },
  methodRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  methodChip: {
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    borderRadius: RADII.pill,
    paddingHorizontal: 13,
    paddingVertical: 6,
  },
  methodChipActive: {
    backgroundColor: COLORS.brand,
    borderColor: COLORS.brand,
  },
  methodChipText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.inkSoft,
  },
  methodChipTextActive: {
    color: COLORS.white,
  },
  });
}
