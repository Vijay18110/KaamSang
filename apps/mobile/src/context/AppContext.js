import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import * as Haptics from 'expo-haptics';
import * as Clipboard from 'expo-clipboard';
import {
  apiRequest,
  clearSession,
  friendlyError,
  getAccessToken,
  getApiBase,
  initApiBase,
  resetApiBase as clearSavedApiBase,
  setApiBase as saveApiBase,
  setSessionChangeListener,
} from '../api/client';
import { getThemePalette } from '../theme';

const AREA_STORAGE_KEY = 'ks_area_v1';
const THEME_STORAGE_KEY = 'ks_theme_preset_v1';
const DEFAULT_AREA = {
  city: 'Lucknow',
  locality: 'Gomti Nagar',
  lat: 26.8467,
  lng: 80.9462,
  radiusKm: 10,
};

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [ready, setReady] = useState(false);
  const [token, setToken] = useState('');
  const [me, setMe] = useState(null);
  const [savedIds, setSavedIds] = useState(new Set());
  const [area, setAreaState] = useState(DEFAULT_AREA);
  const [apiBase, setApiBaseState] = useState(getApiBase());
  const [themePresetId, setThemePresetId] = useState('pulse');
  const [themeModalOpen, setThemeModalOpen] = useState(false);
  const [publicProfileTarget, setPublicProfileTarget] = useState(null);
  const [toast, setToast] = useState(null);
  const [locating, setLocating] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const toastTimerRef = useRef(null);

  const theme = useMemo(() => getThemePalette(themePresetId), [themePresetId]);

  const triggerHaptic = useCallback((kind = 'light') => {
    if (Platform.OS === 'web') return;
    try {
      if (kind === 'success') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      else if (kind === 'error') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      else if (kind === 'medium') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      else Haptics.selectionAsync();
    } catch {}
  }, []);

  const showToast = useCallback(
    (message, tone = 'success') => {
      if (!message) return;
      if (tone === 'error') triggerHaptic('error');
      else if (tone === 'success') triggerHaptic('success');
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      setToast({ message, tone, id: Date.now() });
      toastTimerRef.current = setTimeout(() => setToast(null), 3400);
    },
    [triggerHaptic]
  );

  const refreshMe = useCallback(async () => {
    const activeToken = await getAccessToken();
    if (!activeToken) {
      setMe(null);
      setSavedIds(new Set());
      setUnreadCount(0);
      return null;
    }
    try {
      const [profile, savedRes, notifRes] = await Promise.all([
        apiRequest('/me', { auth: true }),
        apiRequest('/saved', { auth: true }).catch(() => ({ data: [] })),
        apiRequest('/notifications', { auth: true }).catch(() => ({ data: [] })),
      ]);
      setMe(profile);
      setSavedIds(new Set((savedRes.data || []).map((x) => x.id)));
      setUnreadCount((notifRes.data || []).filter((n) => !n.read).length);
      return profile;
    } catch {
      return null;
    }
  }, []);

  const refreshUnreadCount = useCallback(async () => {
    const activeToken = await getAccessToken();
    if (!activeToken) {
      setUnreadCount(0);
      return 0;
    }
    try {
      const notifRes = await apiRequest('/notifications', { auth: true });
      const count = (notifRes.data || []).filter((n) => !n.read).length;
      setUnreadCount(count);
      return count;
    } catch {
      return 0;
    }
  }, []);

  useEffect(() => {
    setSessionChangeListener((nextToken) => {
      setToken(nextToken || '');
      if (nextToken) refreshMe();
      else {
        setMe(null);
        setSavedIds(new Set());
      }
    });

    (async () => {
      const [resolvedBase, storedToken, storedArea, storedTheme] = await Promise.all([
        initApiBase(),
        getAccessToken(),
        AsyncStorage.getItem(AREA_STORAGE_KEY).catch(() => null),
        AsyncStorage.getItem(THEME_STORAGE_KEY).catch(() => null),
      ]);
      setApiBaseState(resolvedBase);
      if (storedTheme) {
        setThemePresetId(storedTheme);
      }
      if (storedArea) {
        try {
          const parsed = JSON.parse(storedArea);
          if (parsed && typeof parsed === 'object') setAreaState(parsed);
        } catch {}
      }
      if (storedToken) {
        setToken(storedToken);
        await refreshMe();
      }
      setReady(true);
    })();
  }, [refreshMe]);

  const setThemePreset = useCallback(
    async (nextId) => {
      setThemePresetId(nextId);
      triggerHaptic('light');
      await AsyncStorage.setItem(THEME_STORAGE_KEY, nextId).catch(() => {});
    },
    [triggerHaptic]
  );

  const toggleColorScheme = useCallback(async () => {
    const nextMap = {
      pulse: 'pulse-dark',
      'pulse-dark': 'pulse',
      kaamsang: 'midnight',
      midnight: 'kaamsang',
    };
    const next = nextMap[themePresetId] || (theme.colorScheme === 'dark' ? 'pulse' : 'pulse-dark');
    await setThemePreset(next);
  }, [setThemePreset, theme.colorScheme, themePresetId]);

  const openPublicProfile = useCallback(
    (identifier, options = {}) => {
      if (!identifier) return;
      triggerHaptic('light');
      setPublicProfileTarget({
        id: String(identifier).trim(),
        initialTab: options.initialTab || 'overview',
        onBookItem: options.onBookItem || null,
        onApplyItem: options.onApplyItem || null,
        onContactItem: options.onContactItem || null,
      });
    },
    [triggerHaptic]
  );

  const closePublicProfile = useCallback(() => {
    setPublicProfileTarget(null);
  }, []);

  const updateArea = useCallback(
    async (nextArea) => {
      const merged = {
        city: nextArea.city || '',
        locality: nextArea.locality || '',
        lat: Number.isFinite(nextArea.lat) ? nextArea.lat : null,
        lng: Number.isFinite(nextArea.lng) ? nextArea.lng : null,
        radiusKm: Number(nextArea.radiusKm || area.radiusKm || 10),
      };
      setAreaState(merged);
      await AsyncStorage.setItem(AREA_STORAGE_KEY, JSON.stringify(merged)).catch(() => {});
      triggerHaptic('light');
      return merged;
    },
    [area.radiusKm, triggerHaptic]
  );

  const detectGpsLocation = useCallback(async () => {
    setLocating(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        showToast('Location permission denied — pick your city manually.', 'error');
        return null;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const lat = Number(pos.coords.latitude.toFixed(6));
      const lng = Number(pos.coords.longitude.toFixed(6));
      let city = '';
      let locality = '';

      try {
        const places = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lng });
        if (places?.length) {
          const first = places[0];
          city = first.city || first.subregion || first.region || '';
          locality = first.district || first.street || first.name || '';
        }
      } catch {}

      if (!city) {
        try {
          const r = await fetch(
            `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=en`
          );
          if (r.ok) {
            const d = await r.json();
            city = d.city || d.locality || '';
            locality = d.locality && d.locality !== d.city ? d.locality : '';
          }
        } catch {}
      }

      const next = await updateArea({ lat, lng, city, locality, radiusKm: area.radiusKm || 10 });
      showToast(`Location set: ${[locality, city].filter(Boolean).join(', ') || 'GPS Pin'}`);
      return next;
    } catch (err) {
      showToast(friendlyError(err, 'Could not fetch GPS location'), 'error');
      return null;
    } finally {
      setLocating(false);
    }
  }, [area.radiusKm, showToast, updateArea]);

  const signOut = useCallback(async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST', auth: true }).catch(() => {});
      await clearSession();
      setToken('');
      setMe(null);
      setSavedIds(new Set());
      setUnreadCount(0);
      showToast('Signed out cleanly.');
    } catch (err) {
      showToast(friendlyError(err), 'error');
    }
  }, [showToast]);

  const toggleSaveListing = useCallback(
    async (item) => {
      if (!token) {
        showToast('Sign in first to save items.', 'info');
        return false;
      }
      const isSaved = savedIds.has(item.id);
      triggerHaptic('medium');
      try {
        await apiRequest(`/saved/${item.id}`, {
          method: isSaved ? 'DELETE' : 'POST',
          auth: true,
        });
        setSavedIds((prev) => {
          const next = new Set(prev);
          if (isSaved) next.delete(item.id);
          else next.add(item.id);
          return next;
        });
        showToast(isSaved ? 'Removed from saved' : 'Saved to profile');
        return true;
      } catch (err) {
        showToast(friendlyError(err), 'error');
        return false;
      }
    },
    [savedIds, showToast, token, triggerHaptic]
  );

  const changeApiBase = useCallback(
    async (url) => {
      const saved = await saveApiBase(url);
      setApiBaseState(saved);
      showToast(`API server updated to ${saved}`);
      return saved;
    },
    [showToast]
  );

  const resetApiBase = useCallback(async () => {
    const next = await clearSavedApiBase();
    setApiBaseState(next);
    showToast(`Reset API server to ${next}`);
    return next;
  }, [showToast]);

  const copyMemberCode = useCallback(
    async (code) => {
      if (!code) return;
      await Clipboard.setStringAsync(String(code)).catch(() => {});
      triggerHaptic('success');
      showToast(`Copied ID: ${code}`);
    },
    [showToast, triggerHaptic]
  );

  return (
    <AppContext.Provider
      value={{
        ready,
        token,
        me,
        area,
        savedIds,
        apiBase,
        theme,
        themePresetId,
        themeModalOpen,
        publicProfileTarget,
        toast,
        locating,
        unreadCount,
        showToast,
        triggerHaptic,
        refreshMe,
        refreshUnreadCount,
        setThemePreset,
        toggleColorScheme,
        setThemeModalOpen,
        openPublicProfile,
        closePublicProfile,
        updateArea,
        detectGpsLocation,
        signOut,
        toggleSaveListing,
        changeApiBase,
        resetApiBase,
        copyMemberCode,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
