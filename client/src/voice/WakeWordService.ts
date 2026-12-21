import type { PluginListenerHandle } from '@capacitor/core';
import { isCapacitorNative } from '../utils/apiConfig';
import type { VoiceFeedbackLanguage } from './types';
import { containsWakePhrase, stripWakePhrase } from './VoiceCommandParser';
import { VibeVoiceNative, requestMicrophonePermission } from './VoiceRecognitionService';

export interface WakeWordOptions {
  language: VoiceFeedbackLanguage;
  onWakeWordDetected: (inlineCommand?: string) => void;
  onError?: (msg: string) => void;
}

class WakeWordServiceImpl {
  private running = false;
  private paused = false;
  private webRec: any = null;
  private restartTimer: ReturnType<typeof setTimeout> | null = null;
  private nativeResultHandle: PluginListenerHandle | null = null;
  private nativePartialHandle: PluginListenerHandle | null = null;
  private nativeErrorHandle: PluginListenerHandle | null = null;
  private currentOptions: WakeWordOptions | null = null;

  public isRunning(): boolean {
    return this.running;
  }

  public async start(options: WakeWordOptions): Promise<boolean> {
    await this.stop();
    this.currentOptions = options;
    this.paused = false;

    const perm = await requestMicrophonePermission();
    if (perm !== 'granted') {
      options.onError?.('Microphone permission denied for wake-word detection.');
      return false;
    }

    this.running = true;

    if (isCapacitorNative()) {
      this.startNativeLoop();
      return true;
    }

    return this.startWebWatcher();
  }

  public pause(): void {
    this.paused = true;
    this.clearTimers();
    this.stopWebRec();
    if (isCapacitorNative()) {
      VibeVoiceNative.cancelListening().catch(() => {});
    }
  }

  public resume(): void {
    if (!this.running || !this.currentOptions) return;
    this.paused = false;
    if (isCapacitorNative()) {
      this.scheduleNextTick(350);
    } else {
      this.startWebWatcher();
    }
  }

  public async stop(): Promise<void> {
    this.running = false;
    this.paused = false;
    this.currentOptions = null;
    this.clearTimers();
    this.stopWebRec();

    for (const h of [this.nativeResultHandle, this.nativePartialHandle, this.nativeErrorHandle]) {
      if (h) {
        try {
          await h.remove();
        } catch {}
      }
    }
    this.nativeResultHandle = null;
    this.nativePartialHandle = null;
    this.nativeErrorHandle = null;

    if (isCapacitorNative()) {
      try {
        await VibeVoiceNative.cancelListening();
      } catch {}
    }
  }

  private clearTimers() {
    if (this.restartTimer) {
      clearTimeout(this.restartTimer);
      this.restartTimer = null;
    }
  }

  private stopWebRec() {
    if (this.webRec) {
      try {
        this.webRec.onresult = null;
        this.webRec.onerror = null;
        this.webRec.onend = null;
        this.webRec.abort();
      } catch {}
      this.webRec = null;
    }
  }

  private startWebWatcher(): boolean {
    if (typeof window === 'undefined' || !this.running || this.paused) return false;
    const win = window as any;
    const SpeechCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechCtor) {
      this.currentOptions?.onError?.('Foreground wake-word recognition is unsupported in this browser.');
      this.running = false;
      return false;
    }

    try {
      const rec = new SpeechCtor();
      this.webRec = rec;
      rec.lang = this.currentOptions?.language || 'en-IN';
      rec.continuous = true;
      rec.interimResults = true;

      rec.onresult = (event: any) => {
        if (!this.running || this.paused) return;
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const text = String(event.results[i][0]?.transcript || '').trim();
          const isFinal = Boolean(event.results[i].isFinal);
          if (containsWakePhrase(text)) {
            const remainder = isFinal ? stripWakePhrase(text) : '';
            this.pause();
            this.currentOptions?.onWakeWordDetected(remainder.length >= 2 ? remainder : undefined);
            return;
          }
        }
      };

      rec.onerror = (event: any) => {
        const code = event?.error;
        if (code === 'not-allowed' || code === 'service-not-allowed') {
          this.currentOptions?.onError?.('Microphone permission denied.');
          this.stop().catch(() => {});
          return;
        }
        if (this.running && !this.paused) {
          this.scheduleNextTick(700);
        }
      };

      rec.onend = () => {
        if (this.running && !this.paused) {
          this.scheduleNextTick(500);
        }
      };

      rec.start();
      return true;
    } catch {
      return false;
    }
  }

  private async startNativeLoop() {
    if (!this.running || this.paused || !this.currentOptions) return;

    try {
      this.nativePartialHandle = await VibeVoiceNative.addListener('voicePartial', (ev) => {
        if (!this.running || this.paused) return;
        const text = String(ev?.transcript || '');
        if (containsWakePhrase(text)) {
          this.pause();
          this.currentOptions?.onWakeWordDetected();
        }
      });

      this.nativeResultHandle = await VibeVoiceNative.addListener('voiceResult', (ev) => {
        if (!this.running || this.paused) return;
        const text = String(ev?.transcript || '');
        if (containsWakePhrase(text)) {
          const remainder = stripWakePhrase(text);
          this.pause();
          this.currentOptions?.onWakeWordDetected(remainder.length >= 2 ? remainder : undefined);
        } else {
          this.scheduleNextTick(450);
        }
      });

      this.nativeErrorHandle = await VibeVoiceNative.addListener('voiceError', (ev) => {
        if (!this.running || this.paused) return;
        const code = Number(ev?.code || 0);
        // 9 = insufficient permissions
        if (code === 9) {
          this.currentOptions?.onError?.('Microphone permission denied.');
          this.stop().catch(() => {});
          return;
        }
        this.scheduleNextTick(650);
      });

      await VibeVoiceNative.startListening({
        language: this.currentOptions.language,
        partialResults: true,
      });
    } catch {
      if (this.running && !this.paused) {
        this.scheduleNextTick(1200);
      }
    }
  }

  private scheduleNextTick(delayMs: number) {
    this.clearTimers();
    this.restartTimer = setTimeout(() => {
      if (!this.running || this.paused) return;
      if (isCapacitorNative()) {
        VibeVoiceNative.startListening({
          language: this.currentOptions?.language || 'en-IN',
          partialResults: true,
        }).catch(() => this.scheduleNextTick(1200));
      } else {
        this.startWebWatcher();
      }
    }, delayMs);
  }
}

export const WakeWordService = new WakeWordServiceImpl();
