import { handleLocalApiFallback } from './localFallback';

const TOKEN_KEY = 'kaamproof_session_token';

const listeners = new Set<() => void>();

export function subscribeWorkspaceRefresh(cb: () => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function notifyWorkspaceChanged(): void {
  for (const cb of listeners) {
    cb();
  }
}

export function getStoredToken(): string | null {
  try {
    return window.localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) {
      window.localStorage.setItem(TOKEN_KEY, token);
    } else {
      window.localStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // Ignore storage quota / blocked storage errors (cookie auth still works)
  }
}

function isMissingBackendResponse(res: Response, isJson: boolean): boolean {
  // Static-only hosts return either an HTML/text 404/405 OR an HTML 200 (SPA _redirects fallback)
  if (!isJson && (res.status === 404 || res.status === 405 || res.status === 200 || res.status === 502 || res.status === 503)) {
    return true;
  }
  return false;
}

export async function apiRequest<T>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
  } = {},
): Promise<T> {
  const token = getStoredToken();
  const method = options.method || (options.body !== undefined ? 'POST' : 'GET');
  const headers: Record<string, string> = {};
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  let res: Response;
  try {
    res = await fetch(path, {
      method,
      headers,
      credentials: 'same-origin',
      ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
    });
  } catch {
    // If server is unreachable (static preview or offline), handle cleanly via local store
    return handleLocalApiFallback<T>(path, method, options.body, token);
  }

  const contentType = res.headers.get('content-type') || '';
  const isJson = contentType.includes('application/json');

  // Static-only deploy (HTML 404 or SPA index.html 200 returned for /api/*)
  if (isMissingBackendResponse(res, isJson)) {
    return handleLocalApiFallback<T>(path, method, options.body, token);
  }

  const data = isJson ? await res.json().catch(() => ({})) : {};

  if (!res.ok) {
    const errMsg =
      typeof data === 'object' && data !== null && 'error' in data
        ? String((data as { error?: unknown }).error)
        : `Request failed (${res.status})`;
    const err = new Error(errMsg) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }

  return data as T;
}
