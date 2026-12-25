let pending = 0;
const listeners = new Set();

export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function isPending() {
  return pending > 0;
}

export async function trackedFetch(...args) {
  if (++pending === 1) listeners.forEach(notify => notify());
  try {
    return await fetch(...args);
  } finally {
    if (--pending === 0) listeners.forEach(notify => notify());
  }
}
