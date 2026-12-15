import React, { useEffect, useRef } from 'react';
import { Animated, Image, Linking, Platform, Pressable, Share, StyleSheet, Text, View } from 'react-native';
import {
  ArrowRight,
  Award,
  Clock,
  Copy,
  Heart,
  MapPin,
  MessageCircle,
  MoreHorizontal,
  Phone,
  Share2,
  Users,
} from 'lucide-react-native';
import { COLORS, RADII } from '../theme';
import { useApp } from '../context/AppContext';
import { formatTimeAgo, useResponsive } from '../utils/responsive';

export function isItemUnavailable(item) {
  return item?.availability_status === 'unavailable' || item?.availability_status === 'outside_schedule';
}

export default function MarketplaceCard({
  item,
  index = 0,
  tab = 'work',
  isSaved = false,
  onPrimaryAction,
  onDetails,
  onToggleSave,
  onMoreActions,
}) {
  const { copyMemberCode } = useApp();
  const { isCompact } = useResponsive();
  const unavailable = isItemUnavailable(item);
  const fade = useRef(new Animated.Value(0)).current;
  const slideY = useRef(new Animated.Value(12)).current;

  useEffect(() => {
    const delay = Math.min(index, 6) * 35;
    const native = Platform.OS !== 'web';
    Animated.parallel([
      Animated.timing(fade, { toValue: 1, duration: 240, delay, useNativeDriver: native }),
      Animated.timing(slideY, { toValue: 0, duration: 260, delay, useNativeDriver: native }),
    ]).start();
  }, [fade, slideY, index]);

  const ownerName = item.provider_name || item.hirer_name || 'KaamSang User';
  const ownerCode = item.provider_code || item.hirer_code || '';
  const avatarUri = item.provider_avatar || item.hirer_avatar || '';
  const locStr = `${item.locality || ''} ${item.city || ''}`;
  const showPin = item.pincode && !locStr.includes(item.pincode);
  const locLabel = [item.locality, item.city, showPin ? item.pincode : ''].filter(Boolean).join(', ');
  const rawAmount = Number(item.rate ?? item.budget ?? 0);
  const amountText = Number.isFinite(rawAmount) ? rawAmount.toLocaleString('en-IN') : String(item.rate ?? item.budget ?? '');
  const hasPhone = !unavailable && item.contact_phone && /^\+[1-9]\d{7,14}$/.test(item.contact_phone);
  const postedAgo = formatTimeAgo(item.created_at);

  const statusMeta =
    item.availability_status === 'available_now'
      ? { label: 'Available now', dot: COLORS.greenDot, text: COLORS.greenText, halo: COLORS.greenHalo }
      : item.availability_status === 'unavailable'
      ? { label: 'Unavailable', dot: COLORS.redDot, text: COLORS.redText, halo: COLORS.redHalo }
      : item.availability_status === 'outside_schedule'
      ? { label: 'Outside hours', dot: COLORS.redDot, text: COLORS.redText, halo: COLORS.redHalo }
      : { label: 'Schedule open', dot: '#a4b5a7', text: COLORS.muted, halo: 'transparent' };

  async function handleShare() {
    try {
      await Share.share({
        message: `${item.title} (${item.category}) in ${locLabel || item.city || 'India'} — ₹${amountText} / ${
          item.rate_type || item.work_type
        }${ownerCode ? ` · Member ID: ${ownerCode}` : ''} on KaamSang`,
      });
    } catch {}
  }

  function openWhatsApp() {
    if (!hasPhone) return;
    const digits = item.contact_phone.replace(/[^\d]/g, '');
    const msg = encodeURIComponent(
      `Namaste ${ownerName}, I saw your ${tab === 'people' ? 'skill' : 'work post'} "${item.title}" on KaamSang and would like to connect.`
    );
    Linking.openURL(`https://wa.me/${digits}?text=${msg}`).catch(() => {});
  }

  return (
    <Animated.View
      style={[
        styles.card,
        isCompact && styles.cardCompact,
        unavailable && styles.cardUnavailable,
        { opacity: fade, transform: [{ translateY: slideY }] },
      ]}
    >
      <View style={[styles.topAccentBar, unavailable && styles.topAccentBarUnavailable]} />

      <View style={styles.head}>
        <View style={styles.identity}>
          <View style={[styles.avatar, isCompact && styles.avatarCompact]}>
            {avatarUri ? (
              <Image source={{ uri: avatarUri }} style={styles.avatarImg} />
            ) : (
              <Text style={styles.avatarInitial}>{ownerName.charAt(0).toUpperCase()}</Text>
            )}
          </View>
          <View style={styles.identityMeta}>
            <Text style={styles.ownerName} numberOfLines={1}>
              {ownerName}
            </Text>
            <View style={styles.roleRow}>
              <Text style={styles.roleLine} numberOfLines={1}>
                {tab === 'work' ? 'Hiring' : 'Skill provider'}
                {postedAgo ? ` · ${postedAgo}` : ''}
              </Text>
              {!!ownerCode && (
                <Pressable onPress={() => copyMemberCode(ownerCode)} style={styles.codeMini}>
                  <Text style={styles.codeMiniText}>{ownerCode}</Text>
                  <Copy size={9} color={COLORS.greenText} />
                </Pressable>
              )}
            </View>
            <View style={styles.statusRow}>
              <View
                style={[
                  styles.statusDot,
                  { backgroundColor: statusMeta.dot, borderColor: statusMeta.halo },
                ]}
              />
              <Text style={[styles.statusText, { color: statusMeta.text }]}>{statusMeta.label}</Text>
            </View>
          </View>
        </View>

        <View style={styles.tagsWrap}>
          {item.is_demo && (
            <View style={styles.demoTag}>
              <Text style={styles.demoTagText}>Sample</Text>
            </View>
          )}
          <View style={styles.categoryTag}>
            <Text style={styles.categoryTagText}>{item.category}</Text>
          </View>
        </View>
      </View>

      <Pressable onPress={() => onDetails(item)}>
        <Text style={[styles.title, isCompact && styles.titleCompact]}>{item.title}</Text>
      </Pressable>

      <Text style={styles.description} numberOfLines={2}>
        {item.description}
      </Text>

      <View style={styles.badgesRow}>
        {!!locLabel && (
          <View style={styles.infoBadge}>
            <MapPin size={12} color={COLORS.greenText} />
            <Text style={styles.infoBadgeText} numberOfLines={1}>
              {locLabel}
            </Text>
          </View>
        )}
        <View style={styles.infoBadge}>
          <Clock size={12} color={COLORS.greenText} />
          <Text style={styles.infoBadgeText}>{item.rate_type || item.work_type}</Text>
        </View>
        {tab === 'people' && Number.isFinite(item.provider_experience_years) && (
          <View style={styles.infoBadge}>
            <Award size={12} color={COLORS.greenText} />
            <Text style={styles.infoBadgeText}>{item.provider_experience_years} yrs exp</Text>
          </View>
        )}
        {tab === 'work' && Number(item.headcount) > 1 && (
          <View style={styles.infoBadge}>
            <Users size={12} color={COLORS.greenText} />
            <Text style={styles.infoBadgeText}>{item.headcount} needed</Text>
          </View>
        )}
      </View>

      <View style={[styles.budgetBox, isCompact && styles.budgetBoxCompact]}>
        <View style={{ flex: 1 }}>
          <Text style={styles.budgetLabel}>{tab === 'work' ? 'BUDGET' : 'STARTING AT'}</Text>
          <View style={styles.budgetAmountRow}>
            <Text style={[styles.budgetAmount, isCompact && styles.budgetAmountCompact]}>₹{amountText}</Text>
            <Text style={styles.budgetUnit}> / {item.rate_type || item.work_type}</Text>
          </View>
        </View>

        {hasPhone && (
          <View style={styles.contactPills}>
            <Pressable
              onPress={() => Linking.openURL(`tel:${item.contact_phone}`)}
              style={({ pressed }) => [styles.callPill, pressed && { opacity: 0.78 }]}
            >
              <Phone size={13} color={COLORS.greenText} />
              <Text style={styles.callPillText}>Call</Text>
            </Pressable>
            <Pressable
              onPress={openWhatsApp}
              style={({ pressed }) => [styles.waPill, pressed && { opacity: 0.78 }]}
              accessibilityLabel="Message on WhatsApp"
            >
              <MessageCircle size={13} color="#15803d" />
            </Pressable>
          </View>
        )}
      </View>

      <View style={[styles.actionsRow, isCompact && styles.actionsRowCompact]}>
        <Pressable
          disabled={unavailable}
          onPress={() => onPrimaryAction(item)}
          style={({ pressed }) => [
            styles.primaryBtn,
            isCompact && styles.primaryBtnCompact,
            unavailable && styles.primaryBtnDisabled,
            pressed && !unavailable && { opacity: 0.88 },
          ]}
        >
          <Text style={[styles.primaryBtnText, unavailable && styles.primaryBtnTextDisabled]} numberOfLines={1}>
            {unavailable ? 'Unavailable' : tab === 'people' ? 'Request booking' : 'Apply now'}
          </Text>
          {!unavailable && <ArrowRight size={14} color={COLORS.white} />}
        </Pressable>

        <Pressable
          onPress={() => onDetails(item)}
          style={({ pressed }) => [styles.secondaryBtn, isCompact && styles.secondaryBtnCompact, pressed && { opacity: 0.78 }]}
        >
          <Text style={styles.secondaryBtnText}>Details</Text>
        </Pressable>

        {tab === 'people' && (
          <Pressable
            onPress={() => onToggleSave(item)}
            style={({ pressed }) => [
              styles.iconBtn,
              isCompact && styles.iconBtnCompact,
              isSaved && styles.iconBtnSaved,
              pressed && { opacity: 0.78 },
            ]}
            accessibilityLabel={isSaved ? 'Unsave skill' : 'Save skill'}
          >
            <Heart
              size={15}
              color={isSaved ? '#b43c3c' : COLORS.brand}
              fill={isSaved ? '#b43c3c' : 'none'}
            />
          </Pressable>
        )}

        <Pressable
          onPress={handleShare}
          style={({ pressed }) => [styles.iconBtn, isCompact && styles.iconBtnCompact, pressed && { opacity: 0.78 }]}
          accessibilityLabel="Share"
        >
          <Share2 size={15} color={COLORS.muted} />
        </Pressable>

        <Pressable
          onPress={() => onMoreActions(item)}
          style={({ pressed }) => [styles.iconBtn, isCompact && styles.iconBtnCompact, pressed && { opacity: 0.78 }]}
          accessibilityLabel="More options"
        >
          <MoreHorizontal size={16} color={COLORS.muted} />
        </Pressable>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.white,
    borderRadius: RADII.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 15,
    marginBottom: 12,
    shadowColor: '#143022',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
    position: 'relative',
    overflow: 'hidden',
  },
  cardCompact: {
    padding: 12,
    borderRadius: RADII.lg,
  },
  cardUnavailable: {
    backgroundColor: COLORS.redSurface,
    borderColor: COLORS.redBorder,
  },
  topAccentBar: {
    position: 'absolute',
    top: 0,
    left: 24,
    right: 24,
    height: 3,
    borderBottomLeftRadius: 6,
    borderBottomRightRadius: 6,
    backgroundColor: COLORS.accent,
    opacity: 0.7,
  },
  topAccentBarUnavailable: {
    backgroundColor: COLORS.redDot,
    opacity: 0.85,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 4,
  },
  identity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: COLORS.accentSoft,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarCompact: {
    width: 38,
    height: 38,
    borderRadius: 11,
  },
  avatarImg: {
    width: '100%',
    height: '100%',
  },
  avatarInitial: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.greenText,
  },
  identityMeta: {
    flex: 1,
  },
  ownerName: {
    fontSize: 13.5,
    fontWeight: '800',
    color: COLORS.ink,
  },
  roleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 1,
  },
  roleLine: {
    fontSize: 11,
    color: COLORS.mutedLight,
  },
  codeMini: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: COLORS.surfaceTint,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADII.pill,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  codeMiniText: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.greenText,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 3,
  },
  statusDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    borderWidth: 2,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  tagsWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
  },
  demoTag: {
    backgroundColor: COLORS.amberBg,
    borderRadius: RADII.pill,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  demoTagText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: COLORS.amberText,
  },
  categoryTag: {
    backgroundColor: COLORS.surfaceTint,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADII.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  categoryTagText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#3a6237',
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.ink,
    marginTop: 11,
    lineHeight: 22,
  },
  titleCompact: {
    fontSize: 15,
    lineHeight: 20,
  },
  description: {
    fontSize: 13,
    color: COLORS.muted,
    lineHeight: 19,
    marginTop: 5,
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 11,
  },
  infoBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.surfaceTint,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 7,
    maxWidth: '100%',
  },
  infoBadgeText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#48694b',
    textTransform: 'capitalize',
    flexShrink: 1,
  },
  budgetBox: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: '#f5faef',
    borderWidth: 1,
    borderColor: '#e4eee0',
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  budgetBoxCompact: {
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  budgetLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.7,
    color: COLORS.mutedLight,
  },
  budgetAmountRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginTop: 2,
    flexWrap: 'wrap',
  },
  budgetAmount: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.ink,
  },
  budgetAmountCompact: {
    fontSize: 16.5,
  },
  budgetUnit: {
    fontSize: 12,
    color: COLORS.muted,
  },
  contactPills: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  callPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: '#cbe0bf',
    borderRadius: RADII.pill,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  callPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.greenText,
  },
  waPill: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#ecfdf5',
    borderWidth: 1,
    borderColor: '#bbf7d0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginTop: 12,
  },
  actionsRowCompact: {
    gap: 5,
  },
  primaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.brandDark,
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  primaryBtnCompact: {
    paddingHorizontal: 9,
    paddingVertical: 9,
  },
  primaryBtnDisabled: {
    backgroundColor: '#f6e7e7',
    borderWidth: 1,
    borderColor: '#ebc6c6',
  },
  primaryBtnText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '700',
  },
  primaryBtnTextDisabled: {
    color: '#9e3d3d',
  },
  secondaryBtn: {
    backgroundColor: COLORS.surfaceTint,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  secondaryBtnCompact: {
    paddingHorizontal: 9,
    paddingVertical: 9,
  },
  secondaryBtnText: {
    color: COLORS.brand,
    fontSize: 12.5,
    fontWeight: '700',
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtnCompact: {
    width: 34,
    height: 34,
  },
  iconBtnSaved: {
    backgroundColor: '#fdecec',
    borderColor: '#f3c4c4',
  },
});
