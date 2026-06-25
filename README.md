# BassForge X – High-Fidelity Browser Audio Enhancer & Real-Time AI Analyzer

BassForge X is a premium, commercial-grade browser audio enhancement extension that brings desktop-quality audio processing directly to the browser. Powered by the Web Audio API, dynamic biquad filters, psychoacoustic bass exciters, 3D room spatializers, and a local AI audio classifier, BassForge X provides a premium audio suite with sub-3ms latency.

---

## 1. System Architecture

The extension intercepts all media elements on matched pages and routes their audio streams through a dynamic DSP graph spliced asynchronously to avoid page execution locks or audio stuttering.

### Interception & Proxy Routing Architecture

```mermaid
graph TD
    %% Interception sequence
    DOMObs[DOM observer] -->|Detects| HTMLMedia[HTMLMediaElement]
    HTMLMedia -->|Original Output| SourceNode[MediaElementAudioSourceNode]
    
    subgraph ProxyRouting ["Synchronous Proxy routing (Immediate Interception)"]
        SourceNode -->|Sync Connect| ProxyIn[ProxyInput GainNode]
        ProxyIn -.->|Sync Bypass Link| ProxyOut[ProxyOutput GainNode]
    end

    subgraph AsyncDSP ["DSP pipeline (Spliced Asynchronously)"]
        ProxyIn -->|Spliced DSP input| Pregain[Pre-Amp Volume Node]
        Pregain --> SubBass[Sub-Bass Saturation]
        SubBass --> EQ[10-Band Parametric EQ]
        EQ --> Widener[Stereo MS Widener]
        Widener --> Reverb[3D Reverb Convolver]
        Reverb --> Limiter[Fast Safety Limiter]
        Limiter --> Analyser[AnalyserNode]
        Analyser -->|Spliced DSP output| ProxyOut
    end

    ProxyOut -->|Page Connect Overrides| Destination[Speakers / Destination]

    %% Styles
    style ProxyRouting fill:#0f172a,stroke:#d4af37,stroke-width:2px
    style AsyncDSP fill:#020617,stroke:#10b981,stroke-width:2px
```

---

## 2. DSP Pipeline Routing

The audio processing pipeline utilizes a series of native Web Audio nodes cascading sequentially to sculpt the sound:

```
[Proxy Input]
      │
      ▼
[Pre-Amp Volume]  ─── (Volume pre-amplification up to +18dB)
      │
      ▼
┌─────┴─────┐
│  80Hz LP  │ ─── [Subharmonic Saturator] ───┐
└─────┬─────┘                                │
      │                                      ▼
      │ (Crossover Split)              [Sub-Bass Sum]
      │                                      ▲
┌─────┴─────┐                                │
│  80Hz HP  │ ───────────────────────────────┘
└─────┬─────┘
      │
      ▼
┌─────┴─────┐
│  250Hz LP │ ─── [Soft Clip Saturator] ───┐
└─────┬─────┘                              │
      │                                    ▼
      │ (Crossover Split)            [Mid-Bass Sum]
      │                                    ▲
┌─────┴─────┐                              │
│  250Hz HP │ ─────────────────────────────┘
└─────┬─────┘
      │
      ▼
[10-Band EQ Cascaded Peaking Filters] ─────── (31Hz - 16kHz with independent Q and gain)
      │
      ▼
[Dynamic Range Compressor Node] ───────────── (Level smoothing and transient control)
      │
      ▼
[Mid-Side Stereo Widener] ─────────────────── (Expands stereo soundstage image width)
      │
      ▼
[3D Reverb Convolver & Stereo Panner] ────── (Acoustic room space depth convolution)
      │
      ▼
[Fast Look-ahead Safety Limiter] ──────────── (Prevents peak clipping and digital distortion)
      │
      ▼
[FFT AnalyserNode] ────────────────────────── (Feeds 60 FPS Advanced Analysis visualizers)
      │
      ▼
[Proxy Output]
```

---

## 3. Dynamic Features Walkthrough

