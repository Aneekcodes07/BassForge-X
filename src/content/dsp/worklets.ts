// Ambient types for AudioWorkletGlobalScope compilation
declare class AudioWorkletProcessor {
  readonly port: MessagePort;
  constructor();
  process(inputs: Float32Array[][], outputs: Float32Array[][], parameters?: Record<string, Float32Array>): boolean;
}
declare function registerProcessor(name: string, processorClass: any): void;
declare const sampleRate: number;

interface EqBandParam {
  frequency: number;
  gain: number;
  Q: number;
  type: 'peaking' | 'lowshelf' | 'highshelf' | 'lowpass' | 'highpass';
}

class BassForgeProcessor extends AudioWorkletProcessor {
  // Sample rate caching
  private sampleRateHz: number = 48000;

  // 10-Band EQ states (per channel, maximum 2 channels)
  private eqBands: EqBandParam[] = [];
  private eqCoefs: { b0: number; b1: number; b2: number; a1: number; a2: number }[] = [];
  private eqHistoryL: Float32Array[] = []; // [bandIndex][historyIndex]
  private eqHistoryR: Float32Array[] = [];

  // Subharmonic Synthesizer States (DBX style zero-crossing tracking)
  private lastSubpassL: number = 0;
  private lastSubpassR: number = 0;
  private subharmonicPhaseL: number = 1;
  private subharmonicPhaseR: number = 1;
  private subFilterL: number = 0;
  private subFilterR: number = 0;
  
  // Dynamic Bass Lowpass filter coefficient (150Hz crossover)
  private bassLP_L: number = 0;
  private bassLP_R: number = 0;
  private harmonicsHP_L: number = 0;
  private harmonicsHP_R: number = 0;

  // Look-Ahead Limiter Buffer States
  private delayBufferL!: Float32Array;
  private delayBufferR!: Float32Array;
  private delayBufferLength: number = 1024; // supports up to 20ms look-ahead
  private delayWriteIndex: number = 0;
  private envelopeL: number = 0;
  private envelopeR: number = 0;

  // LUFS K-Weighting Filter States (ITU-R BS.1770-4)
  // Stage 1: High shelf filter
  // Stage 2: High pass filter
  private kWeightCoefs1 = { b0: 1.0, b1: 0.0, b2: 0.0, a1: 0.0, a2: 0.0 };
  private kWeightCoefs2 = { b0: 1.0, b1: 0.0, b2: 0.0, a1: 0.0, a2: 0.0 };
  private kWeightHistoryL1 = new Float32Array(2);
  private kWeightHistoryR1 = new Float32Array(2);
  private kWeightHistoryL2 = new Float32Array(2);
  private kWeightHistoryR2 = new Float32Array(2);

  // Metering telemetry accumulators
  private telemetryInterval: number = 10; // in blocks (approx 10 * 128 samples / 48000 Hz = 26ms)
  private blockCounter: number = 0;
  private sumSquaresL: number = 0;
  private sumSquaresR: number = 0;
  private sumCrossProduct: number = 0;
  private sumSquaresDryL: number = 0;
  private sumSquaresDryR: number = 0;
  private totalSampleCounter: number = 0;

  // Parameters sent dynamically via message port
  private dspEnabled: boolean = true;
  private preGainLinear: number = 1.0;
  private subBassBoostDb: number = 0;
  private bassEnhanceDb: number = 0;
  private harmonicsMix: number = 0.35;
  private monoCrossoverFreq: number = 120;
  private spatialWidth: number = 1.0;
  private limiterEnabled: boolean = true;
  private limiterThresholdLinear: number = 0.99;
  private limiterLookaheadSamples: number = 240; // 5ms @ 48kHz default
  private limiterReleaseCoef: number = 0.9995; // ~100ms release speed
  private audibilityTestMode: boolean = false;
  private abCompareMode: 'none' | 'a' | 'b' = 'none';
  private adaptiveDialogue: number = 0;

  constructor() {
    super();
    // In AudioWorklet Global context, sampleRate is a global variable
    this.sampleRateHz = sampleRate || 48000;
    this.initLimiter();
    this.initKWeightFilters();
    this.initPort();
  }

