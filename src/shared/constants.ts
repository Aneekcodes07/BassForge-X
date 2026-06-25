import { AudioState, Preset, WebsiteProfile, EqBand } from './types';

export const INITIAL_EQ_BANDS: EqBand[] = [
  { id: 'band-31', frequency: 31, gain: 0, Q: 1.414, type: 'peaking' },
  { id: 'band-62', frequency: 62, gain: 0, Q: 1.414, type: 'peaking' },
  { id: 'band-125', frequency: 125, gain: 0, Q: 1.414, type: 'peaking' },
  { id: 'band-250', frequency: 250, gain: 0, Q: 1.414, type: 'peaking' },
  { id: 'band-500', frequency: 500, gain: 0, Q: 1.414, type: 'peaking' },
  { id: 'band-1k', frequency: 1000, gain: 0, Q: 1.414, type: 'peaking' },
  { id: 'band-2k', frequency: 2000, gain: 0, Q: 1.414, type: 'peaking' },
  { id: 'band-4k', frequency: 4000, gain: 0, Q: 1.414, type: 'peaking' },
  { id: 'band-8k', frequency: 8000, gain: 0, Q: 1.414, type: 'peaking' },
  { id: 'band-16k', frequency: 16000, gain: 0, Q: 1.414, type: 'peaking' }
];

export const DEFAULT_AUDIO_STATE: AudioState = {
  enabled: true,
  preGain: 0,
  equalizer: INITIAL_EQ_BANDS,
  bass: {
    subBassBoost: 3,
    bassEnhance: 3,
    mode: 'pure',
    harmonicsMix: 35,
    monoCrossover: 120
  },
  spatial: {
    width: 1.0,
    depth: 0,
    mode: 'studio',
    roomSize: 40,
    hrtfEnabled: false
  },
  limiter: {
    enabled: true,
    threshold: -0.5,
    lookaheadMs: 5,
    releaseMs: 100
  },
  loudness: {
    enabled: false,
    targetLUFS: -14,
    mode: 'streaming'
  },
  aiOptimize: false,
  aiMode: 'disabled',
  audibilityTestMode: false,
  listeningMode: 'music',
  deviceType: 'none',
  smartImproveActive: false,
  dialogueEnhancer: false,
  dialogueStrength: 'balanced',
  adaptiveEngineEnabled: true,
  personalProfile: {
    completed: false,
    deviceType: 'none',
    bassBoost: 0,
    warmthBoost: 0,
    trebleBoost: 0,
    widthBoost: 0,
    dialogueBoost: 0,
    answers: {}
  },
  showAdvanced: false,
  hasCompletedOnboarding: false,
  abCompareMode: 'none',
  compDb: 0
};

// Map EQ gain curves to bands helper
const createPresetEq = (gains: number[]): EqBand[] => {
  return INITIAL_EQ_BANDS.map((band, idx) => ({
    ...band,
    gain: gains[idx] !== undefined ? gains[idx] : 0
  }));
};

