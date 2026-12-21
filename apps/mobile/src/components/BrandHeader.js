import React, { useMemo } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { Bell, ChevronDown, LogIn, MapPin, Moon, Palette, Sun } from 'lucide-react-native';
import { RADII } from '../theme';
import { useApp } from '../context/AppContext';
import { MAX_CONTENT_WIDTH, useResponsive } from '../utils/responsive';

export default function BrandHeader({ onOpenArea, onOpenAuth, onOpenProfile, onOpenActivity }) {
  const { me, area, token, unreadCount, theme, toggleColorScheme, setThemeModalOpen } = useApp();
  const { isCompact } = useResponsive();
  const styles = useMemo(() => makeStyles(theme), [theme]);

  const areaLabel =
    [area?.locality, area?.city].filter(Boolean).join(', ') ||
    (Number.isFinite(area?.lat) ? 'GPS Pin' : 'All Cities across India');

  const isDark = theme.colorScheme === 'dark';

  return (
    <View style={styles.headerOuter}>
      <View style={[styles.headerInner, isCompact && styles.headerInnerCompact]}>
        <View style={styles.topRow}>
          <View style={styles.brandRow}>
            <View style={styles.logoMark}>
              <Svg width="100%" height="100%" viewBox="0 0 36 36" fill="none">
                <Defs>
                  <LinearGradient id="ksLogoGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <Stop offset="0%" stopColor={theme.brand} />
                    <Stop offset="100%" stopColor={theme.accent} />
                  </LinearGradient>
                </Defs>
                <Rect x="0" y="0" width="36" height="36" rx="10" fill="url(#ksLogoGrad)" />
                <Path
                  d="M18 8.5V27.5M8.5 18H27.5M11.3 11.3L24.7 24.7M24.7 11.3L11.3 24.7"
                  stroke="#ffffff"
                  strokeWidth={2.7}
                  strokeLinecap="round"
                />
              </Svg>
            </View>
            <View>
              <Text style={styles.brandText}>kaamsang</Text>
              <Text style={styles.brandSub}>कामसंग</Text>
            </View>
          </View>

          <View style={styles.rightCluster}>
            {/* Web-matching Light / Dark Switch Capsule */}
            <Pressable
              onPress={toggleColorScheme}
              style={({ pressed }) => [styles.appearanceSwitch, pressed && styles.pressed]}
              accessibilityLabel="Switch light or dark theme"
            >
              <View style={[styles.switchThumb, !isDark && styles.switchThumbActive]}>
                <Sun size={12.5} color={!isDark ? theme.brand : theme.muted} />
              </View>
              <View style={[styles.switchThumb, isDark && styles.switchThumbActive]}>
                <Moon size={12.5} color={isDark ? theme.brand : theme.muted} />
              </View>
            </Pressable>

            <Pressable
              onPress={() => setThemeModalOpen(true)}
              style={({ pressed }) => [styles.iconToolBtn, pressed && styles.pressed]}
              accessibilityLabel="Open theme studio"
            >
              <Palette size={15} color={theme.inkSoft} />
            </Pressable>

            {Boolean(token) && (
              <Pressable
                onPress={onOpenActivity || onOpenProfile}
                style={({ pressed }) => [styles.iconToolBtn, pressed && styles.pressed]}
                accessibilityLabel="Notifications and activity"
              >
                <Bell size={15} color={theme.inkSoft} />
                {unreadCount > 0 && <View style={styles.bellBadge} />}
              </Pressable>
            )}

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
                    <Text style={styles.avatarInitial}>{(me?.name || 'K').charAt(0).toUpperCase()}</Text>
                  )}
                </View>
              </Pressable>
            ) : (
              <Pressable
                onPress={onOpenAuth}
                style={({ pressed }) => [styles.loginBtn, pressed && styles.pressed]}
              >
                <LogIn size={13} color="#ffffff" />
                <Text style={styles.loginText}>Sign in</Text>
              </Pressable>
            )}
          </View>
        </View>

        <Pressable
          onPress={onOpenArea}
          style={({ pressed }) => [styles.locationPill, pressed && styles.pressed]}
          accessibilityLabel="Change search area and GPS radius"
        >
          <View style={styles.locLeft}>
            <MapPin size={13} color={theme.brand} />
            <Text style={styles.locText} numberOfLines={1}>
              {areaLabel}
            </Text>
          </View>
          <View style={styles.locRight}>
            <View style={styles.radiusTag}>
              <Text style={styles.radiusTagText}>{area?.radiusKm || 10} km</Text>
            </View>
            <ChevronDown size={13} color={theme.muted} />
          </View>
        </Pressable>
      </View>
    </View>
  );
}

function makeStyles(t) {
  return StyleSheet.create({
    headerOuter: {
      backgroundColor: t.topbarBg,
      borderBottomWidth: 1,
      borderBottomColor: t.border,
    },
    headerInner: {
      width: '100%',
      maxWidth: MAX_CONTENT_WIDTH,
      alignSelf: 'center',
      paddingHorizontal: 14,
      paddingVertical: 9,
      gap: 8,
    },
    headerInnerCompact: {
      paddingHorizontal: 12,
      paddingVertical: 8,
      gap: 7,
    },
    topRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    brandRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 9,
      flexShrink: 1,
    },
    logoMark: {
      width: 34,
      height: 34,
      borderRadius: 10,
      overflow: 'hidden',
    },
    brandText: {
      fontSize: 18,
      fontWeight: '800',
      color: t.ink,
      letterSpacing: -0.5,
      lineHeight: 19,
    },
    brandSub: {
      fontSize: 10,
      fontWeight: '700',
      color: t.muted,
    },
    rightCluster: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      flexShrink: 0,
    },
    appearanceSwitch: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: t.surfaceTint,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: RADII.pill,
      padding: 2.5,
      gap: 2,
    },
    switchThumb: {
      width: 24,
      height: 24,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    switchThumbActive: {
      backgroundColor: t.surface,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.1,
      shadowRadius: 2,
      elevation: 1,
    },
    iconToolBtn: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.border,
      alignItems: 'center',
      justifyContent: 'center',
      position: 'relative',
    },
    bellBadge: {
      position: 'absolute',
      top: 6,
      right: 7,
      width: 7,
      height: 7,
      borderRadius: 3.5,
      backgroundColor: t.redDot,
    },
    avatarWrap: {
      position: 'relative',
    },
    avatarBtn: {
      width: 33,
      height: 33,
      borderRadius: 16.5,
      backgroundColor: t.brand,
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
      fontSize: 13.5,
      fontWeight: '800',
    },
    loginBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: t.brand,
      paddingHorizontal: 12,
      paddingVertical: 7.5,
      borderRadius: RADII.pill,
    },
    loginText: {
      color: '#ffffff',
      fontSize: 12.5,
      fontWeight: '800',
    },
    locationPill: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.borderStrong,
      borderRadius: RADII.pill,
      paddingHorizontal: 10,
      paddingVertical: 5.5,
      gap: 8,
    },
    locLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      flex: 1,
      minWidth: 0,
    },
    locText: {
      fontSize: 12.5,
      fontWeight: '700',
      color: t.inkSoft,
      flex: 1,
    },
    locRight: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      flexShrink: 0,
    },
    radiusTag: {
      backgroundColor: t.surfaceTint,
      borderRadius: RADII.pill,
      paddingHorizontal: 8,
      paddingVertical: 2,
    },
    radiusTagText: {
      fontSize: 11,
      fontWeight: '800',
      color: t.brand,
    },
    pressed: {
      opacity: 0.78,
    },
  });
}
