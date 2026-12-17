const HAPTICS_PREF_KEY = 'himara_haptics_enabled_v1';

export function isHapticsEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const raw = window.localStorage.getItem(HAPTICS_PREF_KEY);
    if (raw === '0' || raw === 'false') return false;
    return true;
  } catch {
    return true;
  }
}

export function setHapticsEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(HAPTICS_PREF_KEY, enabled ? '1' : '0');
  } catch {
    // ignore storage errors
  }
}

export function triggerSubtleHaptic(durationMs = 10): void {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return;
  if (!isHapticsEnabled()) return;
  try {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    if (typeof navigator.vibrate === 'function') {
      navigator.vibrate(durationMs);
    }
  } catch {
    // ignore unsupported vibration API
  }
}
