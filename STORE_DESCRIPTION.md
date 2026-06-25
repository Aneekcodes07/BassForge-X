# Chrome Web Store Listing Description

## BassForge X – Premium Real-Time Audio Enhancer & Analyzer

Unlock desktop-grade, high-fidelity sound enhancement directly in your browser. BassForge X is a commercial-quality, ultra-low latency audio processing suite powered by the Web Audio API and real-time AI classification. Elevate your YouTube music, Spotify playlists, Netflix movies, Twitch streams, and SoundCloud mixes with professional-grade DSP algorithms.

---

### Key Features

#### 1. Real-Time AI Audio Intelligence (Auto-Tune)
Experience seamless sound transition. BassForge X automatically classifies playing content (EDM, Rock, Hip-Hop, Pop, Classical, Podcast, Speech, and Movies) locally at 20 frames per second. Toggle **AI Auto-Tune** to let the engine apply the ideal audio settings in the background, or choose **Suggest Mode** to receive non-intrusive overlay hints.

#### 2. Independent Website Audio Profiles
Configure your sound per site. YouTube requires movie theater surround sound while Spotify needs deep sub-bass? BassForge X automatically detects your active tab and loads site-specific EQ, Bass, Spatial, and Volume settings. Any changes you make are saved in real-time to that website's profile.

#### 3. Advanced Analysis Lab (60 FPS)
Visualize your sound with diagnostic-grade meters:
- **EQ Response Curve**: Calculates and plots the combined transfer function (dB/Hz) of the 10 parametric filters.
- **Oscilloscope**: Real-time time-domain waveform tracking.
- **Waterfall Spectrogram & Goniometer Vector Scope**: Analyze stereo phase correlation, frequency energy distribution, and phase alignment.
- **VU Meters**: High-precision Peak, RMS, and LUFS program loudness indicators.

#### 4. Parametric 10-Band Equalizer & Bass Engine
- **10-Band Parametric EQ**: Fine-tune frequencies from 31Hz to 16kHz with adjustable Q-factors and biquad filter modes.
- **Harmonics Synthesizer**: Psychoacoustic mid-bass exciter and subharmonic frequency synthesizer adds deep, clean low-end that you can feel, even on laptop speakers.
- **Limiter & Saturator**: Prevent clipping distortion with a fast-acting look-ahead safety limiter.

#### 5. Preset Marketplace & Settings Backup
Save your tunings and export them as JSON configuration files. Generate base64 share codes to send individual presets to friends, or import shared configs with a single click. Full settings backups keep your profiles safe.

#### 6. Developer Mode Panel
Access hidden metrics in real-time:
- DSP CPU processing load & heap memory usage metrics.
- Active media count, AudioContext state, and sample rate.
- Estimated physical DSP latency.

---

### Technical Architecture & Performance
- **MV3 Compliant**: Completely compliant with Manifest V3 permissions and security guidelines.
- **100% Offline & Private**: All AI evaluations and DSP operations occur locally on your machine. No telemetry, audio data, or browsing history is ever uploaded.
- **Ultra-Low Latency**: Processing overhead is less than 3ms, preventing synchronization drift during high-framerate videos and games.

---

### Installation & Developer Run instructions
1. Download the extension source files.
2. Open Chrome and navigate to `chrome://extensions/`.
3. Enable **Developer Mode** (toggle switch in the top-right corner).
4. Click **Load unpacked** and select the extension build folder (`dist`).
5. Open your favorite streaming tab, launch the popup, and forge your sound!
