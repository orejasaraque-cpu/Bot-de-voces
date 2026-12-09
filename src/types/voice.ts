export type BaseVoiceName = "Puck" | "Charon" | "Kore" | "Fenrir" | "Zephyr";

export type VoicePacing = "pausado" | "natural" | "dinamico" | "rapido";

export type TtsModelId = "gemini-3.8-flash-tts" | "gemini-3.8-flash-lite-tts";

export type StudioMode = "single" | "dual";

export interface VoiceProfile {
  id: string;
  name: string;
  category: string;
  gender: "masculino" | "femenino" | "neutro";
  baseVoice: BaseVoiceName;
  stylePrompt: string;
  pacing: VoicePacing;
  stability: number; // 0 - 100
  clarity: number; // 0 - 100 (agudeza / presencia)
  exaggeration: number; // 0 - 100
  summary: string;
  sampleScript: string;
  isCustom?: boolean;
  createdAt: string;
}

export interface GeneratedTake {
  id: string;
  title: string;
  scriptPreview: string;
  fullScript: string;
  voiceId: string;
  voiceName: string;
  baseVoice: BaseVoiceName;
  mode: StudioMode;
  modelUsed: TtsModelId;
  durationSeconds: number;
  audioUrl: string;
  createdAt: string;
}

export interface BaseVoiceOption {
  id: BaseVoiceName;
  label: string;
  timbre: string;
  register: string;
}
