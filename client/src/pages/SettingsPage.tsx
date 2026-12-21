import React from 'react';
import {
  Mic,
  MicOff,
  Radio,
  Hand,
  Volume2,
  ShieldCheck,
  Sliders,
  AlertCircle,
  CheckCircle2,
  Smartphone,
} from 'lucide-react';
import { useVoiceAssistant } from '../voice/VoiceAssistantManager';
import type { ActivationMode, ClapSensitivity, VoiceFeedbackLanguage } from '../voice/types';

export const SettingsPage: React.FC = () => {
  const {
    settings,
    permissionState,
    speechSupported,
    isWakeMonitorRunning,
    isClapMonitorRunning,
    clapPeakLevel,
    errorText,
    updateSettings,
    setActivationMode,
    triggerAssistant,
    requestMicAccess,
  } = useVoiceAssistant();

  const activationModes: Array<{
    id: ActivationMode;
    title: string;
    desc: string;
  }> = [
    {
      id: 'mic_only',
      title: 'Microphone Button Only',
      desc: 'Zero background listening. Tap the mic button whenever you want to speak a command.',
    },
    {
      id: 'wake_word',
      title: 'Wake Word Only ("Hey VIBE")',
      desc: 'Listens in the foreground for the "Hey VIBE" wake phrase without storing audio.',
    },
    {
      id: 'clap',
      title: 'Clap Activation Only',
      desc: 'Triggers the voice assistant on a crisp double clap while the app is open.',
    },
    {
      id: 'wake_and_clap',
      title: 'Wake Word + Clap Activation',
      desc: 'Responds to either "Hey VIBE" or a double clap in the foreground.',
    },
  ];

  return (
    <div className="min-h-full bg-[#121212] text-white pb-28 lg:pb-14 px-4 lg:px-8 pt-6 select-none">
      <div className="max-w-4xl mx-auto space-y-8">
        {/* Header */}
        <div className="border-b border-white/10 pb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <span className="text-xs font-bold uppercase tracking-widest text-[#1ed760]">
              Settings → Voice Assistant
            </span>
            <h1 className="text-3xl md:text-4xl font-extrabold text-white tracking-tight">
              VIBE Assistant Controls
            </h1>
            <p className="text-sm text-[#b3b3b3] max-w-2xl">
              Control VIBE hands-free in English, Hindi, or Hinglish. All voice features are optional, OFF by default, and stop immediately when disabled.
            </p>
          </div>

          <button
            type="button"
            onClick={() => triggerAssistant('mic')}
            disabled={!settings.enabled}
            className="self-start sm:self-auto inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#1ed760] hover:bg-[#3be477] text-black font-extrabold text-xs disabled:opacity-40 transition-all cursor-pointer"
          >
            <Mic className="w-4 h-4" />
            <span>Test Voice Command</span>
          </button>
        </div>

        {/* Status & Permission Summary Card */}
        <div className="bg-[#181818] border border-white/10 rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-full bg-[#1ed760]/15 border border-[#1ed760]/30 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5 text-[#1ed760]" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-bold text-white flex items-center gap-2">
                <span>Microphone & Privacy Status</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                    permissionState === 'granted'
                      ? 'bg-[#1ed760]/20 text-[#1ed760]'
                      : permissionState === 'denied'
                        ? 'bg-red-500/20 text-red-300'
                        : 'bg-white/10 text-[#b3b3b3]'
                  }`}
                >
                  {permissionState === 'granted'
                    ? 'Mic Granted'
                    : permissionState === 'denied'
                      ? 'Mic Denied'
                      : permissionState === 'unsupported'
                        ? 'Unsupported'
                        : 'Not Requested'}
                </span>
              </p>
              <p className="text-xs text-[#b3b3b3]">
                No microphone recordings are stored or uploaded to VIBE servers. Turning the Master toggle OFF halts all listeners immediately.
              </p>
              {!speechSupported && (
                <p className="text-xs text-amber-300 flex items-center gap-1.5 pt-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>Speech recognition API unavailable in this browser/device; check Android native app or Chromium browser.</span>
                </p>
              )}
              {errorText && (
                <p className="text-xs text-red-300 pt-1">{errorText}</p>
              )}
            </div>
          </div>

          {permissionState !== 'granted' && permissionState !== 'unsupported' && (
            <button
              type="button"
              onClick={requestMicAccess}
              className="shrink-0 px-4 py-2 rounded-full bg-white/10 hover:bg-white/20 text-xs font-bold text-white border border-white/15 transition-colors cursor-pointer"
            >
              Allow Microphone
            </button>
          )}
        </div>

        {/* A. Master ON/OFF */}
        <section className="bg-[#181818] border border-white/10 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  settings.enabled ? 'bg-[#1ed760] text-black' : 'bg-[#242424] text-[#b3b3b3]'
                }`}
              >
                {settings.enabled ? <Mic className="w-5 h-5" /> : <MicOff className="w-5 h-5" />}
              </div>
              <div>
                <h2 className="text-base font-extrabold text-white">A. Voice Assistant (Master Switch)</h2>
                <p className="text-xs text-[#b3b3b3] mt-0.5">
                  Default is OFF. When disabled, microphone capture, wake word, and clap detection are completely stopped.
                </p>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={settings.enabled}
              onClick={() => updateSettings({ enabled: !settings.enabled })}
              className={`w-14 h-8 rounded-full p-1 transition-colors shrink-0 cursor-pointer ${
                settings.enabled ? 'bg-[#1ed760]' : 'bg-[#333333]'
              }`}
            >
              <span
                className={`block w-6 h-6 rounded-full bg-white shadow transition-transform ${
                  settings.enabled ? 'translate-x-6' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </section>

        {/* B. Wake Word Detection */}
        <section
          className={`bg-[#181818] border border-white/10 rounded-2xl p-6 space-y-4 transition-opacity ${
            !settings.enabled ? 'opacity-50' : ''
          }`}
        >
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#242424] flex items-center justify-center shrink-0">
                <Radio className={`w-5 h-5 ${isWakeMonitorRunning ? 'text-[#1ed760]' : 'text-[#b3b3b3]'}`} />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-extrabold text-white">
                    B. Wake Word Detection — "Hey VIBE"
                  </h2>
                  {isWakeMonitorRunning && (
                    <span className="px-2 py-0.5 rounded-full bg-[#1ed760]/15 text-[#1ed760] text-[10px] font-bold">
                      Foreground Active
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#b3b3b3] mt-0.5">
                  Activate hands-free listening by saying "Hey VIBE". Only active when Master switch is ON.
                </p>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              disabled={!settings.enabled}
              aria-checked={settings.wakeWordEnabled}
              onClick={() => updateSettings({ wakeWordEnabled: !settings.wakeWordEnabled })}
              className={`w-14 h-8 rounded-full p-1 transition-colors shrink-0 ${
                settings.wakeWordEnabled && settings.enabled ? 'bg-[#1ed760]' : 'bg-[#333333]'
              } ${!settings.enabled ? 'cursor-not-allowed' : 'cursor-pointer'}`}
            >
              <span
                className={`block w-6 h-6 rounded-full bg-white shadow transition-transform ${
                  settings.wakeWordEnabled && settings.enabled ? 'translate-x-6' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <div className="bg-[#121212] border border-white/10 rounded-xl p-3.5 text-xs text-[#b3b3b3] flex items-start gap-2.5">
            <Smartphone className="w-4 h-4 text-[#1ed760] shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              <strong className="text-white">Android & Battery Privacy Note:</strong> To respect Android background microphone restrictions and protect battery life, wake-word detection runs locally while VIBE is open in the foreground and automatically pauses when you minimize or lock the app. No continuous cloud audio streaming is used.
            </p>
          </div>
        </section>

        {/* C. Clap Activation */}
        <section
          className={`bg-[#181818] border border-white/10 rounded-2xl p-6 space-y-5 transition-opacity ${
            !settings.enabled ? 'opacity-50' : ''
          }`}
        >
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#242424] flex items-center justify-center shrink-0">
                <Hand className={`w-5 h-5 ${isClapMonitorRunning ? 'text-[#1ed760]' : 'text-[#b3b3b3]'}`} />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-extrabold text-white">C. Clap Activation (Double Clap)</h2>
                  {isClapMonitorRunning && (
                    <span className="px-2 py-0.5 rounded-full bg-[#1ed760]/15 text-[#1ed760] text-[10px] font-bold">
                      Listening for Double Clap
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#b3b3b3] mt-0.5">
                  Clap twice cleanly within {settings.clapWindowMs}ms to wake VIBE Assistant. Ignores steady music playback and ambient hum. Runs in foreground only.
                </p>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              disabled={!settings.enabled}
              aria-checked={settings.clapEnabled}
              onClick={() => updateSettings({ clapEnabled: !settings.clapEnabled })}
              className={`w-14 h-8 rounded-full p-1 transition-colors shrink-0 ${
                settings.clapEnabled && settings.enabled ? 'bg-[#1ed760]' : 'bg-[#333333]'
              } ${!settings.enabled ? 'cursor-not-allowed' : 'cursor-pointer'}`}
            >
              <span
                className={`block w-6 h-6 rounded-full bg-white shadow transition-transform ${
                  settings.clapEnabled && settings.enabled ? 'translate-x-6' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-white/10">
            <div className="space-y-2">
              <label className="text-xs font-bold text-white flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5 text-[#1ed760]" />
                <span>Clap Sensitivity</span>
              </label>
              <div className="flex items-center gap-2">
                {(['low', 'medium', 'high'] as ClapSensitivity[]).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    disabled={!settings.enabled}
                    onClick={() => updateSettings({ clapSensitivity: lvl })}
                    className={`flex-1 py-2 rounded-lg text-xs font-bold capitalize border transition-colors ${
                      settings.clapSensitivity === lvl
                        ? 'bg-[#1ed760] text-black border-[#1ed760]'
                        : 'bg-[#121212] text-[#b3b3b3] border-white/10 hover:text-white'
                    } ${!settings.enabled ? 'cursor-not-allowed' : 'cursor-pointer'}`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-white">
                <span>Double-Clap Window</span>
                <span className="text-[#1ed760] font-mono">{settings.clapWindowMs} ms</span>
              </div>
              <input
                type="range"
                min={450}
                max={1050}
                step={50}
                disabled={!settings.enabled}
                value={settings.clapWindowMs}
                onChange={(e) => updateSettings({ clapWindowMs: Number(e.target.value) })}
                className="w-full accent-[#1ed760] cursor-pointer"
              />
              {isClapMonitorRunning && (
                <div className="space-y-1">
                  <div className="h-1.5 bg-[#121212] rounded-full overflow-hidden border border-white/10">
                    <div
                      className="h-full bg-[#1ed760] transition-all duration-75"
                      style={{ width: `${Math.min(100, Math.round(clapPeakLevel * 240))}%` }}
                    />
                  </div>
                  <p className="text-[10px] text-[#727272]">Live local transient meter</p>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* D. Voice Feedback */}
        <section
          className={`bg-[#181818] border border-white/10 rounded-2xl p-6 space-y-4 transition-opacity ${
            !settings.enabled ? 'opacity-50' : ''
          }`}
        >
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#242424] flex items-center justify-center shrink-0">
                <Volume2 className="w-5 h-5 text-[#1ed760]" />
              </div>
              <div>
                <h2 className="text-base font-extrabold text-white">D. Voice Feedback</h2>
                <p className="text-xs text-[#b3b3b3] mt-0.5">
                  Speak concise local confirmations (default ON when assistant is enabled).
                </p>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              disabled={!settings.enabled}
              aria-checked={settings.voiceFeedbackEnabled}
              onClick={() => updateSettings({ voiceFeedbackEnabled: !settings.voiceFeedbackEnabled })}
              className={`w-14 h-8 rounded-full p-1 transition-colors shrink-0 ${
                settings.voiceFeedbackEnabled && settings.enabled ? 'bg-[#1ed760]' : 'bg-[#333333]'
              } ${!settings.enabled ? 'cursor-not-allowed' : 'cursor-pointer'}`}
            >
              <span
                className={`block w-6 h-6 rounded-full bg-white shadow transition-transform ${
                  settings.voiceFeedbackEnabled ? 'translate-x-6' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <div className="pt-2 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <label className="text-xs font-bold text-white">Recognition & Response Language</label>
            <select
              disabled={!settings.enabled}
              value={settings.feedbackLanguage}
              onChange={(e) =>
                updateSettings({ feedbackLanguage: e.target.value as VoiceFeedbackLanguage })
              }
              className="px-3.5 py-2 rounded-lg bg-[#121212] border border-white/15 text-xs text-white outline-none focus:border-[#1ed760]"
            >
              <option value="en-IN">English (India) + Hinglish</option>
              <option value="en-US">English (US)</option>
              <option value="hi-IN">Hindi (हिन्दी)</option>
            </select>
          </div>
        </section>

        {/* E. Activation Mode */}
        <section
          className={`bg-[#181818] border border-white/10 rounded-2xl p-6 space-y-4 transition-opacity ${
            !settings.enabled ? 'opacity-50' : ''
          }`}
        >
          <div>
            <h2 className="text-base font-extrabold text-white">E. Activation Mode</h2>
            <p className="text-xs text-[#b3b3b3] mt-0.5">
              Choose how VIBE Assistant wakes up while the Master switch is ON.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {activationModes.map((mode) => {
              const selected = settings.activationMode === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  disabled={!settings.enabled}
                  onClick={() => setActivationMode(mode.id)}
                  className={`p-4 rounded-xl border text-left transition-all ${
                    selected && settings.enabled
                      ? 'bg-[#1ed760]/15 border-[#1ed760] text-white'
                      : 'bg-[#121212] border-white/10 text-[#b3b3b3] hover:border-white/25'
                  } ${!settings.enabled ? 'cursor-not-allowed' : 'cursor-pointer'}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-white">{mode.title}</span>
                    {selected && settings.enabled && (
                      <CheckCircle2 className="w-4 h-4 text-[#1ed760] shrink-0" />
                    )}
                  </div>
                  <p className="text-[11px] text-[#b3b3b3] mt-1 leading-relaxed">{mode.desc}</p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Supported Voice Command Reference */}
        <section className="bg-[#181818] border border-white/10 rounded-2xl p-6 space-y-3">
          <h3 className="text-sm font-extrabold text-white">Supported Natural Commands</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-[#b3b3b3]">
            <div>• “Hey VIBE, play Kesariya”</div>
            <div>• “Hey VIBE, Arijit Singh ke gaane chalao”</div>
            <div>• “Hey VIBE, koi romantic song bajao”</div>
            <div>• “Hey VIBE, play my favorite songs”</div>
            <div>• “Hey VIBE, pause the music” / “music band karo”</div>
            <div>• “Hey VIBE, next song lagao” / “increase volume”</div>
            <div>• “Hey VIBE, add this song to my Vibes”</div>
            <div>• “Hey VIBE, create a playlist called Midnight”</div>
          </div>
        </section>
      </div>
    </div>
  );
};
