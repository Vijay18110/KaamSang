import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Controller, useForm } from 'react-hook-form';
import * as ImagePicker from 'expo-image-picker';
import * as Clipboard from 'expo-clipboard';
import {
  Award,
  Camera,
  CheckCircle2,
  Clock,
  Copy,
  FileText,
  Heart,
  LogIn,
  LogOut,
  MapPin,
  Palette,
  Plus,
  RotateCcw,
  Server,
  Share2,
  ShieldBan,
  Trash2,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react-native';
import { apiRequest, friendlyError } from '../api/client';
import { useApp } from '../context/AppContext';
import { COVER_PRESETS, QUICK_CATEGORIES, RADII } from '../theme';
import { MAX_CONTENT_WIDTH, useResponsive } from '../utils/responsive';
import BrandHeader from '../components/BrandHeader';
import AreaPickerModal from '../components/AreaPickerModal';
import ActionSheetModal from '../components/ActionSheetModal';
import GuestShowcaseCard from '../components/GuestShowcaseCard';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const QUICK_LANGUAGES = ['Hindi', 'English', 'Bhojpuri', 'Awadhi', 'Urdu'];

export default function ProfileScreen({ navigation }) {
  const {
    token,
    me,
    apiBase,
    refreshMe,
    signOut,
    changeApiBase,
    resetApiBase,
    showToast,
    triggerHaptic,
    theme: COLORS,
    setThemeModalOpen,
    openPublicProfile,
  } = useApp();
  const { isCompact, horizontalPad } = useResponsive();
  const styles = useMemo(() => makeStyles(COLORS), [COLORS]);

  const [activeTab, setActiveTab] = useState('overview');
  const [refreshing, setRefreshing] = useState(false);
  const [slots, setSlots] = useState([]);
  const [savedList, setSavedList] = useState([]);
  const [blockedList, setBlockedList] = useState([]);
  const [areaModal, setAreaModal] = useState(false);
  const [authModal, setAuthModal] = useState('');
  const [serverModal, setServerModal] = useState(false);
  const [serverInput, setServerInput] = useState(apiBase);
  const [uploadingMedia, setUploadingMedia] = useState(false);

  const [expModal, setExpModal] = useState(false);
  const [expForm, setExpForm] = useState({ title: '', organization: '', years: '1', location: '', description: '' });

  const [newSlot, setNewSlot] = useState({ day: 1, start: '09:00', end: '18:00' });

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({ mode: 'onChange', reValidateMode: 'onChange' });

  const loadExtras = useCallback(async () => {
    if (!token) {
      setSlots([]);
      setSavedList([]);
      setBlockedList([]);
      return;
    }
    try {
      const [, avail, sav, blk] = await Promise.all([
        refreshMe(),
        apiRequest('/availability', { auth: true }).catch(() => ({ slots: [] })),
        apiRequest('/saved', { auth: true }).catch(() => ({ data: [] })),
        apiRequest('/blocks', { auth: true }).catch(() => ({ data: [] })),
      ]);
      setSlots(avail.slots || []);
      setSavedList(sav.data || []);
      setBlockedList(blk.data || []);
    } finally {
      setRefreshing(false);
    }
  }, [refreshMe, token]);

  useEffect(() => {
    loadExtras();
  }, [loadExtras]);

  useEffect(() => {
    if (!me) return;
    reset({
      name: me.name || '',
      bio: me.bio || '',
      primarySkill: me.primary_skill || '',
      experienceYears: me.experience_years != null ? String(me.experience_years) : '',
      language: me.language || 'Hindi',
      phone: me.phone || '',
      phonePublic: Boolean(me.phone_public),
      smsEnabled: Boolean(me.sms_enabled),
      address: me.address || '',
      city: me.city || '',
      state: me.state || '',
      country: me.country || 'India',
      pincode: me.pincode || '',
    });
  }, [me, reset]);

  const strength = useMemo(() => {
    if (!me) return 0;
    const checks = [
      Boolean(me.avatar_url),
      Boolean(me.phone),
      Boolean(me.address && me.city && me.pincode),
      Boolean((me.experiences || []).length > 0 || me.experience_years != null),
      slots.length > 0,
    ];
    return Math.round((checks.filter(Boolean).length / checks.length) * 100);
  }, [me, slots.length]);

  async function copyCode() {
    if (!me?.user_code) return;
    await Clipboard.setStringAsync(me.user_code);
    triggerHaptic('success');
    showToast(`Copied Member Code: ${me.user_code}`);
  }

  async function pickAndUploadImage(kind, source) {
    setUploadingMedia(true);
    try {
      const perm =
        source === 'camera'
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (perm.status !== 'granted') {
        showToast(`${source === 'camera' ? 'Camera' : 'Gallery'} permission is required.`, 'error');
        return;
      }

      const opts = {
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: kind === 'avatar' ? [1, 1] : [16, 6],
        quality: 0.42,
        base64: true,
      };
      const result =
        source === 'camera'
          ? await ImagePicker.launchCameraAsync(opts)
          : await ImagePicker.launchImageLibraryAsync(opts);

      if (result.canceled || !result.assets?.[0]?.base64) return;
      const asset = result.assets[0];
      const mime = asset.mimeType === 'image/png' ? 'image/png' : 'image/jpeg';
      const dataUrl = `data:${mime};base64,${asset.base64}`;
      if (dataUrl.length > (kind === 'avatar' ? 340000 : 440000)) {
        showToast('Image is too large even after compression; try cropping closer.', 'error');
        return;
      }

      if (kind === 'avatar') {
        await apiRequest('/me/avatar', { method: 'POST', auth: true, body: { avatarDataUrl: dataUrl } });
        showToast('Profile photo updated.');
      } else {
        await apiRequest('/me/cover', { method: 'POST', auth: true, body: { coverUrl: dataUrl } });
        showToast('Cover photo updated.');
      }
      await refreshMe();
    } catch (err) {
      showToast(friendlyError(err), 'error');
    } finally {
      setUploadingMedia(false);
    }
  }

  function promptMedia(kind) {
    const hasCustom = kind === 'avatar' ? Boolean(me?.avatar_url) : Boolean(me?.cover_url);
    const buttons = [
      { text: 'Take photo (Camera)', onPress: () => pickAndUploadImage(kind, 'camera') },
      { text: 'Choose from Gallery', onPress: () => pickAndUploadImage(kind, 'gallery') },
    ];
    if (hasCustom) {
      buttons.push({
        text: kind === 'avatar' ? 'Remove photo' : 'Reset cover',
        style: 'destructive',
        onPress: async () => {
          try {
            await apiRequest(kind === 'avatar' ? '/me/avatar' : '/me/cover', { method: 'DELETE', auth: true });
            await refreshMe();
            showToast(kind === 'avatar' ? 'Photo removed.' : 'Cover reset.');
          } catch (err) {
            showToast(friendlyError(err), 'error');
          }
        },
      });
    }
    buttons.push({ text: 'Cancel', style: 'cancel' });
    Alert.alert(kind === 'avatar' ? 'Profile Photo' : 'Cover Banner', 'Select an option', buttons);
  }

  async function saveProfile(values) {
    try {
      await apiRequest('/me', {
        method: 'PATCH',
        auth: true,
        body: {
          name: values.name.trim(),
          bio: values.bio.trim(),
          primarySkill: values.primarySkill.trim(),
          experienceYears: values.experienceYears === '' ? null : Number(values.experienceYears),
          language: values.language.trim(),
          phone: values.phone.trim(),
          phonePublic: Boolean(values.phonePublic),
          smsEnabled: Boolean(values.smsEnabled),
          address: values.address.trim(),
          city: values.city.trim(),
          state: values.state.trim(),
          country: values.country.trim(),
          pincode: values.pincode.trim(),
        },
      });
      await refreshMe();
      showToast('Profile saved.');
    } catch (err) {
      showToast(friendlyError(err), 'error');
    }
  }

  async function addExperience() {
    try {
      await apiRequest('/me/experiences', {
        method: 'POST',
        auth: true,
        body: {
          title: expForm.title.trim(),
          organization: expForm.organization.trim(),
          years: Number(expForm.years) || 0,
          location: expForm.location.trim(),
          description: expForm.description.trim(),
        },
      });
      setExpModal(false);
      setExpForm({ title: '', organization: '', years: '1', location: '', description: '' });
      await refreshMe();
      showToast('Experience added.');
    } catch (err) {
      showToast(friendlyError(err), 'error');
    }
  }

  async function saveSchedule(nextSlots) {
    try {
      const res = await apiRequest('/availability', {
        method: 'PUT',
        auth: true,
        body: { slots: nextSlots },
      });
      setSlots(res.slots || []);
      showToast('Weekly schedule updated.');
    } catch (err) {
      showToast(friendlyError(err), 'error');
    }
  }

  const presetColor =
    COVER_PRESETS.find((p) => p.id === me?.cover_url)?.colors?.[0] || COLORS.brand;

  return (
    <View style={styles.container}>
      <BrandHeader
        onOpenArea={() => setAreaModal(true)}
        onOpenAuth={() => setAuthModal('auth/login')}
        onOpenProfile={() => {}}
        onOpenActivity={() => navigation?.navigate('Activity')}
      />

      {!token ? (
        <GuestShowcaseCard
          icon={UserCheck}
          eyebrow="KAAMSANG IDENTITY"
          title="Your KaamSang Member ID"
          subtitle="Get your unique KS Member Code, showcase verified work experience, and receive direct local bookings."
          highlights={[
            'Instant KS Member Code auto-fills booking details everywhere',
            'Upload profile photo, cover banner & weekly availability slots',
            'Save favorite skilled workers & switch Light/Dark themes',
          ]}
          onSignIn={() => setAuthModal('auth/login')}
          onRegister={() => setAuthModal('auth/register')}
          footerSlot={
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 }}>
              <Pressable onPress={() => setThemeModalOpen(true)} style={styles.serverPill}>
                <Palette size={14} color={COLORS.brand} />
                <Text style={styles.serverPillText}>Theme Studio</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  setServerInput(apiBase);
                  setServerModal(true);
                }}
                style={styles.serverPill}
              >
                <Server size={14} color={COLORS.muted} />
                <Text style={styles.serverPillText}>API Server: {apiBase}</Text>
              </Pressable>
            </View>
          }
        />
      ) : (
        <ScrollView
          contentContainerStyle={[styles.scrollContent, { paddingHorizontal: horizontalPad }]}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadExtras();
              }}
            />
          }
        >
          {/* Cover + Avatar Hero */}
          <View style={styles.heroCard}>
            <View style={[styles.coverBanner, { backgroundColor: presetColor }]}>
              {Boolean(me?.cover_url && !me.cover_url.startsWith('preset:')) && (
                <Image source={{ uri: me.cover_url }} style={styles.coverImg} />
              )}
              <Pressable onPress={() => promptMedia('cover')} style={styles.coverBtn}>
                <Palette size={13} color={COLORS.ink} />
                <Text style={styles.coverBtnText}>Cover</Text>
              </Pressable>
            </View>

            <View style={styles.heroBody}>
              <View style={styles.avatarRow}>
                <Pressable onPress={() => promptMedia('avatar')} style={styles.avatarCircle}>
                  {uploadingMedia ? (
                    <ActivityIndicator color={COLORS.white} />
                  ) : me?.avatar_url ? (
                    <Image source={{ uri: me.avatar_url }} style={styles.avatarImg} />
                  ) : (
                    <Text style={styles.avatarInitial}>
                      {(me?.name || 'K').charAt(0).toUpperCase()}
                    </Text>
                  )}
                  <View style={styles.camBadge}>
                    <Camera size={12} color={COLORS.white} />
                  </View>
                </Pressable>

                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <Text style={styles.profileName}>{me?.name || 'Member'}</Text>
                    <CheckCircle2 size={16} color="#2563eb" />
                  </View>
                  {!!me?.user_code && (
                    <Pressable onPress={copyCode} style={styles.codePill}>
                      <Text style={styles.codePillText}>{me.user_code}</Text>
                      <Copy size={12} color={COLORS.greenText} />
                    </Pressable>
                  )}
                  <Text style={styles.locLine}>
                    <MapPin size={11} color={COLORS.muted} />{' '}
                    {[me?.city, me?.state].filter(Boolean).join(', ') || 'Add your city & state below'}
                  </Text>
                </View>
              </View>

              <View style={styles.strengthBox}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 5 }}>
                  <Text style={styles.strengthLabel}>Profile strength</Text>
                  <Text style={styles.strengthVal}>{strength}%</Text>
                </View>
                <View style={styles.strengthTrack}>
                  <View style={[styles.strengthFill, { width: `${strength}%` }]} />
                </View>
              </View>

              <View style={styles.heroQuickRow}>
                <Pressable
                  onPress={() => openPublicProfile(me?.user_code || me?.id)}
                  style={styles.heroQuickBtn}
                >
                  <UserCheck size={14} color={COLORS.brand} />
                  <Text style={styles.heroQuickText}>Public profile</Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    const code = me?.user_code || me?.id;
                    if (!code) return;
                    Share.share({
                      message: `${me?.name || 'KaamSang Member'} (${code}) on KaamSang\nhttps://kaamsang.in/u/${encodeURIComponent(
                        code
                      )}`,
                    }).catch(() => {});
                  }}
                  style={styles.heroQuickBtn}
                >
                  <Share2 size={14} color={COLORS.accent} />
                  <Text style={styles.heroQuickText}>Share ID</Text>
                </Pressable>
              </View>
            </View>
          </View>

          {/* Cover Presets Strip */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
            {COVER_PRESETS.map((p) => (
              <Pressable
                key={p.id}
                onPress={async () => {
                  await apiRequest('/me/cover', { method: 'POST', auth: true, body: { coverUrl: p.id } });
                  await refreshMe();
                  showToast(`Cover set to ${p.label}`);
                }}
                style={[
                  styles.presetChip,
                  { backgroundColor: p.colors[0] },
                  me?.cover_url === p.id && styles.presetChipActive,
                ]}
              >
                <Text style={styles.presetChipText}>{p.label}</Text>
              </Pressable>
            ))}
          </ScrollView>

          {/* Profile Tabs */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14 }}>
            {[
              ['overview', 'Personal & Address'],
              ['experience', `Experience (${(me?.experiences || []).length})`],
              ['schedule', `Schedule (${slots.length})`],
              ['saved', `Saved & Blocked (${savedList.length})`],
            ].map(([k, lbl]) => (
              <Pressable
                key={k}
                onPress={() => setActiveTab(k)}
                style={[styles.tabPill, activeTab === k && styles.tabPillActive]}
              >
                <Text style={[styles.tabText, activeTab === k && styles.tabTextActive]}>{lbl}</Text>
              </Pressable>
            ))}
          </ScrollView>

          {activeTab === 'overview' && (
            <View style={styles.sectionCard}>
              {[
                ['name', 'Full name', true],
                ['primarySkill', 'Primary skill / craft', false],
                ['experienceYears', 'Total experience (years)', false],
                ['bio', 'About / bio', false],
                ['language', 'Preferred language', false],
                ['phone', 'Mobile number (+91...)', false],
                ['address', 'Street address', false],
                ['pincode', 'Pincode', false],
                ['city', 'City / District', false],
                ['state', 'State', false],
                ['country', 'Country', false],
              ].map(([name, label, req]) => (
                <View key={name} style={{ marginBottom: 10 }}>
                  <Text style={styles.fieldLabel}>
                    {label}
                    {req ? <Text style={{ color: COLORS.redText }}> *</Text> : null}
                  </Text>
                  <Controller
                    control={control}
                    name={name}
                    rules={req ? { required: `${label} is required` } : undefined}
                    render={({ field: { onChange, value } }) => (
                      <>
                        {(name === 'primarySkill' || name === 'language') && (
                          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 6 }}>
                            {(name === 'primarySkill' ? QUICK_CATEGORIES : QUICK_LANGUAGES).map((opt) => {
                              const active = String(value || '').toLowerCase() === opt.toLowerCase();
                              return (
                                <Pressable
                                  key={opt}
                                  onPress={() => onChange(opt)}
                                  style={[styles.quickChip, active && styles.quickChipActive]}
                                >
                                  <Text style={[styles.quickChipText, active && styles.quickChipTextActive]}>
                                    {opt}
                                  </Text>
                                </Pressable>
                              );
                            })}
                          </ScrollView>
                        )}
                        <TextInput
                          value={value ?? ''}
                          onChangeText={onChange}
                          multiline={name === 'bio'}
                          keyboardType={
                            name === 'experienceYears' || name === 'pincode'
                              ? 'numeric'
                              : name === 'phone'
                              ? 'phone-pad'
                              : 'default'
                          }
                          style={[
                            styles.input,
                            name === 'bio' && { minHeight: 72, textAlignVertical: 'top' },
                            errors[name] && styles.inputInvalid,
                          ]}
                        />
                      </>
                    )}
                  />
                  {!!errors[name] && <Text style={styles.errText}>{errors[name].message}</Text>}
                </View>
              ))}

              <View style={styles.switchRow}>
                <Text style={styles.switchLbl}>Show Call button on my cards</Text>
                <Controller
                  control={control}
                  name="phonePublic"
                  render={({ field: { onChange, value } }) => (
                    <Switch value={Boolean(value)} onValueChange={onChange} trackColor={{ true: COLORS.accent }} />
                  )}
                />
              </View>

              <View style={styles.switchRow}>
                <Text style={styles.switchLbl}>SMS notifications</Text>
                <Controller
                  control={control}
                  name="smsEnabled"
                  render={({ field: { onChange, value } }) => (
                    <Switch value={Boolean(value)} onValueChange={onChange} trackColor={{ true: COLORS.accent }} />
                  )}
                />
              </View>

              <Pressable onPress={handleSubmit(saveProfile)} disabled={isSubmitting} style={styles.saveBtn}>
                <Text style={styles.saveBtnText}>{isSubmitting ? 'Saving...' : 'Save profile details'}</Text>
              </Pressable>
            </View>
          )}

          {activeTab === 'experience' && (
            <View style={styles.sectionCard}>
              <View style={styles.rowHead}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Award size={16} color={COLORS.brand} />
                  <Text style={styles.sectionTitle}>Work Experience</Text>
                </View>
                <Pressable onPress={() => setExpModal(true)} style={styles.smallPrimaryBtn}>
                  <Plus size={13} color={COLORS.white} />
                  <Text style={styles.smallPrimaryText}>Add</Text>
                </Pressable>
              </View>

              {(me?.experiences || []).length === 0 ? (
                <Text style={styles.emptySmall}>No work experience added yet.</Text>
              ) : (
                me.experiences.map((exp) => (
                  <View key={exp.id} style={styles.expItem}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.expTitle}>{exp.title}</Text>
                      <Text style={styles.expMeta}>
                        {[exp.organization, `${exp.years} yrs`, exp.location].filter(Boolean).join(' · ')}
                      </Text>
                      {!!exp.description && <Text style={styles.expDesc}>{exp.description}</Text>}
                    </View>
                    <Pressable
                      onPress={async () => {
                        await apiRequest(`/me/experiences/${exp.id}`, { method: 'DELETE', auth: true });
                        await refreshMe();
                        showToast('Experience removed.');
                      }}
                    >
                      <Trash2 size={16} color={COLORS.redText} />
                    </Pressable>
                  </View>
                ))
              )}
            </View>
          )}

          {activeTab === 'schedule' && (
            <View style={styles.sectionCard}>
              <View style={styles.rowHead}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Clock size={16} color={COLORS.brand} />
                  <Text style={styles.sectionTitle}>Weekly Availability</Text>
                </View>
              </View>

              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
                <Pressable
                  onPress={() => {
                    const monSat = [1, 2, 3, 4, 5, 6].map((day) => ({ day, start: '09:00', end: '18:00' }));
                    saveSchedule(monSat);
                  }}
                  style={styles.presetScheduleBtn}
                >
                  <Text style={styles.presetScheduleText}>+ Mon–Sat (09:00–18:00)</Text>
                </Pressable>
                <Pressable
                  onPress={() => saveSchedule([...slots, { day: newSlot.day, start: '09:00', end: '13:00' }])}
                  style={styles.presetScheduleBtn}
                >
                  <Text style={styles.presetScheduleText}>+ Morning (09:00–13:00)</Text>
                </Pressable>
                <Pressable
                  onPress={() => saveSchedule([...slots, { day: newSlot.day, start: '17:00', end: '21:00' }])}
                  style={styles.presetScheduleBtn}
                >
                  <Text style={styles.presetScheduleText}>+ Evening (17:00–21:00)</Text>
                </Pressable>
              </ScrollView>

              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
                {DAYS.map((d, idx) => (
                  <Pressable
                    key={d}
                    onPress={() => setNewSlot((p) => ({ ...p, day: idx }))}
                    style={[styles.dayChip, newSlot.day === idx && styles.dayChipActive]}
                  >
                    <Text style={[styles.dayText, newSlot.day === idx && styles.dayTextActive]}>{d}</Text>
                  </Pressable>
                ))}
              </ScrollView>

              <View style={[{ flexDirection: 'row', gap: 8, marginBottom: 10 }, isCompact && { flexWrap: 'wrap' }]}>
                <TextInput
                  value={newSlot.start}
                  onChangeText={(v) => setNewSlot((p) => ({ ...p, start: v }))}
                  placeholder="09:00"
                  style={[styles.input, { flex: 1, minWidth: 90 }]}
                />
                <TextInput
                  value={newSlot.end}
                  onChangeText={(v) => setNewSlot((p) => ({ ...p, end: v }))}
                  placeholder="18:00"
                  style={[styles.input, { flex: 1, minWidth: 90 }]}
                />
                <Pressable
                  onPress={() => saveSchedule([...slots, newSlot])}
                  style={[styles.addSlotBtn, isCompact && { width: '100%', paddingVertical: 11 }]}
                >
                  <Text style={styles.addSlotText}>Add slot</Text>
                </Pressable>
              </View>

              {slots.length === 0 ? (
                <Text style={styles.emptySmall}>No schedule slots set.</Text>
              ) : (
                slots.map((s, i) => (
                  <View key={`${s.day}-${s.start}-${i}`} style={styles.slotRow}>
                    <Text style={styles.expTitle}>
                      {DAYS[s.day]} · {s.start} – {s.end}
                    </Text>
                    <Pressable onPress={() => saveSchedule(slots.filter((_, idx) => idx !== i))}>
                      <Trash2 size={15} color={COLORS.redText} />
                    </Pressable>
                  </View>
                ))
              )}
            </View>
          )}

          {activeTab === 'saved' && (
            <View style={styles.sectionCard}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                <Heart size={15} color={COLORS.brand} />
                <Text style={styles.sectionTitle}>Saved skills</Text>
              </View>
              {savedList.length === 0 ? (
                <Text style={styles.emptySmall}>No saved skills.</Text>
              ) : (
                savedList.map((s) => (
                  <View key={s.id} style={styles.slotRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.expTitle}>{s.title}</Text>
                      <Text style={styles.expMeta}>
                        {s.city} · ₹{s.rate}/{s.rate_type}
                      </Text>
                    </View>
                    <Pressable
                      onPress={async () => {
                        await apiRequest(`/saved/${s.id}`, { method: 'DELETE', auth: true });
                        await loadExtras();
                      }}
                    >
                      <Text style={{ color: COLORS.redText, fontSize: 12, fontWeight: '700' }}>Remove</Text>
                    </Pressable>
                  </View>
                ))
              )}

              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 14, marginBottom: 8 }}>
                <ShieldBan size={15} color={COLORS.brand} />
                <Text style={styles.sectionTitle}>Blocked accounts</Text>
              </View>
              {blockedList.length === 0 ? (
                <Text style={styles.emptySmall}>No blocked accounts.</Text>
              ) : (
                blockedList.map((b) => (
                  <View key={b.id} style={styles.slotRow}>
                    <Text style={styles.expTitle}>{b.name || b.blocked_id}</Text>
                    <Pressable
                      onPress={async () => {
                        await apiRequest(`/blocks/${b.blocked_id}`, { method: 'DELETE', auth: true });
                        await loadExtras();
                      }}
                    >
                      <Text style={{ color: COLORS.brand, fontSize: 12, fontWeight: '700' }}>Unblock</Text>
                    </Pressable>
                  </View>
                ))
              )}
            </View>
          )}

          {/* Account Footer Controls */}
          <View style={styles.footerControls}>
            <Pressable
              onPress={() => setThemeModalOpen(true)}
              style={styles.serverPill}
            >
              <Palette size={14} color={COLORS.brand} />
              <Text style={styles.serverPillText}>Theme Studio</Text>
            </Pressable>

            <Pressable
              onPress={() =>
                Linking.openURL(
                  'https://github.com/Vijay18110/KaamSang/blob/main/docs/KaamSang_Business_Plan_and_Figma_Brief.pdf'
                ).catch(() => {})
              }
              style={styles.serverPill}
            >
              <FileText size={14} color={COLORS.accent} />
              <Text style={styles.serverPillText}>Business Plan PDF</Text>
            </Pressable>

            <Pressable
              onPress={() => {
                setServerInput(apiBase);
                setServerModal(true);
              }}
              style={styles.serverPill}
            >
              <Server size={14} color={COLORS.muted} />
              <Text style={styles.serverPillText}>API: {apiBase}</Text>
            </Pressable>

            <Pressable onPress={signOut} style={styles.signOutBtn}>
              <LogOut size={15} color={COLORS.redText} />
              <Text style={styles.signOutText}>Sign out</Text>
            </Pressable>
          </View>
        </ScrollView>
      )}

      {/* Experience Modal */}
      <Modal visible={expModal} animationType="slide" transparent onRequestClose={() => setExpModal(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.handle} />
            <View style={styles.rowHead}>
              <Text style={styles.modalTitle}>Add Work Experience</Text>
              <Pressable onPress={() => setExpModal(false)} style={styles.closeIconBtn}>
                <X size={18} color={COLORS.ink} />
              </Pressable>
            </View>
            <TextInput
              value={expForm.title}
              onChangeText={(v) => setExpForm((p) => ({ ...p, title: v }))}
              placeholder="Role / Skill (e.g. Electrician)"
              placeholderTextColor={COLORS.mutedLight}
              style={[styles.input, { marginBottom: 8 }]}
            />
            <TextInput
              value={expForm.organization}
              onChangeText={(v) => setExpForm((p) => ({ ...p, organization: v }))}
              placeholder="Employer / Self-employed"
              placeholderTextColor={COLORS.mutedLight}
              style={[styles.input, { marginBottom: 8 }]}
            />
            <TextInput
              value={expForm.years}
              onChangeText={(v) => setExpForm((p) => ({ ...p, years: v }))}
              keyboardType="numeric"
              placeholder="Years (e.g. 4)"
              placeholderTextColor={COLORS.mutedLight}
              style={[styles.input, { marginBottom: 8 }]}
            />
            <TextInput
              value={expForm.location}
              onChangeText={(v) => setExpForm((p) => ({ ...p, location: v }))}
              placeholder="City / Area"
              placeholderTextColor={COLORS.mutedLight}
              style={[styles.input, { marginBottom: 8 }]}
            />
            <TextInput
              value={expForm.description}
              onChangeText={(v) => setExpForm((p) => ({ ...p, description: v }))}
              placeholder="Description (optional)"
              placeholderTextColor={COLORS.mutedLight}
              multiline
              style={[styles.input, { marginBottom: 12, minHeight: 72, textAlignVertical: 'top' }]}
            />
            <Pressable onPress={addExperience} style={styles.saveBtn}>
              <Text style={styles.saveBtnText}>Save experience</Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Server URL Modal */}
      <Modal visible={serverModal} animationType="slide" transparent onRequestClose={() => setServerModal(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.handle} />
            <View style={styles.rowHead}>
              <Text style={styles.modalTitle}>API Server URL</Text>
              <Pressable onPress={() => setServerModal(false)} style={styles.closeIconBtn}>
                <X size={18} color={COLORS.ink} />
              </Pressable>
            </View>
            <Text style={styles.emptySmall}>
              Defaults to https://api-beta-sage-bv95zwqlfn.vercel.app/api/v1 in release builds (or Expo LAN IP in dev).
            </Text>
            <TextInput
              value={serverInput}
              onChangeText={setServerInput}
              autoCapitalize="none"
              placeholder="https://api-beta-sage-bv95zwqlfn.vercel.app/api/v1"
              placeholderTextColor={COLORS.mutedLight}
              style={[styles.input, { marginTop: 10, marginBottom: 12 }]}
            />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Pressable
                onPress={async () => {
                  const next = await resetApiBase();
                  setServerInput(next);
                  setServerModal(false);
                }}
                style={styles.resetServerBtn}
              >
                <RotateCcw size={14} color={COLORS.brand} />
                <Text style={styles.resetServerText}>Auto Reset</Text>
              </Pressable>
              <Pressable
                onPress={async () => {
                  try {
                    await changeApiBase(serverInput);
                    setServerModal(false);
                  } catch (err) {
                    showToast(err.message, 'error');
                  }
                }}
                style={[styles.saveBtn, { flex: 1, marginTop: 0 }]}
              >
                <Text style={styles.saveBtnText}>Save API Server</Text>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <AreaPickerModal visible={areaModal} onClose={() => setAreaModal(false)} />
      <ActionSheetModal modal={authModal} onClose={() => setAuthModal('')} onSuccess={loadExtras} />
    </View>
  );
}

