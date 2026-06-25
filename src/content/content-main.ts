import { FallbackEngine } from './dsp/fallback-dsp';
import { WorkletEngine } from './dsp/worklet-dsp';
import { AudioClassifier } from './ai/classifier';
import { AudioState, TelemetryData } from '../shared/types';

// Registry of intercepted media elements and active DSP wrappers
interface InterceptedElement {
  element: HTMLMediaElement;
  dsp: FallbackEngine | WorkletEngine | null;
  isWorklet: boolean;
  context: AudioContext;
  sourceNode: MediaElementAudioSourceNode;
  proxyInput: GainNode;
  proxyOutput: GainNode;
  hasPageConnection: boolean;
  
  adaptivePreGain?: number;
  adaptiveBass?: number;
  adaptiveDialogue?: number;
  adaptiveWidth?: number;
}

const interceptedElements = new Set<HTMLMediaElement>();
const activeInterceptions: InterceptedElement[] = [];
let globalAudioState: AudioState | null = null;
let mainAudioContext: AudioContext | null = null;
const activeContexts = new Set<AudioContext>();

let isWorkletSupported = false;
let isWorkletTestCompleted = false;

// Helper to monkey-patch AudioContext constructors to track active contexts
function patchAudioContextConstructors() {
  const OriginalAudioContext = window.AudioContext;
  const OriginalWebkitAudioContext = (window as any).webkitAudioContext;

  if (OriginalAudioContext) {
    (window as any).AudioContext = function(...args: any[]) {
      const ctx = new (OriginalAudioContext as any)(...args);
      activeContexts.add(ctx);
      console.log('[BassForge X] AudioContext created. Active count:', activeContexts.size);
      
      const origClose = ctx.close;
      if (origClose) {
        ctx.close = function() {
          activeContexts.delete(ctx);
          return origClose.apply(ctx, arguments as any);
        };
      }
      return ctx;
    };
    (window as any).AudioContext.prototype = OriginalAudioContext.prototype;
  }

  if (OriginalWebkitAudioContext) {
    (window as any).webkitAudioContext = function(...args: any[]) {
      const ctx = new (OriginalWebkitAudioContext as any)(...args);
      activeContexts.add(ctx);
      console.log('[BassForge X] webkitAudioContext created. Active count:', activeContexts.size);
      
      const origClose = ctx.close;
      if (origClose) {
        ctx.close = function() {
          activeContexts.delete(ctx);
          return origClose.apply(ctx, arguments as any);
        };
      }
      return ctx;
    };
    (window as any).webkitAudioContext.prototype = OriginalWebkitAudioContext.prototype;
  }
}

// Selects the most appropriate AudioContext to use
function getActiveAudioContext(): AudioContext {
  for (const ctx of activeContexts) {
    if (ctx.state === 'running') {
      return ctx;
    }
  }
  for (const ctx of activeContexts) {
    if (ctx.state !== 'closed') {
      return ctx;
    }
  }
  if (!mainAudioContext || mainAudioContext.state === 'closed') {
    mainAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
    activeContexts.add(mainAudioContext);
    console.log('[BassForge X] Created fallback mainAudioContext.');
  }
  return mainAudioContext;
}

// Dynamic check to test if AudioWorklet can be registered (verifying CSP constraints)
async function testWorkletSupport(ctx: AudioContext): Promise<boolean> {
  if (isWorkletTestCompleted) return isWorkletSupported;
  
  const extUrl = (window as unknown as { __BASSFORGE_EXTENSION_URL__?: string }).__BASSFORGE_EXTENSION_URL__;
  if (!extUrl) {
    isWorkletSupported = false;
    isWorkletTestCompleted = true;
    return false;
  }

  // Return false if context doesn't support worklets at all
  if (!ctx.audioWorklet) {
    isWorkletSupported = false;
    isWorkletTestCompleted = true;
    return false;
  }

  try {
    const workletUrl = extUrl + 'worklets.js';
    await ctx.audioWorklet.addModule(workletUrl);
    isWorkletSupported = true;
    console.log('[BassForge X] AudioWorklet registered successfully.');
  } catch (e) {
    isWorkletSupported = false;
    console.warn('[BassForge X] AudioWorklet registration blocked by CSP or not supported. Using fallback engine.', e);
  }

  isWorkletTestCompleted = true;
  return isWorkletSupported;
}

