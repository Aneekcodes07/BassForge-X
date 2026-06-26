export type BassMode = 'pure' | 'deep' | 'cinema' | 'edm' | 'extreme' | 'audiophile';

export type SpatialMode = 'studio' | 'cinema' | 'gaming' | 'concert';

export type LoudnessMode = 'streaming' | 'music' | 'cinema' | 'speech';

export interface EqBand {
  id: string;
  frequency: number;  // center freq in Hz
  gain: number;       // gain in dB (-12 to 12)
  Q: number;          // quality factor (0.1 to 10.0)
  type: 'peaking' | 'lowshelf' | 'highshelf' | 'lowpass' | 'highpass';
}

export type EqualizerSettings = EqBand[];

export interface BassSettings {
  subBassBoost: number;  // 0 to 12 dB
  bassEnhance: number;   // 0 to 12 dB
  mode: BassMode;
  harmonicsMix: number;  // 0 to 100% (psychoacoustic harmonics mix)
  monoCrossover: number; // 20 to 250 Hz (bass mono protection frequency)
}

export interface SpatialSettings {
  width: number;        // 0 to 2.0 (stereo width factor)
  depth: number;        // 0 to 100% (room decay/reflection wet)
  mode: SpatialMode;
  roomSize: number;     // 10 to 100% (room size simulation)
  hrtfEnabled: boolean; // toggle HRTF virtual surround
}

export interface LimiterSettings {
  enabled: boolean;
  threshold: number;   // -20 to 0 dB
  lookaheadMs: number; // 1 to 10 ms look-ahead delay
  releaseMs: number;   // 10 to 500 ms release speed
}

export interface LoudnessSettings {
  enabled: boolean;
  targetLUFS: number;  // -24 to -10 LUFS
  mode: LoudnessMode;
}

export type AIMode = 'auto-apply' | 'recommend' | 'disabled';

export interface PersonalSoundProfile {
  completed: boolean;
  deviceType: 'wired-earbuds' | 'wireless-earbuds' | 'gaming-headset' | 'closed-headphones' | 'open-headphones' | 'laptop-speakers' | 'bluetooth-speaker' | 'none';
  bassBoost: number;
  warmthBoost: number;
  trebleBoost: number;
  widthBoost: number;
  dialogueBoost: number;
  answers: Record<number, 'a' | 'b'>;
}

export interface SoundDNA {
  version: number;
  createdAt: string;
  updatedAt: string;

  confidence: number;

  preferences: {
    bass: number;
    warmth: number;
    clarity: number;
    treble: number;
    stereoWidth: number;
    dynamics: number;
    dialogue: number;
  };

  listeningHabits: {
    musicMinutes: number;
    movieMinutes: number;
    gamingMinutes: number;
    podcastMinutes: number;
  };

  favoriteModes: Record<string, number>;
  favoritePresets: Record<string, number>;
  deviceUsage: Record<string, number>;
}

export interface Recommendation {
  id: string;
  type: string;
  title: string;
  text: string;
  reasons: string[];
  actionType: 'apply_listening_mode' | 'apply_bass_profile' | 'apply_preset' | 'apply_dialogue' | 'suggest_setup' | 'other';
  actionValue: any;
  applied: boolean;
  dismissed: boolean;
}

export interface AudioState {
  enabled: boolean;
  preGain: number;       // -12 to 12 dB
  equalizer: EqualizerSettings;
  bass: BassSettings;
  spatial: SpatialSettings;
  limiter: LimiterSettings;
  loudness: LoudnessSettings;
  aiOptimize: boolean;   // Deprecated/Compatibility AI toggle
  aiMode: AIMode;        // Modern AI mode settings
  audibilityTestMode?: boolean; // Temporary Audibility Test Mode (3x gains)
  listeningMode?: 'music' | 'cinema' | 'voice' | 'gaming' | 'bass' | 'none';
  deviceType?: 'wired-earbuds' | 'wireless-earbuds' | 'gaming-headset' | 'closed-headphones' | 'open-headphones' | 'laptop-speakers' | 'bluetooth-speaker' | 'earbuds' | 'headset' | 'studio' | 'laptop' | 'speaker' | 'none';
  smartImproveActive?: boolean;
  dialogueEnhancer?: boolean;
  dialogueStrength?: 'low' | 'balanced' | 'strong';
  adaptiveEngineEnabled?: boolean;
  personalProfile?: PersonalSoundProfile;
  showAdvanced?: boolean;
  hasCompletedOnboarding?: boolean;
  abCompareMode?: 'none' | 'a' | 'b';
  compDb?: number;
}

export interface Preset {
  id: string;
  name: string;
  isCustom: boolean;
  state: AudioState;
  
  // Preset Metadata (Phase 4 / Phase 6)
  author?: string;
  date?: string;
  description?: string;
  category?: string;
}

export interface ProfileSettings {
  preGain: number;
  equalizer: EqualizerSettings;
  bass: BassSettings;
  spatial: SpatialSettings;
  activePresetId: string;
  lastUpdated?: string;
}

export interface WebsiteProfile {
  domain: string;
  displayName: string;
  presetId: string;
  volumeMemory?: number;
  customSettings?: ProfileSettings;
}

export interface PerformanceStats {
  dspLatencyMs: number;
  cpuUsagePercent: number;
  memoryUsageMb: number;
}

export interface TelemetryData {
  lufsShortTerm: number;
  lufsIntegrated: number;
  correlation: number;
  classification: string;
  classificationScores?: Record<string, number>;
  aiRecommendation?: string;
  audioQualityScore?: number;
  audioQualityRecommendations?: string[];
  performance?: PerformanceStats;
  
  debugMediaElementsCount?: number;
  debugAudioContextState?: string;
  debugDspConnected?: boolean;
  debugFftActive?: boolean;
  debugSampleRate?: number;
  debugBufferSize?: number;
  debugAudioLevel?: number;
  
  // DSP Inspector live Web Audio graph parameters
  dspPreGain?: number;
  dspEqGains?: number[];
  dspSubBassBoost?: number;
  dspBassEnhance?: number;
  dspBassMode?: string;
  dspSpatialWidth?: number;
  dspSpatialDepth?: number;
  dspSpatialMode?: string;
  dspLimiterThreshold?: number;
  dspLimiterEnabled?: boolean;
  dspAudibilityTestMode?: boolean;
}

export interface MessagePayload {
  type: 'SET_AUDIO_STATE' | 'TELEMETRY_UPDATE' | 'POPUP_PORT_STATUS';
  state?: AudioState;
  telemetry?: TelemetryData;
}

