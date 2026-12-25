import { trackedFetch } from './request-progress.mjs';
const base = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';
let refreshing;

export function saveSession(data) {
  localStorage.setItem('ks-token', data.accessToken);
  localStorage.setItem('ks-refresh', data.refreshToken);
  window.dispatchEvent(new Event('ks-session'));
}

export function clearSession() {
  localStorage.removeItem('ks-token');
  localStorage.removeItem('ks-refresh');
  window.dispatchEvent(new Event('ks-session'));
}

export function friendlyError(err, fallback = 'Something went wrong. Please try again.') {
  const msg = String(err?.message || err || '').trim();
  if (!msg) return fallback;
  if (/failed to fetch|networkerror|load failed|err_connection_refused|fetch/i.test(msg)) {
    return 'Cannot connect to the KaamSang API server. Start the backend server and try again.';
  }
  return msg;
}

async function renew(failedToken) {
  if (!refreshing) {
    refreshing = (async () => {
      const rotate = async () => {
        if (localStorage.getItem('ks-token') !== failedToken) return !!localStorage.getItem('ks-token');
        const refreshToken = localStorage.getItem('ks-refresh');
        if (!refreshToken) {
          clearSession();
          return false;
        }
        const response = await trackedFetch(base + '/auth/refresh', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken }),
        });
        if (response.status === 401) {
          clearSession();
          return false;
        }
        if (!response.ok) throw Error('Could not refresh session');
        saveSession(await response.json());
        return true;
      };
      return navigator.locks ? navigator.locks.request('kaamsang-refresh', rotate) : rotate();
    })().finally(() => {
      refreshing = null;
    });
  }
  return refreshing;
}

export async function apiFetch(url, options = {}) {
  const headers = new Headers(options.headers || {});
  const isAuth = headers.has('Authorization');
  if (isAuth) {
    const current = localStorage.getItem('ks-token');
    if (current) headers.set('Authorization', 'Bearer ' + current);
  }
  const failedToken = isAuth ? headers.get('Authorization')?.replace(/^Bearer /, '') : null;
  let result = await trackedFetch(url, { ...options, headers });
  if (result.status === 401 && isAuth && (await renew(failedToken))) {
    headers.set('Authorization', 'Bearer ' + localStorage.getItem('ks-token'));
    result = await trackedFetch(url, { ...options, headers });
  }
  return result;
}

export async function readJsonResponse(res, fallbackMessage = 'Request failed') {
  const raw = await res.text();
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    const clean = raw.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    if (/Cannot\s+(GET|POST|PUT|PATCH|DELETE)\s+\/api\/v1\/payments/i.test(clean)) {
      throw Error(
        'Payment endpoint not active on the running API server (HTTP 404). Restart @kaamsang/api with your updated code and MONGODB_URI.'
      );
    }
    throw Error(clean.slice(0, 180) || `${fallbackMessage} (HTTP ${res.status})`);
  }
}
