import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Modal,
  Pressable,
  ScrollView,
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
  Star,
  X,
} from 'lucide-react-native';
import { apiRequest } from '../api/client';
import { useApp } from '../context/AppContext';
import { COLORS, RADII } from '../theme';
import { isItemUnavailable } from './MarketplaceCard';

export default function DetailsModal({
  item,
  tab = 'work',
  visible,
  onClose,
  onPrimaryAction,
  onSecondaryAction,
}) {
  const { copyMemberCode } = useApp();
  const [reviews, setReviews] = useState([]);
  const [loadingReviews, setLoadingReviews] = useState(false);

  useEffect(() => {
    if (!visible || !item?.user_id) return;
    let active = true;
    setLoadingReviews(true);
    apiRequest(`/users/${item.user_id}/reviews`)
      .then((res) => {
        if (active) setReviews(res.data || []);
      })
      .catch(() => {
        if (active) setReviews([]);
      })
      .finally(() => {
        if (active) setLoadingReviews(false);
      });
    return () => {
      active = false;
    };
  }, [visible, item?.user_id]);

  const avgRating = useMemo(() => {
    if (!reviews.length) return null;
    const sum = reviews.reduce((acc, r) => acc + (Number(r.rating) || 0), 0);
    return (sum / reviews.length).toFixed(1);
  }, [reviews]);

  if (!item) return null;

  const unavailable = isItemUnavailable(item);
  const ownerName = item.provider_name || item.hirer_name || 'KaamSang Member';
  const ownerCode = item.provider_code || item.hirer_code || '';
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

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.handle} />
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={styles.eyebrow}>
                {tab === 'people' ? 'SKILL DETAILS' : 'WORK DETAILS'} · {item.category}
              </Text>
              <Text style={styles.title}>{item.title}</Text>
              <View style={styles.ownerRow}>
                <Text style={styles.ownerLine}>{ownerName}</Text>
                {!!ownerCode && (
                  <Pressable onPress={() => copyMemberCode(ownerCode)} style={styles.codePill}>
                    <Text style={styles.codePillText}>{ownerCode}</Text>
                    <Copy size={11} color={COLORS.greenText} />
                  </Pressable>
                )}
                {avgRating && (
                  <View style={styles.ratingBadge}>
                    <Star size={11} color="#b45309" fill="#f59e0b" />
                    <Text style={styles.ratingBadgeText}>
                      {avgRating} ({reviews.length})
                    </Text>
                  </View>
                )}
              </View>
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <X size={18} color={COLORS.ink} />
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            {unavailable && (
              <View style={styles.unavailableBanner}>
                <Text style={styles.unavailableText}>
                  Currently unavailable — applying, booking, and direct contact actions are disabled.
                </Text>
              </View>
            )}

            <View style={styles.metaCard}>
              <View style={styles.metaRow}>
                <MapPin size={14} color={COLORS.greenText} />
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
                    <Award size={12} color={COLORS.greenText} />
                    <Text style={styles.expTagText}>{item.provider_experience_years} yrs exp</Text>
                  </View>
                )}
              </View>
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
                {!unavailable && <ArrowRight size={15} color={COLORS.white} />}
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
                  <MessageSquare size={14} color={unavailable ? '#9e3d3d' : COLORS.brand} />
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
                  <Phone size={15} color={COLORS.greenText} />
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
                <Star size={15} color={COLORS.accent} />
                <Text style={styles.reviewsTitle}>
                  Reviews for {ownerName} {avgRating ? `(${avgRating} ★)` : ''}
                </Text>
              </View>
              {loadingReviews ? (
                <ActivityIndicator size="small" color={COLORS.brand} />
              ) : reviews.length === 0 ? (
                <Text style={styles.emptyReviews}>No completed-booking reviews yet.</Text>
              ) : (
                reviews.map((rev) => {
                  const commentText = rev.review_text || rev.comment || '';
                  return (
                    <View key={rev.id} style={styles.reviewItem}>
                      <Text style={styles.reviewRating}>
                        {'★'.repeat(Math.max(1, Math.min(5, Number(rev.rating) || 5)))} ({rev.rating}/5)
                      </Text>
                      {!!commentText && <Text style={styles.reviewComment}>{commentText}</Text>}
                    </View>
                  );
                })
              )}
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(14, 34, 24, 0.48)',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  sheet: {
    width: '100%',
    maxWidth: 640,
    backgroundColor: COLORS.cream,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 18,
    paddingTop: 10,
    maxHeight: '90%',
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 99,
    backgroundColor: COLORS.borderStrong,
    alignSelf: 'center',
    marginBottom: 10,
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
    color: COLORS.accent,
    letterSpacing: 0.7,
  },
  title: {
    fontSize: 19,
    fontWeight: '800',
    color: COLORS.ink,
    marginTop: 2,
  },
  ownerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
  },
  ownerLine: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.inkSoft,
  },
  codePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.accentSoft,
    borderRadius: RADII.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  codePillText: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.greenText,
  },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: COLORS.amberBg,
    borderRadius: RADII.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  ratingBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.amberText,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unavailableBanner: {
    backgroundColor: '#fff4f4',
    borderWidth: 1,
    borderColor: '#f3c8c8',
    borderRadius: RADII.sm,
    padding: 10,
    marginBottom: 12,
  },
  unavailableText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#9f2929',
  },
  metaCard: {
    backgroundColor: COLORS.white,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
    gap: 8,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metaText: {
    fontSize: 13,
    color: COLORS.inkSoft,
    flex: 1,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  priceLine: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.ink,
  },
  unit: {
    fontSize: 13,
    fontWeight: '500',
    color: COLORS.muted,
  },
  expTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.surfaceTint,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADII.pill,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  expTagText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: COLORS.greenText,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.ink,
    marginTop: 14,
    marginBottom: 5,
  },
  bodyText: {
    fontSize: 13.5,
    color: COLORS.inkSoft,
    lineHeight: 20,
  },
  areaChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  areaChip: {
    backgroundColor: COLORS.surfaceTint,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADII.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  areaChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.greenText,
  },
  expCard: {
    backgroundColor: COLORS.white,
    borderRadius: RADII.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 10,
    marginBottom: 6,
  },
  expTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.ink,
  },
  expMeta: {
    fontSize: 12,
    color: COLORS.muted,
    marginTop: 2,
  },
  expDesc: {
    fontSize: 12,
    color: COLORS.inkSoft,
    marginTop: 4,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 16,
  },
  primaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.brandDark,
    borderRadius: RADII.md,
    paddingVertical: 12,
  },
  primaryBtnText: {
    color: COLORS.white,
    fontSize: 13.5,
    fontWeight: '700',
  },
  outlineBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADII.md,
    paddingVertical: 12,
  },
  outlineBtnText: {
    color: COLORS.brand,
    fontSize: 13,
    fontWeight: '700',
  },
  disabledBtn: {
    backgroundColor: '#f6e7e7',
    borderColor: '#ebc6c6',
  },
  disabledBtnText: {
    color: '#9e3d3d',
  },
  contactRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  callRowBtn: {
    flex: 1.4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.surfaceTint,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADII.md,
    paddingVertical: 10,
  },
  callRowText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.greenText,
  },
  waRowBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#ecfdf5',
    borderWidth: 1,
    borderColor: '#bbf7d0',
    borderRadius: RADII.md,
    paddingVertical: 10,
  },
  waRowText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#15803d',
  },
  reviewsBox: {
    marginTop: 16,
    marginBottom: 20,
    backgroundColor: COLORS.white,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
  },
  reviewsHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  reviewsTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.ink,
  },
  emptyReviews: {
    fontSize: 12.5,
    color: COLORS.muted,
  },
  reviewItem: {
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  reviewRating: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#b45309',
  },
  reviewComment: {
    fontSize: 12.5,
    color: COLORS.inkSoft,
    marginTop: 3,
    lineHeight: 18,
  },
});
