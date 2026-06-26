import { create } from 'zustand';
import { AudioState, BassSettings, SpatialSettings, LimiterSettings, LoudnessSettings, Preset, WebsiteProfile, EqBand, TelemetryData, PersonalSoundProfile, SoundDNA, Recommendation } from '../../shared/types';
import { DEFAULT_AUDIO_STATE, DEFAULT_PRESETS, DEFAULT_PROFILES } from '../../shared/constants';
import { DEFAULT_SOUND_DNA, updateSoundDna } from '../../shared/soundDna';
import { generateRecommendations } from '../../shared/recommendationEngine';

interface State {
  audioState: AudioState;
  presets: Preset[];
  profiles: WebsiteProfile[];
  activePresetId: string;
  autoSwitchProfiles: boolean;
  activeTabDomain: string;
  initialized: boolean;
  telemetry: TelemetryData;
  soundDna: SoundDNA;
  recommendations: Recommendation[];
}

interface Actions {
  initStore: () => Promise<void>;
  setAudioState: (state: Partial<AudioState> | ((prev: AudioState) => AudioState)) => void;
  setEqBandGain: (bandId: string, gain: number) => void;
  setEqBandFreq: (bandId: string, freq: number) => void;
  setEqBandQ: (bandId: string, Q: number) => void;
  setEqBandType: (bandId: string, type: EqBand['type']) => void;
  setBassSetting: <K extends keyof BassSettings>(key: K, value: BassSettings[K]) => void;
  setSpatialSetting: <K extends keyof SpatialSettings>(key: K, value: SpatialSettings[K]) => void;
  setLimiterSetting: <K extends keyof LimiterSettings>(key: K, value: LimiterSettings[K]) => void;
  setLoudnessSetting: <K extends keyof LoudnessSettings>(key: K, value: LoudnessSettings[K]) => void;
  selectPreset: (presetId: string) => void;
  saveCustomPreset: (name: string, author?: string, description?: string, category?: string) => void;
  deletePreset: (presetId: string) => void;
  renamePreset: (presetId: string, newName: string) => void;
  exportPresets: () => string;
  importPresets: (jsonStr: string) => boolean;
  exportFullSettings: () => string;
  importFullSettings: (jsonStr: string) => boolean;
  updateProfilePreset: (domain: string, presetId: string) => void;
  toggleAutoSwitchProfiles: (enabled: boolean) => void;
  setListeningMode: (mode: 'music' | 'cinema' | 'voice' | 'gaming' | 'bass' | 'none') => void;
  setDeviceType: (device: 'wired-earbuds' | 'wireless-earbuds' | 'gaming-headset' | 'closed-headphones' | 'open-headphones' | 'laptop-speakers' | 'bluetooth-speaker' | 'earbuds' | 'headset' | 'studio' | 'laptop' | 'speaker' | 'none') => void;
  setDialogueStrength: (strength: 'low' | 'balanced' | 'strong') => void;
  setAdaptiveEngineEnabled: (enabled: boolean) => void;
  savePersonalProfile: (profile: PersonalSoundProfile) => void;
  toggleSmartImprove: () => void;
  toggleDialogueEnhancer: () => void;
  toggleShowAdvanced: () => void;
  setHasCompletedOnboarding: (completed: boolean) => void;
  fixAudioQualityAutomatically: () => void;
  setAbCompareMode: (mode: 'none' | 'a' | 'b') => void;
  applyRecommendation: (recId: string) => void;
  dismissRecommendation: (recId: string) => void;
  resetSoundDna: () => void;
  importSoundDna: (jsonStr: string) => boolean;
}

