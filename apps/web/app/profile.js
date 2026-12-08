'use client';
import { apiFetch, friendlyError } from './auth-client';
import { useEffect, useRef, useState } from 'react';
import Select from './select';
import DashboardShell from './dashboard-shell';
import {
  Camera,
  Check,
  Clock,
  Copy,
  Heart,
  MapPin,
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

export default function Profile({ token }) {
  const [profile, setProfile] = useState(null);
  const [saved, setSaved] = useState([]);
  const [blocked, setBlocked] = useState([]);
  const [notice, setNotice] = useState('');
  const [noticeError, setNoticeError] = useState(false);
  const [slots, setSlots] = useState([]);
  const [day, setDay] = useState('1');
  const [start, setStart] = useState('09:00');
  const [end, setEnd] = useState('17:00');
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [activeTab, setActiveTab] = useState('details');
  const fileInputRef = useRef(null);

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

  useEffect(() => {
    Promise.all([call('/me'), call('/saved'), call('/availability'), call('/blocks')])
      .then(([p, s, a, b]) => {
        setProfile(p);
        setSaved(s.data || []);
        setSlots(a.slots || []);
        setBlocked(b.data || []);
      })
      .catch((e) => {
        setNoticeError(true);
        setNotice(friendlyError(e));
      });
  }, [token]);

  async function save(e) {
    e.preventDefault();
    setSaving(true);
    setNoticeError(false);
    try {
      const {
        name,
        bio = '',
        city = '',
        language = '',
        phone = '',
        phone_public = false,
        sms_enabled = false,
      } = profile;
      setProfile(
        await call('/me', 'PATCH', {
          name,
          bio,
          city,
          language,
          phone,
          phonePublic: phone_public,
          smsEnabled: sms_enabled,
        })
      );
      setNotice('Profile updated successfully.');
    } catch (e) {
      setNoticeError(true);
      setNotice(friendlyError(e));
    } finally {
      setSaving(false);
    }
  }

  async function saveSlots(next) {
    setNoticeError(false);
    try {
      const data = await call('/availability', 'PUT', { slots: next });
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

  async function copyAccountId() {
    if (!profile?.id) return;
    try {
      await navigator.clipboard.writeText(profile.id);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setNoticeError(true);
      setNotice('Copy failed — select and copy your ID manually.');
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

  function compressAvatar(file) {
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
          const size = 256;
          const canvas = document.createElement('canvas');
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext('2d');
          const minSide = Math.min(img.width, img.height);
          const sx = (img.width - minSide) / 2;
          const sy = (img.height - minSide) / 2;
          ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.84);
          resolve(dataUrl);
        };
        img.src = String(reader.result || '');
      };
      reader.readAsDataURL(file);
    });
  }

  async function handleAvatarChange(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingPhoto(true);
    setNoticeError(false);
    try {
      const avatarDataUrl = await compressAvatar(file);
      const res = await call('/me/avatar', 'POST', { avatarDataUrl });
      setProfile((prev) => (prev ? { ...prev, avatar_url: res.avatar_url } : prev));
      setNotice('Profile photo updated.');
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
      setNotice('Profile photo removed.');
    } catch (err) {
      setNoticeError(true);
      setNotice(friendlyError(err));
    } finally {
      setUploadingPhoto(false);
    }
  }

  const initials = (profile?.name || 'U')
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join('');

  return (
    <DashboardShell
      section="profile"
      title="Profile"
      description="Manage your public profile, contact settings, and weekly schedule."
    >
      {notice && (
        <p className={`notice ${noticeError ? 'error' : ''}`} role="status">
          {notice}
        </p>
      )}

      {profile && (
        <div className="profile-hero-card">
          <div className="profile-hero-main">
            <div className="profile-avatar-wrap">
              <div className="profile-avatar-lg">
                {profile.avatar_url ? (
                  <img src={profile.avatar_url} alt={`${profile.name} profile photo`} />
                ) : (
                  <span aria-hidden="true">{initials}</span>
                )}
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="visually-hidden"
                aria-label="Upload profile photo"
                onChange={handleAvatarChange}
              />
              <button
                type="button"
                className="avatar-upload-btn"
                disabled={uploadingPhoto}
                aria-label={profile.avatar_url ? 'Change profile photo' : 'Upload profile photo'}
                data-tip={uploadingPhoto ? 'Uploading…' : profile.avatar_url ? 'Change photo' : 'Upload photo'}
                onClick={() => fileInputRef.current?.click()}
              >
                <Camera size={14} aria-hidden="true" />
              </button>
              {profile.avatar_url && (
                <button
                  type="button"
                  className="avatar-remove-btn"
                  disabled={uploadingPhoto}
                  aria-label="Remove profile photo"
                  data-tip="Remove photo"
                  onClick={removeAvatar}
                >
                  <X size={12} aria-hidden="true" />
                </button>
              )}
            </div>
            <div className="profile-hero-info">
              <h2>{profile.name}</h2>
              <p>{profile.bio?.trim() || 'Add a short bio so people know what skills or work you offer.'}</p>
              <div className="profile-meta-pills">
                {profile.city && (
                  <span>
                    <MapPin size={13} aria-hidden="true" /> {profile.city}
                  </span>
                )}
                {profile.phone && (
                  <span>
                    <Phone size={13} aria-hidden="true" /> {profile.phone}
                  </span>
                )}
                <span>
                  <Clock size={13} aria-hidden="true" /> {slots.length} weekly slots
                </span>
              </div>
            </div>
          </div>

          <div className="profile-id-pill">
            <div>
              <small>ACCOUNT ID</small>
              <code>{profile.id}</code>
            </div>
            <button
              type="button"
              className="copy-id-btn"
              data-tip="Copy account ID for team invites"
              data-tip-pos="left"
              onClick={copyAccountId}
            >
              {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
              <span>{copied ? 'Copied!' : 'Copy'}</span>
            </button>
          </div>
        </div>
      )}

      <div className="segmented-tabs" role="tablist" aria-label="Profile sections">
        {[
          ['details', 'Personal Info', null, UserRound],
          ['schedule', 'Schedule', slots.length, Clock],
          ['saved', 'Saved', saved.length, Heart],
          ['blocked', 'Blocked', blocked.length, ShieldBan],
        ].map(([key, label, count, Icon]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={activeTab === key}
            className={activeTab === key ? 'is-active' : ''}
            onClick={() => setActiveTab(key)}
          >
            <Icon size={14} aria-hidden="true" />
            <span>{label}</span>
            {count !== null && <em>{count}</em>}
          </button>
        ))}
      </div>

      {!profile ? (
        <p className="activity-empty">Loading your profile…</p>
      ) : (
        <>
          {activeTab === 'details' && (
            <form className="modern-form-grid" onSubmit={save}>
              <label>
                <span>Full name</span>
                <input
                  required
                  placeholder="Your full name"
                  value={profile.name || ''}
                  onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                />
              </label>

              <label>
                <span>City / District</span>
                <input
                  placeholder="e.g. Sitapur, Lucknow"
                  value={profile.city || ''}
                  onChange={(e) => setProfile({ ...profile, city: e.target.value })}
                />
              </label>

              <label>
                <span>Languages</span>
                <input
                  placeholder="e.g. Hindi, English"
                  value={profile.language || ''}
                  onChange={(e) => setProfile({ ...profile, language: e.target.value })}
                />
              </label>

              <label>
                <span>Mobile number</span>
                <input
                  type="tel"
                  autoComplete="tel"
                  placeholder="+919876543210"
                  value={profile.phone || ''}
                  onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                  aria-describedby="phone-help"
                />
              </label>

              <label className="span-full">
                <span>Short bio</span>
                <textarea
                  placeholder="Tell hirers or workers about your experience and services..."
                  value={profile.bio || ''}
                  onChange={(e) => setProfile({ ...profile, bio: e.target.value })}
                />
              </label>

              <small id="phone-help" className="phone-help span-full">
                Include country code (e.g. +91). Your number stays private unless you enable direct calls below.
              </small>

              <div className="toggle-card-group span-full">
                <label className="switch-card">
                  <div>
                    <strong>Public phone calling</strong>
                    <small>Show my phone number on my posts &amp; skill cards for direct calls</small>
                  </div>
                  <span className="ios-switch">
                    <input
                      type="checkbox"
                      checked={profile.phone_public === true}
                      onChange={(e) => setProfile({ ...profile, phone_public: e.target.checked })}
                    />
                    <span className="ios-switch-track" aria-hidden="true" />
                  </span>
                </label>

                <label className="switch-card">
                  <div>
                    <strong>Booking SMS alerts</strong>
                    <small>Receive an SMS notification whenever someone sends a booking request</small>
                  </div>
                  <span className="ios-switch">
                    <input
                      type="checkbox"
                      checked={profile.sms_enabled === true}
                      onChange={(e) => setProfile({ ...profile, sms_enabled: e.target.checked })}
                    />
                    <span className="ios-switch-track" aria-hidden="true" />
                  </span>
                </label>
              </div>

              <div className="form-footer span-full">
                <button type="submit" className="button dark" disabled={saving}>
                  {saving ? 'Saving…' : 'Save profile changes'}
                </button>
              </div>
            </form>
          )}

          {activeTab === 'schedule' && (
            <div className="schedule-panel">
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
                        <strong>{SHORT_DAYS[dayIdx]}</strong>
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
                    options={DAYS.map((x, i) => ({ value: String(i), label: x }))}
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
                    {x.rate !== undefined && (
                      <strong>
                        ₹{x.rate} <small>/ {x.rate_type}</small>
                      </strong>
                    )}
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
                  <span>Accounts you block will appear here so you can unblock them anytime.</span>
                </div>
              ) : (
                blocked.map((x) => (
                  <div className="activity-row" key={x.id}>
                    <p className="row-title">{x.name}</p>
                    <div className="row-actions">
                      <button type="button" onClick={() => unblock(x.blocked_id)}>
                        Unblock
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
