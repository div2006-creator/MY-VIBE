export const PRODUCTION_API_URL = 'https://my-vibe-z3pi.onrender.com';

export type AppPlatform = 'android' | 'windows' | 'pwa' | 'web';

declare global {
  interface Window {
    Capacitor?: {
      isNativePlatform?: () => boolean;
      getPlatform?: () => string;
    };
    __TAURI__?: unknown;
    __TAURI_INTERNALS__?: unknown;
  }
}

export function isCapacitorNative(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (window.Capacitor?.isNativePlatform?.()) return true;
  } catch {}
  return window.location.protocol === 'capacitor:';
}

export function isTauriRuntime(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(
    window.__TAURI_INTERNALS__ ||
      window.__TAURI__ ||
      window.location.protocol === 'tauri:' ||
      window.location.hostname === 'tauri.localhost'
  );
}

export function isStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (window.navigator as { standalone?: boolean }).standalone === true
  );
}

export function getPlatformTarget(): AppPlatform {
  if (isCapacitorNative()) return 'android';
  if (isTauriRuntime()) return 'windows';
  if (isStandalonePwa()) return 'pwa';
  return 'web';
}

export function getApiBaseUrl(): string {
  const configured = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim();
  if (configured) {
    return configured.replace(/\/+$/, '');
  }
  if (isCapacitorNative() || isTauriRuntime()) {
    return PRODUCTION_API_URL;
  }
  return '';
}

export function resolveApiUrl(inputUrl: string): string {
  const base = getApiBaseUrl();
  if (!base) return inputUrl;
  if (inputUrl.startsWith('/api')) {
    return `${base}${inputUrl}`;
  }
  return inputUrl;
}

let fetchPatched = false;

/**
 * Ensures relative `/api/...` calls seamlessly target the configured HTTPS backend
 * inside Capacitor (Android) and Tauri (Windows) shells without altering existing components.
 */
export function installApiFetchInterceptor(): void {
  if (fetchPatched || typeof window === 'undefined') return;
  fetchPatched = true;

  const originalFetch = window.fetch.bind(window);
  window.fetch = (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    if (typeof input === 'string' && input.startsWith('/api')) {
      return originalFetch(resolveApiUrl(input), init);
    }
    if (input instanceof URL && input.origin === window.location.origin && input.pathname.startsWith('/api')) {
      return originalFetch(resolveApiUrl(`${input.pathname}${input.search}`), init);
    }
    return originalFetch(input, init);
  };
}