  private initPort() {
    this.port.onmessage = (event) => {
      const data = event.data;
      if (data.type === 'UPDATE_PARAMETERS') {
        const state = data.state;
        const adaptive = data.adaptive || { preGain: 0, bass: 0, dialogue: 0, width: 0 };
        
        const testMode = !!state.audibilityTestMode;
        if (testMode !== this.audibilityTestMode) {
          console.log(`[BassForge Worklet] Audibility Test Mode updated: ${this.audibilityTestMode} -> ${testMode}`);
        }
        this.audibilityTestMode = testMode;

        const mult = testMode ? 3.0 : 1.0;
        const sMult = testMode ? 2.5 : 1.0;

        // Logging parameter updates for audit
        if (this.dspEnabled !== state.enabled) {
          console.log(`[BassForge Worklet] Bypass state change: ${this.dspEnabled} -> ${state.enabled}`);
        }

        this.dspEnabled = state.enabled;
        const abMode = state.abCompareMode || 'none';
        this.abCompareMode = abMode;

        this.adaptiveDialogue = adaptive.dialogue || 0;

        const effectivePreGain = (abMode === 'b' ? state.preGain - (state.compDb || 0) : state.preGain) + (adaptive.preGain || 0);
        this.preGainLinear = Math.pow(10, effectivePreGain / 20);
        this.subBassBoostDb = state.bass.subBassBoost * mult + (adaptive.bass || 0);
        this.bassEnhanceDb = state.bass.bassEnhance * mult + (adaptive.bass || 0);
        this.harmonicsMix = (state.bass.harmonicsMix / 100) * (testMode ? 1.5 : 1.0);
        this.monoCrossoverFreq = state.bass.monoCrossover;
        this.spatialWidth = Math.min(5.0, state.spatial.width * sMult + (adaptive.width || 0));
        this.limiterEnabled = state.limiter.enabled;
        this.limiterThresholdLinear = Math.pow(10, state.limiter.threshold / 20);

        // Convert lookahead and release ms to sample coefficients
        const lookaheadMs = state.limiter.lookaheadMs || 5;
        this.limiterLookaheadSamples = Math.min(
          this.delayBufferLength - 1,
          Math.max(1, Math.floor((lookaheadMs / 1000) * this.sampleRateHz))
        );

        const releaseMs = state.limiter.releaseMs || 100;
        // T_release = -1.0 / (F_s * ln(0.01)) ~ 100ms -> release coeff
        this.limiterReleaseCoef = Math.exp(-1.0 / ((releaseMs / 1000) * this.sampleRateHz));

        // Update Equalizer Bands
        this.eqBands = state.equalizer || [];
        this.recalculateEqCoefficients();
      }
    };
  }

  private initLimiter() {
    this.delayBufferL = new Float32Array(this.delayBufferLength);
    this.delayBufferR = new Float32Array(this.delayBufferLength);
  }

  private initKWeightFilters() {
    const fs = this.sampleRateHz;

    // ITU-R BS.1770 Stage 1: High shelf filter (Pre-filter)
    const db = 3.999843854;
    const f0 = 1681.974450955833;
    const Q = 0.7071752369554193;

    const Vh = Math.pow(10, db / 20);
    const K = Math.tan(Math.PI * f0 / fs);
    const norm = 1.0 + (K / Q) + K * K;
    
    this.kWeightCoefs1.b0 = (Vh + (Vh / Q) * K + K * K) / norm;
    this.kWeightCoefs1.b1 = 2.0 * (K * K - Vh) / norm;
    this.kWeightCoefs1.b2 = (Vh - (Vh / Q) * K + K * K) / norm;
    this.kWeightCoefs1.a1 = 2.0 * (K * K - 1.0) / norm;
    this.kWeightCoefs1.a2 = (1.0 - (K / Q) + K * K) / norm;

    // Stage 2: High pass filter (RLB weighting filter)
    const f0_2 = 38.13547087613982;
    const Q_2 = 0.5003270373253873;
    const K_2 = Math.tan(Math.PI * f0_2 / fs);
    const norm_2 = 1.0 + (K_2 / Q_2) + K_2 * K_2;

    this.kWeightCoefs2.b0 = 1.0 / norm_2;
    this.kWeightCoefs2.b1 = -2.0 / norm_2;
    this.kWeightCoefs2.b2 = 1.0 / norm_2;
    this.kWeightCoefs2.a1 = 2.0 * (K_2 * K_2 - 1.0) / norm_2;
    this.kWeightCoefs2.a2 = (1.0 - (K_2 / Q_2) + K_2 * K_2) / norm_2;
  }

