import React, { useEffect, useState } from 'react';
import { useStore } from './store/useStore';
import { AnimatePresence, motion } from 'framer-motion';
import { 
  Sliders, 
  Settings as SettingsIcon, 
  Volume2, 
  Disc, 
  Compass, 
  FolderHeart, 
  Power, 
  Info,
  BarChart2,
  Dna
} from 'lucide-react';
import { INITIAL_EQ_BANDS } from '../shared/constants';

// Components
import Dashboard from './components/Dashboard';
import Equalizer from './components/Equalizer';
import BassControls from './components/BassControls';
import SpatialControls from './components/SpatialControls';
import PresetsPanel from './components/PresetsPanel';
import SettingsPanel from './components/SettingsPanel';
import AdvancedVisualizers from './components/AdvancedVisualizers';
import SoundDnaPanel from './components/SoundDnaPanel';

type Tab = 'dashboard' | 'equalizer' | 'bass' | 'spatial' | 'presets' | 'settings' | 'analysis' | 'dna';

const App: React.FC = () => {
  const { 
    initStore, 
    audioState, 
    setAudioState, 
    initialized, 
    telemetry, 
    activePresetId, 
    activeTabDomain,
    toggleShowAdvanced
  } = useStore();
  const [activeTab, setActiveTab] = useState<Tab>('dashboard');
  
  // Debug mode state variables
  const [, setLogoClickCount] = useState(0);
  const [debugMode, setDebugMode] = useState(false);
  const [debugTab, setDebugTab] = useState<'status' | 'inspector'>('status');

  useEffect(() => {
    initStore();
  }, [initStore]);

  // Safeguard redirect if Advanced Mode is toggled off
  useEffect(() => {
    if (!audioState.showAdvanced && activeTab !== 'dashboard' && activeTab !== 'settings') {
      setActiveTab('dashboard');
    }
  }, [audioState.showAdvanced, activeTab]);

  // Bind keyboard shortcut Ctrl + Shift + D to toggle debug mode
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        setDebugMode((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  if (!initialized) {
    return (
      <div className="w-[780px] h-[580px] bg-obsidian-950 flex flex-col items-center justify-center text-slate-400 font-sans">
        <Disc className="w-12 h-12 text-gold-500 animate-spin mb-4" />
        <span className="text-sm font-medium tracking-widest font-sans uppercase">Loading BassForge X Engine...</span>
      </div>
    );
  }

  const togglePower = () => {
    setAudioState((prev) => ({ ...prev, enabled: !prev.enabled }));
  };

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: Volume2 },
    { id: 'equalizer', label: '10-Band EQ', icon: Sliders },
    { id: 'bass', label: 'Pure Bass', icon: Disc },
    { id: 'spatial', label: '3D Spatial', icon: Compass },
    { id: 'analysis', label: 'Analysis Lab', icon: BarChart2 },
    { id: 'dna', label: 'Sound DNA', icon: Dna },
    { id: 'presets', label: 'Presets', icon: FolderHeart },
    { id: 'settings', label: 'Settings', icon: SettingsIcon },
  ];

  const filteredNavItems = navItems.filter((item) => {
    if (!audioState.showAdvanced) {
      return item.id === 'dashboard' || item.id === 'settings' || item.id === 'dna';
    }
    return true;
  });

  return (
    <div className="w-[780px] h-[580px] flex overflow-hidden mesh-bg select-none relative font-sans">
      
      {/* SIDEBAR NAVIGATION */}
      <div className="w-56 bg-obsidian-900 border-r border-obsidian-800/40 flex flex-col justify-between p-4 z-10">
        <div>
          {/* Logo Brand Header */}
          <div className="flex items-center gap-2 px-2 py-3 mb-6">
            <div 
              onClick={() => {
                setLogoClickCount((prev) => {
                  const next = prev + 1;
                  if (next >= 5) {
                    setDebugMode((d) => !d);
                    return 0;
                  }
                  return next;
                });
              }}
              className="w-8 h-8 rounded-lg bg-gradient-to-tr from-gold-600 to-gold-400 flex items-center justify-center shadow-lg cursor-pointer select-none"
            >
              <span className="font-bold font-sans text-obsidian-950 text-lg">X</span>
            </div>
            <div className="flex flex-col">
              <span className="font-sans font-bold tracking-tight text-white leading-none">BASSFORGE</span>
              <span className="text-[10px] text-gold-500 font-mono tracking-widest mt-0.5 uppercase leading-none">PRO DSP</span>
            </div>
          </div>
 
          {/* Nav Menu */}
          <nav className="space-y-1">
            {filteredNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id as Tab)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all relative ${
                    isActive 
                      ? 'text-gold-500 font-semibold' 
                      : 'text-slate-400 hover:text-slate-200 hover:bg-obsidian-800/30'
                  }`}
                >
                  {isActive && (
                    <motion.div
                      layoutId="active-nav-bg"
                      className="absolute inset-0 bg-obsidian-800/60 border-l-2 border-gold-500 rounded-lg -z-10"
                      transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                    />
                  )}
                  <Icon className={`w-4 h-4 ${isActive ? 'text-gold-500' : 'text-slate-400'}`} />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Global Control Hub */}
        <div className="space-y-3">
          <div className="px-2.5 py-2 rounded-lg bg-obsidian-950/80 border border-obsidian-800/30 flex items-center justify-between">
            <span className="text-[10px] font-medium text-slate-400 tracking-wider uppercase">Advanced Mode</span>
            <button
              onClick={toggleShowAdvanced}
              className={`w-9 h-5 rounded-full p-0.5 transition-colors relative cursor-pointer focus:outline-none ${
                audioState.showAdvanced ? 'bg-gold-500' : 'bg-obsidian-800'
              }`}
            >
              <div
                className={`w-4 h-4 rounded-full bg-obsidian-950 transition-all duration-200 transform ${
                  audioState.showAdvanced ? 'translate-x-4' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <div className="px-2 py-2 rounded-lg bg-obsidian-950/80 border border-obsidian-800/30 flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-400 tracking-wider">DSP ENGINE</span>
            <button
              onClick={togglePower}
              className={`w-8 h-8 rounded-full flex items-center justify-center transition-all ${
                audioState.enabled 
                  ? 'bg-gold-500 text-obsidian-950 shadow-[0_0_15px_rgba(212,175,55,0.4)] hover:bg-gold-400' 
                  : 'bg-obsidian-800 text-slate-500 hover:bg-obsidian-700'
              }`}
            >
              <Power className="w-4 h-4" />
            </button>
          </div>
          <div className="flex items-center justify-between text-[10px] text-slate-500 px-2 font-mono">
            <span>VERSION 1.0.0</span>
            <span className="flex items-center gap-0.5"><Info className="w-3 h-3" /> MV3 Ready</span>
          </div>
        </div>
      </div>

      {/* MAIN VIEW CONTENT AREA */}
      <div className="flex-1 flex flex-col h-full bg-gradient-to-b from-obsidian-950/80 to-obsidian-900/60 backdrop-blur-xl relative">
        {/* Main content display */}
        <div className="flex-1 p-6 overflow-y-auto">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.18 }}
              className="h-full"
            >
              {activeTab === 'dashboard' && <Dashboard />}
              {activeTab === 'equalizer' && <Equalizer />}
              {activeTab === 'bass' && <BassControls />}
              {activeTab === 'spatial' && <SpatialControls />}
              {activeTab === 'analysis' && <AdvancedVisualizers />}
              {activeTab === 'dna' && <SoundDnaPanel />}
              {activeTab === 'presets' && <PresetsPanel />}
              {activeTab === 'settings' && <SettingsPanel />}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* DIAGNOSTIC PANEL (DEBUG MODE) */}
        {debugMode && (
          <div className="absolute bottom-4 right-4 w-[310px] max-h-[380px] overflow-y-auto bg-obsidian-950/95 border border-gold-500/30 rounded-xl p-4 shadow-2xl z-50 backdrop-blur-md flex flex-col gap-3">
            <div className="flex justify-between items-center border-b border-obsidian-800/40 pb-2">
              <div className="flex gap-2 text-[10px] font-mono font-bold">
                <button 
                  onClick={() => setDebugTab('status')} 
                  className={`px-1.5 py-0.5 rounded ${debugTab === 'status' ? 'text-gold-500 bg-obsidian-900 border border-gold-500/20' : 'text-slate-400 hover:text-slate-200'}`}
                >
                  STATUS
                </button>
                <button 
                  onClick={() => setDebugTab('inspector')} 
                  className={`px-1.5 py-0.5 rounded ${debugTab === 'inspector' ? 'text-gold-500 bg-obsidian-900 border border-gold-500/20' : 'text-slate-400 hover:text-slate-200'}`}
                >
                  DSP INSPECTOR
                </button>
              </div>
              <button 
                onClick={() => setDebugMode(false)}
                className="text-slate-400 hover:text-white text-xs font-mono"
              >
                [CLOSE]
              </button>
            </div>

            {debugTab === 'status' ? (
              <div className="space-y-1.5 text-[10px] font-mono select-text">
                {/* Media Elements Found */}
                <div className="flex justify-between items-center border-b border-obsidian-900 pb-0.5">
                  <span className="text-slate-500">Active Medias:</span>
                  <span className="font-bold text-slate-200">{telemetry.debugMediaElementsCount || 0} elements</span>
                </div>

                {/* Audio Context State */}
                <div className="flex justify-between items-center border-b border-obsidian-900 pb-0.5">
                  <span className="text-slate-500">Context State:</span>
                  <span className="font-bold text-slate-200 uppercase">{telemetry.debugAudioContextState || 'inactive'}</span>
                </div>

                {/* DSP Connected */}
                <div className="flex justify-between items-center border-b border-obsidian-900 pb-0.5">
                  <span className="text-slate-500">DSP Stack Path:</span>
                  <span className="font-bold text-gold-500 uppercase">{telemetry.debugDspConnected ? 'CONNECTED' : 'BYPASS'}</span>
                </div>

                {/* FFT Active */}
                <div className="flex justify-between items-center border-b border-obsidian-900 pb-0.5">
                  <span className="text-slate-500">FFT Stream:</span>
                  <span className="font-bold text-slate-200 uppercase">{telemetry.debugFftActive ? 'ACTIVE' : 'SILENT'}</span>
                </div>

                {/* Current Preset */}
                <div className="flex justify-between items-center border-b border-obsidian-900 pb-0.5">
                  <span className="text-slate-500">Active Preset:</span>
                  <span className="font-bold text-gold-500 uppercase">{activePresetId}</span>
                </div>

                {/* Current Website Profile */}
                <div className="flex justify-between items-center border-b border-obsidian-900 pb-0.5">
                  <span className="text-slate-500">Current Domain:</span>
                  <span className="font-bold text-slate-200 truncate max-w-[150px]">{activeTabDomain || 'No Match'}</span>
                </div>

                {/* AI Audio Classification */}
                <div className="flex justify-between items-center border-b border-obsidian-900 pb-0.5">
                  <span className="text-slate-500">AI Category:</span>
                  <span className="font-bold text-slate-200 uppercase">{telemetry.classification || 'flat'}</span>
                </div>

                {/* Performance stats */}
                <div className="flex justify-between items-center border-b border-obsidian-900 pb-0.5">
                  <span className="text-slate-500">DSP CPU / Heap:</span>
                  <span className="font-bold text-slate-200">{(telemetry.performance?.cpuUsagePercent || 0.1)}% / {(telemetry.performance?.memoryUsageMb || 24.5)}MB</span>
                </div>

                {/* Latency / Sample Rate */}
                <div className="flex justify-between items-center border-b border-obsidian-900 pb-0.5">
                  <span className="text-slate-500">DSP Latency:</span>
                  <span className="font-bold text-slate-200">{(telemetry.performance?.dspLatencyMs || 0)} ms @ {telemetry.debugSampleRate || 48000}Hz</span>
                </div>

                {/* Audio Level */}
                <div className="flex justify-between items-center">
                  <span className="text-slate-500">RMS Level:</span>
                  <span className="font-bold text-gold-500">
                    {telemetry.debugAudioLevel !== undefined && telemetry.debugAudioLevel <= -70 ? '-INF' : `${telemetry.debugAudioLevel?.toFixed(1)} dB`}
                  </span>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5 text-[11px] font-mono max-h-[300px] overflow-y-auto pr-1">
                {/* DSP Inspector live Web Audio graph parameters */}
                <div className="border-b border-obsidian-800 pb-1.5">
                  <div className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">Volume & Core</div>
                  <div className="flex justify-between mt-1">
                    <span className="text-slate-400">Master Gain (Node):</span>
                    <span className="font-bold text-gold-500">
                      {telemetry.dspPreGain !== undefined ? `${telemetry.dspPreGain.toFixed(1)} dB` : '0.0 dB'}
                    </span>
                  </div>
                  <div className="flex justify-between mt-1">
                    <span className="text-slate-400">Bypass Status:</span>
                    <span className="font-bold text-slate-200">
                      {telemetry.debugDspConnected ? 'ACTIVE' : 'BYPASSED'}
                    </span>
                  </div>
                  <div className="flex justify-between mt-1">
                    <span className="text-slate-400">Audibility Test Mode:</span>
                    <span className={`font-bold ${telemetry.dspAudibilityTestMode ? 'text-green-400 animate-pulse' : 'text-slate-500'}`}>
                      {telemetry.dspAudibilityTestMode ? 'ACTIVE (3x)' : 'INACTIVE'}
                    </span>
                  </div>
                </div>

                <div className="border-b border-obsidian-800 pb-1.5">
                  <div className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">Pure Bass Engine</div>
                  <div className="flex justify-between mt-1">
                    <span className="text-slate-400">Sub-Bass Boost (Node):</span>
                    <span className="font-bold text-slate-200">{telemetry.dspSubBassBoost?.toFixed(1)} dB</span>
                  </div>
                  <div className="flex justify-between mt-1">
                    <span className="text-slate-400">Mid-Bass Enhance (Node):</span>
                    <span className="font-bold text-slate-200">{telemetry.dspBassEnhance?.toFixed(1)} dB</span>
                  </div>
                  <div className="flex justify-between mt-1">
                    <span className="text-slate-400">Active Bass Mode:</span>
                    <span className="font-bold text-gold-500 capitalize">{telemetry.dspBassMode || 'pure'}</span>
                  </div>
                </div>

                <div className="border-b border-obsidian-800 pb-1.5">
                  <div className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">3D Spatializer</div>
                  <div className="flex justify-between mt-1">
                    <span className="text-slate-400">Stereo Width (Node):</span>
                    <span className="font-bold text-slate-200">{telemetry.dspSpatialWidth?.toFixed(2)}x</span>
                  </div>
                  <div className="flex justify-between mt-1">
                    <span className="text-slate-400">Room Depth/Mode:</span>
                    <span className="font-bold text-slate-200">{telemetry.dspSpatialDepth}% ({telemetry.dspSpatialMode || 'studio'})</span>
                  </div>
                </div>

                <div>
                  <div className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">10-Band EQ Node Gains</div>
                  <div className="grid grid-cols-2 gap-x-3 gap-y-1 mt-1.5 text-[10px]">
                    {INITIAL_EQ_BANDS.map((band, idx) => {
                      const activeGain = telemetry.dspEqGains && telemetry.dspEqGains[idx] !== undefined 
                        ? telemetry.dspEqGains[idx] 
                        : 0;
                      return (
                        <div key={band.id} className="flex justify-between border-b border-obsidian-900 pb-0.5">
                          <span className="text-slate-500 font-mono">{band.frequency >= 1000 ? `${band.frequency/1000}kHz` : `${band.frequency}Hz`}:</span>
                          <span className={`font-mono font-bold ${activeGain !== 0 ? 'text-gold-500' : 'text-slate-400'}`}>
                            {activeGain > 0 ? `+${activeGain.toFixed(1)}` : activeGain.toFixed(1)} dB
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default App;
