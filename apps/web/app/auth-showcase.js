'use client';
import { useLanguage } from './language';

import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  UserRound,
} from 'lucide-react';
import { apiFetch, friendlyError, saveSession } from './auth-client';
import { FORM_RULES, FormField } from './form-kit';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

export default function AuthShowcase({
  initialMode = 'login',
  onSuccess,
  onModeChange,
  compact = false,
}) {
  const { tr } = useLanguage();
  const [mode, setMode] = useState(initialMode === 'register' ? 'register' : 'login');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    setMode(initialMode === 'register' ? 'register' : 'login');
    setErrorMsg('');
    setSuccessMsg('');
  }, [initialMode]);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    mode: 'onChange',
    reValidateMode: 'onChange',
    defaultValues: { name: '', email: '', password: '' },
  });

  function switchMode(next) {
    setMode(next);
    setErrorMsg('');
    setSuccessMsg('');
    reset({ name: '', email: '', password: '' });
    onModeChange?.(next);
  }

  async function submitAuth(values) {
    setErrorMsg('');
    setSuccessMsg('');
    setSubmitting(true);
    const endpoint = mode === 'register' ? 'auth/register' : 'auth/login';
    const body =
      mode === 'register'
        ? { name: values.name.trim(), email: values.email.trim(), password: values.password }
        : { email: values.email.trim(), password: values.password };

    try {
      const r = await apiFetch(`${API_BASE}/${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || 'Authentication failed');

      if (mode === 'register') {
        setSuccessMsg(`Account created! Your KS Member Code is ${data.user_code || 'ready'}. Sign in below.`);
        setMode('login');
        onModeChange?.('login');
      } else {
        saveSession(data);
        onSuccess?.(data);
      }
    } catch (err) {
      setErrorMsg(friendlyError(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className={`ks-auth-showcase ${mode === 'register' ? 'is-register' : 'is-login'} ${
        compact ? 'is-modal' : 'is-page'
      }`}
    >
      <aside className="ks-auth-visual" aria-hidden="true">
        <div className="ks-auth-orbit-ring" />
        <div className="ks-auth-orbit-ring inner" />

        <div className="ks-auth-float-pill top">
          <ShieldCheck size={14} />
          <span>{mode === 'register' ? tr("Free KS Code Ready") : tr("Verified KS Profile")}</span>
        </div>
        <div className="ks-auth-float-pill bottom">
          <CalendarClock size={14} />
          <span>{mode === 'register' ? tr("Booking Slots Open") : tr("Live 7-Day Availability")}</span>
        </div>

        <div key={mode} className="ks-auth-visual-inner ks-auth-swap-anim">
          <span className="ks-auth-kicker">
            <Sparkles size={13} />
            {tr("KAAM BHI, KAAMGAR BHI")}
          </span>
          <h2>
            {mode === 'register' ? tr("Join your local work network.") : tr("Welcome back to KaamSang.")}
          </h2>
          <p>
            {tr("One verified profile unlocks local kaam postings, live weekly slot bookings, direct chat & team hiring.")}
          </p>

          <ul className="ks-auth-perks">
            <li>
              <span className="ks-auth-perk-icon">
                <ShieldCheck size={16} />
              </span>
              <div>
                <strong>{tr("Reusable KS Member Code")}</strong>
                <small>{tr("Auto-fills bookings, org invites & public profile")}</small>
              </div>
            </li>
            <li>
              <span className="ks-auth-perk-icon">
                <CalendarClock size={16} />
              </span>
              <div>
                <strong>{tr("Live 7-Day Slots & Availability")}</strong>
                <small>{tr("Get booked only when your schedule is open")}</small>
              </div>
            </li>
            <li>
              <span className="ks-auth-perk-icon">
                <CheckCircle2 size={16} />
              </span>
              <div>
                <strong>{tr("Public Skill & Kaam Pages")}</strong>
                <small>{tr("Share your verified profile anywhere on WhatsApp")}</small>
              </div>
            </li>
          </ul>
        </div>
      </aside>

      <div className="ks-auth-form-pane">
        <div className="ks-auth-mode-tabs" role="tablist" aria-label="Authentication mode">
          <span className="ks-auth-tab-thumb" aria-hidden="true" />
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            className={mode === 'login' ? 'is-active' : ''}
            onClick={() => switchMode('login')}
          >
            {tr("Sign In")}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            className={mode === 'register' ? 'is-active' : ''}
            onClick={() => switchMode('register')}
          >
            {tr("Create Account")}
          </button>
        </div>

        <div key={mode} className="ks-auth-head ks-auth-swap-anim">
          <h1>{mode === 'register' ? tr("Create free account") : tr("Sign in cleanly")}</h1>
          <p>
            {mode === 'register'
              ? tr("Get your KS Member Code in under 20 seconds.")
              : tr("Access your bookings, kaam posts, slots & profile.")}
          </p>
        </div>

        <form noValidate className="ks-auth-form" onSubmit={handleSubmit(submitAuth)}>
          {mode === 'register' && (
            <div className="ks-auth-field-pop">
              <FormField id="as-name" label={tr("Full name")} required error={errors.name?.message}>
                <div className="ks-input-with-icon">
                  <UserRound size={16} className="ks-input-icon" aria-hidden="true" />
                  <input
                    id="as-name"
                    placeholder="e.g. Rajesh Verma"
                    autoComplete="name"
                    aria-invalid={Boolean(errors.name)}
                    className={errors.name ? 'is-invalid' : ''}
                    {...register('name', FORM_RULES.requiredText(tr("Full name"), 100))}
                  />
                </div>
              </FormField>
            </div>
          )}

          <FormField id="as-email" label={tr("Email address")} required error={errors.email?.message}>
            <div className="ks-input-with-icon">
              <Mail size={16} className="ks-input-icon" aria-hidden="true" />
              <input
                id="as-email"
                type="email"
                placeholder="you@example.com"
                autoComplete="email"
                aria-invalid={Boolean(errors.email)}
                className={errors.email ? 'is-invalid' : ''}
                {...register('email', FORM_RULES.email)}
              />
            </div>
          </FormField>

          <FormField
            id="as-password"
            label={tr("Password")}
            required
            error={errors.password?.message}
            hint={mode === 'register' ? tr("Use 8–128 characters to protect your account.") : undefined}
          >
            <div className="password-field ks-input-with-icon">
              <Lock size={16} className="ks-input-icon" aria-hidden="true" />
              <input
                id="as-password"
                type={showPassword ? 'text' : 'password'}
                placeholder={tr("At least 8 characters")}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                aria-invalid={Boolean(errors.password)}
                className={errors.password ? 'is-invalid' : ''}
                {...register('password', FORM_RULES.password)}
              />
              <button
                type="button"
                className="password-toggle"
                aria-label={showPassword ? tr("Hide password") : tr("Show password")}
                aria-pressed={showPassword}
                onClick={() => setShowPassword((v) => !v)}
              >
                {showPassword ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
              </button>
            </div>
          </FormField>

          {successMsg && (
            <p role="status" className="notice">
              {successMsg}
            </p>
          )}
          {errorMsg && (
            <p role="alert" className="notice error">
              {errorMsg}
            </p>
          )}

          <button type="submit" className="button dark ks-auth-submit" disabled={submitting}>
            <span>
              {submitting
                ? mode === 'register'
                  ? tr("Creating account…")
                  : tr("Signing in…")
                : mode === 'register'
                ? tr("Create Free Account")
                : tr("Sign In to KaamSang")}
            </span>
            <ArrowRight size={16} aria-hidden="true" />
          </button>
        </form>
      </div>
    </div>
  );
}
