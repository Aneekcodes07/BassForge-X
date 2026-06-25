import { AudioState } from '../../shared/types';

export class FallbackEngine {
  private ctx: AudioContext;
  private inputNode: MediaStreamAudioSourceNode | MediaElementAudioSourceNode | GainNode;
  public outputNode: GainNode;

  // Nodes in pipeline order
  public preGainNode: GainNode;
  
  // Crossover & Bass Processor
  private crossoverLowpass80: BiquadFilterNode;
  private crossoverHighpass80: BiquadFilterNode;
  public subBassGain: GainNode;
  private subBassSaturator: WaveShaperNode;
  private subBassSum: GainNode;

  private crossoverLowpass250: BiquadFilterNode;
  private crossoverHighpass250: BiquadFilterNode;
  public midBassGain: GainNode;
  private midBassSaturator: WaveShaperNode;
  private midBassSum: GainNode;

  // 10-Band EQ
  public eqFilters: BiquadFilterNode[] = [];

  // Dynamic Compressor
  private compressor: DynamicsCompressorNode;

  // Mid-Side Stereo Widener
  private widenerInput: GainNode;
  private widenerSplitter: ChannelSplitterNode;
  private widenerLHighpass: BiquadFilterNode;
  private widenerRHighpass: BiquadFilterNode;
  private widenerLLowpass: BiquadFilterNode;
  private widenerRLowpass: BiquadFilterNode;
  private widenerMonoBassSummer: GainNode;
  private widenerMidSummer: GainNode;
  private widenerSideSummer: GainNode;
  public widenerSideGain: GainNode;
  private widenerOutL: GainNode;
  private widenerOutR: GainNode;
  private widenerMerger: ChannelMergerNode;

  // 3D Spatial Reverb
  private spatialDryGain: GainNode;
  private spatialWetGain: GainNode;
  private spatialConvolver: ConvolverNode;
  private spatialPanner: StereoPannerNode;
  private spatialSum: GainNode;

  // Smart Limiter
  public limiterCompressor: DynamicsCompressorNode;
  private limiterSaturator: WaveShaperNode;

  // Analyser
  public analyser: AnalyserNode;

  public currentState: AudioState | null = null;

