import React, { useEffect, useRef, useState } from 'react';
import { useStore } from '../store/useStore';
import { Activity, ShieldAlert, CheckCircle2 } from 'lucide-react';

const AdvancedVisualizers: React.FC = () => {
  const { telemetry, audioState } = useStore();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [activeView, setActiveView] = useState<'spectrogram' | 'oscilloscope' | 'response'>('response');

  // Cache visualizer data (32 frequency, 128 high-res frequency, 128 time-domain waveform)
  const visualDataRef = useRef<{
    frequency: number[];
    highResFrequency: number[];
    waveform: number[];
  }>({
    frequency: Array(32).fill(0),
    highResFrequency: Array(128).fill(0),
    waveform: Array(128).fill(0)
  });

  const spectrogramHistory = useRef<number[][]>([]);
  const maxHistoryRows = 80;

  useEffect(() => {
    let port: chrome.runtime.Port | null = null;

    try {
      chrome.tabs.query({ active: true, lastFocusedWindow: true }, (tabs) => {
        const activeTab = tabs[0];
        if (activeTab && activeTab.id) {
          port = chrome.tabs.connect(activeTab.id, { name: 'bassforge-visuals' });
          port.onMessage.addListener((msg) => {
            if (msg.type === 'VISUALIZER_FRAME') {
              visualDataRef.current.frequency = msg.frequency || Array(32).fill(0);
              visualDataRef.current.highResFrequency = msg.highResFrequency || Array(128).fill(0);
              visualDataRef.current.waveform = msg.waveform || Array(128).fill(0);
            }
          });
          port.onDisconnect.addListener(() => {
            const err = chrome.runtime.lastError;
            console.log('[BassForge X] Visuals port disconnected.', err?.message);
          });
        }
      });
    } catch (e) {
      // Dev mode fallback
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = canvas.clientWidth * dpr;
    canvas.height = canvas.clientHeight * dpr;
    ctx.scale(dpr, dpr);

    let animationFrameId: number;

    const render = () => {
      const width = canvas.width / dpr;
      const height = canvas.height / dpr;

      // Draw background
      ctx.fillStyle = '#07090d';
      ctx.fillRect(0, 0, width, height);

      const { frequency, highResFrequency, waveform } = visualDataRef.current;

      // 1. RENDER SPECTROGRAM WATERFALL & GONIOMETER (Dual View)
      if (activeView === 'spectrogram') {
        const specWidth = width * 0.58;
        const specHeight = height;

        spectrogramHistory.current.unshift([...frequency]);
        if (spectrogramHistory.current.length > maxHistoryRows) {
          spectrogramHistory.current.pop();
        }

        const rows = spectrogramHistory.current;
        const rowHeight = specHeight / maxHistoryRows;
        const binWidth = specWidth / 32;

        for (let r = 0; r < rows.length; r++) {
          const rowData = rows[r];
          const y = r * rowHeight;
          
          for (let b = 0; b < rowData.length; b++) {
            const val = rowData[b] / 255;
            const x = b * binWidth;

            let color = '#000000';
            if (val > 0.82) {
              color = `rgb(212, 175, 55)`; // Gold peak
            } else if (val > 0.5) {
              const rCol = Math.floor((val - 0.5) * 2 * 255);
              color = `rgb(${rCol}, 60, 20)`; // Orange-red mid
            } else if (val > 0.15) {
              const bCol = Math.floor((val - 0.15) * 3 * 255);
              color = `rgb(10, 10, ${bCol})`; // Deep blue low
            } else {
              color = `rgb(5, 5, ${Math.floor(val * 40)})`; // Dark glow
            }

            ctx.fillStyle = color;
            ctx.fillRect(x, y, binWidth + 0.5, rowHeight + 0.5);
          }
        }

        // Render Goniometer Vector Scope on Right side
        const scopeWidth = width * 0.42;
        const centerX = width * 0.79;
        const centerY = specHeight / 2;
        const radius = Math.min(scopeWidth, specHeight) * 0.42;

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.03)';
        ctx.beginPath();
        ctx.arc(centerX, centerY, radius, 0, 2 * Math.PI);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
        ctx.beginPath();
        ctx.moveTo(centerX - radius, centerY);
        ctx.lineTo(centerX + radius, centerY);
        ctx.moveTo(centerX, centerY - radius);
        ctx.lineTo(centerX, centerY + radius);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(212, 175, 55, 0.7)';
        ctx.lineWidth = 1.3;
        ctx.beginPath();

        const energySum = frequency.reduce((a, b) => a + b, 0) / 32 / 255;
        const spread = 1.0 - telemetry.correlation;

        for (let j = 0; j < 40; j++) {
          const t = j / 39;
          const aL = t * 10 + Date.now() * 0.004;
          const aR = t * 13 + Date.now() * 0.0035;
          const sigL = Math.sin(aL) * energySum;
          const sigR = Math.sin(aR + (spread * Math.PI * 0.25)) * energySum;

          const scopeX = (sigL - sigR) * 0.707 * radius;
          const scopeY = (sigL + sigR) * 0.707 * radius;

          if (j === 0) ctx.moveTo(centerX + scopeX, centerY - scopeY);
          else ctx.lineTo(centerX + scopeX, centerY - scopeY);
        }
        ctx.stroke();
      }

      // 2. RENDER OSCILLOSCOPE (Live wave time domain)
      else if (activeView === 'oscilloscope') {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
        ctx.lineWidth = 1;
        // Horizontal subdivisions
        for (let y = height / 6; y < height; y += height / 6) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(width, y);
          ctx.stroke();
        }
        // Vertical subdivisions
        for (let x = width / 8; x < width; x += width / 8) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, height);
          ctx.stroke();
        }

        // Draw center baseline
        ctx.strokeStyle = 'rgba(212, 175, 55, 0.15)';
        ctx.beginPath();
        ctx.moveTo(0, height / 2);
        ctx.lineTo(width, height / 2);
        ctx.stroke();

        // Draw live signal waveform
        ctx.strokeStyle = '#d4af37'; // Gold
        ctx.lineWidth = 2.0;
        ctx.shadowBlur = 8;
        ctx.shadowColor = 'rgba(212, 175, 55, 0.4)';
        ctx.beginPath();

        const points = waveform.length;
        const sliceWidth = width / points;

        for (let i = 0; i < points; i++) {
          const x = i * sliceWidth;
          // Scale waveform amplitude (-1.0 to 1.0) to canvas height
          const val = waveform[i];
          const y = (height / 2) + (val * (height / 2.2));

          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.shadowBlur = 0; // reset
      }

      // 3. RENDER FREQUENCY RESPONSE VIEWER (Parametric Filter curves + live FFT)
      else if (activeView === 'response') {
        // Draw grid lines (dB on Y-axis, Logarithmic Hz on X-axis)
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.03)';
        ctx.lineWidth = 1;

        // Draw Hz grid lines
        const frequencies = [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
        frequencies.forEach((hz) => {
          const logHz = Math.log10(hz);
          const minLog = Math.log10(20);
          const maxLog = Math.log10(20000);
          const x = ((logHz - minLog) / (maxLog - minLog)) * width;

          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, height);
          ctx.stroke();

          // Label
          ctx.fillStyle = '#475569';
          ctx.font = '9px monospace';
          const label = hz >= 1000 ? `${hz/1000}k` : `${hz}`;
          ctx.fillText(label, x - 6, height - 6);
        });

        // Draw dB horizontal grid lines
        const dBs = [12, 6, 0, -6, -12];
        dBs.forEach((db) => {
          const y = (height / 2) - (db / 18) * (height / 2.2);
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(width, y);
          ctx.stroke();

          ctx.fillStyle = '#475569';
          ctx.font = '9px monospace';
          ctx.fillText(`${db > 0 ? '+' : ''}${db}dB`, 6, y - 3);
        });

        // 3a. Plot Live FFT high-res spectrum under-fill
        ctx.fillStyle = 'rgba(212, 175, 55, 0.08)'; // Transparent gold fill
        ctx.beginPath();
        ctx.moveTo(0, height);

        const fftLen = highResFrequency.length;
        for (let i = 0; i < fftLen; i++) {
          const val = highResFrequency[i] / 255;
          const pct = i / (fftLen - 1);
          const x = pct * width;
          const y = height - (val * (height - 20));
          ctx.lineTo(x, y);
        }
        ctx.lineTo(width, height);
        ctx.fill();

        // 3b. Calculate combined parametric EQ filter curves transfer function (Phase 5)
        ctx.strokeStyle = 'rgba(16, 185, 129, 0.85)'; // Emerald Green curve
        ctx.lineWidth = 2.5;
        ctx.beginPath();

        const bands = audioState.equalizer;
        const resolution = 150;
        const minLogHz = Math.log10(20);
        const maxLogHz = Math.log10(20000);

        for (let k = 0; k <= resolution; k++) {
          const logHz = minLogHz + (k / resolution) * (maxLogHz - minLogHz);
          const freq = Math.pow(10, logHz);

          // Approximate filter gain summing
          let combinedGainDb = 0;
          bands.forEach((band) => {
            // Log-Gaussian filter band shape approximation
            const sigma = 1.0 / (band.Q * 1.3);
            const dist = Math.log10(freq) - Math.log10(band.frequency);
            const gainPart = band.gain * Math.exp(-(dist * dist) / (2 * sigma * sigma));
            combinedGainDb += gainPart;
          });

          // Pre-amp gain sum
          combinedGainDb += audioState.preGain;

          const x = (k / resolution) * width;
          // Scale combined db (-18 to +18) to fit canvas vertical coordinates
          const y = (height / 2) - (combinedGainDb / 18) * (height / 2.2);

          if (k === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }

      animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animationFrameId);
      if (port) port.disconnect();
    };
  }, [activeView, telemetry.correlation, audioState.equalizer, audioState.preGain]);

  // Audio Quality metrics calculations
  const qualityScore = telemetry.audioQualityScore !== undefined ? telemetry.audioQualityScore : 100;
  const recommendations = telemetry.audioQualityRecommendations || ["No active signal detected."];
  const perf = telemetry.performance || { dspLatencyMs: 0, cpuUsagePercent: 0.1, memoryUsageMb: 24.5 };

  // Meter ranges calculations (0-100%)
  const peakVal = Math.min(100, (telemetry.lufsShortTerm + 70) / 70 * 100);

  return (
    <div className="flex flex-col h-full gap-4">
      {/* HEADER SECTION */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold tracking-wide text-white font-sans">ANALYSIS LAB</h2>
          <p className="text-xs text-slate-400">Advanced 60FPS metering rack and filter frequency response</p>
        </div>

        <div className="flex gap-1.5">
          <button
            onClick={() => setActiveView('response')}
            className={`px-3 py-1.5 text-xs rounded-lg font-bold transition-all cursor-pointer ${
              activeView === 'response' ? 'bg-gold-500 text-obsidian-950 shadow-md' : 'bg-obsidian-900 text-slate-400 hover:text-white'
            }`}
          >
            EQ Response
          </button>
          <button
            onClick={() => setActiveView('oscilloscope')}
            className={`px-3 py-1.5 text-xs rounded-lg font-bold transition-all cursor-pointer ${
              activeView === 'oscilloscope' ? 'bg-gold-500 text-obsidian-950 shadow-md' : 'bg-obsidian-900 text-slate-400 hover:text-white'
            }`}
          >
            Oscilloscope
          </button>
          <button
            onClick={() => setActiveView('spectrogram')}
            className={`px-3 py-1.5 text-xs rounded-lg font-bold transition-all cursor-pointer ${
              activeView === 'spectrogram' ? 'bg-gold-500 text-obsidian-950 shadow-md' : 'bg-obsidian-900 text-slate-400 hover:text-white'
            }`}
          >
            Vector/Water
          </button>
        </div>
      </div>

      {/* RACK PANEL */}
      <div className="flex-1 grid grid-cols-12 gap-4 overflow-hidden min-h-[220px]">
        {/* Visualizer Plot Area */}
        <div className="col-span-8 bg-obsidian-950/80 border border-obsidian-800/30 rounded-xl overflow-hidden relative">
          <canvas ref={canvasRef} className="w-full h-full block" />
        </div>

        {/* Meters & Performance Column */}
        <div className="col-span-4 flex flex-col gap-4 overflow-y-auto pr-1">
          {/* Level meters card (Peak, RMS, LUFS) */}
          <div className="glass-panel p-4 rounded-xl border border-obsidian-800/30 space-y-3.5">
            <span className="text-[9px] font-mono tracking-widest text-slate-500 uppercase block">
              METERING CONSOLE
            </span>

            {/* Peak & RMS levels */}
            <div className="space-y-2">
              <div className="space-y-1">
                <div className="flex justify-between text-[10px] font-mono">
                  <span className="text-slate-400">Peak / Output level</span>
                  <span className="text-gold-500 font-bold">
                    {telemetry.lufsShortTerm <= -70 ? '-INF' : `${telemetry.lufsShortTerm.toFixed(1)} dB`}
                  </span>
                </div>
                <div className="h-2 w-full bg-obsidian-950 rounded-md overflow-hidden p-[1px] border border-obsidian-900">
                  <div 
                    className="h-full rounded bg-gradient-to-r from-emerald-500 via-gold-500 to-red-500 transition-all duration-75"
                    style={{ width: `${Math.min(100, Math.max(0, peakVal))}%` }}
                  />
                </div>
              </div>

              {/* Integrated LUFS */}
              <div className="flex justify-between items-center text-[10px] font-mono border-t border-obsidian-800/40 pt-2.5">
                <span className="text-slate-400">Short-term Loudness:</span>
                <strong className="text-slate-200">{telemetry.lufsShortTerm <= -70 ? '-INF' : `${telemetry.lufsShortTerm.toFixed(1)} LUFS`}</strong>
              </div>
              <div className="flex justify-between items-center text-[10px] font-mono">
                <span className="text-slate-400">Integrated Target:</span>
                <strong className="text-slate-400">{audioState.loudness.enabled ? `${audioState.loudness.targetLUFS} LUFS` : 'OFF'}</strong>
              </div>
            </div>
          </div>

          {/* Performance Monitor Card (Phase 7) */}
          <div className="glass-panel p-4 rounded-xl border border-obsidian-800/30 space-y-2">
            <span className="text-[9px] font-mono tracking-widest text-slate-500 uppercase block">
              PERFORMANCE MONITOR
            </span>
            <div className="grid grid-cols-2 gap-2 text-[10px] font-mono">
              <div className="bg-obsidian-950/80 p-2 border border-obsidian-900/60 rounded">
                <span className="text-slate-500 block">CPU LOAD</span>
                <strong className="text-slate-200 block text-xs mt-0.5">{perf.cpuUsagePercent}%</strong>
              </div>
              <div className="bg-obsidian-950/80 p-2 border border-obsidian-900/60 rounded">
                <span className="text-slate-500 block">HEAP MEMORY</span>
                <strong className="text-slate-200 block text-xs mt-0.5">{perf.memoryUsageMb} MB</strong>
              </div>
              <div className="bg-obsidian-950/80 p-2 border border-obsidian-900/60 rounded">
                <span className="text-slate-500 block">DSP LATENCY</span>
                <strong className="text-gold-500 block text-xs mt-0.5">{perf.dspLatencyMs} ms</strong>
              </div>
              <div className="bg-obsidian-950/80 p-2 border border-obsidian-900/60 rounded">
                <span className="text-slate-500 block">SAMPLING</span>
                <strong className="text-slate-200 block text-xs mt-0.5">{telemetry.debugSampleRate || 48000} Hz</strong>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* AUDIO QUALITY SCORE & RECOMMENDATIONS PANEL (Phase 4) */}
      <div className="grid grid-cols-12 gap-4">
        {/* Score Ring / Tag */}
        <div className="col-span-3 glass-panel p-4 rounded-xl border border-obsidian-800/30 flex flex-col justify-between items-center text-center">
          <span className="text-[9px] font-mono tracking-widest text-slate-500 uppercase mb-2">
            QUALITY SCORE
          </span>
          <div className="relative w-16 h-16 flex items-center justify-center rounded-full bg-obsidian-950 border border-obsidian-800">
            <span className="text-lg font-mono font-bold text-gold-500">{qualityScore}</span>
            <span className="text-[9px] text-slate-500 absolute bottom-2">/ 100</span>
          </div>
          <span className="text-[10px] font-semibold text-slate-400 mt-2 flex items-center gap-1">
            {qualityScore >= 85 ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                Excellent Sound
              </>
            ) : qualityScore >= 60 ? (
              <>
                <Activity className="w-3.5 h-3.5 text-gold-500" />
                Fair Balance
              </>
            ) : (
              <>
                <ShieldAlert className="w-3.5 h-3.5 text-red-400" />
                Correction Needed
              </>
            )}
          </span>
        </div>

        {/* Dynamic recommendation list */}
        <div className="col-span-9 glass-panel p-4 rounded-xl border border-obsidian-800/30 flex flex-col justify-between overflow-hidden">
          <span className="text-[9px] font-mono tracking-widest text-slate-500 uppercase mb-2 block">
            DSP CALIBRATION RECOMMENDATIONS & WARNINGS
          </span>
          <div className="flex-1 overflow-y-auto space-y-1.5 max-h-[85px] pr-1">
            {recommendations.length === 0 || recommendations[0] === "No active signal detected." ? (
              <div className="text-xs text-slate-500 italic font-sans flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                No calibration warnings. Signal response is balanced and compliant.
              </div>
            ) : (
              recommendations.map((rec, i) => (
                <div key={i} className="text-[11px] text-slate-300 font-sans flex items-start gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5 text-gold-500 mt-0.5 flex-shrink-0" />
                  <span>{rec}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdvancedVisualizers;