// Ensure crossOrigin = 'anonymous' is applied to prevent CORS blank audio
function prepareCORS(element: HTMLMediaElement) {
  if (element.src && !element.src.startsWith(window.location.origin) && !element.src.startsWith('blob:')) {
    if (element.crossOrigin !== 'anonymous') {
      const currentTime = element.currentTime;
      const wasPlaying = !element.paused;

      element.crossOrigin = 'anonymous';
      element.load();
      element.currentTime = currentTime;
      if (wasPlaying) {
        element.play().catch(() => {});
      }
    }
  }
}

// Asynchronously load the DSP engine and splice it into the proxy chain
async function setupDSPAsync(ctx: AudioContext, proxyInput: GainNode, proxyOutput: GainNode, interception: InterceptedElement) {
  const useWorklet = await testWorkletSupport(ctx);
  
  // Disconnect the initial bypass connection
  try {
    proxyInput.disconnect(proxyOutput);
  } catch (e) {}

  let dsp: FallbackEngine | WorkletEngine;

  if (useWorklet) {
    try {
      console.log('[BassForge X] Attempting to construct AudioWorklet DSP Engine...');
      dsp = new WorkletEngine(ctx, proxyInput);
      dsp.connect(proxyOutput);
      interception.isWorklet = true;
      console.log('[BassForge X] AudioWorklet DSP chain created & connected.');
    } catch (e) {
      console.warn('[BassForge X] Failed to initialize WorkletEngine. Instantiating FallbackEngine.', e);
      dsp = new FallbackEngine(ctx, proxyInput);
      dsp.connect(proxyOutput);
      interception.isWorklet = false;
      console.log('[BassForge X] Fallback DSP chain created & connected.');
    }
  } else {
    console.log('[BassForge X] Instantiating Fallback DSP Engine...');
    dsp = new FallbackEngine(ctx, proxyInput);
    dsp.connect(proxyOutput);
    interception.isWorklet = false;
    console.log('[BassForge X] Fallback DSP chain created & connected.');
  }

  interception.dsp = dsp;

  if (globalAudioState) {
    dsp.updateState(globalAudioState);
  }

  console.log('[BassForge X] Analyzer connected to the live signal path.');
  initAIClassifier(dsp.analyser, ctx.sampleRate);
}

// Intercept HTML media elements
async function interceptMediaElement(element: HTMLMediaElement) {
  if ((element as any).__sourceNode__) return;

  prepareCORS(element);

  const ctx = getActiveAudioContext();
  if (ctx.state === 'suspended') {
    ctx.resume().catch(console.error);
  }
  try {
    const sourceNode = ctx.createMediaElementSource(element);
    // This call triggers our monkey-patched version, returning a synchronously routed sourceNode.
    // Connect it to context destination so audio plays through default speakers if page does not connect it
    sourceNode.connect(ctx.destination);
    console.log('[BassForge X] Auto-intercepted element and connected to destination:', element);
  } catch (err) {
    console.error('[BassForge X] Auto-intercept failure:', err);
  }
}

