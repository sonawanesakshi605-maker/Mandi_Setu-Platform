const RAW_BACKEND = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/+$/, '');
const API_BASE = RAW_BACKEND ? `${RAW_BACKEND}/api` : '/api';
const inFlightGets = new Map<string, Promise<unknown>>();

export function getStoredToken(): string | null {
  return localStorage.getItem('mandisetu_token');
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new Error('You appear to be offline. Please check your internet connection.');
  }

  const method = (options.method || 'GET').toUpperCase();
  const isGet = method === 'GET' && !options.body;
  if (isGet && inFlightGets.has(path)) {
    return inFlightGets.get(path) as Promise<T>;
  }

  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined)
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 12000);

  const reqPromise = (async () => {
    try {
      const res = await fetch(`${API_BASE}${path}`, {
        ...options,
        headers,
        signal: options.signal || controller.signal
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || data.error || `Request failed (${res.status})`);
      }
      return data as T;
    } catch (err) {
      if ((err as Error).name === 'AbortError') {
        throw new Error('Request timed out. Please try again.');
      }
      throw err;
    } finally {
      clearTimeout(timeoutId);
      if (isGet) {
        inFlightGets.delete(path);
      }
    }
  })();

  if (isGet) {
    inFlightGets.set(path, reqPromise);
  }
  return reqPromise;
}
