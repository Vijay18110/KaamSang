import React, { useEffect, useMemo, useRef, useState } from 'react';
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
import {
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  Eye,
  EyeOff,
  KeyRound,
  Landmark,
  Lock,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Wallet,
  X,
} from 'lucide-react-native';
import { apiRequest, friendlyError, lookupMemberByCode, saveSession, searchMembers } from '../api/client';
import { useApp } from '../context/AppContext';
import { QUICK_CATEGORIES, RADII } from '../theme';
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
  const { theme } = useApp();
  return (
    <View style={{ marginBottom: 10 }}>
      <Text style={{ fontSize: 12, fontWeight: '700', color: theme.inkSoft, marginBottom: 4 }}>
        {label}
        {required ? <Text style={{ color: theme.redText }}> *</Text> : null}
      </Text>
      {children}
      {!!error && <Text style={{ color: theme.redText, fontSize: 11.5, marginTop: 3 }}>{error}</Text>}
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
  const { me, area, refreshMe, showToast, theme: COLORS } = useApp();
  const { isCompact } = useResponsive();
  const styles = useMemo(() => makeStyles(COLORS), [COLORS]);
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
  const [bookingStep, setBookingStep] = useState('details');
  const [showExtraBooking, setShowExtraBooking] = useState(false);
  const pendingReceiptRef = useRef(null);

  const activeModal = modal === 'auth/login' || modal === 'auth/register' ? authMode : modal;
  const isAuth = activeModal === 'auth/login' || activeModal === 'auth/register';
  const isBooking = activeModal === 'booking' || activeModal === 'booking-work';
  const isPostOrListing = activeModal === 'post' || activeModal === 'listing';

  const rawRate = Number(selectedItem?.rate ?? selectedItem?.budget ?? 0);
  const serviceAmount = Number.isFinite(rawRate) && rawRate > 0 ? Math.round(rawRate * 100) / 100 : 0;
  const platformFee = serviceAmount <= 0 ? 29 : Math.min(299, Math.max(29, Math.round(serviceAmount * 0.05)));
  const fullAdvanceTotal = serviceAmount + platformFee;

  const {
    control,
    handleSubmit,
    reset,
    watch,
    trigger,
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
    setBookingStep('details');
    setShowExtraBooking(false);
    pendingReceiptRef.current = null;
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
      city: me?.city || area?.city || selectedItem?.city || '',
      state: me?.state || '',
      country: me?.country || 'India',
      pincode: me?.pincode || '',
      address: me?.address || area?.locality || selectedItem?.locality || '',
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
      saveToProfile: !(me?.phone && (me?.city || me?.address)),
      paymentMode: 'platform_fee_only',
      paymentMethod: 'upi',
      paymentAccount: '',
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
        const targetType = activeModal === 'booking' ? 'listing' : 'work_post';
        const mode = values.paymentMode || 'platform_fee_only';
        const payKey = `${targetType}:${selectedItem.id}:${mode}`;
        let receipt = null;
        if (pendingReceiptRef.current?.key === payKey && pendingReceiptRef.current?.receipt?.id) {
          receipt = pendingReceiptRef.current.receipt;
        } else {
          receipt = await apiRequest('/payments/checkout', {
            method: 'POST',
            auth: true,
            body: {
              targetType,
              targetId: selectedItem.id,
              paymentMode: mode,
              paymentMethod: values.paymentMethod || 'upi',
              paymentAccount: (values.paymentAccount || '').trim(),
            },
          });
          pendingReceiptRef.current = { key: payKey, receipt };
        }
        const city = (values.city || '').trim() || me?.city || area?.city || selectedItem?.city || 'Lucknow';
        const addr = (values.address || '').trim() || me?.address || selectedItem?.locality || area?.locality || city;
        const pin = (values.pincode || '').trim() || me?.pincode || selectedItem?.pincode || '226001';
        const st = (values.state || '').trim() || me?.state || selectedItem?.state || 'Uttar Pradesh';
        const ctry = (values.country || '').trim() || me?.country || selectedItem?.country || 'India';
        const desc = (values.description || '').trim();
        const payload = {
          paymentId: receipt.id,
          description: desc || `Booking request for ${selectedItem?.title || 'service'}`.slice(0, 200),
          contactPhone: phone,
          city,
          address: addr,
          pincode: pin,
          state: st,
          country: ctry,
          location: [addr, city].filter(Boolean).join(', ') || city,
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
        pendingReceiptRef.current = null;
        if (values.saveToProfile) await refreshMe();
        showToast(
          `Booking sent! Receipt ${receipt.receipt_no} · ₹${receipt.amount_paid_now} paid${
            receipt.balance_due > 0 ? ` (Due later ₹${receipt.balance_due})` : ' (Full advance settled)'
          }`
        );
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
                <View style={styles.stepBar}>
                  <Pressable
                    onPress={() => setBookingStep('details')}
                    style={[styles.stepPill, bookingStep === 'details' ? styles.stepPillActive : styles.stepPillDone]}
                  >
                    <Text style={[styles.stepPillText, bookingStep === 'details' && styles.stepPillTextActive]}>
                      1. Quick Details
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={async () => {
                      const ok = await trigger(['contactPhone', 'city', 'startAt', 'endAt']);
                      if (ok) setBookingStep('payment');
                    }}
                    style={[styles.stepPill, bookingStep === 'payment' && styles.stepPillActive]}
                  >
                    <Text style={[styles.stepPillText, bookingStep === 'payment' && styles.stepPillTextActive]}>
                      2. Payment
                    </Text>
                  </Pressable>
                </View>

                {bookingStep === 'details' ? (
                  <>
                    <View style={styles.codeBox}>
                      <View style={styles.codeBoxHead}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                          <KeyRound size={14} color={COLORS.brand} />
                          <Text style={styles.codeBadgeText}>
                            {me?.user_code ? `Your ID: ${me.user_code}` : 'Member Code Lookup'}
                          </Text>
                        </View>
                        {Boolean(me?.phone && (me?.city || me?.address)) && (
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
                              placeholder="Optional: KS9880668 or Name"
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

                    <Field label="City / Area" required error={errors.city?.message}>
                      <Controller
                        control={control}
                        name="city"
                        rules={{ required: 'City or area is required' }}
                        render={({ field: { onChange, value } }) => (
                          <TextInput
                            value={value}
                            onChangeText={onChange}
                            placeholder="e.g. Gomti Nagar, Lucknow"
                            placeholderTextColor={COLORS.mutedLight}
                            style={[styles.input, errors.city && styles.inputInvalid]}
                          />
                        )}
                      />
                    </Field>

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

                    <Pressable
                      onPress={() => setShowExtraBooking((v) => !v)}
                      style={styles.extraToggleBtn}
                    >
                      <Text style={styles.extraToggleText}>
                        {showExtraBooking
                          ? 'Hide optional address & notes'
                          : '+ Optional: Add work note, address, pincode or state'}
                      </Text>
                    </Pressable>

                    {showExtraBooking && (
                      <>
                        <Field label="Work note (optional)" error={errors.description?.message}>
                          <Controller
                            control={control}
                            name="description"
                            render={({ field: { onChange, value } }) => (
                              <TextInput
                                value={value}
                                onChangeText={onChange}
                                multiline
                                numberOfLines={2}
                                placeholder="Optional work details..."
                                placeholderTextColor={COLORS.mutedLight}
                                style={[styles.input, styles.textArea]}
                              />
                            )}
                          />
                        </Field>

                        <Field label="Street address (optional)" error={errors.address?.message}>
                          <Controller
                            control={control}
                            name="address"
                            render={({ field: { onChange, value } }) => (
                              <TextInput
                                value={value}
                                onChangeText={onChange}
                                placeholder="House no., street, landmark"
                                placeholderTextColor={COLORS.mutedLight}
                                style={styles.input}
                              />
                            )}
                          />
                        </Field>

                        <View style={styles.row2}>
                          <View style={{ flex: 1 }}>
                            <Field label="Pincode (optional)">
                              <Controller
                                control={control}
                                name="pincode"
                                render={({ field: { onChange, value } }) => (
                                  <TextInput
                                    value={value}
                                    onChangeText={onChange}
                                    keyboardType="number-pad"
                                    placeholder="226010"
                                    placeholderTextColor={COLORS.mutedLight}
                                    style={styles.input}
                                  />
                                )}
                              />
                            </Field>
                          </View>
                          <View style={{ flex: 1 }}>
                            <Field label="State (optional)">
                              <Controller
                                control={control}
                                name="state"
                                render={({ field: { onChange, value } }) => (
                                  <TextInput
                                    value={value}
                                    onChangeText={onChange}
                                    placeholder="Uttar Pradesh"
                                    placeholderTextColor={COLORS.mutedLight}
                                    style={styles.input}
                                  />
                                )}
                              />
                            </Field>
                          </View>
                        </View>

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
                      </>
                    )}

                    <View style={styles.switchRow}>
                      <Text style={styles.switchLabel}>Save mobile &amp; city to profile</Text>
                      <Controller
                        control={control}
                        name="saveToProfile"
                        render={({ field: { onChange, value } }) => (
                          <Switch value={Boolean(value)} onValueChange={onChange} trackColor={{ true: COLORS.accent }} />
                        )}
                      />
                    </View>
                  </>
                ) : (
                  <View style={styles.payBox}>
                    <View style={styles.reviewMini}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.reviewMiniTitle} numberOfLines={1}>
                          {selectedItem?.title || 'Service booking'}
                        </Text>
                        <Text style={styles.reviewMiniSub}>
                          {watch('city') || 'Local'} · {watch('contactPhone')}
                        </Text>
                      </View>
                      <Pressable onPress={() => setBookingStep('details')}>
                        <Text style={styles.editTimeLink}>Edit</Text>
                      </Pressable>
                    </View>

                    <View style={styles.payHead}>
                      <View style={styles.paySecurePill}>
                        <ShieldCheck size={13} color={COLORS.greenText} />
                        <Text style={styles.paySecureText}>Pre-Booking Checkout</Text>
                      </View>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        <Lock size={11} color={COLORS.muted} />
                        <Text style={styles.payLockNote}>Platform fee required</Text>
                      </View>
                    </View>

                    <Controller
                      control={control}
                      name="paymentMode"
                      render={({ field: { onChange, value } }) => {
                        const mode = value || 'platform_fee_only';
                        return (
                          <View style={styles.payOptGrid}>
                            <Pressable
                              onPress={() => onChange('platform_fee_only')}
                              style={[styles.payOptCard, mode === 'platform_fee_only' && styles.payOptCardSelected]}
                            >
                              <View style={styles.payBadgeFee}>
                                <Text style={styles.payBadgeFeeText}>Mandatory Minimum</Text>
                              </View>
                              <Text style={styles.payOptTitle}>Pay Platform Fee Only</Text>
                              <Text style={styles.payOptPrice}>₹{platformFee.toLocaleString('en-IN')} now</Text>
                              <Text style={styles.payOptSub}>
                                ₹{serviceAmount.toLocaleString('en-IN')} due later
                              </Text>
                            </Pressable>

                            <Pressable
                              onPress={() => onChange('full_advance')}
                              style={[styles.payOptCard, mode === 'full_advance' && styles.payOptCardSelected]}
                            >
                              <View style={styles.payBadgeAdv}>
                                <Text style={styles.payBadgeAdvText}>Optional · Zero Due</Text>
                              </View>
                              <Text style={styles.payOptTitle}>Full Advance Payment</Text>
                              <Text style={styles.payOptPrice}>₹{fullAdvanceTotal.toLocaleString('en-IN')} now</Text>
                              <Text style={styles.payOptSub}>
                                ₹{serviceAmount.toLocaleString('en-IN')} + ₹{platformFee} fee
                              </Text>
                            </Pressable>
                          </View>
                        );
                      }}
                    />

                    <Controller
                      control={control}
                      name="paymentMethod"
                      render={({ field: { onChange, value } }) => {
                        const activeMethod = value || 'upi';
                        return (
                          <View style={styles.payMethodsRow}>
                            {[
                              { id: 'upi', label: 'UPI', Icon: Smartphone },
                              { id: 'card', label: 'Card', Icon: CreditCard },
                              { id: 'netbanking', label: 'Bank', Icon: Landmark },
                              { id: 'wallet', label: 'Wallet', Icon: Wallet },
                            ].map(({ id, label, Icon }) => {
                              const selected = activeMethod === id;
                              return (
                                <Pressable
                                  key={id}
                                  onPress={() => onChange(id)}
                                  style={[styles.payMethodChip, selected && styles.payMethodChipActive]}
                                >
                                  <Icon size={13} color={selected ? COLORS.white : COLORS.inkSoft} />
                                  <Text style={[styles.payMethodText, selected && styles.payMethodTextActive]}>
                                    {label}
                                  </Text>
                                </Pressable>
                              );
                            })}
                          </View>
                        );
                      }}
                    />

                    <Controller
                      control={control}
                      name="paymentAccount"
                      render={({ field: { onChange, value } }) => (
                        <TextInput
                          value={value}
                          onChangeText={onChange}
                          placeholder="Optional UPI ID / Card label (e.g. vijay@upi)"
                          placeholderTextColor={COLORS.mutedLight}
                          style={[styles.input, { marginBottom: 0 }]}
                        />
                      )}
                    />

                    {(() => {
                      const m = watch('paymentMode') || 'platform_fee_only';
                      const dueNow = m === 'full_advance' ? fullAdvanceTotal : platformFee;
                      const dueLater = m === 'full_advance' ? 0 : serviceAmount;
                      return (
                        <View style={styles.paySummary}>
                          <View style={styles.paySummaryRow}>
                            <Text style={styles.paySumLbl}>Service Amount</Text>
                            <Text style={styles.paySumVal}>₹{serviceAmount.toLocaleString('en-IN')}</Text>
                          </View>
                          <View style={styles.paySummaryRow}>
                            <Text style={styles.paySumLbl}>Platform Fee (5%, ₹29–₹299)</Text>
                            <Text style={styles.paySumVal}>₹{platformFee.toLocaleString('en-IN')}</Text>
                          </View>
                          <View style={[styles.paySummaryRow, styles.paySumTotalRow]}>
                            <Text style={styles.paySumTotal}>Payable Now</Text>
                            <Text style={styles.paySumTotal}>₹{dueNow.toLocaleString('en-IN')}</Text>
                          </View>
                          <View style={styles.paySummaryRow}>
                            <Text style={styles.paySumMuted}>Balance After Work</Text>
                            <Text style={styles.paySumMuted}>₹{dueLater.toLocaleString('en-IN')}</Text>
                          </View>
                        </View>
                      );
                    })()}
                  </View>
                )}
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

            {isBooking && bookingStep === 'details' ? (
              <Pressable
                onPress={async () => {
                  const ok = await trigger(['contactPhone', 'city', 'startAt', 'endAt']);
                  if (ok) setBookingStep('payment');
                }}
                style={({ pressed }) => [styles.submitBtn, pressed && { opacity: 0.85 }]}
              >
                <Text style={styles.submitBtnText}>
                  Continue to Payment (₹{platformFee.toLocaleString('en-IN')} min)
                </Text>
              </Pressable>
            ) : isBooking && bookingStep === 'payment' ? (
              <View style={styles.payBtnRow}>
                <Pressable
                  disabled={submitting}
                  onPress={() => setBookingStep('details')}
                  style={styles.backBtn}
                >
                  <Text style={styles.backBtnText}>Back</Text>
                </Pressable>
                <Pressable
                  disabled={submitting}
                  onPress={handleSubmit(onSubmit)}
                  style={({ pressed }) => [styles.submitBtn, { flex: 1, marginTop: 0 }, pressed && { opacity: 0.85 }]}
                >
                  {submitting ? (
                    <ActivityIndicator size="small" color={COLORS.white} />
                  ) : (
                    <Text style={styles.submitBtnText}>
                      Pay ₹{(
                        (watch('paymentMode') || 'platform_fee_only') === 'full_advance'
                          ? fullAdvanceTotal
                          : platformFee
                      ).toLocaleString('en-IN')} & Book
                    </Text>
                  )}
                </Pressable>
              </View>
            ) : (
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
                      : isPostOrListing
                      ? 'Publish now'
                      : 'Submit'}
                  </Text>
                )}
              </Pressable>
            )}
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
  payBox: {
    marginTop: 10,
    backgroundColor: '#f5faef',
    borderWidth: 1,
    borderColor: '#cbe0bf',
    borderRadius: RADII.lg,
    padding: 12,
    gap: 10,
  },
  payHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 6,
  },
  paySecurePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.accentSoft,
    borderRadius: RADII.pill,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  paySecureText: { fontSize: 11.5, fontWeight: '800', color: COLORS.greenText },
  payLockNote: { fontSize: 11, fontWeight: '600', color: COLORS.muted },
  payOptGrid: { flexDirection: 'row', gap: 8 },
  payOptCard: {
    flex: 1,
    backgroundColor: COLORS.white,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: RADII.md,
    padding: 10,
    gap: 3,
  },
  payOptCardSelected: {
    borderColor: COLORS.brand,
    backgroundColor: '#f6fbf2',
  },
  payBadgeFee: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.amberBg,
    borderRadius: RADII.pill,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  payBadgeFeeText: { fontSize: 9.5, fontWeight: '800', color: COLORS.amberText },
  payBadgeAdv: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.greenHalo,
    borderRadius: RADII.pill,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  payBadgeAdvText: { fontSize: 9.5, fontWeight: '800', color: COLORS.greenText },
  payOptTitle: { fontSize: 12.5, fontWeight: '800', color: COLORS.ink, marginTop: 3 },
  payOptPrice: { fontSize: 14.5, fontWeight: '800', color: COLORS.brand },
  payOptSub: { fontSize: 11, color: COLORS.muted },
  payMethodsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  payMethodChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADII.pill,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  payMethodChipActive: { backgroundColor: COLORS.brand, borderColor: COLORS.brand },
  payMethodText: { fontSize: 11.5, fontWeight: '700', color: COLORS.inkSoft },
  payMethodTextActive: { color: COLORS.white },
  paySummary: {
    backgroundColor: '#ebf3e3',
    borderRadius: RADII.sm,
    padding: 10,
    gap: 4,
  },
  paySummaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  paySumLbl: { fontSize: 12, color: COLORS.inkSoft },
  paySumVal: { fontSize: 12, fontWeight: '700', color: COLORS.ink },
  paySumTotalRow: {
    marginTop: 4,
    paddingTop: 5,
    borderTopWidth: 1,
    borderTopColor: '#c7dab9',
  },
  paySumTotal: { fontSize: 13.5, fontWeight: '800', color: COLORS.brand },
  paySumMuted: { fontSize: 11.5, color: COLORS.muted },
  stepBar: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.pill,
    padding: 4,
  },
  stepPill: {
    flex: 1,
    borderRadius: RADII.pill,
    paddingVertical: 7,
    alignItems: 'center',
  },
  stepPillDone: {
    backgroundColor: COLORS.greenHalo,
  },
  stepPillActive: {
    backgroundColor: COLORS.brand,
  },
  stepPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.muted,
  },
  stepPillTextActive: {
    color: COLORS.white,
  },
  extraToggleBtn: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surfaceTint,
    borderRadius: RADII.sm,
    paddingHorizontal: 11,
    paddingVertical: 9,
    marginBottom: 10,
  },
  extraToggleText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.brand,
  },
  reviewMini: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.sm,
    padding: 9,
  },
  reviewMiniTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.ink,
  },
  reviewMiniSub: {
    fontSize: 11.5,
    color: COLORS.muted,
    marginTop: 1,
  },
  payBtnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
  },
  backBtn: {
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.white,
    borderRadius: RADII.md,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  backBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.ink,
  },
  });
}
