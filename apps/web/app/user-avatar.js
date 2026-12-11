'use client';
import { useEffect, useState } from 'react';

export function initials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

export default function UserAvatar({ name, src, size = 'md', className = '' }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  const image = typeof src === 'string' && /^https?:\/\//i.test(src) && !failed;
  return (
    <span className={`user-avatar user-avatar-${size} ${className}`.trim()} aria-hidden="true">
      {image ? (
        <img src={src} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} />
      ) : (
        <span>{initials(name)}</span>
      )}
    </span>
  );
}
