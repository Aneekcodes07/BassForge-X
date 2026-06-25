import React from 'react';
import { useStore } from '../store/useStore';
import { BassMode } from '../../shared/types';
import { Disc, Zap, Flame, Sparkles, Shield } from 'lucide-react';

const BassControls: React.FC = () => {
  const { audioState, setBassSetting } = useStore();

  const bassModes: { id: BassMode; name: string; desc: string; icon: typeof Zap }[] = [
    { id: 'pure', name: 'Pure Bass', desc: 'Balanced subharmonic synthesis (f0/2) with neutral mid harmonics. Deep warmth.', icon: Sparkles },
    { id: 'deep', name: 'Deep Bass', desc: 'Saturates the extreme low end (20Hz-80Hz). Optimizes deep resonance sweeps.', icon: Disc },
    { id: 'cinema', name: 'Cinema Bass', desc: 'Simulates theater subwoofers with heavy dynamic rumbles and low transients.', icon: Disc },
    { id: 'edm', name: 'EDM Bass', desc: 'Emphasizes kick-drum transients (80Hz-150Hz) using hard saturation for punch.', icon: Zap },
    { id: 'extreme', name: 'Extreme Bass', desc: 'Aggressive quadratic and cubic harmonic distortion. Heavy low excitation.', icon: Flame },
    { id: 'audiophile', name: 'Audiophile', desc: 'Extremely subtle subharmonic blending and linear phase crossover to keep mastering transparent.', icon: Shield },
  ];

  return (
    <div className="flex flex-col gap-4 h-full overflow-y-auto">
      {/* HEADER SECTION */}
      <div>
        <h2 className="text-xl font-bold tracking-wide text-white font-sans">PURE BASS ENGINE</h2>
        <p className="text-xs text-slate-400">Subharmonic synthesizer, psychoacoustic harmonics, and mono protection crossover</p>
      </div>

      {/* CORE LEVEL SLIDERS */}
      <div className="grid grid-cols-2 gap-4">
        {/* SUB BASS LEVEL */}
        <div className="glass-panel p-4 rounded-xl flex flex-col justify-between relative border border-obsidian-800/30">
          <div>
            <div className="flex justify-between items-center mb-1">
              <span className="text-[10px] font-mono tracking-widest text-slate-500 uppercase">SUBWOOFER EXCITER</span>
              <span className="text-[10px] text-slate-400 font-mono">20Hz - 80Hz</span>
            </div>
            <h3 className="text-sm font-semibold text-slate-300">Sub-Bass Synthesizer</h3>
          </div>
          <div className="my-4">
            <div className="flex justify-between items-baseline mb-1">
              <span className="text-xs text-slate-400">Gain Boost</span>
              <span className="text-lg font-mono font-bold text-gold-500">{audioState.bass.subBassBoost.toFixed(1)} dB</span>
            </div>
            <input
              type="range"
              min="0"
              max="12"
              step="0.5"
              value={audioState.bass.subBassBoost}
              onChange={(e) => setBassSetting('subBassBoost', parseFloat(e.target.value))}
              className="w-full"
              style={{
                backgroundSize: `${(audioState.bass.subBassBoost / 12) * 100}% 100%`,
              }}
            />
          </div>
        </div>

        {/* MID BASS LEVEL */}
        <div className="glass-panel p-4 rounded-xl flex flex-col justify-between relative border border-obsidian-800/30">
          <div>
            <div className="flex justify-between items-center mb-1">
              <span className="text-[10px] font-mono tracking-widest text-slate-500 uppercase">HARMONIC DEFINE</span>
              <span className="text-[10px] text-slate-400 font-mono">80Hz - 250Hz</span>
            </div>
            <h3 className="text-sm font-semibold text-slate-300">Bass Enhancer</h3>
          </div>
          <div className="my-4">
            <div className="flex justify-between items-baseline mb-1">
              <span className="text-xs text-slate-400">Punch Gain</span>
              <span className="text-lg font-mono font-bold text-gold-500">{audioState.bass.bassEnhance.toFixed(1)} dB</span>
            </div>
            <input
              type="range"
              min="0"
              max="12"
              step="0.5"
              value={audioState.bass.bassEnhance}
              onChange={(e) => setBassSetting('bassEnhance', parseFloat(e.target.value))}
              className="w-full"
              style={{
                backgroundSize: `${(audioState.bass.bassEnhance / 12) * 100}% 100%`,
              }}
            />
          </div>
        </div>
      </div>

      {/* PARAMETRIC HARMONIC MIX & CROSSOVER */}
      <div className="glass-panel p-4 rounded-xl border border-obsidian-800/30 grid grid-cols-2 gap-6">
        {/* HARMONICS MIX */}
        <div className="flex flex-col justify-between">
          <div>
            <div className="flex justify-between items-center text-[10px] font-mono mb-1">
              <span className="text-slate-500 uppercase tracking-widest">PSYCHOACOUSTIC HARMONICS</span>
              <span className="text-gold-500 font-bold">{audioState.bass.harmonicsMix}%</span>
            </div>
            <h4 className="text-xs font-semibold text-slate-300">Virtual Pitch Intensity</h4>
            <p className="text-[10px] text-slate-500 leading-normal mt-0.5">
              Generates upper harmonics (2nd, 3rd) tricking the brain to hear bass on small speakers.
            </p>
          </div>
          <input
            type="range"
            min="0"
            max="100"
            step="1"
            value={audioState.bass.harmonicsMix}
            onChange={(e) => setBassSetting('harmonicsMix', parseInt(e.target.value))}
            className="w-full mt-3"
            style={{
              backgroundSize: `${audioState.bass.harmonicsMix}% 100%`,
            }}
          />
        </div>

        {/* MONO CROSSOVER */}
        <div className="flex flex-col justify-between">
          <div>
            <div className="flex justify-between items-center text-[10px] font-mono mb-1">
              <span className="text-slate-500 uppercase tracking-widest">MONO PROTECTION CROSSOVER</span>
              <span className="text-gold-500 font-bold">{audioState.bass.monoCrossover} Hz</span>
            </div>
            <h4 className="text-xs font-semibold text-slate-300">Bass Phase Alignment</h4>
            <p className="text-[10px] text-slate-500 leading-normal mt-0.5">
              Forces frequencies below this threshold to mono. Restores low-end punch and center weight.
            </p>
          </div>
          <input
            type="range"
            min="50"
            max="250"
            step="5"
            value={audioState.bass.monoCrossover}
            onChange={(e) => setBassSetting('monoCrossover', parseInt(e.target.value))}
            className="w-full mt-3"
            style={{
              backgroundSize: `${((audioState.bass.monoCrossover - 50) / 200) * 100}% 100%`,
            }}
          />
        </div>
      </div>

      {/* DSP BASS SATURATION MODES */}
      <div className="glass-panel p-4 rounded-xl flex flex-col border border-obsidian-800/30">
        <span className="text-[10px] font-mono tracking-widest text-slate-500 uppercase mb-2 block">
          DSP SATURATION HARMONICS PROFILE
        </span>

        <div className="grid grid-cols-6 gap-2">
          {bassModes.map((mode) => {
            const Icon = mode.icon;
            const isSelected = audioState.bass.mode === mode.id;
            return (
              <button
                key={mode.id}
                onClick={() => setBassSetting('mode', mode.id)}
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
          {bassModes.map((mode) => {
            if (audioState.bass.mode !== mode.id) return null;
            return (
              <div key={mode.id} className="text-[11px] leading-normal">
                <span className="text-[9px] font-mono font-bold text-gold-500 uppercase">Tuning Algorithm:</span>
                <p className="text-slate-300 mt-0.5">{mode.desc}</p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default BassControls;
