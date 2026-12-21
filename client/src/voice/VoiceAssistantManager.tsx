import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAudio } from '../context/AudioContext';
import { useAuth } from '../context/AuthContext';
import { ClapDetectionService } from './ClapDetectionService';
import {
  DEFAULT_VOICE_SETTINGS,
  deriveActivationMode,
  loadVoiceSettings,
  saveVoiceSettings,
} from './VoiceAssistantSettings';
import { parseVoiceCommand } from './VoiceCommandParser';
import { executeVoiceIntent } from './VoiceCommandExecutor';
import {
  VoiceRecognitionService,
  checkMicrophonePermission,
  isVoiceRecognitionSupported,
  requestMicrophonePermission,
} from './VoiceRecognitionService';
import { WakeWordService } from './WakeWordService';
import type {
  ActivationMode,
  AssistantStatus,
  DisambiguationOption,
  MicPermissionState,
  VoiceAssistantSettingsConfig,
} from './types';

interface VoiceAssistantContextValue {
  settings: VoiceAssistantSettingsConfig;
  status: AssistantStatus;
  permissionState: MicPermissionState;
  speechSupported: boolean;
  isWakeMonitorRunning: boolean;
  isClapMonitorRunning: boolean;
  isOverlayOpen: boolean;
  showEnablePrompt: boolean;
  transcript: string;
  responseText: string;
  errorText: string;
  options: DisambiguationOption[];
  clapPeakLevel: number;
  updateSettings: (patch: Partial<VoiceAssistantSettingsConfig>) => Promise<void>;
  setActivationMode: (mode: ActivationMode) => Promise<void>;
  triggerAssistant: (source?: 'mic' | 'wake' | 'clap', inlineCommand?: string) => Promise<void>;
  cancelSession: () => Promise<void>;
  closeOverlay: () => void;
  enableAndListen: () => Promise<void>;
  selectDisambiguationOption: (option: DisambiguationOption) => void;
  requestMicAccess: () => Promise<MicPermissionState>;
}

const VoiceAssistantContext = createContext<VoiceAssistantContextValue | undefined>(undefined);

function playActivationBeep() {
  try {
    if (typeof window === 'undefined') return;
    const AudioCtxCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtxCtor) return;
    const ctx = new AudioCtxCtor();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(990, ctx.currentTime + 0.11);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.17);
    setTimeout(() => ctx.close().catch(() => {}), 260);
  } catch {}
}