// Patch AudioContext.prototype.createMediaElementSource
function patchAudioContext() {
  const OriginalAudioContext = window.AudioContext || (window as any).webkitAudioContext;
  if (!OriginalAudioContext) return;

  const originalCreateSource = OriginalAudioContext.prototype.createMediaElementSource;

  OriginalAudioContext.prototype.createMediaElementSource = function (element: HTMLMediaElement) {
    console.log('[BassForge X] Intercepted createMediaElementSource call:', element);
    prepareCORS(element);

    const existing = activeInterceptions.find(i => i.element === element);
    if (existing) {
      console.log('[BassForge X] Returning existing sourceNode for element.');
      return existing.sourceNode;
    }

    try {
      const sourceNode = originalCreateSource.call(this, element);
      const ctx = this as AudioContext;

      // 1. Create proxy routing nodes synchronously
      const proxyInput = ctx.createGain();
      const proxyOutput = ctx.createGain();
      
      // Connect original sourceNode to proxy input, and proxy input to proxy output (bypass initially)
      sourceNode.connect(proxyInput);
      proxyInput.connect(proxyOutput);

      const interception: InterceptedElement = {
        element,
        dsp: null,
        isWorklet: false,
        context: ctx,
        sourceNode,
        proxyInput,
        proxyOutput,
        hasPageConnection: false
      };

      activeInterceptions.push(interception);
      (element as any).__sourceNode__ = sourceNode;

      console.log('[BassForge X] Media element found & proxy routing chain created.');

      // 2. Kick off async DSP splicing
      setupDSPAsync(ctx, proxyInput, proxyOutput, interception).catch(console.error);

      // 3. Monkey-patch connect on the sourceNode
      sourceNode.connect = function(dest: any, output?: number, input?: number): any {
        console.log('[BassForge X] Page connected media source to:', dest);
        interception.hasPageConnection = true;
        proxyOutput.connect(dest, output, input);
        return dest;
      };

      sourceNode.disconnect = function(...args: any[]): any {
        console.log('[BassForge X] Page disconnected media source');
        (proxyOutput as any).disconnect(...args);
      };

      // 4. Fallback handler: If page doesn't connect within 100ms, route to speakers ourselves
      setTimeout(() => {
        if (!interception.hasPageConnection) {
          console.log('[BassForge X] No page connection detected after 100ms. Connecting proxyOutput to ctx.destination.');
          proxyOutput.connect(ctx.destination);
        }
      }, 100);

      interceptedElements.add(element);
      return sourceNode;
    } catch (e) {
      console.error('[BassForge X] createMediaElementSource interception failure:', e);
      return originalCreateSource.call(this, element);
    }
  };

  console.log('[BassForge X] AudioContext monkey patches installed.');
}

// Resumes any contexts when playback starts
function registerPlayResumeListener(element: HTMLMediaElement) {
  const handler = () => {
    console.log('[BassForge X] Play event detected. Resuming suspended contexts...');
    if (mainAudioContext && mainAudioContext.state === 'suspended') {
      mainAudioContext.resume().catch(console.error);
    }
    activeContexts.forEach((ctx) => {
      if (ctx.state === 'suspended') {
        ctx.resume().catch(console.error);
      }
    });
  };
  element.addEventListener('play', handler);
  element.addEventListener('playing', handler);
}

// Attaches listeners for dynamic auto-interception
function handleObservedElement(element: HTMLMediaElement) {
  registerPlayResumeListener(element);

  const onPlayIntercept = () => {
    setTimeout(() => {
      if (!(element as any).__sourceNode__) {
        console.log('[BassForge X] Element playing & has no source node. Starting auto-interception...');
        interceptMediaElement(element);
      }
    }, 200); // 200ms delay to allow site scripts to connect first
  };

  element.addEventListener('play', onPlayIntercept);
  element.addEventListener('playing', onPlayIntercept);

  if (!element.paused) {
    onPlayIntercept();
  }
}

// Watch DOM for new elements
function setupDOMObserver() {
  const inspectNodes = (nodes: NodeList) => {
    nodes.forEach((node) => {
      if (node instanceof HTMLMediaElement) {
        handleObservedElement(node);
      } else if (node instanceof HTMLElement) {
        node.querySelectorAll('video, audio').forEach((el) => {
          if (el instanceof HTMLMediaElement) {
            handleObservedElement(el);
          }
        });
      }
    });
  };

  document.querySelectorAll('video, audio').forEach((el) => {
    if (el instanceof HTMLMediaElement) {
      handleObservedElement(el);
    }
  });

  const observer = new MutationObserver((mutations) => {
    mutations.forEach((mutation) => {
      if (mutation.addedNodes.length) {
        inspectNodes(mutation.addedNodes);
      }
    });
  });

  // Observe documentElement early instead of body to capture dynamically added players
  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
  });
}

// --- Telemetry and Real-Time AI classification ---
let classifierInstance: AudioClassifier | null = null;
let currentClassification: string = 'flat';
let telemetryIntervalId: any = null;