  constructor(context: AudioContext, sourceNode: MediaStreamAudioSourceNode | MediaElementAudioSourceNode | GainNode) {
    this.ctx = context;
    this.inputNode = sourceNode;
    this.outputNode = this.ctx.createGain();

    // 1. Pre-Gain
    this.preGainNode = this.ctx.createGain();

    // 2. Sub Bass Processor (Crossover < 80Hz)
    this.crossoverLowpass80 = this.ctx.createBiquadFilter();
    this.crossoverLowpass80.type = 'lowpass';
    this.crossoverLowpass80.frequency.value = 80;

    this.crossoverHighpass80 = this.ctx.createBiquadFilter();
    this.crossoverHighpass80.type = 'highpass';
    this.crossoverHighpass80.frequency.value = 80;

    this.subBassGain = this.ctx.createGain();
    this.subBassSaturator = this.ctx.createWaveShaper();
    this.subBassSaturator.curve = this.generateSubharmonicCurve(15);
    this.subBassSum = this.ctx.createGain();

    // 3. Mid Bass Enhancer (Crossover 80Hz - 250Hz)
    this.crossoverLowpass250 = this.ctx.createBiquadFilter();
    this.crossoverLowpass250.type = 'lowpass';
    this.crossoverLowpass250.frequency.value = 250;

    this.crossoverHighpass250 = this.ctx.createBiquadFilter();
    this.crossoverHighpass250.type = 'highpass';
    this.crossoverHighpass250.frequency.value = 250;

    this.midBassGain = this.ctx.createGain();
    this.midBassSaturator = this.ctx.createWaveShaper();
    this.midBassSaturator.curve = this.generateSoftClipCurve(8);
    this.midBassSum = this.ctx.createGain();

    // 4. Initialize 10 Biquad filters dynamically
    // Will be fully configured during updateState based on parametric EqBand configuration
    for (let i = 0; i < 10; i++) {
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'peaking';
      filter.Q.value = 1.414;
      filter.gain.value = 0;
      this.eqFilters.push(filter);
    }

    // 5. Compressor (Bypassed by default for vocal transparency)
    this.compressor = this.ctx.createDynamicsCompressor();
    this.compressor.threshold.value = 0;
    this.compressor.knee.value = 8;
    this.compressor.ratio.value = 1.0;
    this.compressor.attack.value = 0.050;
    this.compressor.release.value = 0.250;

    // 6. Mid-Side Widener
    this.widenerInput = this.ctx.createGain();
    this.widenerSplitter = this.ctx.createChannelSplitter(2);
    
    this.widenerLLowpass = this.ctx.createBiquadFilter();
    this.widenerLLowpass.type = 'lowpass';
    this.widenerLLowpass.frequency.value = 120;

    this.widenerRLowpass = this.ctx.createBiquadFilter();
    this.widenerRLowpass.type = 'lowpass';
    this.widenerRLowpass.frequency.value = 120;

    this.widenerMonoBassSummer = this.ctx.createGain();
    this.widenerMonoBassSummer.gain.value = 0.5;

    this.widenerLHighpass = this.ctx.createBiquadFilter();
    this.widenerLHighpass.type = 'highpass';
    this.widenerLHighpass.frequency.value = 120;

    this.widenerRHighpass = this.ctx.createBiquadFilter();
    this.widenerRHighpass.type = 'highpass';
    this.widenerRHighpass.frequency.value = 120;

    this.widenerMidSummer = this.ctx.createGain();
    this.widenerMidSummer.gain.value = 0.5;

    this.widenerSideSummer = this.ctx.createGain();
    this.widenerSideSummer.gain.value = 0.5;

    this.widenerSideGain = this.ctx.createGain();
    this.widenerSideGain.gain.value = 1.0;

    this.widenerOutL = this.ctx.createGain();
    this.widenerOutR = this.ctx.createGain();
    this.widenerMerger = this.ctx.createChannelMerger(2);

    // 7. Spatial Reverb
    this.spatialDryGain = this.ctx.createGain();
    this.spatialWetGain = this.ctx.createGain();
    this.spatialConvolver = this.ctx.createConvolver();
    this.spatialConvolver.buffer = this.generateReverbImpulse(1.0, 3.0);
    this.spatialPanner = this.ctx.createStereoPanner();
    this.spatialSum = this.ctx.createGain();

    // 8. Smart Limiter
    this.limiterCompressor = this.ctx.createDynamicsCompressor();
    this.limiterCompressor.threshold.value = -0.5;
    this.limiterCompressor.knee.value = 0;
    this.limiterCompressor.ratio.value = 20;
    this.limiterCompressor.attack.value = 0.001;
    this.limiterCompressor.release.value = 0.100;

    this.limiterSaturator = this.ctx.createWaveShaper();
    this.limiterSaturator.curve = this.generateLimiterSafetyCurve();

    // 9. Analyser
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 2048;
    this.analyser.smoothingTimeConstant = 0.8;

    this.buildGraph();
  }