  private recalculateEqCoefficients() {
    const fs = this.sampleRateHz;
    const eqMultiplier = this.audibilityTestMode ? 3.0 : 1.0;
    this.eqCoefs = this.eqBands.map((band, idx) => {
      const f0 = band.frequency;
      let gainDb = Math.min(40, Math.max(-40, band.gain * eqMultiplier));
      if (idx === 2 || idx === 3) gainDb -= 2.0 * this.adaptiveDialogue;
      if (idx === 5 || idx === 6) gainDb += 2.5 * this.adaptiveDialogue;
      const Q = band.Q;
      
      const A = Math.pow(10, gainDb / 40);
      const w0 = (2 * Math.PI * f0) / fs;
      const alpha = Math.sin(w0) / (2 * Q);
      const cosW = Math.cos(w0);

      let b0 = 1, b1 = 0, b2 = 0, a0 = 1, a1 = 0, a2 = 0;

      if (band.type === 'peaking') {
        b0 = 1 + alpha * A;
        b1 = -2 * cosW;
        b2 = 1 - alpha * A;
        a0 = 1 + alpha / A;
        a1 = -2 * cosW;
        a2 = 1 - alpha / A;
      } else if (band.type === 'lowshelf') {
        const sqrtA2 = 2 * Math.sqrt(A) * alpha;
        b0 = A * ((A + 1) - (A - 1) * cosW + sqrtA2);
        b1 = 2 * A * ((A - 1) - (A + 1) * cosW);
        b2 = A * ((A + 1) - (A - 1) * cosW - sqrtA2);
        a0 = (A + 1) + (A - 1) * cosW + sqrtA2;
        a1 = -2 * ((A - 1) + (A + 1) * cosW);
        a2 = (A + 1) + (A - 1) * cosW - sqrtA2;
      } else if (band.type === 'highshelf') {
        const sqrtA2 = 2 * Math.sqrt(A) * alpha;
        b0 = A * ((A + 1) + (A - 1) * cosW + sqrtA2);
        b1 = -2 * A * ((A - 1) + (A + 1) * cosW);
        b2 = A * ((A + 1) + (A - 1) * cosW - sqrtA2);
        a0 = (A + 1) - (A - 1) * cosW + sqrtA2;
        a1 = 2 * ((A - 1) - (A + 1) * cosW);
        a2 = (A + 1) - (A - 1) * cosW - sqrtA2;
      }

      // Normalize coefficients
      return {
        b0: b0 / a0,
        b1: b1 / a0,
        b2: b2 / a0,
        a1: a1 / a0,
        a2: a2 / a0
      };
    });

    // Reinitialize Biquad history buffer arrays if count changes
    if (this.eqHistoryL.length !== this.eqBands.length) {
      this.eqHistoryL = this.eqBands.map(() => new Float32Array(2));
      this.eqHistoryR = this.eqBands.map(() => new Float32Array(2));
    }
  }

  // Biquad sample-by-sample filter utility
  private processBiquad(x: number, coefs: typeof this.eqCoefs[0], history: Float32Array): number {
    // Direct Form II Implementation
    const w = x - coefs.a1 * history[0] - coefs.a2 * history[1];
    const y = coefs.b0 * w + coefs.b1 * history[0] + coefs.b2 * history[1];
    history[1] = history[0];
    history[0] = w;
    return y;
  }

