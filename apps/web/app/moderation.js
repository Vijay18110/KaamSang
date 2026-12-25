'use client';
import LoadingState from './loading-state';
import { useLanguage } from './language';
import { apiFetch, friendlyError } from './auth-client';
import { useEffect, useState } from 'react';
import Select from './select';
import ModalDialog from './ui-dialog';

const base = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

export default function Moderation({ token, onClose }) {
  const { tr } = useLanguage();
  const [reports, setReports] = useState([]);
  const [status, setStatus] = useState('open');
  const [notice, setNotice] = useState('');
  const [target, setTarget] = useState(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  async function call(path, method = 'GET', body) {
    const response = await apiFetch(base + path, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const result = await response.json();
    if (!response.ok) throw Error(result.error || 'Request failed');
    return result;
  }

  useEffect(() => {
    let active = true;
    setLoading(true);
    call(`/admin/reports?status=${status}`)
      .then((r) => {
        if (active) {
          setReports(r.data);
          setNotice('');
        }
      })
      .catch((e) => {
        if (active) setNotice(friendlyError(e));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [status, token]);

  async function resolve(event) {
    event.preventDefault();
    setBusy(true);
    try {
      await call(`/admin/reports/${target.id}/resolve`, 'POST', { status: target.action, note, hideTarget: !!target.hide });
      setReports((items) => items.filter((item) => item.id !== target.id));
      setTarget(null);
      setNote('');
      setNotice('Report updated and recorded in the audit log.');
    } catch (e) {
      setNotice(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <ModalDialog
      open
      onClose={onClose}
      eyebrow="ADMINISTRATION"
      title="Report queue"
      className="activity-dialog"
      idPrefix="moderation"
    >
      <div className="moderation-controls">
        <Select
          showLabel
          label="Report status"
          value={status}
          onChange={(value) => {
            setStatus(value);
            setTarget(null);
          }}
          options={[
            { value: 'open', label: 'Open' },
            { value: 'resolved', label: 'Resolved' },
            { value: 'dismissed', label: 'Dismissed' },
          ]}
        />
      </div>

      {notice && (
        <p className="notice" role="status">
          {notice}
        </p>
      )}

      {loading ? (
        <LoadingState />
      ) : reports.length === 0 ? (
        <p className="activity-empty">No reports in this queue.</p>
      ) : (
        <div className="activity-list">
          {reports.map((report) => (
            <div className="activity-row" key={report.id}>
              <div>
                <p className="row-title">
                  {report.target_type.replaceAll('_', ' ')} · <code>{report.target_id}</code>
                </p>
                <small>{report.reason}</small>
                <small>
                  {new Date(report.created_at).toLocaleString()}
                  {report.resolution_note ? ` · ${report.resolution_note}` : ''}
                </small>
              </div>
              {status === 'open' && (
                <div className="row-actions">
                  <button
                    type="button"
                    className="btn-primary-sm"
                    onClick={() => {
                      setTarget({ id: report.id, action: 'resolved', type:report.target_type });
                      setNote('');
                    }}
                  >
                    Resolve
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTarget({ id: report.id, action: 'dismissed' });
                      setNote('');
                    }}
                  >
                    {tr("Dismiss")}
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {target && (
        <form className="manage-form" onSubmit={resolve}>
          {target.action === 'resolved' && ['listing','work_post','review'].includes(target.type) && (
            <label><input type="checkbox" checked={!!target.hide}
              onChange={event=>setTarget({...target,hide:event.target.checked})} />
              Hide this {target.type.replace('_',' ')} from public view
            </label>
          )}
          <h2>{target.action === 'resolved' ? 'Resolve' : tr("Dismiss")} report</h2>
          <p className="activity-empty">Record the reason for this moderation decision.</p>
          <label>
            <span>Decision note</span>
            <input autoFocus required maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} />
          </label>
          <div className="card-actions">
            <button className="button dark small" disabled={busy} type="submit">
              Save decision
            </button>
            <button type="button" onClick={() => setTarget(null)}>
              {tr("Cancel")}
            </button>
          </div>
        </form>
      )}
    </ModalDialog>
  );
}