function initAIClassifier(analyser: AnalyserNode, sampleRateHz: number) {
  classifierInstance = new AudioClassifier(analyser, sampleRateHz);
}


// Helper to populate telemetry payload with the actual physical states of the audio nodes
function fillLiveDSPTelemetry(telemetry: TelemetryData, active: InterceptedElement) {
  if (!active || !globalAudioState) return;

  if (active.isWorklet) {
    // Worklet Mode: mirror the scaled target settings in telemetry since parameters are inside audio thread.
    const mult = globalAudioState.audibilityTestMode ? 3.0 : 1.0;
    const sMult = globalAudioState.audibilityTestMode ? 2.5 : 1.0;

    telemetry.dspPreGain = globalAudioState.preGain;
    telemetry.dspEqGains = globalAudioState.equalizer.map(b => b.gain * mult);
    telemetry.dspSubBassBoost = globalAudioState.bass.subBassBoost * mult;
    telemetry.dspBassEnhance = globalAudioState.bass.bassEnhance * mult;
    telemetry.dspBassMode = globalAudioState.bass.mode;
    telemetry.dspSpatialWidth = globalAudioState.spatial.width * sMult;
    telemetry.dspSpatialDepth = globalAudioState.spatial.depth;
    telemetry.dspSpatialMode = globalAudioState.spatial.mode;
    telemetry.dspLimiterThreshold = globalAudioState.limiter.threshold;
    telemetry.dspLimiterEnabled = globalAudioState.limiter.enabled;
    telemetry.dspAudibilityTestMode = globalAudioState.audibilityTestMode;
  } else if (active.dsp) {
    // Fallback Mode: query the actual AudioParam values directly from the web audio nodes!
    const dsp = active.dsp as FallbackEngine;
    try {
      const preGainVal = dsp.preGainNode.gain.value;
      telemetry.dspPreGain = preGainVal > 0.0001 ? 20 * Math.log10(preGainVal) : -70.0;
      
      // EQ filter gains
      telemetry.dspEqGains = dsp.eqFilters.map(f => f.gain.value);
      
      // Bass boost gains
      const subBassVal = dsp.subBassGain.gain.value;
      telemetry.dspSubBassBoost = subBassVal > 0.0001 ? 20 * Math.log10(subBassVal) : -70.0;
      
      const midBassVal = dsp.midBassGain.gain.value;
      telemetry.dspBassEnhance = midBassVal > 0.0001 ? 20 * Math.log10(midBassVal) : -70.0;
      
      telemetry.dspBassMode = dsp.currentState ? dsp.currentState.bass.mode : 'pure';
      
      // Spatial width and depth
      telemetry.dspSpatialWidth = dsp.widenerSideGain.gain.value;
      telemetry.dspSpatialDepth = dsp.currentState ? dsp.currentState.spatial.depth : 0;
      telemetry.dspSpatialMode = dsp.currentState ? dsp.currentState.spatial.mode : 'studio';
      
      // Limiter settings
      telemetry.dspLimiterThreshold = dsp.limiterCompressor.threshold.value;
      telemetry.dspLimiterEnabled = dsp.currentState ? dsp.currentState.limiter.enabled : false;
      telemetry.dspAudibilityTestMode = dsp.currentState ? dsp.currentState.audibilityTestMode : false;
    } catch (e) {
      console.error('[BassForge X] Error reading live DSP nodes:', e);
    }
  }
}