  // K-Weight filter execution
  private runKWeighting(sampleL: number, sampleR: number): [number, number] {
    // Left Channel: Stage 1 High Shelf
    const wL1 = sampleL - this.kWeightCoefs1.a1 * this.kWeightHistoryL1[0] - this.kWeightCoefs1.a2 * this.kWeightHistoryL1[1];
    const yL1 = this.kWeightCoefs1.b0 * wL1 + this.kWeightCoefs1.b1 * this.kWeightHistoryL1[0] + this.kWeightCoefs1.b2 * this.kWeightHistoryL1[1];
    this.kWeightHistoryL1[1] = this.kWeightHistoryL1[0];
    this.kWeightHistoryL1[0] = wL1;

    // Left Channel: Stage 2 High Pass
    const wL2 = yL1 - this.kWeightCoefs2.a1 * this.kWeightHistoryL2[0] - this.kWeightCoefs2.a2 * this.kWeightHistoryL2[1];
    const yL2 = this.kWeightCoefs2.b0 * wL2 + this.kWeightCoefs2.b1 * this.kWeightHistoryL2[0] + this.kWeightCoefs2.b2 * this.kWeightHistoryL2[1];
    this.kWeightHistoryL2[1] = this.kWeightHistoryL2[0];
    this.kWeightHistoryL2[0] = wL2;

    // Right Channel: Stage 1 High Shelf
    const wR1 = sampleR - this.kWeightCoefs1.a1 * this.kWeightHistoryR1[0] - this.kWeightCoefs1.a2 * this.kWeightHistoryR1[1];
    const yR1 = this.kWeightCoefs1.b0 * wR1 + this.kWeightCoefs1.b1 * this.kWeightHistoryR1[0] + this.kWeightCoefs1.b2 * this.kWeightHistoryR1[1];
    this.kWeightHistoryR1[1] = this.kWeightHistoryR1[0];
    this.kWeightHistoryR1[0] = wR1;

    // Right Channel: Stage 2 High Pass
    const wR2 = yR1 - this.kWeightCoefs2.a1 * this.kWeightHistoryR2[0] - this.kWeightCoefs2.a2 * this.kWeightHistoryR2[1];
    const yR2 = this.kWeightCoefs2.b0 * wR2 + this.kWeightCoefs2.b1 * this.kWeightHistoryR2[0] + this.kWeightCoefs2.b2 * this.kWeightHistoryR2[1];
    this.kWeightHistoryR2[1] = this.kWeightHistoryR2[0];
    this.kWeightHistoryR2[0] = wR2;

    return [yL2, yR2];
  }

