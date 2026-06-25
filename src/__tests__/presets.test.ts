import { describe, it, expect } from 'vitest';
import { DEFAULT_PRESETS, DEFAULT_PROFILES, DEFAULT_AUDIO_STATE } from '../shared/constants';

describe('BassForge X Parametric DSP Presets & Profiles Suite', () => {
  it('should verify the default parametric audio state structure', () => {
    expect(DEFAULT_AUDIO_STATE).toBeDefined();
    expect(DEFAULT_AUDIO_STATE.enabled).toBe(true);
    expect(DEFAULT_AUDIO_STATE.preGain).toBe(0);
    expect(DEFAULT_AUDIO_STATE.equalizer).toBeDefined();
    expect(Array.isArray(DEFAULT_AUDIO_STATE.equalizer)).toBe(true);
    expect(DEFAULT_AUDIO_STATE.equalizer.length).toBe(10);
    
    // Check band properties
    const testBand = DEFAULT_AUDIO_STATE.equalizer.find(b => b.id === 'band-1k');
    expect(testBand).toBeDefined();
    expect(testBand?.frequency).toBe(1000);
    expect(testBand?.gain).toBe(0);
    expect(testBand?.Q).toBe(1.414);
    expect(testBand?.type).toBe('peaking');

    // Check upgraded sub-bass and spatial room properties
    expect(DEFAULT_AUDIO_STATE.bass.subBassBoost).toBe(3);
    expect(DEFAULT_AUDIO_STATE.bass.harmonicsMix).toBe(35);
    expect(DEFAULT_AUDIO_STATE.bass.monoCrossover).toBe(120);
    
    expect(DEFAULT_AUDIO_STATE.spatial.width).toBe(1.0);
    expect(DEFAULT_AUDIO_STATE.spatial.roomSize).toBe(40);
    expect(DEFAULT_AUDIO_STATE.spatial.hrtfEnabled).toBe(false);
    
    expect(DEFAULT_AUDIO_STATE.limiter.lookaheadMs).toBe(5);
    expect(DEFAULT_AUDIO_STATE.loudness.enabled).toBe(false);
  });

  it('should verify all pre-tuned presets contain correct band arrays and ranges', () => {
    expect(DEFAULT_PRESETS.length).toBeGreaterThanOrEqual(12);
    
    DEFAULT_PRESETS.forEach((preset) => {
      expect(preset.id).toBeDefined();
      expect(preset.name).toBeDefined();
      expect(preset.isCustom).toBe(false);
      expect(preset.state).toBeDefined();
      expect(Array.isArray(preset.state.equalizer)).toBe(true);
      expect(preset.state.equalizer.length).toBe(10);
      
      preset.state.equalizer.forEach((band) => {
        expect(band.id).toBeDefined();
        expect(band.frequency).toBeGreaterThan(0);
        expect(band.gain).toBeGreaterThanOrEqual(-12);
        expect(band.gain).toBeLessThanOrEqual(12);
        expect(band.Q).toBeGreaterThan(0);
        expect(band.type).toBeDefined();
      });
      
      // Check bass configuration boundaries
      expect(preset.state.bass.subBassBoost).toBeGreaterThanOrEqual(0);
      expect(preset.state.bass.subBassBoost).toBeLessThanOrEqual(12);
      expect(preset.state.bass.harmonicsMix).toBeGreaterThanOrEqual(0);
      expect(preset.state.bass.harmonicsMix).toBeLessThanOrEqual(100);
    });
  });

  it('should verify default website profiles map to valid preset IDs', () => {
    expect(DEFAULT_PROFILES.length).toBe(7); // youtube, spotify, netflix, twitch, soundcloud, primevideo, applemusic
    
    DEFAULT_PROFILES.forEach((profile) => {
      expect(profile.domain).toBeDefined();
      expect(profile.displayName).toBeDefined();
      expect(profile.presetId).toBeDefined();
      
      const matchedPreset = DEFAULT_PRESETS.find((p) => p.id === profile.presetId);
      expect(matchedPreset).toBeDefined();
    });
  });

  it('should verify the reference mode preset and abCompareMode default state', () => {
    expect(DEFAULT_AUDIO_STATE.abCompareMode).toBe('none');
    expect(DEFAULT_AUDIO_STATE.compDb).toBe(0);

    const referencePreset = DEFAULT_PRESETS.find(p => p.id === 'reference');
    expect(referencePreset).toBeDefined();
    expect(referencePreset?.name).toBe('Reference Mode (Default)');
    expect(referencePreset?.state.listeningMode).toBe('none');
    expect(referencePreset?.state.bass.subBassBoost).toBe(0);
    expect(referencePreset?.state.bass.bassEnhance).toBe(0);
    expect(referencePreset?.state.spatial.depth).toBe(0);
  });
});
