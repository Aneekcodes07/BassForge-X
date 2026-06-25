import { AudioState, Preset } from '../shared/types';

console.log('[BassForge X] Isolated bridge content script loaded.');

// 1. Inject Extension base URL into Main World context before content-main executes
try {
  const script = document.createElement('script');
  script.textContent = `window.__BASSFORGE_EXTENSION_URL__ = "${chrome.runtime.getURL('')}";`;
  (document.head || document.documentElement).appendChild(script);
  script.remove();
} catch (e) {
  console.error('[BassForge X] Failed to inject extension URL context:', e);
}

// Helper to broadcast state updates to MAIN world context
function broadcastStateToMainWorld(state: AudioState) {
  window.postMessage({
    source: 'BASSFORGE_ISOLATED',
    type: 'STATE_UPDATE',
    state
  }, '*');
}

// Fetch current audio state from storage and broadcast
function fetchAndBroadcastState() {
  chrome.storage.local.get(['audioState'], (result) => {
    if (result.audioState) {
      broadcastStateToMainWorld(result.audioState as AudioState);
    }
  });
}

// Monitor storage changes
chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === 'local' && changes.audioState) {
    broadcastStateToMainWorld(changes.audioState.newValue as AudioState);
  }
});

// Bridge messaging from MAIN world to local storage & popup port
window.addEventListener('message', (event) => {
  if (event.source !== window) return;

  const data = event.data;
  if (!data) return;

  // Initial State Request
  if (data.source === 'BASSFORGE_MAIN' && data.type === 'REQUEST_INITIAL_STATE') {
    fetchAndBroadcastState();
  }

  // Handle AI Auto-Optimize preset switch recommended by the classifier
  if (data.source === 'BASSFORGE_MAIN' && data.type === 'AI_AUTO_PRESET_CHANGE') {
    const recommendedPresetId = data.presetId;
    console.log(`[BassForge X] Classifier recommendation: ${recommendedPresetId}. Applying...`);

    chrome.storage.local.get(['presets', 'audioState'], (result) => {
      const presets = (result.presets as Preset[]) || [];
      const currentAudioState = result.audioState as AudioState;

      // Only switch if AI auto-apply mode is active (or deprecated aiOptimize flag is true)
      if (currentAudioState && (currentAudioState.aiMode === 'auto-apply' || currentAudioState.aiOptimize)) {
        const targetPreset = presets.find(p => p.id === recommendedPresetId);
        if (targetPreset) {
          const nextState: AudioState = {
            ...targetPreset.state,
            enabled: currentAudioState.enabled, // retain current power state
            aiOptimize: currentAudioState.aiOptimize,
            aiMode: currentAudioState.aiMode
          };
          chrome.storage.local.set({
            audioState: nextState,
            activePresetId: recommendedPresetId
          });
        }
      }
    });
  }
});

// Handle tab-specific profile loading from background
chrome.runtime.onMessage.addListener((message) => {
  if (message.type === 'APPLY_PROFILE_STATE' && message.state) {
    broadcastStateToMainWorld(message.state as AudioState);
  }
});

// Setup Port connections from the popup for visuals & telemetry
chrome.runtime.onConnect.addListener((port) => {
  // 4a. Handle Visualizer Port connection
  if (port.name === 'bassforge-visuals') {
    window.postMessage({ source: 'BASSFORGE_ISOLATED', type: 'VISUALIZER_PORT_STATUS', active: true }, '*');

    const handleMainWorldVisuals = (event: MessageEvent) => {
      const data = event.data;
      if (data && data.source === 'BASSFORGE_MAIN' && data.type === 'VISUALIZER_DATA') {
        port.postMessage({
          type: 'VISUALIZER_FRAME',
          frequency: data.frequency,
          highResFrequency: data.highResFrequency,
          waveform: data.waveform,
          peakL: data.peakL,
          peakR: data.peakR
        });
      }
    };

    window.addEventListener('message', handleMainWorldVisuals);

    port.onDisconnect.addListener(() => {
      window.removeEventListener('message', handleMainWorldVisuals);
      window.postMessage({ source: 'BASSFORGE_ISOLATED', type: 'VISUALIZER_PORT_STATUS', active: false }, '*');
    });
  }

  // 4b. Handle Telemetry Port connection
  if (port.name === 'bassforge-telemetry') {
    const handleMainWorldTelemetry = (event: MessageEvent) => {
      const data = event.data;
      if (data && data.source === 'BASSFORGE_MAIN' && (data.type === 'TELEMETRY_FRAME' || data.type === 'TELEMETRY_UPDATE')) {
        port.postMessage({
          type: 'TELEMETRY_FRAME',
          telemetry: data.telemetry
        });
      }
    };

    window.addEventListener('message', handleMainWorldTelemetry);

    port.onDisconnect.addListener(() => {
      window.removeEventListener('message', handleMainWorldTelemetry);
    });
  }
});

// Initial boot fetch
fetchAndBroadcastState();