  private buildGraph() {
    this.inputNode.connect(this.preGainNode);

    // Sub Bass Crossover
    this.preGainNode.connect(this.crossoverLowpass80);
    this.preGainNode.connect(this.crossoverHighpass80);

    this.crossoverLowpass80.connect(this.subBassSaturator);
    this.subBassSaturator.connect(this.subBassGain);
    
    this.subBassGain.connect(this.subBassSum);
    this.crossoverHighpass80.connect(this.subBassSum);

    // Mid Bass Crossover
    this.subBassSum.connect(this.crossoverLowpass250);
    this.subBassSum.connect(this.crossoverHighpass250);

    this.crossoverLowpass250.connect(this.midBassSaturator);
    this.midBassSaturator.connect(this.midBassGain);

    this.midBassGain.connect(this.midBassSum);
    this.crossoverHighpass250.connect(this.midBassSum);

    // Cascade 10 filters
    let current = this.midBassSum;
    this.eqFilters.forEach((filter) => {
      current.connect(filter);
      current = filter;
    });

    current.connect(this.compressor);

    // Mid-Side Widener
    this.compressor.connect(this.widenerInput);
    this.widenerInput.connect(this.widenerSplitter);

    this.widenerSplitter.connect(this.widenerLLowpass, 0);
    this.widenerSplitter.connect(this.widenerRLowpass, 1);
    this.widenerLLowpass.connect(this.widenerMonoBassSummer);
    this.widenerRLowpass.connect(this.widenerMonoBassSummer);

    this.widenerSplitter.connect(this.widenerLHighpass, 0);
    this.widenerSplitter.connect(this.widenerRHighpass, 1);
    this.widenerLHighpass.connect(this.widenerMidSummer);
    this.widenerRHighpass.connect(this.widenerMidSummer);
    this.widenerLHighpass.connect(this.widenerSideSummer);
    
    const inverter = this.ctx.createGain();
    inverter.gain.value = -1.0;
    this.widenerRHighpass.connect(inverter);
    inverter.connect(this.widenerSideSummer);

    this.widenerSideSummer.connect(this.widenerSideGain);

    this.widenerMonoBassSummer.connect(this.widenerOutL);
    this.widenerMidSummer.connect(this.widenerOutL);
    this.widenerSideGain.connect(this.widenerOutL);

    this.widenerMonoBassSummer.connect(this.widenerOutR);
    this.widenerMidSummer.connect(this.widenerOutR);
    const inverterSideR = this.ctx.createGain();
    inverterSideR.gain.value = -1.0;
    this.widenerSideGain.connect(inverterSideR);
    inverterSideR.connect(this.widenerOutR);

    this.widenerOutL.connect(this.widenerMerger, 0, 0);
    this.widenerOutR.connect(this.widenerMerger, 0, 1);

    // Reverb Spatializer
    this.widenerMerger.connect(this.spatialDryGain);
    this.widenerMerger.connect(this.spatialConvolver);
    this.spatialConvolver.connect(this.spatialWetGain);
    this.spatialDryGain.connect(this.spatialPanner);
    this.spatialWetGain.connect(this.spatialPanner);
    this.spatialPanner.connect(this.spatialSum);

    // Smart Limiter
    this.spatialSum.connect(this.limiterCompressor);
    this.limiterCompressor.connect(this.limiterSaturator);

    // Output
    this.limiterSaturator.connect(this.analyser);
    this.analyser.connect(this.outputNode);
  }

  public connect(destination: AudioNode) {
    this.outputNode.connect(destination);
  }

  public disconnect() {
    this.outputNode.disconnect();
  }

