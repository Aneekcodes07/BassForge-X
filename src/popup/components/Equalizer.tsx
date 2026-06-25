import React from 'react';
import { useStore } from '../store/useStore';
import { RotateCcw } from 'lucide-react';
import EqGraph from './EqGraph';

const Equalizer: React.FC = () => {
  const { audioState, setEqBandGain, selectPreset, presets, activePresetId } = useStore();

  const handleReset = () => {
    audioState.equalizer.forEach((band) => {
      setEqBandGain(band.id, 0);
    });
  };

  return (
    <div className="flex flex-col gap-4 h-full justify-between">
      {/* HEADER SECTION */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold tracking-wide text-white font-sans">PARAMETRIC EQUALIZER</h2>
          <p className="text-xs text-slate-400">Precision frequency sculpting and live transfer curve</p>
        </div>

        <div className="flex items-center gap-2">
          {/* Preset Selector Dropdown */}
          <select
            value={activePresetId}
            onChange={(e) => selectPreset(e.target.value)}
            className="bg-obsidian-900 border border-obsidian-800 text-slate-200 text-xs rounded-lg px-3 py-1.5 focus:outline-none focus:border-gold-500/60 font-sans"
          >
            {presets.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
            <option value="custom" disabled>Custom Matrix</option>
          </select>

          {/* Reset Button */}
          <button
            onClick={handleReset}
            className="flex items-center gap-1 bg-obsidian-900 border border-obsidian-800 text-slate-400 hover:text-slate-200 text-xs rounded-lg px-2.5 py-1.5 transition-all"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Flat
          </button>
        </div>
      </div>

      {/* PARAMETRIC DRAG GRAPH (Top Half) */}
      <EqGraph />

      {/* GRAPHIC SLIDERS (Bottom Half) */}
      <div className="glass-panel p-4 rounded-xl flex items-center border border-obsidian-800/30">
        <div className="flex h-32 w-full justify-between items-stretch">
          
          {/* dB Scale Labels */}
          <div className="flex flex-col justify-between text-[8px] text-slate-500 font-mono w-7 select-none pr-1">
            <span>+12dB</span>
            <span>+6dB</span>
            <span>0dB</span>
            <span>-6dB</span>
            <span>-12dB</span>
          </div>

          {/* Vertical Faders */}
          <div className="flex-1 flex justify-around items-stretch select-none ml-1">
            {audioState.equalizer.map((band) => {
              return (
                <div key={band.id} className="flex flex-col items-center justify-between w-9">
                  {/* Current dB Indicator */}
                  <span className="text-[9px] font-mono text-gold-500 font-bold mb-0.5">
                    {band.gain > 0 ? `+${band.gain}` : band.gain}
                  </span>

                  {/* Fader Track */}
                  <div className="flex-1 flex items-center justify-center py-1.5 relative w-full">
                    {/* Zero-dB Center Guideline */}
                    <div className="absolute left-0 right-0 h-[1px] bg-obsidian-800/40 border-t border-dashed border-obsidian-700/20 pointer-events-none" style={{ top: '50%' }} />
                    
                    <input
                      type="range"
                      min="-12"
                      max="12"
                      step="0.5"
                      value={band.gain}
                      onChange={(e) => setEqBandGain(band.id, parseFloat(e.target.value))}
                      className="eq-slider"
                      style={{
                        writingMode: 'vertical-lr',
                        direction: 'rtl',
                        WebkitAppearance: 'slider-vertical',
                        height: '75px',
                        width: '4px'
                      }}
                    />
                  </div>

                  {/* Frequency label (formatted, e.g. 1000 -> 1kHz) */}
                  <span className="text-[9px] font-mono text-slate-400 mt-1.5 font-medium tracking-tight whitespace-nowrap">
                    {band.frequency >= 1000 ? `${band.frequency / 1000}k` : band.frequency}
                  </span>
                </div>
              );
            })}
          </div>

        </div>
      </div>
    </div>
  );
};

export default Equalizer;