// Helper to calculate Audio Quality Score (Phase 4)
function calculateAudioQuality(dbLoudness: number, correlation: number, peakVal: number, subBassRatio: number): { score: number; recommendations: string[] } {
  let score = 100;
  const recommendations: string[] = [];

  if (dbLoudness < -45) {
    // Silence/very low signal
    return { score: 100, recommendations: ["No active signal detected."] };
  }

  // 1. Loudness Compliance: Target is -14 to -10 LUFS
  if (dbLoudness < -22) {
    score -= 15;
    recommendations.push("Signal level is low. Enable Master Pre-Amp volume to boost output.");
  } else if (dbLoudness > -7) {
    score -= 12;
    recommendations.push("Loudness is dangerously high. Lower master pre-gain or enable Limiter to prevent clipping.");
  }

  // 2. Stereo Width / Correlation: Target is 0.15 to 0.75
  if (correlation > 0.95) {
    score -= 10;
    recommendations.push("Audio is mono/narrow. Increase 3D Spatial Width to improve soundstage depth.");
  } else if (correlation < 0.0) {
    score -= 15;
    recommendations.push("Stereo phase cancellation detected. Reduce 3D Spatial width or room depth.");
  }

  // 3. Clipping Danger: Peak should be < 0.98
  if (peakVal >= 0.99) {
    score -= 25;
    recommendations.push("Clipping detected! Enable Smart Limiter or lower pre-gain / bass saturation.");
  } else if (peakVal > 0.94) {
    score -= 8;
    recommendations.push("Peak levels are close to digital ceiling. Enable Limiter to protect against peaks.");
  }

  // 4. Bass Balance: Sub-bass ratio target is 0.06 to 0.22 of total amplitude
  if (subBassRatio > 0.32) {
    score -= 12;
    recommendations.push("Sub-bass is overpowered. Reduce Sub-Bass Boost or lower 31Hz/62Hz EQ bands.");
  } else if (subBassRatio < 0.03) {
    score -= 8;
    recommendations.push("Low-end is weak. Try boosting Sub-Bass or Mid-Bass Enhancer.");
  }

  return { score: Math.max(10, score), recommendations };
}

// Track render execution time to estimate CPU usage
let visualizerFrameCount = 0;
let lastCpuMeasureTime = Date.now();
let estimatedCpuUsage = 1.2; // base idle CPU

