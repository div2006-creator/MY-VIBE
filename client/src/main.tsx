import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { initSecurityShield } from './utils/securityShield'
import { installApiFetchInterceptor } from './utils/apiConfig'
import { initPwa } from './utils/pwa'
import { initNativeBridge } from './utils/nativeBridge'

// Route relative /api/* calls to configured HTTPS backend inside native shells (Capacitor / Tauri)
installApiFetchInterceptor()

// Register online-only PWA shell and capture browser install prompts
initPwa()

// Initialize native Capacitor integrations (status bar, back button, network monitoring)
initNativeBridge()

// Initialize Anti-Inspection & Tamper Shield
initSecurityShield()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
