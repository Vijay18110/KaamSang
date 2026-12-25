'use client';

import { useSyncExternalStore } from 'react';
import { useLanguage } from './language';
import { subscribe, isPending } from './request-progress.mjs';

export function RequestProgress() {
  const busy = useSyncExternalStore(subscribe, isPending, () => false);
  const { tr } = useLanguage();
  return busy ? <div className="ks-request-progress" role="progressbar" aria-label={tr("Loading…")} /> : null;
}

export default function LoadingState({ variant = 'rows', label }) {
  const { tr } = useLanguage();
  const listing = variant === 'listing' || variant === 'detail' || variant === 'posts';
  const count = ['profile','detail'].includes(variant) ? 1 : variant === 'reviews' ? 2 : 3;
  return (
    <div className="ks-pending" data-variant={variant} role="status">
      <span className="sr-only">{label || tr("Loading…")}</span>
      {Array.from({ length: count }, (_, index) => (
        <div className="ks-placeholder" key={index} aria-hidden="true">
          {variant === 'profile' && <i className="ph-cover" />}
          <div className="ph-identity">
            <i className="ph-avatar" />
            <div><i className="ph-name" /><i className="ph-meta" /></div>
            <i className="ph-chip" />
          </div>
          {(listing || variant === 'profile') && (
            <div className="ph-copy">
              <i className="ph-title" /><i /><i className="ph-description" />
            </div>
          )}
          {listing && <div className="ph-rate"><i className="ph-meta" /><i className="ph-name" /></div>}
          {listing && <div className="ph-actions"><i /><i /><i /></div>}
          {variant === 'profile' && <div className="ph-fields"><i /><i /><i /><i /></div>}
          {variant === 'reviews' && <i className="ph-description" />}
        </div>
      ))}
    </div>
  );
}
