'use client';
import { trackedFetch } from './request-progress.mjs';
import { useLanguage } from './language';
import PaymentMode from './payment-mode';
import { SkillFields, skillOptions } from './skill-fields';
import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import Select from './select';
import DateTimeField from './date-time-field';
import { FORM_RULES, FormField, cleanPhone, lookupMemberByCode, searchMembers } from './form-kit';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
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
} from 'lucide-react';

const QUICK_CATEGORIES = [
  'Electrical',
  'Plumbing',
  'Construction',
  'Agriculture',
  'Dairy',
  'Cleaning',
  'Care',
  'Delivery',
  'Teaching',
  'Digital',
  'Retail',
];

const QUICK_MESSAGES = {
  apply: [
    'Hi, I am available to start right away.',
    'I have relevant experience in this kaam — happy to discuss.',
    'Please share preferred timing and exact location.',
  ],
  contact: [
    'Hi, are you available for kaam this week?',
    'I have a kaam near your area — please share your rate.',
    'Can we discuss timing and details?',
  ],
};

function defaultBookingTimes() {
  const pad = (n) => String(n).padStart(2, '0');
  const fmt = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const now = new Date();
  const start = new Date(now);
  if (now.getHours() >= 17) {
    start.setDate(start.getDate() + 1);
    start.setHours(9, 0, 0, 0);
  } else {
    start.setHours(Math.max(9, now.getHours() + 1), 0, 0, 0);
  }
  const end = new Date(start.getTime() + 4 * 60 * 60 * 1000);
  return { startLocal: fmt(start), endLocal: fmt(end) };
}

function buildDefaults(modal, area, me, selectedItem) {
  const hasAreaPin = Number.isFinite(area?.lat) && Number.isFinite(area?.lng);
  if (modal === 'auth/login' || modal === 'auth/register') {
    return { name: '', email: '', password: '' };
  }
  if (modal === 'listing' || modal === 'post') {
    return {
      title: '',
      category: '',
      city: me?.city || area?.city || '',
      state: me?.state || '',
      country: me?.country || 'India',
      pincode: me?.pincode || '',
      address: me?.address || area?.locality || '',
      rateOrBudget: '',
      rateType: '',
      workType: '',
      experienceYears: me?.experience_years ?? '',
      experienceNote: '',
      tags: '', radius: '', serviceAreas: '',
      headcount: 1, applyBy: '', screeningQuestion: '',
      organizationId: '',
      description: '',
      useMapPin: hasAreaPin,
    };
  }
  if (modal === 'booking' || modal === 'booking-work') {
    const profileIncomplete = !(me?.phone && (me?.city || me?.address));
    const { startLocal, endLocal } = defaultBookingTimes();
    return {
      memberCode: me?.user_code || '',
      contactPhone: me?.phone || '',
      address: me?.address || area?.locality || selectedItem?.locality || '',
      pincode: me?.pincode || '',
      city: me?.city || area?.city || selectedItem?.city || '',
      state: me?.state || '',
      country: me?.country || 'India',
      description: '',
      startAt: startLocal,
      endAt: endLocal,
      allowNegotiation: true,
      saveToProfile: profileIncomplete,
      paymentMode: 'platform_fee_only',
    };
  }
  if (modal === 'report') return { reason: '' };
  return { message: '' };
}

