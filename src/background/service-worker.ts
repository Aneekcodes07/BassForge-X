import { DEFAULT_AUDIO_STATE, DEFAULT_PRESETS, DEFAULT_PROFILES } from '../shared/constants';
import { AudioState, Preset, WebsiteProfile } from '../shared/types';

// Check and auto-switch preset or custom state based on tab URL
function handleTabUrlChange(tabId: number, url: string) {
  if (!url) return;
  chrome.storage.local.get(['presets', 'profiles', 'audioState', 'autoSwitchProfiles'], (result) => {
    // If auto switching is disabled, do nothing
    if (result.autoSwitchProfiles === false) return;

    const presets = (result.presets as Preset[]) || DEFAULT_PRESETS;
    const profiles = (result.profiles as WebsiteProfile[]) || DEFAULT_PROFILES;
    const currentAudioState = result.audioState as AudioState;

    try {
      const parsedUrl = new URL(url);
      const host = parsedUrl.hostname.toLowerCase();

      const matchedProfile = profiles.find((p) => host.includes(p.domain.toLowerCase()));
      if (matchedProfile) {
        console.log(`[BassForge X] Matches website profile! Domain: ${matchedProfile.domain}`);
        
        let newState: AudioState;
        let nextPresetId = matchedProfile.presetId;

        if (matchedProfile.customSettings) {
          newState = {
            ...currentAudioState,
            preGain: matchedProfile.customSettings.preGain,
            equalizer: matchedProfile.customSettings.equalizer,
            bass: matchedProfile.customSettings.bass,
            spatial: matchedProfile.customSettings.spatial
          };
          nextPresetId = matchedProfile.customSettings.activePresetId || 'custom';
        } else {
          const preset = presets.find((pr) => pr.id === matchedProfile.presetId) || presets.find(p => p.id === 'flat');
          if (preset) {
            newState = {
              ...preset.state,
              enabled: currentAudioState ? currentAudioState.enabled : true
            };
          } else {
            return;
          }
        }

        chrome.storage.local.set({ 
          audioState: newState,
          activePresetId: nextPresetId
        }, () => {
          chrome.tabs.sendMessage(tabId, {
            type: 'APPLY_PROFILE_STATE',
            state: newState
          }, () => {
            if (chrome.runtime.lastError) {
              // Gracefully ignore error if context script hasn't fully loaded yet
            }
          });
        });
      }
    } catch (e) {
      // Ignore URL parsing errors on system/chrome urls
    }
  });
}

// 1. Initial configuration on installation
chrome.runtime.onInstalled.addListener(() => {
  console.log('[BassForge X] Extension installed. Initializing storage...');
  chrome.storage.local.get(['audioState', 'presets', 'profiles', 'autoSwitchProfiles'], (result) => {
    const updates: Record<string, unknown> = {};
    if (!result.audioState) updates.audioState = DEFAULT_AUDIO_STATE;
    if (!result.presets) updates.presets = DEFAULT_PRESETS;
    if (!result.profiles) updates.profiles = DEFAULT_PROFILES;
    if (result.autoSwitchProfiles === undefined) updates.autoSwitchProfiles = true;

    if (Object.keys(updates).length > 0) {
      chrome.storage.local.set(updates, () => {
        console.log('[BassForge X] Default state initialized in storage.');
      });
    }
  });

  // Inject content scripts into existing tabs to avoid requiring a manual page refresh after reloading the extension
  chrome.tabs.query({ url: ['http://*/*', 'https://*/*'] }, (tabs) => {
    tabs.forEach((tab) => {
      if (tab.id && tab.url && !tab.url.startsWith('chrome://')) {
        console.log(`[BassForge X] Dynamically injecting content scripts into existing tab: ${tab.id} - ${tab.url}`);
        
        // Inject content-isolated.js
        chrome.scripting.executeScript({
          target: { tabId: tab.id },
          files: ['content-isolated.js']
        }, () => {
          const err = chrome.runtime.lastError;
          if (err) {
            console.log(`[BassForge X] Failed to inject content-isolated.js into tab ${tab.id}:`, err.message);
          }
        });

        // Inject content-main.js in the main world context
        chrome.scripting.executeScript({
          target: { tabId: tab.id },
          files: ['content-main.js'],
          world: 'MAIN'
        }, () => {
          const err = chrome.runtime.lastError;
          if (err) {
            console.log(`[BassForge X] Failed to inject content-main.js (MAIN world) into tab ${tab.id}:`, err.message);
          }
        });
      }
    });
  });
});

// 2. Track tab URL updates
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === 'complete' && tab.url) {
    handleTabUrlChange(tabId, tab.url);
  }
});

// 3. Track active tab changes
chrome.tabs.onActivated.addListener((activeInfo) => {
  chrome.tabs.get(activeInfo.tabId, (tab) => {
    if (tab && tab.url) {
      handleTabUrlChange(activeInfo.tabId, tab.url);
    }
  });
});