  process(inputs: Float32Array[][], outputs: Float32Array[][]): boolean {
    const input = inputs[0];
    const output = outputs[0];

    // Safety check: if no input connected, return
    if (!input || input.length === 0 || input[0].length === 0) {
      return true;
    }

    const inputL = input[0];
    const inputR = input[1] || input[0]; // fallback to mono if no right channel
    const outputL = output[0];
    const outputR = output[1];

    const bufferSize = inputL.length;

    // 1. Telemetry accumulation for dry signal
    for (let i = 0; i < bufferSize; i++) {
      this.sumSquaresDryL += inputL[i] * inputL[i];
      this.sumSquaresDryR += inputR[i] * inputR[i];
    }

    // Bypass Routing
    if (!this.dspEnabled || this.abCompareMode === 'a') {
      outputL.set(inputL);
      outputR.set(inputR);
      this.calculateTelemetry(outputL, outputR, bufferSize);
      return true;
    }

    // Single pass sample loop
    for (let i = 0; i < bufferSize; i++) {
      let xL = inputL[i] * this.preGainLinear;
      let xR = inputR[i] * this.preGainLinear;

      // 2. Pure Sub-Bass Processor (Asymmetric DBX-style zero-crossing flip)
      // Lowpass filter signal at crossover (80Hz)
      const alphaSub = 0.012; // ~80Hz Lowpass coeff at 48kHz
      const subL_LP = this.bassLP_L + alphaSub * (xL - this.bassLP_L);
      this.bassLP_L = subL_LP;
      const subR_LP = this.bassLP_R + alphaSub * (xR - this.bassLP_R);
      this.bassLP_R = subR_LP;

      // Track zero-crossings for fundamental polarity flip
      const signL = subL_LP >= 0 ? 1 : -1;
      if (this.lastSubpassL * signL < 0 && signL > 0) { // Positive zero crossing
        this.subharmonicPhaseL = -this.subharmonicPhaseL; // flip sub-octave phase
      }
      this.lastSubpassL = subL_LP;

      const signR = subR_LP >= 0 ? 1 : -1;
      if (this.lastSubpassR * signR < 0 && signR > 0) {
        this.subharmonicPhaseR = -this.subharmonicPhaseR;
      }
      this.lastSubpassR = subR_LP;

      // Synthesize Subharmonic sine-like weight
      const subharmonicL = subL_LP * this.subharmonicPhaseL;
      const subharmonicR = subR_LP * this.subharmonicPhaseR;

      // Smooth the subharmonic to avoid glitches from phase flips
      const subharmonicSmoothL = this.subFilterL + alphaSub * (subharmonicL - this.subFilterL);
      this.subFilterL = subharmonicSmoothL;
      const subharmonicSmoothR = this.subFilterR + alphaSub * (subharmonicR - this.subFilterR);
      this.subFilterR = subharmonicSmoothR;

      // Add sub-bass boost
      const subGainVal = Math.pow(10, this.subBassBoostDb / 20) - 1.0;
      xL += subharmonicSmoothL * subGainVal;
      xR += subharmonicSmoothR * subGainVal;

      // 3. Psychoacoustic Bass Enhancer (MaxxBass style upper harmonics synthesis)
      // Crossover low-pass filter at 150Hz
      const alphaCross = 0.022; // ~150Hz LP
      const lowL = this.harmonicsHP_L + alphaCross * (xL - this.harmonicsHP_L);
      this.harmonicsHP_L = lowL;
      const lowR = this.harmonicsHP_R + alphaCross * (xR - this.harmonicsHP_R);
      this.harmonicsHP_R = lowR;

      // Generate quadratic/cubic harmonics to emulate missing fundamentals (symmetric to prevent DC offset)
      const harmL = lowL + 0.6 * lowL * Math.abs(lowL) - 0.2 * lowL * lowL * lowL;
      const harmR = lowR + 0.6 * lowR * Math.abs(lowR) - 0.2 * lowR * lowR * lowR;

      // Mix harmonics back in based on the harmonicsMix parameter
      const bassEnhanceVal = Math.pow(10, this.bassEnhanceDb / 20) - 1.0;
      xL += harmL * this.harmonicsMix * bassEnhanceVal;
      xR += harmR * this.harmonicsMix * bassEnhanceVal;

      // 4. Parametric 10-Band EQ
      for (let bandIdx = 0; bandIdx < this.eqCoefs.length; bandIdx++) {
        const coefs = this.eqCoefs[bandIdx];
        xL = this.processBiquad(xL, coefs, this.eqHistoryL[bandIdx]);
        xR = this.processBiquad(xR, coefs, this.eqHistoryR[bandIdx]);
      }

      // 5. Stereo Widener (Mid-Side separation + low frequency mono safe)
      // Calculate Lowpass filter to separate low-end mono components
      const crossoverRad = (2.0 * Math.PI * this.monoCrossoverFreq) / this.sampleRateHz;
      const alphaCrossover = Math.tan(crossoverRad) / (Math.tan(crossoverRad) + 1.0);
      
      const lowL_cross = xL * alphaCrossover; // simple single pole lowpass approximation
      const lowR_cross = xR * alphaCrossover;
      const monoBass = (lowL_cross + lowR_cross) * 0.5;

      const highL = xL - lowL_cross;
      const highR = xR - lowR_cross;

      // Split Highs to Mid-Side
      const midHigh = (highL + highR) * 0.5;
      const sideHigh = (highL - highR) * 0.5;

      // Scale side channel
      const sideWide = sideHigh * this.spatialWidth;

      // Reconstruct spatialized stereo channels
      xL = monoBass + midHigh + sideWide;
      xR = monoBass + midHigh - sideWide;

      // 6. Look-Ahead Limiter (Smooth peak attenuation)
      // Push processed sample to delay line buffer
      const writeIdx = this.delayWriteIndex;
      this.delayBufferL[writeIdx] = xL;
      this.delayBufferR[writeIdx] = xR;

      // Read delayed sample
      const readIdx = (writeIdx - this.limiterLookaheadSamples + this.delayBufferLength) % this.delayBufferLength;
      const delayedL = this.delayBufferL[readIdx];
      const delayedR = this.delayBufferR[readIdx];

      // Shift index forward
      this.delayWriteIndex = (writeIdx + 1) % this.delayBufferLength;

      // Calculate peak envelope in the lookahead buffer (brickwall limiter side-chain)
      const absL = Math.abs(xL);
      const absR = Math.abs(xR);

      // Exponential Envelope Tracker
      if (absL > this.envelopeL) {
        this.envelopeL = absL; // instant attack
      } else {
        this.envelopeL = this.envelopeL * this.limiterReleaseCoef + absL * (1.0 - this.limiterReleaseCoef);
      }

      if (absR > this.envelopeR) {
        this.envelopeR = absR;
      } else {
        this.envelopeR = this.envelopeR * this.limiterReleaseCoef + absR * (1.0 - this.limiterReleaseCoef);
      }

      // Max envelope across L & R channels to maintain stereo balance
      const maxEnvelope = Math.max(this.envelopeL, this.envelopeR);
      
      let gainReduction = 1.0;
      if (this.limiterEnabled && maxEnvelope > this.limiterThresholdLinear) {
        gainReduction = this.limiterThresholdLinear / maxEnvelope;
      }

      // Apply gain reduction and limit output below safety threshold
      let outL = delayedL * gainReduction;
      let outR = delayedR * gainReduction;

      // Hard safety clip at 0.99 (~ -0.1 dBFS)
      const limitVal = 0.99;
      if (outL > limitVal) outL = limitVal;
      else if (outL < -limitVal) outL = -limitVal;

      if (outR > limitVal) outR = limitVal;
      else if (outR < -limitVal) outR = -limitVal;

      outputL[i] = outL;
      outputR[i] = outR;
    }

    // 7. Metering and Telemetry Calculation
    this.calculateTelemetry(outputL, outputR, bufferSize);

    return true;
  }

