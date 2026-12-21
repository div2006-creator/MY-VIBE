import { registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import { isCapacitorNative } from '../utils/apiConfig';
import type { MicPermissionState, VoiceFeedbackLanguage } from './types';

interface VibeVoiceNativePlugin {
  checkMicPermission(): Promise<{ granted: boolean; state: string }>;
  requestMicPermission(): Promise<{ granted: boolean; state: string }>;
  isSpeechAvailable(): Promise<{ available: boolean }>;
  startListening(options: { language: string; partialResults: boolean }): Promise<void>;
  stopListening(): Promise<void>;
  cancelListening(): Promise<void>;
  speak(options: { text: string; language: string }): Promise<void>;
  stopSpeaking(): Promise<void>;
  startClapMonitor(options: { sensitivity: string; windowMs: number }): Promise<void>;
  stopClapMonitor(): Promise<void>;
  addListener(eventName: string, listenerFunc: (data: any) => void): Promise<PluginListenerHandle>;
}

export const VibeVoiceNative = registerPlugin<VibeVoiceNativePlugin>('VibeVoice');

interface WebSpeechRecognition extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((ev: any) => void) | null;
  onerror: ((ev: any) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
}

function getWebSpeechConstructor(): (new () => WebSpeechRecognition) | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: new () => WebSpeechRecognition;
    webkitSpeechRecognition?: new () => WebSpeechRecognition;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export async function checkMicrophonePermission(): Promise<MicPermissionState> {
  if (isCapacitorNative()) {
    try {
      const res = await VibeVoiceNative.checkMicPermission();
      if (res.granted) return 'granted';
      if (res.state === 'denied') return 'denied';
      return 'prompt';
    } catch {
      return 'unsupported';
    }
  }

  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    return 'unsupported';
  }

  try {
    if (navigator.permissions?.query) {
      const status = await navigator.permissions.query({ name: 'microphone' as PermissionName });
      if (status.state === 'granted' || status.state === 'denied' || status.state === 'prompt') {
        return status.state;
      }
    }
  } catch {}
  return 'prompt';
}

export async function requestMicrophonePermission(): Promise<MicPermissionState> {
  if (isCapacitorNative()) {
    try {
      const res = await VibeVoiceNative.requestMicPermission();
      if (res.granted) return 'granted';
      return res.state === 'denied' ? 'denied' : 'prompt';
    } catch {
      return 'denied';
    }
  }

  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    return 'unsupported';
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    // Immediately release mic tracks after verifying permission
    stream.getTracks().forEach((track) => track.stop());
    return 'granted';
  } catch {
    return 'denied';
  }
}

export async function isVoiceRecognitionSupported(): Promise<boolean> {
  if (isCapacitorNative()) {
    try {
      const res = await VibeVoiceNative.isSpeechAvailable();
      return Boolean(res.available);
    } catch {
      return false;
    }
  }
  return Boolean(getWebSpeechConstructor());
}

export interface RecognitionCallbacks {
  onStart?: () => void;
  onPartial?: (transcript: string) => void;
  onResult: (transcript: string) => void;
  onError: (message: string) => void;
  onEnd?: () => void;
}

class VoiceRecognitionServiceImpl {
  private webRecognizer: WebSpeechRecognition | null = null;
  private nativeListeners: PluginListenerHandle[] = [];
  private activeTimeout: ReturnType<typeof setTimeout> | null = null;
  private active = false;

  public isActive(): boolean {
    return this.active;
  }

  private clearSafetyTimeout() {
    if (this.activeTimeout) {
      clearTimeout(this.activeTimeout);
      this.activeTimeout = null;
    }
  }

  private async cleanupNativeListeners() {
    const handles = [...this.nativeListeners];
    this.nativeListeners = [];
    for (const h of handles) {
      try {
        await h.remove();
      } catch {}
    }
  }