const applyOutcomes = (state: AudioState): AudioState => {
  let nextState = { ...state };
  
  // 1. Apply Listening Mode Template
  const mode = state.listeningMode || 'music';
  
  // Initialize equalizer bands from template
  let baseEq = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  let baseBass = { ...state.bass };
  let baseSpatial = { ...state.spatial };
  let baseLimiter = { ...state.limiter };
  
  if (mode === 'music') {
    baseEq = [1.0, 0.5, 0, 0, 0, 0, 0, 0.5, 1.0, 1.0];
    baseBass = { subBassBoost: 3.0, bassEnhance: 1.5, mode: 'pure', harmonicsMix: 20, monoCrossover: 120 };
    baseSpatial = { ...state.spatial, width: 1.1, depth: 10, mode: 'studio', roomSize: 40 };
  } else if (mode === 'cinema') {
    baseEq = [3.0, 2.0, 1.0, 0.5, 1.5, 2.0, 1.5, 1.0, 2.0, 2.0];
    baseBass = { subBassBoost: 4.0, bassEnhance: 2.5, mode: 'cinema', harmonicsMix: 25, monoCrossover: 100 };
    baseSpatial = { ...state.spatial, width: 1.25, depth: 25, mode: 'cinema', roomSize: 60 };
  } else if (mode === 'voice') {
    baseEq = [-4.0, -3.0, -1.0, 1.5, 3.5, 4.0, 3.5, 2.5, 1.0, -1.0];
    baseBass = { subBassBoost: 0, bassEnhance: 0.5, mode: 'audiophile', harmonicsMix: 10, monoCrossover: 120 };
    baseSpatial = { ...state.spatial, width: 0.8, depth: 5, mode: 'studio', roomSize: 10 };
  } else if (mode === 'gaming') {
    baseEq = [1.0, 1.5, 0.5, -1.0, 0.5, 1.5, 2.5, 3.0, 2.5, 1.5];
    baseBass = { subBassBoost: 2.5, bassEnhance: 2.0, mode: 'pure', harmonicsMix: 15, monoCrossover: 120 };
    baseSpatial = { ...state.spatial, width: 1.25, depth: 20, mode: 'gaming', roomSize: 50, hrtfEnabled: true };
  } else if (mode === 'bass') {
    baseEq = [4.5, 3.5, 1.5, 0, -1.0, 0, 0, 0.5, 1.0, 1.0];
    baseBass = { subBassBoost: 5.5, bassEnhance: 3.0, mode: 'deep', harmonicsMix: 35, monoCrossover: 120 };
    baseSpatial = { ...state.spatial, width: 1.15, depth: 10, mode: 'studio', roomSize: 40 };
  } else if (mode === 'none') {
    baseEq = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    baseBass = { ...state.bass, subBassBoost: 0, bassEnhance: 0, harmonicsMix: 0 };
    baseSpatial = { ...state.spatial, width: 1.0, depth: 0 };
  }
  
  // 2. Apply Playback Device Calibration Offsets (Including 7 new v3.0 devices)
  const device = state.deviceType || 'none';
  if (device === 'wired-earbuds' || device === 'earbuds') {
    baseEq[0] += 1.0;
    baseEq[1] += 0.5;
    baseEq[7] -= 1.0;
    baseEq[8] += 0.5;
  } else if (device === 'wireless-earbuds') {
    baseEq[2] -= 1.0;
    baseEq[7] += 1.0;
    baseEq[8] += 1.0;
  } else if (device === 'gaming-headset' || device === 'headset') {
    baseEq[1] += 1.0;
    baseEq[6] += 1.5;
    baseEq[8] += 1.5;
    baseSpatial.width = Math.min(2.0, baseSpatial.width * 1.2);
    baseSpatial.hrtfEnabled = true;
  } else if (device === 'closed-headphones') {
    baseEq[2] -= 1.5;
    baseEq[3] -= 0.5;
    baseEq[8] += 0.5;
    baseBass.subBassBoost = Math.min(12, baseBass.subBassBoost + 1.0);
  } else if (device === 'open-headphones') {
    baseEq[1] += 1.0;
    baseEq[2] += 0.5;
    baseEq[8] += 1.0;
    baseEq[9] += 1.5;
    baseSpatial.width = Math.min(2.0, baseSpatial.width * 1.05);
  } else if (device === 'laptop-speakers' || device === 'laptop') {
    baseEq[0] = -12.0;
    baseEq[1] = -12.0;
    baseEq[2] -= 6.0;
    baseEq[3] -= 3.0;
    baseEq[5] += 2.0;
    baseEq[6] += 2.0;
    baseBass.subBassBoost = 0;
    baseBass.bassEnhance = 0;
    baseBass.harmonicsMix = 0;
  } else if (device === 'bluetooth-speaker' || device === 'speaker') {
    baseEq[2] += 1.5;
    baseEq[5] += 1.0;
    baseEq[9] += 1.0;
  }
  
  // 3. Apply Smart Dialogue Engine Strength (If enabled manually - Adaptive engine also manages this dynamically)
  if (state.dialogueEnhancer) {
    const strength = state.dialogueStrength || 'balanced';
    if (strength === 'low') {
      baseEq[2] -= 1.0;
      baseEq[3] -= 1.0;
      baseEq[5] += 1.5;
      baseEq[6] += 1.5;
    } else if (strength === 'balanced') {
      baseEq[2] -= 2.0;
      baseEq[3] -= 2.0;
      baseEq[5] += 2.5;
      baseEq[6] += 2.5;
    } else if (strength === 'strong') {
      baseEq[2] -= 3.5;
      baseEq[3] -= 3.5;
      baseEq[5] += 4.0;
      baseEq[6] += 4.0;
    }
  }
  
  // 4. Apply Smart Improve Audio
  if (state.smartImproveActive) {
    baseEq[5] += 1.0;
    baseEq[7] += 1.0;
    baseSpatial.width = Math.max(1.25, baseSpatial.width);
    baseBass.monoCrossover = Math.max(120, baseBass.monoCrossover);
    baseLimiter.enabled = true;
    baseLimiter.threshold = Math.min(-1.0, baseLimiter.threshold);
  }
  
  // 5. Apply Personal Sound Profile Calibration Offsets (if wizard completed)
  if (state.personalProfile && state.personalProfile.completed) {
    const prof = state.personalProfile;
    baseBass.subBassBoost = Math.min(12, baseBass.subBassBoost + prof.bassBoost);
    baseBass.bassEnhance = Math.min(12, baseBass.bassEnhance + prof.bassBoost);
    baseEq[1] += prof.warmthBoost;
    baseEq[2] += prof.warmthBoost * 0.7;
    baseEq[7] += prof.trebleBoost;
    baseEq[8] += prof.trebleBoost;
    baseEq[9] += prof.trebleBoost * 0.5;
    baseSpatial.width = Math.min(2.0, Math.max(0.5, baseSpatial.width + prof.widthBoost));
    if (prof.dialogueBoost > 0) {
      baseEq[4] += prof.dialogueBoost * 0.5;
      baseEq[5] += prof.dialogueBoost;
      baseEq[6] += prof.dialogueBoost * 0.7;
    }
  }
  
  // 6. PHASE 5: DSP Safety System (Verify & Reject Unsafe Changes)
  // Lock stereo width to prevent excessive side widening/phase issues
  if (baseSpatial.width > 2.0) {
    baseSpatial.width = 2.0;
  }
  // Clamp limiter to prevent pumping / clipping
  if (baseLimiter.releaseMs < 30) {
    baseLimiter.releaseMs = 30;
  }
  if (baseLimiter.threshold < -15.0) {
    baseLimiter.threshold = -15.0;
  }
  
  // Enforce brickwall limiter if total gains or pre-gain exceed clipping margins
  const maxEqGain = Math.max(...baseEq);
  const totalBass = baseBass.subBassBoost + baseBass.bassEnhance;
  if ((state.preGain > 3.0 || maxEqGain > 4.0 || totalBass > 6.0) && !baseLimiter.enabled) {
    baseLimiter.enabled = true;
    baseLimiter.threshold = Math.min(-1.0, baseLimiter.threshold);
  }

  // Clamp and format output
  const finalEq = state.equalizer.map((band, idx) => {
    const gain = Math.min(12, Math.max(-12, Number(baseEq[idx].toFixed(2))));
    return { ...band, gain };
  });
  
  baseBass.subBassBoost = Math.min(12, Math.max(0, Number(baseBass.subBassBoost.toFixed(1))));
  baseBass.bassEnhance = Math.min(12, Math.max(0, Number(baseBass.bassEnhance.toFixed(1))));
  
  nextState.equalizer = finalEq;
  nextState.bass = baseBass;
  nextState.spatial = baseSpatial;
  nextState.limiter = baseLimiter;

  // Calculate volume-matching compensation db (compDb)
  const eqComp = finalEq.reduce((sum, band) => sum + (band.gain > 0 ? band.gain : 0), 0) / 10;
  const bassComp = (baseBass.subBassBoost + baseBass.bassEnhance) / 2;
  nextState.compDb = state.preGain + eqComp + bassComp;
  
  return nextState;
};