  private calculateTelemetry(outL: Float32Array, outR: Float32Array, bufferSize: number) {
    this.blockCounter++;
    this.totalSampleCounter += bufferSize;

    // Apply K-weighting to stereo output samples
    for (let i = 0; i < bufferSize; i++) {
      const [kL, kR] = this.runKWeighting(outL[i], outR[i]);
      this.sumSquaresL += kL * kL;
      this.sumSquaresR += kR * kR;
      this.sumCrossProduct += outL[i] * outR[i];
    }

    // Periodically post telemetry frames to visualizer port
    if (this.blockCounter >= this.telemetryInterval) {
      const meanSquareL = this.sumSquaresL / this.totalSampleCounter;
      const meanSquareR = this.sumSquaresR / this.totalSampleCounter;
      
      // Calculate K-weighted LUFS (Integrated / Short-term approximation)
      // LUFS = -0.691 + 10 * log10(meanSquareL + meanSquareR)
      const energySum = meanSquareL + meanSquareR;
      const lufs = energySum > 0.0000000001 ? -0.691 + 10.0 * Math.log10(energySum) : -70.0;

      // Calculate Stereo Correlation: sum(L * R) / sqrt(sum(L^2) * sum(R^2))
      const denL = this.sumSquaresDryL;
      const denR = this.sumSquaresDryR;
      const correlation = (denL > 0 && denR > 0) ? this.sumCrossProduct / Math.sqrt(denL * denR) : 1.0;

      this.port.postMessage({
        type: 'TELEMETRY_UPDATE',
        telemetry: {
          lufsShortTerm: lufs,
          lufsIntegrated: lufs, // in short-term block we approximate
          correlation: Math.min(1.0, Math.max(-1.0, correlation)),
          classification: '' // will be calculated in pop-up or AI analyzer
        }
      });

      // Reset accumulators
      this.blockCounter = 0;
      this.sumSquaresL = 0;
      this.sumSquaresR = 0;
      this.sumCrossProduct = 0;
      this.sumSquaresDryL = 0;
      this.sumSquaresDryR = 0;
      this.totalSampleCounter = 0;
    }
  }
}

// In AudioWorklet Global Scope, registerProcessor is a global function
registerProcessor('bassforge-processor', BassForgeProcessor);
