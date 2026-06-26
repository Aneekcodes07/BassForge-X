import { SoundDNA } from './types';

export const DEFAULT_SOUND_DNA: SoundDNA = {
  version: 1,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  confidence: 0,
  preferences: {
    bass: 0.0,         // normalized -1.0 to 1.0 (from EQ / bass engines)
    warmth: 0.0,       // normalized -1.0 to 1.0
    clarity: 0.0,      // normalized -1.0 to 1.0
    treble: 0.0,       // normalized -1.0 to 1.0
    stereoWidth: 0.5,  // normalized 0.0 to 1.0 (0% to 200% stereo width)
    dynamics: 0.5,     // normalized 0.0 to 1.0 (limiter / loudness)
    dialogue: 0.0      // normalized 0.0 to 1.0 (dialogue enhancer usage)
  },
  listeningHabits: {
    musicMinutes: 0,
    movieMinutes: 0,
    gamingMinutes: 0,
    podcastMinutes: 0
  },
  favoriteModes: {},
  favoritePresets: {},
  deviceUsage: {}
};

/**
 * Calculates updated EMA value: newValue = oldValue * 0.95 + latestChoice * 0.05
 */
export function calculateEma(oldVal: number, latestChoice: number): number {
  const rounded = oldVal * 0.95 + latestChoice * 0.05;
  return Number(rounded.toFixed(4));
}

/**
 * Applies updates to the Sound DNA structure based on user actions.
 */
export function updateSoundDna(dna: SoundDNA, action: { type: string; payload: any }): SoundDNA {
  const nextDna = {
    ...dna,
    updatedAt: new Date().toISOString(),
    favoriteModes: { ...dna.favoriteModes },
    favoritePresets: { ...dna.favoritePresets },
    deviceUsage: { ...dna.deviceUsage },
    preferences: { ...dna.preferences },
    listeningHabits: { ...dna.listeningHabits }
  };

  switch (action.type) {
    case 'INCREMENT_MINUTES': {
      const { category, minutes } = action.payload;
      if (category === 'music') {
        nextDna.listeningHabits.musicMinutes += minutes;
      } else if (category === 'movie') {
        nextDna.listeningHabits.movieMinutes += minutes;
      } else if (category === 'gaming') {
        nextDna.listeningHabits.gamingMinutes += minutes;
      } else if (category === 'podcast') {
        nextDna.listeningHabits.podcastMinutes += minutes;
      }
      break;
    }

    case 'ADJUST_EQ_BAND': {
      const { bandId, gain } = action.payload; // gain: -12 to +12
      const latestChoice = gain / 12; // normalized -1.0 to 1.0
      
      // Determine which preference to update based on frequency band
      if (bandId === 'band-31' || bandId === 'band-62') {
        nextDna.preferences.bass = calculateEma(nextDna.preferences.bass, latestChoice);
      } else if (bandId === 'band-125' || bandId === 'band-250') {
        nextDna.preferences.warmth = calculateEma(nextDna.preferences.warmth, latestChoice);
      } else if (bandId === 'band-500' || bandId === 'band-1k' || bandId === 'band-2k') {
        nextDna.preferences.clarity = calculateEma(nextDna.preferences.clarity, latestChoice);
      } else if (bandId === 'band-4k' || bandId === 'band-8k' || bandId === 'band-16k') {
        nextDna.preferences.treble = calculateEma(nextDna.preferences.treble, latestChoice);
      }
      break;
    }

    case 'ADJUST_BASS': {
      const { subBassBoost, bassEnhance } = action.payload; // 0 to 12
      const avgSubEnhance = (subBassBoost + bassEnhance) / 2;
      const latestChoice = avgSubEnhance / 12; // normalized 0.0 to 1.0
      nextDna.preferences.bass = calculateEma(nextDna.preferences.bass, latestChoice);
      break;
    }

    case 'ADJUST_WIDTH': {
      const { width } = action.payload; // 0 to 2.0
      const latestChoice = width / 2; // normalized 0.0 to 1.0
      nextDna.preferences.stereoWidth = calculateEma(nextDna.preferences.stereoWidth, latestChoice);
      break;
    }

    case 'TOGGLE_DIALOGUE': {
      const { enabled } = action.payload;
      const latestChoice = enabled ? 1.0 : 0.0;
      nextDna.preferences.dialogue = calculateEma(nextDna.preferences.dialogue, latestChoice);
      break;
    }

    case 'TOGGLE_LIMITER': {
      const { enabled } = action.payload;
      const latestChoice = enabled ? 1.0 : 0.0;
      nextDna.preferences.dynamics = calculateEma(nextDna.preferences.dynamics, latestChoice);
      break;
    }

    case 'SET_MODE': {
      const { mode } = action.payload;
      if (mode) {
        nextDna.favoriteModes[mode] = (nextDna.favoriteModes[mode] || 0) + 1;
        
        // Listening mode choices implicitly reflect preferences:
        if (mode === 'bass') {
          nextDna.preferences.bass = calculateEma(nextDna.preferences.bass, 0.7);
        } else if (mode === 'voice') {
          nextDna.preferences.dialogue = calculateEma(nextDna.preferences.dialogue, 0.8);
          nextDna.preferences.clarity = calculateEma(nextDna.preferences.clarity, 0.6);
        } else if (mode === 'gaming') {
          nextDna.preferences.stereoWidth = calculateEma(nextDna.preferences.stereoWidth, 0.75);
        } else if (mode === 'cinema') {
          nextDna.preferences.stereoWidth = calculateEma(nextDna.preferences.stereoWidth, 0.65);
          nextDna.preferences.bass = calculateEma(nextDna.preferences.bass, 0.5);
        } else if (mode === 'music') {
          nextDna.preferences.clarity = calculateEma(nextDna.preferences.clarity, 0.4);
        } else if (mode === 'none') {
          // Flatten preferences slightly
          nextDna.preferences.bass = calculateEma(nextDna.preferences.bass, 0.0);
          nextDna.preferences.dialogue = calculateEma(nextDna.preferences.dialogue, 0.0);
          nextDna.preferences.stereoWidth = calculateEma(nextDna.preferences.stereoWidth, 0.5);
        }
      }
      break;
    }

    case 'SET_PRESET': {
      const { presetId } = action.payload;
      if (presetId) {
        nextDna.favoritePresets[presetId] = (nextDna.favoritePresets[presetId] || 0) + 1;
      }
      break;
    }

    case 'SET_DEVICE': {
      const { device } = action.payload;
      if (device) {
        nextDna.deviceUsage[device] = (nextDna.deviceUsage[device] || 0) + 1;
      }
      break;
    }
  }

  // Calculate confidence score dynamically
  const totalMinutes =
    nextDna.listeningHabits.musicMinutes +
    nextDna.listeningHabits.movieMinutes +
    nextDna.listeningHabits.gamingMinutes +
    nextDna.listeningHabits.podcastMinutes;

  const totalDeviceSelects = Object.values(nextDna.deviceUsage).reduce((a, b) => a + b, 0);
  const totalPresetSelects = Object.values(nextDna.favoritePresets).reduce((a, b) => a + b, 0);
  const totalModeSelects = Object.values(nextDna.favoriteModes).reduce((a, b) => a + b, 0);
  
  const totalActions = totalDeviceSelects + totalPresetSelects + totalModeSelects;
  
  // Confidences scales with usage: 1 minute = 1%, 1 action = 2%. Max 100%.
  nextDna.confidence = Math.min(100, Math.floor(totalMinutes + totalActions * 2));

  return nextDna;
}
