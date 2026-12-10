import React, { useEffect, useState } from 'react';
import { Download, RefreshCw, X, Share2, MonitorSmartphone } from 'lucide-react';
import {
  applyWaitingUpdate,
  canShowWebInstallUi,
  getDeferredInstallPrompt,
  hasUpdateReady,
  isIosSafari,
  subscribePwaState,
  triggerInstallPrompt,
} from '../utils/pwa';

export const InstallPromptBanner: React.FC = () => {
  const [, setTick] = useState(0);
  const [dismissedInstall, setDismissedInstall] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem('vibe_install_banner_dismissed') === '1';
    } catch {
      return false;
    }
  });
  const [showManualSteps, setShowManualSteps] = useState(false);

  useEffect(() => {
    return subscribePwaState(() => setTick((t) => t + 1));
  }, []);

  const updateAvailable = hasUpdateReady();
  const promptReady = Boolean(getDeferredInstallPrompt());
  const ios = isIosSafari();
  const showInstallPrompt = canShowWebInstallUi() && !dismissedInstall && (promptReady || ios);

  if (!updateAvailable && !showInstallPrompt) {
    return null;
  }

  const handleDismiss = () => {
    setDismissedInstall(true);
    setShowManualSteps(false);
    try {
      sessionStorage.setItem('vibe_install_banner_dismissed', '1');
    } catch {}
  };

  return (
    <div className="fixed bottom-24 lg:bottom-28 right-3 left-3 sm:left-auto sm:right-5 z-[95] flex flex-col gap-2 items-end pointer-events-none">
      {updateAvailable && (
        <div className="pointer-events-auto w-full sm:w-96 bg-[#181818]/95 backdrop-blur-md border border-[#1ed760]/40 rounded-2xl p-3.5 shadow-2xl flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-bold text-[#1ed760]">App Update Ready</p>
            <p className="text-[11px] text-[#b3b3b3]">
              A newer version of VIBE is ready to apply.
            </p>
          </div>
          <button
            type="button"
            onClick={applyWaitingUpdate}
            className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#1ed760] hover:bg-[#3be477] text-black text-xs font-extrabold transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Update</span>
          </button>
        </div>
      )}

      {showInstallPrompt && (
        <div className="pointer-events-auto w-full sm:w-96 bg-[#181818]/95 backdrop-blur-md border border-white/15 rounded-2xl p-3.5 shadow-2xl space-y-2.5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src="/icons/icon-192.png"
                alt="VIBE"
                className="w-9 h-9 rounded-xl object-cover ring-1 ring-white/15 shrink-0"
              />
              <div className="min-w-0">
                <p className="text-xs font-bold text-white flex items-center gap-1.5">
                  <MonitorSmartphone className="w-3.5 h-3.5 text-[#1ed760]" />
                  <span>Install VIBE App</span>
                </p>
                <p className="text-[11px] text-[#b3b3b3]">
                  Open VIBE in its own standalone window without browser tabs.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleDismiss}
              aria-label="Dismiss install banner"
              className="p-1 text-[#b3b3b3] hover:text-white rounded-full hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {promptReady ? (
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowManualSteps((v) => !v)}
                className="px-3 py-1.5 rounded-full text-[11px] font-semibold text-[#b3b3b3] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                {showManualSteps ? 'Hide steps' : 'How it works'}
              </button>
              <button
                type="button"
                onClick={() => triggerInstallPrompt()}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#1ed760] hover:bg-[#3be477] text-black text-xs font-extrabold transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Install VIBE</span>
              </button>
            </div>
          ) : (
            <div className="bg-white/5 border border-white/10 rounded-xl p-2.5 text-[11px] text-[#d4d4d4] flex items-start gap-2">
              <Share2 className="w-4 h-4 text-[#1ed760] shrink-0 mt-0.5" />
              <span>
                In Safari, tap <strong>Share</strong> then choose <strong>Add to Home Screen</strong> to install VIBE.
              </span>
            </div>
          )}

          {showManualSteps && promptReady && (
            <div className="bg-white/5 border border-white/10 rounded-xl p-2.5 text-[11px] text-[#b3b3b3] space-y-1">
              <p>1. Click <strong>Install VIBE</strong> above (or the install icon in your address bar).</p>
              <p>2. VIBE opens as a dedicated app window on desktop or home screen on mobile.</p>
              <p>3. Requires an active internet connection to stream tracks.</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
