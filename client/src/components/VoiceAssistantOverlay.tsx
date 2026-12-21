import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Mic, MicOff, Settings, Sparkles, Volume2, X, Play, ShieldCheck } from 'lucide-react';
import { useVoiceAssistant } from '../voice/VoiceAssistantManager';

export const VoiceAssistantOverlay: React.FC = () => {
  const navigate = useNavigate();
  const {
    settings,
    status,
    permissionState,
    isOverlayOpen,
    showEnablePrompt,
    transcript,
    responseText,
    errorText,
    options,
    triggerAssistant,
    cancelSession,
    closeOverlay,
    enableAndListen,
    selectDisambiguationOption,
  } = useVoiceAssistant();

  useEffect(() => {
    const handleHardwareBack = (e: Event) => {
      if (isOverlayOpen) {
        cancelSession();
        e.preventDefault();
      }
    };
    window.addEventListener('vibe_hardware_back', handleHardwareBack);
    return () => window.removeEventListener('vibe_hardware_back', handleHardwareBack);
  }, [isOverlayOpen, cancelSession]);

  if (!isOverlayOpen) return null;

  return (
    <div className="fixed bottom-24 right-3 left-3 sm:left-auto sm:right-6 sm:w-[400px] z-[85] bg-[#181818]/98 backdrop-blur-xl border border-white/15 rounded-2xl p-4 shadow-[0_24px_60px_rgba(0,0,0,0.85)] text-white select-none">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
        <div className="flex items-center gap-2">
          <div
            className={`w-7 h-7 rounded-full flex items-center justify-center ${
              status === 'listening'
                ? 'bg-[#1ed760] text-black animate-pulse'
                : status === 'processing' || status === 'speaking'
                  ? 'bg-[#1ed760]/20 text-[#1ed760]'
                  : 'bg-white/10 text-[#b3b3b3]'
            }`}
          >
            {settings.enabled ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
          </div>
          <div>
            <p className="text-xs font-extrabold tracking-tight text-white">VIBE Assistant</p>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-[#1ed760]">
              {showEnablePrompt
                ? 'Assistant Disabled'
                : status === 'listening'
                  ? 'Listening (Mic Active)...'
                  : status === 'processing'
                    ? 'Understanding Command...'
                    : status === 'speaking'
                      ? 'Speaking...'
                      : status === 'disambiguation'
                        ? 'Choose Track'
                        : status === 'error'
                          ? 'Voice Notice'
                          : 'Ready'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              closeOverlay();
              navigate('/settings');
            }}
            className="p-1.5 rounded-full text-[#b3b3b3] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            title="Voice Assistant Settings"
          >
            <Settings className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={cancelSession}
            className="p-1.5 rounded-full text-[#b3b3b3] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            title="Close & Stop Microphone"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="pt-3 space-y-3">
        {showEnablePrompt ? (
          <div className="space-y-3">
            <p className="text-xs text-[#b3b3b3] leading-relaxed">
              <strong className="text-white">VIBE Assistant</strong> is OFF by default. Enable it to control playback, search songs, or add tracks to Vibes by voice. Audio is never saved or uploaded.
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={enableAndListen}
                className="flex-1 py-2 rounded-full bg-[#1ed760] hover:bg-[#3be477] text-black text-xs font-extrabold transition-colors cursor-pointer"
              >
                Enable & Listen
              </button>
              <button
                type="button"
                onClick={() => {
                  closeOverlay();
                  navigate('/settings');
                }}
                className="px-3.5 py-2 rounded-full bg-white/10 hover:bg-white/20 text-xs font-semibold text-white transition-colors cursor-pointer"
              >
                Settings
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Live Audio Animation when Listening */}
            {status === 'listening' && (
              <div className="flex items-center justify-center gap-1.5 h-10 bg-[#121212] rounded-xl border border-[#1ed760]/25 px-4">
                <span className="w-1 bg-[#1ed760] rounded-full animate-eq-1 h-5" />
                <span className="w-1 bg-[#1ed760] rounded-full animate-eq-2 h-7" />
                <span className="w-1 bg-[#1ed760] rounded-full animate-eq-3 h-4" />
                <span className="w-1 bg-[#1ed760] rounded-full animate-eq-1 h-6" />
                <span className="w-1 bg-[#1ed760] rounded-full animate-eq-2 h-5" />
                <span className="ml-2 text-[11px] text-[#b3b3b3] truncate">
                  {transcript || 'Say "Play Kesariya", "Arijit ke gaane chalao"...'}
                </span>
              </div>
            )}

            {/* Recognized Transcript */}
            {status !== 'listening' && transcript && (
              <div className="bg-[#121212] border border-white/10 rounded-xl px-3 py-2 text-xs text-white/90">
                <span className="text-[10px] uppercase tracking-wider text-[#727272] block mb-0.5">
                  You said
                </span>
                “{transcript}”
              </div>
            )}

            {/* Response */}
            {responseText && (
              <div className="flex items-start gap-2 text-xs text-white bg-[#1ed760]/10 border border-[#1ed760]/25 rounded-xl p-3">
                {status === 'speaking' ? (
                  <Volume2 className="w-4 h-4 text-[#1ed760] shrink-0 mt-0.5" />
                ) : (
                  <Sparkles className="w-4 h-4 text-[#1ed760] shrink-0 mt-0.5" />
                )}
                <span className="leading-relaxed">{responseText}</span>
              </div>
            )}

            {/* Error Notice */}
            {errorText && (
              <div className="bg-red-500/15 border border-red-500/35 rounded-xl p-3 text-xs text-red-200 space-y-2">
                <p>{errorText}</p>
                {permissionState === 'denied' && (
                  <p className="text-[11px] text-red-300/90">
                    Open browser site permissions or Android App Settings → Permissions → Microphone to enable access.
                  </p>
                )}
              </div>
            )}

            {/* Multiple Song Match Disambiguation */}
            {options.length > 0 && (
              <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                {options.map((opt, idx) => (
                  <button
                    key={`${opt.id}-${idx}`}
                    type="button"
                    onClick={() => selectDisambiguationOption(opt)}
                    className="w-full p-2 rounded-xl bg-[#121212] hover:bg-[#242424] border border-white/10 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-[10px] font-bold text-[#1ed760] w-4 shrink-0">
                        #{idx + 1}
                      </span>
                      <img
                        src={opt.coverUrl}
                        alt=""
                        className="w-9 h-9 rounded object-cover shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-white truncate">{opt.title}</p>
                        <p className="text-[11px] text-[#b3b3b3] truncate">{opt.artist}</p>
                      </div>
                    </div>
                    <Play className="w-3.5 h-3.5 text-[#1ed760] shrink-0" />
                  </button>
                ))}
              </div>
            )}

            {/* Action Row */}
            <div className="flex items-center justify-between pt-1">
              <span className="inline-flex items-center gap-1 text-[10px] text-[#727272]">
                <ShieldCheck className="w-3 h-3 text-[#1ed760]" />
                <span>Local processing • No audio saved</span>
              </span>

              {status !== 'listening' && (
                <button
                  type="button"
                  onClick={() => triggerAssistant('mic')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#1ed760] hover:bg-[#3be477] text-black text-[11px] font-extrabold transition-colors cursor-pointer"
                >
                  <Mic className="w-3 h-3" />
                  <span>Tap to Speak</span>
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
