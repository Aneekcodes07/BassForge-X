import React, { useEffect, useRef, useState } from 'react';
import { Activity } from 'lucide-react';

type VisualizerMode = 'spectrum' | 'waveform' | 'both';

const Visualizer: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [mode, setMode] = useState<VisualizerMode>('both');
  const [isConnected, setIsConnected] = useState(false);

  // Stats received from port
  const dataRef = useRef<{
    frequency: number[];
    peakL: number;
    peakR: number;
  }>({
    frequency: Array(32).fill(0),
    peakL: 0,
    peakR: 0,
  });

  useEffect(() => {
    let port: chrome.runtime.Port | null = null;
    let animationFrameId: number;

    // Connect to background / content script
    try {
      // Find active tab to establish connection
      chrome.tabs.query({ active: true, lastFocusedWindow: true }, (tabs) => {
        const activeTab = tabs[0];
        if (activeTab && activeTab.id) {
          port = chrome.tabs.connect(activeTab.id, { name: 'bassforge-visuals' });
          setIsConnected(true);

          port.onMessage.addListener((msg) => {
            if (msg.type === 'VISUALIZER_FRAME') {
              dataRef.current = {
                frequency: msg.frequency || Array(32).fill(0),
                peakL: msg.peakL || 0,
                peakR: msg.peakR || 0,
              };
            }
          });

          port.onDisconnect.addListener(() => {
            setIsConnected(false);
            // Read lastError to suppress console warnings when connection fails or closes
            const err = chrome.runtime.lastError;
            console.log('[BassForge X] Visualizer port disconnected.', err?.message);
          });
        }
      });
    } catch (e) {
      console.warn('Chrome runtime port not available in static dev mode', e);
    }

    // Canvas drawing loop
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Set correct dimensions for retina displays
    const dpr = window.devicePixelRatio || 1;
    canvas.width = canvas.clientWidth * dpr;
    canvas.height = canvas.clientHeight * dpr;
    ctx.scale(dpr, dpr);

    const render = () => {
      const width = canvas.width / dpr;
      const height = canvas.height / dpr;

      // Clear with obsidian background
      ctx.fillStyle = '#0b0e14'; // Obsidian 900
      ctx.fillRect(0, 0, width, height);

      // Draw grid lines
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.02)';
      ctx.lineWidth = 1;
      // Horizontal grid lines (dB scale)
      for (let y = 0; y < height; y += height / 6) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }
      // Vertical grid lines (frequency scale)
      for (let x = 0; x < width; x += width / 8) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }

      const { frequency, peakL, peakR } = dataRef.current;

      // Draw Spectrum (Frequency)
      if (mode === 'spectrum' || mode === 'both') {
        const barCount = frequency.length;
        const barWidth = (width / barCount) - 2;
        const spectrumHeight = mode === 'both' ? height * 0.65 : height * 0.85;

        for (let i = 0; i < barCount; i++) {
          const val = frequency[i] / 255; // Normalize 0 - 1
          const barHeight = val * spectrumHeight;
          const x = i * (barWidth + 2);
          const y = spectrumHeight - barHeight;

          // Draw gradient bars
          const gradient = ctx.createLinearGradient(x, y, x, spectrumHeight);
          gradient.addColorStop(0, '#eedc81'); // Gold 300
          gradient.addColorStop(0.5, '#d4af37'); // Gold 500
          gradient.addColorStop(1, 'rgba(21, 27, 40, 0.4)'); // Obsidian 800 with opacity

          ctx.fillStyle = gradient;
          // Round top corners
          ctx.beginPath();
          if (ctx.roundRect) {
            ctx.roundRect(x, y, barWidth, barHeight, [2, 2, 0, 0]);
          } else {
            ctx.rect(x, y, barWidth, barHeight);
          }
          ctx.fill();
        }
      }

      // Draw Waveform (Oscilloscope)
      if (mode === 'waveform' || mode === 'both') {
        const specOffset = mode === 'both' ? height * 0.55 : 0;
        const waveHeight = mode === 'both' ? height * 0.35 : height * 0.85;
        const centerY = specOffset + waveHeight / 2;

        ctx.beginPath();
        ctx.strokeStyle = 'rgba(212, 175, 55, 0.75)'; // Transparent Gold
        ctx.lineWidth = 1.5;

        // Generate synthetic wave if tab not active, otherwise construct path
        const points = 60;
        for (let i = 0; i < points; i++) {
          const x = (i / (points - 1)) * width;
          // Mix frequency values to simulate dynamic oscilloscope waveform
          const freqVal = frequency[i % frequency.length] || 0;
          const amplitude = (freqVal / 255) * (waveHeight * 0.4);
          const sinFactor = Math.sin(i * 0.35 + Date.now() * 0.015);
          const y = centerY + amplitude * sinFactor;

          if (i === 0) {
            ctx.moveTo(x, y);
          } else {
            ctx.lineTo(x, y);
          }
        }
        ctx.stroke();
      }

      // Draw VU peak meters (Right Edge)
      const vuWidth = 10;
      const vuHeight = height - 40;
      const vuY = 20;

      // Draw VU borders
      ctx.fillStyle = '#07090d'; // Obsidian-950
      ctx.fillRect(width - 32, vuY, vuWidth, vuHeight);
      ctx.fillRect(width - 18, vuY, vuWidth, vuHeight);

      // Fill Left VU
      const fillL = peakL * vuHeight;
      const gradientL = ctx.createLinearGradient(width - 32, vuY + vuHeight - fillL, width - 32, vuY + vuHeight);
      gradientL.addColorStop(0, '#ef4444'); // Red clip warning
      gradientL.addColorStop(0.2, '#eedc81'); // Gold warning
      gradientL.addColorStop(0.6, '#10b981'); // Emerald healthy level
      ctx.fillStyle = fillL > 0 ? gradientL : 'transparent';
      ctx.fillRect(width - 32, vuY + vuHeight - fillL, vuWidth, fillL);

      // Fill Right VU
      const fillR = peakR * vuHeight;
      const gradientR = ctx.createLinearGradient(width - 18, vuY + vuHeight - fillR, width - 18, vuY + vuHeight);
      gradientR.addColorStop(0, '#ef4444');
      gradientR.addColorStop(0.2, '#eedc81');
      gradientR.addColorStop(0.6, '#10b981');
      ctx.fillStyle = fillR > 0 ? gradientR : 'transparent';
      ctx.fillRect(width - 18, vuY + vuHeight - fillR, vuWidth, fillR);

      // Channel Labels
      ctx.fillStyle = '#656c7a'; // Slate-400
      ctx.font = '8px JetBrains Mono';
      ctx.fillText('L', width - 30, height - 8);
      ctx.fillText('R', width - 16, height - 8);

      animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animationFrameId);
      if (port) port.disconnect();
    };
  }, [mode]);

  return (
    <div className="flex flex-col h-full bg-obsidian-950/40 rounded-xl p-4 border border-obsidian-800/30">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Activity className="w-4 h-4 text-gold-500" />
          <span className="font-sans font-bold text-sm tracking-wide text-white uppercase">Real-Time DSP Visualizer</span>
          {!isConnected && (
            <span className="text-[10px] text-slate-500 font-mono px-2 py-0.5 bg-obsidian-900 border border-obsidian-800 rounded">
              STANDBY
            </span>
          )}
        </div>
        <div className="flex gap-1.5">
          <button
            onClick={() => setMode('spectrum')}
            className={`px-2.5 py-1 text-[11px] rounded-md font-medium transition-all ${
              mode === 'spectrum' ? 'bg-gold-500 text-obsidian-950 font-bold' : 'bg-obsidian-800 text-slate-400 hover:text-white'
            }`}
          >
            Spectrum
          </button>
          <button
            onClick={() => setMode('waveform')}
            className={`px-2.5 py-1 text-[11px] rounded-md font-medium transition-all ${
              mode === 'waveform' ? 'bg-gold-500 text-obsidian-950 font-bold' : 'bg-obsidian-800 text-slate-400 hover:text-white'
            }`}
          >
            Waveform
          </button>
          <button
            onClick={() => setMode('both')}
            className={`px-2.5 py-1 text-[11px] rounded-md font-medium transition-all ${
              mode === 'both' ? 'bg-gold-500 text-obsidian-950 font-bold' : 'bg-obsidian-800 text-slate-400 hover:text-white'
            }`}
          >
            Split
          </button>
        </div>
      </div>

      <div className="flex-1 w-full bg-obsidian-900 rounded-lg overflow-hidden relative border border-obsidian-800/35">
        <canvas ref={canvasRef} className="w-full h-full block" />
      </div>
    </div>
  );
};

export default Visualizer;
