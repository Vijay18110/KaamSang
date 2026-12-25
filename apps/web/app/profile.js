'use client';
import LoadingState from './loading-state';
import { useLanguage } from './language';
import ProviderSettings from './provider-settings';
import Link from 'next/link';
import { apiFetch, friendlyError } from './auth-client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import Select from './select';
import DashboardShell from './dashboard-shell';
import {
  COVER_PRESETS,
  FORM_RULES,
  FormField,
  cleanPhone,
  getCoverStyle,
} from './form-kit';
import {
  ArrowUpRight,
  Award,
  BadgeCheck,
  BriefcaseBusiness,
  Camera,
  Check,
  CheckCircle2,
  Circle,
  Clock,
  Copy,
  Heart,
  Image as ImageIcon,
  Mail,
  MapPin,
  Palette,
  Phone,
  Plus,
  ShieldBan,
  Trash2,
  UserRound,
  X,
} from 'lucide-react';

const base = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function compressImage(file, width, height) {
  return new Promise((resolve, reject) => {
    if (!file || !/^image\/(jpeg|jpg|png|webp)$/i.test(file.type)) {
      reject(new Error('Please choose a JPEG, PNG, or WebP photo.'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        const targetRatio = width / height;
        const imgRatio = img.width / img.height;
        let sx = 0;
        let sy = 0;
        let sw = img.width;
        let sh = img.height;
        if (imgRatio > targetRatio) {
          sw = img.height * targetRatio;
          sx = (img.width - sw) / 2;
        } else {
          sh = img.width / targetRatio;
          sy = (img.height - sh) / 2;
        }
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.84));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export default function Profile({ token }) {
  const { tr } = useLanguage();
  const [profile, setProfile] = useState(null);
  const [saved, setSaved] = useState([]);
  const [blocked, setBlocked] = useState([]);
  const [notice, setNotice] = useState('');
  const [noticeError, setNoticeError] = useState(false);
  const [enforceSlots, setEnforceSlots] = useState(false);
  const [slots, setSlots] = useState([]);
  const [day, setDay] = useState('1');
  const [start, setStart] = useState('09:00');
  const [end, setEnd] = useState('17:00');
  const [copied, setCopied] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [pendingAvatar, setPendingAvatar] = useState(null);
  const [pendingCover, setPendingCover] = useState(null);
  const [activeTab, setActiveTab] = useState('overview');
  const avatarInputRef = useRef(null);
  const coverInputRef = useRef(null);

  const personalForm = useForm({ mode: 'onChange', reValidateMode: 'onChange' });
  const addressForm = useForm({ mode: 'onChange', reValidateMode: 'onChange' });
  const expForm = useForm({ mode: 'onChange', reValidateMode: 'onChange' });

  async function call(path, method = 'GET', body) {
    const r = await apiFetch(base + path, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const result = r.status === 204 ? {} : await r.json();
    if (!r.ok) throw Error(result.error || 'Request failed');
    return result;
  }

  function syncFormsFromProfile(p) {
    if (!p) return;
    personalForm.reset({
      name: p.name || '',
      primarySkill: p.primary_skill || '',
      experienceYears: p.experience_years ?? '',
      language: p.language || '',
      phone: p.phone || '',
      bio: p.bio || '',
      phonePublic: p.phone_public === true,
      smsEnabled: p.sms_enabled === true,
    });
    addressForm.reset({
      address: p.address || '',
      city: p.city || '',
      state: p.state || '',
      pincode: p.pincode || '',
      country: p.country || 'India',
    });
  }

  useEffect(() => {
    Promise.all([call('/me'), call('/saved'), call('/availability'), call('/blocks')])
      .then(([p, s, a, b]) => {
        setProfile(p);
        syncFormsFromProfile(p);
        setSaved(s.data || []);
        setEnforceSlots(Boolean(a.enforceSlots));
        setSlots(a.slots || []);
        setBlocked(b.data || []);
      })
      .catch((e) => {
        setNoticeError(true);
        setNotice(friendlyError(e));
      });
  }, [token]);

  async function savePersonal(values) {
    setNoticeError(false);
    try {
      const updated = await call('/me', 'PATCH', {
        name: values.name.trim(),
        primarySkill: (values.primarySkill || '').trim(),
        experienceYears: values.experienceYears === '' ? null : Number(values.experienceYears),
        language: (values.language || '').trim(),
        phone: values.phone ? cleanPhone(values.phone) : '',
        bio: (values.bio || '').trim(),
        phonePublic: Boolean(values.phonePublic),
        smsEnabled: Boolean(values.smsEnabled),
      });
      setProfile(updated);
      syncFormsFromProfile(updated);
      setNotice('Personal details saved.');
      setActiveTab('overview');
    } catch (e) {
      setNoticeError(true);
      setNotice(friendlyError(e));
    }
  }

  async function saveAddress(values) {
    setNoticeError(false);
    try {
      const updated = await call('/me', 'PATCH', {
        address: values.address.trim(),
        city: values.city.trim(),
        state: values.state.trim(),
        pincode: values.pincode.trim(),
        country: values.country.trim(),
      });
      setProfile(updated);
      syncFormsFromProfile(updated);
      setNotice('Communication address saved and ready for auto-fill.');
      setActiveTab('overview');
    } catch (e) {
      setNoticeError(true);
      setNotice(friendlyError(e));
    }
  }

  async function addExperience(values) {
    setNoticeError(false);
    try {
      const res = await call('/me/experiences', 'POST', {
        title: values.title.trim(),
        organization: (values.organization || '').trim(),
        years: Number(values.years),
        location: (values.location || '').trim(),
        description: (values.description || '').trim(),
      });
      setProfile((prev) => (prev ? { ...prev, experiences: res.experiences || [] } : prev));
      expForm.reset({ title: '', organization: '', years: '', location: '', description: '' });
      setNotice('Work experience added to your profile.');
    } catch (e) {
      setNoticeError(true);
      setNotice(friendlyError(e));
    }
  }

  async function deleteExperience(expId) {
    setNoticeError(false);
    try {
      const res = await call(`/me/experiences/${expId}`, 'DELETE');
      setProfile((prev) => (prev ? { ...prev, experiences: res.experiences || [] } : prev));
      setNotice('Experience removed.');
    } catch (e) {
      setNoticeError(true);
      setNotice(friendlyError(e));
    }
  }

  async function handleAvatarChange(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setNoticeError(false);
    try {
      const previewUrl = await compressImage(file, 256, 256);
      setPendingAvatar(previewUrl);
      setActiveTab('media');
    } catch (err) {
      setNoticeError(true);
      setNotice(friendlyError(err));
    }
  }

  async function savePendingAvatar() {
    if (!pendingAvatar) return;
    setUploadingPhoto(true);
    setNoticeError(false);
    try {
      const res = await call('/me/avatar', 'POST', { avatarDataUrl: pendingAvatar });
      setProfile((prev) => (prev ? { ...prev, avatar_url: res.avatar_url } : prev));
      setPendingAvatar(null);
      setNotice('Profile photo saved.');
    } catch (err) {
      setNoticeError(true);
      setNotice(friendlyError(err));
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function removeAvatar() {
    setUploadingPhoto(true);
    setNoticeError(false);
    try {
      await call('/me/avatar', 'DELETE');
      setProfile((prev) => (prev ? { ...prev, avatar_url: null } : prev));
      setPendingAvatar(null);
      setNotice('Profile photo removed.');
    } catch (err) {
      setNoticeError(true);
      setNotice(friendlyError(err));
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function savePendingCover(targetUrl) {
    const coverUrl = targetUrl || pendingCover;
    if (!coverUrl) return;
    setUploadingCover(true);
    setNoticeError(false);
    try {
      const res = await call('/me/cover', 'POST', { coverUrl });
      setProfile((prev) => (prev ? { ...prev, cover_url: res.cover_url } : prev));
      setPendingCover(null);
      setNotice('Cover theme saved.');
    } catch (err) {
      setNoticeError(true);
      setNotice(friendlyError(err));
    } finally {
      setUploadingCover(false);
    }
  }

  async function handleCoverFile(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setNoticeError(false);
    try {
      const previewUrl = await compressImage(file, 1200, 380);
      setPendingCover(previewUrl);
      setActiveTab('media');
    } catch (err) {
      setNoticeError(true);
      setNotice(friendlyError(err));
    }
  }

  async function saveSlots(next, enforce = enforceSlots) {
    setNoticeError(false);
    try {
      const data = await call('/availability', 'PUT', { slots: next, enforceSlots: enforce && next.length > 0 });
      setEnforceSlots(data.enforceSlots);
      setSlots(data.slots || []);
      setNotice('Weekly availability saved.');
    } catch (e) {
      setNoticeError(true);
      setNotice(friendlyError(e));
    }
  }

  async function applyPreset(preset) {
    if (preset === 'weekdays') {
      await saveSlots([1, 2, 3, 4, 5].map((d) => ({ day: d, start: '09:00', end: '18:00' })));
    } else if (preset === 'fullweek') {
      await saveSlots([1, 2, 3, 4, 5, 6].map((d) => ({ day: d, start: '08:00', end: '20:00' })));
    } else if (preset === 'weekends') {
      await saveSlots([0, 6].map((d) => ({ day: d, start: '09:00', end: '18:00' })));
    } else if (preset === 'clear') {
      await saveSlots([]);
    }
  }

  async function copyUserCode() {
    const code = profile?.user_code || profile?.id;
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setNoticeError(true);
      setNotice('Copy failed — select and copy your code manually.');
    }
  }

  async function unblock(id) {
    setNoticeError(false);
    try {
      await call(`/blocks/${id}`, 'DELETE');
      setBlocked(blocked.filter((x) => x.blocked_id !== id));
      setNotice('Account unblocked.');
    } catch (e) {
      setNoticeError(true);
      setNotice(friendlyError(e));
    }
  }

  async function removeSaved(id) {
    setNoticeError(false);
    try {
      await call(`/saved/${id}`, 'DELETE');
      setSaved(saved.filter((x) => x.id !== id));
      setNotice('Removed from saved skills.');
    } catch (e) {
      setNoticeError(true);
      setNotice(friendlyError(e));
    }
  }

  const strengthChecks = useMemo(() => {
    if (!profile) return { pct: 0, items: [] };
    const hasAddress = Boolean(profile.address && profile.city && profile.state && profile.pincode && profile.country);
    const items = [
      { label: tr("Profile photo"), done: Boolean(profile.avatar_url) },
      { label: tr("Mobile number"), done: Boolean(profile.phone) },
      { label: tr("Communication address"), done: hasAddress },
      { label: tr("Work experience"), done: (profile.experiences?.length || 0) > 0 || Number.isFinite(profile.experience_years) },
      { label: tr("Weekly availability"), done: slots.length > 0 },
    ];
    const doneCount = items.filter((x) => x.done).length;
    return { pct: Math.round((doneCount / items.length) * 100), items };
  }, [profile, slots, tr]);

  const initials = (profile?.name || 'U')
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join('');

  const pErrors = personalForm.formState.errors;
  const aErrors = addressForm.formState.errors;
  const eErrors = expForm.formState.errors;

  return (
    <DashboardShell
      section="profile"
      title={tr("Your profile")}
      description={tr("Manage your identity code, photo & cover, saved address, and work experience.")}
    >
      {notice && (
        <p className={`notice ${noticeError ? 'error' : ''}`} role="status">
          {notice}
        </p>
      )}

      {!profile ? (
        !noticeError && <LoadingState variant="profile" label={tr("Loading your profile…")} />
      ) : (
        <>
          <section className="profile-banner-card">
            <div className="profile-cover" style={getCoverStyle(pendingCover || profile.cover_url)}>
              <span className="profile-cover-kicker">{tr("YOUR KAAMSANG PROFILE")}</span>
              <button
                type="button"
                className="cover-customize-btn"
                onClick={() => setActiveTab('media')}
              >
                <Palette size={14} aria-hidden="true" />
                <span>Customize cover</span>
              </button>
            </div>

            <div className="profile-banner-body">
              <div className="profile-banner-identity">
                <div className="profile-avatar-wrap profile-avatar-overlap">
                  <div className="profile-avatar-lg">
                    {pendingAvatar || profile.avatar_url ? (
                      <img src={pendingAvatar || profile.avatar_url} alt={`${profile.name} profile photo`} />
                    ) : (
                      <span aria-hidden="true">{initials}</span>
                    )}
                  </div>
                  <input
                    ref={avatarInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="visually-hidden"
                    aria-label="Choose profile photo"
                    onChange={handleAvatarChange}
                  />
                  <button
                    type="button"
                    className="avatar-upload-btn"
                    disabled={uploadingPhoto}
                    aria-label={profile.avatar_url ? 'Change profile photo' : 'Upload profile photo'}
                    data-tip={profile.avatar_url ? tr("Change photo") : tr("Choose photo")}
                    onClick={() => avatarInputRef.current?.click()}
                  >
                    <Camera size={14} aria-hidden="true" />
                  </button>
                </div>

                <div className="profile-banner-meta">
                  <div className="profile-name-row">
                    <h2>{profile.name}</h2>
                    <BadgeCheck size={19} className="verified-tick" aria-label={tr("Verified member")} />
                    {profile.user_code && (
                      <button
                        type="button"
                        className="member-code-chip"
                        data-tip="Click to copy your reusable Member Code"
                        onClick={copyUserCode}
                      >
                        <span>{profile.user_code}</span>
                        {copied ? <Check size={12} aria-hidden="true" /> : <Copy size={12} aria-hidden="true" />}
                      </button>
                    )}
                    <Link
                      href={`/u/${encodeURIComponent(profile.user_code || profile.id)}`}
                      className="member-code-chip"
                      data-tip="Open your shareable public profile & slots page"
                    >
                      <span>{tr("View Public Profile")}</span>
                      <ArrowUpRight size={12} aria-hidden="true" />
                    </Link>
                  </div>
                  <p className="profile-account-sub">
                    {profile.primary_skill
                      ? `${profile.primary_skill}${
                          Number.isFinite(profile.experience_years) ? ` · ${profile.experience_years} yrs exp.` : ''
                        }`
                      : 'KaamSang member account'}
                  </p>
                  <p className="profile-location-sub">
                    <MapPin size={13} aria-hidden="true" />
                    <span>
                      {[profile.city, profile.state, profile.country].filter(Boolean).join(', ') ||
                        'Add your city & state in Address'}
                    </span>
                  </p>
                </div>
              </div>

              <div className="profile-subnav" role="tablist" aria-label="Profile sections">
                {[
                  ['overview', tr("Overview"), UserRound],
                  ['media', tr("Photo & cover"), ImageIcon],
                  ['details', tr("Personal details"), Award],
                  ['address', tr("Address"), MapPin],
                  ['experience', tr("Experience"), BriefcaseBusiness],
                  ['schedule', tr("Schedule"), Clock],
                  ['saved', `Saved (${saved.length})`, Heart],
                  ['blocked', `Blocked (${blocked.length})`, ShieldBan],
                ].map(([key, label, Icon]) => (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === key}
                    className={`profile-subnav-tab ${activeTab === key ? 'is-active' : ''}`}
                    onClick={() => setActiveTab(key)}
                  >
                    <Icon size={15} aria-hidden="true" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            </div>
          </section>

          {activeTab === 'overview' && (
            <div className="profile-overview-grid">
              <aside className="profile-overview-left">
                <section className="profile-info-card">
                  <div className="profile-card-head">
                    <h3>{tr("Profile strength")}</h3>
                    <strong className="strength-pct">{strengthChecks.pct}%</strong>
                  </div>
                  <div className="strength-bar-track" aria-hidden="true">
                    <span style={{ width: `${strengthChecks.pct}%` }} />
                  </div>
                  <ul className="strength-checklist">
                    {strengthChecks.items.map((item) => (
                      <li key={item.label} className={item.done ? 'is-done' : ''}>
                        {item.done ? (
                          <CheckCircle2 size={16} aria-hidden="true" />
                        ) : (
                          <Circle size={16} aria-hidden="true" />
                        )}
                        <span>{item.label}</span>
                      </li>
                    ))}
                  </ul>
                </section>

                <section className="profile-info-card">
                  <div className="profile-card-head">
                    <h3>{tr("Contact details")}</h3>
                    <button type="button" className="card-edit-link" onClick={() => setActiveTab('details')}>
                      {tr("Edit")} <ArrowUpRight size={14} aria-hidden="true" />
                    </button>
                  </div>
                  <div className="contact-summary-list">
                    <div>
                      <Mail size={15} aria-hidden="true" />
                      <span>{profile.email}</span>
                    </div>
                    <div>
                      <Phone size={15} aria-hidden="true" />
                      <span>{profile.phone || tr("Add mobile number")}</span>
                    </div>
                    <div className="code-reuse-box">
                      <small>IDENTITY CODE (AUTO-FILLS BOOKINGS &amp; POSTS)</small>
                      <div className="code-reuse-row">
                        <code>{profile.user_code || profile.id}</code>
                        <button type="button" className="copy-id-btn" onClick={copyUserCode}>
                          {copied ? <Check size={13} aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
                          <span>{copied ? tr("Copied") : tr("Copy")}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </section>
              </aside>

              <div className="profile-overview-right">
                <section className="profile-info-card">
                  <div className="profile-card-head">
                    <h3>{tr("Personal information")}</h3>
                    <button type="button" className="card-edit-link" onClick={() => setActiveTab('details')}>
                      {tr("Update details")} <ArrowUpRight size={14} aria-hidden="true" />
                    </button>
                  </div>
                  <dl className="profile-dl-grid">
                    <div>
                      <dt>{tr("Full name")}</dt>
                      <dd>{profile.name || '—'}</dd>
                    </div>
                    <div>
                      <dt>{tr("Member code")}</dt>
                      <dd>{profile.user_code || '—'}</dd>
                    </div>
                    <div>
                      <dt>{tr("Primary skill / craft")}</dt>
                      <dd>{profile.primary_skill || tr("Not set")}</dd>
                    </div>
                    <div>
                      <dt>{tr("Total experience")}</dt>
                      <dd>
                        {Number.isFinite(profile.experience_years) ? `${profile.experience_years} years` : tr("Not added")}
                      </dd>
                    </div>
                    <div>
                      <dt>{tr("Email")}</dt>
                      <dd>{profile.email || '—'}</dd>
                    </div>
                    <div>
                      <dt>{tr("Mobile number")}</dt>
                      <dd>{profile.phone || tr("Not added")}</dd>
                    </div>
                    <div>
                      <dt>{tr("Languages")}</dt>
                      <dd>{profile.language || tr("Not set")}</dd>
                    </div>
                    <div>
                      <dt>{tr("About / bio")}</dt>
                      <dd>{profile.bio || tr("Add a short introduction")}</dd>
                    </div>
                  </dl>
                </section>

                <section className="profile-info-card">
                  <div className="profile-card-head">
                    <h3>{tr("Communication address")}</h3>
                    <button type="button" className="card-edit-link" onClick={() => setActiveTab('address')}>
                      {tr("Update address")} <ArrowUpRight size={14} aria-hidden="true" />
                    </button>
                  </div>
                  <dl className="profile-dl-grid">
                    <div className="span-full">
                      <dt>Street / landmark / house address</dt>
                      <dd>{profile.address || 'Not saved yet — add once to auto-fill bookings & posts'}</dd>
                    </div>
                    <div>
                      <dt>{tr("City / district")}</dt>
                      <dd>{profile.city || '—'}</dd>
                    </div>
                    <div>
                      <dt>{tr("State")}</dt>
                      <dd>{profile.state || '—'}</dd>
                    </div>
                    <div>
                      <dt>{tr("Pincode")}</dt>
                      <dd>{profile.pincode || '—'}</dd>
                    </div>
                    <div>
                      <dt>{tr("Country")}</dt>
                      <dd>{profile.country || '—'}</dd>
                    </div>
                  </dl>
                </section>

                <section className="profile-info-card">
                  <div className="profile-card-head">
                    <h3>Work experience ({profile.experiences?.length || 0})</h3>
                    <button type="button" className="card-edit-link" onClick={() => setActiveTab('experience')}>
                      Add experience <ArrowUpRight size={14} aria-hidden="true" />
                    </button>
                  </div>
                  {!profile.experiences?.length ? (
                    <p className="activity-empty">
                      No work experience entries added yet. Add your craft or kaam experience so clients trust your profile.
                    </p>
                  ) : (
                    <div className="exp-list">
                      {profile.experiences.map((exp) => (
                        <div className="exp-item" key={exp.id}>
                          <div>
                            <strong>{exp.title}</strong>
                            <small>
                              {[exp.organization, exp.location, `${exp.years} yrs`].filter(Boolean).join(' · ')}
                            </small>
                            {exp.description && <p>{exp.description}</p>}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            </div>
          )}

          {activeTab === 'media' && (
            <section className="profile-info-card">
              <div className="profile-card-head">
                <h3>Photo &amp; cover banner</h3>
              </div>
              <div className="media-editor-grid">
                <div>
                  <h4 className="subhead-sm">{tr("Profile photo")}</h4>
                  <p className="field-hint">
                    Choose a clear face photo to preview it, then click Save photo when ready.
                  </p>
                  {pendingAvatar && (
                    <div className="media-preview-box">
                      <img src={pendingAvatar} alt="Selected profile preview" className="media-preview-avatar" />
                      <div>
                        <strong>Preview ready</strong>
                        <small>Click Save photo to update your profile.</small>
                      </div>
                      <div className="row-actions">
                        <button
                          type="button"
                          className="button dark small"
                          disabled={uploadingPhoto}
                          onClick={savePendingAvatar}
                        >
                          {uploadingPhoto ? tr("Saving…") : tr("Save photo")}
                        </button>
                        <button
                          type="button"
                          className="button outline small"
                          disabled={uploadingPhoto}
                          onClick={() => setPendingAvatar(null)}
                        >
                          {tr("Cancel")}
                        </button>
                      </div>
                    </div>
                  )}
                  <div className="media-actions-row">
                    <button
                      type="button"
                      className="button dark small"
                      disabled={uploadingPhoto}
                      onClick={() => avatarInputRef.current?.click()}
                    >
                      <Camera size={15} aria-hidden="true" />
                      {profile.avatar_url || pendingAvatar ? tr("Choose different photo") : 'Choose profile photo'}
                    </button>
                    {profile.avatar_url && !pendingAvatar && (
                      <button
                        type="button"
                        className="button outline small"
                        disabled={uploadingPhoto}
                        onClick={removeAvatar}
                      >
                        {tr("Remove photo")}
                      </button>
                    )}
                  </div>
                </div>

                <div>
                  <h4 className="subhead-sm">{tr("Cover banner")}</h4>
                  <p className="field-hint">Select a theme or choose an image to preview, then save.</p>
                  <input
                    ref={coverInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="visually-hidden"
                    aria-label="Choose cover image"
                    onChange={handleCoverFile}
                  />
                  <div className="cover-preset-grid">
                    {COVER_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        disabled={uploadingCover}
                        className={`cover-swatch ${
                          (pendingCover || profile.cover_url) === preset.id ? 'is-selected' : ''
                        }`}
                        style={{ backgroundImage: preset.background }}
                        onClick={() => setPendingCover(preset.id)}
                      >
                        <span>{preset.label}</span>
                      </button>
                    ))}
                  </div>
                  {pendingCover && (
                    <div className="media-preview-box">
                      <div>
                        <strong>Cover preview applied above</strong>
                        <small>Click Save cover to keep this banner.</small>
                      </div>
                      <div className="row-actions">
                        <button
                          type="button"
                          className="button dark small"
                          disabled={uploadingCover}
                          onClick={() => savePendingCover(pendingCover)}
                        >
                          {uploadingCover ? tr("Saving…") : tr("Save cover")}
                        </button>
                        <button
                          type="button"
                          className="button outline small"
                          disabled={uploadingCover}
                          onClick={() => setPendingCover(null)}
                        >
                          {tr("Cancel")}
                        </button>
                      </div>
                    </div>
                  )}
                  <div className="media-actions-row">
                    <button
                      type="button"
                      className="button outline small"
                      disabled={uploadingCover}
                      onClick={() => coverInputRef.current?.click()}
                    >
                      <ImageIcon size={15} aria-hidden="true" />
                      Choose custom cover
                    </button>
                  </div>
                </div>
              </div>
            </section>
          )}

          {activeTab === 'details' && (
            <section className="profile-info-card">
              <div className="profile-card-head">
                <h3>{tr("Update personal details")}</h3>
              </div>
              <form className="modern-form-grid" noValidate onSubmit={personalForm.handleSubmit(savePersonal)}>
                <FormField id="pf-name" label={tr("Full name")} required error={pErrors.name?.message}>
                  <input
                    id="pf-name"
                    autoComplete="name"
                    aria-invalid={Boolean(pErrors.name)}
                    className={pErrors.name ? 'is-invalid' : ''}
                    placeholder={tr("Your full name")}
                    {...personalForm.register('name', FORM_RULES.requiredText(tr("Full name"), 100))}
                  />
                </FormField>

                <FormField id="pf-skill" label={tr("Primary skill / role")} error={pErrors.primarySkill?.message}>
                  <input
                    id="pf-skill"
                    aria-invalid={Boolean(pErrors.primarySkill)}
                    className={pErrors.primarySkill ? 'is-invalid' : ''}
                    placeholder="e.g. Home Electrician, Mason, Tutor"
                    {...personalForm.register('primarySkill', {
                      maxLength: { value: 100, message: 'Keep under 100 characters' },
                    })}
                  />
                </FormField>

                <FormField id="pf-exp" label={tr("Total experience (years)")} error={pErrors.experienceYears?.message}>
                  <input
                    id="pf-exp"
                    type="number"
                    min="0"
                    max="70"
                    step="0.5"
                    aria-invalid={Boolean(pErrors.experienceYears)}
                    className={pErrors.experienceYears ? 'is-invalid' : ''}
                    placeholder="e.g. 4"
                    {...personalForm.register('experienceYears', FORM_RULES.experienceYears(false))}
                  />
                </FormField>

                <FormField id="pf-lang" label={tr("Languages")} error={pErrors.language?.message}>
                  <input
                    id="pf-lang"
                    aria-invalid={Boolean(pErrors.language)}
                    className={pErrors.language ? 'is-invalid' : ''}
                    placeholder="e.g. Hindi, English"
                    {...personalForm.register('language', {
                      maxLength: { value: 50, message: 'Keep under 50 characters' },
                    })}
                  />
                </FormField>

                <FormField
                  id="pf-phone"
                  label={tr("Mobile number")}
                  error={pErrors.phone?.message}
                  hint="Enter 10-digit number or +919876543210. Saved here to auto-fill booking forms."
                  className="span-full"
                >
                  <input
                    id="pf-phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    aria-invalid={Boolean(pErrors.phone)}
                    className={pErrors.phone ? 'is-invalid' : ''}
                    placeholder="+919876543210 or 9876543210"
                    {...personalForm.register('phone', FORM_RULES.phoneOptional)}
                  />
                </FormField>

                <FormField id="pf-bio" label={tr("Short bio")} error={pErrors.bio?.message} className="span-full">
                  <textarea
                    id="pf-bio"
                    rows={3}
                    aria-invalid={Boolean(pErrors.bio)}
                    className={pErrors.bio ? 'is-invalid' : ''}
                    placeholder="Tell hirers or workers about your experience and services..."
                    {...personalForm.register('bio', {
                      maxLength: { value: 1000, message: 'Keep bio under 1000 characters' },
                    })}
                  />
                </FormField>

                <div className="toggle-card-group span-full">
                  <label className="switch-card">
                    <div>
                      <strong>{tr("Public phone calling")}</strong>
                      <small>Show my phone number on my posts &amp; skill cards for direct calls</small>
                    </div>
                    <span className="ios-switch">
                      <input type="checkbox" {...personalForm.register('phonePublic')} />
                      <span className="ios-switch-track" aria-hidden="true" />
                    </span>
                  </label>

                  <label className="switch-card">
                    <div>
                      <strong>{tr("Booking SMS alerts")}</strong>
                      <small>Receive an SMS notification whenever someone sends a booking request</small>
                    </div>
                    <span className="ios-switch">
                      <input type="checkbox" {...personalForm.register('smsEnabled')} />
                      <span className="ios-switch-track" aria-hidden="true" />
                    </span>
                  </label>
                </div>

                <ProviderSettings call={call} phone={profile?.phone} />
                <div className="form-footer span-full">
                  <button type="submit" className="button dark" disabled={personalForm.formState.isSubmitting}>
                    {personalForm.formState.isSubmitting ? tr("Saving…") : tr("Save personal details")}
                  </button>
                </div>
              </form>
            </section>
          )}

          {activeTab === 'address' && (
            <section className="profile-info-card">
              <div className="profile-card-head">
                <h3>{tr("Communication address")}</h3>
              </div>
              <p className="field-hint">
                Saved address details are linked to your Member Code <strong>{profile.user_code}</strong> and auto-fill
                Request Booking &amp; Post forms.
              </p>
              <form className="modern-form-grid" noValidate onSubmit={addressForm.handleSubmit(saveAddress)}>
                <FormField id="addr-line" label={tr("Full address")} required error={aErrors.address?.message} className="span-full">
                  <input
                    id="addr-line"
                    autoComplete="street-address"
                    aria-invalid={Boolean(aErrors.address)}
                    className={aErrors.address ? 'is-invalid' : ''}
                    placeholder="House / street / mohalla / landmark"
                    {...addressForm.register('address', FORM_RULES.requiredText(tr("Address"), 300))}
                  />
                </FormField>

                <FormField id="addr-city" label={tr("City / district")} required error={aErrors.city?.message}>
                  <input
                    id="addr-city"
                    autoComplete="address-level2"
                    aria-invalid={Boolean(aErrors.city)}
                    className={aErrors.city ? 'is-invalid' : ''}
                    placeholder="e.g. Sitapur, Lucknow"
                    {...addressForm.register('city', FORM_RULES.requiredText(tr("City"), 100))}
                  />
                </FormField>

                <FormField id="addr-state" label={tr("State")} required error={aErrors.state?.message}>
                  <input
                    id="addr-state"
                    autoComplete="address-level1"
                    aria-invalid={Boolean(aErrors.state)}
                    className={aErrors.state ? 'is-invalid' : ''}
                    placeholder="e.g. Uttar Pradesh"
                    {...addressForm.register('state', FORM_RULES.requiredText(tr("State"), 100))}
                  />
                </FormField>

                <FormField id="addr-pin" label={tr("Pincode")} required error={aErrors.pincode?.message}>
                  <input
                    id="addr-pin"
                    type="text"
                    inputMode="numeric"
                    autoComplete="postal-code"
                    aria-invalid={Boolean(aErrors.pincode)}
                    className={aErrors.pincode ? 'is-invalid' : ''}
                    placeholder="e.g. 261001"
                    {...addressForm.register('pincode', FORM_RULES.pincode(() => addressForm.getValues('country')))}
                  />
                </FormField>

                <FormField id="addr-country" label={tr("Country")} required error={aErrors.country?.message}>
                  <input
                    id="addr-country"
                    autoComplete="country-name"
                    aria-invalid={Boolean(aErrors.country)}
                    className={aErrors.country ? 'is-invalid' : ''}
                    placeholder="e.g. India"
                    {...addressForm.register('country', FORM_RULES.requiredText(tr("Country"), 100))}
                  />
                </FormField>

                <div className="form-footer span-full">
                  <button type="submit" className="button dark" disabled={addressForm.formState.isSubmitting}>
                    {addressForm.formState.isSubmitting ? tr("Saving…") : tr("Save address")}
                  </button>
                </div>
              </form>
            </section>
          )}

          {activeTab === 'experience' && (
            <section className="profile-info-card">
              <div className="profile-card-head">
                <h3>{tr("Add work experience")}</h3>
              </div>
              <form className="modern-form-grid" noValidate onSubmit={expForm.handleSubmit(addExperience)}>
                <FormField id="exp-title" label={tr("Work / skill role")} required error={eErrors.title?.message}>
                  <input
                    id="exp-title"
                    aria-invalid={Boolean(eErrors.title)}
                    className={eErrors.title ? 'is-invalid' : ''}
                    placeholder="e.g. Senior Electrician"
                    {...expForm.register('title', FORM_RULES.requiredText(tr("Work / skill role"), 100))}
                  />
                </FormField>

                <FormField id="exp-years" label={tr("Years of experience")} required error={eErrors.years?.message}>
                  <input
                    id="exp-years"
                    type="number"
                    min="0"
                    max="70"
                    step="0.5"
                    aria-invalid={Boolean(eErrors.years)}
                    className={eErrors.years ? 'is-invalid' : ''}
                    placeholder="e.g. 5"
                    {...expForm.register('years', FORM_RULES.experienceYears(true))}
                  />
                </FormField>

                <FormField id="exp-org" label="Shop / contractor / organization (optional)" error={eErrors.organization?.message}>
                  <input
                    id="exp-org"
                    aria-invalid={Boolean(eErrors.organization)}
                    className={eErrors.organization ? 'is-invalid' : ''}
                    placeholder="e.g. Self-employed or Verma Electricals"
                    {...expForm.register('organization', {
                      maxLength: { value: 120, message: 'Keep under 120 characters' },
                    })}
                  />
                </FormField>

                <FormField id="exp-loc" label="Work area / city (optional)" error={eErrors.location?.message}>
                  <input
                    id="exp-loc"
                    aria-invalid={Boolean(eErrors.location)}
                    className={eErrors.location ? 'is-invalid' : ''}
                    placeholder="e.g. Sitapur & Lucknow"
                    {...expForm.register('location', {
                      maxLength: { value: 120, message: 'Keep under 120 characters' },
                    })}
                  />
                </FormField>

                <FormField id="exp-desc" label="What work did you handle? (optional)" error={eErrors.description?.message} className="span-full">
                  <textarea
                    id="exp-desc"
                    rows={2}
                    aria-invalid={Boolean(eErrors.description)}
                    className={eErrors.description ? 'is-invalid' : ''}
                    placeholder="e.g. House wiring, MCB panel setup, inverter installation..."
                    {...expForm.register('description', {
                      maxLength: { value: 500, message: 'Keep under 500 characters' },
                    })}
                  />
                </FormField>

                <div className="form-footer span-full">
                  <button type="submit" className="button dark" disabled={expForm.formState.isSubmitting}>
                    <Plus size={16} aria-hidden="true" />
                    {expForm.formState.isSubmitting ? 'Adding…' : 'Add experience'}
                  </button>
                </div>
              </form>

              <div className="exp-list" style={{ marginTop: '1rem' }}>
                {(profile.experiences || []).map((exp) => (
                  <div className="exp-item" key={exp.id}>
                    <div>
                      <strong>{exp.title}</strong>
                      <small>
                        {[exp.organization, exp.location, `${exp.years} yrs`].filter(Boolean).join(' · ')}
                      </small>
                      {exp.description && <p>{exp.description}</p>}
                    </div>
                    <button
                      type="button"
                      className="mini-remove-btn"
                      aria-label={`Remove ${exp.title}`}
                      onClick={() => deleteExperience(exp.id)}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {activeTab === 'schedule' && (
            <section className="profile-info-card">
              <div className="schedule-panel">
                <label>
                  <input type="checkbox" checked={enforceSlots} disabled={!slots.length}
                    onChange={e => saveSlots(slots, e.target.checked)} />
                  Only allow worker bookings within my weekly hours (India time)
                </label>
                <small>Each booking must fit within your working hours on one day. Clearing all slots removes this restriction.</small>
                <div className="preset-row" role="group" aria-label="Quick schedule presets">
                  <button type="button" onClick={() => applyPreset('weekdays')}>
                    Mon–Fri · 09:00–18:00
                  </button>
                  <button type="button" onClick={() => applyPreset('fullweek')}>
                    Mon–Sat · 08:00–20:00
                  </button>
                  <button type="button" onClick={() => applyPreset('weekends')}>
                    Weekends · 09:00–18:00
                  </button>
                  {slots.length > 0 && (
                    <button type="button" onClick={() => applyPreset('clear')}>
                      Clear all
                    </button>
                  )}
                </div>

                <div className="week-grid">
                  {DAYS.map((dayName, dayIdx) => {
                    const daySlots = slots
                      .map((s, idx) => ({ ...s, idx }))
                      .filter((s) => Number(s.day) === dayIdx);
                    return (
                      <div className={`day-card ${daySlots.length ? 'has-slots' : ''}`} key={dayName}>
                        <div className="day-card-head">
                          <strong>{tr(SHORT_DAYS[dayIdx])}</strong>
                          <span>{daySlots.length ? `${daySlots.length} active` : 'Off'}</span>
                        </div>
                        {daySlots.length === 0 ? (
                          <small className="day-empty">No hours set</small>
                        ) : (
                          <div className="day-slots">
                            {daySlots.map((slot) => (
                              <span className="slot-chip" key={`${slot.day}-${slot.start}-${slot.end}-${slot.idx}`}>
                                {slot.start}–{slot.end}
                                <button
                                  type="button"
                                  aria-label={`Remove ${dayName} ${slot.start} to ${slot.end}`}
                                  data-tip="Remove slot"
                                  onClick={() => saveSlots(slots.filter((_, i) => i !== slot.idx))}
                                >
                                  ×
                                </button>
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                <form
                  className="availability-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    saveSlots([...slots, { day: Number(day), start, end }]);
                  }}
                >
                  <label>
                    <span>Day</span>
                    <Select
                      label="Day"
                      value={day}
                      onChange={setDay}
                      options={DAYS.map((x, i) => ({ value: String(i), label: tr(x) }))}
                    />
                  </label>
                  <label>
                    <span>From</span>
                    <input type="time" value={start} required onChange={(e) => setStart(e.target.value)} />
                  </label>
                  <label>
                    <span>To</span>
                    <input type="time" value={end} required onChange={(e) => setEnd(e.target.value)} />
                  </label>
                  <button type="submit" className="button dark small">
                    <Plus size={15} aria-hidden="true" /> Add slot
                  </button>
                </form>
              </div>
            </section>
          )}

          {activeTab === 'saved' && (
            <div className="modern-mini-grid">
              {saved.length === 0 ? (
                <div className="empty">
                  <Heart size={22} aria-hidden="true" />
                  <strong>No saved skills yet</strong>
                  <span>Tap the heart icon on any worker card in Explore to save them here.</span>
                </div>
              ) : (
                saved.map((x) => (
                  <div className="mini-card" key={x.id}>
                    <div className="mini-card-head">
                      <span className="tag">{x.category || 'Skill'}</span>
                      <button
                        type="button"
                        className="mini-remove-btn"
                        aria-label={`Remove ${x.title} from saved`}
                        data-tip="Remove saved skill"
                        data-tip-pos="left"
                        onClick={() => removeSaved(x.id)}
                      >
                        <Trash2 size={14} aria-hidden="true" />
                      </button>
                    </div>
                    <h3>{x.title}</h3>
                    <small>
                      <MapPin size={12} aria-hidden="true" /> {x.locality ? `${x.locality}, ` : ''}
                      {x.city}
                    </small>
                    <strong>
                      ₹{x.rate} <small>/ {x.rate_type}</small>
                    </strong>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'blocked' && (
            <div className="activity-section">
              {blocked.length === 0 ? (
                <div className="empty">
                  <ShieldBan size={22} aria-hidden="true" />
                  <strong>No blocked accounts</strong>
                  <span>Accounts you block won’t be able to contact or book you.</span>
                </div>
              ) : (
                blocked.map((x) => (
                  <div className="activity-row" key={x.blocked_id}>
                    <div className="row-main">
                      <p className="row-title">{x.name}</p>
                      <small>Blocked account</small>
                    </div>
                    <div className="row-actions">
                      <button type="button" onClick={() => unblock(x.blocked_id)}>
                        {tr("Unblock")}
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </>
      )}
    </DashboardShell>
  );
}
