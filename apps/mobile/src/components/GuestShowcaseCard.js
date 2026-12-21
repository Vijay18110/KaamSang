import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { CheckCircle2, LogIn, UserPlus } from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { RADII } from '../theme';
import { MAX_CONTENT_WIDTH } from '../utils/responsive';

export default function GuestShowcaseCard({
  icon: Icon,
  eyebrow,
  title,
  subtitle,
  highlights = [],
  onSignIn,
  onRegister,
  footerSlot = null,
}) {
  const { theme } = useApp();
  const styles = useMemo(() => makeStyles(theme), [theme]);

  return (
    <ScrollView contentContainerStyle={styles.wrap} showsVerticalScrollIndicator={false}>
      <View style={styles.card}>
        <View style={styles.heroBand}>
          <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none">
            <Defs>
              <LinearGradient id="guestGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <Stop offset="0%" stopColor={theme.heroStart} />
                <Stop offset="100%" stopColor={theme.heroEnd} />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="100%" height="100%" fill="url(#guestGrad)" />
            <Circle cx="92%" cy="22%" r="58" fill="rgba(255,255,255,0.09)" />
          </Svg>

          <View style={styles.iconCircle}>
            {Icon ? <Icon size={24} color="#ffffff" /> : null}
          </View>
          {!!eyebrow && <Text style={styles.eyebrow}>{eyebrow}</Text>}
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.sub}>{subtitle}</Text>
        </View>

        <View style={styles.body}>
          {highlights.length > 0 && (
            <View style={styles.highlightsList}>
              {highlights.map((item, idx) => (
                <View key={idx} style={styles.highlightRow}>
                  <CheckCircle2 size={16} color={theme.accent} />
                  <Text style={styles.highlightText}>{item}</Text>
                </View>
              ))}
            </View>
          )}

          <View style={styles.btnRow}>
            <Pressable onPress={onSignIn} style={styles.primaryBtn}>
              <LogIn size={16} color="#ffffff" />
              <Text style={styles.primaryText}>Sign in</Text>
            </Pressable>
            {!!onRegister && (
              <Pressable onPress={onRegister} style={styles.secondaryBtn}>
                <UserPlus size={16} color={theme.brand} />
                <Text style={styles.secondaryText}>Create account</Text>
              </Pressable>
            )}
          </View>
        </View>
      </View>

      {footerSlot}
    </ScrollView>
  );
}

function makeStyles(t) {
  return StyleSheet.create({
    wrap: {
      flexGrow: 1,
      width: '100%',
      maxWidth: MAX_CONTENT_WIDTH,
      alignSelf: 'center',
      justifyContent: 'center',
      paddingHorizontal: 16,
      paddingTop: 20,
      paddingBottom: 120,
      gap: 14,
    },
    card: {
      backgroundColor: t.surface,
      borderRadius: 24,
      overflow: 'hidden',
      shadowColor: '#0f172a',
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: t.colorScheme === 'dark' ? 0.3 : 0.08,
      shadowRadius: 20,
      elevation: 6,
    },
    heroBand: {
      padding: 22,
      overflow: 'hidden',
    },
    iconCircle: {
      width: 52,
      height: 52,
      borderRadius: 16,
      backgroundColor: 'rgba(255,255,255,0.18)',
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.28)',
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 14,
    },
    eyebrow: {
      fontSize: 10.5,
      fontWeight: '800',
      letterSpacing: 1.2,
      color: 'rgba(255,255,255,0.8)',
      textTransform: 'uppercase',
    },
    title: {
      fontSize: 22,
      fontWeight: '800',
      color: '#ffffff',
      marginTop: 4,
      letterSpacing: -0.5,
    },
    sub: {
      fontSize: 13.5,
      lineHeight: 20,
      color: 'rgba(255,255,255,0.88)',
      marginTop: 6,
    },
    body: {
      padding: 20,
      gap: 16,
    },
    highlightsList: {
      gap: 10,
    },
    highlightRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    highlightText: {
      flex: 1,
      fontSize: 13.5,
      fontWeight: '600',
      color: t.inkSoft,
    },
    btnRow: {
      flexDirection: 'row',
      gap: 10,
    },
    primaryBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 7,
      backgroundColor: t.brand,
      borderRadius: RADII.md,
      paddingVertical: 13,
    },
    primaryText: {
      color: '#ffffff',
      fontSize: 14,
      fontWeight: '800',
    },
    secondaryBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 7,
      backgroundColor: t.surfaceTint,
      borderRadius: RADII.md,
      paddingVertical: 13,
    },
    secondaryText: {
      color: t.brand,
      fontSize: 14,
      fontWeight: '800',
    },
  });
}