export const VoiceAssistantProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const audio = useAudio();

  const [settings, setSettings] = useState<VoiceAssistantSettingsConfig>(() =>
    loadVoiceSettings(user?.id)
  );
  const [status, setStatus] = useState<AssistantStatus>(() =>
    loadVoiceSettings(user?.id).enabled ? 'idle' : 'disabled'
  );
  const [permissionState, setPermissionState] = useState<MicPermissionState>('unknown');
  const [speechSupported, setSpeechSupported] = useState<boolean>(true);
  const [isWakeMonitorRunning, setIsWakeMonitorRunning] = useState(false);
  const [isClapMonitorRunning, setIsClapMonitorRunning] = useState(false);
  const [isOverlayOpen, setIsOverlayOpen] = useState(false);
  const [showEnablePrompt, setShowEnablePrompt] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [responseText, setResponseText] = useState('');
  const [errorText, setErrorText] = useState('');
  const [options, setOptions] = useState<DisambiguationOption[]>([]);
  const [clapPeakLevel, setClapPeakLevel] = useState(0);

  const settingsRef = useRef(settings);
  const statusRef = useRef(status);
  const audioRef = useRef(audio);
  const optionsRef = useRef(options);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const duckedVolumeRef = useRef<number | null>(null);

  useEffect(() => { settingsRef.current = settings; }, [settings]);
  useEffect(() => { statusRef.current = status; }, [status]);
  useEffect(() => { audioRef.current = audio; }, [audio]);
  useEffect(() => { optionsRef.current = options; }, [options]);

  // Reload per-user Voice Assistant settings on account change (default OFF for fresh accounts)
  useEffect(() => {
    const loaded = loadVoiceSettings(user?.id);
    setSettings(loaded);
    setStatus(loaded.enabled ? 'idle' : 'disabled');
  }, [user?.id]);

  // Inspect device support & current permission state cleanly (without popping mic prompt automatically!)
  useEffect(() => {
    isVoiceRecognitionSupported().then(setSpeechSupported).catch(() => setSpeechSupported(false));
    checkMicrophonePermission().then(setPermissionState).catch(() => {});
  }, []);

  const restoreDuckedVolume = useCallback(() => {
    if (duckedVolumeRef.current !== null) {
      audioRef.current.setVolume(duckedVolumeRef.current);
      duckedVolumeRef.current = null;
    }
  }, []);

  const duckAudioVolume = useCallback(() => {
    if (duckedVolumeRef.current === null && audioRef.current.isPlaying) {
      duckedVolumeRef.current = audioRef.current.volume;
      audioRef.current.setVolume(Math.min(audioRef.current.volume, 0.14));
    }
  }, []);

  const stopAllBackgroundMonitors = useCallback(async () => {
    await WakeWordService.stop();
    await ClapDetectionService.stop();
    setIsWakeMonitorRunning(false);
    setIsClapMonitorRunning(false);
    setClapPeakLevel(0);
  }, []);

  const runCommandPipeline = useCallback(
    async (rawText: string) => {
      setStatus('processing');
      setTranscript(rawText);
      setErrorText('');

      const parsed = parseVoiceCommand(rawText);
      const execCtx = {
        currentSong: audioRef.current.currentSong,
        isPlaying: audioRef.current.isPlaying,
        volume: duckedVolumeRef.current ?? audioRef.current.volume,
        currentTime: audioRef.current.currentTime,
        duration: audioRef.current.duration,
        likedSongIds: audioRef.current.likedSongIds,
        playSong: audioRef.current.playSong,
        playVibe: audioRef.current.playVibe,
        playPersonalizedMix: audioRef.current.playPersonalizedMix,
        pausePlayback: audioRef.current.pausePlayback,
        resumePlayback: audioRef.current.resumePlayback,
        nextSong: audioRef.current.nextSong,
        prevSong: audioRef.current.prevSong,
        seek: audioRef.current.seek,
        setVolume: (vol: number) => {
          // If user explicitly asked to adjust volume, overwrite ducked saved value too
          duckedVolumeRef.current = null;
          audioRef.current.setVolume(vol);
        },
        toggleShuffle: audioRef.current.toggleShuffle,
        toggleLike: audioRef.current.toggleLike,
        isLiked: audioRef.current.isLiked,
        navigate,
      };

      const result = await executeVoiceIntent(parsed, execCtx, optionsRef.current);

      if (result.options && result.options.length > 0) {
        setOptions(result.options);
        setStatus('disambiguation');
      } else {
        setOptions([]);
      }

      setResponseText(result.responseText);

      // Restore volume cleanly unless user adjusted volume or paused
      if (parsed.type !== 'PAUSE') {
        restoreDuckedVolume();
      } else {
        duckedVolumeRef.current = null;
      }

      const curSettings = settingsRef.current;
      if (curSettings.enabled && curSettings.voiceFeedbackEnabled && result.speakable !== false) {
        setStatus(result.options ? 'disambiguation' : 'speaking');
        await VoiceRecognitionService.speak(result.responseText, curSettings.feedbackLanguage);
      }

      if (result.options && result.options.length > 0) {
        setStatus('disambiguation');
      } else {
        setStatus(curSettings.enabled ? 'idle' : 'disabled');
        if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
        hideTimerRef.current = setTimeout(() => {
          if (statusRef.current === 'idle' || statusRef.current === 'speaking') {
            setIsOverlayOpen(false);
          }
        }, 3200);
      }

      // Resume foreground monitors only if assistant is still active and armed
      if (settingsRef.current.enabled) {
        if (settingsRef.current.wakeWordEnabled) WakeWordService.resume();
      }
    },
    [navigate, restoreDuckedVolume]
  );

  const triggerAssistant = useCallback(
    async (source: 'mic' | 'wake' | 'clap' = 'mic', inlineCommand?: string) => {
      if (hideTimerRef.current) {
        clearTimeout(hideTimerRef.current);
        hideTimerRef.current = null;
      }

      const curSettings = settingsRef.current;

      if (!curSettings.enabled) {
        if (source === 'mic') {
          setShowEnablePrompt(true);
          setIsOverlayOpen(true);
          setResponseText('VIBE Assistant is currently turned OFF.');
          setErrorText('');
          setStatus('disabled');
        }
        return;
      }

      // Guard against overlapping activations
      if (
        statusRef.current === 'listening' ||
        statusRef.current === 'processing' ||
        statusRef.current === 'speaking'
      ) {
        return;
      }

      setShowEnablePrompt(false);
      setIsOverlayOpen(true);
      setErrorText('');
      setTranscript('');
      setResponseText('');

      if (inlineCommand && inlineCommand.trim().length >= 2) {
        playActivationBeep();
        await runCommandPipeline(inlineCommand);
        return;
      }

      const perm = await requestMicrophonePermission();
      setPermissionState(perm);
      if (perm !== 'granted') {
        setStatus('error');
        setErrorText('Microphone permission denied. Grant permission in browser or Android Settings.');
        return;
      }

      // Pause monitors cleanly so audio/mic focus does not collide with active command capture
      WakeWordService.pause();
      if (ClapDetectionService.isRunning()) {
        await ClapDetectionService.stop();
        setIsClapMonitorRunning(false);
      }

      playActivationBeep();
      duckAudioVolume();
      setStatus('listening');

      await VoiceRecognitionService.startCommandCapture(curSettings.feedbackLanguage, {
        onStart: () => setStatus('listening'),
        onPartial: (partial) => setTranscript(partial),
        onResult: async (finalTranscript) => {
          await runCommandPipeline(finalTranscript);
          // Re-arm Clap monitor if still enabled after command completes
          if (settingsRef.current.enabled && settingsRef.current.clapEnabled && !document.hidden) {
            const ok = await ClapDetectionService.start({
              sensitivity: settingsRef.current.clapSensitivity,
              windowMs: settingsRef.current.clapWindowMs,
              onPeakLevel: setClapPeakLevel,
              onDoubleClap: () => triggerAssistant('clap'),
            });
            setIsClapMonitorRunning(ok);
          }
        },
        onError: async (msg) => {
          restoreDuckedVolume();
          setStatus('error');
          setErrorText(msg);
          if (settingsRef.current.enabled) {
            if (settingsRef.current.wakeWordEnabled) WakeWordService.resume();
            if (settingsRef.current.clapEnabled && !document.hidden) {
              const ok = await ClapDetectionService.start({
                sensitivity: settingsRef.current.clapSensitivity,
                windowMs: settingsRef.current.clapWindowMs,
                onPeakLevel: setClapPeakLevel,
                onDoubleClap: () => triggerAssistant('clap'),
              });
              setIsClapMonitorRunning(ok);
            }
          }
        },
      });
    },
    [duckAudioVolume, restoreDuckedVolume, runCommandPipeline]
  );

  // Sync active background monitors (WakeWord & Clap) strictly with user settings & foreground visibility
  useEffect(() => {
    let cancelled = false;

    const syncMonitors = async () => {
      await stopAllBackgroundMonitors();
      if (cancelled || !settings.enabled || document.hidden) return;

      if (settings.wakeWordEnabled) {
        const ok = await WakeWordService.start({
          language: settings.feedbackLanguage,
          onWakeWordDetected: (inlineCmd) => triggerAssistant('wake', inlineCmd),
          onError: (msg) => {
            setErrorText(msg);
            setIsWakeMonitorRunning(false);
          },
        });
        if (!cancelled) setIsWakeMonitorRunning(ok);
      }

      if (settings.clapEnabled) {
        const ok = await ClapDetectionService.start({
          sensitivity: settings.clapSensitivity,
          windowMs: settings.clapWindowMs,
          onPeakLevel: setClapPeakLevel,
          onDoubleClap: () => triggerAssistant('clap'),
          onError: (msg) => {
            setErrorText(msg);
            setIsClapMonitorRunning(false);
          },
        });
        if (!cancelled) setIsClapMonitorRunning(ok);
      }
    };

    syncMonitors();

    const handleVisibility = () => {
      if (document.hidden) {
        // Privacy & battery optimization: immediately halt continuous microphone monitoring on backgrounding
        stopAllBackgroundMonitors();
      } else if (settingsRef.current.enabled) {
        syncMonitors();
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibility);
      stopAllBackgroundMonitors();
    };
  }, [
    settings.enabled,
    settings.wakeWordEnabled,
    settings.clapEnabled,
    settings.clapSensitivity,
    settings.clapWindowMs,
    settings.feedbackLanguage,
    stopAllBackgroundMonitors,
    triggerAssistant,
  ]);

  // Stop all audio capture cleanly on unmount / tab close
  useEffect(() => {
    const cleanup = () => {
      VoiceRecognitionService.stop().catch(() => {});
      VoiceRecognitionService.stopSpeaking();
      WakeWordService.stop().catch(() => {});
      ClapDetectionService.stop().catch(() => {});
    };
    window.addEventListener('pagehide', cleanup);
    return () => {
      window.removeEventListener('pagehide', cleanup);
      cleanup();
    };
  }, []);

  const updateSettings = useCallback(
    async (patch: Partial<VoiceAssistantSettingsConfig>) => {
      const nextDraft: VoiceAssistantSettingsConfig = { ...settingsRef.current, ...patch };

      // Keep activationMode synchronized with individual switches
      if (patch.wakeWordEnabled !== undefined || patch.clapEnabled !== undefined) {
        nextDraft.activationMode = deriveActivationMode(
          Boolean(nextDraft.wakeWordEnabled),
          Boolean(nextDraft.clapEnabled)
        );
      }

      // If turning ON any mic feature, request explicit microphone permission first
      if (nextDraft.enabled && (nextDraft.wakeWordEnabled || nextDraft.clapEnabled || patch.enabled)) {
        const perm = await requestMicrophonePermission();
        setPermissionState(perm);
        if (perm === 'denied') {
          nextDraft.wakeWordEnabled = false;
          nextDraft.clapEnabled = false;
          nextDraft.activationMode = 'mic_only';
          setErrorText('Microphone permission denied. Please allow microphone access to use voice triggers.');
        }
      }

      const saved = saveVoiceSettings(nextDraft, user?.id);
      setSettings(saved);

      if (!saved.enabled) {
        await VoiceRecognitionService.stop();
        VoiceRecognitionService.stopSpeaking();
        await stopAllBackgroundMonitors();
        restoreDuckedVolume();
        setStatus('disabled');
        setIsOverlayOpen(false);
        setShowEnablePrompt(false);
      } else {
        setStatus('idle');
      }
    },
    [restoreDuckedVolume, stopAllBackgroundMonitors, user?.id]
  );

  const setActivationMode = useCallback(
    async (mode: ActivationMode) => {
      if (!settingsRef.current.enabled) return;
      const wakeWordEnabled = mode === 'wake_word' || mode === 'wake_and_clap';
      const clapEnabled = mode === 'clap' || mode === 'wake_and_clap';
      await updateSettings({
        activationMode: mode,
        wakeWordEnabled,
        clapEnabled,
      });
    },
    [updateSettings]
  );

  const cancelSession = useCallback(async () => {
    await VoiceRecognitionService.stop();
    VoiceRecognitionService.stopSpeaking();
    restoreDuckedVolume();
    setStatus(settingsRef.current.enabled ? 'idle' : 'disabled');
    setIsOverlayOpen(false);
    setOptions([]);
  }, [restoreDuckedVolume]);

  const closeOverlay = useCallback(() => {
    setIsOverlayOpen(false);
    setShowEnablePrompt(false);
  }, []);

  const enableAndListen = useCallback(async () => {
    const saved = saveVoiceSettings(
      { ...settingsRef.current, enabled: true },
      user?.id
    );
    settingsRef.current = saved;
    setSettings(saved);
    setStatus('idle');
    setShowEnablePrompt(false);
    await triggerAssistant('mic');
  }, [triggerAssistant, user?.id]);

  const selectDisambiguationOption = useCallback(
    (option: DisambiguationOption) => {
      audioRef.current.playSong(option);
      setOptions([]);
      setResponseText(`Playing ${option.title} by ${option.artist}.`);
      setStatus(settingsRef.current.enabled ? 'idle' : 'disabled');
      setTimeout(() => setIsOverlayOpen(false), 1800);
    },
    []
  );

  const requestMicAccess = useCallback(async (): Promise<MicPermissionState> => {
    const res = await requestMicrophonePermission();
    setPermissionState(res);
    return res;
  }, []);

  return (
    <VoiceAssistantContext.Provider
      value={{
        settings: settings ?? DEFAULT_VOICE_SETTINGS,
        status,
        permissionState,
        speechSupported,
        isWakeMonitorRunning,
        isClapMonitorRunning,
        isOverlayOpen,
        showEnablePrompt,
        transcript,
        responseText,
        errorText,
        options,
        clapPeakLevel,
        updateSettings,
        setActivationMode,
        triggerAssistant,
        cancelSession,
        closeOverlay,
        enableAndListen,
        selectDisambiguationOption,
        requestMicAccess,
      }}
    >
      {children}
    </VoiceAssistantContext.Provider>
  );
};

export function useVoiceAssistant() {
  const ctx = useContext(VoiceAssistantContext);
  if (!ctx) {
    throw new Error('useVoiceAssistant must be used within VoiceAssistantProvider');
  }
  return ctx;
}
