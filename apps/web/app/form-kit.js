'use client';
import { AlertCircle } from 'lucide-react';
import { apiFetch } from './auth-client';

const base = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

export const COVER_PRESETS = [
  {
    id: 'preset:awadh-estate',
    label: 'Warm Courtyard',
    background:
      'linear-gradient(125deg, #1b3b2f 0%, #2f6048 38%, #77a354 78%, #d7e8ba 100%)',
  },
  {
    id: 'preset:gomti-dawn',
    label: 'Gomti Dawn',
    background:
      'linear-gradient(130deg, #162e3d 0%, #265466 45%, #5b9279 82%, #cbe3b8 100%)',
  },
  {
    id: 'preset:terracotta-craft',
    label: 'Terracotta Craft',
    background:
      'linear-gradient(135deg, #3c231c 0%, #6d402c 48%, #b07346 82%, #edd2a4 100%)',
  },
  {
    id: 'preset:emerald-canopy',
    label: 'Emerald Canopy',
    background:
      'linear-gradient(135deg, #112920 0%, #1d4a38 50%, #4d884e 86%, #b9de89 100%)',
  },
];

export function getCoverStyle(coverUrl) {
  if (typeof coverUrl === 'string' && coverUrl.startsWith('data:image/')) {
    return { backgroundImage: `url(${coverUrl})`, backgroundSize: 'cover', backgroundPosition: 'center' };
  }
  const preset = COVER_PRESETS.find((p) => p.id === coverUrl) || COVER_PRESETS[0];
  return { backgroundImage: preset.background };
}

export function cleanPhone(value) {
  return String(value || '').replace(/[\s\-()]/g, '');
}

export function isValidPhone(value) {
  const s = cleanPhone(value);
  return /^(\+[1-9]\d{7,14}|[6-9]\d{9})$/.test(s);
}

export function isValidPincode(value, country = 'India') {
  const s = String(value || '').trim();
  const isIndia = !country || country.trim().toLowerCase() === 'india';
  return isIndia ? /^\d{6}$/.test(s) : /^[A-Za-z0-9][A-Za-z0-9\-\s]{2,11}$/.test(s);
}

export const FORM_RULES = {
  requiredText: (label, max = 100) => ({
    required: `${label} is required`,
    validate: (v) => {
      const s = String(v ?? '').trim();
      if (!s) return `${label} is required`;
      if (s.length > max) return `${label} must be under ${max} characters`;
      return true;
    },
  }),
  pincode: (getCountry) => ({
    required: 'Pincode is required',
    validate: (v) => {
      const s = String(v ?? '').trim();
      if (!s) return 'Pincode is required';
      const country = typeof getCountry === 'function' ? getCountry() : 'India';
      if (!isValidPincode(s, country)) {
        return !country || country.trim().toLowerCase() === 'india'
          ? 'Enter a valid 6-digit pincode (e.g. 226010)'
          : 'Enter a valid postal code (3–12 characters)';
      }
      return true;
    },
  }),
  phoneRequired: {
    required: 'Mobile number is required',
    validate: (v) => {
      const s = String(v ?? '').trim();
      if (!s) return 'Mobile number is required';
      return isValidPhone(s) || 'Enter a 10-digit mobile number or +919876543210';
    },
  },
  phoneOptional: {
    validate: (v) => {
      const s = String(v ?? '').trim();
      if (!s) return true;
      return isValidPhone(s) || 'Enter a 10-digit mobile number or +919876543210';
    },
  },
  amount: (label) => ({
    required: `${label} is required`,
    validate: (v) => {
      if (v === '' || v === null || v === undefined) return `${label} is required`;
      const n = Number(v);
      return (Number.isFinite(n) && n >= 0) || `Enter a valid ${label.toLowerCase()} (0 or more)`;
    },
  }),
  experienceYears: (required = false) => ({
    ...(required ? { required: 'Experience years is required' } : {}),
    validate: (v) => {
      if (!required && (v === '' || v === null || v === undefined)) return true;
      const n = Number(v);
      return (Number.isFinite(n) && n >= 0 && n <= 70) || 'Experience must be between 0 and 70 years';
    },
  }),
  email: {
    required: 'Email address is required',
    pattern: {
      value: /^\S+@\S+\.\S+$/,
      message: 'Enter a valid email address',
    },
  },
  password: {
    required: 'Password is required',
    minLength: { value: 8, message: 'Password must be at least 8 characters' },
    maxLength: { value: 128, message: 'Password must be under 128 characters' },
  },
};

export function FormField({ id, label, required = false, error, hint, className = '', children }) {
  return (
    <div className={`field-group ${error ? 'has-error' : ''} ${className}`.trim()}>
      <label htmlFor={id} className="field-label">
        <span>
          {label}
          {required && (
            <span className="req-star" aria-hidden="true">
              {' '}
              *
            </span>
          )}
        </span>
      </label>
      {children}
      {error ? (
        <span id={`${id}-error`} className="field-error" role="alert">
          <AlertCircle size={13} aria-hidden="true" />
          <span>{error}</span>
        </span>
      ) : hint ? (
        <span id={`${id}-hint`} className="field-hint">
          {hint}
        </span>
      ) : null}
    </div>
  );
}

export async function lookupMemberByCode(token, code) {
  const cleaned = String(code || '').trim().toUpperCase();
  if (!/^KS[A-Z0-9]{5,12}$/.test(cleaned)) {
    throw new Error('Enter a valid member code like KS1234567');
  }
  const r = await apiFetch(`${base}/users/code/${encodeURIComponent(cleaned)}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await r.json();
  if (!r.ok) throw new Error(data.error || 'Member code not found');
  return data;
}

export async function searchMembers(token, query) {
  const q = String(query || '').trim();
  if (q.length < 2) return [];
  const r = await apiFetch(`${base}/users/search?q=${encodeURIComponent(q)}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await r.json();
  if (!r.ok) throw new Error(data.error || 'Member search failed');
  return data.data || [];
}
