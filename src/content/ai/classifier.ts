import { AudioState } from '../../shared/types';

export class AudioClassifier {
  private analyser: AnalyserNode;
  private sampleRateHz: number;

  // Smoothing buffers for classification history (averaging over 3 seconds)
  private centroidHistory: number[] = [];
  private crestHistory: number[] = [];
  private subBassRatioHistory: number[] = [];
  private midBassRatioHistory: number[] = [];
  private historyLimit: number = 60; // 60 frames * 50ms = 3 seconds

  private currentCategory: string = 'flat';
  private categoryStableCounter: number = 0;
  private lastAppliedCategory: string = 'flat';

  // Live confidence scores for Phase 2 UI readout
  public latestScores: Record<string, number> = {
    rock: 0,
    edm: 0,
    hiphop: 0,
    pop: 0,
    classical: 0,
    podcast: 0,
    speech: 0,
    movie: 0
  };

  constructor(analyser: AnalyserNode, sampleRateHz: number) {
    this.analyser = analyser;
    this.sampleRateHz = sampleRateHz;
  }

  // Analyzes current frames and returns classification category
  public analyzeFrame(_audioState: AudioState, onAutoOptimizeCallback?: (presetId: string) => void): string {
    const bufferLength = this.analyser.frequencyBinCount;
    const freqData = new Uint8Array(bufferLength);
    const timeData = new Uint8Array(bufferLength);

    this.analyser.getByteFrequencyData(freqData);
    this.analyser.getByteTimeDomainData(timeData);

    const fs = this.sampleRateHz;
    const binWidth = fs / this.analyser.fftSize;

    let sumAmplitude = 0;
    let sumFrequencyAmplitude = 0;
    let subBassEnergy = 0;
    let midBassEnergy = 0;
    let vocalMidsEnergy = 0;
    let highEnergy = 0;

    for (let i = 0; i < bufferLength; i++) {
      const amp = freqData[i];
      const freq = i * binWidth;
      
      sumAmplitude += amp;
      sumFrequencyAmplitude += freq * amp;

      if (freq >= 20 && freq < 80) {
        subBassEnergy += amp;
      } else if (freq >= 80 && freq < 250) {
        midBassEnergy += amp;
      } else if (freq >= 250 && freq < 4000) {
        vocalMidsEnergy += amp;
      } else if (freq >= 4000) {
        highEnergy += amp;
      }
    }

    const spectralCentroid = sumAmplitude > 0 ? sumFrequencyAmplitude / sumAmplitude : 0;
    const subBassRatio = sumAmplitude > 0 ? subBassEnergy / sumAmplitude : 0;
    const midBassRatio = sumAmplitude > 0 ? midBassEnergy / sumAmplitude : 0;
    
    // Calculate Crest Factor from time domain
    let sumSquares = 0;
    let maxVal = 0;
    for (let i = 0; i < timeData.length; i++) {
      const val = Math.abs((timeData[i] - 128) / 128); // normalize 0 to 1
      if (val > maxVal) maxVal = val;
      sumSquares += val * val;
    }
    const rms = Math.sqrt(sumSquares / timeData.length);
    const crestFactor = rms > 0.0001 ? maxVal / rms : 1.0;

    // Zero-signal baseline check
    if (sumAmplitude < 80) {
      this.latestScores = { rock: 0, edm: 0, hiphop: 0, pop: 0, classical: 0, podcast: 0, speech: 0, movie: 0 };
      return 'flat';
    }

    // Smooth parameters using moving average
    this.centroidHistory.push(spectralCentroid);
    this.crestHistory.push(crestFactor);
    this.subBassRatioHistory.push(subBassRatio);
    this.midBassRatioHistory.push(midBassRatio);

    if (this.centroidHistory.length > this.historyLimit) {
      this.centroidHistory.shift();
      this.crestHistory.shift();
      this.subBassRatioHistory.shift();
      this.midBassRatioHistory.shift();
    }

    const avgCentroid = this.centroidHistory.reduce((a, b) => a + b, 0) / this.centroidHistory.length;
    const avgCrest = this.crestHistory.reduce((a, b) => a + b, 0) / this.crestHistory.length;
    const avgSubBassRatio = this.subBassRatioHistory.reduce((a, b) => a + b, 0) / this.subBassRatioHistory.length;
    const avgMidBassRatio = this.midBassRatioHistory.reduce((a, b) => a + b, 0) / this.midBassRatioHistory.length;

    // Phase 2 Archetype Distance-Based Scoring Engine
    const archetypes: Record<string, { centroid: number; crest: number; subBass: number; midBass: number }> = {
      speech: { centroid: 700, crest: 4.8, subBass: 0.01, midBass: 0.06 },
      podcast: { centroid: 950, crest: 4.0, subBass: 0.03, midBass: 0.10 },
      edm: { centroid: 1300, crest: 2.3, subBass: 0.22, midBass: 0.28 },
      movie: { centroid: 1400, crest: 4.5, subBass: 0.18, midBass: 0.20 },
      hiphop: { centroid: 1100, crest: 3.3, subBass: 0.17, midBass: 0.25 },
      rock: { centroid: 2200, crest: 2.8, subBass: 0.08, midBass: 0.16 },
      classical: { centroid: 1600, crest: 5.0, subBass: 0.02, midBass: 0.06 },
      pop: { centroid: 1550, crest: 2.6, subBass: 0.11, midBass: 0.18 }
    };

    const distances: Record<string, number> = {};
    let totalInverseDistance = 0;

    Object.entries(archetypes).forEach(([genre, target]) => {
      const dCentroid = Math.abs(avgCentroid - target.centroid) / 3000;
      const dCrest = Math.abs(avgCrest - target.crest) / 6;
      const dSubBass = Math.abs(avgSubBassRatio - target.subBass) / 0.5;
      const dMidBass = Math.abs(avgMidBassRatio - target.midBass) / 0.5;

      const totalDist = Math.sqrt(
        dCentroid * dCentroid * 1.5 + 
        dCrest * dCrest * 1.0 + 
        dSubBass * dSubBass * 2.0 + 
        dMidBass * dMidBass * 1.5
      );

      const similarity = 1 / (totalDist + 0.05); // prevent division by zero
      distances[genre] = similarity;
      totalInverseDistance += similarity;
    });

    // Normalize confidence scores to sum to 100%
    const confidenceScores: Record<string, number> = {};
    let runningSum = 0;
    Object.keys(archetypes).forEach((genre) => {
      const pct = Math.round((distances[genre] / totalInverseDistance) * 100);
      confidenceScores[genre] = pct;
      runningSum += pct;
    });

    // Adjust rounding difference
    if (runningSum > 0 && runningSum !== 100) {
      const diff = 100 - runningSum;
      const keys = Object.keys(confidenceScores);
      confidenceScores[keys[0]] = Math.max(0, confidenceScores[keys[0]] + diff);
    }
    
    this.latestScores = confidenceScores;

    // Determine category with the highest confidence
    let maxGenre = 'flat';
    let maxPct = 0;
    Object.entries(confidenceScores).forEach(([genre, pct]) => {
      if (pct > maxPct) {
        maxPct = pct;
        maxGenre = genre;
      }
    });

    // Heuristics safety: if maximum confidence is too low or signal is silent, default to flat
    if (maxPct < 15) {
      maxGenre = 'flat';
    }

    // Debounce state to prevent rapid toggling flutter
    if (maxGenre === this.currentCategory) {
      this.categoryStableCounter++;
    } else {
      this.currentCategory = maxGenre;
      this.categoryStableCounter = 0;
    }

    // Stable threshold: category must stay the same for 1.5 seconds (30 frames * 50ms)
    if (this.categoryStableCounter > 30 && maxGenre !== this.lastAppliedCategory) {
      this.lastAppliedCategory = maxGenre;
      console.log(`[BassForge AI] Audio classified as: ${maxGenre.toUpperCase()} (${maxPct}%)`);

      // Phase 3 Preset recommendation mapper
      let recommendedPresetId = '';
      switch (maxGenre) {
        case 'rock': recommendedPresetId = 'deep-bass'; break;
        case 'podcast': recommendedPresetId = 'vocal-boost'; break;
        case 'speech': recommendedPresetId = 'vocal-boost'; break;
        case 'movie': recommendedPresetId = 'cinema'; break;
        case 'edm': recommendedPresetId = 'edm'; break;
        case 'classical': recommendedPresetId = 'audiophile'; break;
        case 'pop': recommendedPresetId = 'pop'; break;
        case 'hiphop': recommendedPresetId = 'hiphop'; break;
      }

      // Trigger callback if we have a valid preset suggestion and it's active
      if (recommendedPresetId && onAutoOptimizeCallback) {
        onAutoOptimizeCallback(recommendedPresetId);
      }
    }

    return this.lastAppliedCategory || 'flat';
  }
}
