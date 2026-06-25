import React, { useState } from 'react';
import { useStore } from '../store/useStore';
import { Globe, RefreshCcw, ToggleLeft, ToggleRight, ShieldAlert, Sparkles, Activity, Download, Upload } from 'lucide-react';
import { DEFAULT_AUDIO_STATE, DEFAULT_PRESETS, DEFAULT_PROFILES } from '../../shared/constants';

const SettingsPanel: React.FC = () => {
  const {
    audioState,
    setAudioState,
    profiles,
    presets,
    autoSwitchProfiles,
    toggleAutoSwitchProfiles,
    updateProfilePreset,
    exportFullSettings,
    importFullSettings,
    toggleShowAdvanced
  } = useStore();

  const toggleAudibilityTestMode = () => {
    setAudioState((prev) => ({
      ...prev,
      audibilityTestMode: !prev.audibilityTestMode
    }));
  };

  const [confirmReset, setConfirmReset] = useState(false);

  const handleProfilePresetChange = (domain: string, presetId: string) => {
    updateProfilePreset(domain, presetId);
  };

  const handleGlobalReset = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      setTimeout(() => setConfirmReset(false), 4000);
      return;
    }

    // Reset all storage to factory defaults
    chrome.storage.local.set({
      audioState: DEFAULT_AUDIO_STATE,
      presets: DEFAULT_PRESETS,
      profiles: DEFAULT_PROFILES,
      autoSwitchProfiles: true,
      activePresetId: 'flat'
    }, () => {
      // Force reload UI
      window.location.reload();
    });
  };

  return (
    <div className="flex flex-col gap-4 h-full">
      {/* HEADER SECTION */}
      <div>
        <h2 className="text-xl font-bold tracking-wide text-white font-sans">SETTINGS & PROFILES</h2>
        <p className="text-xs text-slate-400">Configure website-specific tunings and system settings</p>
      </div>

      <div className="grid grid-cols-12 gap-4 flex-1 overflow-hidden">
        
        {/* LEFT COLUMN: WEBSITE PROFILES TABLE */}
        <div className="col-span-8 glass-panel p-4 rounded-xl flex flex-col overflow-hidden border border-obsidian-800/30">
          <div className="flex justify-between items-center mb-3">
            <span className="text-[10px] font-mono tracking-widest text-slate-500 uppercase">
              WEBSITE PROFILE MAPPINGS
            </span>

            {/* Toggle switch for Auto Switching */}
            <button
              onClick={() => toggleAutoSwitchProfiles(!autoSwitchProfiles)}
              className="flex items-center gap-2 text-xs font-semibold focus:outline-none"
            >
              <span className="text-slate-400">Auto-Switch:</span>
              {autoSwitchProfiles ? (
                <ToggleRight className="w-6 h-6 text-gold-500" />
              ) : (
                <ToggleLeft className="w-6 h-6 text-slate-600" />
              )}
            </button>
          </div>

          {/* List of profiles scrollable */}
          <div className="flex-1 overflow-y-auto space-y-2 pr-1">
            {profiles.map((profile) => (
              <div
                key={profile.domain}
                className="flex items-center justify-between p-3 rounded-lg bg-obsidian-900/30 border border-obsidian-800/20 text-xs"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-md bg-obsidian-950 flex items-center justify-center border border-obsidian-800">
                    <Globe className="w-3.5 h-3.5 text-gold-500" />
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-200">{profile.displayName}</h4>
                    <span className="text-[9px] text-slate-500 font-mono">{profile.domain}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-[10px] text-slate-500 font-mono">Profile Preset:</span>
                  <select
                    value={profile.presetId}
                    onChange={(e) => handleProfilePresetChange(profile.domain, e.target.value)}
                    disabled={!autoSwitchProfiles}
                    className="bg-obsidian-950 border border-obsidian-800 text-slate-200 text-xs rounded-lg px-2 py-1 focus:outline-none focus:border-gold-500 disabled:opacity-40 font-sans"
                  >
                    {presets.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* RIGHT COLUMN: SYSTEM CONFIG & CLOUD SYNC */}
        <div className="col-span-4 flex flex-col gap-4 overflow-y-auto pr-1">
          
          {/* GENERAL INFO & CLOUD SYNC CARD */}
          <div className="glass-panel p-4 rounded-xl border border-obsidian-800/30">
            <span className="text-[10px] font-mono tracking-widest text-slate-500 uppercase mb-2 block">
              DSP ARCHITECTURE
            </span>
            <p className="text-[10px] text-slate-400 leading-normal mb-3">
              BassForge X uses a hardware-accelerated processing pipeline. Filters are calculated in the audio thread using standard Biquad coefficients.
            </p>
            
            {/* Cloud Sync Switch */}
            <div className="flex items-center justify-between border-t border-obsidian-800/40 pt-3 mt-1">
              <div className="flex flex-col">
                <span className="text-xs font-bold text-slate-300">Cloud Sync Ready</span>
                <span className="text-[9px] text-slate-500">Sync presets via Google Chrome account</span>
              </div>
              <button
                onClick={() => {
                  chrome.storage.local.get(['useCloudSync'], (res) => {
                    const next = !res.useCloudSync;
                    chrome.storage.local.set({ useCloudSync: next }, () => {
                      // Reload or show notification
                      window.location.reload();
                    });
                  });
                }}
                className="focus:outline-none"
              >
                {/* Read from local storage dynamically */}
                {(() => {
                  const [synced, setSynced] = React.useState(false);
                  React.useEffect(() => {
                    chrome.storage.local.get(['useCloudSync'], (res) => {
                      setSynced(!!res.useCloudSync);
                    });
                  }, []);
                  return synced ? (
                    <ToggleRight className="w-6 h-6 text-gold-500" />
                  ) : (
                    <ToggleLeft className="w-6 h-6 text-slate-600" />
                  );
                })()}
              </button>
            </div>
          </div>

          {/* ADVANCED MODE CARD */}
          <div className="glass-panel p-4 rounded-xl border border-obsidian-800/30">
            <span className="text-[10px] font-mono tracking-widest text-slate-500 uppercase mb-2 block">
              USER INTERFACE
            </span>
            <div className="flex items-center justify-between">
              <div className="flex flex-col">
                <span className="text-xs font-bold text-slate-300">Show Advanced Mode</span>
                <span className="text-[9px] text-slate-500">Unhide EQ sliders and DSP graphs</span>
              </div>
              <button
                onClick={toggleShowAdvanced}
                className="focus:outline-none cursor-pointer"
              >
                {audioState.showAdvanced ? (
                  <ToggleRight className="w-6 h-6 text-gold-500" />
                ) : (
                  <ToggleLeft className="w-6 h-6 text-slate-600" />
                )}
              </button>
            </div>
          </div>

          {/* BACKUP & RESTORE CONFIG (Phase 6) */}
          <div className="glass-panel p-4 rounded-xl border border-obsidian-800/30 space-y-3">
            <div>
              <span className="text-[10px] font-mono tracking-widest text-gold-500 uppercase mb-1 block">
                FULL SYSTEM BACKUP
              </span>
              <span className="text-[9px] text-slate-500 block leading-tight">
                Export or restore all website profiles, custom presets, and EQ settings.
              </span>
            </div>

            <div className="space-y-2">
              <button
                onClick={() => {
                  const dataStr = exportFullSettings();
                  const dataUri = 'data:application/json;charset=utf-8,' + encodeURIComponent(dataStr);
                  const link = document.createElement('a');
                  link.setAttribute('href', dataUri);
                  link.setAttribute('download', 'bassforge_system_config.json');
                  link.click();
                }}
                className="w-full py-1.5 rounded bg-obsidian-900 border border-obsidian-800 hover:border-slate-700 text-slate-300 font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-gold-500" />
                Backup Configuration
              </button>

              <button
                onClick={() => {
                  const input = document.createElement('input');
                  input.type = 'file';
                  input.accept = '.json';
                  input.onchange = (e: any) => {
                    const file = e.target.files[0];
                    if (file) {
                      const reader = new FileReader();
                      reader.readAsText(file, "UTF-8");
                      reader.onload = (evt) => {
                        if (evt.target && typeof evt.target.result === 'string') {
                          const ok = importFullSettings(evt.target.result);
                          if (ok) {
                            alert("System settings restored successfully! Reloading...");
                            window.location.reload();
                          } else {
                            alert("Invalid backup configuration file format.");
                          }
                        }
                      };
                    }
                  };
                  input.click();
                }}
                className="w-full py-1.5 rounded bg-obsidian-900 border border-obsidian-800 hover:border-slate-700 text-slate-300 font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5 text-gold-500" />
                Restore Configuration
              </button>
            </div>
          </div>

          {/* DSP TEST BENCH CARD */}
          <div className="glass-panel p-4 rounded-xl border border-obsidian-800/30">
            <span className="text-[10px] font-mono tracking-widest text-slate-400 uppercase mb-2 block flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5" /> DSP TEST BENCH
            </span>
            <p className="text-[10px] text-slate-500 leading-relaxed mb-3">
              Launch a live diagnostics testing suite in a new browser tab to verify audio processing nodes.
            </p>

            <button
              onClick={() => {
                try {
                  chrome.tabs.create({ url: chrome.runtime.getURL('popup/verification.html') });
                } catch(e) {
                  window.open('/popup/verification.html', '_blank');
                }
              }}
              className="w-full mb-3 py-2 px-3 rounded-lg text-xs font-bold font-sans bg-gold-500 text-obsidian-950 hover:bg-gold-400 flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              <Activity className="w-3.5 h-3.5" />
              Launch DSP Diagnostics
            </button>

            {/* Audibility Test Mode Toggle */}
            <div className="flex items-center justify-between border-t border-obsidian-800/40 pt-3">
              <div className="flex flex-col">
                <span className="text-xs font-bold text-slate-300">Audibility Test Mode</span>
                <span className="text-[9px] text-slate-500">Exaggerate gains by 3x for testing</span>
              </div>
              <button
                onClick={toggleAudibilityTestMode}
                className="focus:outline-none"
              >
                {audioState.audibilityTestMode ? (
                  <ToggleRight className="w-6 h-6 text-gold-500 animate-pulse" />
                ) : (
                  <ToggleLeft className="w-6 h-6 text-slate-600" />
                )}
              </button>
            </div>
          </div>

          {/* DANGER AREA: RESET ALL */}
          <div className="glass-panel p-4 rounded-xl border border-obsidian-800/30">
            <span className="text-[10px] font-mono tracking-widest text-red-400 uppercase mb-2 block flex items-center gap-1">
              <ShieldAlert className="w-3.5 h-3.5" /> DANGER ZONE
            </span>
            <p className="text-[10px] text-slate-500 leading-relaxed mb-3">
              Resets website profiles, wipes out all presets, and restores defaults.
            </p>

            <button
              onClick={handleGlobalReset}
              className={`w-full py-2 px-3 rounded-lg text-xs font-bold font-sans flex items-center justify-center gap-2 transition-all ${
                confirmReset
                  ? 'bg-red-600 hover:bg-red-500 text-white animate-pulse'
                  : 'bg-obsidian-900 border border-obsidian-800 text-red-400 hover:bg-red-950/20 hover:border-red-900/50'
              }`}
            >
              <RefreshCcw className="w-3.5 h-3.5" />
              {confirmReset ? 'CONFIRM FULL RESET' : 'Reset Factory Defaults'}
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};

export default SettingsPanel;
