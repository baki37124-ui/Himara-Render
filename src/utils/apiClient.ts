/**
 * Gestionnaire de connexion permanente au serveur de production Himara
 * (Web, PWA et APK Capacitor Android).
 * - URL API HTTPS configurable sans reconstruire l'application
 * - Détection réseau + heartbeat /api/health + reconnexion automatique
 */

const CUSTOM_API_BASE_KEY = 'himara_custom_api_base_url';

export type ServerConnectionStatus =
  | 'online'
  | 'reconnecting'
  | 'offline_network'
  | 'server_unreachable';

export interface ServerConnectionSnapshot {
  status: ServerConnectionStatus;
  apiBaseUrl: string;
  lastConnectedAt: number | null;
  lastError: string;
  consecutiveFailures: number;
}

const listeners = new Set<(snap: ServerConnectionSnapshot) => void>();

function normalizeCandidateApiBase(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    const isLocalHost =
      parsed.hostname === 'localhost' ||
      parsed.hostname === '127.0.0.1' ||
      parsed.hostname === '10.0.2.2';
    if (parsed.protocol === 'https:' || (isLocalHost && parsed.protocol === 'http:')) {
      return parsed.origin;
    }
  } catch {
    // URL invalide ignorée
  }
  return '';
}

function readEnvApiBase(): string {
  try {
    const envObj = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
    const raw = (envObj?.VITE_API_BASE_URL || '').trim();
    return normalizeCandidateApiBase(raw);
  } catch {
    return '';
  }
}

export function getApiBaseUrl(): string {
  if (typeof window !== 'undefined') {
    try {
      const saved = window.localStorage.getItem(CUSTOM_API_BASE_KEY) || '';
      const normalized = normalizeCandidateApiBase(saved);
      if (normalized) return normalized;
    } catch {
      // Ignore storage access failure
    }
  }
  return readEnvApiBase();
}

export function hasCustomApiBaseUrl(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return Boolean(normalizeCandidateApiBase(window.localStorage.getItem(CUSTOM_API_BASE_KEY) || ''));
  } catch {
    return false;
  }
}

export function validateHttpsServerUrl(raw: string): { ok: true; origin: string } | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: true, origin: '' };
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: 'Adresse serveur invalide. Exemple : https://himara-render.onrender.com' };
  }
  const isLocalHost =
    parsed.hostname === 'localhost' ||
    parsed.hostname === '127.0.0.1' ||
    parsed.hostname === '10.0.2.2';
  if (parsed.protocol !== 'https:' && !(isLocalHost && parsed.protocol === 'http:')) {
    return {
      ok: false,
      error: 'Sécurité HTTPS obligatoire : utilisez https:// (HTTP non chiffré refusé hors localhost).',
    };
  }
  return { ok: true, origin: parsed.origin };
}

let currentSnapshot: ServerConnectionSnapshot = {
  status: typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline_network' : 'online',
  apiBaseUrl: getApiBaseUrl(),
  lastConnectedAt: null,
  lastError: '',
  consecutiveFailures: 0,
};

function emitSnapshot() {
  const copy = { ...currentSnapshot };
  listeners.forEach((cb) => {
    try {
      cb(copy);
    } catch {
      // ignore listener errors
    }
  });
}

export function getConnectionSnapshot(): ServerConnectionSnapshot {
  return { ...currentSnapshot };
}

export function subscribeConnectionState(
  cb: (snap: ServerConnectionSnapshot) => void
): () => void {
  listeners.add(cb);
  cb({ ...currentSnapshot });
  return () => {
    listeners.delete(cb);
  };
}

export function setApiBaseUrl(rawUrl: string): { ok: true; origin: string } | { ok: false; error: string } {
  const checked = validateHttpsServerUrl(rawUrl);
  if (!checked.ok) return checked;
  if (typeof window !== 'undefined') {
    try {
      if (checked.origin) {
        window.localStorage.setItem(CUSTOM_API_BASE_KEY, checked.origin);
      } else {
        window.localStorage.removeItem(CUSTOM_API_BASE_KEY);
      }
    } catch {
      // ignore storage errors
    }
  }
  currentSnapshot = {
    ...currentSnapshot,
    apiBaseUrl: getApiBaseUrl(),
    status: 'reconnecting',
    lastError: '',
  };
  emitSnapshot();
  return checked;
}

export function resolveApiUrl(input: string): string {
  const clean = input.trim();
  if (!clean) return clean;
  if (/^https?:\/\//i.test(clean)) return clean;
  const base = getApiBaseUrl();
  if (!base) return clean;
  if (clean.startsWith('/')) return `${base}${clean}`;
  return `${base}/${clean}`;
}

export function getFetchCredentialsMode(): RequestCredentials {
  const base = getApiBaseUrl();
  if (!base) return 'same-origin';
  if (typeof window !== 'undefined' && window.location?.origin === base) {
    return 'same-origin';
  }
  return 'include';
}

export function reportApiSuccess() {
  const wasDisconnected = currentSnapshot.status !== 'online';
  currentSnapshot = {
    ...currentSnapshot,
    apiBaseUrl: getApiBaseUrl(),
    status: 'online',
    lastConnectedAt: Date.now(),
    lastError: '',
    consecutiveFailures: 0,
  };
  if (wasDisconnected || currentSnapshot.consecutiveFailures === 0) {
    emitSnapshot();
  }
}

export function reportApiFailure(reason?: string) {
  const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
  const failures = currentSnapshot.consecutiveFailures + 1;
  currentSnapshot = {
    ...currentSnapshot,
    apiBaseUrl: getApiBaseUrl(),
    status: offline ? 'offline_network' : failures >= 2 ? 'server_unreachable' : 'reconnecting',
    lastError:
      reason ||
      (offline
        ? 'Connexion Internet coupée sur votre appareil.'
        : 'Serveur de production temporairement inaccessible.'),
    consecutiveFailures: failures,
  };
  emitSnapshot();
}

export async function pingServerHealth(timeoutMs = 8000): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    reportApiFailure('Appareil hors ligne.');
    return false;
  }
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer =
    controller && timeoutMs > 0 ? window.setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    const resp = await fetch(resolveApiUrl('/api/health'), {
      method: 'GET',
      credentials: getFetchCredentialsMode(),
      cache: 'no-store',
      headers: { Accept: 'application/json' },
      signal: controller?.signal,
    });
    if (timer !== null) window.clearTimeout(timer);
    if (!resp.ok) {
      reportApiFailure(`Serveur indisponible (code ${resp.status}).`);
      return false;
    }
    const text = (await resp.text()).trim();
    if (!text || text.startsWith('<')) {
      reportApiFailure('Le serveur a répondu en mode statique sans API active.');
      return false;
    }
    reportApiSuccess();
    return true;
  } catch {
    if (timer !== null) window.clearTimeout(timer);
    reportApiFailure('Impossible de joindre le serveur Himara.');
    return false;
  }
}
