export type ActivationMode =
  | 'mic_only'
  | 'wake_word'
  | 'clap'
  | 'wake_and_clap';

export type ClapSensitivity = 'low' | 'medium' | 'high';

export type VoiceFeedbackLanguage = 'en-IN' | 'en-US' | 'hi-IN';

export type AssistantStatus =
  | 'disabled'
  | 'idle'
  | 'armed'
  | 'listening'
  | 'processing'
  | 'speaking'
  | 'disambiguation'
  | 'error';

export type MicPermissionState = 'unknown' | 'prompt' | 'granted' | 'denied' | 'unsupported';

export interface VoiceAssistantSettingsConfig {
  enabled: boolean;
  wakeWordEnabled: boolean;
  clapEnabled: boolean;
  voiceFeedbackEnabled: boolean;
  feedbackLanguage: VoiceFeedbackLanguage;
  activationMode: ActivationMode;
  clapSensitivity: ClapSensitivity;
  clapWindowMs: number;
}

export type ParsedVoiceIntent =
  | { type: 'PAUSE' }
  | { type: 'RESUME' }
  | { type: 'NEXT' }
  | { type: 'PREVIOUS' }
  | { type: 'SEEK_DELTA'; seconds: number }
  | { type: 'VOLUME_DELTA'; delta: number }
  | { type: 'VOLUME_SET'; level: number }
  | { type: 'SHUFFLE_ON' }
  | { type: 'LIKE_CURRENT' }
  | { type: 'UNLIKE_CURRENT' }
  | { type: 'PLAY_LIKED' }
  | { type: 'PLAY_TRENDING' }
  | { type: 'PLAY_RANDOM' }
  | { type: 'PLAY_MOOD'; mood: string; rawQuery: string }
  | { type: 'PLAY_GENRE'; genre: string }
  | { type: 'PLAY_VIBE'; vibeName: string }
  | { type: 'PLAY_QUERY'; query: string }
  | { type: 'ADD_TO_VIBE'; vibeName?: string }
  | { type: 'CREATE_VIBE'; title?: string }
  | { type: 'NAVIGATE'; route: string; label: string }
  | { type: 'SELECT_OPTION'; index: number }
  | { type: 'UNKNOWN'; transcript: string };

export interface DisambiguationOption {
  id: string;
  title: string;
  artist: string;
  album?: string;
  durationSec: number;
  coverUrl: string;
  audioUrl: string;
  genre?: string;
  source?: string;
}

export interface ExecutionResult {
  ok: boolean;
  responseText: string;
  speakable?: boolean;
  options?: DisambiguationOption[];
}
