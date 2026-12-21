import React, { useMemo } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Check, Moon, Palette, Sun, X } from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { RADII, THEME_PRESETS } from '../theme';

export default function ThemeModal() {
  const { theme, themePresetId, setThemePreset, themeModalOpen, setThemeModalOpen, toggleColorScheme } = useApp();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const isDark = theme.colorScheme === 'dark';

  return (
    <Modal
      visible={themeModalOpen}
      animationType="slide"
      transparent
      onRequestClose={() => setThemeModalOpen(false)}
    >
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.handle} />
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={styles.eyebrow}>APPEARANCE & THEME STUDIO</Text>
              <Text style={styles.title}>Choose your look</Text>
            </View>
            <Pressable onPress={() => setThemeModalOpen(false)} style={styles.closeBtn}>
              <X size={18} color={theme.ink} />
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            <Pressable onPress={toggleColorScheme} style={styles.modeToggleCard}>
              <View style={styles.modeToggleLeft}>
                <View style={styles.modeIconWrap}>
                  {isDark ? <Moon size={17} color={theme.brand} /> : <Sun size={17} color={theme.brand} />}
                </View>
                <View>
                  <Text style={styles.modeTitle}>{isDark ? 'Dark mode active' : 'Light mode active'}</Text>
                  <Text style={styles.modeSub}>Tap to switch between light & dark canvas</Text>
                </View>
              </View>
              <View style={styles.modeBadge}>
                <Text style={styles.modeBadgeText}>{isDark ? 'Light' : 'Dark'}</Text>
              </View>
            </Pressable>

            <Text style={styles.sectionLabel}>PRESET THEMES</Text>
            <View style={styles.grid}>
              {THEME_PRESETS.map((preset) => {
                const selected = themePresetId === preset.id;
                const pt = preset.theme;
                return (
                  <Pressable
                    key={preset.id}
                    onPress={() => setThemePreset(preset.id)}
                    style={[styles.presetCard, selected && { borderColor: pt.brand, borderWidth: 2 }]}
                  >
                    <View style={styles.presetTop}>
                      <View style={styles.swatches}>
                        <View style={[styles.swatch, { backgroundColor: pt.brand }]} />
                        <View style={[styles.swatch, { backgroundColor: pt.accent }]} />
                        <View
                          style={[
                            styles.swatch,
                            { backgroundColor: pt.cream, borderWidth: 1, borderColor: pt.borderStrong },
                          ]}
                        />
                      </View>
                      {selected ? (
                        <View style={[styles.checkPill, { backgroundColor: pt.brand }]}>
                          <Check size={12} color="#ffffff" />
                        </View>
                      ) : (
                        <Palette size={14} color={theme.muted} />
                      )}
                    </View>
                    <Text style={styles.presetName}>{preset.name}</Text>
                    <Text style={styles.presetTagline}>{preset.tagline}</Text>
                  </Pressable>
                );
              })}
            </View>
            <View style={{ height: 18 }} />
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
      maxHeight: '82%',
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
      alignItems: 'center',
      gap: 10,
      marginBottom: 14,
    },
    eyebrow: {
      fontSize: 10.5,
      fontWeight: '800',
      letterSpacing: 1.1,
      color: t.brand,
    },
    title: {
      fontSize: 20,
      fontWeight: '800',
      color: t.ink,
      marginTop: 2,
    },
    closeBtn: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: t.surfaceTint,
      alignItems: 'center',
      justifyContent: 'center',
    },
    modeToggleCard: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: 13,
      borderRadius: RADII.lg,
      backgroundColor: t.surfaceTint,
      borderWidth: 1,
      borderColor: t.border,
      marginBottom: 16,
    },
    modeToggleLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 11,
      flex: 1,
    },
    modeIconWrap: {
      width: 36,
      height: 36,
      borderRadius: 11,
      backgroundColor: t.surface,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: t.border,
    },
    modeTitle: {
      fontSize: 14,
      fontWeight: '800',
      color: t.ink,
    },
    modeSub: {
      fontSize: 12,
      color: t.muted,
      marginTop: 2,
    },
    modeBadge: {
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: RADII.pill,
      backgroundColor: t.brand,
    },
    modeBadgeText: {
      color: '#ffffff',
      fontSize: 12,
      fontWeight: '800',
    },
    sectionLabel: {
      fontSize: 10.5,
      fontWeight: '800',
      letterSpacing: 1.1,
      color: t.muted,
      marginBottom: 10,
    },
    grid: {
      gap: 10,
    },
    presetCard: {
      borderRadius: RADII.lg,
      padding: 14,
      backgroundColor: t.cream,
      borderWidth: 1,
      borderColor: t.border,
    },
    presetTop: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 8,
    },
    swatches: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    swatch: {
      width: 18,
      height: 18,
      borderRadius: 9,
    },
    checkPill: {
      width: 22,
      height: 22,
      borderRadius: 11,
      alignItems: 'center',
      justifyContent: 'center',
    },
    presetName: {
      fontSize: 15,
      fontWeight: '800',
      color: t.ink,
    },
    presetTagline: {
      fontSize: 12,
      color: t.muted,
      marginTop: 2,
      lineHeight: 17,
    },
  });
}