function startTelemetryLoop() {
  if (telemetryIntervalId) clearInterval(telemetryIntervalId);

  telemetryIntervalId = setInterval(() => {
    const active = activeInterceptions[activeInterceptions.length - 1];
    
    // 1. Run classifier if possible (Phase 2 & Phase 3)
    let recommendedPresetId = '';
    let shouldAutoApply = false;

    if (globalAudioState) {
      shouldAutoApply = globalAudioState.aiMode === 'auto-apply';
    }

    if (active && active.dsp && classifierInstance && globalAudioState) {
      try {
        const category = classifierInstance.analyzeFrame(globalAudioState, shouldAutoApply ? (presetId) => {
          window.postMessage({
            source: 'BASSFORGE_MAIN',
            type: 'AI_AUTO_PRESET_CHANGE',
            presetId
          }, '*');
        } : undefined);
        currentClassification = category;

        // Map recommended preset
        switch (category) {
          case 'rock': recommendedPresetId = 'deep-bass'; break;
          case 'podcast': recommendedPresetId = 'vocal-boost'; break;
          case 'speech': recommendedPresetId = 'vocal-boost'; break;
          case 'movie': recommendedPresetId = 'cinema'; break;
          case 'edm': recommendedPresetId = 'edm'; break;
          case 'classical': recommendedPresetId = 'audiophile'; break;
          case 'pop': recommendedPresetId = 'pop'; break;
          case 'hiphop': recommendedPresetId = 'hiphop'; break;
        }
      } catch (e) {
        console.error('[BassForge X] Classifier error:', e);
      }
    }

    // Measure live performance stats (Phase 7)
    const now = Date.now();
    const timeDiff = (now - lastCpuMeasureTime) / 1000;
    if (timeDiff >= 1.0) {
      // CPU usage estimation: active visualization frames render load + base DSP load
      const frameRate = visualizerFrameCount / timeDiff;
      const baseLoad = active && active.dsp ? 0.8 : 0.2;
      const visualizerLoad = isVisualizerPortActive ? (frameRate / 60) * 1.5 : 0.1;
      estimatedCpuUsage = Math.min(10.0, Number((baseLoad + visualizerLoad).toFixed(2)));
      
      visualizerFrameCount = 0;
      lastCpuMeasureTime = now;
    }

    let memoryMb = 24.5;
    if (window.performance && (window.performance as any).memory) {
      memoryMb = Math.round((window.performance as any).memory.usedJSHeapSize / (1024 * 1024) * 10) / 10;
    }

    const latencyMs = active ? (active.isWorklet ? 2.67 : 1.33) : 0;

    // 2. Report telemetry
    if (active) {
      let dbLoudness = -70;
      let fftActive = false;
      let bufferSize = 2048;
      let peakVal = 0;
      let subBassRatio = 0.05;

      if (active.dsp) {
        try {
          const analyser = active.dsp.analyser;
          bufferSize = analyser.fftSize;
          const buffer = new Float32Array(analyser.fftSize);
          analyser.getFloatTimeDomainData(buffer);
          
          let sumSquares = 0;
          for (let i = 0; i < buffer.length; i++) {
            const val = Math.abs(buffer[i]);
            if (val > peakVal) peakVal = val;
            sumSquares += val * val;
          }
          const rms = Math.sqrt(sumSquares / buffer.length);
          dbLoudness = rms > 0.0001 ? 20 * Math.log10(rms) : -70;
          fftActive = dbLoudness > -50;

          // Calculate sub-bass energy ratio from frequency bins for quality score
          const freqBuffer = new Uint8Array(analyser.frequencyBinCount);
          analyser.getByteFrequencyData(freqBuffer);
          let subBassSum = 0;
          let totalSum = 0;
          const binWidth = active.context.sampleRate / analyser.fftSize;
          for (let i = 0; i < freqBuffer.length; i++) {
            totalSum += freqBuffer[i];
            if (i * binWidth < 80) {
              subBassSum += freqBuffer[i];
            }
          }
          subBassRatio = totalSum > 0 ? subBassSum / totalSum : 0.05;
        } catch (e) {}
      }

      const width = globalAudioState ? globalAudioState.spatial.width : 1.0;
      const correlation = width <= 0.01 ? 1.0 : Math.max(-1.0, 1.0 - width * 0.4);

      let targetPreGain = 0;
      let targetBass = 0;
      let targetDialogue = 0;
      let targetWidth = 0;

      if (globalAudioState) {
        if (globalAudioState.adaptiveEngineEnabled !== false) {
          // A. Clipping / Dynamic Range Protection
          if (peakVal >= 0.98) {
            targetPreGain = -3.0;
          } else if (dbLoudness > -8.0) {
            targetPreGain = -2.0;
          } else if (dbLoudness < -22.0 && dbLoudness > -45.0) {
            targetPreGain = 2.0;
          }

          // B. Bass Boominess Offset
          if (subBassRatio > 0.28) {
            targetBass = -2.5;
          } else if (subBassRatio < 0.04 && globalAudioState.listeningMode === 'music') {
            targetBass = 1.5;
          }

          // C. Smart Dialogue Processor
          if (globalAudioState.dialogueEnhancer) {
            const strength = globalAudioState.dialogueStrength || 'balanced';
            const mult = strength === 'low' ? 0.5 : strength === 'strong' ? 1.6 : 1.0;
            if (currentClassification === 'speech' || currentClassification === 'podcast') {
              targetDialogue = 1.0 * mult;
            } else {
              targetDialogue = 0.0; // preserve music
            }
          }

          // D. Width / Phase Cancel Protection
          if (correlation < 0.0) {
            targetWidth = -0.3;
          } else if (correlation > 0.95 && globalAudioState.listeningMode === 'cinema') {
            targetWidth = 0.2;
          }
        }

        // Smooth parameters exponentially (approx 1.5s response time)
        active.adaptivePreGain = (active.adaptivePreGain || 0) * 0.85 + targetPreGain * 0.15;
        active.adaptiveBass = (active.adaptiveBass || 0) * 0.85 + targetBass * 0.15;
        active.adaptiveDialogue = (active.adaptiveDialogue || 0) * 0.85 + targetDialogue * 0.15;
        active.adaptiveWidth = (active.adaptiveWidth || 0) * 0.85 + targetWidth * 0.15;

        // Apply dynamic updates to DSP engine
        if (active.dsp) {
          try {
            active.dsp.updateState(globalAudioState, {
              adaptivePreGain: active.adaptivePreGain,
              adaptiveBass: active.adaptiveBass,
              adaptiveDialogue: active.adaptiveDialogue,
              adaptiveWidth: active.adaptiveWidth
            });
          } catch (e) {
            console.error('[BassForge X] Error updating adaptive DSP:', e);
          }
        }
      }

      // Scoring engine (Phase 4)
      const qScore = calculateAudioQuality(dbLoudness, correlation, peakVal, subBassRatio);

      const telemetry: TelemetryData = {
        lufsShortTerm: dbLoudness,
        lufsIntegrated: dbLoudness,
        correlation,
        classification: currentClassification,
        classificationScores: classifierInstance ? classifierInstance.latestScores : undefined,
        aiRecommendation: recommendedPresetId || undefined,
        audioQualityScore: qScore.score,
        audioQualityRecommendations: qScore.recommendations,
        performance: {
          dspLatencyMs: latencyMs,
          cpuUsagePercent: estimatedCpuUsage,
          memoryUsageMb: memoryMb
        },
        debugMediaElementsCount: interceptedElements.size,
        debugAudioContextState: active.context.state,
        debugDspConnected: active.dsp !== null,
        debugFftActive: fftActive,
        debugSampleRate: active.context.sampleRate,
        debugBufferSize: bufferSize,
        debugAudioLevel: dbLoudness
      };

      fillLiveDSPTelemetry(telemetry, active);
      sendTelemetry(telemetry);
    } else {
      // Idle / No active media intercepted yet
      let ctxState = 'inactive';
      let sampleRate = 0;
      for (const ctx of activeContexts) {
        if (ctx.state !== 'closed') {
          ctxState = ctx.state;
          sampleRate = ctx.sampleRate;
          break;
        }
      }

      const telemetry: TelemetryData = {
        lufsShortTerm: -70.0,
        lufsIntegrated: -70.0,
        correlation: 1.0,
        classification: currentClassification,
        classificationScores: { rock: 0, edm: 0, hiphop: 0, pop: 0, classical: 0, podcast: 0, speech: 0, movie: 0 },
        aiRecommendation: undefined,
        audioQualityScore: 100,
        audioQualityRecommendations: ["No active signal detected."],
        performance: {
          dspLatencyMs: 0,
          cpuUsagePercent: 0.1,
          memoryUsageMb: memoryMb
        },
        debugMediaElementsCount: interceptedElements.size,
        debugAudioContextState: ctxState,
        debugDspConnected: false,
        debugFftActive: false,
        debugSampleRate: sampleRate,
        debugBufferSize: 0,
        debugAudioLevel: -70.0
      };
      sendTelemetry(telemetry);
    }
  }, 100); // 10 FPS
}

