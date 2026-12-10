import { App as CapApp } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { Network } from '@capacitor/network';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';
import { openUrl } from '@tauri-apps/plugin-opener';
import { isCapacitorNative, isTauriRuntime } from './apiConfig';

let bridgeInitialized = false;

export async function openExternalUrl(url: string): Promise<void> {
  if (!url || !/^https?:\/\//i.test(url)) return;

  if (isCapacitorNative()) {
    try {
      await Browser.open({ url, presentationStyle: 'popover' });
      return;
    } catch {}
  }

  if (isTauriRuntime()) {
    try {
      await openUrl(url);
      return;
    } catch {}
  }

  window.open(url, '_blank', 'noopener,noreferrer');
}

export async function initNativeBridge(): Promise<void> {
  if (bridgeInitialized || typeof window === 'undefined') return;
  bridgeInitialized = true;

  // Intercept external _blank links in native WebViews so users open external URLs in system browser
  if (isCapacitorNative() || isTauriRuntime()) {
    document.addEventListener('click', (e) => {
      const anchor = (e.target as HTMLElement | null)?.closest?.('a[href]');
      if (!anchor) return;
      const href = anchor.getAttribute('href') || '';
      const target = anchor.getAttribute('target');
      if (/^https?:\/\//i.test(href) && target === '_blank') {
        e.preventDefault();
        openExternalUrl(href);
      }
    });
  }

  if (!isCapacitorNative()) return;

  // Configure Android status bar appearance & hide splash after mount
  try {
    await StatusBar.setStyle({ style: Style.Dark });
    await StatusBar.setBackgroundColor({ color: '#000000' });
  } catch {}

  try {
    await SplashScreen.hide();
  } catch {}

  // Synchronize native Android ConnectivityManager network events with OnlineStatusBanner
  try {
    const initialStatus = await Network.getStatus();
    if (!initialStatus.connected) {
      window.dispatchEvent(new Event('offline'));
    }
    Network.addListener('networkStatusChange', (status) => {
      window.dispatchEvent(new Event(status.connected ? 'online' : 'offline'));
    });
  } catch {}

  // Handle Android hardware Back button intelligently across modals, routes, and app root
  try {
    CapApp.addListener('backButton', ({ canGoBack }) => {
      const backEvent = new CustomEvent('vibe_hardware_back', { cancelable: true });
      const notCancelled = window.dispatchEvent(backEvent);
      if (!notCancelled) {
        return;
      }

      const path = window.location.pathname;
      const isRootRoute = path === '/' || path === '/home' || path === '/auth';
      if (canGoBack && !isRootRoute) {
        window.history.back();
      } else {
        CapApp.minimizeApp().catch(() => {
          CapApp.exitApp().catch(() => {});
        });
      }
    });
  } catch {}
}
