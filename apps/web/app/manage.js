'use client';
import LoadingState from './loading-state';
import { useLanguage } from './language';
import { SkillFields, skillOptions } from './skill-fields';
import { apiFetch, friendlyError } from './auth-client';
import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import Select from './select';
import DashboardShell from './dashboard-shell';
import ModalDialog from './ui-dialog';
import { FORM_RULES, FormField } from './form-kit';
import Link from 'next/link';
import { ArrowUpRight, BriefcaseBusiness, Edit3, MapPin, PauseCircle, PlayCircle, Plus, Search, Sparkles } from 'lucide-react';

const base = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

export default function Manage({ token }) {
  const { tr } = useLanguage();
  const [listings, setListings] = useState([]);
  const [posts, setPosts] = useState([]);
  const [edit, setEdit] = useState(null);
  const [notice, setNotice] = useState('');
  const [noticeError, setNoticeError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const qNorm = searchQuery.trim().toLowerCase();
  const matchesQuery = (...fields) =>
    !qNorm || fields.some((v) => String(v || '').toLowerCase().includes(qNorm));
  const filteredListings = listings.filter((x) =>
    matchesQuery(x.title, x.category, x.description, x.address, x.locality, x.city, x.pincode, x.status, x.rate_type)
  );
  const filteredPosts = posts.filter((x) =>
    matchesQuery(x.title, x.category, x.description, x.address, x.locality, x.city, x.pincode, x.status, x.work_type)
  );

  const {
    register,
    control,
    reset,
    getValues,
    handleSubmit,
    formState: { errors },
  } = useForm({ mode: 'onChange', reValidateMode: 'onChange' });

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
      .catch((e) => {
        setNoticeError(true);
        setNotice(friendlyError(e));
      })
      .finally(() => setLoading(false));
  }, [token]);

  function startEdit(type, item) {
    setEdit({ type, item });
    reset({
      title: item.title || '',
      category: item.category || '',
      city: item.city || '',
      state: item.state || '',
      country: item.country || 'India',
      pincode: item.pincode || '',
      address: item.address || item.locality || '',
      rateOrBudget: type === 'listing' ? (item.rate ?? '') : (item.budget ?? ''),
      rateType: item.rate_type || 'hour',
      experienceYears: item.experience_years ?? '',
      experienceNote: item.experience_note || '',
      applyBy: item.apply_by || '',
      screeningQuestion: item.screening_question || '',
      tags: (item.tags || []).join(', '), radius: item.service_radius_km ?? '',
      serviceAreas: (item.service_areas || []).join(', '),
      description: item.description || '',
      useMapPin: false,
    });
  }

  async function update(type, id, body) {
    setBusy(true);
    setNoticeError(false);
    try {
      await call(`/${type === 'listing' ? 'listings' : 'work-posts'}/${id}`, 'PATCH', body);
      await refresh();
      setEdit(null);
      setNotice('Changes saved.');
    } catch (e) {
      setNoticeError(true);
      setNotice(friendlyError(e));
    } finally {
      setBusy(false);
    }
  }

  async function savePhoto(id, file) {
    setBusy(true);
    setNoticeError(false);
    try {
      if (file?.size > 5 * 1024 * 1024) throw Error('Choose a photo smaller than 5 MB');
      const response = await apiFetch(base + '/listings/' + id + '/photo', {
        method: file ? 'PUT' : 'DELETE',
        headers: { Authorization: 'Bearer ' + token },
        body: file || undefined,
      });
      if (!response.ok) throw Error((await response.json()).error || 'Photo update failed');
      await refresh();
      setNotice(file ? 'Photo saved.' : 'Photo removed.');
    } catch (error) {
      setNoticeError(true);
      setNotice(friendlyError(error));
    } finally {
      setBusy(false);
    }
  }

  async function save(values) {
    const { type, item } = edit;
    let selected = null;
    try {
      selected = JSON.parse(localStorage.getItem('ks-area') || 'null');
    } catch {}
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
      ...(values.useMapPin && Number.isFinite(selected?.lat) && Number.isFinite(selected?.lng)
        ? { location: { lat: selected.lat, lng: selected.lng } }
        : {}),
    };
    await update(
      type,
      item.id,
      type === 'listing'
        ? {
            ...common,
            ...skillOptions(values),
            serviceAreas: String(values.serviceAreas || '')
              .split(',')
              .map((x) => x.trim())
              .filter(Boolean),
            rate: Number(values.rateOrBudget),
            rateType: values.rateType,
            experienceYears: values.experienceYears === '' ? null : Number(values.experienceYears),
            experienceNote: (values.experienceNote || '').trim(),
          }
        : { ...common, applyBy: values.applyBy, screeningQuestion: values.screeningQuestion, budget: Number(values.rateOrBudget) }
    );
  }

  return (
    <DashboardShell
      section="posts"
      title={tr("My Posts")}
      description={tr("Manage your published skills, open kaam posts, pricing, and availability.")}
      headerAction={
        <div className="dashboard-quick-ctas">
          <Link href="/?action=post" className="button dark small">
            <Plus size={15} aria-hidden="true" />
            {tr("Post a kaam")}
          </Link>
          <Link href="/?action=listing" className="button outline small">
            <Sparkles size={15} aria-hidden="true" />
            {tr("Add skill")}
          </Link>
        </div>
      }
      stats={
        !loading
          ? [
              { label: tr("Skills"), value: listings.length },
              { label: tr("Kaam"), value: posts.length },
              { label: tr("Live"), value: posts.filter((x) => x.status === 'published').length },
            ]
          : null
      }
    >
      {notice && (
        <p role="status" className={`notice ${noticeError ? 'error' : ''}`}>
          {notice}
        </p>
      )}

      <div className="dashboard-search-bar">
        <Search size={16} aria-hidden="true" />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search skills & kaam by title, area, or pincode..."
          aria-label={tr("Search your posts")}
        />
      </div>

      <div className="segmented-tabs" role="tablist" aria-label="Filter posts">
        {[
          ['all', tr("All"), filteredListings.length + filteredPosts.length],
          ['skills', tr("My skills"), filteredListings.length],
          ['kaam', tr("My kaam"), filteredPosts.length],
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
        <LoadingState variant="posts" label={tr("Loading your posts…")} />
      ) : (
        <>
          {(tab === 'all' || tab === 'skills') && (
            <section className="activity-section">
              <h3>
                <Sparkles size={16} aria-hidden="true" /> {tr("My skills")}
              </h3>
              {filteredListings.length === 0 ? (
                <div className="empty-inline-card">
                  <p className="activity-empty">{qNorm ? tr("No matching skills.") : tr("You have not added a skill yet.")}</p>
                  {!qNorm && (
                    <Link href="/?action=listing" className="button outline small">
                      <Sparkles size={14} aria-hidden="true" /> {tr("Add your skill")}
                    </Link>
                  )}
                </div>
              ) : (
                <div className="modern-mini-grid">
                  {filteredListings.map((x) => (
                    <article className="mini-card" key={x.id}>
                      <div className="mini-card-head">
                        <span className="tag">{x.category}</span>
                        <span className={`status-pill status-${x.status || 'active'}`}>
                          {x.status || 'active'}
                        </span>
                      </div>
                      {x.photo_id && x.status !== 'paused' && (
                        <img src={base+'/listings/'+x.id+'/photo?v='+x.photo_id} alt={x.title} style={{width:'100%',maxHeight:180,objectFit:'contain'}} />
                      )}
                      <label className="button outline small">
                        {x.photo_id ? tr("Replace photo") : tr("Add photo")}
                        <input type="file" accept="image/jpeg,image/webp,image/png" className="sr-only" disabled={busy}
                          onChange={e=>{const file=e.target.files[0];e.target.value='';if(file)savePhoto(x.id,file);}}/>
                      </label>
                      {x.photo_id && <button type="button" className="button outline small" disabled={busy}
                        onClick={()=>savePhoto(x.id,null)}>{tr("Remove photo")}</button>}
                      <h3>{x.title}</h3>
                      <small>
                        <MapPin size={12} aria-hidden="true" />{' '}
                        {[x.address || x.locality, x.city, x.pincode].filter(Boolean).join(', ')}
                      </small>
                      <strong>
                        ₹{x.rate} <small>/ {x.rate_type}</small>
                      </strong>
                      <div className="row-actions">
                        <Link href={`/skill/${encodeURIComponent(x.id)}`} className="button outline small" style={{ minBlockSize: '2rem', padding: '0.25rem 0.65rem' }}>
                          {tr("Public page")} <ArrowUpRight size={13} aria-hidden="true" />
                        </Link>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => startEdit('listing', x)}
                        >
                          <Edit3 size={13} aria-hidden="true" /> {tr("Edit")}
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
                              <PlayCircle size={13} aria-hidden="true" /> {tr("Resume")}
                            </>
                          ) : (
                            <>
                              <PauseCircle size={13} aria-hidden="true" /> {tr("Pause")}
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

          {(tab === 'all' || tab === 'kaam') && (
            <section className="activity-section">
              <h3>
                <BriefcaseBusiness size={16} aria-hidden="true" /> {tr("My kaam posts")}
              </h3>
              {filteredPosts.length === 0 ? (
                <div className="empty-inline-card">
                  <p className="activity-empty">{qNorm ? tr("No matching kaam posts.") : tr("You have not posted kaam yet.")}</p>
                  {!qNorm && (
                    <Link href="/?action=post" className="button dark small">
                      <Plus size={14} aria-hidden="true" /> {tr("Post a kaam")}
                    </Link>
                  )}
                </div>
              ) : (
                <div className="modern-mini-grid">
                  {filteredPosts.map((x) => (
                    <article className="mini-card" key={x.id}>
                      <div className="mini-card-head">
                        <span className="tag">{x.category}</span>
                        <span className={`status-pill status-${x.status}`}>{x.status}</span>
                      </div>
                      <h3>{x.title}</h3>
                      <small>
                        <MapPin size={12} aria-hidden="true" />{' '}
                        {[x.address || x.locality, x.city, x.pincode].filter(Boolean).join(', ')}
                      </small>
                      <strong>
                        ₹{x.budget} <small>/ {x.work_type}</small>
                      </strong>
                      {x.can_manage && (
                        <div className="row-actions">
                          <Link href={`/kaam/${encodeURIComponent(x.id)}`} className="button outline small" style={{ minBlockSize: '2rem', padding: '0.25rem 0.65rem' }}>
                            {tr("Public page")} <ArrowUpRight size={13} aria-hidden="true" />
                          </Link>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => startEdit('post', x)}
                          >
                            <Edit3 size={13} aria-hidden="true" /> {tr("Edit")}
                          </button>
                          {x.status === 'published' ? (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => update('post', x.id, { status: 'closed' })}
                            >
                              {tr("Close")}
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => update('post', x.id, { status: 'published' })}
                            >
                              {tr("Reopen")}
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
        title={edit?.type === 'listing' ? tr("Edit skill listing") : tr("Edit kaam post")}
        className="wide-form-dialog"
        idPrefix="edit-post-modal"
      >
        {edit && (
          <form className="wide-form-grid" noValidate onSubmit={handleSubmit(save)}>
            <FormField id="ed-title" label={tr("Title")} required error={errors.title?.message}>
              <input
                id="ed-title"
                aria-invalid={Boolean(errors.title)}
                className={errors.title ? 'is-invalid' : ''}
                {...register('title', FORM_RULES.requiredText(tr("Title"), 100))}
              />
            </FormField>

            <FormField id="ed-category" label={tr("Category")} required error={errors.category?.message}>
              <input
                id="ed-category"
                aria-invalid={Boolean(errors.category)}
                className={errors.category ? 'is-invalid' : ''}
                {...register('category', FORM_RULES.requiredText(tr("Category"), 100))}
              />
            </FormField>

            <FormField id="ed-address" label={tr("Full address / locality")} required error={errors.address?.message} className="span-full">
              <input
                id="ed-address"
                autoComplete="street-address"
                aria-invalid={Boolean(errors.address)}
                className={errors.address ? 'is-invalid' : ''}
                {...register('address', FORM_RULES.requiredText(tr("Address"), 300))}
              />
            </FormField>

            <FormField id="ed-city" label={tr("City / district")} required error={errors.city?.message}>
              <input
                id="ed-city"
                autoComplete="address-level2"
                aria-invalid={Boolean(errors.city)}
                className={errors.city ? 'is-invalid' : ''}
                {...register('city', FORM_RULES.requiredText(tr("City"), 100))}
              />
            </FormField>

            <FormField id="ed-state" label={tr("State")} required error={errors.state?.message}>
              <input
                id="ed-state"
                autoComplete="address-level1"
                aria-invalid={Boolean(errors.state)}
                className={errors.state ? 'is-invalid' : ''}
                {...register('state', FORM_RULES.requiredText(tr("State"), 100))}
              />
            </FormField>

            <FormField id="ed-pincode" label={tr("Pincode")} required error={errors.pincode?.message}>
              <input
                id="ed-pincode"
                type="text"
                inputMode="numeric"
                autoComplete="postal-code"
                aria-invalid={Boolean(errors.pincode)}
                className={errors.pincode ? 'is-invalid' : ''}
                {...register('pincode', FORM_RULES.pincode(() => getValues('country')))}
              />
            </FormField>

            <FormField id="ed-country" label={tr("Country")} required error={errors.country?.message}>
              <input
                id="ed-country"
                autoComplete="country-name"
                aria-invalid={Boolean(errors.country)}
                className={errors.country ? 'is-invalid' : ''}
                {...register('country', FORM_RULES.requiredText(tr("Country"), 100))}
              />
            </FormField>

            <FormField
              id="ed-amount"
              label={edit.type === 'listing' ? tr("Rate in ₹") : tr("Budget in ₹")}
              required
              error={errors.rateOrBudget?.message}
            >
              <input
                id="ed-amount"
                type="number"
                min="0"
                step="any"
                aria-invalid={Boolean(errors.rateOrBudget)}
                className={errors.rateOrBudget ? 'is-invalid' : ''}
                {...register('rateOrBudget', FORM_RULES.amount(edit.type === 'listing' ? tr("Rate") : tr("Budget")))}
              />
            </FormField>

            {edit.type === 'listing' && (
              <>
                <FormField id="ed-ratetype" label={tr("Rate type")} required error={errors.rateType?.message}>
                  <Controller
                    name="rateType"
                    control={control}
                    rules={{ required: 'Rate type is required' }}
                    render={({ field }) => (
                      <Select
                        label={tr("Rate type")}
                        value={field.value}
                        onChange={field.onChange}
                        options={['hour', 'day', 'project', 'month'].map((x) => ({
                          value: x,
                          label: `Per ${x}`,
                        }))}
                      />
                    )}
                  />
                </FormField>

                <FormField id="ed-exp-yrs" label="Your experience (years)" error={errors.experienceYears?.message}>
                  <input
                    id="ed-exp-yrs"
                    type="number"
                    min="0"
                    max="70"
                    step="0.5"
                    aria-invalid={Boolean(errors.experienceYears)}
                    className={errors.experienceYears ? 'is-invalid' : ''}
                    {...register('experienceYears', FORM_RULES.experienceYears(false))}
                  />
                </FormField>

                <FormField id="ed-exp-note" label={tr("Experience highlight (optional)")} error={errors.experienceNote?.message}>
                  <input
                    id="ed-exp-note"
                    aria-invalid={Boolean(errors.experienceNote)}
                    className={errors.experienceNote ? 'is-invalid' : ''}
                    placeholder="e.g. 5 yrs house wiring & inverter setup"
                    {...register('experienceNote', {
                      maxLength: { value: 300, message: 'Keep under 300 characters' },
                    })}
                  />
                </FormField>

                <SkillFields register={register} errors={errors} />
              <FormField id="ed-areas" label="Other service areas (comma separated)" error={errors.serviceAreas?.message} className="span-full">
                  <input id="ed-areas" {...register('serviceAreas')} />
                </FormField>
              </>
            )}

            {edit.type !== 'listing' && (<><FormField id="job-deadline" label={tr("Apply by (India time)")}>
                <input id="job-deadline" type="date" {...register('applyBy')} />
              </FormField>
              <FormField id="job-question" label={tr("Screening question (optional)")} className="span-full">
                <input id="job-question" maxLength={300} placeholder={tr("What similar work have you done?")} {...register('screeningQuestion')} />
              </FormField></>)}
            <FormField id="ed-desc" label={tr("Description")} required error={errors.description?.message} className="span-full">
              <textarea
                id="ed-desc"
                rows={2}
                aria-invalid={Boolean(errors.description)}
                className={errors.description ? 'is-invalid' : ''}
                {...register('description', FORM_RULES.requiredText(tr("Description"), 2000))}
              />
            </FormField>

            <label className="booking-toggle span-full">
              <input type="checkbox" {...register('useMapPin')} />
              <span>Update location with my selected marketplace map pin</span>
            </label>

            <div className="card-actions span-full">
              <button className="button dark small" disabled={busy} type="submit">
                {busy ? tr("Saving…") : tr("Save changes")}
              </button>
              <button type="button" onClick={() => setEdit(null)}>
                {tr("Cancel")}
              </button>
            </div>
          </form>
        )}
      </ModalDialog>
    </DashboardShell>
  );
}
