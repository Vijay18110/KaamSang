import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import {
  ArrowRight,
  Award,
  BriefcaseBusiness,
  Building2,
  Calendar,
  Clock,
  Copy,
  Globe,
  MapPin,
  MessageCircle,
  Phone,
  Share2,
  Star,
  UserCheck,
  X,
} from 'lucide-react-native';
import { apiRequest, friendlyError } from '../api/client';
import { useApp } from '../context/AppContext';
import { COVER_PRESETS, RADII } from '../theme';
import { formatLocalDateTime, formatTimeAgo } from '../utils/responsive';

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const PROFILE_TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'slots', label: 'Slots' },
  { id: 'skills', label: 'Skills' },
  { id: 'kaam', label: 'Kaam Posts' },
  { id: 'reviews', label: 'Reviews' },
];

export default function PublicProfileModal() {
  const { publicProfileTarget, closePublicProfile, theme, copyMemberCode } = useApp();
  const visible = Boolean(publicProfileTarget?.id);
  const identifier = publicProfileTarget?.id || '';

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('overview');

  const styles = useMemo(() => makeStyles(theme), [theme]);

  useEffect(() => {
    if (!visible || !identifier) return;
    setActiveTab(publicProfileTarget?.initialTab || 'overview');
    let alive = true;
    setLoading(true);
    setError('');
    setData(null);
    apiRequest(`/users/${encodeURIComponent(identifier)}/public`)
      .then((res) => {
        if (alive) setData(res);
      })
      .catch((err) => {
        if (alive) setError(friendlyError(err, 'Could not load public profile'));
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [identifier, publicProfileTarget?.initialTab, visible]);

  const user = data?.user;
  const avail = data?.availability;
  const listings = data?.listings || [];
  const workPosts = data?.work_posts || [];
  const organizations = data?.organizations || [];
  const reviews = data?.reviews || [];
  const ratingSummary = data?.rating_summary || { count: 0, average: null };
  const stats = data?.stats || {};

  const isUnavailable =
    user?.availability_status === 'unavailable' ||
    avail?.status === 'unavailable' ||
    user?.is_available === false;

  const coverColors = useMemo(() => {
    const raw = user?.cover_url || '';
    const preset = COVER_PRESETS.find((p) => p.id === raw);
    if (preset) return preset.colors;
    return [theme.heroStart, theme.heroEnd];
  }, [theme.heroEnd, theme.heroStart, user?.cover_url]);

  const hasCoverPhoto = Boolean(user?.cover_url && !user.cover_url.startsWith('preset:'));

  const handleShare = async () => {
    if (!user) return;
    const code = user.user_code || user.id;
    try {
      await Share.share({
        message: `${user.name}${code ? ` (${code})` : ''} on KaamSang — ${
          user.primary_skill || 'Local Services & Work'
        }${user.city ? ` in ${user.city}` : ''}\nhttps://kaamsang.in/u/${encodeURIComponent(code)}`,
      });
    } catch {}
  };

  if (!visible) return null;

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={closePublicProfile}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.topRow}>
            <Text style={styles.topEyebrow}>PUBLIC MEMBER PROFILE</Text>
            <View style={styles.topActions}>
              {!!user && (
                <Pressable onPress={handleShare} style={styles.iconCircle}>
                  <Share2 size={15} color={theme.ink} />
                </Pressable>
              )}
              <Pressable onPress={closePublicProfile} style={styles.iconCircle}>
                <X size={17} color={theme.ink} />
              </Pressable>
            </View>
          </View>

          {loading ? (
            <View style={styles.centerBox}>
              <ActivityIndicator size="large" color={theme.brand} />
              <Text style={styles.mutedText}>Loading profile details...</Text>
            </View>
          ) : error ? (
            <View style={styles.centerBox}>
              <Text style={styles.errTitle}>Could not open profile</Text>
              <Text style={styles.mutedText}>{error}</Text>
            </View>
          ) : !user ? null : (
            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={styles.heroCard}>
                <View style={styles.coverBox}>
                  {hasCoverPhoto ? (
                    <Image source={{ uri: user.cover_url }} style={StyleSheet.absoluteFill} />
                  ) : (
                    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none">
                      <Defs>
                        <LinearGradient id="pubCoverGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                          <Stop offset="0%" stopColor={coverColors[0]} />
                          <Stop offset="100%" stopColor={coverColors[1]} />
                        </LinearGradient>
                      </Defs>
                      <Rect x="0" y="0" width="100%" height="100%" fill="url(#pubCoverGrad)" />
                    </Svg>
                  )}
                </View>

                <View style={styles.heroBody}>
                  <View style={styles.avatarRow}>
                    <View style={styles.avatar}>
                      {user.avatar_url ? (
                        <Image source={{ uri: user.avatar_url }} style={styles.avatarImg} />
                      ) : (
                        <Text style={styles.avatarInitial}>{(user.name || 'K').charAt(0).toUpperCase()}</Text>
                      )}
                    </View>
                    <View style={[styles.availPill, isUnavailable && styles.availPillBad]}>
                      <View style={[styles.availDot, isUnavailable && { backgroundColor: theme.redDot }]} />
                      <Text style={[styles.availText, isUnavailable && { color: theme.redText }]}>
                        {isUnavailable
                          ? 'Unavailable'
                          : user.availability_status === 'available_now'
                          ? 'Available now'
                          : 'Schedule open'}
                      </Text>
                    </View>
                  </View>

                  <Text style={styles.name}>{user.name}</Text>

                  <View style={styles.badgeRow}>
                    {!!user.user_code && (
                      <Pressable onPress={() => copyMemberCode(user.user_code)} style={styles.codePill}>
                        <Text style={styles.codePillText}>{user.user_code}</Text>
                        <Copy size={11} color={theme.brand} />
                      </Pressable>
                    )}
                    {!!user.primary_skill && (
                      <View style={styles.metaChip}>
                        <Award size={12} color={theme.accent} />
                        <Text style={styles.metaChipText}>{user.primary_skill}</Text>
                      </View>
                    )}
                    {ratingSummary.average != null && (
                      <View style={styles.ratingBadge}>
                        <Star size={12} color="#b45309" fill="#f59e0b" />
                        <Text style={styles.ratingText}>
                          {ratingSummary.average} ({ratingSummary.count})
                        </Text>
                      </View>
                    )}
                  </View>

                  <View style={styles.locRow}>
                    {!!user.city && (
                      <View style={styles.inlineMeta}>
                        <MapPin size={12} color={theme.muted} />
                        <Text style={styles.inlineMetaText}>
                          {[user.city, user.state, user.country].filter(Boolean).join(', ')}
                        </Text>
                      </View>
                    )}
                    {!!user.language && (
                      <View style={styles.inlineMeta}>
                        <Globe size={12} color={theme.muted} />
                        <Text style={styles.inlineMetaText}>{user.language}</Text>
                      </View>
                    )}
                  </View>

                  {!!user.bio && <Text style={styles.bio}>{user.bio}</Text>}

                  {!isUnavailable && user.phone && (
                    <View style={styles.contactBtns}>
                      <Pressable
                        onPress={() => Linking.openURL(`tel:${user.phone}`)}
                        style={styles.callBtn}
                      >
                        <Phone size={14} color={theme.greenText} />
                        <Text style={styles.callBtnText}>Call {user.phone}</Text>
                      </Pressable>
                      <Pressable
                        onPress={() =>
                          Linking.openURL(
                            `https://wa.me/${user.phone.replace(/[^\d]/g, '')}?text=${encodeURIComponent(
                              `Namaste ${user.name}, I saw your KaamSang profile (${user.user_code || ''}).`
                            )}`
                          )
                        }
                        style={styles.waBtn}
                      >
                        <MessageCircle size={14} color="#15803d" />
                        <Text style={styles.waBtnText}>WhatsApp</Text>
                      </Pressable>
                    </View>
                  )}

                  <View style={styles.kpiRow}>
                    <View style={styles.kpiTile}>
                      <Text style={styles.kpiVal}>{stats.active_listings ?? listings.length}</Text>
                      <Text style={styles.kpiLbl}>Skills</Text>
                    </View>
                    <View style={styles.kpiTile}>
                      <Text style={styles.kpiVal}>{stats.published_posts ?? workPosts.length}</Text>
                      <Text style={styles.kpiLbl}>Kaam Posts</Text>
                    </View>
                    <View style={styles.kpiTile}>
                      <Text style={styles.kpiVal}>{stats.completed_bookings ?? 0}</Text>
                      <Text style={styles.kpiLbl}>Completed</Text>
                    </View>
                    <View style={styles.kpiTile}>
                      <Text style={styles.kpiVal}>{ratingSummary.count}</Text>
                      <Text style={styles.kpiLbl}>Reviews</Text>
                    </View>
                  </View>
                </View>
              </View>

              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabsScroll}>
                {PROFILE_TABS.map((t) => {
                  const active = activeTab === t.id;
                  return (
                    <Pressable
                      key={t.id}
                      onPress={() => setActiveTab(t.id)}
                      style={[styles.tabPill, active && styles.tabPillActive]}
                    >
                      <Text style={[styles.tabPillText, active && styles.tabPillTextActive]}>{t.label}</Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              {activeTab === 'overview' && (
                <View style={styles.sectionBox}>
                  <Text style={styles.sectionTitle}>Experience & Background</Text>
                  {Number.isFinite(user.experience_years) && (
                    <View style={styles.highlightRow}>
                      <UserCheck size={15} color={theme.brand} />
                      <Text style={styles.highlightText}>
                        {user.experience_years} years total hands-on experience
                      </Text>
                    </View>
                  )}
                  {(user.experiences || []).length === 0 ? (
                    <Text style={styles.mutedText}>No itemized work history added yet.</Text>
                  ) : (
                    user.experiences.map((exp, idx) => (
                      <View key={exp.id || idx} style={styles.subCard}>
                        <Text style={styles.subTitle}>{exp.title}</Text>
                        <Text style={styles.subMeta}>
                          {[exp.organization, exp.years != null ? `${exp.years} yrs` : '', exp.location]
                            .filter(Boolean)
                            .join(' · ')}
                        </Text>
                        {!!exp.description && <Text style={styles.subDesc}>{exp.description}</Text>}
                      </View>
                    ))
                  )}

                  {organizations.length > 0 && (
                    <>
                      <Text style={[styles.sectionTitle, { marginTop: 14 }]}>Organizations</Text>
                      {organizations.map((org) => (
                        <View key={org.id} style={styles.subCard}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                            <Building2 size={14} color={theme.brand} />
                            <Text style={styles.subTitle}>{org.name}</Text>
                          </View>
                          <Text style={styles.subMeta}>
                            {[org.business_type, org.city].filter(Boolean).join(' · ')}
                          </Text>
                        </View>
                      ))}
                    </>
                  )}
                </View>
              )}

              {activeTab === 'slots' && (
                <View style={styles.sectionBox}>
                  <Text style={styles.sectionTitle}>Weekly Schedule</Text>
                  <View style={styles.slotsGrid}>
                    {DAY_NAMES.map((dayName, dayIdx) => {
                      const daySlots = (avail?.slots || []).filter((s) => Number(s.day) === dayIdx);
                      return (
                        <View key={dayName} style={styles.dayRow}>
                          <Text style={styles.dayLabel}>{dayName}</Text>
                          <Text style={styles.dayVal}>
                            {daySlots.length
                              ? daySlots.map((s) => `${s.start} – ${s.end}`).join(', ')
                              : 'Not set'}
                          </Text>
                        </View>
                      );
                    })}
                  </View>

                  {(avail?.upcoming_bookings || []).length > 0 && (
                    <>
                      <Text style={[styles.sectionTitle, { marginTop: 14 }]}>Upcoming Booked Windows</Text>
                      {avail.upcoming_bookings.map((b, i) => (
                        <View key={b.id || i} style={styles.subCard}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                            <Calendar size={13} color={theme.accent} />
                            <Text style={styles.subMeta}>
                              {formatLocalDateTime(b.start_at)} → {formatLocalDateTime(b.end_at)}
                            </Text>
                          </View>
                        </View>
                      ))}
                    </>
                  )}
                </View>
              )}

              {activeTab === 'skills' && (
                <View style={styles.sectionBox}>
                  <Text style={styles.sectionTitle}>Active Skills ({listings.length})</Text>
                  {listings.length === 0 ? (
                    <Text style={styles.mutedText}>No active skills published.</Text>
                  ) : (
                    listings.map((item) => (
                      <View key={item.id} style={styles.subCard}>
                        <Text style={styles.itemCat}>{item.category}</Text>
                        <Text style={styles.subTitle}>{item.title}</Text>
                        <Text style={styles.subMeta}>
                          ₹{Number(item.rate || 0).toLocaleString('en-IN')} / {item.rate_type} ·{' '}
                          {[item.locality, item.city].filter(Boolean).join(', ')}
                        </Text>
                        {!!item.description && <Text style={styles.subDesc}>{item.description}</Text>}
                        {!isUnavailable && publicProfileTarget?.onBookItem && (
                          <Pressable
                            onPress={() => {
                              const cb = publicProfileTarget.onBookItem;
                              closePublicProfile();
                              cb({ ...item, provider_name: user.name, provider_code: user.user_code });
                            }}
                            style={styles.inlineActionBtn}
                          >
                            <Text style={styles.inlineActionText}>Request booking</Text>
                            <ArrowRight size={13} color="#ffffff" />
                          </Pressable>
                        )}
                      </View>
                    ))
                  )}
                </View>
              )}

              {activeTab === 'kaam' && (
                <View style={styles.sectionBox}>
                  <Text style={styles.sectionTitle}>Published Kaam Posts ({workPosts.length})</Text>
                  {workPosts.length === 0 ? (
                    <Text style={styles.mutedText}>No active work posts right now.</Text>
                  ) : (
                    workPosts.map((post) => (
                      <View key={post.id} style={styles.subCard}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                          <Text style={styles.itemCat}>{post.category}</Text>
                          <Text style={styles.subMeta}>{formatTimeAgo(post.created_at)}</Text>
                        </View>
                        <Text style={styles.subTitle}>{post.title}</Text>
                        <Text style={styles.subMeta}>
                          ₹{Number(post.budget || 0).toLocaleString('en-IN')} / {post.work_type} ·{' '}
                          {post.open_slots ?? post.headcount} open ·{' '}
                          {[post.locality, post.city].filter(Boolean).join(', ')}
                        </Text>
                        {!!post.description && <Text style={styles.subDesc}>{post.description}</Text>}
                        {!isUnavailable && publicProfileTarget?.onApplyItem && (
                          <Pressable
                            onPress={() => {
                              const cb = publicProfileTarget.onApplyItem;
                              closePublicProfile();
                              cb({ ...post, hirer_name: user.name, hirer_code: user.user_code });
                            }}
                            style={styles.inlineActionBtn}
                          >
                            <BriefcaseBusiness size={13} color="#ffffff" />
                            <Text style={styles.inlineActionText}>Apply / Book</Text>
                          </Pressable>
                        )}
                      </View>
                    ))
                  )}
                </View>
              )}

              {activeTab === 'reviews' && (
                <View style={styles.sectionBox}>
                  <Text style={styles.sectionTitle}>Reviews ({reviews.length})</Text>
                  {reviews.length === 0 ? (
                    <Text style={styles.mutedText}>No reviews yet.</Text>
                  ) : (
                    reviews.map((rev, idx) => (
                      <View key={rev.id || idx} style={styles.subCard}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                          <Text style={styles.subTitle}>{rev.reviewer_name || 'Verified Member'}</Text>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                            <Star size={12} color="#b45309" fill="#f59e0b" />
                            <Text style={styles.subTitle}>{rev.rating}/5</Text>
                          </View>
                        </View>
                        {!!rev.comment && <Text style={styles.subDesc}>{rev.comment}</Text>}
                      </View>
                    ))
                  )}
                </View>
              )}

              <View style={{ height: 24 }} />
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
}

function makeStyles(t) {
  return StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: 'rgba(10, 12, 22, 0.56)',
      justifyContent: 'flex-end',
    },
    sheet: {
      backgroundColor: t.cream,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      paddingHorizontal: 16,
      paddingTop: 14,
      paddingBottom: 20,
      maxHeight: '92%',
      minHeight: '55%',
    },
    topRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 12,
    },
    topEyebrow: {
      fontSize: 10.5,
      fontWeight: '800',
      letterSpacing: 1.1,
      color: t.brand,
    },
    topActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    iconCircle: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    centerBox: {
      paddingVertical: 54,
      alignItems: 'center',
      gap: 10,
    },
    errTitle: {
      fontSize: 16,
      fontWeight: '800',
      color: t.redText,
    },
    mutedText: {
      fontSize: 13,
      color: t.muted,
    },
    heroCard: {
      backgroundColor: t.surface,
      borderRadius: RADII.xl,
      overflow: 'hidden',
      marginBottom: 12,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: t.colorScheme === 'dark' ? 0.25 : 0.06,
      shadowRadius: 14,
      elevation: 3,
    },
    coverBox: {
      height: 92,
      width: '100%',
    },
    heroBody: {
      paddingHorizontal: 16,
      paddingBottom: 16,
    },
    avatarRow: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      justifyContent: 'space-between',
      marginTop: -30,
      marginBottom: 10,
    },
    avatar: {
      width: 64,
      height: 64,
      borderRadius: 32,
      backgroundColor: t.brand,
      borderWidth: 3,
      borderColor: t.surface,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
    avatarImg: {
      width: '100%',
      height: '100%',
    },
    avatarInitial: {
      color: '#ffffff',
      fontSize: 24,
      fontWeight: '800',
    },
    availPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: RADII.pill,
      backgroundColor: t.greenHalo,
    },
    availPillBad: {
      backgroundColor: t.redHalo,
    },
    availDot: {
      width: 7,
      height: 7,
      borderRadius: 4,
      backgroundColor: t.greenDot,
    },
    availText: {
      fontSize: 11.5,
      fontWeight: '800',
      color: t.greenText,
    },
    name: {
      fontSize: 21,
      fontWeight: '800',
      color: t.ink,
      letterSpacing: -0.4,
    },
    badgeRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: 7,
      marginTop: 7,
    },
    codePill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 9,
      paddingVertical: 4,
      borderRadius: RADII.pill,
      backgroundColor: t.surfaceTint,
    },
    codePillText: {
      fontSize: 11.5,
      fontWeight: '800',
      color: t.brand,
    },
    metaChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 9,
      paddingVertical: 4,
      borderRadius: RADII.pill,
      backgroundColor: t.accentSoft,
    },
    metaChipText: {
      fontSize: 11.5,
      fontWeight: '700',
      color: t.greenText,
    },
    ratingBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: RADII.pill,
      backgroundColor: t.amberBg,
    },
    ratingText: {
      fontSize: 11.5,
      fontWeight: '800',
      color: t.amberText,
    },
    locRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 12,
      marginTop: 10,
    },
    inlineMeta: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    inlineMetaText: {
      fontSize: 12,
      color: t.muted,
      fontWeight: '600',
    },
    bio: {
      fontSize: 13.5,
      lineHeight: 20,
      color: t.inkSoft,
      marginTop: 10,
    },
    contactBtns: {
      flexDirection: 'row',
      gap: 8,
      marginTop: 12,
    },
    callBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 9,
      borderRadius: RADII.md,
      backgroundColor: t.greenHalo,
    },
    callBtnText: {
      fontSize: 12.5,
      fontWeight: '800',
      color: t.greenText,
    },
    waBtn: {
      paddingHorizontal: 14,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 9,
      borderRadius: RADII.md,
      backgroundColor: '#dcfce7',
    },
    waBtnText: {
      fontSize: 12.5,
      fontWeight: '800',
      color: '#15803d',
    },
    kpiRow: {
      flexDirection: 'row',
      gap: 7,
      marginTop: 14,
    },
    kpiTile: {
      flex: 1,
      backgroundColor: t.surfaceTint,
      borderRadius: RADII.md,
      paddingVertical: 9,
      alignItems: 'center',
    },
    kpiVal: {
      fontSize: 16,
      fontWeight: '800',
      color: t.ink,
    },
    kpiLbl: {
      fontSize: 10.5,
      color: t.muted,
      fontWeight: '600',
      marginTop: 2,
    },
    tabsScroll: {
      marginBottom: 12,
    },
    tabPill: {
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: RADII.pill,
      backgroundColor: t.surface,
      marginRight: 7,
    },
    tabPillActive: {
      backgroundColor: t.brand,
    },
    tabPillText: {
      fontSize: 12.5,
      fontWeight: '700',
      color: t.inkSoft,
    },
    tabPillTextActive: {
      color: '#ffffff',
    },
    sectionBox: {
      backgroundColor: t.surface,
      borderRadius: RADII.xl,
      padding: 15,
      gap: 9,
    },
    sectionTitle: {
      fontSize: 15,
      fontWeight: '800',
      color: t.ink,
    },
    highlightRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
      padding: 10,
      borderRadius: RADII.md,
      backgroundColor: t.surfaceTint,
    },
    highlightText: {
      fontSize: 13,
      fontWeight: '700',
      color: t.ink,
    },
    subCard: {
      padding: 12,
      borderRadius: RADII.md,
      backgroundColor: t.surfaceTint,
      gap: 4,
    },
    itemCat: {
      fontSize: 10.5,
      fontWeight: '800',
      color: t.brand,
      textTransform: 'uppercase',
      letterSpacing: 0.6,
    },
    subTitle: {
      fontSize: 14,
      fontWeight: '800',
      color: t.ink,
    },
    subMeta: {
      fontSize: 12,
      color: t.muted,
      fontWeight: '600',
    },
    subDesc: {
      fontSize: 12.5,
      lineHeight: 18,
      color: t.inkSoft,
      marginTop: 2,
    },
    slotsGrid: {
      gap: 7,
    },
    dayRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 8,
      paddingHorizontal: 11,
      borderRadius: RADII.sm,
      backgroundColor: t.surfaceTint,
    },
    dayLabel: {
      fontSize: 13,
      fontWeight: '800',
      color: t.ink,
    },
    dayVal: {
      fontSize: 12.5,
      color: t.inkSoft,
      fontWeight: '600',
    },
    inlineActionBtn: {
      marginTop: 6,
      alignSelf: 'flex-start',
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: RADII.sm,
      backgroundColor: t.brand,
    },
    inlineActionText: {
      color: '#ffffff',
      fontSize: 12,
      fontWeight: '800',
    },
  });
}
