import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { FallbackEngine } from '../content/dsp/fallback-dsp';
import { AudioState } from '../shared/types';
import { INITIAL_EQ_BANDS } from '../shared/constants';
import { 
  Play, 
  Pause, 
  Activity, 
  Sliders, 
  FolderOpen
} from 'lucide-react';
import '../popup/index.css'; // import styling

const DEFAULT_TEST_STATE: AudioState = {
  enabled: true,
  preGain: 0,
  equalizer: INITIAL_EQ_BANDS.map(b => ({ ...b })),
  bass: {
    subBassBoost: 6,
    bassEnhance: 4,
    mode: 'pure',
    harmonicsMix: 40,
    monoCrossover: 120
  },
  spatial: {
    width: 1.2,
    depth: 15,
    mode: 'studio',
    roomSize: 30,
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
  audibilityTestMode: false
};

const VerificationPage: React.FC = () => {
  const [audioState, setAudioState] = useState<AudioState>(DEFAULT_TEST_STATE);
  const [isPlaying, setIsPlaying] = useState(false);
  const [sourceType, setSourceType] = useState<'generator' | 'file' | 'capture' | 'mic'>('generator');
  const [signalType, setSignalType] = useState<string>('sine');
  const [oscFreq, setOscFreq] = useState(220); // A3 default
  const [amplitude, setAmplitude] = useState(0.5);

  const [bypassStages, setBypassStages] = useState({
    eq: false,
    bass: false,
    dialogue: false,
    limiter: false,
    stereo: false,
    spatial: false,
    harmonics: false,
    reference: false
  });

  // Telemetry display state
  const [metrics, setMetrics] = useState({
    fftAverage: 0,
    rms: -70,
    peak: 0,
    lufs: -70,
    correlation: 1.0,
    dynamicRange: 0,
    noiseFloor: -90,
    crestFactor: 0,
    latency: 0,
    contextState: 'suspended',
    sampleRate: 0,
    activeElements: 0,
    fps: 0,
    rawFftSnapshot: [] as number[],
    bandActivity: Array(10).fill(0)
  });

  const audioContextRef = useRef<AudioContext | null>(null);
  const sourceNodeRef = useRef<any>(null);
  const generatorGainRef = useRef<GainNode | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const captureStreamRef = useRef<MediaStream | null>(null);
  const sweepIntervalRef = useRef<any>(null);
  const analyserLRef = useRef<AnalyserNode | null>(null);
  const analyserRRef = useRef<AnalyserNode | null>(null);
  const canvasSpectrumRef = useRef<HTMLCanvasElement | null>(null);
  const canvasWaveformRef = useRef<HTMLCanvasElement | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const dspEngineRef = useRef<FallbackEngine | null>(null);
  
  const minRmsRef = useRef<number>(-90);
  const lastTimeRef = useRef<number>(performance.now());
  const framesCountRef = useRef<number>(0);

  // Cache for noise and signal buffers to prevent memory reallocation
  const whiteNoiseBufferRef = useRef<AudioBuffer | null>(null);
  const pinkNoiseBufferRef = useRef<AudioBuffer | null>(null);
  const brownNoiseBufferRef = useRef<AudioBuffer | null>(null);
  const stereoPhaseBufferRef = useRef<AudioBuffer | null>(null);
  const impulseBufferRef = useRef<AudioBuffer | null>(null);

  const getWhiteNoiseBuffer = (ctx: AudioContext) => {
    if (whiteNoiseBufferRef.current) return whiteNoiseBufferRef.current;
    const bufferSize = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    whiteNoiseBufferRef.current = buffer;
    return buffer;
  };

  const getPinkNoiseBuffer = (ctx: AudioContext) => {
    if (pinkNoiseBufferRef.current) return pinkNoiseBufferRef.current;
    const bufferSize = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362;
      data[i] *= 0.11;
      b6 = white * 0.115926;
    }
    pinkNoiseBufferRef.current = buffer;
    return buffer;
  };

  const getBrownNoiseBuffer = (ctx: AudioContext) => {
    if (brownNoiseBufferRef.current) return brownNoiseBufferRef.current;
    const bufferSize = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0.0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + (0.02 * white)) / 1.02;
      lastOut = data[i];
      data[i] *= 3.5;
    }
    brownNoiseBufferRef.current = buffer;
    return buffer;
  };

  const getStereoPhaseBuffer = (ctx: AudioContext) => {
    if (stereoPhaseBufferRef.current) return stereoPhaseBufferRef.current;
    const bufferSize = ctx.sampleRate * 4;
    const buffer = ctx.createBuffer(2, bufferSize, ctx.sampleRate);
    const left = buffer.getChannelData(0);
    const right = buffer.getChannelData(1);
    const freq = 440;
    for (let i = 0; i < bufferSize; i++) {
      const sample = Math.sin(2 * Math.PI * freq * i / ctx.sampleRate);
      left[i] = sample;
      if (i < bufferSize / 2) {
        right[i] = sample;
      } else {
        right[i] = -sample;
      }
    }
    stereoPhaseBufferRef.current = buffer;
    return buffer;
  };

  const getImpulseBuffer = (ctx: AudioContext) => {
    if (impulseBufferRef.current) return impulseBufferRef.current;
    const bufferSize = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    const period = Math.floor(ctx.sampleRate / 2); // 0.5s intervals
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (i % period === 0) ? 1.0 : 0.0;
    }
    impulseBufferRef.current = buffer;
    return buffer;
  };

  const stopStreams = () => {
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach(track => track.stop());
      micStreamRef.current = null;
    }
    if (captureStreamRef.current) {
      captureStreamRef.current.getTracks().forEach(track => track.stop());
      captureStreamRef.current = null;
    }
  };

  const getProcessedState = (state: AudioState, bypasses = bypassStages) => {
    const s = JSON.parse(JSON.stringify(state));
    if (bypasses.reference) {
      s.equalizer = s.equalizer.map((b: any) => ({ ...b, gain: 0 }));
      s.bass = { ...s.bass, subBassBoost: 0, bassEnhance: 0, harmonicsMix: 0 };
      s.spatial = { ...s.spatial, width: 1.0, depth: 0 };
      s.dialogueEnhancer = false;
      s.limiter = { ...s.limiter, enabled: true };
    } else {
      if (bypasses.eq) {
        s.equalizer = s.equalizer.map((b: any) => ({ ...b, gain: 0 }));
      }
      if (bypasses.bass) {
        s.bass = { ...s.bass, subBassBoost: 0, bassEnhance: 0 };
      }
      if (bypasses.harmonics) {
        s.bass = { ...s.bass, harmonicsMix: 0 };
      }
      if (bypasses.dialogue) {
        s.dialogueEnhancer = false;
      }
      if (bypasses.limiter) {
        s.limiter = { ...s.limiter, enabled: false };
      }
      if (bypasses.stereo) {
        s.spatial = { ...s.spatial, width: 1.0 };
      }
      if (bypasses.spatial) {
        s.spatial = { ...s.spatial, depth: 0 };
      }
    }
    return s;
  };

  const recreateSourceNode = async () => {
    if (!audioContextRef.current || !dspEngineRef.current) return;
    const ctx = audioContextRef.current;

    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.disconnect();
      } catch (e) {}
      if (sourceNodeRef.current instanceof OscillatorNode) {
        try { sourceNodeRef.current.stop(); } catch (e) {}
      } else if (sourceNodeRef.current instanceof AudioBufferSourceNode) {
        try { sourceNodeRef.current.stop(); } catch (e) {}
      }
    }

    stopStreams();
    if (audioElRef.current) {
      audioElRef.current.pause();
    }
    if (sweepIntervalRef.current) {
      clearInterval(sweepIntervalRef.current);
      sweepIntervalRef.current = null;
    }

    const localInputProxy = dspEngineRef.current['preGainNode'];

    if (!generatorGainRef.current) {
      generatorGainRef.current = ctx.createGain();
    }
    generatorGainRef.current.disconnect();
    generatorGainRef.current.connect(localInputProxy);
    generatorGainRef.current.gain.setValueAtTime(amplitude, ctx.currentTime);

    if (sourceType === 'generator') {
      if (['sine', 'square', 'triangle', 'sawtooth'].includes(signalType)) {
        const osc = ctx.createOscillator();
        osc.type = signalType as OscillatorType;
        osc.frequency.setValueAtTime(oscFreq, ctx.currentTime);
        osc.connect(generatorGainRef.current);
        sourceNodeRef.current = osc;
        osc.start();
      } else if (['white_noise', 'pink_noise', 'brown_noise', 'stereo_phase', 'impulse'].includes(signalType)) {
        const source = ctx.createBufferSource();
        source.buffer = 
          signalType === 'white_noise' ? getWhiteNoiseBuffer(ctx) :
          signalType === 'pink_noise' ? getPinkNoiseBuffer(ctx) :
          signalType === 'brown_noise' ? getBrownNoiseBuffer(ctx) :
          signalType === 'stereo_phase' ? getStereoPhaseBuffer(ctx) :
          getImpulseBuffer(ctx);
        source.loop = true;
        source.connect(generatorGainRef.current);
        sourceNodeRef.current = source;
        source.start();
      } else if (['log_sweep', 'bass_sweep'].includes(signalType)) {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        const startFreq = 20;
        const endFreq = signalType === 'log_sweep' ? 20000 : 250;
        const duration = signalType === 'log_sweep' ? 8 : 4;

        osc.frequency.setValueAtTime(startFreq, ctx.currentTime);
        osc.connect(generatorGainRef.current);
        sourceNodeRef.current = osc;
        osc.start();

        const t = ctx.currentTime;
        osc.frequency.exponentialRampToValueAtTime(endFreq, t + duration);

        sweepIntervalRef.current = setInterval(() => {
          if (audioContextRef.current && sourceNodeRef.current && isPlaying) {
            const now = audioContextRef.current.currentTime;
            sourceNodeRef.current.frequency.cancelScheduledValues(now);
            sourceNodeRef.current.frequency.setValueAtTime(startFreq, now);
            sourceNodeRef.current.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
          }
        }, duration * 1000);
      }
    } else if (sourceType === 'file') {
      if (audioElRef.current) {
        try {
          const fileSource = ctx.createMediaElementSource(audioElRef.current);
          fileSource.connect(localInputProxy);
          sourceNodeRef.current = fileSource;
        } catch (e) {
          if ((audioElRef.current as any).__sourceNode__) {
            (audioElRef.current as any).__sourceNode__.connect(localInputProxy);
            sourceNodeRef.current = (audioElRef.current as any).__sourceNode__;
          }
        }
        if (isPlaying) {
          audioElRef.current.play().catch(console.error);
        }
      }
    } else if (sourceType === 'capture') {
      try {
        const stream = await navigator.mediaDevices.getDisplayMedia({
          audio: true,
          video: { width: 1, height: 1 }
        });
        const captureSource = ctx.createMediaStreamSource(stream);
        captureSource.connect(localInputProxy);
        sourceNodeRef.current = captureSource;
        captureStreamRef.current = stream;
        stream.getAudioTracks()[0].onended = () => {
          setIsPlaying(false);
        };
      } catch (err) {
        console.error("Tab Capture Failed:", err);
        setSourceType('generator');
        setIsPlaying(false);
      }
    } else if (sourceType === 'mic') {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const micSource = ctx.createMediaStreamSource(stream);
        micSource.connect(localInputProxy);
        sourceNodeRef.current = micSource;
        micStreamRef.current = stream;
      } catch (err) {
        console.error("Mic Access Denied:", err);
        setSourceType('generator');
        setIsPlaying(false);
      }
    }
  };

  const initAudio = async () => {
    if (audioContextRef.current) return;

    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    audioContextRef.current = ctx;

    const localInputProxy = ctx.createGain();

    const dsp = new FallbackEngine(ctx, localInputProxy);
    dsp.connect(ctx.destination);
    dspEngineRef.current = dsp;

    const processed = getProcessedState(audioState, bypassStages);
    dsp.updateState(processed);

    const splitter = ctx.createChannelSplitter(2);
    dsp.outputNode.connect(splitter);

    const lAnalyser = ctx.createAnalyser();
    lAnalyser.fftSize = 2048;
    const rAnalyser = ctx.createAnalyser();
    rAnalyser.fftSize = 2048;

    splitter.connect(lAnalyser, 0);
    splitter.connect(rAnalyser, 1);

    analyserLRef.current = lAnalyser;
    analyserRRef.current = rAnalyser;

    await recreateSourceNode();

    setMetrics(prev => ({
      ...prev,
      contextState: ctx.state,
      sampleRate: ctx.sampleRate,
      activeElements: 1
    }));
  };

  const togglePlay = async () => {
    let ctx = audioContextRef.current;
    if (!ctx) {
      await initAudio();
      ctx = audioContextRef.current;
      setIsPlaying(true);
      if (ctx && ctx.state === 'suspended') {
        await ctx.resume();
      }
      return;
    }

    if (isPlaying) {
      await ctx.suspend();
      if (sourceType === 'file' && audioElRef.current) {
        audioElRef.current.pause();
      }
      setIsPlaying(false);
    } else {
      await ctx.resume();
      if (sourceType === 'file' && audioElRef.current) {
        await audioElRef.current.play().catch(console.error);
      }
      setIsPlaying(true);
    }
  };

  useEffect(() => {
    if (audioContextRef.current) {
      recreateSourceNode();
    }
  }, [sourceType, signalType, oscFreq]);

  useEffect(() => {
    if (generatorGainRef.current && audioContextRef.current) {
      generatorGainRef.current.gain.setTargetAtTime(amplitude, audioContextRef.current.currentTime, 0.02);
    }
  }, [amplitude]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && audioElRef.current) {
      const url = URL.createObjectURL(file);
      audioElRef.current.src = url;
      setSourceType('file');
      if (isPlaying) {
        audioElRef.current.play().catch(console.error);
      }
    }
  };

  const updateEngineState = (newState: AudioState, currentBypasses = bypassStages) => {
    setAudioState(newState);
    if (dspEngineRef.current) {
      const processed = getProcessedState(newState, currentBypasses);
      dspEngineRef.current.updateState(processed);
    }
  };

  const setEqBand = (bandId: string, gain: number) => {
    const nextEq = audioState.equalizer.map(b => b.id === bandId ? { ...b, gain } : b);
    updateEngineState({ ...audioState, equalizer: nextEq });
  };

  const toggleBypassStage = (stageId: keyof typeof bypassStages) => {
    const nextBypasses = {
      ...bypassStages,
      [stageId]: !bypassStages[stageId]
    };
    setBypassStages(nextBypasses);
    updateEngineState(audioState, nextBypasses);
  };

  const calculateLUFS = (buffer: Float32Array, sampleRate: number) => {
    // Stage 1 Coefficients
    const db = 3.999843854;
    const f0 = 1681.974450955833;
    const Q = 0.7071752369554193;
    const Vh = Math.pow(10, db / 20);
    const K = Math.tan(Math.PI * f0 / sampleRate);
    const norm = 1.0 + (K / Q) + K * K;
    const b0_1 = (Vh + (Vh / Q) * K + K * K) / norm;
    const b1_1 = 2.0 * (K * K - Vh) / norm;
    const b2_1 = (Vh - (Vh / Q) * K + K * K) / norm;
    const a1_1 = 2.0 * (K * K - 1.0) / norm;
    const a2_1 = (1.0 - (K / Q) + K * K) / norm;

    // Stage 2 Coefficients
    const f0_2 = 38.13547087613982;
    const Q_2 = 0.5003270373253873;
    const K_2 = Math.tan(Math.PI * f0_2 / sampleRate);
    const norm_2 = 1.0 + (K_2 / Q_2) + K_2 * K_2;
    const b0_2 = 1.0 / norm_2;
    const b1_2 = -2.0 / norm_2;
    const b2_2 = 1.0 / norm_2;
    const a1_2 = 2.0 * (K_2 * K_2 - 1.0) / norm_2;
    const a2_2 = (1.0 - (K_2 / Q_2) + K_2 * K_2) / norm_2;

    let sumSquares = 0;
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    let x1_2 = 0, x2_2 = 0, y1_2 = 0, y2_2 = 0;

    for (let i = 0; i < buffer.length; i++) {
      const x = buffer[i];
      const y = b0_1 * x + b1_1 * x1 + b2_1 * x2 - a1_1 * y1 - a2_1 * y2;
      x2 = x1; x1 = x; y2 = y1; y1 = y;

      const z = b0_2 * y + b1_2 * x1_2 + b2_2 * x2_2 - a1_2 * y1_2 - a2_2 * y2_2;
      x2_2 = x1_2; x1_2 = y; y2_2 = y1_2; y1_2 = z;

      sumSquares += z * z;
    }
    const ms = sumSquares / buffer.length;
    return ms > 1e-10 ? -0.691 + 10 * Math.log10(ms) : -70.0;
  };

  const getTheoreticalEqResponse = (freqs: number[], sampleRate: number, eqBands: any[]) => {
    return freqs.map((f) => {
      const omega = (2 * Math.PI * f) / sampleRate;
      const cos1 = Math.cos(omega);
      const sin1 = Math.sin(omega);
      const cos2 = Math.cos(2 * omega);
      const sin2 = Math.sin(2 * omega);
      let totalGainDb = 0;

      eqBands.forEach((band) => {
        const gainDb = band.gain;
        if (Math.abs(gainDb) < 0.05) return;
        const f0 = band.frequency;
        const Q = band.Q;
        const A = Math.pow(10, gainDb / 40);
        const w0 = (2 * Math.PI * f0) / sampleRate;
        const alpha = Math.sin(w0) / (2 * Q);
        const cosW = Math.cos(w0);

        const b0 = 1 + alpha * A;
        const b1 = -2 * cosW;
        const b2 = 1 - alpha * A;
        const a0 = 1 + alpha / A;
        const a1 = -2 * cosW;
        const a2 = 1 - alpha / A;

        const nb0 = b0 / a0;
        const nb1 = b1 / a0;
        const nb2 = b2 / a0;
        const na1 = a1 / a0;
        const na2 = a2 / a0;

        const numReal = nb0 + nb1 * cos1 + nb2 * cos2;
        const numImag = -(nb1 * sin1 + nb2 * sin2);
        const denReal = 1 + na1 * cos1 + na2 * cos2;
        const denImag = -(na1 * sin1 + na2 * sin2);

        const mag = Math.sqrt((numReal * numReal + numImag * numImag) / (denReal * denReal + denImag * denImag));
        totalGainDb += 20 * Math.log10(mag);
      });
      return totalGainDb;
    });
  };

  // 60FPS Analysis Loop
  useEffect(() => {
    let animationFrameId: number;

    const analyze = () => {
      const now = performance.now();
      framesCountRef.current++;
      let currentFps = metrics.fps;
      if (now - lastTimeRef.current >= 1000) {
        currentFps = Math.round((framesCountRef.current * 1000) / (now - lastTimeRef.current));
        framesCountRef.current = 0;
        lastTimeRef.current = now;
      }

      if (dspEngineRef.current && audioContextRef.current) {
        const analyser = dspEngineRef.current.analyser;
        const fs = audioContextRef.current.sampleRate;
        const bufferLength = analyser.frequencyBinCount;
        const freqData = new Uint8Array(bufferLength);
        const timeData = new Uint8Array(bufferLength);
        const floatTimeData = new Float32Array(bufferLength);

        analyser.getByteFrequencyData(freqData);
        analyser.getByteTimeDomainData(timeData);
        analyser.getFloatTimeDomainData(floatTimeData);

        let sumFreq = 0;
        for (let i = 0; i < bufferLength; i++) {
          sumFreq += freqData[i];
        }
        const fftAvg = sumFreq / bufferLength / 255;

        let sumSquares = 0;
        let peakVal = 0;
        for (let i = 0; i < floatTimeData.length; i++) {
          const val = floatTimeData[i];
          const absVal = Math.abs(val);
          if (absVal > peakVal) peakVal = absVal;
          sumSquares += val * val;
        }
        const rmsVal = Math.sqrt(sumSquares / floatTimeData.length);
        const dbRMS = rmsVal > 0.0001 ? 20 * Math.log10(rmsVal) : -70;

        const dbLUFS = calculateLUFS(floatTimeData, fs);

        let correlation = 1.0;
        let bufferL = floatTimeData;
        let bufferR = floatTimeData;

        if (analyserLRef.current && analyserRRef.current) {
          const bL = new Float32Array(bufferLength);
          const bR = new Float32Array(bufferLength);
          analyserLRef.current.getFloatTimeDomainData(bL);
          analyserRRef.current.getFloatTimeDomainData(bR);
          bufferL = bL;
          bufferR = bR;

          let sumProduct = 0;
          let sumSquaresL = 0;
          let sumSquaresR = 0;

          for (let i = 0; i < bufferLength; i++) {
            sumProduct += bL[i] * bR[i];
            sumSquaresL += bL[i] * bL[i];
            sumSquaresR += bR[i] * bR[i];
          }
          const den = Math.sqrt(sumSquaresL * sumSquaresR);
          correlation = den > 1e-8 ? sumProduct / den : 1.0;
        }

        const crestFactorDb = dbRMS > -60 ? (20 * Math.log10(peakVal || 1e-5) - dbRMS) : 0;
        if (isPlaying && dbRMS > -100 && dbRMS < minRmsRef.current) {
          minRmsRef.current = dbRMS;
        }
        const noiseFloor = minRmsRef.current;
        const dynamicRange = peakVal > 0.0001 ? Math.max(0, 20 * Math.log10(peakVal) - noiseFloor) : 0;

        const contextLatency = (audioContextRef.current.baseLatency || 0.005) * 1000;
        const limiterLatency = (audioState.limiter.enabled && !bypassStages.limiter) ? audioState.limiter.lookaheadMs : 0;
        const latencyVal = contextLatency + limiterLatency;

        const numBands = 10;
        const bandAverages = Array(numBands).fill(0);
        const binWidth = fs / analyser.fftSize;

        audioState.equalizer.forEach((band, bandIdx) => {
          const lowerFreq = band.frequency * 0.707;
          const upperFreq = band.frequency * 1.414;
          let binCount = 0;
          let binSum = 0;
          for (let i = 0; i < bufferLength; i++) {
            const freq = i * binWidth;
            if (freq >= lowerFreq && freq <= upperFreq) {
              binSum += freqData[i];
              binCount++;
            }
          }
          bandAverages[bandIdx] = binCount > 0 ? (binSum / binCount) / 255 : 0;
        });

        setMetrics({
          fftAverage: fftAvg,
          rms: dbRMS,
          peak: peakVal,
          lufs: dbLUFS,
          correlation: Math.min(1.0, Math.max(-1.0, correlation)),
          dynamicRange: parseFloat(dynamicRange.toFixed(1)),
          noiseFloor: parseFloat(noiseFloor.toFixed(1)),
          crestFactor: parseFloat(crestFactorDb.toFixed(1)),
          latency: parseFloat(latencyVal.toFixed(1)),
          contextState: audioContextRef.current.state,
          sampleRate: fs,
          activeElements: isPlaying ? 1 : 0,
          fps: currentFps,
          rawFftSnapshot: Array.from(freqData.slice(0, 16)),
          bandActivity: bandAverages
        });

        // Draw Waveform visualizer
        const canvasWave = canvasWaveformRef.current;
        if (canvasWave) {
          const ctxW = canvasWave.getContext('2d')!;
          const w = canvasWave.width;
          const h = canvasWave.height;
          ctxW.fillStyle = '#07090d';
          ctxW.fillRect(0, 0, w, h);

          ctxW.strokeStyle = 'rgba(255,255,255,0.03)';
          ctxW.lineWidth = 1;
          ctxW.beginPath();
          ctxW.moveTo(0, h / 2); ctxW.lineTo(w, h / 2);
          ctxW.stroke();

          if (isPlaying) {
            // Draw Left Channel (Gold)
            ctxW.strokeStyle = '#d4af37';
            ctxW.lineWidth = 1.5;
            ctxW.beginPath();
            let sliceWidth = w / bufferLength;
            let x = 0;
            for (let i = 0; i < bufferLength; i++) {
              const y = h / 2 - (bufferL[i] * h) / 2;
              if (i === 0) ctxW.moveTo(x, y);
              else ctxW.lineTo(x, y);
              x += sliceWidth;
            }
            ctxW.stroke();

            // Draw Right Channel (Emerald)
            ctxW.strokeStyle = '#10b981';
            ctxW.lineWidth = 1.5;
            ctxW.beginPath();
            x = 0;
            for (let i = 0; i < bufferLength; i++) {
              const y = h / 2 - (bufferR[i] * h) / 2;
              if (i === 0) ctxW.moveTo(x, y);
              else ctxW.lineTo(x, y);
              x += sliceWidth;
            }
            ctxW.stroke();
          }
        }

        // Draw Spectrum Visualizer
        const canvasSpec = canvasSpectrumRef.current;
        if (canvasSpec) {
          const ctxS = canvasSpec.getContext('2d')!;
          const w = canvasSpec.width;
          const h = canvasSpec.height;
          ctxS.fillStyle = '#07090d';
          ctxS.fillRect(0, 0, w, h);

          if (isPlaying) {
            const barWidth = (w / bufferLength) * 2.5;
            let x = 0;
            for (let i = 0; i < bufferLength; i++) {
              const barHeight = (freqData[i] / 255) * h;
              ctxS.fillStyle = `rgba(212, 175, 55, ${freqData[i]/255 * 0.5 + 0.1})`;
              ctxS.fillRect(x, h - barHeight, barWidth - 1, barHeight);
              x += barWidth;
            }

            const eqBandsToUse = bypassStages.eq || bypassStages.reference ? [] : audioState.equalizer;
            ctxS.strokeStyle = 'rgba(16, 185, 129, 0.85)';
            ctxS.lineWidth = 2;
            ctxS.beginPath();

            const logMin = Math.log10(20);
            const logMax = Math.log10(20000);
            const points = 100;

            for (let i = 0; i < points; i++) {
              const pct = i / (points - 1);
              const logFreq = logMin + pct * (logMax - logMin);
              const freq = Math.pow(10, logFreq);
              const resDb = getTheoreticalEqResponse([freq], fs, eqBandsToUse)[0];
              const y = h / 2 - (resDb / 24) * h;
              const px = pct * w;

              if (i === 0) ctxS.moveTo(px, y);
              else ctxS.lineTo(px, y);
            }
            ctxS.stroke();

            ctxS.strokeStyle = 'rgba(255, 255, 255, 0.08)';
            ctxS.lineWidth = 1;
            ctxS.setLineDash([2, 4]);
            ctxS.beginPath();
            ctxS.moveTo(0, h / 2); ctxS.lineTo(w, h / 2);
            ctxS.stroke();
            ctxS.setLineDash([]);
          }
        }
      }

      animationFrameId = requestAnimationFrame(analyze);
    };

    analyze();
    return () => {
      cancelAnimationFrame(animationFrameId);
    };
  }, [isPlaying, audioState.equalizer, sourceType, bypassStages]);

  useEffect(() => {
    return () => {
      if (sourceNodeRef.current) sourceNodeRef.current.disconnect();
      stopStreams();
      if (sweepIntervalRef.current) clearInterval(sweepIntervalRef.current);
      if (audioContextRef.current) audioContextRef.current.close();
    };
  }, []);

  // Failing node calculation logic
  let failingNode: string | null = null;
  if (isPlaying && metrics.rms <= -60) {
    if (audioContextRef.current && audioContextRef.current.state !== 'running') {
      failingNode = 'context';
    } else if (sourceType === 'file' && audioElRef.current?.paused) {
      failingNode = 'source';
    } else if (sourceType === 'capture' && captureStreamRef.current?.getAudioTracks().length === 0) {
      failingNode = 'source';
    } else {
      failingNode = 'source'; // input is silent
    }
  }

  return (
    <div className="min-h-screen bg-obsidian-950 text-slate-100 font-sans p-8 select-none">
      
      {/* HEADER SECTION */}
      <div className="flex items-center justify-between border-b border-obsidian-800/40 pb-6 mb-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-gold-600 to-gold-400 flex items-center justify-center shadow-lg shadow-gold-500/10">
            <span className="font-bold font-sans text-obsidian-950 text-xl">X</span>
          </div>
          <div>
            <h1 className="text-2xl font-bold font-outfit tracking-wide text-white">BASSFORGE X - DSP DIAGNOSTIC LAB</h1>
            <p className="text-xs text-slate-400 font-mono">Live DSP routing pipeline and FFT signal analyzer validation platform</p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <button
            onClick={togglePlay}
            className={`px-6 py-2.5 rounded-lg text-sm font-bold flex items-center gap-2 transition-all cursor-pointer ${
              isPlaying
                ? 'bg-red-500/10 border border-red-500/40 text-red-400 shadow-[0_0_15px_rgba(239,68,68,0.15)] hover:bg-red-500/20'
                : 'bg-gold-500 text-obsidian-950 shadow-[0_0_20px_rgba(212,175,55,0.25)] hover:bg-gold-400 font-semibold'
            }`}
          >
            {isPlaying ? (
              <>
                <Pause className="w-4 h-4" /> STOP DIAGNOSTIC
              </>
            ) : (
              <>
                <Play className="w-4 h-4" /> START DIAGNOSTIC
              </>
            )}
          </button>
        </div>
      </div>

      {/* LIVE DSP PIPELINE ROUTING DIAGRAM */}
      <div className="glass-panel p-4 rounded-xl border border-obsidian-800/30 mb-6 space-y-3">
        <div className="flex justify-between items-center text-[10px] font-mono tracking-widest text-slate-500 uppercase">
          <span>Live DSP Pipeline Routing Diagram</span>
          {failingNode && (
            <span className="text-red-400 font-bold animate-pulse uppercase">
              CRITICAL: Pipeline blocked at [{failingNode.toUpperCase()}]
            </span>
          )}
        </div>
        
        <div className="flex items-center justify-between overflow-x-auto gap-2 py-2">
          {[
            { id: 'source', label: 'Signal Source', desc: sourceType.toUpperCase() },
            { id: 'pregain', label: 'Pre-Gain Stage', desc: `${audioState.preGain} dB` },
            { id: 'subbass', label: 'Sub-Bass Exciter', desc: `+${audioState.bass.subBassBoost} dB` },
            { id: 'midbass', label: 'Mid-Bass Punch', desc: `+${audioState.bass.bassEnhance} dB` },
            { id: 'eq', label: '10-Band EQ', desc: 'PEAKING FILTERS' },
            { id: 'dialogue', label: 'Dialogue Enhancer', desc: audioState.dialogueEnhancer ? 'ON' : 'OFF' },
            { id: 'stereo', label: 'Stereo Widener', desc: `${audioState.spatial.width.toFixed(2)}x` },
            { id: 'spatial', label: 'Spatial Reverb', desc: `${audioState.spatial.depth}%` },
            { id: 'limiter', label: 'Safety Limiter', desc: audioState.limiter.enabled ? 'BRICKWALL' : 'OFF' },
            { id: 'analyser', label: 'Output Analyser', desc: 'FFT & TIME' },
          ].map((node, index) => {
            const isFailing = failingNode === node.id || (failingNode && node.id === 'source' && isPlaying && metrics.rms <= -60);
            
            let isActive = false;
            if (audioState.enabled && isPlaying) {
              if (node.id === 'source') isActive = true;
              if (node.id === 'pregain') isActive = true;
              if (node.id === 'subbass') isActive = !bypassStages.bass && !bypassStages.reference && audioState.bass.subBassBoost > 0;
              if (node.id === 'midbass') isActive = !bypassStages.bass && !bypassStages.reference && audioState.bass.bassEnhance > 0;
              if (node.id === 'eq') isActive = !bypassStages.eq && !bypassStages.reference && audioState.equalizer.some(b => b.gain !== 0);
              if (node.id === 'dialogue') isActive = !!audioState.dialogueEnhancer && !bypassStages.dialogue && !bypassStages.reference;
              if (node.id === 'stereo') isActive = audioState.spatial.width !== 1.0 && !bypassStages.stereo && !bypassStages.reference;
              if (node.id === 'spatial') isActive = audioState.spatial.depth > 0 && !bypassStages.spatial && !bypassStages.reference;
              if (node.id === 'limiter') isActive = audioState.limiter.enabled && !bypassStages.limiter;
              if (node.id === 'analyser') isActive = true;
            }

            let cardClass = "bg-obsidian-900 border-obsidian-800 text-slate-500";
            if (isFailing) {
              cardClass = "bg-red-500/10 border-red-500 text-red-400 shadow-[0_0_12px_rgba(239,68,68,0.2)] animate-pulse font-bold";
            } else if (isActive) {
              cardClass = "bg-emerald-500/10 border-emerald-500 text-emerald-400 shadow-[0_0_12px_rgba(16,185,129,0.15)] font-semibold";
            } else if (isPlaying && audioState.enabled) {
              cardClass = "bg-obsidian-900 border-obsidian-800/80 text-slate-400";
            }

            return (
              <React.Fragment key={node.id}>
                <div className={`p-2.5 rounded-lg border text-center min-w-[100px] flex-1 flex flex-col justify-center items-center gap-0.5 transition-all text-[10px] font-mono ${cardClass}`}>
                  <span className="font-bold text-[9px] uppercase truncate w-full">{node.label}</span>
                  <span className="text-[8px] opacity-75">{node.desc}</span>
                </div>
                {index < 9 && (
                  <span className={`text-slate-750 font-black text-sm px-0.5 flex-shrink-0 ${isPlaying ? 'text-emerald-500/40' : ''}`}>
                    ➔
                  </span>
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-12 gap-8">
        
        {/* LEFT PANEL: SIGNAL METER & DIAGNOSTIC VALUES */}
        <div className="col-span-4 flex flex-col gap-6">
          <div className="glass-panel p-6 rounded-2xl border border-obsidian-800/30 space-y-4">
            <h2 className="text-xs font-mono tracking-widest text-gold-500 font-bold uppercase flex items-center gap-1.5">
              <Activity className="w-4 h-4" /> Live Metric Matrix
            </h2>

            <div className="grid grid-cols-2 gap-3 text-[10px] font-mono">
              <div className="bg-obsidian-900/35 border border-obsidian-800/10 p-2.5 rounded-lg flex flex-col">
                <span className="text-slate-500 uppercase text-[8px] mb-1">Context</span>
                <span className="font-bold text-slate-200 uppercase truncate">{metrics.contextState}</span>
              </div>
              <div className="bg-obsidian-900/35 border border-obsidian-800/10 p-2.5 rounded-lg flex flex-col">
                <span className="text-slate-500 uppercase text-[8px] mb-1">Sample Rate</span>
                <span className="font-bold text-slate-200">{metrics.sampleRate} Hz</span>
              </div>
              <div className="bg-obsidian-900/35 border border-obsidian-800/10 p-2.5 rounded-lg flex flex-col">
                <span className="text-slate-500 uppercase text-[8px] mb-1">FPS</span>
                <span className="font-bold text-slate-200">{metrics.fps} FPS</span>
              </div>
              <div className="bg-obsidian-900/35 border border-obsidian-800/10 p-2.5 rounded-lg flex flex-col">
                <span className="text-slate-500 uppercase text-[8px] mb-1">Latency</span>
                <span className="font-bold text-slate-200">{metrics.latency} ms</span>
              </div>
              <div className="bg-obsidian-900/35 border border-obsidian-800/10 p-2.5 rounded-lg flex flex-col">
                <span className="text-slate-500 uppercase text-[8px] mb-1">RMS Level</span>
                <span className="font-bold text-gold-500">{metrics.rms <= -70 ? '-INF' : `${metrics.rms.toFixed(1)} dB`}</span>
              </div>
              <div className="bg-obsidian-900/35 border border-obsidian-800/10 p-2.5 rounded-lg flex flex-col">
                <span className="text-slate-500 uppercase text-[8px] mb-1">LUFS (Short)</span>
                <span className="font-bold text-gold-500">{metrics.lufs <= -70 ? '-INF' : `${metrics.lufs.toFixed(1)} LUFS`}</span>
              </div>
              <div className="bg-obsidian-900/35 border border-obsidian-800/10 p-2.5 rounded-lg flex flex-col">
                <span className="text-slate-500 uppercase text-[8px] mb-1">Correlation</span>
                <span className="font-bold text-gold-500">{metrics.correlation.toFixed(2)}</span>
              </div>
              <div className="bg-obsidian-900/35 border border-obsidian-800/10 p-2.5 rounded-lg flex flex-col">
                <span className="text-slate-500 uppercase text-[8px] mb-1">Peak Amp</span>
                <span className="font-bold text-gold-500">{metrics.peak.toFixed(3)}</span>
              </div>
              <div className="bg-obsidian-900/35 border border-obsidian-800/10 p-2.5 rounded-lg flex flex-col">
                <span className="text-slate-500 uppercase text-[8px] mb-1">Crest Factor</span>
                <span className="font-bold text-gold-500">{metrics.crestFactor} dB</span>
              </div>
              <div className="bg-obsidian-900/35 border border-obsidian-800/10 p-2.5 rounded-lg flex flex-col">
                <span className="text-slate-500 uppercase text-[8px] mb-1">Dynamic Range</span>
                <span className="font-bold text-gold-500">{metrics.dynamicRange} dB</span>
              </div>
              <div className="bg-obsidian-900/35 border border-obsidian-800/10 p-2.5 rounded-lg flex flex-col">
                <span className="text-slate-500 uppercase text-[8px] mb-1">Noise Floor</span>
                <span className="font-bold text-gold-500">{metrics.noiseFloor} dB</span>
              </div>
              <div className="bg-obsidian-900/35 border border-obsidian-800/10 p-2.5 rounded-lg flex flex-col">
                <span className="text-slate-500 uppercase text-[8px] mb-1">FFT Average</span>
                <span className="font-bold text-gold-500">{metrics.fftAverage.toFixed(3)}</span>
              </div>
            </div>
          </div>

          {/* SIGNAL SOURCE SELECTOR */}
          <div className="glass-panel p-6 rounded-2xl border border-obsidian-800/30 space-y-4">
            <h2 className="text-xs font-mono tracking-widest text-slate-500 uppercase">
              Signal Generator Configuration
            </h2>

            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setSourceType('generator')}
                className={`py-2 text-[10px] font-bold rounded-lg border transition-all cursor-pointer ${
                  sourceType === 'generator'
                    ? 'bg-gold-500/10 border-gold-500/40 text-gold-400'
                    : 'bg-obsidian-900 border-transparent text-slate-400 hover:text-white'
                }`}
              >
                Synthesizer
              </button>
              <button
                onClick={() => setSourceType('file')}
                className={`py-2 text-[10px] font-bold rounded-lg border transition-all cursor-pointer ${
                  sourceType === 'file'
                    ? 'bg-gold-500/10 border-gold-500/40 text-gold-400'
                    : 'bg-obsidian-900 border-transparent text-slate-400 hover:text-white'
                }`}
              >
                Audio File
              </button>
              <button
                onClick={() => setSourceType('capture')}
                className={`py-2 text-[10px] font-bold rounded-lg border transition-all cursor-pointer ${
                  sourceType === 'capture'
                    ? 'bg-gold-500/10 border-gold-500/40 text-gold-400'
                    : 'bg-obsidian-900 border-transparent text-slate-400 hover:text-white'
                }`}
              >
                Capture Tab
              </button>
              <button
                onClick={() => setSourceType('mic')}
                className={`py-2 text-[10px] font-bold rounded-lg border transition-all cursor-pointer ${
                  sourceType === 'mic'
                    ? 'bg-gold-500/10 border-gold-500/40 text-gold-400'
                    : 'bg-obsidian-900 border-transparent text-slate-400 hover:text-white'
                }`}
              >
                Microphone
              </button>
            </div>

            {sourceType === 'generator' && (
              <div className="space-y-4 pt-2">
                <div className="space-y-2">
                  <label className="text-[10px] font-mono text-slate-500 uppercase block">Waveform Profile</label>
                  <div className="grid grid-cols-4 gap-1">
                    {[
                      { id: 'sine', l: 'Sine' },
                      { id: 'square', l: 'Square' },
                      { id: 'triangle', l: 'Tri' },
                      { id: 'sawtooth', l: 'Saw' },
                      { id: 'white_noise', l: 'White' },
                      { id: 'pink_noise', l: 'Pink' },
                      { id: 'brown_noise', l: 'Brown' },
                      { id: 'log_sweep', l: 'LogSw' },
                      { id: 'bass_sweep', l: 'BassSw' },
                      { id: 'stereo_phase', l: 'Stereo' },
                      { id: 'impulse', l: 'Imp' }
                    ].map((type) => (
                      <button
                        key={type.id}
                        onClick={() => setSignalType(type.id)}
                        className={`py-1 text-[9px] font-mono uppercase rounded border transition-all cursor-pointer ${
                          signalType === type.id
                            ? 'bg-gold-500/15 border-gold-500/40 text-gold-400 font-bold'
                            : 'bg-obsidian-950 border-transparent text-slate-500 hover:text-slate-350'
                        }`}
                      >
                        {type.l}
                      </button>
                    ))}
                  </div>
                </div>

                {['sine', 'square', 'triangle', 'sawtooth'].includes(signalType) && (
                  <div className="space-y-2">
                    <div className="flex justify-between text-[10px] font-mono">
                      <span className="text-slate-500 uppercase">Frequency</span>
                      <span className="text-gold-500 font-bold">{oscFreq} Hz</span>
                    </div>
                    <input
                      type="range"
                      min="20"
                      max="20000"
                      step="1"
                      value={oscFreq}
                      onChange={(e) => setOscFreq(parseInt(e.target.value))}
                      className="w-full"
                    />
                  </div>
                )}

                <div className="space-y-2">
                  <div className="flex justify-between text-[10px] font-mono">
                    <span className="text-slate-500 uppercase">Amplitude</span>
                    <span className="text-gold-500 font-bold">{Math.round(amplitude * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.01"
                    value={amplitude}
                    onChange={(e) => setAmplitude(parseFloat(e.target.value))}
                    className="w-full"
                  />
                </div>
              </div>
            )}

            {sourceType === 'file' && (
              <div className="space-y-4 pt-2">
                <div className="space-y-2">
                  <label className="text-[10px] font-mono text-slate-500 uppercase block">Audio Track Upload</label>
                  <label className="flex items-center justify-center gap-2 p-3 bg-obsidian-950 hover:bg-obsidian-900 border border-dashed border-obsidian-800 hover:border-gold-500/30 rounded-lg cursor-pointer transition-all">
                    <FolderOpen className="w-4 h-4 text-gold-500" />
                    <span className="text-xs text-slate-400">Choose Audio File...</span>
                    <input
                      id="audio-file-upload"
                      type="file"
                      accept="audio/*"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                  </label>
                </div>
                <audio ref={audioElRef} loop className="hidden" />
              </div>
            )}

            {sourceType === 'capture' && (
              <div className="p-3 bg-obsidian-950 border border-obsidian-800/40 rounded-lg text-center text-xs text-slate-400">
                Sharing browser tab stream. Ensure audio option is toggled in popup capture.
              </div>
            )}

            {sourceType === 'mic' && (
              <div className="p-3 bg-obsidian-950 border border-obsidian-800/40 rounded-lg text-center text-xs text-slate-400">
                Reading input from target audio microphone interface.
              </div>
            )}
          </div>

          {/* DSP STAGES VALIDATION BENCH */}
          <div className="glass-panel p-6 rounded-2xl border border-obsidian-800/30 space-y-4">
            <h2 className="text-xs font-mono tracking-widest text-gold-500 font-bold uppercase">
              DSP Stages Validation Bench
            </h2>
            <div className="grid grid-cols-2 gap-2 text-[10px] font-mono">
              {[
                { id: 'eq', label: '10-Band EQ' },
                { id: 'bass', label: 'Bass Exciter' },
                { id: 'harmonics', label: 'Harmonics Mix' },
                { id: 'dialogue', label: 'Dialogue Boost' },
                { id: 'limiter', label: 'Safety Limiter' },
                { id: 'stereo', label: 'Stereo Widener' },
                { id: 'spatial', label: 'Spatial Reverb' },
                { id: 'reference', label: 'Reference Mode' },
              ].map((stage) => {
                const isBypassed = (bypassStages as any)[stage.id];
                return (
                  <button
                    key={stage.id}
                    onClick={() => toggleBypassStage(stage.id as any)}
                    className={`py-2 px-2 rounded-lg border text-center transition-all cursor-pointer flex flex-col justify-center items-center gap-1 ${
                      isBypassed
                        ? 'bg-red-500/10 border-red-500/30 text-red-450 font-bold'
                        : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400 font-bold'
                    }`}
                  >
                    <span>{stage.label}</span>
                    <span className="text-[8px] text-slate-500 font-bold">
                      {isBypassed ? 'BYPASSED' : 'ACTIVE'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* RIGHT PANEL: LIVE EQ, SPECTROGRAMS, AND RAW SNAPSHOTS */}
        <div className="col-span-8 flex flex-col gap-6">
          {/* VISUALIZER CANVASES */}
          <div className="relative">
            <div className="grid grid-cols-2 gap-4">
              <div className="glass-panel p-4 rounded-xl border border-obsidian-800/30 space-y-2">
                <span className="text-[10px] font-mono tracking-widest text-slate-500 uppercase">FFT Frequency Spectrum</span>
                <canvas ref={canvasSpectrumRef} className="w-full h-40 block rounded bg-obsidian-950 border border-obsidian-900" width="360" height="160" />
              </div>
              <div className="glass-panel p-4 rounded-xl border border-obsidian-800/30 space-y-2">
                <span className="text-[10px] font-mono tracking-widest text-slate-500 uppercase">Time Domain Waveform</span>
                <canvas ref={canvasWaveformRef} className="w-full h-40 block rounded bg-obsidian-950 border border-obsidian-900" width="360" height="160" />
              </div>
            </div>

            {!isPlaying && (
              <div className="absolute inset-0 bg-obsidian-950/85 rounded-xl border border-obsidian-800/40 flex flex-col items-center justify-center p-6 text-center space-y-3.5 backdrop-blur-sm z-25">
                <div>
                  <h3 className="text-sm font-bold text-slate-200">No audio source selected</h3>
                  <p className="text-xs text-slate-500 mt-1 max-w-sm leading-normal">
                    Activate the synthesizer generator, upload a local audio track, capture tab output, or stream your microphone to calibrate and audit live audio.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 justify-center">
                  <button
                    onClick={() => {
                      setSourceType('generator');
                      togglePlay();
                    }}
                    className="px-3 py-1.5 rounded bg-gold-500 text-obsidian-950 text-xs font-bold hover:bg-gold-450 cursor-pointer shadow-lg"
                  >
                    Generate Test Signal
                  </button>
                  <button
                    onClick={() => {
                      setSourceType('file');
                      const fileInput = document.getElementById('audio-file-upload');
                      if (fileInput) fileInput.click();
                    }}
                    className="px-3 py-1.5 rounded bg-obsidian-900 border border-obsidian-800/60 text-slate-200 text-xs font-bold hover:bg-obsidian-850 cursor-pointer"
                  >
                    Upload Audio
                  </button>
                  <button
                    onClick={() => {
                      setSourceType('capture');
                      togglePlay();
                    }}
                    className="px-3 py-1.5 rounded bg-obsidian-900 border border-obsidian-800/60 text-slate-200 text-xs font-bold hover:bg-obsidian-850 cursor-pointer"
                  >
                    Capture Browser Audio
                  </button>
                  <button
                    onClick={() => {
                      setSourceType('mic');
                      togglePlay();
                    }}
                    className="px-3 py-1.5 rounded bg-obsidian-900 border border-obsidian-800/60 text-slate-200 text-xs font-bold hover:bg-obsidian-850 cursor-pointer"
                  >
                    Microphone
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* PARAMETRIC EQ SLIDERS & RECEIVING SIGNAL STATUS */}
          <div className="glass-panel p-6 rounded-2xl border border-obsidian-800/30 space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="text-xs font-mono tracking-widest text-gold-500 font-bold uppercase flex items-center gap-1.5">
                <Sliders className="w-4 h-4" /> EQ Bands Signal Capture Verification
              </h2>
              <span className="text-[10px] font-mono text-slate-500 uppercase">Interactive Filter Routing</span>
            </div>

            <div className="flex justify-between gap-2 overflow-x-auto py-2">
              {audioState.equalizer.map((band, idx) => {
                const activity = metrics.bandActivity[idx] || 0;
                const activityPercent = Math.min(100, Math.round(activity * 100));
                
                return (
                  <div key={band.id} className="flex-1 flex flex-col items-center bg-obsidian-900/10 border border-obsidian-800/20 p-2.5 rounded-lg text-center min-w-[55px]">
                    <div className="w-1.5 h-16 bg-obsidian-950 rounded-full overflow-hidden mb-3 relative flex items-end">
                      <div 
                        className="w-full bg-gradient-to-t from-gold-600 to-emerald-400 transition-all duration-75"
                        style={{ height: `${activityPercent}%` }}
                      />
                    </div>

                    <span className="text-[9px] text-slate-500 font-mono block mb-1">
                      {band.frequency >= 1000 ? `${band.frequency / 1000}k` : band.frequency}Hz
                    </span>

                    <input
                      type="range"
                      min="-12"
                      max="12"
                      step="0.5"
                      value={band.gain}
                      disabled={bypassStages.eq || bypassStages.reference}
                      onChange={(e) => setEqBand(band.id, parseFloat(e.target.value))}
                      className="h-20 w-4 py-1 cursor-ns-resize"
                      style={{
                        writingMode: 'bt-lr',
                        WebkitAppearance: 'slider-vertical'
                      } as any}
                      {...{ orient: 'vertical' } as any}
                    />

                    <span className="text-[9px] font-mono font-bold text-gold-500 mt-2 block">
                      {band.gain > 0 ? `+${band.gain}` : band.gain}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* RAW ANALYZER SNAPSHOT */}
          <div className="grid grid-cols-2 gap-4">
            <div className="glass-panel p-4 rounded-xl border border-obsidian-800/30 space-y-3">
              <span className="text-[10px] font-mono tracking-widest text-slate-500 uppercase block">
                AnalyserNode FFT Bins Snapshot (First 16 bins)
              </span>
              <div className="bg-obsidian-950 p-3 rounded font-mono text-[11px] border border-obsidian-900 leading-normal text-gold-500/90 grid grid-cols-4 gap-2 text-center h-[90px] items-center">
                {metrics.rawFftSnapshot.length > 0 && isPlaying ? (
                  metrics.rawFftSnapshot.map((val, idx) => (
                    <div key={idx} className="bg-obsidian-900/60 p-1 border border-obsidian-800/20 rounded">
                      <span className="text-[9px] text-slate-500 block">bin-{idx}</span>
                      <span className="font-bold">{val}</span>
                    </div>
                  ))
                ) : (
                  <span className="col-span-4 text-slate-650 uppercase font-bold tracking-widest animate-pulse">NO SIGNAL</span>
                )}
              </div>
            </div>

            <div className="glass-panel p-4 rounded-xl border border-obsidian-800/30 space-y-3 flex flex-col justify-between">
              <div>
                <span className="text-[10px] font-mono tracking-widest text-slate-500 uppercase block mb-1">
                  BassForge DSP Exciter Parameters
                </span>
                <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs font-mono pt-1 text-slate-300">
                  <div className="flex justify-between border-b border-obsidian-800/30 pb-0.5">
                    <span className="text-slate-500">Sub-Bass:</span>
                    <span className="text-gold-500 font-bold">+{audioState.bass.subBassBoost} dB</span>
                  </div>
                  <div className="flex justify-between border-b border-obsidian-800/30 pb-0.5">
                    <span className="text-slate-500">Punch:</span>
                    <span className="text-gold-500 font-bold">+{audioState.bass.bassEnhance} dB</span>
                  </div>
                  <div className="flex justify-between border-b border-obsidian-800/30 pb-0.5">
                    <span className="text-slate-500">Harmonics:</span>
                    <span className="text-gold-500 font-bold">{audioState.bass.harmonicsMix}%</span>
                  </div>
                  <div className="flex justify-between border-b border-obsidian-800/30 pb-0.5">
                    <span className="text-slate-500">Crossover:</span>
                    <span className="text-gold-500 font-bold">{audioState.bass.monoCrossover} Hz</span>
                  </div>
                </div>
              </div>

              <div className="text-[9px] font-mono text-slate-500">
                DSP Status: <span className="text-emerald-450 font-bold">ACTIVE ROUTING</span> | Profile: <span className="text-gold-500 uppercase font-bold">{audioState.bass.mode}</span>
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};

const rootElement = document.getElementById('root');
if (rootElement) {
  createRoot(rootElement).render(<VerificationPage />);
}
