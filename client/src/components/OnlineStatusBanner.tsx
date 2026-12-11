import React, { useEffect, useState } from 'react';
import { WifiOff, RefreshCw } from 'lucide-react';

export const OnlineStatusBanner: React.FC = () => {
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-3 left-1/2 -translate-x-1/2 z-[120] w-[calc(100%-1.5rem)] max-w-xl bg-[#151411]/96 backdrop-blur-md border border-[#E85D2A]/60 text-[#F5F0E6] px-4 py-3 shadow-2xl flex items-center justify-between gap-3"
    >
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-9 h-9 bg-[#E85D2A]/15 border border-[#E85D2A]/40 flex items-center justify-center shrink-0">
          <WifiOff className="w-4 h-4 text-[#E85D2A]" />
        </div>
        <div className="min-w-0">
          <p className="font-mono-spec text-[11px] font-bold uppercase tracking-wider text-[#E85D2A]">
            Internet Connection Required
          </p>
          <p className="text-[11px] text-[#C8C0B2] truncate sm:whitespace-normal">
            VIBE is an online-only streaming platform. Audio is not stored offline — reconnect to continue listening.
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={() => window.location.reload()}
        className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#F5F0E6]/25 hover:border-[#E85D2A] text-[11px] font-mono-spec uppercase tracking-wider text-[#F5F0E6] transition-colors cursor-pointer"
      >
        <RefreshCw className="w-3 h-3" />
        <span>Retry</span>
      </button>
    </div>
  );
};
