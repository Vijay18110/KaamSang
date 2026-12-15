import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Controller, useForm } from 'react-hook-form';
import { Calendar, CheckCircle2, Clock, Eye, EyeOff, KeyRound, Sparkles, X } from 'lucide-react-native';
import { apiRequest, friendlyError, lookupMemberByCode, saveSession, searchMembers } from '../api/client';
import { useApp } from '../context/AppContext';
import { COLORS, QUICK_CATEGORIES, RADII } from '../theme';
import { formatLocalDateTime, useResponsive } from '../utils/responsive';

const fmtUtc = (d) => d.toISOString().slice(0, 16).replace('T', ' ');

function buildSchedulePreset(kind) {
  const now = new Date();
  let start;
  let end;
  if (kind === 'soon') {
    start = new Date(now.getTime() + 2 * 60 * 60 * 1000);
    start.setMinutes(0, 0, 0);
    end = new Date(start.getTime() + 2 * 60 * 60 * 1000);
  } else if (kind === 'evening') {
    start = new Date(now);
    start.setHours(17, 0, 0, 0);
    if (start.getTime() <= now.getTime() + 30 * 60 * 1000) {
      start.setDate(start.getDate() + 1);
    }
    end = new Date(start.getTime() + 2 * 60 * 60 * 1000);
  } else if (kind === 'tmrw_morning') {
    start = new Date(now);
    start.setDate(start.getDate() + 1);
    start.setHours(9, 0, 0, 0);
    end = new Date(start);
    end.setHours(13, 0, 0, 0);
  } else {
    start = new Date(now);
    start.setDate(start.getDate() + 1);
    start.setHours(9, 0, 0, 0);
    end = new Date(start);
    end.setHours(18, 0, 0, 0);
  }
  return { startLocal: fmtUtc(start), endLocal: fmtUtc(end) };
}

function defaultStartEnd() {
  return buildSchedulePreset('soon');
}

function parseDateInput(str) {
  const clean = String(str || '').trim().replace(' ', 'T');
  const dt = new Date(clean.endsWith('Z') ? clean : `${clean}:00Z`);
  return Number.isNaN(dt.getTime()) ? null : dt.toISOString();
}

function normalizePhone(v) {
  const s = String(v || '').replace(/[\s\-()]/g, '');
  if (/^[6-9]\d{9}$/.test(s)) return `+91${s}`;
  if (/^\+[1-9]\d{7,14}$/.test(s)) return s;
  return '';
}

function Field({ label, error, required, children }) {
  return (
    <View style={styles.fieldWrap}>
      <Text style={styles.fieldLabel}>
        {label}
        {required ? <Text style={{ color: COLORS.redText }}> *</Text> : null}
      </Text>
      {children}
      {!!error && <Text style={styles.fieldError}>{error}</Text>}
    </View>
  );
}