  public async startCommandCapture(
    language: VoiceFeedbackLanguage,
    callbacks: RecognitionCallbacks,
    timeoutMs = 8500
  ): Promise<void> {
    await this.stop();
    this.active = true;

    this.activeTimeout = setTimeout(() => {
      if (this.active) {
        this.stop().catch(() => {});
        callbacks.onError('Listening timed out. Tap the mic and try again.');
      }
    }, timeoutMs);

    if (isCapacitorNative()) {
      try {
        const perm = await requestMicrophonePermission();
        if (perm !== 'granted') {
          await this.stop();
          callbacks.onError('Microphone permission is required for voice commands.');
          return;
        }

        const stateH = await VibeVoiceNative.addListener('voiceState', (ev) => {
          if (ev?.state === 'listening') callbacks.onStart?.();
        });
        const partialH = await VibeVoiceNative.addListener('voicePartial', (ev) => {
          if (ev?.transcript) callbacks.onPartial?.(String(ev.transcript));
        });
        const resultH = await VibeVoiceNative.addListener('voiceResult', async (ev) => {
          const text = String(ev?.transcript || '').trim();
          await this.stop();
          if (text) {
            callbacks.onResult(text);
          } else {
            callbacks.onError('I could not catch that command.');
          }
          callbacks.onEnd?.();
        });
        const errorH = await VibeVoiceNative.addListener('voiceError', async (ev) => {
          const msg = String(ev?.message || 'Speech recognition failed');
          await this.stop();
          callbacks.onError(msg);
          callbacks.onEnd?.();
        });

        this.nativeListeners = [stateH, partialH, resultH, errorH];
        await VibeVoiceNative.startListening({ language, partialResults: true });
      } catch (err: any) {
        await this.stop();
        callbacks.onError(err?.message || 'Unable to start Android speech recognition.');
        callbacks.onEnd?.();
      }
      return;
    }

    const SpeechCtor = getWebSpeechConstructor();
    if (!SpeechCtor) {
      await this.stop();
      callbacks.onError('Voice recognition is not supported in this browser.');
      callbacks.onEnd?.();
      return;
    }

    try {
      const rec = new SpeechCtor();
      this.webRecognizer = rec;
      rec.lang = language;
      rec.continuous = false;
      rec.interimResults = true;
      rec.maxAlternatives = 2;

      let settled = false;
      let latestTranscript = '';

      rec.onstart = () => {
        callbacks.onStart?.();
      };

      rec.onresult = (event: any) => {
        let interim = '';
        let finalText = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const chunk = event.results[i][0]?.transcript || '';
          if (event.results[i].isFinal) {
            finalText += chunk;
          } else {
            interim += chunk;
          }
        }
        latestTranscript = (finalText || interim).trim();
        if (latestTranscript) {
          callbacks.onPartial?.(latestTranscript);
        }
        if (finalText.trim() && !settled) {
          settled = true;
          this.stop().catch(() => {});
          callbacks.onResult(finalText.trim());
          callbacks.onEnd?.();
        }
      };

      rec.onerror = (event: any) => {
        if (settled) return;
        settled = true;
        const code = event?.error;
        this.stop().catch(() => {});
        if (code === 'not-allowed' || code === 'service-not-allowed') {
          callbacks.onError('Microphone permission denied.');
        } else if (code === 'no-speech') {
          callbacks.onError('No speech detected.');
        } else if (code !== 'aborted') {
          callbacks.onError(`Voice recognition error (${code || 'unknown'}).`);
        }
        callbacks.onEnd?.();
      };

      rec.onend = () => {
        if (!settled) {
          settled = true;
          this.stop().catch(() => {});
          if (latestTranscript) {
            callbacks.onResult(latestTranscript);
          }
          callbacks.onEnd?.();
        }
      };

      rec.start();
    } catch (err: any) {
      await this.stop();
      callbacks.onError(err?.message || 'Unable to access microphone.');
      callbacks.onEnd?.();
    }
  }

  public async stop(): Promise<void> {
    this.active = false;
    this.clearSafetyTimeout();

    if (this.webRecognizer) {
      const rec = this.webRecognizer;
      this.webRecognizer = null;
      try {
        rec.onresult = null;
        rec.onerror = null;
        rec.onend = null;
        rec.abort();
      } catch {}
    }

    if (isCapacitorNative()) {
      await this.cleanupNativeListeners();
      try {
        await VibeVoiceNative.cancelListening();
      } catch {}
    }
  }

  public async speak(text: string, language: VoiceFeedbackLanguage): Promise<void> {
    if (!text.trim()) return;

    if (isCapacitorNative()) {
      try {
        await VibeVoiceNative.speak({ text, language });
        // Estimate short TTS duration cleanly
        const estMs = Math.min(4200, Math.max(900, text.length * 55));
        await new Promise((r) => setTimeout(r, estMs));
      } catch {}
      return;
    }

    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    await new Promise<void>((resolve) => {
      let finished = false;
      const done = () => {
        if (!finished) {
          finished = true;
          resolve();
        }
      };
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = language;
        utter.rate = 1.04;
        utter.pitch = 1.0;
        utter.onend = done;
        utter.onerror = done;
        setTimeout(done, 4500);
        window.speechSynthesis.speak(utter);
      } catch {
        done();
      }
    });
  }

  public stopSpeaking(): void {
    if (isCapacitorNative()) {
      VibeVoiceNative.stopSpeaking().catch(() => {});
      return;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {}
    }
  }
}

export const VoiceRecognitionService = new VoiceRecognitionServiceImpl();
