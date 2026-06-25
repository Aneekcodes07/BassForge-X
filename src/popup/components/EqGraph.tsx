import React, { useState, useRef, useEffect } from 'react';
import { useStore } from '../store/useStore';
import { HelpCircle } from 'lucide-react';

const EqGraph: React.FC = () => {
  const { audioState, setEqBandGain, setEqBandFreq, setEqBandQ } = useStore();
  const [selectedBandId, setSelectedBandId] = useState<string | null>('band-1k');
  const [isDragging, setIsDragging] = useState(false);
  
  const svgRef = useRef<SVGSVGElement | null>(null);

  // SVG Coordinates constants
  const width = 500;
  const height = 180;
  const paddingX = 30;
  const paddingY = 20;

  // Log scale conversion helpers: 20Hz to 20kHz limits
  const minF = 20;
  const maxF = 20000;
  const logMin = Math.log10(minF);
  const logMax = Math.log10(maxF);

  const freqToX = (freq: number): number => {
    const ratio = (Math.log10(freq) - logMin) / (logMax - logMin);
    return paddingX + ratio * (width - 2 * paddingX);
  };

  const xToFreq = (x: number): number => {
    const ratio = (x - paddingX) / (width - 2 * paddingX);
    const clampedRatio = Math.min(1.0, Math.max(0.0, ratio));
    return Math.pow(10, logMin + clampedRatio * (logMax - logMin));
  };

  const gainToY = (gain: number): number => {
    // Gain range is -12dB to +12dB
    const centerY = height / 2;
    const maxSpan = height / 2 - paddingY;
    return centerY - (gain / 12) * maxSpan;
  };

  const yToGain = (y: number): number => {
    const centerY = height / 2;
    const maxSpan = height / 2 - paddingY;
    const db = ((centerY - y) / maxSpan) * 12;
    return Math.min(12.0, Math.max(-12.0, Math.round(db * 2) / 2)); // round to nearest 0.5dB
  };

  // Evaluate approximation curve at x coordinate
  const evaluateCurveDbAt = (f: number): number => {
    let totalDb = 0;
    // Peaking bell curves summation in log frequency space
    audioState.equalizer.forEach((band) => {
      if (band.gain === 0) return;
      const distance = Math.log10(f) - Math.log10(band.frequency);
      // Bell width is inversely proportional to Q
      const widthFactor = 0.2 / band.Q;
      const gainContribution = band.gain * Math.exp(-(distance * distance) / (2 * widthFactor * widthFactor));
      totalDb += gainContribution;
    });
    return Math.min(12.0, Math.max(-12.0, totalDb));
  };

  // Construct SVG Path
  const getResponseCurvePath = (): string => {
    let path = '';
    const pointsCount = 120;
    
    for (let i = 0; i < pointsCount; i++) {
      const ratio = i / (pointsCount - 1);
      const freq = Math.pow(10, logMin + ratio * (logMax - logMin));
      const db = evaluateCurveDbAt(freq);
      
      const x = freqToX(freq);
      const y = gainToY(db);

      if (i === 0) {
        path += `M ${x} ${y}`;
      } else {
        path += ` L ${x} ${y}`;
      }
    }
    return path;
  };

  // Drag interaction logic
  const handlePointerDown = (bandId: string) => {
    setSelectedBandId(bandId);
    setIsDragging(true);
  };

  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      if (!isDragging || !selectedBandId || !svgRef.current) return;

      const rect = svgRef.current.getBoundingClientRect();
      const pointerX = ((e.clientX - rect.left) / rect.width) * width;
      const pointerY = ((e.clientY - rect.top) / rect.height) * height;

      // Map coordinates back
      const rawFreq = xToFreq(pointerX);
      const gain = yToGain(pointerY);

      // Find band and apply boundaries (prevent band crossings)
      const bands = audioState.equalizer;
      const idx = bands.findIndex((b) => b.id === selectedBandId);
      if (idx === -1) return;

      // Constrain frequency between neighboring bands
      const minBound = idx > 0 ? bands[idx - 1].frequency * 1.25 : 20;
      const maxBound = idx < bands.length - 1 ? bands[idx + 1].frequency * 0.8 : 20000;
      const freq = Math.min(maxBound, Math.max(minBound, Math.round(rawFreq)));

      setEqBandGain(selectedBandId, gain);
      setEqBandFreq(selectedBandId, freq);
    };

    const handlePointerUp = () => {
      setIsDragging(false);
    };

    if (isDragging) {
      window.addEventListener('pointermove', handlePointerMove);
      window.addEventListener('pointerup', handlePointerUp);
    }

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [isDragging, selectedBandId, audioState.equalizer]);

  // Handle Q change
  const selectedBand = audioState.equalizer.find((b) => b.id === selectedBandId);

  return (
    <div className="glass-panel p-4 rounded-xl flex flex-col border border-obsidian-800/30 select-none">
      <div className="flex justify-between items-center mb-2">
        <span className="text-[10px] font-mono tracking-widest text-slate-500 uppercase">
          PARAMETRIC FREQUENCY GRAPH
        </span>
        <div className="flex items-center gap-1 text-[10px] text-slate-500 font-mono">
          <HelpCircle className="w-3 h-3" />
          <span>Drag node to adjust Gain/Hz</span>
        </div>
      </div>

      {/* SVG Canvas Board */}
      <div className="bg-obsidian-950/80 rounded-lg overflow-hidden border border-obsidian-900/60 relative">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto block"
        >
          {/* Freq / Gain Gridlines */}
          <line x1={paddingX} y1={height / 2} x2={width - paddingX} y2={height / 2} stroke="rgba(255,255,255,0.06)" strokeDasharray="3,3" />
          <line x1={paddingX} y1={gainToY(6)} x2={width - paddingX} y2={gainToY(6)} stroke="rgba(255,255,255,0.02)" />
          <line x1={paddingX} y1={gainToY(-6)} x2={width - paddingX} y2={gainToY(-6)} stroke="rgba(255,255,255,0.02)" />
          
          {/* Logarithmic Frequency Gridlines: 100Hz, 1kHz, 10kHz */}
          {[100, 1000, 10000].map((f) => {
            const x = freqToX(f);
            return (
              <g key={f}>
                <line x1={x} y1={paddingY} x2={x} y2={height - paddingY} stroke="rgba(255,255,255,0.04)" />
                <text x={x} y={height - 5} fill="#4b5563" fontSize="8" fontFamily="JetBrains Mono" textAnchor="middle">
                  {f >= 1000 ? `${f / 1000}kHz` : `${f}Hz`}
                </text>
              </g>
            );
          })}

          {/* dB labels */}
          <text x={10} y={gainToY(12) + 4} fill="#4b5563" fontSize="8" fontFamily="JetBrains Mono">+12dB</text>
          <text x={10} y={gainToY(0) + 3} fill="#4b5563" fontSize="8" fontFamily="JetBrains Mono">0dB</text>
          <text x={10} y={gainToY(-12) + 2} fill="#4b5563" fontSize="8" fontFamily="JetBrains Mono">-12dB</text>

          {/* SVG Response Curve Line */}
          <path
            d={getResponseCurvePath()}
            fill="none"
            stroke="url(#eq-gradient)"
            strokeWidth="2.5"
            className="transition-all duration-75"
          />

          {/* Gradients */}
          <defs>
            <linearGradient id="eq-gradient" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#eedc81" />
              <stop offset="50%" stopColor="#d4af37" />
              <stop offset="100%" stopColor="#be9b31" />
            </linearGradient>
          </defs>

          {/* Drag Handle Nodes */}
          {audioState.equalizer.map((band) => {
            const x = freqToX(band.frequency);
            const y = gainToY(band.gain);
            const isSelected = selectedBandId === band.id;

            return (
              <circle
                key={band.id}
                cx={x}
                cy={y}
                r={isSelected ? '6' : '4.5'}
                className="cursor-pointer transition-all duration-75"
                fill={isSelected ? '#d4af37' : '#1e293b'}
                stroke={isSelected ? '#ffffff' : '#94a3b8'}
                strokeWidth="1.5"
                onPointerDown={() => handlePointerDown(band.id)}
              />
            );
          })}
        </svg>
      </div>

      {/* Selected Band Fine Tuning Controls */}
      {selectedBand && (
        <div className="mt-3 grid grid-cols-3 gap-4 items-center bg-obsidian-900/40 p-2.5 rounded-lg border border-obsidian-800/10">
          <div className="flex flex-col">
            <span className="text-[9px] text-slate-500 font-mono">BAND ASSIGN</span>
            <span className="text-xs font-bold text-slate-200 uppercase">{selectedBand.id.replace('band-', '')} Frequency</span>
          </div>

          {/* Band Frequency numeric slider */}
          <div className="flex flex-col">
            <div className="flex justify-between text-[9px] text-slate-500 font-mono">
              <span>FREQUENCY</span>
              <span className="text-gold-500 font-bold">{selectedBand.frequency} Hz</span>
            </div>
            <input
              type="range"
              min={selectedBand.id === 'band-31' ? '20' : '100'}
              max={selectedBand.id === 'band-16k' ? '20000' : '16000'}
              value={selectedBand.frequency}
              onChange={(e) => setEqBandFreq(selectedBand.id, parseInt(e.target.value))}
              className="mt-1"
            />
          </div>

          {/* Band Q Factor numeric slider */}
          <div className="flex flex-col">
            <div className="flex justify-between text-[9px] text-slate-500 font-mono">
              <span>BANDWIDTH (Q)</span>
              <span className="text-gold-500 font-bold">{selectedBand.Q.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="0.2"
              max="5.0"
              step="0.1"
              value={selectedBand.Q}
              onChange={(e) => setEqBandQ(selectedBand.id, parseFloat(e.target.value))}
              className="mt-1"
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default EqGraph;
