'use client';
import { apiFetch } from './auth-client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import Select from './select';
import DashboardShell from './dashboard-shell';
import UserAvatar from './user-avatar';
import { ArrowUpRight, Check, Clock, Copy, Heart, ShieldBan, UserRound } from 'lucide-react';

const base = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function Profile({ token }) {
  const [profile, setProfile] = useState(null);
  const [saved, setSaved] = useState([]);
  const [blocked, setBlocked] = useState([]);
  const [notice, setNotice] = useState('');
  const [slots, setSlots] = useState([]);
  const [day, setDay] = useState('1');
  const [start, setStart] = useState('09:00');
  const [end, setEnd] = useState('17:00');
  const [copied, setCopied] = useState(false);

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
      .catch((e) => setNotice(e.message));
  }, [token]);

  async function save(e) {
    e.preventDefault();
    try {
      const {
        name,
        bio = '',
        city = '',
        language = '',
        avatar_url = '',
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
          avatarUrl: avatar_url || '',
          phone,
          phonePublic: phone_public,
          smsEnabled: sms_enabled,
        })
      );
      setNotice('Profile saved.');
    } catch (e) {
      setNotice(e.message);
    }
  }

  async function saveSlots(next) {
    try {
      const data = await call('/availability', 'PUT', { slots: next });
      setSlots(data.slots || []);
      setNotice('Availability saved.');
    } catch (e) {
      setNotice(e.message);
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
      setNotice('Copy failed — select and copy your ID manually.');
    }
  }

  async function unblock(id) {
    try {
      await call(`/blocks/${id}`, 'DELETE');
      setBlocked(blocked.filter((x) => x.blocked_id !== id));
      setNotice('Account unblocked.');
    } catch (e) {
      setNotice(e.message);
    }
  }

  async function remove(id) {
    try {
      await call(`/saved/${id}`, 'DELETE');
      setSaved(saved.filter((x) => x.id !== id));
    } catch (e) {
      setNotice(e.message);
    }
  }

  return (
    <DashboardShell
      section="profile"
      title="My profile"
      description="Control your public identity, phone/SMS preferences, and weekly availability."
      stats={
        profile
          ? [
              {
                label: 'Profile strength',
                value: `${['name', 'bio', 'city', 'language'].filter((k) => profile[k]?.trim()).length}/4`,
                note: 'Name, bio, city & language',
              },
              { label: 'Saved skills', value: saved.length, note: 'Bookmarked providers' },
              { label: 'Available slots', value: slots.length, note: 'Weekly working hours' },
            ]
          : null
      }
      chart={
        profile
          ? {
              title: 'Weekly availability',
              items: SHORT_DAYS.map((label, i) => ({
                label,
                value: slots.filter((x) => Number(x.day) === i).length,
              })),
            }
          : null
      }
    >
      {notice && (
        <p className="notice" role="status">
          {notice}
        </p>
      )}

      {profile && (
        <div className="account-id-bar">
          <div>
            <span>YOUR ACCOUNT ID (SHARE FOR TEAM INVITES)</span>
            <code>{profile.id}</code>
          </div>
          <div className="account-id-actions">
            <button type="button" className="copy-id-btn" onClick={copyAccountId}>
              {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
              <span>{copied ? 'Copied' : 'Copy ID'}</span>
            </button>
            <Link className="copy-id-btn" href={`/u/${profile.id}`}>
              <UserRound size={14} aria-hidden="true" />
              <span>View public profile</span>
              <ArrowUpRight size={13} aria-hidden="true" />
            </Link>
          </div>
        </div>
      )}

      {profile && (
        <section className="activity-section">
          <h3>
            <UserRound size={16} aria-hidden="true" /> Personal details
          </h3>
          <form onSubmit={save}>
            <div className="avatar-field">
              <UserAvatar name={profile.name} src={profile.avatar_url} size="lg" />
              <div>
                <label>
                  <span>Avatar image URL</span>
                  <input
                    type="url"
                    inputMode="url"
                    placeholder="https://example.com/photo.jpg"
                    value={profile.avatar_url || ''}
                    onChange={(e) => setProfile({ ...profile, avatar_url: e.target.value })}
                    aria-describedby="avatar-help"
                  />
                </label>
                <small id="avatar-help" className="phone-help">
                  A public https image link. Leave empty to show your initials instead.
                </small>
              </div>
            </div>
            {['name', 'bio', 'city', 'language'].map((key) => (
              <label key={key}>
                <span>{key[0].toUpperCase() + key.slice(1)}</span>
                <input
                  required={key === 'name'}
                  value={profile[key] || ''}
                  onChange={(e) => setProfile({ ...profile, [key]: e.target.value })}
                />
              </label>
            ))}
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
            <small id="phone-help" className="phone-help">
              Include country code, e.g. +91. Private by default unless you enable direct calls below.
            </small>
            <label className="phone-toggle">
              <input
                type="checkbox"
                checked={profile.phone_public === true}
                onChange={(e) => setProfile({ ...profile, phone_public: e.target.checked })}
              />
              <span>Show my number on job posts &amp; skill listings for direct calls</span>
            </label>
            <label className="phone-toggle">
              <input
                type="checkbox"
                checked={profile.sms_enabled === true}
                onChange={(e) => setProfile({ ...profile, sms_enabled: e.target.checked })}
              />
              <span>Send me SMS alerts for new booking requests</span>
            </label>
            <button type="submit" className="button dark small">
              Save profile
            </button>
          </form>
        </section>
      )}

      <section className="activity-section">
        <h3>
          <Clock size={16} aria-hidden="true" /> Weekly availability
        </h3>
        <p className="activity-empty">Set when you are available so "Available now" filters highlight you.</p>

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

        {slots.map((slot, i) => (
          <div className="activity-row" key={`${slot.day}-${slot.start}-${slot.end}-${i}`}>
            <p className="row-title">
              {DAYS[slot.day]} · {slot.start}–{slot.end}
            </p>
            <button type="button" onClick={() => saveSlots(slots.filter((_, index) => index !== i))}>
              Remove
            </button>
          </div>
        ))}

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
            Add slot
          </button>
        </form>
      </section>

      <section className="activity-section">
        <h3>
          <Heart size={16} aria-hidden="true" /> Saved skills
        </h3>
        {saved.length === 0 ? (
          <p className="activity-empty">No saved skills yet.</p>
        ) : (
          saved.map((x) => (
            <div className="activity-row" key={x.id}>
              <div>
                <p className="row-title">{x.title}</p>
                <small>{x.city}</small>
              </div>
              <button type="button" onClick={() => remove(x.id)}>
                Remove
              </button>
            </div>
          ))
        )}
      </section>

      <section className="activity-section">
        <h3>
          <ShieldBan size={16} aria-hidden="true" /> Blocked accounts
        </h3>
        {blocked.length === 0 ? (
          <p className="activity-empty">No blocked accounts.</p>
        ) : (
          blocked.map((x) => (
            <div className="activity-row" key={x.id}>
              <p className="row-title">{x.name}</p>
              <button type="button" onClick={() => unblock(x.blocked_id)}>
                Unblock
              </button>
            </div>
          ))
        )}
      </section>
    </DashboardShell>
  );
}