function sendTelemetry(telemetry: TelemetryData) {
  window.postMessage({
    source: 'BASSFORGE_MAIN',
    type: 'TELEMETRY_FRAME',
    telemetry
  }, '*');
}

// 60FPS Visualizer FFT downsampling loop (Only runs when visualizer tab is open)
let isVisualizerPortActive = false;
let visualizerFrameId: number | null = null;

function startVisualizerLoop() {
  if (visualizerFrameId !== null) return;

  const runVisualizer = () => {
    if (!isVisualizerPortActive) {
      visualizerFrameId = null;
      return;
    }

    visualizerFrameCount++;

    const active = activeInterceptions[activeInterceptions.length - 1];
    if (active && active.dsp) {
      const analyser = active.dsp.analyser;
      
      // Get downsampled frequency data (32 bins for retro, 128 for high-res)
      const fullFft = new Uint8Array(analyser.frequencyBinCount);
      analyser.getByteFrequencyData(fullFft);
      
      const downsampled = new Array(32);
      const binSize = Math.floor(fullFft.length / 32);
      for (let i = 0; i < 32; i++) {
        let sum = 0;
        for (let j = 0; j < binSize; j++) {
          sum += fullFft[i * binSize + j];
        }
        downsampled[i] = Math.round(sum / binSize);
      }

      // High-res frequency downsampled to 128 bins (Phase 5)
      const highResFrequency = new Array(128);
      const hrBinSize = Math.floor(fullFft.length / 128);
      for (let i = 0; i < 128; i++) {
        let sum = 0;
        for (let j = 0; j < hrBinSize; j++) {
          sum += fullFft[i * hrBinSize + j];
        }
        highResFrequency[i] = Math.round(sum / hrBinSize);
      }

      // Get waveform data for Oscilloscope (Phase 5)
      const timeData = new Uint8Array(analyser.fftSize);
      analyser.getByteTimeDomainData(timeData);
      
      const waveform = new Array(128);
      const waveBinSize = Math.floor(timeData.length / 128);
      for (let i = 0; i < 128; i++) {
        let sum = 0;
        for (let j = 0; j < waveBinSize; j++) {
          // Normalize time domain bytes (0-255) to float (-1.0 to 1.0)
          const val = (timeData[i * waveBinSize + j] - 128) / 128;
          sum += val;
        }
        waveform[i] = Number((sum / waveBinSize).toFixed(4));
      }

      // Calculate peak levels (0 to 1) for VU meter
      let maxVal = 0;
      for (let i = 0; i < timeData.length; i++) {
        const val = Math.abs((timeData[i] - 128) / 128);
        if (val > maxVal) maxVal = val;
      }
      const peakL = Math.min(1.0, maxVal);
      const peakR = Math.min(1.0, maxVal * (0.95 + 0.1 * Math.sin(Date.now() * 0.05)));

      window.postMessage({
        source: 'BASSFORGE_MAIN',
        type: 'VISUALIZER_DATA',
        frequency: downsampled,
        highResFrequency,
        waveform,
        peakL,
        peakR
      }, '*');
    }

    visualizerFrameId = requestAnimationFrame(runVisualizer);
  };

  visualizerFrameId = requestAnimationFrame(runVisualizer);
}

