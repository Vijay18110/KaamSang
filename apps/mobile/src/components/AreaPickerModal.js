import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Crosshair, Globe, MapPin, X } from 'lucide-react-native';
import { QUICK_CITIES, RADII, RADIUS_OPTIONS } from '../theme';
import { useApp } from '../context/AppContext';

export default function AreaPickerModal({ visible, onClose }) {
  const { area, updateArea, detectGpsLocation, locating, theme: COLORS } = useApp();
  const styles = useMemo(() => makeStyles(COLORS), [COLORS]);
  const [city, setCity] = useState(area?.city || '');
  const [locality, setLocality] = useState(area?.locality || '');
  const [radiusKm, setRadiusKm] = useState(Number(area?.radiusKm || 10));

  useEffect(() => {
    if (visible) {
      setCity(area?.city || '');
      setLocality(area?.locality || '');
      setRadiusKm(Number(area?.radiusKm || 10));
    }
  }, [visible, area]);

  async function handleGps() {
    const res = await detectGpsLocation();
    if (res) onClose();
  }

  async function applyCityChip(item) {
    await updateArea({ ...item, radiusKm });
    onClose();
  }

  async function applyCustom() {
    await updateArea({
      city: city.trim(),
      locality: locality.trim(),
      lat: null,
      lng: null,
      radiusKm,
    });
    onClose();
  }

  async function showAllIndia() {
    await updateArea({ city: '', locality: '', lat: null, lng: null, radiusKm });
    onClose();
  }

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.backdrop}
      >
        <View style={styles.sheet}>
          <View style={styles.handle} />
          <View style={styles.header}>
            <View>
              <Text style={styles.eyebrow}>LOCATION & RADIUS</Text>
              <Text style={styles.title}>Search area</Text>
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <X size={18} color={COLORS.ink} />
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            <Pressable
              onPress={handleGps}
              disabled={locating}
              style={({ pressed }) => [styles.gpsBtn, pressed && { opacity: 0.85 }]}
            >
              {locating ? (
                <ActivityIndicator size="small" color={COLORS.white} />
              ) : (
                <Crosshair size={16} color={COLORS.white} />
              )}
              <Text style={styles.gpsBtnText}>
                {locating ? 'Detecting GPS location...' : 'Use my current GPS location'}
              </Text>
            </Pressable>

            <Text style={styles.sectionLabel}>Radius around pin</Text>
            <View style={styles.chipsRow}>
              {RADIUS_OPTIONS.map((km) => (
                <Pressable
                  key={km}
                  onPress={() => setRadiusKm(km)}
                  style={[styles.chip, radiusKm === km && styles.chipActive]}
                >
                  <Text style={[styles.chipText, radiusKm === km && styles.chipTextActive]}>{km} km</Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.sectionLabel}>Popular districts</Text>
            <View style={styles.chipsRow}>
              {QUICK_CITIES.map((c) => {
                const isSelected =
                  area?.city?.toLowerCase() === c.city.toLowerCase() &&
                  area?.locality?.toLowerCase() === c.locality.toLowerCase();
                return (
                  <Pressable
                    key={c.city}
                    onPress={() => applyCityChip(c)}
                    style={[styles.cityPill, isSelected && styles.cityPillActive]}
                  >
                    <MapPin size={12} color={isSelected ? COLORS.white : COLORS.brand} />
                    <Text style={[styles.cityPillText, isSelected && { color: COLORS.white }]}>
                      {c.locality}, {c.city}
                    </Text>
                  </Pressable>
                );
              })}
              <Pressable
                onPress={showAllIndia}
                style={[styles.cityPill, !area?.city && !area?.lat && styles.cityPillActive]}
              >
                <Globe size={12} color={!area?.city && !area?.lat ? COLORS.white : COLORS.brand} />
                <Text style={[styles.cityPillText, !area?.city && !area?.lat && { color: COLORS.white }]}>
                  All Cities (No filter)
                </Text>
              </Pressable>
            </View>

            <Text style={styles.sectionLabel}>Custom city or locality</Text>
            <TextInput
              value={city}
              onChangeText={setCity}
              placeholder="City / District (e.g. Sitapur, Lucknow)"
              placeholderTextColor={COLORS.mutedLight}
              style={styles.input}
            />
            <TextInput
              value={locality}
              onChangeText={setLocality}
              placeholder="Locality / Village (optional, e.g. Gomti Nagar)"
              placeholderTextColor={COLORS.mutedLight}
              style={styles.input}
            />

            <Pressable onPress={applyCustom} style={styles.applyBtn}>
              <Text style={styles.applyBtnText}>Apply area filter</Text>
            </Pressable>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function makeStyles(COLORS) {
  return StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(14, 34, 24, 0.48)',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  sheet: {
    width: '100%',
    maxWidth: 620,
    backgroundColor: COLORS.cream,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 18,
    paddingTop: 10,
    maxHeight: '88%',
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
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  eyebrow: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.9,
    color: COLORS.accent,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.ink,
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
  gpsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.brand,
    borderRadius: RADII.md,
    paddingVertical: 13,
  },
  gpsBtnText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: '700',
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.inkSoft,
    marginTop: 16,
    marginBottom: 8,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.white,
    borderRadius: RADII.pill,
    paddingHorizontal: 13,
    paddingVertical: 7,
  },
  chipActive: {
    backgroundColor: COLORS.brand,
    borderColor: COLORS.brand,
  },
  chipText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.inkSoft,
  },
  chipTextActive: {
    color: COLORS.white,
  },
  cityPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.surfaceTint,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADII.pill,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  cityPillActive: {
    backgroundColor: COLORS.brand,
    borderColor: COLORS.brand,
  },
  cityPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.brand,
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
  applyBtn: {
    backgroundColor: COLORS.brandDark,
    borderRadius: RADII.md,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 6,
    marginBottom: 18,
  },
  applyBtnText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: '800',
  },
  });
}
