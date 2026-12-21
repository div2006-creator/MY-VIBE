import type { ActivationMode, VoiceAssistantSettingsConfig } from './types';

export const DEFAULT_VOICE_SETTINGS: VoiceAssistantSettingsConfig = {
  enabled: false, // Master switch defaults strictly OFF
  wakeWordEnabled: false, // Wake word defaults OFF
  clapEnabled: false, // Clap activation defaults OFF
  voiceFeedbackEnabled: true, // Spoken responses default ON once assistant is enabled
  feedbackLanguage: 'en-IN',
  activationMode: 'mic_only',
  clapSensitivity: 'medium',
  clapWindowMs: 750,
};

export function getVoiceSettingsStorageKey(userId?: string | null): string {
  return userId ? `vibe_voice_settings_${userId}` : 'vibe_voice_settings_default';
}

export function deriveActivationMode(
  wakeWordEnabled: boolean,
  clapEnabled: boolean
): ActivationMode {
  if (wakeWordEnabled && clapEnabled) return 'wake_and_clap';
  if (wakeWordEnabled) return 'wake_word';
  if (clapEnabled) return 'clap';
  return 'mic_only';
}

export function normalizeVoiceSettings(
  partial: Partial<VoiceAssistantSettingsConfig>
): VoiceAssistantSettingsConfig {
  const merged: VoiceAssistantSettingsConfig = {
    ...DEFAULT_VOICE_SETTINGS,
    ...partial,
  };

  // Clamp double-clap window between 400ms and 1100ms
  merged.clapWindowMs = Math.min(1100, Math.max(400, Number(merged.clapWindowMs) || 750));

  // Enforce strict invariant: Wake Word and Clap cannot stay active when Master is OFF
  if (!merged.enabled) {
    merged.wakeWordEnabled = false;
    merged.clapEnabled = false;
  }

  return merged;
}

export function loadVoiceSettings(userId?: string | null): VoiceAssistantSettingsConfig {
  try {
    const raw = localStorage.getItem(getVoiceSettingsStorageKey(userId));
    if (!raw) return { ...DEFAULT_VOICE_SETTINGS };
    return normalizeVoiceSettings(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_VOICE_SETTINGS };
  }
}

export function saveVoiceSettings(
  settings: VoiceAssistantSettingsConfig,
  userId?: string | null
): VoiceAssistantSettingsConfig {
  const normalized = normalizeVoiceSettings(settings);
  try {
    localStorage.setItem(getVoiceSettingsStorageKey(userId), JSON.stringify(normalized));
  } catch {}
  return normalized;
}