export const DEFAULT_PRESETS: Preset[] = [
  {
    id: 'reference',
    name: 'Reference Mode (Default)',
    isCustom: false,
    state: {
      ...DEFAULT_AUDIO_STATE,
      listeningMode: 'none',
      bass: { ...DEFAULT_AUDIO_STATE.bass, subBassBoost: 0, bassEnhance: 0, harmonicsMix: 0 },
      spatial: { ...DEFAULT_AUDIO_STATE.spatial, width: 1.0, depth: 0 },
      equalizer: INITIAL_EQ_BANDS
    }
  },
  {
    id: 'flat',
    name: 'Flat (Default)',
    isCustom: false,
    state: {
      ...DEFAULT_AUDIO_STATE,
      bass: { ...DEFAULT_AUDIO_STATE.bass, subBassBoost: 0, bassEnhance: 0, harmonicsMix: 0 },
      spatial: { ...DEFAULT_AUDIO_STATE.spatial, width: 1.0, depth: 0 },
      equalizer: INITIAL_EQ_BANDS
    }
  },
  {
    id: 'pure-bass',
    name: 'Pure Bass',
    isCustom: false,
    state: {
      ...DEFAULT_AUDIO_STATE,
      bass: { ...DEFAULT_AUDIO_STATE.bass, subBassBoost: 3.5, bassEnhance: 1.5, mode: 'pure', harmonicsMix: 20 },
      equalizer: createPresetEq([3, 1.5, 0, -0.5, 0, 0, 0, 0.5, 1, 1])
    }
  },
  {
    id: 'deep-bass',
    name: 'Deep Bass',
    isCustom: false,
    state: {
      ...DEFAULT_AUDIO_STATE,
      bass: { ...DEFAULT_AUDIO_STATE.bass, subBassBoost: 5, bassEnhance: 1, mode: 'deep', harmonicsMix: 25 },
      equalizer: createPresetEq([5, 2, 0, -1, -1, 0, 0, 0, 0.5, 0.5])
    }
  },
  {
    id: 'edm',
    name: 'EDM Bass',
    isCustom: false,
    state: {
      ...DEFAULT_AUDIO_STATE,
      bass: { ...DEFAULT_AUDIO_STATE.bass, subBassBoost: 4.5, bassEnhance: 3, mode: 'edm', harmonicsMix: 25 },
      spatial: { ...DEFAULT_AUDIO_STATE.spatial, width: 1.2, depth: 15, mode: 'studio' },
      equalizer: createPresetEq([4, 3, 1, -1.5, -1, 0, 1, 1.5, 2, 2])
    }
  },
  {
    id: 'hiphop',
    name: 'Hip Hop',
    isCustom: false,
    state: {
      ...DEFAULT_AUDIO_STATE,
      bass: { ...DEFAULT_AUDIO_STATE.bass, subBassBoost: 5, bassEnhance: 2.5, mode: 'deep', harmonicsMix: 30 },
      equalizer: createPresetEq([4, 3, 1.5, 0, -1, 0, 0.5, 1, 1.5, 1])
    }
  },
  {
    id: 'pop',
    name: 'Pop',
    isCustom: false,
    state: {
      ...DEFAULT_AUDIO_STATE,
      bass: { ...DEFAULT_AUDIO_STATE.bass, subBassBoost: 2.5, bassEnhance: 2, mode: 'pure', harmonicsMix: 20 },
      equalizer: createPresetEq([1, 2, 1, -0.5, 0, 1, 1.5, 1, 1, 1.5])
    }
  },
  {
    id: 'rock',
    name: 'Rock',
    isCustom: false,
    state: {
      ...DEFAULT_AUDIO_STATE,
      bass: { ...DEFAULT_AUDIO_STATE.bass, subBassBoost: 2, bassEnhance: 2.5, mode: 'pure', harmonicsMix: 20 },
      equalizer: createPresetEq([1.5, 2, 1, 0.5, -0.5, 0.5, 1, 1.5, 2, 2])
    }
  },
  {
    id: 'audiophile',
    name: 'Audiophile Reference',
    isCustom: false,
    state: {
      ...DEFAULT_AUDIO_STATE,
      bass: { ...DEFAULT_AUDIO_STATE.bass, subBassBoost: 0, bassEnhance: 0, mode: 'audiophile', harmonicsMix: 0 },
      spatial: { ...DEFAULT_AUDIO_STATE.spatial, width: 1.0, depth: 0, mode: 'studio', roomSize: 20 },
      equalizer: createPresetEq([0, 0, 0, 0, 0, 0, 0, 0, 0, 0])
    }
  },
  {
    id: 'gaming',
    name: 'Gaming 3D',
    isCustom: false,
    state: {
      ...DEFAULT_AUDIO_STATE,
      bass: { ...DEFAULT_AUDIO_STATE.bass, subBassBoost: 2.5, bassEnhance: 2, mode: 'pure', harmonicsMix: 15 },
      spatial: { ...DEFAULT_AUDIO_STATE.spatial, width: 1.25, depth: 20, mode: 'gaming', roomSize: 50, hrtfEnabled: true },
      equalizer: createPresetEq([1, 1.5, 0.5, -1, 0.5, 1, 2, 2.5, 2, 1.5])
    }
  },
  {
    id: 'cinema',
    name: 'Cinema Surround',
    isCustom: false,
    state: {
      ...DEFAULT_AUDIO_STATE,
      bass: { ...DEFAULT_AUDIO_STATE.bass, subBassBoost: 4, bassEnhance: 2.5, mode: 'cinema', harmonicsMix: 25 },
      spatial: { ...DEFAULT_AUDIO_STATE.spatial, width: 1.25, depth: 25, mode: 'cinema', roomSize: 60 },
      equalizer: createPresetEq([3, 2, 1, 0.5, 1.5, 2, 1.5, 1, 2, 2])
    }
  },
  {
    id: 'podcast',
    name: 'Podcast Focus',
    isCustom: false,
    state: {
      ...DEFAULT_AUDIO_STATE,
      bass: { ...DEFAULT_AUDIO_STATE.bass, subBassBoost: 0, bassEnhance: 0, mode: 'audiophile', harmonicsMix: 0 },
      spatial: { ...DEFAULT_AUDIO_STATE.spatial, width: 0.8, depth: 0, mode: 'studio', roomSize: 10 },
      equalizer: createPresetEq([-4, -3, -1, 1.5, 3, 3.5, 3, 2, 1, -1])
    }
  },
  {
    id: 'vocal-boost',
    name: 'Vocal Boost',
    isCustom: false,
    state: {
      ...DEFAULT_AUDIO_STATE,
      bass: { ...DEFAULT_AUDIO_STATE.bass, subBassBoost: 0, bassEnhance: 1, mode: 'audiophile', harmonicsMix: 10 },
      equalizer: createPresetEq([-3, -1.5, 0, 1.5, 3, 3.5, 3, 2.5, 1.5, 0])
    }
  },
  {
    id: 'night-mode',
    name: 'Night Mode',
    isCustom: false,
    state: {
      ...DEFAULT_AUDIO_STATE,
      bass: { ...DEFAULT_AUDIO_STATE.bass, subBassBoost: 1, bassEnhance: 1, mode: 'pure', harmonicsMix: 10 },
      limiter: { ...DEFAULT_AUDIO_STATE.limiter, threshold: -14, releaseMs: 150 },
      loudness: { enabled: true, targetLUFS: -20, mode: 'speech' },
      equalizer: createPresetEq([-3, -2, -1, 0, 0.5, 0.5, 0, -1, -2, -3])
    }
  }
];

export const DEFAULT_PROFILES: WebsiteProfile[] = [
  { domain: 'youtube.com', displayName: 'YouTube', presetId: 'cinema' },
  { domain: 'spotify.com', displayName: 'Spotify Web', presetId: 'pure-bass' },
  { domain: 'netflix.com', displayName: 'Netflix', presetId: 'cinema' },
  { domain: 'twitch.tv', displayName: 'Twitch', presetId: 'gaming' },
  { domain: 'soundcloud.com', displayName: 'SoundCloud', presetId: 'edm' },
  { domain: 'primevideo.com', displayName: 'Prime Video', presetId: 'cinema' },
  { domain: 'music.apple.com', displayName: 'Apple Music', presetId: 'flat' }
];
