'use client';
import LoadingState from './loading-state';
import { useLanguage } from './language';
import { apiFetch, friendlyError } from './auth-client';
import { useEffect, useState } from 'react';
import Select from './select';
import DashboardShell from './dashboard-shell';
import ModalDialog from './ui-dialog';
import { searchMembers } from './form-kit';
import { Building2, Edit3, Mail, Plus, Search, Users } from 'lucide-react';

const base = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';
const blank = { name: '', businessType: '', city: '', description: '' };

export default function Business({ token }) {
  const { tr } = useLanguage();
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(blank);
  const [editing, setEditing] = useState('');
  const [orgModalOpen, setOrgModalOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [invitations, setInvitations] = useState([]);
  const [selected, setSelected] = useState('');
  const [members, setMembers] = useState([]);
  const [inviteId, setInviteId] = useState('');
  const [inviteRole, setInviteRole] = useState('manager');
  const [memberHits, setMemberHits] = useState([]);

  useEffect(() => {
    const q = inviteId.trim();
    if (!selected || q.length < 2 || /^[0-9a-f-]{24,}$/i.test(q)) {
      setMemberHits([]);
      return;
    }
    let active = true;
    const t = setTimeout(async () => {
      try {
        const list = await searchMembers(token, q);
        if (active) setMemberHits(list);
      } catch {
        if (active) setMemberHits([]);
      }
    }, 220);
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [inviteId, selected, token]);

  async function call(path, method = 'GET', body) {
    const r = await apiFetch(base + path, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const data = r.status === 204 ? {} : await r.json();
    if (!r.ok) throw Error(data.error || 'Request failed');
    return data;
  }

  async function refresh() {
    const [result, pending] = await Promise.all([call('/organizations'), call('/organization-invitations')]);
    setItems(result.data || []);
    setInvitations(pending.data || []);
  }

  async function loadMembers(orgId) {
    try {
      const data = await call(`/organizations/${orgId}/members`);
      setSelected(orgId);
      setMembers(data.data || []);
    } catch (e) {
      setNotice(e.message);
    }
  }

  async function respond(id, status) {
    try {
      await call(`/organization-invitations/${id}/respond`, 'POST', { status });
      await refresh();
      setNotice(`Invitation ${status}.`);
    } catch (e) {
      setNotice(e.message);
    }
  }

  async function invite(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await call(`/organizations/${selected}/invitations`, 'POST', {
        userId: inviteId.trim(),
        role: inviteRole,
      });
      setInviteId('');
      await loadMembers(selected);
      setNotice('Invitation sent.');
    } catch (err) {
      setNotice(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function changeRole(userId, role) {
    setBusy(true);
    try {
      await call(`/organizations/${selected}/members/${userId}`, 'PATCH', { role });
      await loadMembers(selected);
      setNotice('Role updated.');
    } catch (err) {
      setNotice(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function removeMember(userId) {
    setBusy(true);
    try {
      await call(`/organizations/${selected}/members/${userId}`, 'DELETE');
      await loadMembers(selected);
      setNotice('Member removed.');
    } catch (err) {
      setNotice(err.message);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    refresh()
      .catch((e) => setNotice(e.message))
      .finally(() => setLoading(false));
  }, [token]);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await call(editing ? `/organizations/${editing}` : '/organizations', editing ? 'PATCH' : 'POST', form);
      await refresh();
      setForm(blank);
      setEditing('');
      setOrgModalOpen(false);
      setNotice('Organization saved.');
    } catch (err) {
      setNotice(err.message);
    } finally {
      setBusy(false);
    }
  }

  function startEdit(x) {
    setEditing(x.id);
    setForm({ name: x.name, businessType: x.business_type, city: x.city, description: x.description || '' });
    setOrgModalOpen(true);
    setNotice('');
  }

  const field = (key, label, required = true) => (
    <label>
      <span>{label}</span>
      <input
        required={required}
        maxLength={key === 'description' ? 1000 : 100}
        value={form[key]}
        onChange={(e) => setForm({ ...form, [key]: e.target.value })}
      />
    </label>
  );

  return (
    <DashboardShell
      section="business"
      title={tr("Business")}
      description={tr("Create organization profiles, invite hiring managers, and publish team kaam.")}
      stats={
        !loading
          ? [
              { label: 'Organizations', value: items.length, note: 'Teams you belong to' },
              {
                label: tr("Owned by you"),
                value: items.filter((x) => x.role === 'owner').length,
                note: 'Full admin access',
              },
              { label: tr("Invitations"), value: invitations.length, note: 'Awaiting your reply' },
            ]
          : null
      }
      chart={
        !loading
          ? {
              title: tr("Your roles"),
              items: ['owner', 'manager', 'viewer'].map((role) => ({
                label: role[0].toUpperCase() + role.slice(1),
                value: items.filter((x) => x.role === role).length,
              })),
            }
          : null
      }
    >
      <div className="section-header-row">
        <p className="activity-empty">
          Publish work as an organization and invite team members using their KaamSang account ID.
        </p>
        <button
          type="button"
          className="button dark small"
          onClick={() => {
            setEditing('');
            setForm(blank);
            setOrgModalOpen(true);
          }}
        >
          <Plus size={15} aria-hidden="true" /> {tr("New organization")}
        </button>
      </div>

      {notice && (
        <p className="notice" role="status">
          {notice}
        </p>
      )}

      {invitations.length > 0 && (
        <section className="activity-section">
          <h3>
            <Mail size={16} aria-hidden="true" /> {tr("Pending invitations")}
          </h3>
          {invitations.map((x) => (
            <div className="activity-row" key={x.id}>
              <div>
                <p className="row-title">{x.organization_name}</p>
                <small>
                  <span className="status-pill status-requested">{x.role} invitation</span>
                </small>
              </div>
              <div className="row-actions">
                <button type="button" className="btn-primary-sm" onClick={() => respond(x.id, 'accepted')}>
                  {tr("Accept")}
                </button>
                <button type="button" onClick={() => respond(x.id, 'declined')}>
                  {tr("Decline")}
                </button>
              </div>
            </div>
          ))}
        </section>
      )}

      <section className="activity-section">
        <h3>
          <Building2 size={16} aria-hidden="true" /> {tr("Your organizations")}
        </h3>
        {loading ? (
          <LoadingState variant="rows" label={tr("Loading…")} />
        ) : items.length === 0 ? (
          <p className="activity-empty">No organizations added yet.</p>
        ) : (
          items.map((x) => (
            <div className="activity-row" key={x.id}>
              <div>
                <p className="row-title">{x.name}</p>
                <small className="row-meta-line">
                  <span className="status-pill status-active">{x.role}</span>
                  <span>
                    {' '}
                    · {x.business_type} · {x.city}
                  </span>
                </small>
              </div>
              {x.role === 'owner' && (
                <div className="row-actions">
                  <button type="button" onClick={() => startEdit(x)}>
                    <Edit3 size={13} aria-hidden="true" /> {tr("Edit")}
                  </button>
                  <button type="button" className="btn-primary-sm" onClick={() => loadMembers(x.id)}>
                    <Users size={13} aria-hidden="true" /> Members
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </section>

      <ModalDialog
        open={Boolean(selected)}
        onClose={() => setSelected('')}
        eyebrow="TEAM"
        title="Organization members"
        className="activity-dialog"
        idPrefix="org-members-modal"
      >
        {selected && (
          <div>
            {members.length === 0 ? (
              <p className="activity-empty">No members yet.</p>
            ) : (
              members.map((m) => (
                <div className="activity-row" key={m.id}>
                  <div>
                    <p className="row-title">
                      {m.name} {m.user_code && <span className="code-inline-pill">{m.user_code}</span>}
                    </p>
                    <small>
                      <span className="status-pill status-active">{m.role}</span> · {m.status}
                    </small>
                  </div>
                  <div className="row-actions">
                    {m.status === 'active' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => changeRole(m.user_id, m.role === 'manager' ? 'viewer' : 'manager')}
                      >
                        Make {m.role === 'manager' ? 'viewer' : 'manager'}
                      </button>
                    )}
                    <button type="button" disabled={busy} onClick={() => removeMember(m.user_id)}>
                      Remove
                    </button>
                  </div>
                </div>
              ))
            )}

            <form className="manage-form" onSubmit={invite}>
              <h2>Invite a team member</h2>
              <label>
                <span>Member Code, Name, or Account ID</span>
                <input
                  required
                  maxLength={100}
                  placeholder="Search by name or KS code (e.g. KS9880668)"
                  value={inviteId}
                  onChange={(e) => setInviteId(e.target.value)}
                />
              </label>
              {memberHits.length > 0 && (
                <div className="member-suggest-list" role="listbox" aria-label="Matching members">
                  {memberHits.map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      className="member-suggest-btn"
                      onClick={() => {
                        setInviteId(u.user_code || u.id);
                        setMemberHits([]);
                      }}
                    >
                      <Search size={13} aria-hidden="true" />
                      <strong>{u.name}</strong>
                      {u.user_code && <span>{u.user_code}</span>}
                      {u.city && <small>{u.city}</small>}
                    </button>
                  ))}
                </div>
              )}
              <Select
                showLabel
                label="Role"
                value={inviteRole}
                onChange={setInviteRole}
                options={[
                  { value: 'manager', label: 'Hiring manager' },
                  { value: 'viewer', label: 'Read-only viewer' },
                ]}
              />
              <button className="button dark small" disabled={busy} type="submit">
                Send invitation
              </button>
            </form>
          </div>
        )}
      </ModalDialog>

      <ModalDialog
        open={orgModalOpen}
        onClose={() => {
          setOrgModalOpen(false);
          setEditing('');
          setForm(blank);
        }}
        eyebrow="ORGANIZATION"
        title={editing ? 'Edit organization' : 'Add organization'}
        idPrefix="org-form-modal"
      >
        <form onSubmit={submit}>
          {field('name', 'Organization name')}
          {field('businessType', 'Business type')}
          {field('city', tr("City"))}
          {field('description', tr("Description"), false)}
          <button className="button dark" disabled={busy} type="submit">
            {busy ? tr("Saving…") : 'Save organization'}
          </button>
        </form>
      </ModalDialog>
    </DashboardShell>
  );
}