function makeStyles(COLORS) {
  return StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.cream },
  scrollContent: {
    width: '100%',
    maxWidth: MAX_CONTENT_WIDTH,
    alignSelf: 'center',
    paddingTop: 14,
    paddingBottom: 118,
  },
  guestWrap: {
    flexGrow: 1,
    width: '100%',
    maxWidth: MAX_CONTENT_WIDTH,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 26,
    gap: 12,
  },
  guestTitle: { fontSize: 22, fontWeight: '800', color: COLORS.ink },
  guestSub: { fontSize: 13.5, color: COLORS.muted, textAlign: 'center', lineHeight: 20 },
  guestBtns: { flexDirection: 'row', gap: 10, marginTop: 6 },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.brandDark,
    borderRadius: RADII.md,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  primaryBtnText: { color: COLORS.white, fontSize: 14, fontWeight: '800' },
  outlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADII.md,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  outlineBtnText: { color: COLORS.brand, fontSize: 14, fontWeight: '800' },
  heroCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    overflow: 'hidden',
    marginBottom: 12,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: COLORS.colorScheme === 'dark' ? 0.28 : 0.06,
    shadowRadius: 16,
    elevation: 4,
  },
  coverBanner: { height: 96, position: 'relative', justifyContent: 'flex-start', alignItems: 'flex-end', padding: 10 },
  coverImg: { ...StyleSheet.absoluteFillObject, width: '100%', height: '100%' },
  coverBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderRadius: RADII.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  coverBtnText: { fontSize: 11.5, fontWeight: '700', color: '#1e293b' },
  heroBody: { padding: 14 },
  avatarRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: -36 },
  avatarCircle: {
    width: 74,
    height: 74,
    borderRadius: 37,
    backgroundColor: COLORS.brand,
    borderWidth: 3,
    borderColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    overflow: 'visible',
  },
  avatarImg: { width: '100%', height: '100%', borderRadius: 34 },
  avatarInitial: { color: COLORS.white, fontSize: 26, fontWeight: '800' },
  camBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: COLORS.brandDark,
    borderWidth: 2,
    borderColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileName: { fontSize: 19, fontWeight: '800', color: COLORS.ink },
  codePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    backgroundColor: COLORS.accentSoft,
    borderRadius: RADII.pill,
    paddingHorizontal: 10,
    paddingVertical: 3,
    marginTop: 4,
  },
  codePillText: { fontSize: 12, fontWeight: '800', color: COLORS.greenText },
  locLine: { fontSize: 12, color: COLORS.muted, marginTop: 4 },
  strengthBox: { marginTop: 14 },
  strengthLabel: { fontSize: 12, fontWeight: '700', color: COLORS.inkSoft },
  strengthVal: { fontSize: 12, fontWeight: '800', color: COLORS.brand },
  strengthTrack: { height: 7, borderRadius: 99, backgroundColor: COLORS.surfaceTint, overflow: 'hidden' },
  strengthFill: { height: '100%', backgroundColor: COLORS.accent, borderRadius: 99 },
  presetChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: RADII.pill, marginRight: 7, borderWidth: 2, borderColor: 'transparent' },
  presetChipActive: { borderColor: COLORS.accent },
  presetChipText: { color: COLORS.white, fontSize: 11.5, fontWeight: '700' },
  tabPill: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.pill,
    paddingHorizontal: 13,
    paddingVertical: 7,
    marginRight: 7,
  },
  tabPillActive: { backgroundColor: COLORS.brand },
  tabText: { fontSize: 12, fontWeight: '700', color: COLORS.inkSoft },
  tabTextActive: { color: COLORS.white },
  sectionCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 15,
    marginBottom: 14,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: COLORS.colorScheme === 'dark' ? 0.25 : 0.05,
    shadowRadius: 14,
    elevation: 3,
  },
  fieldLabel: { fontSize: 12, fontWeight: '700', color: COLORS.inkSoft, marginBottom: 4 },
  input: {
    backgroundColor: COLORS.cream,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.sm,
    paddingHorizontal: 11,
    paddingVertical: 9,
    fontSize: 14,
    color: COLORS.ink,
  },
  inputInvalid: { borderColor: COLORS.redDot },
  errText: { color: COLORS.redText, fontSize: 11.5, marginTop: 3 },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 6 },
  switchLbl: { fontSize: 13, fontWeight: '600', color: COLORS.inkSoft },
  saveBtn: {
    backgroundColor: COLORS.brandDark,
    borderRadius: RADII.md,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 8,
  },
  saveBtnText: { color: COLORS.white, fontSize: 14, fontWeight: '800' },
  rowHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: COLORS.ink },
  smallPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.brand,
    borderRadius: RADII.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  smallPrimaryText: { color: COLORS.white, fontSize: 12, fontWeight: '700' },
  emptySmall: { fontSize: 12.5, color: COLORS.muted },
  expItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  expTitle: { fontSize: 13.5, fontWeight: '800', color: COLORS.ink },
  expMeta: { fontSize: 12, color: COLORS.muted, marginTop: 2 },
  expDesc: { fontSize: 12.5, color: COLORS.inkSoft, marginTop: 4 },
  dayChip: {
    backgroundColor: COLORS.cream,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.pill,
    paddingHorizontal: 11,
    paddingVertical: 5,
    marginRight: 6,
  },
  dayChipActive: { backgroundColor: COLORS.brand, borderColor: COLORS.brand },
  dayText: { fontSize: 12, fontWeight: '700', color: COLORS.inkSoft },
  dayTextActive: { color: COLORS.white },
  addSlotBtn: { backgroundColor: COLORS.brand, borderRadius: RADII.sm, paddingHorizontal: 14, justifyContent: 'center' },
  addSlotText: { color: COLORS.white, fontSize: 12.5, fontWeight: '700' },
  slotRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 9,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  footerControls: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  serverPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.surface,
    borderRadius: RADII.pill,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  serverPillText: { fontSize: 11.5, color: COLORS.muted, fontWeight: '700' },
  signOutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.redHalo,
    borderRadius: RADII.pill,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  signOutText: { fontSize: 12.5, fontWeight: '800', color: COLORS.redText },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(14,34,24,0.48)',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  modalSheet: {
    width: '100%',
    maxWidth: 620,
    backgroundColor: COLORS.cream,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 18,
    paddingTop: 10,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 99,
    backgroundColor: COLORS.borderStrong,
    alignSelf: 'center',
    marginBottom: 10,
  },
  closeIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickChip: {
    backgroundColor: COLORS.cream,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADII.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
    marginRight: 6,
  },
  quickChipActive: { backgroundColor: COLORS.brand, borderColor: COLORS.brand },
  quickChipText: { fontSize: 11.5, fontWeight: '700', color: COLORS.inkSoft },
  quickChipTextActive: { color: COLORS.white },
  presetScheduleBtn: {
    backgroundColor: COLORS.surfaceTint,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADII.pill,
    paddingHorizontal: 11,
    paddingVertical: 6,
    marginRight: 6,
  },
  presetScheduleText: { fontSize: 11.5, fontWeight: '700', color: COLORS.greenText },
  resetServerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADII.md,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  resetServerText: { fontSize: 13, fontWeight: '700', color: COLORS.brand },
  heroQuickRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  heroQuickBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: RADII.md,
    backgroundColor: COLORS.surfaceTint,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  heroQuickText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: COLORS.ink,
  },
  modalTitle: { fontSize: 18, fontWeight: '800', color: COLORS.ink },
  });
}
