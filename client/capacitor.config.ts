import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.vibe.music',
  appName: 'VIBE',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
    allowNavigation: [
      'my-vibe-z3pi.onrender.com',
      '*.jiosaavn.com',
      '*.saavncdn.com',
      '*.mzstatic.com',
    ],
  },
  android: {
    backgroundColor: '#000000',
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1200,
      launchAutoHide: true,
      backgroundColor: '#000000',
      androidScaleType: 'CENTER_CROP',
      showSpinner: false,
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#000000',
      overlaysWebView: false,
    },
  },
};

export default config;
