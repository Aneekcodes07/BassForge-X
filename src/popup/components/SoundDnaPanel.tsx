import React, { useRef, useState } from 'react';
import useStore from '../store/useStore';
import { 
  Fingerprint, 
  ShieldCheck, 
  Activity, 
  Download, 
  Upload, 
  Trash2, 
  Play
} from 'lucide-react';

const SoundDnaPanel: React.FC = () => {
  const { 
    soundDna, 
    recommendations, 
    applyRecommendation, 
    dismissRecommendation, 
    resetSoundDna, 
    importSoundDna,
    presets
  } = useStore();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importStatus, setImportStatus] = useState<'none' | 'success' | 'error'>('none');
  const [confirmReset, setConfirmReset] = useState(false);

  // Calculate totals and percentages
  const totalMinutes =
    soundDna.listeningHabits.musicMinutes +
    soundDna.listeningHabits.movieMinutes +
    soundDna.listeningHabits.gamingMinutes +
    soundDna.listeningHabits.podcastMinutes;

  const getPercent = (val: number) => {
    if (totalMinutes === 0) return 0;
    return Math.round((val / totalMinutes) * 100);
  };

  const habits = [
    { label: 'Music', minutes: soundDna.listeningHabits.musicMinutes, pct: getPercent(soundDna.listeningHabits.musicMinutes), color: 'bg-gold-500' },
    { label: 'Movies & TV', minutes: soundDna.listeningHabits.movieMinutes, pct: getPercent(soundDna.listeningHabits.movieMinutes), color: 'bg-sky-500' },
    { label: 'Gaming', minutes: soundDna.listeningHabits.gamingMinutes, pct: getPercent(soundDna.listeningHabits.gamingMinutes), color: 'bg-emerald-500' },
    { label: 'Speech & Podcasts', minutes: soundDna.listeningHabits.podcastMinutes, pct: getPercent(soundDna.listeningHabits.podcastMinutes), color: 'bg-amber-500' },
  ];

  // Preferences mapping (raw values range roughly from -1 to 1, or 0 to 1)
  const formatPrefPercent = (val: number, isSymmetric: boolean = true) => {
    if (isSymmetric) {
      const pct = Math.round(val * 100);
      return pct > 0 ? `+${pct}%` : `${pct}%`;
    }
    return `${Math.round(val * 100)}%`;
  };

  const prefs = [
    { label: 'Bass Response', value: soundDna.preferences.bass, display: formatPrefPercent(soundDna.preferences.bass), width: Math.min(100, Math.max(0, (soundDna.preferences.bass + 1) * 50)) },
    { label: 'Midrange Warmth', value: soundDna.preferences.warmth, display: formatPrefPercent(soundDna.preferences.warmth), width: Math.min(100, Math.max(0, (soundDna.preferences.warmth + 1) * 50)) },
    { label: 'Vocals & Clarity', value: soundDna.preferences.clarity, display: formatPrefPercent(soundDna.preferences.clarity), width: Math.min(100, Math.max(0, (soundDna.preferences.clarity + 1) * 50)) },
    { label: 'Treble Detail', value: soundDna.preferences.treble, display: formatPrefPercent(soundDna.preferences.treble), width: Math.min(100, Math.max(0, (soundDna.preferences.treble + 1) * 50)) },
    { label: 'Stereo Width', value: soundDna.preferences.stereoWidth, display: formatPrefPercent(soundDna.preferences.stereoWidth - 0.5), width: Math.min(100, Math.max(0, soundDna.preferences.stereoWidth * 100)) },
    { label: 'Dialogue Focus', value: soundDna.preferences.dialogue, display: formatPrefPercent(soundDna.preferences.dialogue, false), width: Math.min(100, Math.max(0, soundDna.preferences.dialogue * 100)) },
  ];

  // Recommendations tracking
  const activeRecs = recommendations.filter((r) => !r.applied && !r.dismissed);

  // Diagnostic Stats
  const totalDeviceUsage = Object.values(soundDna.deviceUsage).reduce((a, b) => a + b, 0);
  const totalPresetUsage = Object.values(soundDna.favoritePresets).reduce((a, b) => a + b, 0);
  const totalModeUsage = Object.values(soundDna.favoriteModes).reduce((a, b) => a + b, 0);
  const totalSamples = totalMinutes + totalDeviceUsage + totalPresetUsage + totalModeUsage;

  const handleExport = () => {
    const dataStr = JSON.stringify(soundDna, null, 2);
    const dataUri = 'data:application/json;charset=utf-8,' + encodeURIComponent(dataStr);
    const link = document.createElement('a');
    link.setAttribute('href', dataUri);
    link.setAttribute('download', `sound_dna_profile.json`);
    link.click();
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileReader = new FileReader();
    if (e.target.files && e.target.files[0]) {
      fileReader.readAsText(e.target.files[0], 'UTF-8');
      fileReader.onload = (event) => {
        if (event.target && typeof event.target.result === 'string') {
          const ok = importSoundDna(event.target.result);
          if (ok) {
            setImportStatus('success');
            setTimeout(() => setImportStatus('none'), 3000);
          } else {
            setImportStatus('error');
            setTimeout(() => setImportStatus('none'), 3000);
          }
        }
      };
    }
  };

  const handleReset = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      setTimeout(() => setConfirmReset(false), 4000);
      return;
    }
    resetSoundDna();
    setConfirmReset(false);
  };

  // Find favorite items
  const getFavorite = (record: Record<string, number>, fallback: string) => {
    let fav = fallback;
    let max = 0;
    Object.entries(record).forEach(([key, val]) => {
      if (val > max) {
        max = val;
        fav = key;
      }
    });
    return fav;
  };

  const favoriteMode = getFavorite(soundDna.favoriteModes, 'None Selected');
  const favoriteDevice = getFavorite(soundDna.deviceUsage, 'None Selected');
  const favoritePreset = getFavorite(soundDna.favoritePresets, 'None Selected');

  const resolvedFavPresetName = presets.find(p => p.id === favoritePreset)?.name || favoritePreset;

  return (
    <div className="flex flex-col gap-4 h-full">
      {/* HEADER SECTION */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-xl font-bold tracking-wide text-white font-sans flex items-center gap-2">
            <Fingerprint className="w-5 h-5 text-gold-500" />
            SOUND DNA ANALYSIS
          </h2>
          <p className="text-xs text-slate-400">Adaptive preferences learning and algorithmic insights profile</p>
        </div>

        <div className="flex items-center gap-2 bg-obsidian-900 border border-obsidian-800/80 rounded-lg px-2.5 py-1 text-xs">
          <span className="text-slate-500 font-mono">DNA CONFIDENCE:</span>
          <span className="font-mono font-bold text-gold-500">{soundDna.confidence}%</span>
        </div>
      </div>

      <div className="grid grid-cols-12 gap-4 flex-1 overflow-hidden">
        
        {/* LEFT COLUMN: CHARTS AND PROFILE */}
        <div className="col-span-7 flex flex-col gap-4 overflow-y-auto pr-1">
          
          {/* PROFILE SUMMARY BAR */}
          <div className="glass-panel p-3.5 rounded-xl border border-obsidian-800/30 grid grid-cols-3 gap-2 text-center text-xs">
            <div className="border-r border-obsidian-800/50">
              <span className="text-[9px] text-slate-500 font-mono block">FAVORITE PRESET</span>
              <strong className="text-slate-200 mt-1 block truncate px-1">{resolvedFavPresetName}</strong>
            </div>
            <div className="border-r border-obsidian-800/50">
              <span className="text-[9px] text-slate-500 font-mono block">FAVORITE MODE</span>
              <strong className="text-gold-500 mt-1 block truncate px-1 capitalize">{favoriteMode}</strong>
            </div>
            <div>
              <span className="text-[9px] text-slate-500 font-mono block">FAVORITE DEVICE</span>
              <strong className="text-slate-200 mt-1 block truncate px-1 uppercase">{favoriteDevice.replace(/-/g, ' ')}</strong>
            </div>
          </div>

          {/* LISTENING HABITS DISTRIBUTION */}
          <div className="glass-panel p-4 rounded-xl border border-obsidian-800/30 flex flex-col">
            <span className="text-[10px] font-mono tracking-widest text-slate-500 uppercase mb-3 block">
              LISTENING HABITS DISTRIBUTION
            </span>

            <div className="space-y-3">
              {habits.map((h) => (
                <div key={h.label} className="space-y-1 text-xs">
                  <div className="flex justify-between text-slate-300">
                    <span className="font-medium">{h.label}</span>
                    <span className="font-mono text-slate-400">
                      {h.minutes} min ({h.pct}%)
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-obsidian-950 rounded-full overflow-hidden p-[1px] border border-obsidian-900/60">
                    <div 
                      className={`h-full rounded-full transition-all duration-500 ${h.color}`}
                      style={{ width: `${h.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* PREFERENCE VECTOR INDEXES */}
          <div className="glass-panel p-4 rounded-xl border border-obsidian-800/30 flex flex-col">
            <span className="text-[10px] font-mono tracking-widest text-slate-500 uppercase mb-3 block">
              LEARNED PREFERENCE SCALARS
            </span>

            <div className="grid grid-cols-2 gap-x-4 gap-y-3">
              {prefs.map((p) => (
                <div key={p.label} className="space-y-1 text-xs">
                  <div className="flex justify-between text-slate-400">
                    <span>{p.label}</span>
                    <strong className="font-mono text-gold-500">{p.display}</strong>
                  </div>
                  <div className="h-1.5 w-full bg-obsidian-950 rounded-full overflow-hidden relative border border-obsidian-900/40">
                    {/* Center point line helper */}
                    <div className="absolute left-1/2 top-0 bottom-0 w-[1px] bg-slate-700/40" />
                    
                    <div 
                      className="h-full bg-gradient-to-r from-gold-600 to-gold-400 rounded-full transition-all duration-300"
                      style={{ width: `${p.width}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

        </div>

        {/* RIGHT COLUMN: RECOMMENDATIONS & PRIVACY */}
        <div className="col-span-5 flex flex-col gap-4 overflow-y-auto pr-1">
          
          {/* RECOMMENDATIONS CAROUSEL */}
          <div className="glass-panel p-4 rounded-xl border border-obsidian-800/30 flex flex-col flex-1 min-h-[160px] overflow-hidden">
            <span className="text-[10px] font-mono tracking-widest text-slate-500 uppercase mb-2.5 block">
              PERSONALIZED SUGGESTIONS
            </span>

            <div className="flex-1 overflow-y-auto space-y-3 pr-1">
              {activeRecs.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center p-3 text-xs text-slate-500 gap-1.5">
                  <ShieldCheck className="w-8 h-8 text-emerald-500/60" />
                  <p className="font-sans">Preferences profile is stabilizing. Continue normal listening to populate recommendation triggers.</p>
                </div>
              ) : (
                activeRecs.map((rec) => (
                  <div 
                    key={rec.id} 
                    className="p-3 rounded-lg bg-obsidian-900/40 border border-obsidian-800/40 flex flex-col gap-2"
                  >
                    <div>
                      <h4 className="text-xs font-bold text-slate-200">{rec.title}</h4>
                      <p className="text-[10px] text-slate-400 leading-normal mt-0.5">{rec.text}</p>
                    </div>

                    {/* Explainability Reasons */}
                    <div className="bg-obsidian-950/50 p-2 rounded border border-obsidian-900 text-[9px] font-mono text-slate-500 space-y-0.5">
                      <span className="text-[8px] font-sans text-gold-500 font-bold block uppercase tracking-wider mb-0.5">Explainable Cause:</span>
                      {rec.reasons.map((r, i) => (
                        <div key={i} className="flex items-start gap-1">
                          <span>•</span>
                          <span>{r}</span>
                        </div>
                      ))}
                    </div>

                    <div className="flex gap-2 justify-end mt-1">
                      <button
                        onClick={() => dismissRecommendation(rec.id)}
                        className="px-2 py-1 rounded bg-obsidian-950 border border-obsidian-800 hover:text-slate-350 hover:bg-obsidian-900 text-slate-500 text-[9px] font-bold font-sans cursor-pointer transition-all"
                      >
                        Dismiss
                      </button>
                      <button
                        onClick={() => applyRecommendation(rec.id)}
                        className="px-2.5 py-1 rounded bg-gold-500 text-obsidian-950 hover:bg-gold-450 text-[9px] font-bold font-sans flex items-center gap-1 cursor-pointer transition-all"
                      >
                        <Play className="w-2.5 h-2.5 fill-current" />
                        Apply
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* PRIVACY CENTER */}
          <div className="glass-panel p-4 rounded-xl border border-obsidian-800/30 space-y-3">
            <div>
              <span className="text-[10px] font-mono tracking-widest text-gold-500 uppercase block mb-1">
                PRIVACY CONTROL HUB
              </span>
              <p className="text-[10px] text-slate-500 leading-relaxed font-sans">
                BassForge X operates local-only learning models. Your preferences never leave this device.
              </p>
            </div>

            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={handleExport}
                  className="py-1.5 rounded-lg bg-obsidian-900 border border-obsidian-800 hover:border-slate-700 text-slate-300 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-all"
                >
                  <Download className="w-3.5 h-3.5 text-gold-500" />
                  Export DNA
                </button>

                <input 
                  type="file" 
                  ref={fileInputRef} 
                  onChange={handleImport} 
                  accept=".json" 
                  className="hidden" 
                />
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="py-1.5 rounded-lg bg-obsidian-900 border border-obsidian-800 hover:border-slate-700 text-slate-300 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-all"
                >
                  <Upload className="w-3.5 h-3.5 text-gold-500" />
                  Import DNA
                </button>
              </div>

              <button
                onClick={handleReset}
                className={`w-full py-1.5 rounded-lg text-xs font-bold font-sans flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  confirmReset 
                    ? 'bg-red-600 hover:bg-red-500 text-white animate-pulse'
                    : 'bg-obsidian-900 border border-obsidian-800 text-red-450 hover:bg-red-950/20 hover:border-red-900/50'
                }`}
              >
                <Trash2 className="w-3.5 h-3.5" />
                {confirmReset ? 'CONFIRM FULL ERASE' : 'Reset DNA Database'}
              </button>

              {importStatus === 'success' && (
                <div className="text-[9px] font-mono text-green-400 bg-green-500/10 border border-green-500/25 px-2 py-0.5 rounded text-center">
                  DNA Profile restored successfully!
                </div>
              )}
              {importStatus === 'error' && (
                <div className="text-[9px] font-mono text-red-400 bg-red-500/10 border border-red-500/25 px-2 py-0.5 rounded text-center">
                  Invalid backup profile format.
                </div>
              )}
            </div>
          </div>

          {/* DEVELOPER DIAGNOSTICS */}
          <div className="glass-panel p-4 rounded-xl border border-obsidian-800/30 space-y-2">
            <span className="text-[9px] font-mono tracking-widest text-slate-500 uppercase block">
              DEVELOPER DIAGNOSTICS
            </span>
            <div className="grid grid-cols-2 gap-2 text-[10px] font-mono text-slate-400">
              <div className="bg-obsidian-950/60 p-2 border border-obsidian-900 rounded flex justify-between">
                <span>Samples:</span>
                <strong className="text-slate-200">{totalSamples}</strong>
              </div>
              <div className="bg-obsidian-950/60 p-2 border border-obsidian-900 rounded flex justify-between">
                <span>Decay rate:</span>
                <strong className="text-slate-200">5.0%</strong>
              </div>
              <div className="bg-obsidian-950/60 p-2 border border-obsidian-900 rounded flex justify-between col-span-2">
                <span>Adaptive Overhead:</span>
                <strong className="text-emerald-450 flex items-center gap-1">
                  <Activity className="w-3 h-3 animate-pulse" />
                  &lt; 0.05% CPU
                </strong>
              </div>
            </div>
          </div>

        </div>

      </div>
    </div>
  );
};

export default SoundDnaPanel;
