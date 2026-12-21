import type { PluginListenerHandle } from '@capacitor/core';
import { isCapacitorNative } from '../utils/apiConfig';
import type { ClapSensitivity } from './types';
import { VibeVoiceNative, requestMicrophonePermission } from './VoiceRecognitionService';

export interface ClapDetectorOptions {
  sensitivity: ClapSensitivity;
  windowMs: number;
  onDoubleClap: () => void;
  onPeakLevel?: (peak: number) => void;
  onError?: (message: string) => void;
}

export interface ClapFrameState {
  ambientFloor: number;
  firstClapTs: number;
  sawQuietAfterFirstClap: boolean;
  lastPeakTs: number;
  lastTriggerTs: number;
  sustainedHighFrames: number;
}

export function createInitialClapState(): ClapFrameState {
  return {
    ambientFloor: 0.025,
    firstClapTs: 0,
    sawQuietAfterFirstClap: false,
    lastPeakTs: -10000,
    lastTriggerTs: -10000,
    sustainedHighFrames: 0,
  };
}

/**
 * Pure transient impulse evaluator shared across unit tests and Web Audio live loop.
 * Rejects sustained loud music playback via crest factor + inter-clap quiet valley check.
 */
export function evaluateClapFrame(
  peak: number,
  rms: number,
  nowMs: number,
  sensitivity: ClapSensitivity,
  windowMs: number,
  state: ClapFrameState
): boolean {
  const peakThreshold = sensitivity === 'high' ? 0.16 : sensitivity === 'low' ? 0.34 : 0.23;
  const ratioThreshold = sensitivity === 'high' ? 3.2 : sensitivity === 'low' ? 5.0 : 4.0;
  const crestFactor = peak / Math.max(rms, 0.001);

  if (rms > peakThreshold * 0.55) {
    state.sustainedHighFrames += 1;
  } else {
    state.sustainedHighFrames = Math.max(0, state.sustainedHighFrames - 1);
    if (state.firstClapTs > 0 && nowMs - state.firstClapTs >= 60) {
      state.sawQuietAfterFirstClap = true;
    }
  }

  const isSharpTransient =
    peak >= peakThreshold &&
    crestFactor >= 2.05 &&
    rms >= state.ambientFloor * ratioThreshold &&
    state.sustainedHighFrames <= 3 &&
    nowMs - state.lastPeakTs >= 150 &&
    nowMs - state.lastTriggerTs >= 1800;

  let doubleClapDetected = false;

  if (isSharpTransient) {
    state.lastPeakTs = nowMs;
    if (
      state.firstClapTs > 0 &&
      state.sawQuietAfterFirstClap &&
      nowMs - state.firstClapTs >= 170 &&
      nowMs - state.firstClapTs <= windowMs
    ) {
      state.firstClapTs = 0;
      state.sawQuietAfterFirstClap = false;
      state.lastTriggerTs = nowMs;
      doubleClapDetected = true;
    } else {
      state.firstClapTs = nowMs;
      state.sawQuietAfterFirstClap = false;
    }
  }

  if (state.firstClapTs > 0 && nowMs - state.firstClapTs > windowMs) {
    state.firstClapTs = 0;
    state.sawQuietAfterFirstClap = false;
  }

  state.ambientFloor = Math.max(
    0.01,
    state.ambientFloor * 0.96 + Math.min(rms, 0.25) * 0.04
  );

  return doubleClapDetected;
}

class ClapDetectionServiceImpl {
  private running = false;
  private nativeHandle: PluginListenerHandle | null = null;
  private mediaStream: MediaStream | null = null;
  private audioCtx: AudioContext | null = null;
  private intervalId: ReturnType<typeof setInterval> | null = null;
  private state: ClapFrameState = createInitialClapState();

  public isRunning(): boolean {
    return this.running;
  }

  public async start(options: ClapDetectorOptions): Promise<boolean> {
    await this.stop();
    this.state = createInitialClapState();

    if (isCapacitorNative()) {
      try {
        const perm = await requestMicrophonePermission();
        if (perm !== 'granted') {
          options.onError?.('Microphone permission denied for clap activation.');
          return false;
        }
        this.nativeHandle = await VibeVoiceNative.addListener('clapDetected', () => {
          if (this.running) options.onDoubleClap();
        });
        await VibeVoiceNative.startClapMonitor({
          sensitivity: options.sensitivity,
          windowMs: options.windowMs,
        });
        this.running = true;
        return true;
      } catch (err: any) {
        await this.stop();
        options.onError?.(err?.message || 'Unable to start native clap monitor.');
        return false;
      }
    }

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      options.onError?.('Microphone access is unavailable for clap detection in this environment.');
      return false;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: false, // Keep transient clap peaks unclipped
          autoGainControl: false,
        },
      });
      this.mediaStream = stream;

      const AudioCtxCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtxCtor();
      this.audioCtx = ctx;

      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      source.connect(analyser);

      const timeData = new Float32Array(analyser.fftSize);
      this.running = true;

      this.intervalId = setInterval(() => {
        if (!this.running) return;
        analyser.getFloatTimeDomainData(timeData);

        let sumSq = 0;
        let peak = 0;
        for (let i = 0; i < timeData.length; i++) {
          const v = Math.abs(timeData[i]);
          if (v > peak) peak = v;
          sumSq += v * v;
        }
        const rms = Math.sqrt(sumSq / timeData.length);
        options.onPeakLevel?.(peak);

        if (
          evaluateClapFrame(
            peak,
            rms,
            Date.now(),
            options.sensitivity,
            options.windowMs,
            this.state
          )
        ) {
          options.onDoubleClap();
        }
      }, 32);

      return true;
    } catch (err: any) {
      await this.stop();
      options.onError?.(err?.message || 'Microphone permission denied for clap detection.');
      return false;
    }
  }

  public async stop(): Promise<void> {
    this.running = false;

    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }

    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((track) => track.stop());
      this.mediaStream = null;
    }

    if (this.audioCtx) {
      try {
        await this.audioCtx.close();
      } catch {}
      this.audioCtx = null;
    }

    if (this.nativeHandle) {
      try {
        await this.nativeHandle.remove();
      } catch {}
      this.nativeHandle = null;
    }

    if (isCapacitorNative()) {
      try {
        await VibeVoiceNative.stopClapMonitor();
      } catch {}
    }
  }
}

export const ClapDetectionService = new ClapDetectionServiceImpl();
