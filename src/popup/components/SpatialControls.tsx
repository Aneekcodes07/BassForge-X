import React from 'react';
import { useStore } from '../store/useStore';
import { SpatialMode } from '../../shared/types';
import { Music, Shield, Film, CheckCircle, Radio } from 'lucide-react';

const SpatialControls: React.FC = () => {
  const { audioState, setSpatialSetting } = useStore();

  const spatialModes: { id: SpatialMode; name: string; desc: string; icon: typeof Music }[] = [
    { id: 'studio', name: 'Studio', desc: 'Reference room modeling with tight decay times. Promotes close-mic monitoring reflections.', icon: Music },
    { id: 'gaming', name: 'Gaming 3D', desc: 'HRTF virtualized binaural space. Widens details while preserving sound directional cues.', icon: Shield },
    { id: 'cinema', name: 'Cinema Field', desc: 'Deep theater surround field. Enhances atmospheric sweep and sub-bass depth.', icon: Film },
    { id: 'concert', name: 'Concert Hall', desc: 'Cathedral hall simulations. Long decay times and large diffuse reflections.', icon: Radio },
  ];

  return (
    <div className="flex flex-col gap-4 h-full overflow-y-auto">
      {/* HEADER SECTION */}
      <div>
        <h2 className="text-xl font-bold tracking-wide text-white font-sans">3D SPATIAL & SURROUND</h2>
        <p className="text-xs text-slate-400">Expand the browser soundstage using Mid-Side separation, HRTF filters, and room convolution</p>
      </div>

      {/* CORE LEVEL SLIDERS */}
      <div className="grid grid-cols-2 gap-4">
        {/* STEREO WIDENER CARD */}
        <div className="glass-panel p-4 rounded-xl flex flex-col justify-between relative border border-obsidian-800/30">
          <div>
            <div className="flex justify-between items-center mb-1">
              <span className="text-[10px] font-mono tracking-widest text-slate-500 uppercase">MID-SIDE MATRIX</span>
              <span className="text-[10px] text-slate-400 font-mono">BASS MONO SAFE</span>
            </div>
            <h3 className="text-sm font-semibold text-slate-300">Stereo Width</h3>
          </div>

          <div className="my-4">
            <div className="flex justify-between items-baseline mb-1">
              <span className="text-xs text-slate-400">Panoramic Scale</span>
              <span className="text-lg font-mono font-bold text-gold-500">{Math.round(audioState.spatial.width * 100)}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="2"
              step="0.05"
              value={audioState.spatial.width}
              onChange={(e) => setSpatialSetting('width', parseFloat(e.target.value))}
              className="w-full"
              style={{
                backgroundSize: `${(audioState.spatial.width / 2) * 100}% 100%`,
              }}
            />
          </div>
        </div>

        {/* 3D DEPTH CARD */}
        <div className="glass-panel p-4 rounded-xl flex flex-col justify-between relative border border-obsidian-800/30">
          <div>
            <div className="flex justify-between items-center mb-1">
              <span className="text-[10px] font-mono tracking-widest text-slate-500 uppercase">ALGORITHMIC REVERB</span>
              <span className="text-[10px] text-slate-400 font-mono">CONVOLVER MODEL</span>
            </div>
            <h3 className="text-sm font-semibold text-slate-300">Spatial Depth</h3>
          </div>

          <div className="my-4">
            <div className="flex justify-between items-baseline mb-1">
              <span className="text-xs text-slate-400">Wet Mix</span>
              <span className="text-lg font-mono font-bold text-gold-500">{audioState.spatial.depth}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="100"
              step="1"
              value={audioState.spatial.depth}
              onChange={(e) => setSpatialSetting('depth', parseInt(e.target.value))}
              className="w-full"
              style={{
                backgroundSize: `${audioState.spatial.depth}% 100%`,
              }}
            />
          </div>
        </div>
      </div>

      {/* PARAMETRIC ROOM SIZE & HRTF VIRTUALIZATION */}
      <div className="glass-panel p-4 rounded-xl border border-obsidian-800/30 grid grid-cols-2 gap-6">
        {/* ROOM SIZE */}
        <div className="flex flex-col justify-between">
          <div>
            <div className="flex justify-between items-center text-[10px] font-mono mb-1">
              <span className="text-slate-500 uppercase tracking-widest">ACOUSTIC BOUNDARIES</span>
              <span className="text-gold-500 font-bold">{audioState.spatial.roomSize}%</span>
            </div>
            <h4 className="text-xs font-semibold text-slate-300">Room Size Simulation</h4>
            <p className="text-[10px] text-slate-500 leading-normal mt-0.5">
              Simulates wall distances by scaling early reflections and decaying density times.
            </p>
          </div>
          <input
            type="range"
            min="10"
            max="100"
            step="5"
            value={audioState.spatial.roomSize}
            onChange={(e) => setSpatialSetting('roomSize', parseInt(e.target.value))}
            className="w-full mt-3"
            style={{
              backgroundSize: `${((audioState.spatial.roomSize - 10) / 90) * 100}% 100%`,
            }}
          />
        </div>

        {/* HRTF VIRTUAL SURROUND TOGGLE */}
        <div className="flex flex-col justify-between bg-obsidian-950/40 p-3 rounded-lg border border-obsidian-900/40">
          <div className="flex justify-between items-center">
            <div className="flex flex-col">
              <span className="text-[9px] font-mono text-slate-500 uppercase">BINAURAL MODE</span>
              <h4 className="text-xs font-semibold text-slate-200">HRTF Virtual Surround</h4>
            </div>
            <button
              onClick={() => setSpatialSetting('hrtfEnabled', !audioState.spatial.hrtfEnabled)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold font-sans transition-all flex items-center gap-1.5 border ${
                audioState.spatial.hrtfEnabled
                  ? 'bg-gold-500/10 border-gold-500/30 text-gold-400 shadow-md'
                  : 'bg-obsidian-900 border-transparent text-slate-500 hover:text-slate-400'
              }`}
            >
              <CheckCircle className={`w-3.5 h-3.5 ${audioState.spatial.hrtfEnabled ? 'text-gold-500' : 'text-slate-600'}`} />
              {audioState.spatial.hrtfEnabled ? 'ACTIVE' : 'BYPASSED'}
            </button>
          </div>
          <p className="text-[10px] text-slate-500 leading-normal mt-2">
            Emulates standard transaural speaker arrays. Ideal for gaming positional awareness or stereo movies.
          </p>
        </div>
      </div>

      {/* SPATIAL ENGINES MODE GRID */}
      <div className="glass-panel p-4 rounded-xl flex flex-col border border-obsidian-800/30">
        <span className="text-[10px] font-mono tracking-widest text-slate-500 uppercase mb-2 block">
          CONVOLVER REVERB ENVIRONMENT
        </span>

        <div className="grid grid-cols-4 gap-2">
          {spatialModes.map((mode) => {
            const Icon = mode.icon;
            const isSelected = audioState.spatial.mode === mode.id;
            return (
              <button
                key={mode.id}
                onClick={() => setSpatialSetting('mode', mode.id)}
                className={`p-2 rounded-lg border flex flex-col items-center justify-between text-center transition-all ${
                  isSelected 
                    ? 'bg-gold-500/10 border-gold-500/40 text-gold-400 font-semibold' 
                    : 'bg-obsidian-900/35 border-transparent hover:bg-obsidian-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className={`w-4 h-4 mb-1.5 ${isSelected ? 'text-gold-500' : 'text-slate-500'}`} />
                <span className="text-[10px] block font-bold leading-tight truncate w-full">{mode.name}</span>
              </button>
            );
          })}
        </div>

        {/* Selected Mode Detailed Description */}
        <div className="mt-3 p-2 bg-obsidian-950/60 border border-obsidian-800/20 rounded-lg">
          {spatialModes.map((mode) => {
            if (audioState.spatial.mode !== mode.id) return null;
            return (
              <div key={mode.id} className="text-[11px] leading-normal">
                <span className="text-[9px] font-mono font-bold text-gold-500 uppercase">Room Acoustics Model:</span>
                <p className="text-slate-300 mt-0.5">{mode.desc}</p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default SpatialControls;