  public updateState(state: AudioState, adaptive?: { adaptivePreGain?: number; adaptiveBass?: number; adaptiveDialogue?: number; adaptiveWidth?: number }) {
    const time = this.ctx.currentTime;
    const isFirstRun = !this.currentState;
    const oldState = this.currentState;
    this.currentState = state;

    const adaptivePre = adaptive?.adaptivePreGain || 0;
    const adaptiveBass = adaptive?.adaptiveBass || 0;
    const adaptiveDiag = adaptive?.adaptiveDialogue || 0;
    const adaptiveWidth = adaptive?.adaptiveWidth || 0;

    // Parameter audits with old vs new logging to console
    if (oldState) {
      if (oldState.enabled !== state.enabled) {
        console.log(`[BassForge X DSP] Master Bypass state updated: ${oldState.enabled ? 'ACTIVE' : 'BYPASSED'} -> ${state.enabled ? 'ACTIVE' : 'BYPASSED'}`);
      }
      if (oldState.preGain !== state.preGain) {
        console.log(`[BassForge X DSP] Master Gain change: ${oldState.preGain} dB -> ${state.preGain} dB`);
      }
      if (oldState.audibilityTestMode !== state.audibilityTestMode) {
        console.log(`[BassForge X DSP] Audibility Test Mode updated: ${oldState.audibilityTestMode} -> ${state.audibilityTestMode}`);
      }
      state.equalizer.forEach((band, idx) => {
        const oldBand = oldState.equalizer[idx];
        if (oldBand && oldBand.gain !== band.gain) {
          console.log(`[BassForge X DSP] EQ Band [${band.frequency}Hz] change: ${oldBand.gain} dB -> ${band.gain} dB (Target: ${band.gain * (state.audibilityTestMode ? 3 : 1)} dB)`);
        }
      });
      if (oldState.bass.subBassBoost !== state.bass.subBassBoost) {
        console.log(`[BassForge X DSP] Sub-Bass Boost change: ${oldState.bass.subBassBoost} dB -> ${state.bass.subBassBoost} dB`);
      }
      if (oldState.bass.bassEnhance !== state.bass.bassEnhance) {
        console.log(`[BassForge X DSP] Mid-Bass Enhancer change: ${oldState.bass.bassEnhance} dB -> ${state.bass.bassEnhance} dB`);
      }
      if (oldState.spatial.width !== state.spatial.width) {
        console.log(`[BassForge X DSP] Spatial Width change: ${oldState.spatial.width} -> ${state.spatial.width}`);
      }
      if (oldState.spatial.depth !== state.spatial.depth) {
        console.log(`[BassForge X DSP] Spatial Depth change: ${oldState.spatial.depth} -> ${state.spatial.depth}`);
      }
    }

    if (!state.enabled || state.abCompareMode === 'a') {
      this.preGainNode.disconnect();
      this.preGainNode.connect(this.analyser);
      this.preGainNode.gain.setTargetAtTime(1.0, time, 0.02);
      return;
    } else {
      this.preGainNode.disconnect();
      this.preGainNode.connect(this.crossoverLowpass80);
      this.preGainNode.connect(this.crossoverHighpass80);
    }

    const effectivePreGain = (state.abCompareMode === 'b' ? state.preGain - (state.compDb || 0) : state.preGain) + adaptivePre;
    const preGainLinear = Math.pow(10, effectivePreGain / 20);
    this.preGainNode.gain.setTargetAtTime(preGainLinear, time, 0.03);

    // Scaling multipliers for Audibility Test Mode
    const eqMultiplier = state.audibilityTestMode ? 3.0 : 1.0;
    const bassMultiplier = state.audibilityTestMode ? 3.0 : 1.0;
    const spatialMultiplier = state.audibilityTestMode ? 2.5 : 1.0;

    // Update Parametric EQ Bands
    state.equalizer.forEach((band, idx) => {
      if (idx < this.eqFilters.length) {
        const filter = this.eqFilters[idx];
        filter.type = band.type;
        filter.frequency.setTargetAtTime(band.frequency, time, 0.03);
        filter.Q.setTargetAtTime(band.Q, time, 0.03);
        
        let targetGain = band.gain * eqMultiplier;
        // Apply dialogue enhancer adaptive parameters
        if (idx === 2 || idx === 3) targetGain -= 2.0 * adaptiveDiag;
        if (idx === 5 || idx === 6) targetGain += 2.5 * adaptiveDiag;

        targetGain = Math.min(40, Math.max(-40, targetGain));
        filter.gain.setTargetAtTime(targetGain, time, 0.03);
      }
    });

    // Update Bass Settings
    const subBassLinear = Math.pow(10, (state.bass.subBassBoost * bassMultiplier + adaptiveBass) / 20);
    this.subBassGain.gain.setTargetAtTime(subBassLinear, time, 0.03);

    const midBassLinear = Math.pow(10, (state.bass.bassEnhance * bassMultiplier + adaptiveBass) / 20);
    this.midBassGain.gain.setTargetAtTime(midBassLinear, time, 0.03);

    this.widenerLLowpass.frequency.setTargetAtTime(state.bass.monoCrossover, time, 0.03);
    this.widenerRLowpass.frequency.setTargetAtTime(state.bass.monoCrossover, time, 0.03);
    this.widenerLHighpass.frequency.setTargetAtTime(state.bass.monoCrossover, time, 0.03);
    this.widenerRHighpass.frequency.setTargetAtTime(state.bass.monoCrossover, time, 0.03);

    let subSaturatorCurve = 15;
    let midSaturatorCurve = 8;
    switch (state.bass.mode) {
      case 'pure':
        subSaturatorCurve = 5 + state.bass.subBassBoost * 0.8;
        midSaturatorCurve = 2 + state.bass.bassEnhance * 0.4;
        break;
      case 'deep':
        subSaturatorCurve = 12 + state.bass.subBassBoost * 1.5;
        midSaturatorCurve = 1 + state.bass.bassEnhance * 0.2;
        break;
      case 'cinema':
        subSaturatorCurve = 20 + state.bass.subBassBoost * 1.2;
        midSaturatorCurve = 8 + state.bass.bassEnhance * 0.8;
        break;
      case 'edm':
        subSaturatorCurve = 15 + state.bass.subBassBoost * 1.0;
        midSaturatorCurve = 18 + state.bass.bassEnhance * 1.2;
        break;
      case 'extreme':
        subSaturatorCurve = 45 + state.bass.subBassBoost * 2.0;
        midSaturatorCurve = 35 + state.bass.bassEnhance * 1.8;
        break;
      case 'audiophile':
        subSaturatorCurve = 2 + state.bass.subBassBoost * 0.2;
        midSaturatorCurve = 1 + state.bass.bassEnhance * 0.1;
        break;
    }

    if (state.audibilityTestMode) {
      subSaturatorCurve *= 3;
      midSaturatorCurve *= 3;
    }
    this.subBassSaturator.curve = this.generateSubharmonicCurve(subSaturatorCurve) as any;
    this.midBassSaturator.curve = this.generateSoftClipCurve(midSaturatorCurve) as any;

    // Update Stereo Widener
    const targetWidth = Math.min(5.0, state.spatial.width * spatialMultiplier + adaptiveWidth);
    this.widenerSideGain.gain.setTargetAtTime(targetWidth, time, 0.03);

    // Rebuild spatial impulse if mode changes
    const wetDb = (state.spatial.depth / 100) * 12 - 12;
    const wetLinear = state.spatial.depth === 0 ? 0 : Math.pow(10, wetDb / 20);
    const dryLinear = Math.sqrt(1 - Math.pow(state.spatial.depth / 100, 2));

    this.spatialWetGain.gain.setTargetAtTime(wetLinear, time, 0.05);
    this.spatialDryGain.gain.setTargetAtTime(dryLinear, time, 0.05);

    if (isFirstRun || (this.currentState && this.currentState.spatial.mode !== state.spatial.mode)) {
      let duration = 1.0;
      let decay = 3.0;
      switch (state.spatial.mode) {
        case 'studio': duration = 0.8; decay = 5.0; break;
        case 'gaming': duration = 0.4; decay = 8.0; break;
        case 'cinema': duration = 2.2; decay = 2.0; break;
        case 'concert': duration = 3.2; decay = 1.5; break;
      }
      // Apply room size scale factor
      const roomScalar = state.spatial.roomSize / 50.0;
      this.spatialConvolver.buffer = this.generateReverbImpulse(duration * roomScalar, decay);
    }

    // Update Limiter
    if (state.limiter.enabled) {
      this.limiterCompressor.threshold.setTargetAtTime(state.limiter.threshold, time, 0.03);
      this.limiterCompressor.release.setTargetAtTime(state.limiter.releaseMs / 1000, time, 0.03);
    } else {
      this.limiterCompressor.threshold.setTargetAtTime(-0.5, time, 0.03);
    }
  }