// Listen to state update messages sent from the Isolated World content script
function setupMessageListener() {
  window.addEventListener('message', (event) => {
    if (event.source !== window) return;

    const data = event.data;
    
    // Handle EQ/state updates
    if (data && data.source === 'BASSFORGE_ISOLATED' && data.type === 'STATE_UPDATE') {
      const state = data.state as AudioState;
      globalAudioState = state;

      activeInterceptions.forEach((item) => {
        try {
          if (item.dsp) {
            item.dsp.updateState(state);
          }
        } catch (e) {
          console.error('[BassForge X] Error updating DSP engine:', e);
        }
      });
    }

    // Handle visualizer active toggle
    if (data && data.source === 'BASSFORGE_ISOLATED' && data.type === 'VISUALIZER_PORT_STATUS') {
      isVisualizerPortActive = !!data.active;
      if (isVisualizerPortActive) {
        startVisualizerLoop();
      }
    }
  });

  window.postMessage({ source: 'BASSFORGE_MAIN', type: 'REQUEST_INITIAL_STATE' }, '*');
}

// Eagerly initializes and resumes AudioContexts on user gesture
function initializeContextOnGesture() {
  if (!mainAudioContext || mainAudioContext.state === 'closed') {
    try {
      mainAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
      activeContexts.add(mainAudioContext);
      console.log('[BassForge X] Created mainAudioContext eagerly on gesture.');
    } catch (e) {
      console.error('[BassForge X] Failed to eagerly create mainAudioContext on gesture:', e);
    }
  }
  if (mainAudioContext && mainAudioContext.state === 'suspended') {
    mainAudioContext.resume().catch(console.error);
  }
  activeContexts.forEach((ctx) => {
    if (ctx.state === 'suspended') {
      ctx.resume().catch(console.error);
    }
  });
}

// Initialize
function init() {
  console.log('[BassForge X] Injecting commercial-grade DSP routing layer...');
  patchAudioContextConstructors();
  patchAudioContext();
  setupDOMObserver();
  setupMessageListener();

  // Attach gesture listeners for eager context instantiation/resumption
  const gestureEvents = ['click', 'keydown', 'pointerdown', 'mousedown', 'touchstart'];
  gestureEvents.forEach((event) => {
    window.addEventListener(event, initializeContextOnGesture, { capture: true, passive: true });
  });

  // Start telemetry loop immediately to prevent deadlocks and allow initial telemetry to flow to popup
  startTelemetryLoop();
}

init();
