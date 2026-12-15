import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { ChevronDown, MapPin, LogIn } from 'lucide-react-native';
import { COLORS, RADII } from '../theme';
import { useApp } from '../context/AppContext';
import { MAX_CONTENT_WIDTH, useResponsive } from '../utils/responsive';

export default function BrandHeader({ onOpenArea, onOpenAuth, onOpenProfile }) {
  const { me, area, token, unreadCount } = useApp();
  const { width, isCompact, isTablet } = useResponsive();

  const areaLabel =
    [area?.locality, area?.city].filter(Boolean).join(', ') ||
    (Number.isFinite(area?.lat) ? 'GPS Pin' : 'All Areas');

  const pillMaxWidth = isTablet ? 280 : isCompact ? Math.max(124, width - 210) : Math.min(200, width - 190);

  return (
    <View style={styles.headerOuter}>
      <View style={[styles.header, isCompact && styles.headerCompact]}>
        <View style={styles.brandRow}>
          <View style={[styles.logoMark, isCompact && styles.logoMarkCompact]}>
            <Svg width={isCompact ? 20 : 23} height={isCompact ? 20 : 23} viewBox="0 0 28 28" fill="none">
              <Path
                d="M14 2V26M2 14H26M5.5 5.5L22.5 22.5M22.5 5.5L5.5 22.5"
                stroke={COLORS.accent}
                strokeWidth={3.1}
                strokeLinecap="round"
              />
            </Svg>
          </View>
          <View>
            <Text style={[styles.brandText, isCompact && styles.brandTextCompact]}>kaamsang</Text>
            {!isCompact && <Text style={styles.brandSub}>कामसंग</Text>}
          </View>
        </View>

        <View style={styles.rightCluster}>
          <Pressable
            onPress={onOpenArea}
            style={({ pressed }) => [
              styles.areaPill,
              { maxWidth: pillMaxWidth },
              pressed && styles.pressed,
            ]}
            accessibilityLabel="Change search area and GPS radius"
          >
            <MapPin size={13} color={COLORS.brand} />
            <Text style={styles.areaText} numberOfLines={1}>
              {areaLabel}
            </Text>
            <View style={styles.radiusChip}>
              <Text style={styles.radiusText}>{area?.radiusKm || 10} km</Text>
            </View>
            <ChevronDown size={13} color={COLORS.muted} />
          </Pressable>

          {token ? (
            <Pressable
              onPress={onOpenProfile}
              style={({ pressed }) => [styles.avatarWrap, pressed && styles.pressed]}
              accessibilityLabel="Open your profile"
            >
              <View style={styles.avatarBtn}>
                {me?.avatar_url ? (
                  <Image source={{ uri: me.avatar_url }} style={styles.avatarImg} />
                ) : (
                  <Text style={styles.avatarInitial}>
                    {(me?.name || 'K').charAt(0).toUpperCase()}
                  </Text>
                )}
              </View>
              {unreadCount > 0 && <View style={styles.unreadDot} />}
            </Pressable>
          ) : (
            <Pressable
              onPress={onOpenAuth}
              style={({ pressed }) => [styles.loginBtn, isCompact && styles.loginBtnCompact, pressed && styles.pressed]}
            >
              <LogIn size={13} color={COLORS.white} />
              <Text style={styles.loginText}>Sign in</Text>
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  headerOuter: {
    backgroundColor: COLORS.cream,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  header: {
    width: '100%',
    maxWidth: MAX_CONTENT_WIDTH,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 8,
  },
  headerCompact: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 6,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
  },
  logoMark: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: COLORS.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoMarkCompact: {
    width: 28,
    height: 28,
    borderRadius: 8,
  },
  brandText: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.brand,
    letterSpacing: -0.4,
    lineHeight: 19,
  },
  brandTextCompact: {
    fontSize: 15.5,
  },
  brandSub: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.muted,
    lineHeight: 12,
  },
  rightCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    flexShrink: 1,
  },
  areaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADII.pill,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  areaText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.ink,
    flexShrink: 1,
  },
  radiusChip: {
    backgroundColor: COLORS.accentSoft,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: RADII.pill,
  },
  radiusText: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.greenText,
  },
  avatarWrap: {
    position: 'relative',
  },
  avatarBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.brand,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: COLORS.accentSoft,
  },
  unreadDot: {
    position: 'absolute',
    top: -1,
    right: -1,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: COLORS.redDot,
    borderWidth: 1.5,
    borderColor: COLORS.cream,
  },
  avatarImg: {
    width: '100%',
    height: '100%',
  },
  avatarInitial: {
    color: COLORS.white,
    fontWeight: '800',
    fontSize: 14,
  },
  loginBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.brand,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: RADII.pill,
  },
  loginBtnCompact: {
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  loginText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.8,
  },
});