export default function ActionModalForm({
  modal,
  selectedItem = null,
  area,
  areaLabel,
  me,
  token,
  organizations,
  submitting,
  formError,
  onSubmitPayload,
}) {
  const { language, tr } = useLanguage();
  const [showPassword, setShowPassword] = useState(false);
  const [codeLoading, setCodeLoading] = useState(false);
  const [codeNotice, setCodeNotice] = useState('');
  const [codeError, setCodeError] = useState('');
  const [bookingStep, setBookingStep] = useState('details');
  const [showExtraBooking, setShowExtraBooking] = useState(false);

  const isBooking = ['booking', 'booking-work'].includes(modal);
  const isPostOrListing = ['listing', 'post'].includes(modal);
  const isAuth = modal.startsWith('auth/');

  const {
    register,
    control,
    reset,
    setValue,
    getValues,
    watch,
    trigger,
    handleSubmit,
    formState: { errors },
  } = useForm({
    mode: 'onChange',
    reValidateMode: 'onChange',
    defaultValues: buildDefaults(modal, area, me, selectedItem),
  });

  useEffect(() => {
    reset(buildDefaults(modal, area, me, selectedItem));
    setShowPassword(false);
    setCodeNotice('');
    setCodeError('');
    setBookingStep('details');
    setShowExtraBooking(false);
  }, [modal, me?.id, me?.user_code, selectedItem?.id, reset]);

  async function applyCodeLookup() {
    const raw = String(getValues('memberCode') || '').trim();
    setCodeError('');
    setCodeNotice('');
    if (!raw) {
      setCodeError('Enter a member code (e.g. KS9880668) or name');
      return;
    }
    setCodeLoading(true);
    try {
      let targetCode = raw.toUpperCase();
      if (!/^KS[A-Z0-9]{5,12}$/.test(targetCode)) {
        const matches = await searchMembers(token, raw);
        if (!matches.length) throw new Error('No member found matching that name or code');
        if (matches.length > 1) {
          throw new Error(
            `Multiple members found (${matches
              .slice(0, 3)
              .map((m) => `${m.name}: ${m.user_code}`)
              .join(', ')}). Enter the exact KS code.`
          );
        }
        targetCode = matches[0].user_code;
        setValue('memberCode', targetCode, { shouldDirty: true });
      }
      const data = await lookupMemberByCode(token, targetCode);
      if (data.phone) setValue('contactPhone', data.phone, { shouldValidate: true, shouldDirty: true });
      if (data.address) setValue('address', data.address, { shouldValidate: true, shouldDirty: true });
      if (data.pincode) setValue('pincode', data.pincode, { shouldValidate: true, shouldDirty: true });
      if (data.city) setValue('city', data.city, { shouldValidate: true, shouldDirty: true });
      if (data.state) setValue('state', data.state, { shouldValidate: true, shouldDirty: true });
      if (data.country) setValue('country', data.country, { shouldValidate: true, shouldDirty: true });
      setCodeNotice(`Loaded saved details from ${data.user_code} (${data.name}).`);
    } catch (err) {
      setCodeError(err.message || 'Member code lookup failed');
    } finally {
      setCodeLoading(false);
    }
  }

  function applyMyProfileToPost() {
    if (!me) return;
    if (me.city) setValue('city', me.city, { shouldValidate: true });
    if (me.state) setValue('state', me.state, { shouldValidate: true });
    if (me.country) setValue('country', me.country, { shouldValidate: true });
    if (me.pincode) setValue('pincode', me.pincode, { shouldValidate: true });
    if (me.address) setValue('address', me.address, { shouldValidate: true });
    if (Number.isFinite(me.experience_years)) setValue('experienceYears', me.experience_years, { shouldValidate: true });
    setCodeNotice(`Filled from your ID ${me.user_code}.`);
  }

  function applyAreaToPost() {
    if (!area) return;
    if (area.city) setValue('city', area.city, { shouldValidate: true, shouldDirty: true });
    if (area.locality && !getValues('address')) {
      setValue('address', area.locality, { shouldValidate: true, shouldDirty: true });
    }
    if (Number.isFinite(area.lat) && Number.isFinite(area.lng)) {
      setValue('useMapPin', true, { shouldDirty: true });
    }
    setCodeNotice(`Filled city & map pin from ${areaLabel}.`);
  }

  function submitForm(values) {
    if (isBooking && !ready) return;
    if (isAuth) {
      onSubmitPayload(
        modal === 'auth/register'
          ? { name: values.name.trim(), email: values.email.trim(), password: values.password }
          : { email: values.email.trim(), password: values.password }
      );
      return;
    }

    if (modal === 'report') {
      onSubmitPayload({ reason: values.reason.trim() });
      return;
    }

    if (['contact', 'apply'].includes(modal)) {
      onSubmitPayload({ message: values.message.trim(), screeningAnswer: values.screeningAnswer });
      return;
    }

    if (isPostOrListing) {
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
      if (modal === 'listing') {
        onSubmitPayload({
          ...common,
          rate: Number(values.rateOrBudget),
          rateType: values.rateType,
          experienceYears: values.experienceYears === '' ? undefined : Number(values.experienceYears),
          experienceNote: (values.experienceNote || '').trim(),
          ...skillOptions(values),
            serviceAreas: String(values.serviceAreas || '')
            .split(',')
            .map((x) => x.trim())
            .filter(Boolean),
        });
      } else {
        onSubmitPayload({
          ...common,
          budget: Number(values.rateOrBudget),
          workType: values.workType,
          applyBy: values.applyBy || '',
          screeningQuestion: values.screeningQuestion || '',
          headcount: Number(values.headcount || 1),
          ...(values.organizationId ? { organizationId: values.organizationId } : {}),
        });
      }
      return;
    }

    if (isBooking) {
      if (bookingStep === 'details') {
        setBookingStep('payment');
        return;
      }
      const descText = (values.description || '').trim();
      const cityText = (values.city || '').trim() || me?.city || area?.city || selectedItem?.city || 'Lucknow';
      const addrText = (values.address || '').trim() || me?.address || selectedItem?.locality || area?.locality || cityText;
      const pinText = (values.pincode || '').trim() || me?.pincode || selectedItem?.pincode || '226001';
      const stateText = (values.state || '').trim() || me?.state || selectedItem?.state || 'Uttar Pradesh';
      const countryText = (values.country || '').trim() || me?.country || selectedItem?.country || 'India';
      const fallbackDesc = `Booking request for ${selectedItem?.title || 'service'}`.slice(0, 200);
      onSubmitPayload({
        description: descText || fallbackDesc,
        contactPhone: cleanPhone(values.contactPhone),
        city: cityText,
        address: addrText,
        pincode: pinText,
        state: stateText,
        country: countryText,
        location: [addrText, cityText].filter(Boolean).join(', ') || cityText,
        startAt: new Date(values.startAt).toISOString(),
        endAt: new Date(values.endAt).toISOString(),
        allowNegotiation: values.allowNegotiation !== false,
        saveToProfile: Boolean(values.saveToProfile),
        paymentMode: values.paymentMode || 'platform_fee_only',
        expectedAmount: payableNow,
      });
    }
  }

  async function goToPaymentStep() {
    const ok = await trigger(['contactPhone', 'city', 'startAt', 'endAt']);
    if (ok) setBookingStep('payment');
  }

  const startVal = watch('startAt');
  const endVal = watch('endAt');
  const cityVal = watch('city');
  const phoneVal = watch('contactPhone');
  const selectedPaymentMode = watch('paymentMode') || 'platform_fee_only';
  const [quote, setQuote] = useState(null);
  const quoteKey = isBooking && selectedItem?.id
    ? new URLSearchParams({[modal === 'booking' ? 'listingId' : 'workPostId']:selectedItem.id}).toString()
    : '';
  useEffect(() => {
    if (!quoteKey) return;
    const controller = new AbortController();
    const base = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';
    setQuote(null);
    trackedFetch(base + '/payments/quote?' + quoteKey, {signal:controller.signal,cache:'no-store'})
      .then(async response => {
        const data = await response.json();
        if (!response.ok || data.currency !== 'INR' ||
            ![data.serviceAmount,data.platformFeeTotal,data.fullAdvanceTotal].every(n=>Number.isFinite(n) && n>=0))
          throw Error('Invalid quote');
        if (!controller.signal.aborted) setQuote({...data,key:quoteKey});
      })
      .catch(()=>{if(!controller.signal.aborted)setQuote({error:true});});
    return ()=>controller.abort();
  },[quoteKey]);
  const ready = Boolean(quoteKey && quote?.key === quoteKey);
  const serviceAmount = ready ? quote.serviceAmount : 0;
  const platformFee = ready ? quote.platformFeeTotal : 0;
  const fullAdvanceTotal = ready ? quote.fullAdvanceTotal : 0;
  const payableNow = selectedPaymentMode === 'full_advance' ? fullAdvanceTotal : platformFee;
  const balanceDue = selectedPaymentMode === 'full_advance' ? 0 : serviceAmount;
  const hasSavedBookingProfile = Boolean(me?.phone && (me?.city || me?.address));

  return (
    <form
      noValidate
      className={isBooking ? 'booking-form' : isPostOrListing ? 'wide-form-grid' : undefined}
      onSubmit={handleSubmit(submitForm)}
    >
      {modal === 'auth/register' && (
        <FormField id="am-name" label={tr("Full name")} required error={errors.name?.message}>
          <input
            id="am-name"
            placeholder={tr("Your full name")}
            autoComplete="name"
            aria-invalid={Boolean(errors.name)}
            className={errors.name ? 'is-invalid' : ''}
            {...register('name', FORM_RULES.requiredText(tr("Full name"), 100))}
          />
        </FormField>
      )}

      {isAuth && (
        <>
          <FormField id="am-email" label={tr("Email address")} required error={errors.email?.message}>
            <input
              id="am-email"
              type="email"
              placeholder="you@example.com"
              autoComplete="email"
              aria-invalid={Boolean(errors.email)}
              className={errors.email ? 'is-invalid' : ''}
              {...register('email', FORM_RULES.email)}
            />
          </FormField>

          <FormField
            id="am-password"
            label={tr("Password")}
            required
            error={errors.password?.message}
            hint={modal === 'auth/register' ? 'Use 8–128 characters to keep your account secure.' : undefined}
          >
            <div className="password-field">
              <input
                id="am-password"
                type={showPassword ? 'text' : 'password'}
                placeholder={tr("At least 8 characters")}
                autoComplete={modal === 'auth/login' ? 'current-password' : 'new-password'}
                aria-invalid={Boolean(errors.password)}
                className={errors.password ? 'is-invalid' : ''}
                {...register('password', FORM_RULES.password)}
              />
              <button
                type="button"
                className="password-toggle"
                aria-label={showPassword ? tr("Hide password") : tr("Show password")}
                aria-pressed={showPassword}
                data-tip={showPassword ? tr("Hide password") : tr("Show password")}
                data-tip-pos="left"
                onClick={() => setShowPassword((v) => !v)}
              >
                {showPassword ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
              </button>
            </div>
          </FormField>
        </>
      )}

      {modal === 'report' && (
        <FormField id="am-reason" label={tr("Reason for reporting")} required error={errors.reason?.message}>
          <textarea
            id="am-reason"
            rows={3}
            placeholder="Tell us what looks wrong"
            aria-invalid={Boolean(errors.reason)}
            className={errors.reason ? 'is-invalid' : ''}
            {...register('reason', FORM_RULES.requiredText('Reason', 2000))}
          />
        </FormField>
      )}

      {['contact', 'apply'].includes(modal) && (
        <>
          <div className="quick-chip-group" role="group" aria-label="Quick message suggestions">
            <span className="quick-chip-label">Quick fill:</span>
            {(QUICK_MESSAGES[modal] || []).map((preset) => (
              <button
                key={preset}
                type="button"
                className="quick-chip-btn"
                onClick={() => setValue('message', preset, { shouldValidate: true, shouldDirty: true })}
              >
                {preset}
              </button>
            ))}
          </div>
           {modal === 'apply' && selectedItem?.apply_by && <p>Apply by {selectedItem.apply_by} (India time)</p>}
          {modal === 'apply' && selectedItem?.screening_question && (
            <FormField id="screen-answer" label={selectedItem.screening_question} required error={errors.screeningAnswer?.message}>
              <textarea id="screen-answer" rows={3} maxLength={1000} {...register('screeningAnswer', FORM_RULES.requiredText('Answer', 1000))} />
            </FormField>
          )}
          <FormField id="am-msg" label={tr("Your message")} required error={errors.message?.message}>
            <textarea
              id="am-msg"
              rows={3}
              placeholder="Introduce yourself and share relevant details"
              aria-invalid={Boolean(errors.message)}
              className={errors.message ? 'is-invalid' : ''}
              {...register('message', FORM_RULES.requiredText(tr("Message"), 1000))}
            />
          </FormField>
        </>
      )}

      {isBooking && (
        <>
          <div className="booking-steps-bar span-full" role="tablist" aria-label="Booking progress">
            <button
              type="button"
              role="tab"
              aria-selected={bookingStep === 'details'}
              className={`booking-step-pill ${bookingStep === 'details' ? 'is-active' : 'is-done'}`}
              onClick={() => setBookingStep('details')}
            >
              <span>1</span> {tr("Quick Details")}
            </button>
            <span className="booking-step-sep" aria-hidden="true" />
            <button
              type="button"
              role="tab"
              aria-selected={bookingStep === 'payment'}
              className={`booking-step-pill ${bookingStep === 'payment' ? 'is-active' : ''}`}
              onClick={goToPaymentStep}
            >
              <span>2</span> {tr("Payment (₹")}{payableNow.toLocaleString('en-IN')})
            </button>
          </div>

          {bookingStep === 'details' ? (
            <>
              <div className="identity-autofill-bar span-full">
                <div className="identity-autofill-head">
                  <span className="identity-badge">
                    <KeyRound size={13} aria-hidden="true" />
                    {me?.user_code ? `Your ID: ${me.user_code}` : 'Member Code Lookup'}
                  </span>
                  {hasSavedBookingProfile && (
                    <span className="identity-status-ok">
                      <CheckCircle2 size={13} aria-hidden="true" /> Ready with profile details
                    </span>
                  )}
                </div>
                <div className="identity-code-lookup">
                  <input
                    type="text"
                    placeholder="Optional: load from Member Code (e.g. KS9880668)"
                    aria-label="Member code or name for detail reuse"
                    {...register('memberCode')}
                  />
                  <button
                    type="button"
                    className="button outline small"
                    disabled={codeLoading}
                    onClick={applyCodeLookup}
                  >
                    {codeLoading ? tr("Loading…") : 'Lookup'}
                  </button>
                </div>
                {codeNotice && <small className="field-hint-ok">{codeNotice}</small>}
                {codeError && (
                  <small className="field-error" role="alert">
                    {codeError}
                  </small>
                )}
              </div>

              <FormField id="bk-phone" label={tr("Mobile number")} required error={errors.contactPhone?.message}>
                <input
                  id="bk-phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder="10-digit mobile or +919876543210"
                  aria-invalid={Boolean(errors.contactPhone)}
                  className={errors.contactPhone ? 'is-invalid' : ''}
                  {...register('contactPhone', FORM_RULES.phoneRequired)}
                />
              </FormField>

              <FormField id="bk-city" label={tr("City / Area")} required error={errors.city?.message}>
                <input
                  id="bk-city"
                  autoComplete="address-level2"
                  placeholder="e.g. Gomti Nagar, Lucknow"
                  aria-invalid={Boolean(errors.city)}
                  className={errors.city ? 'is-invalid' : ''}
                  {...register('city', FORM_RULES.requiredText(tr("City or area"), 100))}
                />
              </FormField>

              <div className={`field-group ${errors.startAt ? 'has-error' : ''}`}>
                <Controller
                  name="startAt"
                  control={control}
                  rules={{
                    required: 'Start date & time is required',
                    validate: (v) =>
                      /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/.test(String(v || '')) ||
                      'Select a valid start date and 24h time (e.g. 09:00)',
                  }}
                  render={({ field }) => (
                    <DateTimeField
                      label={tr("Start")}
                      required
                      defaultTime="09:00"
                      value={field.value || ''}
                      onChange={field.onChange}
                    />
                  )}
                />
                {errors.startAt && (
                  <span className="field-error" role="alert">
                    {errors.startAt.message}
                  </span>
                )}
              </div>

              <div className={`field-group ${errors.endAt ? 'has-error' : ''}`}>
                <Controller
                  name="endAt"
                  control={control}
                  rules={{
                    required: 'End date & time is required',
                    validate: (v) => {
                      if (!v) return 'End date & time is required';
                      if (!/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/.test(String(v))) {
                        return 'Select a valid end date and 24h time (e.g. 18:00)';
                      }
                      if (startVal && Date.parse(v) <= Date.parse(startVal)) {
                        return 'End time must be after start time';
                      }
                      return true;
                    },
                  }}
                  render={({ field }) => (
                    <DateTimeField
                      label={tr("End")}
                      required
                      defaultTime="18:00"
                      value={field.value || ''}
                      onChange={field.onChange}
                    />
                  )}
                />
                {errors.endAt && (
                  <span className="field-error" role="alert">
                    {errors.endAt.message}
                  </span>
                )}
              </div>

              <button
                type="button"
                className="booking-extra-toggle span-full"
                onClick={() => setShowExtraBooking((v) => !v)}
              >
                {showExtraBooking ? <ChevronUp size={15} aria-hidden="true" /> : <ChevronDown size={15} aria-hidden="true" />}
                <span>
                  {showExtraBooking
                    ? 'Hide optional details'
                    : 'Optional: Add work note, full address, pincode or state'}
                </span>
              </button>

              {showExtraBooking && (
                <>
                  <FormField id="bk-desc" label="Work note (optional)" error={errors.description?.message} className="span-full">
                    <textarea
                      id="bk-desc"
                      rows={2}
                      placeholder={`Optional note (default: Booking request for ${selectedItem?.title || 'this work'})`}
                      aria-invalid={Boolean(errors.description)}
                      className={errors.description ? 'is-invalid' : ''}
                      {...register('description', {
                        maxLength: { value: 2000, message: 'Keep note under 2000 characters' },
                      })}
                    />
                  </FormField>

                  <FormField id="bk-address" label="Street / mohalla (optional)" error={errors.address?.message} className="span-full">
                    <input
                      id="bk-address"
                      autoComplete="street-address"
                      placeholder="House no, street, landmark"
                      {...register('address', { maxLength: { value: 300, message: 'Max 300 characters' } })}
                    />
                  </FormField>

                  <FormField id="bk-pin" label="Pincode (optional)" error={errors.pincode?.message}>
                    <input
                      id="bk-pin"
                      type="text"
                      inputMode="numeric"
                      autoComplete="postal-code"
                      placeholder="e.g. 226010"
                      {...register('pincode')}
                    />
                  </FormField>

                  <FormField id="bk-state" label="State (optional)" error={errors.state?.message}>
                    <input
                      id="bk-state"
                      autoComplete="address-level1"
                      placeholder="e.g. Uttar Pradesh"
                      {...register('state')}
                    />
                  </FormField>

                  <FormField id="bk-country" label="Country (optional)" error={errors.country?.message}>
                    <input
                      id="bk-country"
                      autoComplete="country-name"
                      placeholder="e.g. India"
                      {...register('country')}
                    />
                  </FormField>

                  <label className="booking-toggle span-full">
                    <input type="checkbox" {...register('allowNegotiation')} />
                    <span>Allow the other person to negotiate terms &amp; amount</span>
                  </label>
                </>
              )}

              <label className="booking-toggle span-full">
                <input type="checkbox" {...register('saveToProfile')} />
                <span>
                  Save details to my ID ({me?.user_code || 'profile'}) for instant reuse next time
                </span>
              </label>
            </>
          ) : (
            <div className="payment-checkout-box span-full">
              <div className="booking-review-strip">
                <div>
                  <strong>{selectedItem?.title || 'Service booking'}</strong>
                  <span>
                    {cityVal || areaLabel || 'Local'} · {phoneVal} ·{' '}
                    {startVal ? startVal.replace('T', ' ') : ''} → {endVal ? endVal.replace('T', ' ') : ''}
                  </span>
                </div>
                <button type="button" className="card-edit-link" onClick={() => setBookingStep('details')}>
                  {tr("Edit")}
                </button>
              </div>

              <div className="payment-checkout-head">
                <span className="payment-secure-pill">
                  <ShieldCheck size={14} aria-hidden="true" />
                  {tr("Pre-Booking Checkout")}
                </span>
                <span className="payment-lock-note">
                  <Lock size={12} aria-hidden="true" /> {tr("Platform fee required before booking")}
                </span>
              </div>

              <div className="payment-option-grid" role="radiogroup" aria-label="Choose booking payment option">
                <button
                  type="button"
                  role="radio"
                  aria-checked={selectedPaymentMode === 'platform_fee_only'}
                  className={`payment-option-card ${selectedPaymentMode === 'platform_fee_only' ? 'is-selected' : ''}`}
                  onClick={() => setValue('paymentMode', 'platform_fee_only')}
                >
                  <span className="payment-opt-badge">{tr("Mandatory Minimum")}</span>
                  <strong>{tr("Pay Platform Fee Only")}</strong>
                  <span className="payment-opt-price">₹{platformFee.toLocaleString('en-IN')} now</span>
                  <small>Pay ₹{serviceAmount.toLocaleString('en-IN')} directly after work</small>
                </button>

                <button
                  type="button"
                  role="radio"
                  aria-checked={selectedPaymentMode === 'full_advance'}
                  className={`payment-option-card ${selectedPaymentMode === 'full_advance' ? 'is-selected' : ''}`}
                  onClick={() => setValue('paymentMode', 'full_advance')}
                >
                  <span className="payment-opt-badge is-advance">Optional · Zero Due Later</span>
                  <strong>{tr("Pay Full Amount in Advance")}</strong>
                  <span className="payment-opt-price">₹{fullAdvanceTotal.toLocaleString('en-IN')} now</span>
                  <small>Includes ₹{serviceAmount.toLocaleString('en-IN')} service + ₹{platformFee} fee</small>
                </button>
              </div>

              <PaymentMode />
              <div className="payment-summary-strip">
                <div>
                  <span>{tr("Service Rate")}</span>
                  <span>₹{serviceAmount.toLocaleString('en-IN')}</span>
                </div>
                <div>
                  <span>{tr("Platform fee")}</span>
                  <span>₹{platformFee.toLocaleString('en-IN')}</span>
                </div>
                <div className="is-total">
                  <strong>{tr("Payable Now")}</strong>
                  <strong>₹{payableNow.toLocaleString('en-IN')}</strong>
                </div>
                <div className="is-balance">
                  <span>{tr("Balance Due After Work")}</span>
                  <span>₹{balanceDue.toLocaleString('en-IN')}</span>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {isPostOrListing && (
        <>
          {(me?.user_code || area) && (
            <div className="identity-autofill-bar compact span-full">
              <div className="identity-autofill-head">
                <span className="identity-badge">
                  <Sparkles size={13} aria-hidden="true" />
                  {me?.user_code ? `Posting with ID: ${me.user_code}` : tr("Quick fill")}
                </span>
                <div className="quick-fill-links">
                  {me?.user_code && (
                    <button type="button" className="card-edit-link" onClick={applyMyProfileToPost}>
                      {tr("Fill from profile")}
                    </button>
                  )}
                  {area && (
                    <button type="button" className="card-edit-link" onClick={applyAreaToPost}>
                      {tr("Use selected area")}
                    </button>
                  )}
                </div>
              </div>
              {codeNotice && <small className="field-hint-ok">{codeNotice}</small>}
            </div>
          )}

          <FormField
            id="pl-title"
            label={modal === 'listing' ? tr("Skill title") : tr("Kaam title")}
            required
            error={errors.title?.message}
          >
            <input
              id="pl-title"
              placeholder={modal === 'listing' ? 'e.g. Home Electrician' : 'e.g. Need plumber for kitchen sink'}
              aria-invalid={Boolean(errors.title)}
              className={errors.title ? 'is-invalid' : ''}
              {...register('title', FORM_RULES.requiredText(modal === 'listing' ? tr("Skill title") : tr("Kaam title"), 100))}
            />
          </FormField>

          <FormField id="pl-cat" label={tr("Category")} required error={errors.category?.message}>
            <input
              id="pl-cat"
              placeholder="e.g. Electrical, Plumbing, Dairy"
              aria-invalid={Boolean(errors.category)}
              className={errors.category ? 'is-invalid' : ''}
              {...register('category', FORM_RULES.requiredText(tr("Category"), 100))}
            />
          </FormField>

          <div className="quick-chip-group span-full" role="group" aria-label={tr("Popular categories")}>
            <span className="quick-chip-label">{tr("Popular:")}</span>
            {QUICK_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`quick-chip-btn ${watch('category') === cat ? 'is-active' : ''}`}
                onClick={() => setValue('category', cat, { shouldValidate: true, shouldDirty: true })}
              >
                {cat}
              </button>
            ))}
          </div>

          <FormField id="pl-address" label={tr("Full address / locality")} required error={errors.address?.message} className="span-full">
            <input
              id="pl-address"
              autoComplete="street-address"
              placeholder="House / street / mohalla / village / landmark"
              aria-invalid={Boolean(errors.address)}
              className={errors.address ? 'is-invalid' : ''}
              {...register('address', FORM_RULES.requiredText(tr("Address"), 300))}
            />
          </FormField>

          <FormField id="pl-city" label={tr("City / district")} required error={errors.city?.message}>
            <input
              id="pl-city"
              autoComplete="address-level2"
              placeholder="e.g. Lucknow"
              aria-invalid={Boolean(errors.city)}
              className={errors.city ? 'is-invalid' : ''}
              {...register('city', FORM_RULES.requiredText(tr("City"), 100))}
            />
          </FormField>

          <FormField id="pl-state" label={tr("State")} required error={errors.state?.message}>
            <input
              id="pl-state"
              autoComplete="address-level1"
              placeholder="e.g. Uttar Pradesh"
              aria-invalid={Boolean(errors.state)}
              className={errors.state ? 'is-invalid' : ''}
              {...register('state', FORM_RULES.requiredText(tr("State"), 100))}
            />
          </FormField>

          <FormField id="pl-pin" label={tr("Pincode")} required error={errors.pincode?.message}>
            <input
              id="pl-pin"
              type="text"
              inputMode="numeric"
              autoComplete="postal-code"
              placeholder="e.g. 226010"
              aria-invalid={Boolean(errors.pincode)}
              className={errors.pincode ? 'is-invalid' : ''}
              {...register('pincode', FORM_RULES.pincode(() => getValues('country')))}
            />
          </FormField>

          <FormField id="pl-country" label={tr("Country")} required error={errors.country?.message}>
            <input
              id="pl-country"
              autoComplete="country-name"
              placeholder="e.g. India"
              aria-invalid={Boolean(errors.country)}
              className={errors.country ? 'is-invalid' : ''}
              {...register('country', FORM_RULES.requiredText(tr("Country"), 100))}
            />
          </FormField>

          <FormField
            id="pl-amount"
            label={modal === 'listing' ? tr("Rate in ₹") : tr("Budget in ₹")}
            required
            error={errors.rateOrBudget?.message}
          >
            <input
              id="pl-amount"
              type="number"
              min="0"
              step="any"
              placeholder="e.g. 500"
              aria-invalid={Boolean(errors.rateOrBudget)}
              className={errors.rateOrBudget ? 'is-invalid' : ''}
              {...register('rateOrBudget', FORM_RULES.amount(modal === 'listing' ? tr("Rate") : tr("Budget")))}
            />
          </FormField>

          <FormField
            id="pl-type"
            label={modal === 'listing' ? tr("Rate type") : tr("Kaam type")}
            required
            error={errors[modal === 'listing' ? 'rateType' : 'workType']?.message}
          >
            <Controller
              name={modal === 'listing' ? 'rateType' : 'workType'}
              control={control}
              rules={{ required: `${modal === 'listing' ? tr("Rate") : tr("Kaam")} type is required` }}
              render={({ field }) => (
                <Select
                  label={modal === 'listing' ? tr("Rate type") : tr("Kaam type")}
                  value={field.value || ''}
                  onChange={field.onChange}
                  options={[
                    { value: '', label: tr(modal === 'listing' ? "Choose rate type" : "Choose kaam type"), disabled: true },
                    ...(modal === 'listing'
                      ? ['hour', 'day', 'project', 'month']
                      : ['hourly', 'daily', 'project', 'part-time', 'full-time']
                    ).map((x) => ({
                      value: x,
                      label: tr(modal === 'listing' ? `Per ${x}` : x[0].toUpperCase() + x.slice(1)),
                    })),
                  ]}
                />
              )}
            />
          </FormField>

          {modal === 'listing' && (
            <>
              <FormField id="pl-exp-yrs" label={tr("Experience in this work (years)")} error={errors.experienceYears?.message}>
                <input
                  id="pl-exp-yrs"
                  type="number"
                  min="0"
                  max="70"
                  step="0.5"
                  placeholder="e.g. 4"
                  aria-invalid={Boolean(errors.experienceYears)}
                  className={errors.experienceYears ? 'is-invalid' : ''}
                  {...register('experienceYears', FORM_RULES.experienceYears(false))}
                />
              </FormField>

              <FormField id="pl-exp-note" label={tr("Experience highlight (optional)")} error={errors.experienceNote?.message}>
                <input
                  id="pl-exp-note"
                  placeholder="e.g. 4 yrs in house wiring & AC points"
                  aria-invalid={Boolean(errors.experienceNote)}
                  className={errors.experienceNote ? 'is-invalid' : ''}
                  {...register('experienceNote', {
                    maxLength: { value: 300, message: 'Keep under 300 characters' },
                  })}
                />
              </FormField>

              <SkillFields register={register} errors={errors} />
              <FormField id="pl-areas" label={tr("Other areas you serve (optional)")} error={errors.serviceAreas?.message} className="span-full">
                <input
                  id="pl-areas"
                  placeholder="e.g. Gomti Nagar, Aliganj"
                  {...register('serviceAreas')}
                />
              </FormField>
            </>
          )}

          {modal === 'post' && (
            <>
              <FormField id="job-deadline" label={tr("Apply by (India time)")}>
                <input id="job-deadline" type="date" {...register('applyBy')} />
              </FormField>
              <FormField id="job-question" label={tr("Screening question (optional)")} className="span-full">
                <input id="job-question" maxLength={300} placeholder={tr("What similar work have you done?")} {...register('screeningQuestion')} />
              </FormField>
              <FormField id="pl-headcount" label={tr("People needed")} required error={errors.headcount?.message}>
                <input
                  id="pl-headcount"
                  type="number"
                  min="1"
                  max="100"
                  aria-invalid={Boolean(errors.headcount)}
                  className={errors.headcount ? 'is-invalid' : ''}
                  {...register('headcount', {
                    required: 'People needed is required',
                    validate: (v) => {
                      const n = Number(v);
                      return (Number.isInteger(n) && n >= 1 && n <= 100) || 'Enter 1 to 100';
                    },
                  })}
                />
              </FormField>

              <FormField id="pl-org" label={tr("Posting as")}>
                <Controller
                  name="organizationId"
                  control={control}
                  render={({ field }) => (
                    <Select
                      label={tr("Posting as")}
                      value={field.value || ''}
                      onChange={field.onChange}
                      options={[
                        { value: '', label: tr("Individual") },
                        ...organizations
                          .filter((org) => org.role !== 'viewer')
                          .map((org) => ({ value: org.id, label: org.name })),
                      ]}
                    />
                  )}
                />
              </FormField>
            </>
          )}

          <FormField id="pl-desc" label={tr("Description")} required error={errors.description?.message} className="span-full">
            <textarea
              id="pl-desc"
              rows={2}
              placeholder="Describe experience, tools, or kaam requirements..."
              aria-invalid={Boolean(errors.description)}
              className={errors.description ? 'is-invalid' : ''}
              {...register('description', FORM_RULES.requiredText(tr("Description"), 2000))}
            />
          </FormField>

          {Number.isFinite(area?.lat) && Number.isFinite(area?.lng) && (
            <label className="booking-toggle span-full">
              <input type="checkbox" {...register('useMapPin')} />
              <span>Use my selected map pin ({areaLabel}) so nearby search finds this</span>
            </label>
          )}
        </>
      )}

      {formError && (
        <p className="notice error span-full" role="alert">
          {formError}
        </p>
      )}

      {isBooking && bookingStep === 'details' ? (
        <button className="button dark span-full" type="button" disabled={!ready} onClick={goToPaymentStep}>
          {ready ? language === 'mr' ? `पेमेंट करा (₹${payableNow.toLocaleString('en-IN')})` : language === 'hi' ? `भुगतान के लिए आगे बढ़ें (₹${payableNow.toLocaleString('en-IN')})` : `Continue to Payment (₹${payableNow.toLocaleString('en-IN')})` : quote?.error ? tr("Quote unavailable. Reopen to retry.") : tr("Loading price…")}
          <ArrowRight size={16} aria-hidden="true" />
        </button>
      ) : isBooking && bookingStep === 'payment' ? (
        <div className="booking-pay-actions span-full">
          <button
            type="button"
            className="button outline"
            disabled={submitting}
            onClick={() => setBookingStep('details')}
          >
            <ArrowLeft size={15} aria-hidden="true" /> {tr("Back")}
          </button>
          <button className="button dark" type="submit" disabled={submitting || !ready}>
            {submitting
              ? tr("Processing payment & booking…")
              : language === 'mr' ? `₹${payableNow.toLocaleString('en-IN')} भरून बुकिंगची विनंती करा` : language === 'hi' ? `₹${payableNow.toLocaleString('en-IN')} देकर बुकिंग का अनुरोध करें` : `Pay ₹${payableNow.toLocaleString('en-IN')} & Request booking`}
            <ArrowRight size={16} aria-hidden="true" />
          </button>
        </div>
      ) : (
        <button className="button dark span-full" type="submit" disabled={submitting}>
          {submitting
            ? tr("Submitting…")
            : isAuth
            ? tr("Continue")
            : ['contact', 'apply', 'report'].includes(modal)
            ? tr("Send request")
            : tr("Publish")}
          <ArrowRight size={16} aria-hidden="true" />
        </button>
      )}
    </form>
  );
}
