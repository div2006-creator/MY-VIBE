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
    <div className="fixed bottom-24 lg:bottom-24 right-3 left-3 sm:left-auto sm:right-6 z-[95] flex flex-col gap-2 items-end pointer-events-none">
      {updateAvailable && (
        <div className="pointer-events-auto w-full sm:w-96 bg-[#151411]/96 backdrop-blur-md border border-[#E85D2A]/50 p-3.5 shadow-2xl flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="font-mono-spec text-[11px] font-bold uppercase tracking-wider text-[#E85D2A]">
              Update Ready
            </p>
            <p className="text-[11px] text-[#C8C0B2]">
              A newer VIBE edition is ready to apply.
            </p>
          </div>
          <button
            type="button"
            onClick={applyWaitingUpdate}
            className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#E85D2A] hover:bg-[#F5F0E6] text-[#0E0E0C] text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Update</span>
          </button>
        </div>
      )}

      {showInstallPrompt && (
        <div className="pointer-events-auto w-full sm:w-96 bg-[#151411]/96 backdrop-blur-md border border-[#F5F0E6]/20 p-4 shadow-2xl space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src="/icons/icon-192.png"
                alt="VIBE"
                className="w-9 h-9 object-cover border border-[#F5F0E6]/20 shrink-0"
              />
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#F5F0E6] flex items-center gap-1.5 uppercase tracking-wider">
                  <MonitorSmartphone className="w-3.5 h-3.5 text-[#E85D2A]" />
                  <span>Install VIBE App</span>
                </p>
                <p className="text-[11px] text-[#8A8478]">
                  Launch VIBE standalone without browser navigation.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleDismiss}
              aria-label="Dismiss install banner"
              className="p-1 text-[#8A8478] hover:text-[#F5F0E6] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {promptReady ? (
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowManualSteps((v) => !v)}
                className="px-3 py-1.5 text-[11px] font-mono-spec uppercase tracking-wider text-[#8A8478] hover:text-[#F5F0E6] transition-colors cursor-pointer"
              >
                {showManualSteps ? 'Hide steps' : 'How it works'}
              </button>
              <button
                type="button"
                onClick={() => triggerInstallPrompt()}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-[#E85D2A] hover:bg-[#F5F0E6] text-[#0E0E0C] text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Install VIBE</span>
              </button>
            </div>
          ) : (
            <div className="bg-[#0E0E0C] border border-[#F5F0E6]/12 p-2.5 text-[11px] text-[#C8C0B2] flex items-start gap-2">
              <Share2 className="w-4 h-4 text-[#E85D2A] shrink-0 mt-0.5" />
              <span>
                In Safari, tap <strong>Share</strong> then choose <strong>Add to Home Screen</strong> to install VIBE.
              </span>
            </div>
          )}

          {showManualSteps && promptReady && (
            <div className="bg-[#0E0E0C] border border-[#F5F0E6]/12 p-2.5 text-[11px] text-[#8A8478] space-y-1">
              <p>1. Click <strong>Install VIBE</strong> above (or the browser install icon).</p>
              <p>2. Opens in its own standalone window on desktop and mobile.</p>
              <p>3. Streams online with zero local audio storage.</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
