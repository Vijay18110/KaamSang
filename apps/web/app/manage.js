'use client';
import { apiFetch, friendlyError } from './auth-client';
import { useEffect, useState } from 'react';
import Select from './select';
import DashboardShell from './dashboard-shell';
import ModalDialog from './ui-dialog';
import { BriefcaseBusiness, Edit3, MapPin, PauseCircle, PlayCircle, Sparkles } from 'lucide-react';

const base = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

export default function Manage({ token }) {
  const [listings, setListings] = useState([]);
  const [posts, setPosts] = useState([]);
  const [edit, setEdit] = useState(null);
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState('all');

  async function call(path, method = 'GET', body) {
    const res = await apiFetch(base + path, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const data = res.status === 204 ? {} : await res.json();
    if (!res.ok) throw Error(data.error || 'Request failed');
    return data;
  }

  async function refresh() {
    const [skills, work] = await Promise.all([call('/me/listings'), call('/me/work-posts')]);
    setListings(skills.data || []);
    setPosts(work.data || []);
  }

  useEffect(() => {
    refresh()
      .catch((e) => setNotice(friendlyError(e)))
      .finally(() => setLoading(false));
  }, [token]);

  async function update(type, id, body) {
    setBusy(true);
    try {
      await call(`/${type === 'listing' ? 'listings' : 'work-posts'}/${id}`, 'PATCH', body);
      await refresh();
      setEdit(null);
      setNotice('Changes saved.');
    } catch (e) {
      setNotice(friendlyError(e));
    } finally {
      setBusy(false);
    }
  }

  function save(e) {
    e.preventDefault();
    const { type, item } = edit;
    let selected = null;
    try {
      selected = JSON.parse(localStorage.getItem('ks-area') || 'null');
    } catch {}
    const common = {
      title: item.title,
      category: item.category,
      city: item.city,
      locality: item.locality,
      description: item.description,
      ...(item.useMapPin && Number.isFinite(selected?.lat) && Number.isFinite(selected?.lng)
        ? { location: { lat: selected.lat, lng: selected.lng } }
        : {}),
    };
    update(
      type,
      item.id,
      type === 'listing'
        ? {
            ...common,
            serviceAreas: (item.service_areas || []).map((x) => x.trim()).filter(Boolean),
            rate: Number(item.rate),
            rateType: item.rate_type,
          }
        : { ...common, budget: Number(item.budget) }
    );
  }

  const field = (key, label, type = 'text') => (
    <label>
      <span>{label}</span>
      <input
        required
        type={type}
        min={type === 'number' ? 0 : undefined}
        step={type === 'number' ? 'any' : undefined}
        value={edit.item[key] ?? ''}
        onChange={(e) => setEdit({ ...edit, item: { ...edit.item, [key]: e.target.value } })}
      />
    </label>
  );

  return (
    <DashboardShell
      section="posts"
      title="My Posts"
      description="Manage your published skills, open jobs, pricing, and availability."
      stats={
        !loading
          ? [
              { label: 'Skills', value: listings.length },
              { label: 'Jobs', value: posts.length },
              { label: 'Live', value: posts.filter((x) => x.status === 'published').length },
            ]
          : null
      }
    >
      {notice && (
        <p role="status" className="notice">
          {notice}
        </p>
      )}

      <div className="segmented-tabs" role="tablist" aria-label="Filter posts">
        {[
          ['all', 'All', listings.length + posts.length],
          ['skills', 'My skills', listings.length],
          ['jobs', 'My jobs', posts.length],
        ].map(([key, label, count]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            className={tab === key ? 'is-active' : ''}
            onClick={() => setTab(key)}
          >
            <span>{label}</span>
            <em>{count}</em>
          </button>
        ))}
      </div>

      {loading ? (
        <p className="activity-empty">Loading your posts…</p>
      ) : (
        <>
          {(tab === 'all' || tab === 'skills') && (
            <section className="activity-section">
              <h3>
                <Sparkles size={16} aria-hidden="true" /> My skills
              </h3>
              {listings.length === 0 ? (
                <p className="activity-empty">You have not added a skill yet.</p>
              ) : (
                <div className="modern-mini-grid">
                  {listings.map((x) => (
                    <article className="mini-card" key={x.id}>
                      <div className="mini-card-head">
                        <span className="tag">{x.category}</span>
                        <span className={`status-pill status-${x.status || 'active'}`}>
                          {x.status || 'active'}
                        </span>
                      </div>
                      <h3>{x.title}</h3>
                      <small>
                        <MapPin size={12} aria-hidden="true" /> {x.locality ? `${x.locality}, ` : ''}
                        {x.city}
                      </small>
                      <strong>
                        ₹{x.rate} <small>/ {x.rate_type}</small>
                      </strong>
                      <div className="row-actions">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => setEdit({ type: 'listing', item: { ...x } })}
                        >
                          <Edit3 size={13} aria-hidden="true" /> Edit
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            update('listing', x.id, { status: x.status === 'paused' ? 'active' : 'paused' })
                          }
                        >
                          {x.status === 'paused' ? (
                            <>
                              <PlayCircle size={13} aria-hidden="true" /> Resume
                            </>
                          ) : (
                            <>
                              <PauseCircle size={13} aria-hidden="true" /> Pause
                            </>
                          )}
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}

          {(tab === 'all' || tab === 'jobs') && (
            <section className="activity-section">
              <h3>
                <BriefcaseBusiness size={16} aria-hidden="true" /> My work posts
              </h3>
              {posts.length === 0 ? (
                <p className="activity-empty">You have not posted work yet.</p>
              ) : (
                <div className="modern-mini-grid">
                  {posts.map((x) => (
                    <article className="mini-card" key={x.id}>
                      <div className="mini-card-head">
                        <span className="tag">{x.category}</span>
                        <span className={`status-pill status-${x.status}`}>{x.status}</span>
                      </div>
                      <h3>{x.title}</h3>
                      <small>
                        <MapPin size={12} aria-hidden="true" /> {x.locality ? `${x.locality}, ` : ''}
                        {x.city}
                      </small>
                      <strong>
                        ₹{x.budget} <small>/ {x.work_type}</small>
                      </strong>
                      {x.can_manage && (
                        <div className="row-actions">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setEdit({ type: 'post', item: { ...x } })}
                          >
                            <Edit3 size={13} aria-hidden="true" /> Edit
                          </button>
                          {x.status === 'published' ? (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => update('post', x.id, { status: 'closed' })}
                            >
                              Close
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => update('post', x.id, { status: 'published' })}
                            >
                              Reopen
                            </button>
                          )}
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}
        </>
      )}

      <ModalDialog
        open={Boolean(edit)}
        onClose={() => setEdit(null)}
        eyebrow="UPDATE"
        title={edit?.type === 'listing' ? 'Edit skill listing' : 'Edit work post'}
        className="wide-form-dialog"
        idPrefix="edit-post-modal"
      >
        {edit && (
          <form className="wide-form-grid" onSubmit={save}>
            {field('title', 'Title')}
            {field('category', 'Category')}
            {field('city', 'City')}
            {field('locality', 'Locality or village')}
            {field(
              edit.type === 'listing' ? 'rate' : 'budget',
              edit.type === 'listing' ? 'Rate in ₹' : 'Budget in ₹',
              'number'
            )}
            {edit.type === 'listing' && (
              <Select
                showLabel
                label="Rate type"
                value={edit.item.rate_type}
                onChange={(value) => setEdit({ ...edit, item: { ...edit.item, rate_type: value } })}
                options={['hour', 'day', 'project', 'month'].map((x) => ({
                  value: x,
                  label: `Per ${x}`,
                }))}
              />
            )}
            {edit.type === 'listing' && (
              <label className="span-full">
                <span>Other service areas (comma separated)</span>
                <input
                  value={(edit.item.service_areas || []).join(',')}
                  onChange={(e) =>
                    setEdit({ ...edit, item: { ...edit.item, service_areas: e.target.value.split(',') } })
                  }
                />
              </label>
            )}
            <label className="span-full">
              <span>Description</span>
              <textarea
                required
                rows={2}
                value={edit.item.description ?? ''}
                onChange={(e) => setEdit({ ...edit, item: { ...edit.item, description: e.target.value } })}
              />
            </label>
            <label className="booking-toggle span-full">
              <input
                type="checkbox"
                checked={edit.item.useMapPin === true}
                onChange={(e) =>
                  setEdit({ ...edit, item: { ...edit.item, useMapPin: e.target.checked } })
                }
              />
              <span>Update location with my selected marketplace map pin</span>
            </label>
            <div className="card-actions span-full">
              <button className="button dark small" disabled={busy} type="submit">
                {busy ? 'Saving…' : 'Save changes'}
              </button>
              <button type="button" onClick={() => setEdit(null)}>
                Cancel
              </button>
            </div>
          </form>
        )}
      </ModalDialog>
    </DashboardShell>
  );
}