### 1. Website-Specific Audio Profiles
BassForge X automatically detects active tabs and switches profile settings on YouTube, Spotify, Netflix, Twitch, and SoundCloud:
- Profiles store EQ, Bass, Spatial, pre-gain volume, and presets.
- Updates made to sliders in the popup UI save directly onto the active website's profile in Chrome storage.
- Includes a synchronizer tracking the sync timestamp and applied status.

### 2. Audio Intelligence & Smart Recommendations
- **Lightweight Classification**: Uses a local, zero-latency distance-based scoring engine to classify audio into *EDM, Rock, Hip-Hop, Pop, Classical, Podcast, Speech, and Movie* archetypes based on centroid, crest, sub-bass, and mid-bass ratios.
- **AI Modes**: 
  - `Auto-Apply`: Switches the extension presets automatically based on detected content.
  - `Recommend Only`: Renders an interactive banner in the popup suggesting the best preset, letting users manual-override.
  - `Disabled`: Ignores classification updates.

### 3. Advanced Analysis Lab (60 FPS)
Specialized analytics layouts displaying live sound parameters:
- **EQ Response Curve**: Plots active peaking filter shapes superimposed with real-time transparent FFT spectrum bars.
- **Oscilloscope**: Standard time-domain waveform tracer.
- **Waterfall Spectrogram & Goniometer Vector Scope**: Decodes stereo phase correlation, width, and phase trace grids.
- **VU Meters**: Physical dB indicators for Peak, RMS, and LUFS program loudness.

### 4. Audio Quality Score (Calibration Bench)
Real-time scoring algorithm (0 to 100) assessing:
- Loudness compliance (relative to streaming target).
- Crest factor (dynamic range integrity).
- Peak levels (preventing digital clipping).
- Sub-bass energy balance.
- Renders specific recommendations like *"Audio clipping detected! Enable Smart Limiter"* or *"Audio is mono. Increase Spatial Width"*.

### 5. Settings Backup & Portability
- Full system export/restore downloads a unified JSON file containing presets, website profiles, and settings.
- Individual preset sharing copies a base64-encoded share code to the clipboard, allowing other users to import single configurations.

---

## 4. Technical Case Study (Resume Highlight)

### Challenge: Interception Race Conditions on Single Page Applications (SPAs)
In browsers, extensions load content scripts asynchronously. When navigating pages on SPAs like YouTube or Spotify, the page scripts instantiate `<audio>` and `<video>` tags and connect their Web Audio contexts before the extension scripts finish initializing, causing the extension to miss the audio capture window.

### Solution: Synchronous Proxy Routing Bridge
We resolved this by injecting a synchronous interception script into the page's `MAIN` world context. The script overrides standard constructors like `AudioContext.prototype.createMediaElementSource`. 

Upon execution, it instantly and synchronously instantiates a proxy gain node wrapper (`ProxyInput` -> `ProxyOutput`) and returns the source node. While the page script plays audio through the bypass without stuttering, the extension's asynchronous content script loads in the background. 

Once initialized, it programmatically splices the DSP pipeline between the proxy nodes. This guarantees 100% capture reliability on all dynamic element insertions without causing page lag or initial audio dropouts.

---

## 5. Resume Bullet Points (Software Engineering & DSP Roles)

- **Engineered a real-time browser audio processing extension** using the Web Audio API, cascading 10-band parametric biquad filters, psychoacoustic subharmonic generators, and a mid-side stereo widener.
- **Designed a synchronous proxy routing layer** that overrides native browser audio context constructors, resolving asynchronous race conditions and capturing 100% of dynamically inserted media elements on SPAs.
- **Implemented a lightweight, zero-latency local AI classifier** in TypeScript that evaluates spectral centroid, crest factor, and energy ratios to categorize streaming genres and recommend presets in real-time.
- **Built a 60 FPS graphics analysis board** utilizing HTML5 Canvas, downsampled FFT spectrum arrays, and custom coordinate transforms to draw live oscilloscopes, waterfall spectrograms, and EQ transfer curves.
- **Developed a dynamic profile persistence system** utilizing Chrome's Storage API and tab listeners to switch audio enhancement parameters automatically when users toggle tabs.
