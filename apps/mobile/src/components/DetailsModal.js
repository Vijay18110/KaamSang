import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  ArrowRight,
  Award,
  Copy,
  MapPin,
  MessageCircle,
  MessageSquare,
  Phone,
  Share2,
  ShieldCheck,
  Star,
  UserCheck,
  X,
} from 'lucide-react-native';
import { apiRequest } from '../api/client';
import { useApp } from '../context/AppContext';
import { RADII } from '../theme';
import { isItemUnavailable } from './MarketplaceCard';

export default function DetailsModal({
  item,
  tab = 'work',
  visible,
  onClose,
  onPrimaryAction,
  onSecondaryAction,
}) {
  const { copyMemberCode, openPublicProfile, theme } = useApp();
  const [reviews, setReviews] = useState([]);
  const [loadingReviews, setLoadingReviews] = useState(false);
  const [quote, setQuote] = useState(null);
  const styles = useMemo(() => makeStyles(theme), [theme]);

  useEffect(() => {
    if (!visible || !item?.user_id) return;
    let active = true;
    setLoadingReviews(true);
    const quoteParam =
      tab === 'people'
        ? `listingId=${encodeURIComponent(item.id)}`
        : `workPostId=${encodeURIComponent(item.id)}`;

    Promise.all([
      apiRequest(`/users/${item.user_id}/reviews`).catch(() => ({ data: [] })),
      apiRequest(`/payments/quote?${quoteParam}`).catch(() => null),
    ])
      .then(([revRes, qRes]) => {
        if (!active) return;
        setReviews(revRes?.data || []);
        setQuote(qRes);
      })
      .finally(() => {
        if (active) setLoadingReviews(false);
      });

    return () => {
      active = false;
    };
  }, [visible, item?.id, item?.user_id, tab]);

  const avgRating = useMemo(() => {
    if (!reviews.length) return null;
    const sum = reviews.reduce((acc, r) => acc + (Number(r.rating) || 0), 0);
    return (sum / reviews.length).toFixed(1);
  }, [reviews]);

  if (!item) return null;

  const unavailable = isItemUnavailable(item);
  const ownerName = item.provider_name || item.hirer_name || 'KaamSang Member';
  const ownerCode = item.provider_code || item.hirer_code || '';
  const profileId = ownerCode || item.user_id;
  const amount = Number(item.rate ?? item.budget ?? 0);
  const amountText = Number.isFinite(amount) ? amount.toLocaleString('en-IN') : String(item.rate ?? item.budget ?? '');
  const hasPhone = !unavailable && item.contact_phone && /^\+[1-9]\d{7,14}$/.test(item.contact_phone);
  const experiences = Array.isArray(item.provider_experiences) ? item.provider_experiences : [];

  function openWhatsApp() {
    if (!hasPhone) return;
    const digits = item.contact_phone.replace(/[^\d]/g, '');
    const msg = encodeURIComponent(
      `Namaste ${ownerName}, I saw "${item.title}" on KaamSang and would like to connect.`
    );
    Linking.openURL(`https://wa.me/${digits}?text=${msg}`).catch(() => {});
  }

  async function handleShare() {
    const route = tab === 'people' ? `skill/${item.id}` : `kaam/${item.id}`;
    try {
      await Share.share({
        message: `${item.title} — ₹${amountText} / ${item.rate_type || item.work_type}\nhttps://kaamsang.in/${route}`,
      });
    } catch {}
  }

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.handle} />
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={styles.eyebrow}>
                {tab === 'people' ? 'SKILL DETAILS' : 'KAAM DETAILS'} · {item.category}
              </Text>
              <Text style={styles.title}>{item.title}</Text>
              <View style={styles.ownerRow}>
                <Pressable
                  onPress={() => {
                    onClose();
                    openPublicProfile(profileId);
                  }}
                >
                  <Text style={styles.ownerLine}>{ownerName}</Text>
                </Pressable>
                {!!ownerCode && (
                  <Pressable onPress={() => copyMemberCode(ownerCode)} style={styles.codePill}>
                    <Text style={styles.codePillText}>{ownerCode}</Text>
                    <Copy size={11} color={theme.brand} />
                  </Pressable>
                )}
                {Boolean(avgRating) && (
                  <View style={styles.ratingBadge}>
                    <Star size={11} color="#b45309" fill="#f59e0b" />
                    <Text style={styles.ratingBadgeText}>
                      {avgRating} ({reviews.length})
                    </Text>
                  </View>
                )}
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <Pressable onPress={handleShare} style={styles.closeBtn}>
                <Share2 size={15} color={theme.ink} />
              </Pressable>
              <Pressable onPress={onClose} style={styles.closeBtn}>
                <X size={18} color={theme.ink} />
              </Pressable>
            </View>
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            {unavailable && (
              <View style={styles.unavailableBanner}>
                <Text style={styles.unavailableText}>
                  Currently unavailable — applying, booking, and direct contact actions are disabled.
                </Text>
              </View>
            )}

            <Pressable
              onPress={() => {
                onClose();
                openPublicProfile(profileId, {
                  onBookItem: tab === 'people' ? onPrimaryAction : undefined,
                  onApplyItem: tab === 'work' ? onPrimaryAction : undefined,
                });
              }}
              style={styles.publicProfileBtn}
            >
              <View style={styles.publicProfileLeft}>
                <UserCheck size={16} color={theme.brand} />
                <View>
                  <Text style={styles.publicProfileTitle}>View full public profile</Text>
                  <Text style={styles.publicProfileSub}>Slots, work history, all skills, posts & reviews</Text>
                </View>
              </View>
              <ArrowRight size={15} color={theme.brand} />
            </Pressable>

            <View style={styles.metaCard}>
              <View style={styles.metaRow}>
                <MapPin size={14} color={theme.accent} />
                <Text style={styles.metaText}>
                  {[item.address, item.locality, item.city, item.state, item.pincode].filter(Boolean).join(', ')}
                </Text>
              </View>
              <View style={styles.priceRow}>
                <Text style={styles.priceLine}>
                  ₹{amountText} <Text style={styles.unit}>/ {item.rate_type || item.work_type}</Text>
                </Text>
                {tab === 'people' && Number.isFinite(item.provider_experience_years) && (
                  <View style={styles.expTag}>
                    <Award size={12} color={theme.greenText} />
                    <Text style={styles.expTagText}>{item.provider_experience_years} yrs exp</Text>
                  </View>
                )}
              </View>
              {!!quote && (tab === 'people' || item.work_type !== 'full-time') && (
                <View style={styles.quotePill}>
                  <ShieldCheck size={13} color={theme.brand} />
                  <Text style={styles.quoteText}>
                    Pre-booking platform fee: ₹{quote.platformFee} ({quote.feeRatePercent}% · optional full advance ₹
                    {quote.fullAdvanceTotal})
                  </Text>
                </View>
              )}
            </View>

            <Text style={styles.sectionTitle}>Description</Text>
            <Text style={styles.bodyText}>{item.description}</Text>

            {Array.isArray(item.service_areas) && item.service_areas.length > 0 && (
              <>
                <Text style={styles.sectionTitle}>Service areas</Text>
                <View style={styles.areaChips}>
                  {item.service_areas.map((area) => (
                    <View key={area} style={styles.areaChip}>
                      <Text style={styles.areaChipText}>{area}</Text>
                    </View>
                  ))}
                </View>
              </>
            )}

            {experiences.length > 0 && (
              <>
                <Text style={styles.sectionTitle}>Work Experience</Text>
                {experiences.map((exp, idx) => (
                  <View key={exp.id || idx} style={styles.expCard}>
                    <Text style={styles.expTitle}>{exp.title}</Text>
                    <Text style={styles.expMeta}>
                      {[exp.organization, exp.years != null ? `${exp.years} yrs` : '', exp.location]
                        .filter(Boolean)
                        .join(' · ')}
                    </Text>
                    {!!exp.description && <Text style={styles.expDesc}>{exp.description}</Text>}
                  </View>
                ))}
              </>
            )}

            <View style={styles.actionsRow}>
              <Pressable
                disabled={unavailable}
                onPress={() => {
                  onClose();
                  onPrimaryAction(item);
                }}
                style={[styles.primaryBtn, unavailable && styles.disabledBtn]}
              >
                <Text style={[styles.primaryBtnText, unavailable && styles.disabledBtnText]}>
                  {unavailable ? 'Unavailable' : tab === 'people' ? 'Request booking' : 'Apply now'}
                </Text>
                {!unavailable && <ArrowRight size={15} color="#ffffff" />}
              </Pressable>

              {(tab === 'people' || item.work_type !== 'full-time') && (
                <Pressable
                  disabled={unavailable}
                  onPress={() => {
                    onClose();
                    onSecondaryAction(item);
                  }}
                  style={[styles.outlineBtn, unavailable && styles.disabledBtn]}
                >
                  <MessageSquare size={14} color={unavailable ? theme.redText : theme.brand} />
                  <Text style={[styles.outlineBtnText, unavailable && styles.disabledBtnText]}>
                    {tab === 'people' ? 'Request contact' : 'Request booking'}
                  </Text>
                </Pressable>
              )}
            </View>

            {hasPhone && (
              <View style={styles.contactRow}>
                <Pressable
                  onPress={() => Linking.openURL(`tel:${item.contact_phone}`)}
                  style={styles.callRowBtn}
                >
                  <Phone size={15} color={theme.greenText} />
                  <Text style={styles.callRowText}>Call {item.contact_phone}</Text>
                </Pressable>
                <Pressable onPress={openWhatsApp} style={styles.waRowBtn}>
                  <MessageCircle size={15} color="#15803d" />
                  <Text style={styles.waRowText}>WhatsApp</Text>
                </Pressable>
              </View>
            )}

            <View style={styles.reviewsBox}>
              <View style={styles.reviewsHead}>
                <Star size={15} color={theme.accent} />
                <Text style={styles.sectionTitle}>Verified reviews ({reviews.length})</Text>
              </View>
              {loadingReviews ? (
                <ActivityIndicator color={theme.brand} style={{ marginVertical: 12 }} />
              ) : reviews.length === 0 ? (
                <Text style={styles.emptyReviews}>No reviews recorded for this member yet.</Text>
              ) : (
                reviews.slice(0, 6).map((rev, i) => (
                  <View key={rev.id || i} style={styles.reviewItem}>
                    <View style={styles.reviewTop}>
                      <Text style={styles.reviewer}>{rev.reviewer_name || 'Member'}</Text>
                      <Text style={styles.ratingText}>{'★'.repeat(Math.max(1, Number(rev.rating) || 5))}</Text>
                    </View>
                    {!!rev.comment && <Text style={styles.reviewBody}>{rev.comment}</Text>}
                  </View>
                ))
              )}
            </View>
            <View style={{ height: 22 }} />
          </ScrollView>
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
      backgroundColor: t.surface,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      paddingHorizontal: 18,
      paddingTop: 10,
      paddingBottom: 24,
      maxHeight: '89%',
    },
    handle: {
      alignSelf: 'center',
      width: 42,
      height: 4,
      borderRadius: 99,
      backgroundColor: t.borderStrong,
      marginBottom: 12,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 10,
      marginBottom: 12,
    },
    eyebrow: {
      fontSize: 10.5,
      fontWeight: '800',
      letterSpacing: 1,
      color: t.brand,
      textTransform: 'uppercase',
    },
    title: {
      fontSize: 19,
      fontWeight: '800',
      color: t.ink,
      marginTop: 2,
    },
    ownerRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: 6,
      marginTop: 6,
    },
    ownerLine: {
      fontSize: 13,
      fontWeight: '800',
      color: t.brand,
      textDecorationLine: 'underline',
    },
    codePill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: t.surfaceTint,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: RADII.pill,
    },
    codePillText: {
      fontSize: 11,
      fontWeight: '800',
      color: t.brand,
    },
    ratingBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: t.amberBg,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: RADII.pill,
    },
    ratingBadgeText: {
      fontSize: 11,
      fontWeight: '800',
      color: t.amberText,
    },
    closeBtn: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: t.surfaceTint,
      alignItems: 'center',
      justifyContent: 'center',
    },
    unavailableBanner: {
      padding: 11,
      borderRadius: RADII.md,
      backgroundColor: t.redHalo,
      marginBottom: 12,
    },
    unavailableText: {
      fontSize: 12.5,
      fontWeight: '700',
      color: t.redText,
    },
    publicProfileBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: 12,
      borderRadius: RADII.md,
      backgroundColor: t.surfaceTint,
      marginBottom: 12,
    },
    publicProfileLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      flex: 1,
    },
    publicProfileTitle: {
      fontSize: 13.5,
      fontWeight: '800',
      color: t.ink,
    },
    publicProfileSub: {
      fontSize: 11.5,
      color: t.muted,
    },
    metaCard: {
      backgroundColor: t.cream,
      borderRadius: RADII.md,
      padding: 13,
      gap: 8,
      marginBottom: 14,
    },
    metaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    metaText: {
      flex: 1,
      fontSize: 12.5,
      color: t.inkSoft,
      fontWeight: '600',
    },
    priceRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    priceLine: {
      fontSize: 21,
      fontWeight: '800',
      color: t.ink,
    },
    unit: {
      fontSize: 13,
      fontWeight: '600',
      color: t.muted,
    },
    expTag: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: t.greenHalo,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: RADII.pill,
    },
    expTagText: {
      fontSize: 11.5,
      fontWeight: '700',
      color: t.greenText,
    },
    quotePill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: t.surfaceTint,
      paddingHorizontal: 10,
      paddingVertical: 7,
      borderRadius: RADII.sm,
    },
    quoteText: {
      flex: 1,
      fontSize: 11.5,
      fontWeight: '700',
      color: t.brand,
    },
    sectionTitle: {
      fontSize: 13.5,
      fontWeight: '800',
      color: t.ink,
      marginBottom: 6,
    },
    bodyText: {
      fontSize: 13.5,
      lineHeight: 20,
      color: t.inkSoft,
      marginBottom: 14,
    },
    areaChips: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 6,
      marginBottom: 14,
    },
    areaChip: {
      backgroundColor: t.surfaceTint,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: RADII.pill,
    },
    areaChipText: {
      fontSize: 11.5,
      fontWeight: '700',
      color: t.inkSoft,
    },
    expCard: {
      backgroundColor: t.cream,
      borderRadius: RADII.md,
      padding: 11,
      marginBottom: 8,
    },
    expTitle: {
      fontSize: 13.5,
      fontWeight: '800',
      color: t.ink,
    },
    expMeta: {
      fontSize: 12,
      color: t.muted,
      marginTop: 2,
    },
    expDesc: {
      fontSize: 12,
      color: t.inkSoft,
      marginTop: 4,
    },
    actionsRow: {
      flexDirection: 'row',
      gap: 8,
      marginTop: 4,
      marginBottom: 10,
    },
    primaryBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      backgroundColor: t.brand,
      paddingVertical: 12,
      borderRadius: RADII.md,
    },
    primaryBtnText: {
      color: '#ffffff',
      fontSize: 13.5,
      fontWeight: '800',
    },
    outlineBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      backgroundColor: t.surfaceTint,
      paddingVertical: 12,
      borderRadius: RADII.md,
    },
    outlineBtnText: {
      color: t.brand,
      fontSize: 13,
      fontWeight: '800',
    },
    disabledBtn: {
      backgroundColor: t.redHalo,
    },
    disabledBtnText: {
      color: t.redText,
    },
    contactRow: {
      flexDirection: 'row',
      gap: 8,
      marginBottom: 14,
    },
    callRowBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 10,
      borderRadius: RADII.md,
      backgroundColor: t.greenHalo,
    },
    callRowText: {
      fontSize: 13,
      fontWeight: '800',
      color: t.greenText,
    },
    waRowBtn: {
      paddingHorizontal: 16,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 10,
      borderRadius: RADII.md,
      backgroundColor: '#dcfce7',
    },
    waRowText: {
      fontSize: 13,
      fontWeight: '800',
      color: '#15803d',
    },
    reviewsBox: {
      borderTopWidth: 1,
      borderTopColor: t.border,
      paddingTop: 14,
      gap: 8,
    },
    reviewsHead: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    emptyReviews: {
      fontSize: 12.5,
      color: t.muted,
    },
    reviewItem: {
      backgroundColor: t.cream,
      padding: 11,
      borderRadius: RADII.md,
    },
    reviewTop: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginBottom: 3,
    },
    reviewer: {
      fontSize: 12.5,
      fontWeight: '800',
      color: t.ink,
    },
    ratingText: {
      fontSize: 12,
      color: '#f59e0b',
    },
    reviewBody: {
      fontSize: 12.5,
      color: t.inkSoft,
    },
  });
}