export default function ActionSheetModal({
  modal,
  selectedItem,
  tab = 'work',
  onClose,
  onSuccess,
}) {
  const { me, area, refreshMe, showToast } = useApp();
  const { isCompact } = useResponsive();
  const [authMode, setAuthMode] = useState('auth/login');
  const [showPassword, setShowPassword] = useState(false);
  const [showCustomTime, setShowCustomTime] = useState(false);
  const [selectedPreset, setSelectedPreset] = useState('soon');
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState('');
  const [lookupMsg, setLookupMsg] = useState('');
  const [lookupErr, setLookupErr] = useState('');
  const [lookupBusy, setLookupBusy] = useState(false);
  const [orgs, setOrgs] = useState([]);

  const activeModal = modal === 'auth/login' || modal === 'auth/register' ? authMode : modal;
  const isAuth = activeModal === 'auth/login' || activeModal === 'auth/register';
  const isBooking = activeModal === 'booking' || activeModal === 'booking-work';
  const isPostOrListing = activeModal === 'post' || activeModal === 'listing';

  const {
    control,
    handleSubmit,
    reset,
    watch,
    getValues,
    setValue,
    formState: { errors },
  } = useForm({
    mode: 'onChange',
    reValidateMode: 'onChange',
    defaultValues: {
      name: '',
      email: '',
      password: '',
      message: '',
      reason: '',
      title: '',
      category: '',
      city: '',
      state: 'Uttar Pradesh',
      country: 'India',
      pincode: '',
      address: '',
      rateOrBudget: '',
      rateType: 'day',
      workType: 'daily',
      headcount: '1',
      experienceYears: '',
      serviceAreas: '',
      organizationId: '',
      useMapPin: false,
      memberCode: '',
      contactPhone: '',
      description: '',
      startAt: '',
      endAt: '',
      allowNegotiation: true,
      saveToProfile: false,
    },
  });

  const startWatch = watch('startAt');
  const endWatch = watch('endAt');

  useEffect(() => {
    if (!modal) return;
    if (modal === 'auth/login' || modal === 'auth/register') {
      setAuthMode(modal);
    }
    setServerError('');
    setLookupMsg('');
    setLookupErr('');
    setShowPassword(false);
    setShowCustomTime(false);
    setSelectedPreset('soon');
    const { startLocal, endLocal } = defaultStartEnd();
    reset({
      name: '',
      email: '',
      password: '',
      message: '',
      reason: '',
      title: '',
      category: '',
      city: me?.city || area?.city || '',
      state: me?.state || 'Uttar Pradesh',
      country: me?.country || 'India',
      pincode: me?.pincode || '',
      address: me?.address || area?.locality || '',
      rateOrBudget: '',
      rateType: 'day',
      workType: 'daily',
      headcount: '1',
      experienceYears: me?.experience_years != null ? String(me.experience_years) : '',
      serviceAreas: '',
      organizationId: '',
      useMapPin: Number.isFinite(area?.lat) && Number.isFinite(area?.lng),
      memberCode: me?.user_code || '',
      contactPhone: me?.phone || '',
      description: '',
      startAt: startLocal,
      endAt: endLocal,
      allowNegotiation: true,
      saveToProfile: !(me?.phone && me?.address && me?.pincode && me?.city && me?.state && me?.country),
    });

    if (modal === 'post' && me?.id) {
      apiRequest('/organizations', { auth: true })
        .then((res) => setOrgs((res.data || []).filter((o) => o.role === 'owner' || o.role === 'manager')))
        .catch(() => setOrgs([]));
    }
  }, [modal, me, area, reset]);

  if (!modal) return null;

  async function handleCodeLookup() {
    const raw = String(getValues('memberCode') || '').trim();
    setLookupErr('');
    setLookupMsg('');
    if (!raw) {
      setLookupErr('Enter a member code (e.g. KS9880668) or name');
      return;
    }
    setLookupBusy(true);
    try {
      let targetCode = raw.toUpperCase();
      if (!/^KS[A-Z0-9]{5,12}$/.test(targetCode)) {
        const matches = await searchMembers(raw);
        if (!matches.length) throw new Error('No member found matching that name or code');
        if (matches.length > 1) {
          throw new Error(
            `Multiple matches (${matches.slice(0, 3).map((m) => `${m.name}: ${m.user_code}`).join(', ')}). Enter exact KS code.`
          );
        }
        targetCode = matches[0].user_code;
        setValue('memberCode', targetCode);
      }
      const data = await lookupMemberByCode(targetCode);
      if (data.phone) setValue('contactPhone', data.phone, { shouldValidate: true });
      if (data.address) setValue('address', data.address, { shouldValidate: true });
      if (data.pincode) setValue('pincode', data.pincode, { shouldValidate: true });
      if (data.city) setValue('city', data.city, { shouldValidate: true });
      if (data.state) setValue('state', data.state, { shouldValidate: true });
      if (data.country) setValue('country', data.country, { shouldValidate: true });
      setLookupMsg(`Auto-filled from ${data.user_code} (${data.name})`);
    } catch (err) {
      setLookupErr(friendlyError(err));
    } finally {
      setLookupBusy(false);
    }
  }

  function fillFromProfile() {
    if (!me) return;
    if (me.city) setValue('city', me.city, { shouldValidate: true });
    if (me.state) setValue('state', me.state, { shouldValidate: true });
    if (me.country) setValue('country', me.country, { shouldValidate: true });
    if (me.pincode) setValue('pincode', me.pincode, { shouldValidate: true });
    if (me.address) setValue('address', me.address, { shouldValidate: true });
    if (Number.isFinite(me.experience_years)) {
      setValue('experienceYears', String(me.experience_years), { shouldValidate: true });
    }
    setLookupMsg(`Filled from your ID ${me.user_code}`);
  }

  async function onSubmit(values) {
    setServerError('');
    setSubmitting(true);
    try {
      if (activeModal === 'auth/login') {
        const data = await apiRequest('/auth/login', {
          method: 'POST',
          body: { email: values.email.trim(), password: values.password },
        });
        await saveSession(data);
        await refreshMe();
        showToast('Signed in successfully.');
        onSuccess?.();
        onClose();
        return;
      }

      if (activeModal === 'auth/register') {
        const created = await apiRequest('/auth/register', {
          method: 'POST',
          body: { name: values.name.trim(), email: values.email.trim(), password: values.password },
        });
        const loggedIn = await apiRequest('/auth/login', {
          method: 'POST',
          body: { email: values.email.trim(), password: values.password },
        });
        await saveSession(loggedIn);
        await refreshMe();
        showToast(`Account created! Your Member Code is ${created.user_code}`);
        onSuccess?.();
        onClose();
        return;
      }

      if (activeModal === 'apply') {
        await apiRequest(`/work-posts/${selectedItem.id}/applications`, {
          method: 'POST',
          auth: true,
          body: { message: values.message.trim() },
        });
        showToast('Application submitted.');
      } else if (activeModal === 'contact') {
        await apiRequest('/contact-requests', {
          method: 'POST',
          auth: true,
          body: { listingId: selectedItem.id, message: values.message.trim() },
        });
        showToast('Contact request sent.');
      } else if (activeModal === 'report') {
        await apiRequest('/reports', {
          method: 'POST',
          auth: true,
          body: {
            targetType: tab === 'people' ? 'listing' : 'work_post',
            targetId: selectedItem.id,
            reason: values.reason.trim(),
          },
        });
        showToast('Report submitted.');
      } else if (isBooking) {
        const startIso = parseDateInput(values.startAt);
        const endIso = parseDateInput(values.endAt);
        const phone = normalizePhone(values.contactPhone);
        if (!phone) throw new Error('Enter a valid 10-digit Indian mobile or +country number');
        if (!startIso || !endIso || Date.parse(startIso) >= Date.parse(endIso)) {
          throw new Error('Use YYYY-MM-DD HH:MM UTC format and ensure End time is after Start time');
        }
        const payload = {
          description: values.description.trim(),
          contactPhone: phone,
          address: values.address.trim(),
          pincode: values.pincode.trim(),
          city: values.city.trim(),
          state: values.state.trim(),
          country: values.country.trim(),
          allowNegotiation: Boolean(values.allowNegotiation),
          saveToProfile: Boolean(values.saveToProfile),
          startAt: startIso,
          endAt: endIso,
        };
        if (activeModal === 'booking') {
          await apiRequest('/bookings', {
            method: 'POST',
            auth: true,
            body: { ...payload, listingId: selectedItem.id },
          });
        } else {
          await apiRequest(`/work-posts/${selectedItem.id}/booking-requests`, {
            method: 'POST',
            auth: true,
            body: payload,
          });
        }
        if (values.saveToProfile) await refreshMe();
        showToast('Booking request sent.');
      } else if (isPostOrListing) {
        const amountNum = Number(values.rateOrBudget);
        if (!Number.isFinite(amountNum) || amountNum < 0) {
          throw new Error('Enter a valid non-negative amount');
        }
        const common = {
          title: values.title.trim(),
          category: values.category.trim(),
          city: values.city.trim(),
          state: values.state.trim(),
          country: values.country.trim(),
          pincode: values.pincode.trim(),
          address: values.address.trim(),
          locality: values.address.trim().slice(0, 100),
          description: values.description.trim(),
          ...(values.useMapPin && Number.isFinite(area?.lat) && Number.isFinite(area?.lng)
            ? { location: { lat: area.lat, lng: area.lng } }
            : {}),
        };
        if (activeModal === 'listing') {
          const expNum = values.experienceYears !== '' ? Number(values.experienceYears) : undefined;
          const areas = String(values.serviceAreas || '')
            .split(',')
            .map((x) => x.trim())
            .filter(Boolean);
          await apiRequest('/listings', {
            method: 'POST',
            auth: true,
            body: {
              ...common,
              rate: amountNum,
              rateType: values.rateType,
              ...(Number.isFinite(expNum) ? { experienceYears: expNum } : {}),
              ...(areas.length ? { serviceAreas: areas } : {}),
            },
          });
          showToast('Skill listing published.');
        } else {
          await apiRequest('/work-posts', {
            method: 'POST',
            auth: true,
            body: {
              ...common,
              budget: amountNum,
              workType: values.workType,
              headcount: Math.max(1, Math.min(100, Number(values.headcount) || 1)),
              ...(values.organizationId ? { organizationId: values.organizationId } : {}),
            },
          });
          showToast('Work post published.');
        }
      }

      onSuccess?.();
      onClose();
    } catch (err) {
      setServerError(friendlyError(err));
    } finally {
      setSubmitting(false);
    }
  }

  const titleMap = {
    'auth/login': 'Sign in to KaamSang',
    'auth/register': 'Create KaamSang Account',
    booking: 'Request Booking',
    'booking-work': 'Request Work Booking',
    apply: 'Apply for This Work',
    contact: 'Request Contact Details',
    report: 'Report Listing or Post',
    post: 'Post a Kaam',
    listing: 'Share Your Skill',
  };

  return (
    <Modal visible={Boolean(modal)} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.backdrop}
      >
        <View style={styles.sheet}>
          <View style={styles.handle} />
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={styles.eyebrow}>{isAuth ? 'ACCOUNT' : 'KAAMSANG ACTION'}</Text>
              <Text style={styles.title}>{titleMap[activeModal] || 'Action'}</Text>
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <X size={18} color={COLORS.ink} />
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            {!!serverError && (
              <View style={styles.errorBanner}>
                <Text style={styles.errorBannerText}>{serverError}</Text>
              </View>
            )}

            {isAuth && (
              <>
                <View style={styles.authSwitchRow}>
                  <Pressable
                    onPress={() => setAuthMode('auth/login')}
                    style={[styles.authTab, activeModal === 'auth/login' && styles.authTabActive]}
                  >
                    <Text style={[styles.authTabText, activeModal === 'auth/login' && styles.authTabTextActive]}>
                      Sign in
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setAuthMode('auth/register')}
                    style={[styles.authTab, activeModal === 'auth/register' && styles.authTabActive]}
                  >
                    <Text style={[styles.authTabText, activeModal === 'auth/register' && styles.authTabTextActive]}>
                      Create account
                    </Text>
                  </Pressable>
                </View>

                {activeModal === 'auth/login' && (
                  <Pressable
                    onPress={() => {
                      setValue('email', 'user1@demo.kaamsang.invalid', { shouldValidate: true });
                      setValue('password', 'KaamSangDemo123!', { shouldValidate: true });
                    }}
                    style={styles.autofillPill}
                  >
                    <Sparkles size={14} color={COLORS.greenText} />
                    <Text style={styles.autofillPillText}>Fill Demo Account (user1)</Text>
                  </Pressable>
                )}

                {activeModal === 'auth/register' && (
                  <Field label="Full name" required error={errors.name?.message}>
                    <Controller
                      control={control}
                      name="name"
                      rules={{ required: 'Full name is required', minLength: { value: 2, message: 'At least 2 characters' } }}
                      render={({ field: { onChange, value } }) => (
                        <TextInput
                          value={value}
                          onChangeText={onChange}
                          placeholder="e.g. Vijay Raj"
                          placeholderTextColor={COLORS.mutedLight}
                          style={[styles.input, errors.name && styles.inputInvalid]}
                        />
                      )}
                    />
                  </Field>
                )}

                <Field label="Email address" required error={errors.email?.message}>
                  <Controller
                    control={control}
                    name="email"
                    rules={{
                      required: 'Email is required',
                      pattern: { value: /^\S+@\S+\.\S+$/, message: 'Enter a valid email address' },
                    }}
                    render={({ field: { onChange, value } }) => (
                      <TextInput
                        value={value}
                        onChangeText={onChange}
                        autoCapitalize="none"
                        keyboardType="email-address"
                        placeholder="you@example.com"
                        placeholderTextColor={COLORS.mutedLight}
                        style={[styles.input, errors.email && styles.inputInvalid]}
                      />
                    )}
                  />
                </Field>

                <Field label="Password" required error={errors.password?.message}>
                  <View style={[styles.passwordWrap, errors.password && styles.inputInvalid]}>
                    <Controller
                      control={control}
                      name="password"
                      rules={{
                        required: 'Password is required',
                        minLength: { value: 8, message: 'At least 8 characters' },
                      }}
                      render={({ field: { onChange, value } }) => (
                        <TextInput
                          value={value}
                          onChangeText={onChange}
                          secureTextEntry={!showPassword}
                          placeholder="At least 8 characters"
                          placeholderTextColor={COLORS.mutedLight}
                          style={styles.passwordInput}
                        />
                      )}
                    />
                    <Pressable onPress={() => setShowPassword((s) => !s)} style={styles.eyeBtn}>
                      {showPassword ? <EyeOff size={18} color={COLORS.muted} /> : <Eye size={18} color={COLORS.muted} />}
                    </Pressable>
                  </View>
                </Field>
              </>
            )}

            {(activeModal === 'apply' || activeModal === 'contact') && (
              <>
                <View style={styles.quickTemplates}>
                  {(activeModal === 'apply'
                    ? [
                        'I have experience in this work and live nearby. Ready to start.',
                        'Available immediately at your requested budget. Please review my profile.',
                      ]
                    : [
                        'Namaste! I need help with this work. Please share your contact.',
                        'Hi, I am interested in booking your service soon.',
                      ]
                  ).map((tpl, idx) => (
                    <Pressable
                      key={idx}
                      onPress={() => setValue('message', tpl, { shouldValidate: true })}
                      style={styles.tplChip}
                    >
                      <Text style={styles.tplChipText} numberOfLines={1}>
                        + {tpl}
                      </Text>
                    </Pressable>
                  ))}
                </View>
                <Field label="Your message" required error={errors.message?.message}>
                <Controller
                  control={control}
                  name="message"
                  rules={{ required: 'Message is required', minLength: { value: 3, message: 'Enter at least 3 characters' } }}
                  render={({ field: { onChange, value } }) => (
                    <TextInput
                      value={value}
                      onChangeText={onChange}
                      multiline
                      numberOfLines={4}
                      placeholder="Introduce yourself and share details..."
                      placeholderTextColor={COLORS.mutedLight}
                      style={[styles.input, styles.textArea, errors.message && styles.inputInvalid]}
                    />
                  )}
                />
              </Field>
              </>
            )}

            {activeModal === 'report' && (
              <Field label="Reason for report" required error={errors.reason?.message}>
                <Controller
                  control={control}
                  name="reason"
                  rules={{ required: 'Reason is required', minLength: { value: 5, message: 'Provide at least 5 characters' } }}
                  render={({ field: { onChange, value } }) => (
                    <TextInput
                      value={value}
                      onChangeText={onChange}
                      multiline
                      numberOfLines={4}
                      placeholder="Explain what looks suspicious or inaccurate..."
                      placeholderTextColor={COLORS.mutedLight}
                      style={[styles.input, styles.textArea, errors.reason && styles.inputInvalid]}
                    />
                  )}
                />
              </Field>
            )}

            {isBooking && (
              <>
                <View style={styles.codeBox}>
                  <View style={styles.codeBoxHead}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                      <KeyRound size={14} color={COLORS.brand} />
                      <Text style={styles.codeBadgeText}>
                        {me?.user_code ? `Your ID: ${me.user_code}` : 'Member Code Lookup'}
                      </Text>
                    </View>
                    {me?.phone && me?.address && (
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        <CheckCircle2 size={13} color={COLORS.greenText} />
                        <Text style={styles.okTiny}>Profile ready</Text>
                      </View>
                    )}
                  </View>
                  <View style={styles.codeRow}>
                    <Controller
                      control={control}
                      name="memberCode"
                      render={({ field: { onChange, value } }) => (
                        <TextInput
                          value={value}
                          onChangeText={onChange}
                          placeholder="KS9880668 or Member Name"
                          placeholderTextColor={COLORS.mutedLight}
                          style={[styles.input, { flex: 1, marginBottom: 0 }]}
                        />
                      )}
                    />
                    <Pressable onPress={handleCodeLookup} disabled={lookupBusy} style={styles.lookupBtn}>
                      <Text style={styles.lookupBtnText}>{lookupBusy ? '...' : 'Lookup'}</Text>
                    </Pressable>
                  </View>
                  {!!lookupMsg && <Text style={styles.okTiny}>{lookupMsg}</Text>}
                  {!!lookupErr && <Text style={styles.fieldError}>{lookupErr}</Text>}
                </View>

                <Field label="Mobile number" required error={errors.contactPhone?.message}>
                  <Controller
                    control={control}
                    name="contactPhone"
                    rules={{
                      required: 'Mobile number is required',
                      validate: (v) => Boolean(normalizePhone(v)) || 'Enter valid 10-digit Indian mobile or +country number',
                    }}
                    render={({ field: { onChange, value } }) => (
                      <TextInput
                        value={value}
                        onChangeText={onChange}
                        keyboardType="phone-pad"
                        placeholder="9876543210 or +919876543210"
                        placeholderTextColor={COLORS.mutedLight}
                        style={[styles.input, errors.contactPhone && styles.inputInvalid]}
                      />
                    )}
                  />
                </Field>

                <Field label="Full street address" required error={errors.address?.message}>
                  <Controller
                    control={control}
                    name="address"
                    rules={{ required: 'Address is required' }}
                    render={({ field: { onChange, value } }) => (
                      <TextInput
                        value={value}
                        onChangeText={onChange}
                        placeholder="House no., street, landmark"
                        placeholderTextColor={COLORS.mutedLight}
                        style={[styles.input, errors.address && styles.inputInvalid]}
                      />
                    )}
                  />
                </Field>

                <View style={styles.row2}>
                  <View style={{ flex: 1 }}>
                    <Field label="Pincode" required error={errors.pincode?.message}>
                      <Controller
                        control={control}
                        name="pincode"
                        rules={{
                          required: 'Pincode is required',
                          pattern: { value: /^[A-Za-z0-9][A-Za-z0-9\-\s]{2,11}$/, message: 'Invalid pincode' },
                        }}
                        render={({ field: { onChange, value } }) => (
                          <TextInput
                            value={value}
                            onChangeText={onChange}
                            keyboardType="number-pad"
                            placeholder="226010"
                            placeholderTextColor={COLORS.mutedLight}
                            style={[styles.input, errors.pincode && styles.inputInvalid]}
                          />
                        )}
                      />
                    </Field>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Field label="City / District" required error={errors.city?.message}>
                      <Controller
                        control={control}
                        name="city"
                        rules={{ required: 'City is required' }}
                        render={({ field: { onChange, value } }) => (
                          <TextInput
                            value={value}
                            onChangeText={onChange}
                            placeholder="Lucknow"
                            placeholderTextColor={COLORS.mutedLight}
                            style={[styles.input, errors.city && styles.inputInvalid]}
                          />
                        )}
                      />
                    </Field>
                  </View>
                </View>

                <View style={styles.row2}>
                  <View style={{ flex: 1 }}>
                    <Field label="State" required error={errors.state?.message}>
                      <Controller
                        control={control}
                        name="state"
                        rules={{ required: 'State is required' }}
                        render={({ field: { onChange, value } }) => (
                          <TextInput
                            value={value}
                            onChangeText={onChange}
                            placeholder="Uttar Pradesh"
                            placeholderTextColor={COLORS.mutedLight}
                            style={[styles.input, errors.state && styles.inputInvalid]}
                          />
                        )}
                      />
                    </Field>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Field label="Country" required error={errors.country?.message}>
                      <Controller
                        control={control}
                        name="country"
                        rules={{ required: 'Country is required' }}
                        render={({ field: { onChange, value } }) => (
                          <TextInput
                            value={value}
                            onChangeText={onChange}
                            placeholder="India"
                            placeholderTextColor={COLORS.mutedLight}
                            style={[styles.input, errors.country && styles.inputInvalid]}
                          />
                        )}
                      />
                    </Field>
                  </View>
                </View>

                <View style={styles.scheduleBox}>
                  <View style={styles.scheduleHead}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                      <Calendar size={14} color={COLORS.brand} />
                      <Text style={styles.codeBadgeText}>Pick Work Time</Text>
                    </View>
                    <Pressable onPress={() => setShowCustomTime((s) => !s)}>
                      <Text style={styles.editTimeLink}>
                        {showCustomTime ? 'Hide exact UTC' : 'Edit exact time'}
                      </Text>
                    </Pressable>
                  </View>

                  <View style={styles.pillRow}>
                    {[
                      ['soon', 'In 2 hrs (2h)'],
                      ['evening', 'Today 5–7 PM'],
                      ['tmrw_morning', 'Tomorrow 9–1'],
                      ['tmrw_full', 'Tomorrow 9–6'],
                    ].map(([k, lbl]) => (
                      <Pressable
                        key={k}
                        onPress={() => {
                          const p = buildSchedulePreset(k);
                          setSelectedPreset(k);
                          setValue('startAt', p.startLocal, { shouldValidate: true });
                          setValue('endAt', p.endLocal, { shouldValidate: true });
                        }}
                        style={[styles.typePill, selectedPreset === k && styles.typePillActive]}
                      >
                        <Text style={[styles.typePillText, selectedPreset === k && styles.typePillTextActive]}>
                          {lbl}
                        </Text>
                      </Pressable>
                    ))}
                  </View>

                  <View style={styles.localPreview}>
                    <Clock size={13} color={COLORS.greenText} />
                    <Text style={styles.localPreviewText}>
                      {formatLocalDateTime(parseDateInput(startWatch)) || startWatch} →{' '}
                      {formatLocalDateTime(parseDateInput(endWatch)) || endWatch}
                    </Text>
                  </View>

                  {showCustomTime && (
                    <View style={[styles.row2, isCompact && styles.rowStack]}>
                      <View style={{ flex: 1 }}>
                        <Field label="Start (UTC YYYY-MM-DD HH:MM)" required>
                          <Controller
                            control={control}
                            name="startAt"
                            rules={{ required: 'Start time required' }}
                            render={({ field: { onChange, value } }) => (
                              <TextInput
                                value={value}
                                onChangeText={onChange}
                                placeholder="2026-12-10 10:00"
                                style={styles.input}
                              />
                            )}
                          />
                        </Field>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Field label="End (UTC YYYY-MM-DD HH:MM)" required>
                          <Controller
                            control={control}
                            name="endAt"
                            rules={{ required: 'End time required' }}
                            render={({ field: { onChange, value } }) => (
                              <TextInput
                                value={value}
                                onChangeText={onChange}
                                placeholder="2026-12-10 12:00"
                                style={styles.input}
                              />
                            )}
                          />
                        </Field>
                      </View>
                    </View>
                  )}
                </View>

                <Field label="Work description" required error={errors.description?.message}>
                  <Controller
                    control={control}
                    name="description"
                    rules={{ required: 'Work description is required' }}
                    render={({ field: { onChange, value } }) => (
                      <TextInput
                        value={value}
                        onChangeText={onChange}
                        multiline
                        numberOfLines={3}
                        placeholder="Describe exact task & scope..."
                        placeholderTextColor={COLORS.mutedLight}
                        style={[styles.input, styles.textArea, errors.description && styles.inputInvalid]}
                      />
                    )}
                  />
                </Field>

                <View style={styles.switchRow}>
                  <Text style={styles.switchLabel}>Allow rate negotiation</Text>
                  <Controller
                    control={control}
                    name="allowNegotiation"
                    render={({ field: { onChange, value } }) => (
                      <Switch value={Boolean(value)} onValueChange={onChange} trackColor={{ true: COLORS.accent }} />
                    )}
                  />
                </View>

                <View style={styles.switchRow}>
                  <Text style={styles.switchLabel}>Save mobile & address to profile</Text>
                  <Controller
                    control={control}
                    name="saveToProfile"
                    render={({ field: { onChange, value } }) => (
                      <Switch value={Boolean(value)} onValueChange={onChange} trackColor={{ true: COLORS.accent }} />
                    )}
                  />
                </View>
              </>
            )}

            {isPostOrListing && (
              <>
                {me && (
                  <Pressable onPress={fillFromProfile} style={styles.autofillPill}>
                    <Sparkles size={14} color={COLORS.greenText} />
                    <Text style={styles.autofillPillText}>Auto-fill saved address from Profile ({me.user_code})</Text>
                  </Pressable>
                )}

                <Field label={activeModal === 'listing' ? 'Skill title' : 'Kaam title'} required error={errors.title?.message}>
                  <Controller
                    control={control}
                    name="title"
                    rules={{ required: 'Title is required' }}
                    render={({ field: { onChange, value } }) => (
                      <TextInput
                        value={value}
                        onChangeText={onChange}
                        placeholder={modal === 'listing' ? 'e.g. Home Electrician' : 'e.g. Store Counter Assistant'}
                        placeholderTextColor={COLORS.mutedLight}
                        style={[styles.input, errors.title && styles.inputInvalid]}
                      />
                    )}
                  />
                </Field>

                <Field label="Category" required error={errors.category?.message}>
                  <Controller
                    control={control}
                    name="category"
                    rules={{ required: 'Category is required' }}
                    render={({ field: { onChange, value } }) => (
                      <>
                        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
                          {QUICK_CATEGORIES.map((c) => {
                            const active = String(value || '').toLowerCase() === c.toLowerCase();
                            return (
                              <Pressable
                                key={c}
                                onPress={() => onChange(c)}
                                style={[styles.typePill, { marginRight: 6 }, active && styles.typePillActive]}
                              >
                                <Text style={[styles.typePillText, active && styles.typePillTextActive]}>
                                  {c}
                                </Text>
                              </Pressable>
                            );
                          })}
                        </ScrollView>
                        <TextInput
                          value={value}
                          onChangeText={onChange}
                          placeholder="e.g. Electrical, Plumbing, Dairy, Care"
                          placeholderTextColor={COLORS.mutedLight}
                          style={[styles.input, errors.category && styles.inputInvalid]}
                        />
                      </>
                    )}
                  />
                </Field>

                <View style={[styles.row2, isCompact && styles.rowStack]}>
                  <View style={{ flex: 1 }}>
                    <Field label="Amount (₹)" required error={errors.rateOrBudget?.message}>
                      <Controller
                        control={control}
                        name="rateOrBudget"
                        rules={{
                          required: 'Amount is required',
                          pattern: { value: /^\d+(?:\.\d{1,2})?$/, message: 'Invalid amount' },
                        }}
                        render={({ field: { onChange, value } }) => (
                          <TextInput
                            value={value}
                            onChangeText={onChange}
                            keyboardType="numeric"
                            placeholder="500"
                            placeholderTextColor={COLORS.mutedLight}
                            style={[styles.input, errors.rateOrBudget && styles.inputInvalid]}
                          />
                        )}
                      />
                    </Field>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Field label={modal === 'listing' ? 'Rate type' : 'Work type'} required>
                      <View style={styles.pillRow}>
                        {(modal === 'listing'
                          ? ['hour', 'day', 'project', 'month']
                          : ['hourly', 'daily', 'project', 'part-time', 'full-time']
                        ).map((opt) => (
                          <Controller
                            key={opt}
                            control={control}
                            name={modal === 'listing' ? 'rateType' : 'workType'}
                            render={({ field: { onChange, value } }) => (
                              <Pressable
                                onPress={() => onChange(opt)}
                                style={[styles.typePill, value === opt && styles.typePillActive]}
                              >
                                <Text style={[styles.typePillText, value === opt && styles.typePillTextActive]}>
                                  {opt}
                                </Text>
                              </Pressable>
                            )}
                          />
                        ))}
                      </View>
                    </Field>
                  </View>
                </View>

                <Field label="Full address" required error={errors.address?.message}>
                  <Controller
                    control={control}
                    name="address"
                    rules={{ required: 'Address is required' }}
                    render={({ field: { onChange, value } }) => (
                      <TextInput
                        value={value}
                        onChangeText={onChange}
                        placeholder="Area, landmark, house no."
                        placeholderTextColor={COLORS.mutedLight}
                        style={[styles.input, errors.address && styles.inputInvalid]}
                      />
                    )}
                  />
                </Field>

                <View style={styles.row2}>
                  <View style={{ flex: 1 }}>
                    <Field label="Pincode" required error={errors.pincode?.message}>
                      <Controller
                        control={control}
                        name="pincode"
                        rules={{ required: 'Pincode required' }}
                        render={({ field: { onChange, value } }) => (
                          <TextInput
                            value={value}
                            onChangeText={onChange}
                            keyboardType="number-pad"
                            placeholder="226010"
                            placeholderTextColor={COLORS.mutedLight}
                            style={[styles.input, errors.pincode && styles.inputInvalid]}
                          />
                        )}
                      />
                    </Field>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Field label="City / District" required error={errors.city?.message}>
                      <Controller
                        control={control}
                        name="city"
                        rules={{ required: 'City required' }}
                        render={({ field: { onChange, value } }) => (
                          <TextInput
                            value={value}
                            onChangeText={onChange}
                            placeholder="Lucknow"
                            placeholderTextColor={COLORS.mutedLight}
                            style={[styles.input, errors.city && styles.inputInvalid]}
                          />
                        )}
                      />
                    </Field>
                  </View>
                </View>

                <View style={styles.row2}>
                  <View style={{ flex: 1 }}>
                    <Field label="State" required error={errors.state?.message}>
                      <Controller
                        control={control}
                        name="state"
                        rules={{ required: 'State required' }}
                        render={({ field: { onChange, value } }) => (
                          <TextInput
                            value={value}
                            onChangeText={onChange}
                            placeholder="Uttar Pradesh"
                            placeholderTextColor={COLORS.mutedLight}
                            style={[styles.input, errors.state && styles.inputInvalid]}
                          />
                        )}
                      />
                    </Field>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Field label="Country" required error={errors.country?.message}>
                      <Controller
                        control={control}
                        name="country"
                        rules={{ required: 'Country required' }}
                        render={({ field: { onChange, value } }) => (
                          <TextInput
                            value={value}
                            onChangeText={onChange}
                            placeholder="India"
                            placeholderTextColor={COLORS.mutedLight}
                            style={[styles.input, errors.country && styles.inputInvalid]}
                          />
                        )}
                      />
                    </Field>
                  </View>
                </View>

                {modal === 'listing' ? (
                  <View style={styles.row2}>
                    <View style={{ flex: 1 }}>
                      <Field label="Experience (years)">
                        <Controller
                          control={control}
                          name="experienceYears"
                          render={({ field: { onChange, value } }) => (
                            <TextInput
                              value={value}
                              onChangeText={onChange}
                              keyboardType="numeric"
                              placeholder="e.g. 5"
                              placeholderTextColor={COLORS.mutedLight}
                              style={styles.input}
                            />
                          )}
                        />
                      </Field>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Field label="Service areas">
                        <Controller
                          control={control}
                          name="serviceAreas"
                          render={({ field: { onChange, value } }) => (
                            <TextInput
                              value={value}
                              onChangeText={onChange}
                              placeholder="Gomti Nagar, Aliganj"
                              placeholderTextColor={COLORS.mutedLight}
                              style={styles.input}
                            />
                          )}
                        />
                      </Field>
                    </View>
                  </View>
                ) : (
                  <Field label="Workers needed">
                    <Controller
                      control={control}
                      name="headcount"
                      render={({ field: { onChange, value } }) => (
                        <TextInput
                          value={value}
                          onChangeText={onChange}
                          keyboardType="numeric"
                          placeholder="1"
                          placeholderTextColor={COLORS.mutedLight}
                          style={styles.input}
                        />
                      )}
                    />
                  </Field>
                )}

                {modal === 'post' && orgs.length > 0 && (
                  <Field label="Post as organization (optional)">
                    <View style={styles.pillRow}>
                      <Controller
                        control={control}
                        name="organizationId"
                        render={({ field: { onChange, value } }) => (
                          <>
                            <Pressable
                              onPress={() => onChange('')}
                              style={[styles.typePill, !value && styles.typePillActive]}
                            >
                              <Text style={[styles.typePillText, !value && styles.typePillTextActive]}>
                                Personal
                              </Text>
                            </Pressable>
                            {orgs.map((o) => (
                              <Pressable
                                key={o.id}
                                onPress={() => onChange(o.id)}
                                style={[styles.typePill, value === o.id && styles.typePillActive]}
                              >
                                <Text style={[styles.typePillText, value === o.id && styles.typePillTextActive]}>
                                  {o.name}
                                </Text>
                              </Pressable>
                            ))}
                          </>
                        )}
                      />
                    </View>
                  </Field>
                )}

                <Field label="Description" required error={errors.description?.message}>
                  <Controller
                    control={control}
                    name="description"
                    rules={{ required: 'Description is required' }}
                    render={({ field: { onChange, value } }) => (
                      <TextInput
                        value={value}
                        onChangeText={onChange}
                        multiline
                        numberOfLines={3}
                        placeholder="Describe work requirements, tools, or timings..."
                        placeholderTextColor={COLORS.mutedLight}
                        style={[styles.input, styles.textArea, errors.description && styles.inputInvalid]}
                      />
                    )}
                  />
                </Field>
              </>
            )}

            <Pressable
              disabled={submitting}
              onPress={handleSubmit(onSubmit)}
              style={({ pressed }) => [styles.submitBtn, pressed && { opacity: 0.85 }]}
            >
              {submitting ? (
                <ActivityIndicator size="small" color={COLORS.white} />
              ) : (
                <Text style={styles.submitBtnText}>
                  {activeModal === 'auth/login'
                    ? 'Sign in'
                    : activeModal === 'auth/register'
                    ? 'Create account'
                    : isBooking
                    ? 'Send booking request'
                    : isPostOrListing
                    ? 'Publish now'
                    : 'Submit'}
                </Text>
              )}
            </Pressable>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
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
    maxHeight: '92%',
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 99,
    backgroundColor: COLORS.borderStrong,
    alignSelf: 'center',
    marginBottom: 10,
  },
  authSwitchRow: {
    flexDirection: 'row',
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.md,
    padding: 4,
    gap: 4,
    marginBottom: 12,
  },
  authTab: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: RADII.sm,
    alignItems: 'center',
  },
  authTabActive: {
    backgroundColor: COLORS.brand,
  },
  authTabText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.muted,
  },
  authTabTextActive: {
    color: COLORS.white,
  },
  quickTemplates: {
    gap: 6,
    marginBottom: 10,
  },
  tplChip: {
    backgroundColor: COLORS.surfaceTint,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADII.sm,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  tplChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.greenText,
  },
  scheduleBox: {
    backgroundColor: COLORS.surfaceTint,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADII.md,
    padding: 11,
    marginBottom: 12,
    gap: 8,
  },
  scheduleHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  editTimeLink: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.greenText,
  },
  localPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.white,
    borderRadius: RADII.sm,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  localPreviewText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.ink,
  },
  rowStack: {
    flexDirection: 'column',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  eyebrow: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.9,
    color: COLORS.accent,
  },
  title: {
    fontSize: 19,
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
  errorBanner: {
    backgroundColor: '#fff1f1',
    borderWidth: 1,
    borderColor: '#f3c3c3',
    borderRadius: RADII.sm,
    padding: 10,
    marginBottom: 12,
  },
  errorBannerText: {
    color: COLORS.redText,
    fontSize: 12.5,
    fontWeight: '700',
  },
  fieldWrap: {
    marginBottom: 10,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.inkSoft,
    marginBottom: 5,
  },
  fieldError: {
    color: COLORS.redText,
    fontSize: 11.5,
    fontWeight: '600',
    marginTop: 4,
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
  },
  inputInvalid: {
    borderColor: COLORS.redDot,
    backgroundColor: '#fffafa',
  },
  textArea: {
    minHeight: 82,
    textAlignVertical: 'top',
  },
  passwordWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.sm,
    paddingRight: 8,
  },
  passwordInput: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: COLORS.ink,
  },
  eyeBtn: {
    padding: 6,
  },
  codeBox: {
    backgroundColor: COLORS.surfaceTint,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADII.md,
    padding: 10,
    marginBottom: 12,
    gap: 8,
  },
  codeBoxHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  codeBadgeText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.brand,
  },
  okTiny: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.greenText,
  },
  codeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  lookupBtn: {
    backgroundColor: COLORS.brand,
    borderRadius: RADII.sm,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  lookupBtnText: {
    color: COLORS.white,
    fontSize: 12.5,
    fontWeight: '700',
  },
  row2: {
    flexDirection: 'row',
    gap: 8,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  switchLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.inkSoft,
  },
  autofillPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.accentSoft,
    borderRadius: RADII.pill,
    paddingHorizontal: 12,
    paddingVertical: 7,
    alignSelf: 'flex-start',
    marginBottom: 12,
  },
  autofillPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.greenText,
  },
  pillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  typePill: {
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.white,
    borderRadius: RADII.pill,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  typePillActive: {
    backgroundColor: COLORS.brand,
    borderColor: COLORS.brand,
  },
  typePillText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.inkSoft,
  },
  typePillTextActive: {
    color: COLORS.white,
  },
  submitBtn: {
    backgroundColor: COLORS.brandDark,
    borderRadius: RADII.md,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 12,
    marginBottom: 24,
  },
  submitBtnText: {
    color: COLORS.white,
    fontSize: 14.5,
    fontWeight: '800',
  },
});
