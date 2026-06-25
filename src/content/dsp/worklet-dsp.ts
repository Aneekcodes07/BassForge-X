import { AudioState, TelemetryData } from '../../shared/types';

export class WorkletEngine {
  private ctx: AudioContext;
  private inputNode: MediaStreamAudioSourceNode | MediaElementAudioSourceNode | GainNode;
  private outputNode: GainNode;
  private workletNode: AudioWorkletNode;
  
  public analyser: AnalyserNode;
  private onTelemetryCallback?: (data: TelemetryData) => void;

  constructor(context: AudioContext, sourceNode: MediaStreamAudioSourceNode | MediaElementAudioSourceNode | GainNode) {
    this.ctx = context;
    this.inputNode = sourceNode;
    this.outputNode = this.ctx.createGain();

    // 1. Initialize Analyser
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 2048;
    this.analyser.smoothingTimeConstant = 0.8;

    // 2. Instantiate the AudioWorkletNode (registered as 'bassforge-processor')
    this.workletNode = new AudioWorkletNode(this.ctx, 'bassforge-processor');

    // 3. Set up message listener for real-time telemetry from worklet
    this.workletNode.port.onmessage = (event) => {
      const data = event.data;
      if (data.type === 'TELEMETRY_UPDATE' && this.onTelemetryCallback) {
        this.onTelemetryCallback(data.telemetry);
      }
    };

    this.buildGraph();
  }

  private buildGraph() {
    // Input -> AudioWorkletNode -> Analyser -> Output
    this.inputNode.connect(this.workletNode);
    this.workletNode.connect(this.analyser);
    this.analyser.connect(this.outputNode);
  }

  public connect(destination: AudioNode) {
    this.outputNode.connect(destination);
  }

  public disconnect() {
    this.outputNode.disconnect();
  }

  public updateState(state: AudioState, adaptive?: { adaptivePreGain?: number; adaptiveBass?: number; adaptiveDialogue?: number; adaptiveWidth?: number }) {
    // Post new state parameters directly down to the AudioWorklet audio thread
    this.workletNode.port.postMessage({
      type: 'UPDATE_PARAMETERS',
      state,
      adaptive: adaptive ? {
        preGain: adaptive.adaptivePreGain,
        bass: adaptive.adaptiveBass,
        dialogue: adaptive.adaptiveDialogue,
        width: adaptive.adaptiveWidth
      } : undefined
    });
  }

  // Register callback to receive K-Weighted LUFS and phase correlation telemetry
  public setTelemetryCallback(callback: (data: TelemetryData) => void) {
    this.onTelemetryCallback = callback;
  }
}
