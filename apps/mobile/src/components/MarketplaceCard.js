import React, { useMemo } from 'react';
import { Image, Linking, Pressable, Share, StyleSheet, Text, View } from 'react-native';
import {
  ArrowRight,
  Award,
  BriefcaseBusiness,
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
import { RADII } from '../theme';
import { useApp } from '../context/AppContext';
import { formatTimeAgo, useResponsive } from '../utils/responsive';

export function isItemUnavailable(item) {
  return item?.availability_status === 'unavailable' || item?.availability_status === 'outside_schedule';
}

export default function MarketplaceCard({
  item,
  tab = 'work',
  isSaved = false,
  onPrimaryAction,
  onDetails,
  onToggleSave,
  onMoreActions,
  onOpenProfile,
  style,
}) {
  const { copyMemberCode, openPublicProfile, theme } = useApp();
  const { isCompact } = useResponsive();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const unavailable = isItemUnavailable(item);

  const ownerName = item.provider_name || item.hirer_name || 'KaamSang User';
  const ownerCode = item.provider_code || item.hirer_code || '';
  const profileIdentifier = ownerCode || item.user_id;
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
      ? { label: 'Available now', dot: theme.greenDot, text: theme.greenText }
      : item.availability_status === 'unavailable'
      ? { label: 'Unavailable', dot: theme.redDot, text: theme.redText }
      : item.availability_status === 'outside_schedule'
      ? { label: 'Outside hours', dot: theme.redDot, text: theme.redText }
      : { label: 'Schedule open', dot: theme.accent, text: theme.greenText };

  const initials = ownerName
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join('');

  function handleOpenMember() {
    if (onOpenProfile) {
      onOpenProfile(item);
      return;
    }
    if (profileIdentifier) {
      openPublicProfile(profileIdentifier);
    }
  }

  async function handleShare() {
    const publicPath = tab === 'people' ? `skill/${item.id}` : `kaam/${item.id}`;
    try {
      await Share.share({
        message: `${item.title} (${item.category}) in ${locLabel || item.city || 'India'} — ₹${amountText} / ${
          item.rate_type || item.work_type
        }${ownerCode ? ` · Member ID: ${ownerCode}` : ''}\nhttps://kaamsang.in/${publicPath}`,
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
    <View style={[styles.card, isCompact && styles.cardCompact, unavailable && styles.cardUnavailable, style]}>
      {/* Web-Matching Header Row */}
      <View style={styles.head}>
        <View style={styles.identity}>
          <Pressable onPress={handleOpenMember} style={styles.avatarWrap}>
            <View style={[styles.avatar, isCompact && styles.avatarCompact]}>
              {avatarUri ? (
                <Image source={{ uri: avatarUri }} style={styles.avatarImg} />
              ) : (
                <Text style={styles.avatarInitial}>{initials || 'K'}</Text>
              )}
            </View>
            <View style={[styles.avatarRingDot, { backgroundColor: statusMeta.dot }]} />
          </Pressable>

          <View style={styles.identityMeta}>
            <View style={styles.nameRow}>
              <Pressable onPress={handleOpenMember} style={{ flexShrink: 1 }}>
                <Text style={styles.ownerName} numberOfLines={1}>
                  {ownerName}
                </Text>
              </Pressable>
              {!!ownerCode && (
                <Pressable onPress={() => copyMemberCode(ownerCode)} style={styles.codeMini}>
                  <Text style={styles.codeMiniText}>{ownerCode}</Text>
                  <Copy size={9} color={theme.muted} />
                </Pressable>
              )}
            </View>

            <View style={styles.subIdentityRow}>
              <View style={styles.roleTagPill}>
                <BriefcaseBusiness size={10} color={theme.brand} />
                <Text style={styles.roleTagText}>{tab === 'work' ? 'Hiring Kaam' : 'Skill Provider'}</Text>
              </View>
              <View style={styles.statusInline}>
                <View style={[styles.statusMiniDot, { backgroundColor: statusMeta.dot }]} />
                <Text style={[styles.statusChipText, { color: statusMeta.text }]}>{statusMeta.label}</Text>
              </View>
            </View>
          </View>
        </View>

        <View style={styles.topRightStack}>
          {!!postedAgo && (
            <View style={styles.timePill}>
              <Text style={styles.timePillText}>{postedAgo}</Text>
            </View>
          )}
          <View style={styles.categoryTag}>
            <Text style={styles.categoryTagText}>{item.category}</Text>
          </View>
        </View>
      </View>

      <View style={styles.hairline} />

      {/* Title & Concise Description */}
      <Pressable onPress={() => onDetails(item)}>
        <Text style={[styles.title, isCompact && styles.titleCompact]}>{item.title}</Text>
      </Pressable>

      <Text style={styles.description} numberOfLines={2}>
        {item.description}
      </Text>

      {/* Web-Matching Clean Meta Chips */}
      <View style={styles.metaChipsRow}>
        {!!locLabel && (
          <View style={styles.metaChip}>
            <MapPin size={11.5} color={theme.muted} />
            <Text style={styles.metaChipText} numberOfLines={1}>
              {locLabel}
            </Text>
          </View>
        )}
        <View style={styles.metaChip}>
          <Clock size={11.5} color={theme.muted} />
          <Text style={styles.metaChipText}>{item.rate_type || item.work_type}</Text>
        </View>
        {tab === 'people' && Number.isFinite(item.provider_experience_years) && (
          <View style={[styles.metaChip, { backgroundColor: theme.accentSoft, borderColor: theme.accentSoft }]}>
            <Award size={11.5} color={theme.greenText} />
            <Text style={[styles.metaChipText, { color: theme.greenText }]}>
              {item.provider_experience_years} yrs exp
            </Text>
          </View>
        )}
        {tab === 'work' && Number(item.headcount) > 1 && (
          <View style={[styles.metaChip, { backgroundColor: theme.accentSoft, borderColor: theme.accentSoft }]}>
            <Users size={11.5} color={theme.greenText} />
            <Text style={[styles.metaChipText, { color: theme.greenText }]}>{item.headcount} Needed</Text>
          </View>
        )}
      </View>

      {/* Web-Matching Budget / Rate Box */}
      <View style={styles.budgetBox}>
        <View style={{ flex: 1 }}>
          <Text style={styles.budgetLabel}>{tab === 'work' ? 'KAAM BUDGET' : 'STARTING AT'}</Text>
          <View style={styles.budgetAmountRow}>
            <Text style={[styles.budgetAmount, isCompact && styles.budgetAmountCompact]}>₹{amountText}</Text>
            <Text style={styles.budgetUnit}> / {item.rate_type || item.work_type}</Text>
          </View>
        </View>

        {hasPhone ? (
          <View style={styles.contactRow}>
            <Pressable
              onPress={() => Linking.openURL(`tel:${item.contact_phone}`)}
              style={({ pressed }) => [styles.callBtn, pressed && { opacity: 0.78 }]}
            >
              <Phone size={12.5} color={theme.brand} />
              <Text style={styles.callBtnText}>Call</Text>
            </Pressable>
            <Pressable
              onPress={openWhatsApp}
              style={({ pressed }) => [styles.waBtn, pressed && { opacity: 0.78 }]}
              accessibilityLabel="Message on WhatsApp"
            >
              <MessageCircle size={13} color="#15803d" />
            </Pressable>
          </View>
        ) : (
          <Pressable onPress={handleOpenMember} style={styles.profileMiniBtn}>
            <Text style={styles.profileMiniText}>Profile ↗</Text>
          </Pressable>
        )}
      </View>

      {/* Web-Matching Action Row */}
      <View style={styles.actionsRow}>
        <Pressable
          disabled={unavailable}
          onPress={() => onPrimaryAction(item)}
          style={({ pressed }) => [
            styles.primaryBtn,
            unavailable && styles.primaryBtnDisabled,
            pressed && !unavailable && { opacity: 0.88 },
          ]}
        >
          <Text style={[styles.primaryBtnText, unavailable && styles.primaryBtnTextDisabled]} numberOfLines={1}>
            {unavailable ? 'Unavailable' : tab === 'people' ? 'Request booking' : 'Apply now'}
          </Text>
          {!unavailable && <ArrowRight size={14} color="#ffffff" />}
        </Pressable>

        <Pressable
          onPress={() => onDetails(item)}
          style={({ pressed }) => [styles.secondaryBtn, pressed && { opacity: 0.78 }]}
        >
          <Text style={styles.secondaryBtnText}>Details</Text>
        </Pressable>

        {tab === 'people' && (
          <Pressable
            onPress={() => onToggleSave(item)}
            style={({ pressed }) => [
              styles.iconUtilBtn,
              isSaved && styles.iconUtilSaved,
              pressed && { opacity: 0.78 },
            ]}
            accessibilityLabel={isSaved ? 'Unsave skill' : 'Save skill'}
          >
            <Heart
              size={14.5}
              color={isSaved ? '#e11d48' : theme.brand}
              fill={isSaved ? '#e11d48' : 'none'}
            />
          </Pressable>
        )}

        <Pressable
          onPress={handleShare}
          style={({ pressed }) => [styles.iconUtilBtn, pressed && { opacity: 0.78 }]}
          accessibilityLabel="Share"
        >
          <Share2 size={14.5} color={theme.muted} />
        </Pressable>

        <Pressable
          onPress={() => onMoreActions(item)}
          style={({ pressed }) => [styles.iconUtilBtn, pressed && { opacity: 0.78 }]}
          accessibilityLabel="More actions"
        >
          <MoreHorizontal size={14.5} color={theme.muted} />
        </Pressable>
      </View>
    </View>
  );
}

function makeStyles(t) {
  return StyleSheet.create({
    card: {
      backgroundColor: t.surface,
      borderRadius: 18,
      marginBottom: 14,
      padding: 16,
      shadowColor: '#0f172a',
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: t.colorScheme === 'dark' ? 0.25 : 0.055,
      shadowRadius: 15,
      elevation: 3,
    },
    cardCompact: {
      padding: 14,
      marginBottom: 12,
    },
    cardUnavailable: {
      backgroundColor: t.redSurface,
    },
    head: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: 10,
    },
    identity: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 11,
      flex: 1,
    },
    avatarWrap: {
      position: 'relative',
    },
    avatar: {
      width: 46,
      height: 46,
      borderRadius: 14,
      backgroundColor: t.accent,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
    avatarCompact: {
      width: 42,
      height: 42,
      borderRadius: 12,
    },
    avatarImg: {
      width: '100%',
      height: '100%',
    },
    avatarInitial: {
      fontSize: 16.5,
      fontWeight: '800',
      color: '#ffffff',
    },
    avatarRingDot: {
      position: 'absolute',
      top: -2,
      right: -2,
      width: 11,
      height: 11,
      borderRadius: 5.5,
      borderWidth: 2,
      borderColor: t.surface,
    },
    identityMeta: {
      flex: 1,
      minWidth: 0,
      gap: 4,
    },
    nameRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    ownerName: {
      fontSize: 15,
      fontWeight: '800',
      color: t.ink,
    },
    codeMini: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
      backgroundColor: t.surfaceTint,
      borderRadius: 6,
      paddingHorizontal: 6,
      paddingVertical: 2,
    },
    codeMiniText: {
      fontSize: 10,
      fontWeight: '800',
      color: t.muted,
    },
    subIdentityRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
      flexWrap: 'wrap',
    },
    roleTagPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: t.surfaceTint,
      paddingHorizontal: 7,
      paddingVertical: 2.5,
      borderRadius: RADII.pill,
    },
    roleTagText: {
      fontSize: 10,
      fontWeight: '800',
      color: t.brand,
    },
    statusInline: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    statusMiniDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
    },
    statusChipText: {
      fontSize: 11,
      fontWeight: '700',
    },
    topRightStack: {
      alignItems: 'flex-end',
      gap: 4,
    },
    timePill: {
      backgroundColor: t.surfaceTint,
      paddingHorizontal: 8,
      paddingVertical: 2.5,
      borderRadius: RADII.pill,
    },
    timePillText: {
      fontSize: 10,
      fontWeight: '700',
      color: t.muted,
    },
    categoryTag: {
      paddingHorizontal: 9,
      paddingVertical: 3,
      borderRadius: RADII.pill,
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.borderStrong,
    },
    categoryTagText: {
      fontSize: 10.5,
      fontWeight: '700',
      color: t.brand,
    },
    hairline: {
      height: 1,
      backgroundColor: t.border,
      marginVertical: 11,
    },
    title: {
      fontSize: 17,
      fontWeight: '800',
      color: t.ink,
      lineHeight: 23,
      letterSpacing: -0.3,
      marginBottom: 4,
    },
    titleCompact: {
      fontSize: 16,
      lineHeight: 21,
    },
    description: {
      fontSize: 12.8,
      lineHeight: 19,
      color: t.muted,
      marginBottom: 11,
    },
    metaChipsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 6,
      marginBottom: 12,
    },
    metaChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: t.cream,
      borderWidth: 1,
      borderColor: t.border,
      paddingHorizontal: 8.5,
      paddingVertical: 4,
      borderRadius: 8,
      maxWidth: '100%',
    },
    metaChipText: {
      fontSize: 11.5,
      fontWeight: '600',
      color: t.inkSoft,
      textTransform: 'capitalize',
      flexShrink: 1,
    },
    budgetBox: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: t.surfaceTint,
      borderRadius: 14,
      paddingHorizontal: 13,
      paddingVertical: 10,
      marginBottom: 12,
      gap: 8,
    },
    budgetLabel: {
      fontSize: 9.5,
      fontWeight: '800',
      letterSpacing: 0.9,
      color: t.mutedLight,
    },
    budgetAmountRow: {
      flexDirection: 'row',
      alignItems: 'baseline',
      marginTop: 1,
    },
    budgetAmount: {
      fontSize: 21,
      fontWeight: '800',
      color: t.ink,
      letterSpacing: -0.4,
    },
    budgetAmountCompact: {
      fontSize: 19,
    },
    budgetUnit: {
      fontSize: 12,
      color: t.muted,
      fontWeight: '600',
    },
    contactRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    callBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.borderStrong,
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: RADII.pill,
    },
    callBtnText: {
      fontSize: 12,
      fontWeight: '700',
      color: t.brand,
    },
    waBtn: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: '#dcfce7',
      alignItems: 'center',
      justifyContent: 'center',
    },
    profileMiniBtn: {
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.borderStrong,
      paddingHorizontal: 11,
      paddingVertical: 6.5,
      borderRadius: RADII.pill,
    },
    profileMiniText: {
      fontSize: 11.5,
      fontWeight: '700',
      color: t.brand,
    },
    actionsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
    },
    primaryBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      backgroundColor: t.brand,
      paddingVertical: 10.5,
      paddingHorizontal: 12,
      borderRadius: 11,
    },
    primaryBtnDisabled: {
      backgroundColor: t.redHalo,
    },
    primaryBtnText: {
      color: '#ffffff',
      fontSize: 13,
      fontWeight: '800',
    },
    primaryBtnTextDisabled: {
      color: t.redText,
    },
    secondaryBtn: {
      paddingHorizontal: 13,
      paddingVertical: 10.5,
      borderRadius: 11,
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.borderStrong,
    },
    secondaryBtnText: {
      fontSize: 12.5,
      fontWeight: '700',
      color: t.brand,
    },
    iconUtilBtn: {
      width: 36,
      height: 36,
      borderRadius: 10,
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    iconUtilSaved: {
      backgroundColor: t.redHalo,
      borderColor: t.redBorder,
    },
  });
}