export const useStore = create<State & Actions>((set, get) => {
  // Helper to record user actions and update Sound DNA & Recommendations
  const recordUserAction = (actionType: string, payload: any) => {
    const currentDna = get().soundDna;
    const nextDna = updateSoundDna(currentDna, { type: actionType, payload });
    
    // Generate recommendations based on the new DNA
    const currentRecs = get().recommendations;
    const nextRecs = generateRecommendations(nextDna, get().audioState, currentRecs);

    set({ soundDna: nextDna, recommendations: nextRecs });
    chrome.storage.local.set({ soundDna: nextDna, recommendations: nextRecs });
  };

  // Helper to sync the current audio stack state into the active website profile's custom settings
  const syncProfileSettings = (nextState: AudioState, presetId: string) => {
    const { activeTabDomain, profiles, autoSwitchProfiles } = get();
    if (autoSwitchProfiles && activeTabDomain) {
      const matchedProfile = profiles.find(p => activeTabDomain.includes(p.domain.toLowerCase()));
      if (matchedProfile) {
        const customSettings = {
          preGain: nextState.preGain,
          equalizer: nextState.equalizer,
          bass: nextState.bass,
          spatial: nextState.spatial,
          activePresetId: presetId,
          lastUpdated: new Date().toLocaleDateString() + ' ' + new Date().toLocaleTimeString()
        };
        const nextProfiles = profiles.map(p => p.domain === matchedProfile.domain ? { ...p, customSettings, presetId } : p);
        set({ profiles: nextProfiles });
        chrome.storage.local.set({ profiles: nextProfiles });
      }
    }
  };

  // Helper to update Zustand state, Chrome local storage, and profile settings in a single transaction
  const updateAudioStateAndSync = (nextAudio: AudioState, presetId: string) => {
    // Recalculate compDb volume-matching correction
    const eqComp = nextAudio.equalizer.reduce((sum, band) => sum + (band.gain > 0 ? band.gain : 0), 0) / 10;
    const bassComp = (nextAudio.bass.subBassBoost + nextAudio.bass.bassEnhance) / 2;
    nextAudio.compDb = nextAudio.preGain + eqComp + bassComp;

    set({ audioState: nextAudio, activePresetId: presetId });
    chrome.storage.local.set({ audioState: nextAudio, activePresetId: presetId });
    syncProfileSettings(nextAudio, presetId);
  };

  return {
    audioState: DEFAULT_AUDIO_STATE,
    presets: DEFAULT_PRESETS,
    profiles: DEFAULT_PROFILES,
    activePresetId: 'reference',
    autoSwitchProfiles: true,
    activeTabDomain: '',
    initialized: false,
    soundDna: DEFAULT_SOUND_DNA,
    recommendations: [],
    telemetry: {
      lufsShortTerm: -70.0,
      lufsIntegrated: -70.0,
      correlation: 1.0,
      classification: 'flat',
      debugMediaElementsCount: 0,
      debugAudioContextState: 'inactive',
      debugDspConnected: false,
      debugFftActive: false,
      debugSampleRate: 0,
      debugBufferSize: 0,
      debugAudioLevel: -70.0
    },

    initStore: async () => {
      if (get().initialized) return;

      // Load configurations from Chrome local storage
      chrome.storage.local.get(
        ['audioState', 'presets', 'profiles', 'autoSwitchProfiles', 'activePresetId', 'soundDna', 'recommendations'],
        (result) => {
          const audioState = (result.audioState as AudioState) || DEFAULT_AUDIO_STATE;
          const presets = (result.presets as Preset[]) || DEFAULT_PRESETS;
          const profiles = (result.profiles as WebsiteProfile[]) || DEFAULT_PROFILES;
          const autoSwitchProfiles = result.autoSwitchProfiles !== undefined ? result.autoSwitchProfiles : true;
          const activePresetId = result.activePresetId || 'reference';
          const soundDna = (result.soundDna as SoundDNA) || DEFAULT_SOUND_DNA;
          const recommendations = (result.recommendations as Recommendation[]) || [];

          set({
            audioState,
            presets,
            profiles,
            autoSwitchProfiles,
            activePresetId,
            soundDna,
            recommendations,
            initialized: true,
          });
        }
      );

      // Track active tab domain and connect telemetry port
      chrome.tabs.query({ active: true, lastFocusedWindow: true }, (tabs) => {
        const activeTab = tabs[0];
        if (activeTab && activeTab.url) {
          try {
            const url = new URL(activeTab.url);
            const host = url.hostname.toLowerCase();
            const parts = host.split('.');
            const domain = parts.slice(-2).join('.');
            set({ activeTabDomain: domain });

            // Connect to telemetry port
            if (activeTab.id) {
              const telemetryPort = chrome.tabs.connect(activeTab.id, { name: 'bassforge-telemetry' });
              telemetryPort.onMessage.addListener((msg) => {
                if (msg.type === 'TELEMETRY_FRAME') {
                  set({ telemetry: msg.telemetry });
                }
              });

              telemetryPort.onDisconnect.addListener(() => {
                const err = chrome.runtime.lastError;
                console.log('[BassForge X] Telemetry port disconnected.', err?.message);
              });
            }
          } catch (e) {
            // Ignore invalid tabs
          }
        }
      });

      // Listen for storage synchronization
      chrome.storage.onChanged.addListener((changes, areaName) => {
        if (areaName === 'local') {
          const updates: Partial<State> = {};
          if (changes.audioState) {
            updates.audioState = changes.audioState.newValue;
            
            // Match active preset dynamically based on Equalizer layout
            const currentPresets = get().presets;
            const matchedPreset = currentPresets.find(
              p => JSON.stringify(p.state.equalizer) === JSON.stringify(changes.audioState.newValue.equalizer) &&
                   JSON.stringify(p.state.bass) === JSON.stringify(changes.audioState.newValue.bass) &&
                   JSON.stringify(p.state.spatial) === JSON.stringify(changes.audioState.newValue.spatial)
            );
            if (matchedPreset) {
              updates.activePresetId = matchedPreset.id;
            } else {
              updates.activePresetId = 'custom';
            }
          }
          if (changes.presets) {
            updates.presets = changes.presets.newValue;
          }
          if (changes.profiles) {
            updates.profiles = changes.profiles.newValue;
          }
          if (changes.autoSwitchProfiles) {
            updates.autoSwitchProfiles = changes.autoSwitchProfiles.newValue;
          }
          if (changes.soundDna) {
            updates.soundDna = changes.soundDna.newValue;
          }
          if (changes.recommendations) {
            updates.recommendations = changes.recommendations.newValue;
          }
          if (Object.keys(updates).length > 0) {
            set(updates);
          }
        }
      });
    },

    setAudioState: (update) => {
      const nextState = typeof update === 'function' ? update(get().audioState) : { ...get().audioState, ...update };
      updateAudioStateAndSync(nextState, 'custom');
    },

    setEqBandGain: (bandId, gain) => {
      const nextEq = get().audioState.equalizer.map(b => b.id === bandId ? { ...b, gain } : b);
      updateAudioStateAndSync({ ...get().audioState, equalizer: nextEq }, 'custom');
      recordUserAction('ADJUST_EQ_BAND', { bandId, gain });
    },

    setEqBandFreq: (bandId, frequency) => {
      const nextEq = get().audioState.equalizer.map(b => b.id === bandId ? { ...b, frequency } : b);
      updateAudioStateAndSync({ ...get().audioState, equalizer: nextEq }, 'custom');
    },

    setEqBandQ: (bandId, Q) => {
      const nextEq = get().audioState.equalizer.map(b => b.id === bandId ? { ...b, Q } : b);
      updateAudioStateAndSync({ ...get().audioState, equalizer: nextEq }, 'custom');
    },

    setEqBandType: (bandId, type) => {
      const nextEq = get().audioState.equalizer.map(b => b.id === bandId ? { ...b, type } : b);
      updateAudioStateAndSync({ ...get().audioState, equalizer: nextEq }, 'custom');
    },

    setBassSetting: (key, value) => {
      const nextBass = { ...get().audioState.bass, [key]: value };
      updateAudioStateAndSync({ ...get().audioState, bass: nextBass }, 'custom');
      if (key === 'subBassBoost' || key === 'bassEnhance') {
        recordUserAction('ADJUST_BASS', {
          subBassBoost: nextBass.subBassBoost,
          bassEnhance: nextBass.bassEnhance
        });
      }
    },

    setSpatialSetting: (key, value) => {
      const nextSpatial = { ...get().audioState.spatial, [key]: value };
      updateAudioStateAndSync({ ...get().audioState, spatial: nextSpatial }, 'custom');
      if (key === 'width') {
        recordUserAction('ADJUST_WIDTH', { width: value });
      }
    },

    setLimiterSetting: (key, value) => {
      const nextLimiter = { ...get().audioState.limiter, [key]: value };
      updateAudioStateAndSync({ ...get().audioState, limiter: nextLimiter }, 'custom');
      if (key === 'enabled') {
        recordUserAction('TOGGLE_LIMITER', { enabled: value });
      }
    },

    setLoudnessSetting: (key, value) => {
      const nextLoudness = { ...get().audioState.loudness, [key]: value };
      updateAudioStateAndSync({ ...get().audioState, loudness: nextLoudness }, 'custom');
    },

    selectPreset: (presetId) => {
      const preset = get().presets.find((p) => p.id === presetId);
      if (!preset) return;

      const currentEnabled = get().audioState.enabled;
      const currentAiMode = get().audioState.aiMode;
      const currentAiOptimize = get().audioState.aiOptimize;
      const nextAudio = {
        ...preset.state,
        enabled: currentEnabled,
        aiMode: currentAiMode,
        aiOptimize: currentAiOptimize
      };

      updateAudioStateAndSync(nextAudio, presetId);
      recordUserAction('SET_PRESET', { presetId });
    },

    saveCustomPreset: (name, author = 'User', description = '', category = 'Flat') => {
      const id = 'custom-' + Date.now();
      const newPreset: Preset = {
        id,
        name,
        isCustom: true,
        state: JSON.parse(JSON.stringify(get().audioState)),
        author,
        date: new Date().toLocaleDateString(),
        description,
        category
      };

      const nextPresets = [...get().presets, newPreset];
      set({ presets: nextPresets, activePresetId: id });
      chrome.storage.local.set({ presets: nextPresets, activePresetId: id });
    },

    deletePreset: (presetId) => {
      const nextPresets = get().presets.filter((p) => p.id !== presetId);
      const activeId = get().activePresetId === presetId ? 'reference' : get().activePresetId;
      
      set({ presets: nextPresets, activePresetId: activeId });
      chrome.storage.local.set({ presets: nextPresets, activePresetId: activeId });

      if (activeId === 'reference') {
        get().selectPreset('reference');
      }
    },

    renamePreset: (presetId, newName) => {
      const nextPresets = get().presets.map((p) => {
        if (p.id === presetId) {
          return { ...p, name: newName };
        }
        return p;
      });

      set({ presets: nextPresets });
      chrome.storage.local.set({ presets: nextPresets });
    },

    exportPresets: () => {
      const customPresets = get().presets.filter((p) => p.isCustom);
      return JSON.stringify(customPresets, null, 2);
    },

    importPresets: (jsonStr) => {
      try {
        const imported = JSON.parse(jsonStr) as Preset[];
        if (!Array.isArray(imported)) return false;

        const validPresets = imported.filter((p) => {
          return p && p.id && p.name && p.state && p.isCustom === true;
        });

        if (validPresets.length === 0) return false;

        const currentCustoms = get().presets.filter((p) => p.isCustom);
        const builtIns = get().presets.filter((p) => !p.isCustom);

        const mergedCustoms = [...currentCustoms];
        validPresets.forEach((ip) => {
          if (!mergedCustoms.some((c) => c.id === ip.id)) {
            mergedCustoms.push(ip);
          } else {
            mergedCustoms.push({
              ...ip,
              id: 'custom-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
            });
          }
        });

        const nextPresets = [...builtIns, ...mergedCustoms];
        set({ presets: nextPresets });
        chrome.storage.local.set({ presets: nextPresets });
        return true;
      } catch (e) {
        return false;
      }
    },

    exportFullSettings: () => {
      const config = {
        audioState: get().audioState,
        presets: get().presets,
        profiles: get().profiles,
        autoSwitchProfiles: get().autoSwitchProfiles,
        soundDna: get().soundDna
      };
      return JSON.stringify(config, null, 2);
    },

    importFullSettings: (jsonStr) => {
      try {
        const config = JSON.parse(jsonStr);
        if (!config || typeof config !== 'object') return false;

        // Simple validation checks
        if (!config.audioState || !Array.isArray(config.presets) || !Array.isArray(config.profiles)) {
          return false;
        }

        const soundDna = config.soundDna || DEFAULT_SOUND_DNA;

        set({
          audioState: config.audioState,
          presets: config.presets,
          profiles: config.profiles,
          autoSwitchProfiles: config.autoSwitchProfiles !== undefined ? config.autoSwitchProfiles : true,
          soundDna,
          initialized: true
        });

        chrome.storage.local.set({
          audioState: config.audioState,
          presets: config.presets,
          profiles: config.profiles,
          autoSwitchProfiles: config.autoSwitchProfiles !== undefined ? config.autoSwitchProfiles : true,
          soundDna
        });

        return true;
      } catch (e) {
        return false;
      }
    },

    updateProfilePreset: (domain, presetId) => {
      const nextProfiles = get().profiles.map((p) => {
        if (p.domain === domain) {
          // Sync new preset state settings to profile as customSettings as well
          const preset = get().presets.find(pr => pr.id === presetId);
          const customSettings = preset ? {
            preGain: preset.state.preGain,
            equalizer: preset.state.equalizer,
            bass: preset.state.bass,
            spatial: preset.state.spatial,
            activePresetId: presetId,
            lastUpdated: new Date().toLocaleDateString() + ' ' + new Date().toLocaleTimeString()
          } : p.customSettings;
          
          return { ...p, presetId, customSettings };
        }
        return p;
      });

      set({ profiles: nextProfiles });
      chrome.storage.local.set({ profiles: nextProfiles });
    },

    toggleAutoSwitchProfiles: (enabled) => {
      set({ autoSwitchProfiles: enabled });
      chrome.storage.local.set({ autoSwitchProfiles: enabled });
    },

    setListeningMode: (mode) => {
      const current = get().audioState;
      const nextAudio = applyOutcomes({
        ...current,
        listeningMode: mode
      });
      updateAudioStateAndSync(nextAudio, mode);
      recordUserAction('SET_MODE', { mode });
    },

    setDeviceType: (device) => {
      const current = get().audioState;
      const nextAudio = applyOutcomes({
        ...current,
        deviceType: device,
        hasCompletedOnboarding: true
      });
      updateAudioStateAndSync(nextAudio, current.listeningMode || 'music');
      recordUserAction('SET_DEVICE', { device });
    },

    setDialogueStrength: (strength) => {
      const current = get().audioState;
      const nextAudio = applyOutcomes({
        ...current,
        dialogueStrength: strength
      });
      updateAudioStateAndSync(nextAudio, current.listeningMode || 'music');
    },

    setAdaptiveEngineEnabled: (enabled) => {
      const current = get().audioState;
      const nextAudio = applyOutcomes({
        ...current,
        adaptiveEngineEnabled: enabled
      });
      updateAudioStateAndSync(nextAudio, current.listeningMode || 'music');
    },

    savePersonalProfile: (profile) => {
      const current = get().audioState;
      const nextAudio = applyOutcomes({
        ...current,
        personalProfile: profile,
        deviceType: profile.deviceType,
        hasCompletedOnboarding: true
      });
      updateAudioStateAndSync(nextAudio, current.listeningMode || 'music');
    },

    toggleSmartImprove: () => {
      const current = get().audioState;
      const nextAudio = applyOutcomes({
        ...current,
        smartImproveActive: !current.smartImproveActive
      });
      updateAudioStateAndSync(nextAudio, current.listeningMode || 'music');
    },

    toggleDialogueEnhancer: () => {
      const current = get().audioState;
      const nextAudio = applyOutcomes({
        ...current,
        dialogueEnhancer: !current.dialogueEnhancer
      });
      updateAudioStateAndSync(nextAudio, current.listeningMode || 'music');
      recordUserAction('TOGGLE_DIALOGUE', { enabled: nextAudio.dialogueEnhancer });
    },

    toggleShowAdvanced: () => {
      const current = get().audioState;
      const nextState = { ...current, showAdvanced: !current.showAdvanced };
      set({ audioState: nextState });
      chrome.storage.local.set({ audioState: nextState });
    },

    setHasCompletedOnboarding: (completed) => {
      const current = get().audioState;
      const nextState = { ...current, hasCompletedOnboarding: completed };
      set({ audioState: nextState });
      chrome.storage.local.set({ audioState: nextState });
    },

    fixAudioQualityAutomatically: () => {
      const current = get().audioState;
      const nextAudio = applyOutcomes({
        ...current,
        smartImproveActive: true,
        dialogueEnhancer: true,
        limiter: {
          ...current.limiter,
          enabled: true,
          threshold: -1.5
        }
      });
      updateAudioStateAndSync(nextAudio, current.listeningMode || 'music');
    },

    setAbCompareMode: (mode) => {
      const current = get().audioState;
      const nextState = { ...current, abCompareMode: mode };
      updateAudioStateAndSync(nextState, get().activePresetId);
    },

    applyRecommendation: (recId) => {
      const rec = get().recommendations.find(r => r.id === recId);
      if (!rec) return;

      const currentAudio = get().audioState;
      let nextAudio = { ...currentAudio };

      if (rec.actionType === 'apply_listening_mode') {
        nextAudio = applyOutcomes({
          ...currentAudio,
          listeningMode: rec.actionValue
        });
      } else if (rec.actionType === 'apply_dialogue') {
        nextAudio = applyOutcomes({
          ...currentAudio,
          dialogueEnhancer: rec.actionValue,
          dialogueStrength: 'balanced'
        });
      }

      const nextRecs = get().recommendations.map(r => r.id === recId ? { ...r, applied: true } : r);
      set({ recommendations: nextRecs });
      chrome.storage.local.set({ recommendations: nextRecs });

      updateAudioStateAndSync(nextAudio, nextAudio.listeningMode || 'music');
    },

    dismissRecommendation: (recId) => {
      const nextRecs = get().recommendations.map(r => r.id === recId ? { ...r, dismissed: true } : r);
      set({ recommendations: nextRecs });
      chrome.storage.local.set({ recommendations: nextRecs });
    },

    resetSoundDna: () => {
      set({ soundDna: DEFAULT_SOUND_DNA, recommendations: [] });
      chrome.storage.local.set({ soundDna: DEFAULT_SOUND_DNA, recommendations: [] });
    },

    importSoundDna: (jsonStr) => {
      try {
        const imported = JSON.parse(jsonStr) as SoundDNA;
        if (imported && typeof imported === 'object' && imported.version && imported.preferences) {
          set({ soundDna: imported, recommendations: [] });
          chrome.storage.local.set({ soundDna: imported, recommendations: [] });
          return true;
        }
        return false;
      } catch (e) {
        return false;
      }
    }
  };
});

export default useStore;