  private generateSubharmonicCurve(amount: number): any {
    const k = amount;
    const n_samples = 44100;
    const curve = new Float32Array(n_samples);
    for (let i = 0; i < n_samples; ++i) {
      const x = (i * 2) / n_samples - 1;
      curve[i] = Math.tanh(x * (1 + k * 0.02));
    }
    return curve;
  }

  private generateSoftClipCurve(amount: number): any {
    const n_samples = 44100;
    const curve = new Float32Array(n_samples);
    const k = amount;
    for (let i = 0; i < n_samples; i++) {
      const x = (i * 2) / n_samples - 1;
      curve[i] = (3 + k) * x / (Math.PI + k * Math.abs(x));
    }
    return curve;
  }

  private generateLimiterSafetyCurve(): any {
    const n_samples = 44100;
    const curve = new Float32Array(n_samples);
    for (let i = 0; i < n_samples; i++) {
      const x = (i * 2) / n_samples - 1;
      const absX = Math.abs(x);
      if (absX < 0.99) {
        curve[i] = x;
      } else {
        const sign = x < 0 ? -1 : 1;
        curve[i] = sign * 0.99;
      }
    }
    return curve;
  }

  private generateReverbImpulse(duration: number, decay: number): AudioBuffer {
    const sampleRate = this.ctx.sampleRate;
    const length = Math.max(256, sampleRate * duration);
    const impulse = this.ctx.createBuffer(2, length, sampleRate);
    const left = impulse.getChannelData(0);
    const right = impulse.getChannelData(1);

    for (let i = 0; i < length; i++) {
      const percent = i / length;
      const decayFactor = Math.exp(-percent * decay);
      const dampingFactor = 1.0 - percent * 0.5;
      const noiseL = (Math.random() * 2 - 1) * dampingFactor;
      const noiseR = (Math.random() * 2 - 1) * dampingFactor;
      left[i] = noiseL * decayFactor;
      right[i] = noiseR * decayFactor;
    }
    return impulse;
  }
}
