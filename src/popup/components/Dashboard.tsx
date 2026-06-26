import React, { useState, useEffect } from 'react';
import { useStore } from '../store/useStore';
import {
  Power,
  Cpu,
  Headphones,
  Laptop,
  Speaker,
  Music,
  Sparkles,
  Flame,
  Tv,
  Mic,
  Gamepad2,
  CheckCircle2,
  ShieldAlert,
  ChevronRight,
  Fingerprint
} from 'lucide-react';

const Dashboard: React.FC = () => {
  const {
    audioState,
    setAudioState,
    setListeningMode,
    setDeviceType,
    toggleSmartImprove,
    toggleDialogueEnhancer,
    fixAudioQualityAutomatically,
    activeTabDomain,
    telemetry,
    toggleAutoSwitchProfiles,
    autoSwitchProfiles,
    setAbCompareMode,
    setDialogueStrength,
    setAdaptiveEngineEnabled,
    savePersonalProfile,
    soundDna,
    recommendations,
    applyRecommendation,
    dismissRecommendation
  } = useStore();

  const [hoveredMode, setHoveredMode] = useState<string | null>(null);

  // Setup Wizard States
  const [wizardStep, setWizardStep] = useState<1 | 2>(1);
  const [calibrationIdx, setCalibrationIdx] = useState(0);
  const [wizardAnswers, setWizardAnswers] = useState<Record<number, 'a' | 'b'>>({});
  const [wizardDevice, setWizardDevice] = useState<string>('none');
  const [currentSelectedOption, setCurrentSelectedOption] = useState<'none' | 'a' | 'b'>('none');

  const calibrationQuestions = [
    { title: "Bass Depth", desc: "Select which low-end profile you prefer.", optADesc: "Natural, tighter, studio-style bass response.", optBDesc: "Deconstructs and amplifies deep, warm cinematic bass." },
    { title: "Treble Detail", desc: "Choose the high-frequency presentation.", optADesc: "Smooth, relaxed highs for fatigue-free listening.", optBDesc: "Crisp, detailed highs that expose subtle textures." },
    { title: "Stereo Width", desc: "Determine your soundstage wideness.", optADesc: "Focused center image with tight, cohesive panning.", optBDesc: "Wide, expansive, dimensional 3D soundstage." },
    { title: "Midrange Tone", desc: "How should voices and instruments feel?", optADesc: "Transparent, neutral, and highly realistic mids.", optBDesc: "Warm, thick, analogue-style acoustic resonance." },
    { title: "Dialogue Presence", desc: "Select how speech stands out.", optADesc: "Standard vocal balance blended with the background.", optBDesc: "Adaptive voice booster that lifts speech presence." },
    { title: "Sub-Bass Slam", desc: "Choose sub-bass rumbles presentation.", optADesc: "Controlled sub-bass that stays within driver limits.", optBDesc: "Extended sub-bass depth that vibrates and rumbles." },
    { title: "Treble Comfort", desc: "How should sharp transients sound?", optADesc: "Soft, rolled-off, forgiving sibilant range.", optBDesc: "Bright, airy, transparent high-frequency extension." },
    { title: "Ambient Space", desc: "Select your preferred spatial wetness.", optADesc: "Dry, direct signal with zero room coloration.", optBDesc: "Immersive virtual room with rich spatial reflections." },
    { title: "Stereo Separation", desc: "Choose stereo channel separation level.", optADesc: "Cohesive stereo field with solid center.", optBDesc: "High-contrast left/right panning separation." },
    { title: "Dynamic Range", desc: "How should volume spikes be handled?", optADesc: "Natural dynamics with full transient dynamics.", optBDesc: "Auto-leveled consistency that squashes harsh spikes." }
  ];

  const listenToWizardOption = (option: 'a' | 'b') => {
    setCurrentSelectedOption(option);
    if (option === 'a') {
      setAbCompareMode('a');
    } else {
      setAbCompareMode('b');
      const idx = calibrationIdx;
      const baseState = { ...audioState };
      if (idx === 0) {
        setAudioState({
          bass: { ...baseState.bass, subBassBoost: 6.5, bassEnhance: 4.0 },
          equalizer: baseState.equalizer.map(b => ({ ...b, gain: 0 }))
        });
      } else if (idx === 1) {
        setAudioState({
          equalizer: baseState.equalizer.map((b, i) => i >= 7 ? { ...b, gain: 4.0 } : { ...b, gain: 0 })
        });
      } else if (idx === 2) {
        setAudioState({
          spatial: { ...baseState.spatial, width: 1.8 }
        });
      } else if (idx === 3) {
        setAudioState({
          equalizer: baseState.equalizer.map((b, i) => i === 1 || i === 2 ? { ...b, gain: 3.5 } : { ...b, gain: 0 })
        });
      } else if (idx === 4) {
        setAudioState({
          dialogueEnhancer: true,
          dialogueStrength: 'strong'
        });
      } else if (idx === 5) {
        setAudioState({
          bass: { ...baseState.bass, subBassBoost: 8.0 }
        });
      } else if (idx === 6) {
        setAudioState({
          equalizer: baseState.equalizer.map((b, i) => i >= 8 ? { ...b, gain: 3.5 } : { ...b, gain: 0 })
        });
      } else if (idx === 7) {
        setAudioState({
          spatial: { ...baseState.spatial, depth: 35 }
        });
      } else if (idx === 8) {
        setAudioState({
          spatial: { ...baseState.spatial, width: 2.0 }
        });
      } else if (idx === 9) {
        setAudioState({
          limiter: { ...baseState.limiter, enabled: true, threshold: -7.0 }
        });
      }
    }
  };

  const handleWizardAnswer = (option: 'a' | 'b') => {
    const updatedAnswers = { ...wizardAnswers, [calibrationIdx]: option };
    setWizardAnswers(updatedAnswers);

    // Reset comparisons and clean parameters
    setAbCompareMode('none');
    setCurrentSelectedOption('none');
    setListeningMode('none');

    if (calibrationIdx < 9) {
      setCalibrationIdx(calibrationIdx + 1);
    } else {
      // Calculate calibration offsets based on preferences selected
      const bassBoost = (updatedAnswers[0] === 'b' ? 1.0 : 0) + (updatedAnswers[5] === 'b' ? 1.5 : 0);
      const warmthBoost = (updatedAnswers[3] === 'b' ? 1.2 : 0) + (updatedAnswers[9] === 'b' ? 0.5 : 0);
      const trebleBoost = (updatedAnswers[1] === 'b' ? 1.2 : 0) + (updatedAnswers[6] === 'b' ? 1.2 : 0);
      const widthBoost = (updatedAnswers[2] === 'b' ? 0.15 : 0) + (updatedAnswers[8] === 'b' ? 0.15 : 0);
      const dialogueBoost = (updatedAnswers[4] === 'b' ? 1.5 : 0) + (updatedAnswers[6] === 'b' ? 0.5 : 0);

      savePersonalProfile({
        completed: true,
        deviceType: wizardDevice as any,
        bassBoost,
        warmthBoost,
        trebleBoost,
        widthBoost,
        dialogueBoost,
        answers: updatedAnswers
      });
    }
  };

  // Blind Test States
  const [isBlindActive, setIsBlindActive] = useState(false);
  const [blindXIsB, setBlindXIsB] = useState(false);
  const [currentListeningOption, setCurrentListeningOption] = useState<'none' | 'x' | 'y'>('none');
  const [blindReveal, setBlindReveal] = useState<string | null>(null);
  const [blindStats, setBlindStats] = useState(() => {
    try {
      const stored = localStorage.getItem('bf_blind_test_stats');
      return stored ? JSON.parse(stored) : { bfVotes: 0, origVotes: 0 };
    } catch {
      return { bfVotes: 0, origVotes: 0 };
    }
  });

  const startBlindTest = () => {
    const xIsB = Math.random() < 0.5;
    setBlindXIsB(xIsB);
    setIsBlindActive(true);
    setCurrentListeningOption('none');
    setBlindReveal(null);
    setAbCompareMode('none'); // Reset manual comparison mode
  };

  const selectBlindOption = (option: 'x' | 'y') => {
    setCurrentListeningOption(option);
    // If xIsB: x -> 'b' (BassForge), y -> 'a' (Original)
    // If !xIsB: x -> 'a' (Original), y -> 'b' (BassForge)
    const targetMode = option === 'x'
      ? (blindXIsB ? 'b' : 'a')
      : (blindXIsB ? 'a' : 'b');
    setAbCompareMode(targetMode);
  };

  const castBlindVote = (preferredOption: 'x' | 'y') => {
    if (currentListeningOption === 'none') {
      alert("Please listen to both Option X and Option Y first!");
      return;
    }

    // Which one was the preferred one?
    const votedBF = preferredOption === 'x' ? blindXIsB : !blindXIsB;

    const updatedStats = {
      bfVotes: blindStats.bfVotes + (votedBF ? 1 : 0),
      origVotes: blindStats.origVotes + (votedBF ? 0 : 1)
    };

    setBlindStats(updatedStats);
    localStorage.setItem('bf_blind_test_stats', JSON.stringify(updatedStats));

    const optionXType = blindXIsB ? "BassForge X (Volume-Matched)" : "Original Audio";
    const optionYType = blindXIsB ? "Original Audio" : "BassForge X (Volume-Matched)";

    setBlindReveal(
      `You preferred Option ${preferredOption.toUpperCase()}! Option X was ${optionXType}. Option Y was ${optionYType}. ${votedBF ? "🎉 You chose BassForge X!" : "Original Audio was selected."
      }`
    );
  };

  // Preference Tip Banner states & tracking (Phase 6)
  const [prefTip, setPrefTip] = useState<string | null>(null);
  const [prefAction, setPrefAction] = useState<(() => void) | null>(null);

  useEffect(() => {
    // 1. Bass boost tracking
    const bassVal = audioState.bass.subBassBoost;
    if (bassVal >= 6.0) {
      let count = Number(localStorage.getItem('bf_bass_boost_custom_count') || '0');
      count++;
      localStorage.setItem('bf_bass_boost_custom_count', count.toString());
      if (count >= 4 && !localStorage.getItem('bf_bass_boost_tip_dismissed')) {
        setPrefTip("We noticed you prefer rich low-ends. Adjust the bass bias in your Personal Sound Profile?");
        setPrefAction(() => () => {
          setWizardStep(2);
          setCalibrationIdx(0);
          setAudioState({ personalProfile: { completed: false } as any });
          localStorage.setItem('bf_bass_boost_tip_dismissed', 'true');
          setPrefTip(null);
        });
      }
    }

    // 2. Reference mode tracking
    if (audioState.listeningMode === 'none') {
      let count = Number(localStorage.getItem('bf_ref_mode_custom_count') || '0');
      count++;
      localStorage.setItem('bf_ref_mode_custom_count', count.toString());
      if (count >= 5 && !localStorage.getItem('bf_ref_mode_tip_dismissed') && localStorage.getItem('bf_default_preset') !== 'reference') {
        setPrefTip("Reference Mode is your go-to preset. Make it your default start mode?");
        setPrefAction(() => () => {
          localStorage.setItem('bf_default_preset', 'reference');
          localStorage.setItem('bf_ref_mode_tip_dismissed', 'true');
          setPrefTip(null);
          alert("Reference Mode set as default start mode!");
        });
      }
    }
  }, [audioState.bass.subBassBoost, audioState.listeningMode]);

  // Onboarding Device Cards
  const onboardingDevices = [
    { id: 'earbuds', name: 'In-Ear Earbuds', desc: 'Adds deep sub-bass warmth & trims sibilance fatigue.', icon: Sparkles },
    { id: 'headset', name: 'Gaming Headset', desc: 'Enhances soundstage spatialization & footstep details.', icon: Headphones },
    { id: 'studio', name: 'Studio Headphones / Monitors', desc: 'Reference-quality flat, uncolored frequency response.', icon: Music },
    { id: 'laptop', name: 'Laptop Speakers', desc: 'Cuts boxy buzz, highlights vocal dialogue presence.', icon: Laptop },
    { id: 'speaker', name: 'Bluetooth Speaker', desc: 'Optimizes mid-bass punch & open high-frequency air.', icon: Speaker }
  ] as const;

  // Listening Modes Configuration
  const listeningModes = [
    { id: 'none', name: 'Reference', desc: 'Flat, transparent & safe', icon: CheckCircle2 },
    { id: 'music', name: 'Pure Music', desc: 'Balanced hi-fi clarity', icon: Music },
    { id: 'cinema', name: 'Cinema Mode', desc: 'Immersive surround rumble', icon: Tv },
    { id: 'voice', name: 'Voice Clear', desc: 'Crisp speech & podcasts', icon: Mic },
    { id: 'gaming', name: 'Gaming 3D', desc: 'Precision sound localization', icon: Gamepad2 },
    { id: 'bass', name: 'Bass Boost', desc: 'Maximum tight low-end slam', icon: Flame }
  ] as const;

  // Onboarding Device Cards
  const wizardDevices = [
    { id: 'wired-earbuds', name: 'Wired Earbuds', desc: 'Adds warm bass & trims sibilance fatigue.', icon: Sparkles },
    { id: 'wireless-earbuds', name: 'Wireless Earbuds', desc: 'Trims sibilant Bluetooth compression.', icon: Headphones },
    { id: 'gaming-headset', name: 'Gaming Headset', desc: 'Elevates precision spatial soundstage width.', icon: Gamepad2 },
    { id: 'closed-headphones', name: 'Closed Headphones', desc: 'Reference flat response + sub-bass boost.', icon: Headphones },
    { id: 'open-headphones', name: 'Open Headphones', desc: 'Highlights open high-frequency air details.', icon: Music },
    { id: 'laptop-speakers', name: 'Laptop Speakers', desc: 'Cuts boxy buzz, highlights vocal presence.', icon: Laptop },
    { id: 'bluetooth-speaker', name: 'Bluetooth Speaker', desc: 'Optimizes mid-bass punch & treble air.', icon: Speaker }
  ] as const;

  // 1. ONBOARDING SCREEN & WIZARD
  if (!audioState.personalProfile || !audioState.personalProfile.completed) {
    if (wizardStep === 1) {
      return (
        <div className="flex flex-col h-full justify-between py-2">
          <div>
            <span className="text-[9px] font-mono tracking-widest text-gold-500 uppercase block mb-1">
              PERSONAL CALIBRATION — STEP 1 OF 2
            </span>
            <h2 className="text-base font-bold tracking-wide text-white font-sans">Select Playback Device</h2>
            <p className="text-[11px] text-slate-400 font-sans mt-0.5 leading-normal">
              BassForge X calibrates its real-time DSP engine to optimize response for your playback hardware.
            </p>
          </div>

          <div className="flex-1 my-4 space-y-1.5 overflow-y-auto pr-1">
            {wizardDevices.map((device) => {
              const Icon = device.icon;
              return (
                <button
                  key={device.id}
                  onClick={() => {
                    setWizardDevice(device.id);
                    setWizardStep(2);
                  }}
                  className="w-full text-left p-2.5 rounded-xl bg-obsidian-900/40 border border-obsidian-800/40 hover:border-gold-500/40 hover:bg-obsidian-850/60 transition-all flex items-center justify-between group cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-obsidian-950 flex items-center justify-center border border-obsidian-800 group-hover:border-gold-500/20 group-hover:bg-gold-500/5 transition-all">
                      <Icon className="w-4 h-4 text-slate-400 group-hover:text-gold-500 transition-all" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-slate-200 group-hover:text-white transition-all">{device.name}</h4>
                      <p className="text-[9px] text-slate-500 leading-normal mt-0.5">{device.desc}</p>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-600 group-hover:text-gold-500 transform group-hover:translate-x-0.5 transition-all" />
                </button>
              );
            })}
          </div>

          <div className="text-[9px] text-slate-500 text-center font-mono">
            You can recalibrate your playback device at any time from the dashboard.
          </div>
        </div>
      );
    } else {
      // Step 2: Listening Calibration questions
      return (
        <div className="flex flex-col h-full justify-between py-2">
          <div>
            <div className="flex justify-between items-center mb-1">
              <span className="text-[9px] font-mono tracking-widest text-gold-500 uppercase block">
                PERSONAL CALIBRATION — STEP 2 OF 2
              </span>
              <span className="text-[9px] font-mono text-slate-400 font-bold bg-obsidian-950 px-2 py-0.5 rounded border border-obsidian-800/60">
                TEST {calibrationIdx + 1} / 10
              </span>
            </div>
            <h2 className="text-sm font-bold text-white tracking-wide font-sans">
              {calibrationQuestions[calibrationIdx].title} Test
            </h2>
            <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">
              {calibrationQuestions[calibrationIdx].desc} Select Option A and B to hear the difference.
            </p>

            <div className="w-full bg-obsidian-950 rounded-full h-1 mt-3 overflow-hidden">
              <div
                className="bg-gold-500 h-1 transition-all duration-300"
                style={{ width: `${(calibrationIdx + 1) * 10}%` }}
              />
            </div>
          </div>

          <div className="flex-1 my-4 flex flex-col justify-center gap-3">
            {/* Comparison Cards */}
            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => listenToWizardOption('a')}
                className={`p-3 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-1.5 min-h-[90px] ${currentSelectedOption === 'a'
                  ? 'bg-red-500/10 border-red-500/50 text-red-400 shadow-md scale-[1.02]'
                  : 'bg-obsidian-900/40 border-obsidian-800/40 hover:border-slate-700 text-slate-400 hover:text-slate-200'
                  }`}
              >
                <span className="text-[10px] font-mono font-black uppercase tracking-wider">Option A</span>
                <p className="text-[9px] opacity-80 leading-normal">{calibrationQuestions[calibrationIdx].optADesc}</p>
              </button>

              <button
                onClick={() => listenToWizardOption('b')}
                className={`p-3 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-1.5 min-h-[90px] ${currentSelectedOption === 'b'
                  ? 'bg-emerald-500/10 border-emerald-500/50 text-emerald-400 shadow-md scale-[1.02]'
                  : 'bg-obsidian-900/40 border-obsidian-800/40 hover:border-slate-700 text-slate-400 hover:text-slate-200'
                  }`}
              >
                <span className="text-[10px] font-mono font-black uppercase tracking-wider">Option B</span>
                <p className="text-[9px] opacity-80 leading-normal">{calibrationQuestions[calibrationIdx].optBDesc}</p>
              </button>
            </div>

            <div className="text-[10px] text-slate-500 italic text-center px-4 leading-normal bg-obsidian-950/20 py-2 rounded-lg border border-obsidian-800/20">
              💡 Tip: Play any music, video, or podcast in the background to hear the volume-matched differences immediately.
            </div>
          </div>

          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-3">
              <button
                disabled={currentSelectedOption === 'none'}
                onClick={() => handleWizardAnswer('a')}
                className="py-2 rounded-xl font-sans text-xs font-bold bg-obsidian-950 border border-obsidian-800 hover:border-slate-600 text-slate-300 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-obsidian-900 transition-all cursor-pointer"
              >
                I Prefer Option A
              </button>
              <button
                disabled={currentSelectedOption === 'none'}
                onClick={() => handleWizardAnswer('b')}
                className="py-2 rounded-xl font-sans text-xs font-bold bg-gold-500 text-obsidian-950 hover:bg-gold-400 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer shadow-md"
              >
                I Prefer Option B
              </button>
            </div>

            <div className="flex justify-between items-center px-1">
              {calibrationIdx > 0 ? (
                <button
                  onClick={() => {
                    setCalibrationIdx(calibrationIdx - 1);
                    setAbCompareMode('none');
                    setCurrentSelectedOption('none');
                  }}
                  className="text-[9px] font-mono text-slate-500 hover:text-slate-400 transition-all cursor-pointer"
                >
                  ← GO BACK
                </button>
              ) : (
                <button
                  onClick={() => {
                    setWizardStep(1);
                    setAbCompareMode('none');
                    setCurrentSelectedOption('none');
                  }}
                  className="text-[9px] font-mono text-slate-500 hover:text-slate-400 transition-all cursor-pointer"
                >
                  ← CHANGE DEVICE
                </button>
              )}

              <button
                onClick={() => {
                  setAbCompareMode('none');
                  setCurrentSelectedOption('none');
                  savePersonalProfile({
                    completed: true,
                    deviceType: wizardDevice as any,
                    bassBoost: 0,
                    warmthBoost: 0,
                    trebleBoost: 0,
                    widthBoost: 0,
                    dialogueBoost: 0,
                    answers: {}
                  });
                }}
                className="text-[9px] font-mono text-slate-600 hover:text-slate-500 transition-all cursor-pointer"
              >
                SKIP CALIBRATION
              </button>
            </div>
          </div>
        </div>
      );
    }
  }

  // 2. DASHBOARD VIEW (ONBOARDING COMPLETED)
  const activeMode = listeningModes.find((m) => m.id === audioState.listeningMode);

  // Parse health checks and filter out silence
  const rawRecs = telemetry.audioQualityRecommendations || [];
  const activeWarnings = rawRecs.filter(r => r !== "No active signal detected.");
  const hasHealthAlerts = activeWarnings.length > 0;
  const qualityScore = telemetry.audioQualityScore !== undefined ? telemetry.audioQualityScore : 100;

  return (
    <div className="flex flex-col h-full gap-3.5 overflow-y-auto pr-1">
      {/* HEADER BLOCK */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold tracking-wide text-white font-sans">SOUND DASHBOARD</h2>
          <p className="text-[11px] text-slate-400 font-sans">Outcome-focused audio control center</p>
        </div>

        {/* Global DSP Bypass Button */}
        <button
          onClick={() => setAudioState({ enabled: !audioState.enabled })}
          className={`px-3 py-1.5 rounded-lg flex items-center gap-2 border text-xs font-bold transition-all cursor-pointer ${audioState.enabled
            ? 'bg-gold-500/10 border-gold-500/30 text-gold-400 shadow-md'
            : 'bg-obsidian-900 border-transparent text-slate-500 hover:bg-obsidian-850'
            }`}
        >
          <Power className="w-3.5 h-3.5" />
          <span>{audioState.enabled ? 'DSP ACTIVE' : 'DSP BYPASSED'}</span>
        </button>
      </div>

      {/* TRANSPARENCY CONSOLE (Phase 4) */}
      <div className="bg-obsidian-950/60 border border-obsidian-800/40 rounded-xl p-3.5 space-y-2">
        <div className="flex justify-between items-center border-b border-obsidian-800/40 pb-1.5">
          <span className="text-[9px] font-mono tracking-widest text-slate-400 uppercase font-black">
            Transparency & Routing Console
          </span>
          <div className="flex items-center gap-1.5">
            <span className="text-[8px] font-mono text-slate-500 uppercase">Adaptive Engine</span>
            <button
              onClick={() => setAdaptiveEngineEnabled(audioState.adaptiveEngineEnabled === false ? true : false)}
              className={`w-6 h-3 rounded-full p-[1px] transition-colors cursor-pointer ${audioState.adaptiveEngineEnabled !== false ? 'bg-gold-500' : 'bg-obsidian-900 border border-obsidian-800'
                }`}
            >
              <div className={`w-2.5 h-2.5 rounded-full bg-obsidian-950 transition-all transform ${audioState.adaptiveEngineEnabled !== false ? 'translate-x-3' : 'translate-x-0'
                }`} />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-[10px] font-mono text-slate-300">
          <div className="flex justify-between items-center border-b border-obsidian-900/40 pb-1">
            <span className="text-slate-500">Audio Source:</span>
            <span className="text-slate-200 font-bold truncate max-w-[120px]">
              {telemetry.debugMediaElementsCount ? `${activeTabDomain || 'Browser Tab'} (${telemetry.debugMediaElementsCount} stream${telemetry.debugMediaElementsCount > 1 ? 's' : ''})` : 'No Active Source'}
            </span>
          </div>

          <div className="flex justify-between items-center border-b border-obsidian-900/40 pb-1">
            <span className="text-slate-500">Device Target:</span>
            <span className="text-slate-200 font-bold uppercase truncate max-w-[120px]">
              {wizardDevices.find(d => d.id === audioState.deviceType)?.name || 'Studio Monitors'}
            </span>
          </div>

          <div className="flex justify-between items-center border-b border-obsidian-900/40 pb-1">
            <span className="text-slate-500">DSP Status:</span>
            <span className={`font-black ${!audioState.enabled
              ? 'text-red-400'
              : audioState.abCompareMode === 'a'
                ? 'text-yellow-500'
                : 'text-emerald-450'
              }`}>
              {!audioState.enabled
                ? 'BYPASSED'
                : audioState.abCompareMode === 'a'
                  ? 'COMPARE (A)'
                  : audioState.abCompareMode === 'b'
                    ? 'COMPARE (B)'
                    : 'ACTIVE ROUTING'}
            </span>
          </div>

          <div className="flex justify-between items-center border-b border-obsidian-900/40 pb-1">
            <span className="text-slate-500">Listening Mode:</span>
            <span className="text-gold-500 font-bold uppercase">
              {listeningModes.find(m => m.id === audioState.listeningMode)?.name || 'Reference'}
            </span>
          </div>

          <div className="flex justify-between items-center border-b border-obsidian-900/40 pb-1">
            <span className="text-slate-500">Dialogue Enhancer:</span>
            <span className={`font-bold ${audioState.dialogueEnhancer ? 'text-gold-500' : 'text-slate-500'}`}>
              {audioState.dialogueEnhancer ? `ON (${audioState.dialogueStrength || 'balanced'})` : 'OFF'}
            </span>
          </div>

          <div className="flex justify-between items-center border-b border-obsidian-900/40 pb-1">
            <span className="text-slate-500">Personal Profile:</span>
            <span className={`font-bold ${audioState.personalProfile?.completed ? 'text-emerald-450' : 'text-slate-500'}`}>
              {audioState.personalProfile?.completed ? 'CALIBRATED' : 'UNCONFIGURED'}
            </span>
          </div>
        </div>

        {/* Live adaptive parameters display */}
        {audioState.adaptiveEngineEnabled !== false && audioState.enabled && telemetry.debugMediaElementsCount ? (
          <div className="pt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-[8px] font-mono text-slate-500 border-t border-obsidian-900/40">
            <span>Adaptive Gain: <strong className="text-slate-400">{telemetry.dspPreGain !== undefined ? `${(telemetry.dspPreGain - audioState.preGain).toFixed(1)} dB` : '0.0 dB'}</strong></span>
            <span>Spatial Width: <strong className="text-slate-400">{telemetry.dspSpatialWidth !== undefined ? `${telemetry.dspSpatialWidth.toFixed(2)}x` : '1.00x'}</strong></span>
            <span>Speech Target: <strong className="text-slate-400">{telemetry.classification ? telemetry.classification.toUpperCase() : 'FLAT'}</strong></span>
          </div>
        ) : null}
      </div>

      {prefTip && (
        <div className="bg-gold-500/10 border border-gold-500/30 rounded-xl p-3 flex justify-between items-center text-[10px] text-slate-300">
          <p className="flex-1 leading-normal font-sans pr-2">
            💡 <strong>Smart Tip:</strong> {prefTip}
          </p>
          <div className="flex gap-2">
            <button
              onClick={prefAction || undefined}
              className="bg-gold-500 text-obsidian-950 px-2 py-1 rounded font-bold hover:bg-gold-400 transition-all cursor-pointer font-mono text-[9px]"
            >
              ACCEPT
            </button>
            <button
              onClick={() => {
                localStorage.setItem('bf_bass_boost_tip_dismissed', 'true');
                localStorage.setItem('bf_ref_mode_tip_dismissed', 'true');
                setPrefTip(null);
              }}
              className="bg-obsidian-950 border border-obsidian-800 text-slate-500 px-2 py-1 rounded hover:text-slate-400 transition-all cursor-pointer font-mono text-[9px]"
            >
              DISMISS
            </button>
          </div>
        </div>
      )}

      {/* SMART IMPROVE AUDIO ACTION BAR (Phase 1) */}
      <button
        onClick={toggleSmartImprove}
        className={`w-full text-left p-4 rounded-xl border flex items-center justify-between transition-all duration-300 relative overflow-hidden group cursor-pointer ${audioState.smartImproveActive
          ? 'bg-gradient-to-r from-gold-950/40 to-obsidian-950/60 border-gold-500/50 shadow-[0_0_15px_rgba(212,175,55,0.08)]'
          : 'bg-obsidian-900/40 border-obsidian-800/40 hover:border-gold-500/20 hover:bg-obsidian-850/40'
          }`}
      >
        <div className="flex items-center gap-3.5 relative z-10">
          <div className={`w-8 h-8 rounded-xl flex items-center justify-center border transition-all ${audioState.smartImproveActive
            ? 'bg-gold-500 border-gold-400 text-obsidian-950 shadow-[0_0_15px_rgba(212,175,55,0.35)] animate-pulse'
            : 'bg-obsidian-950 border-obsidian-800 text-slate-400 group-hover:border-gold-500/20'
            }`}>
            <Cpu className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs font-bold text-slate-200 group-hover:text-white flex items-center gap-1.5 transition-all">
              Smart Improve Audio
              {audioState.smartImproveActive && (
                <span className="bg-gold-500 text-obsidian-950 text-[8px] font-mono font-black uppercase px-1.5 py-0.5 rounded leading-none">
                  AI ACTIVE
                </span>
              )}
            </h3>
            <p className="text-[10px] text-slate-500 leading-normal mt-0.8">
              Instantly increases clarity, limits digital clipping peaks, and widens the soundstage.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 relative z-10">
          <span className={`text-[10px] font-mono font-bold uppercase transition-all ${audioState.smartImproveActive ? 'text-gold-500' : 'text-slate-500'
            }`}>
            {audioState.smartImproveActive ? 'ENABLED' : 'DISABLED'}
          </span>
          <div className={`w-9 h-5 rounded-full p-0.5 transition-colors relative ${audioState.smartImproveActive ? 'bg-gold-500' : 'bg-obsidian-950 border border-obsidian-800'
            }`}>
            <div className={`w-4 h-4 rounded-full bg-obsidian-950 transition-all transform ${audioState.smartImproveActive ? 'translate-x-4' : 'translate-x-0'
              }`} />
          </div>
        </div>
      </button>

      {/* SOUND DNA PROFILE SUMMARY CARD */}
      <div className="glass-panel p-3.5 rounded-xl border border-obsidian-800/30 flex flex-col gap-2.5">
        <div className="flex justify-between items-center">
          <div className="flex items-center gap-1.5">
            <Fingerprint className="w-4 h-4 text-gold-500 animate-pulse" />
            <h3 className="text-xs font-bold text-slate-200 uppercase tracking-wide">Sound DNA Adaptive Engine</h3>
          </div>
          <span className="text-[9px] font-mono text-slate-500 bg-obsidian-950 px-2 py-0.5 rounded border border-obsidian-900">
            CONFIDENCE: <strong className="text-gold-500">{soundDna.confidence}%</strong>
          </span>
        </div>

        {/* Small habits readout */}
        <div className="flex justify-between text-[10px] text-slate-450 font-mono">
          <span>Active Learning:</span>
          <div className="flex gap-2">
            <span>Music: {soundDna.listeningHabits.musicMinutes}m</span>
            <span>•</span>
            <span>Movies: {soundDna.listeningHabits.movieMinutes}m</span>
            <span>•</span>
            <span>Gaming: {soundDna.listeningHabits.gamingMinutes}m</span>
            <span>•</span>
            <span>Podcast: {soundDna.listeningHabits.podcastMinutes}m</span>
          </div>
        </div>

        {/* Inline Suggestion trigger */}
        {recommendations.filter(r => !r.applied && !r.dismissed).length > 0 && (
          <div className="bg-gold-500/5 border border-gold-500/20 rounded-lg p-2 flex justify-between items-center text-[10px]">
            <span className="text-slate-350 leading-normal truncate pr-2 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-gold-500 animate-ping" />
              <strong>Suggestion:</strong> {recommendations.filter(r => !r.applied && !r.dismissed)[0].text}
            </span>
            <div className="flex gap-1.5 flex-shrink-0">
              <button
                onClick={() => dismissRecommendation(recommendations.filter(r => !r.applied && !r.dismissed)[0].id)}
                className="bg-obsidian-950 border border-obsidian-800 text-slate-500 px-2 py-0.5 rounded hover:text-slate-400 text-[9px] font-bold cursor-pointer"
              >
                Dismiss
              </button>
              <button
                onClick={() => applyRecommendation(recommendations.filter(r => !r.applied && !r.dismissed)[0].id)}
                className="bg-gold-500 text-obsidian-950 px-2.5 py-0.5 rounded hover:bg-gold-450 text-[9px] font-bold cursor-pointer"
              >
                Apply
              </button>
            </div>
          </div>
        )}
      </div>

      {/* A/B COMPARE & BLIND TEST CONSOLE */}
      <div className="bg-obsidian-900/40 border border-obsidian-800/40 rounded-xl p-3.5 space-y-3.5">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
              <span>A/B Compare Console</span>
              {audioState.abCompareMode && audioState.abCompareMode !== 'none' && (
                <span className="bg-gold-500 text-obsidian-950 text-[8px] font-mono font-black uppercase px-1.5 py-0.5 rounded leading-none">
                  COMPARING
                </span>
              )}
            </h3>
            <p className="text-[10px] text-slate-500 leading-normal mt-0.5">
              Verify audio improvements objectively without loudness bias.
            </p>
          </div>

          {audioState.abCompareMode && audioState.abCompareMode !== 'none' && (
            <button
              onClick={() => {
                setAbCompareMode('none');
                setIsBlindActive(false);
              }}
              className="bg-obsidian-950 hover:bg-obsidian-850 text-gold-500 hover:text-gold-400 border border-gold-500/20 text-[9px] font-mono font-bold px-2 py-1 rounded transition-all cursor-pointer"
            >
              EXIT COMPARE
            </button>
          )}
        </div>

        <div className="grid grid-cols-3 gap-2">
          <button
            onClick={() => {
              setAbCompareMode('a');
              setIsBlindActive(false);
            }}
            className={`p-2 rounded-lg border text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-1 ${audioState.abCompareMode === 'a' && !isBlindActive
              ? 'bg-red-500/10 border-red-500/40 text-red-400 font-bold shadow-md'
              : 'bg-obsidian-950/40 border-transparent hover:bg-obsidian-850/60 text-slate-400 hover:text-slate-200'
              }`}
          >
            <span className="text-[10px] font-mono font-black">MODE A</span>
            <span className="text-[8px] text-slate-500">Original (Bypass)</span>
          </button>

          <button
            onClick={() => {
              setAbCompareMode('b');
              setIsBlindActive(false);
            }}
            className={`p-2 rounded-lg border text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-1 ${audioState.abCompareMode === 'b' && !isBlindActive
              ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-400 font-bold shadow-md'
              : 'bg-obsidian-950/40 border-transparent hover:bg-obsidian-850/60 text-slate-400 hover:text-slate-200'
              }`}
          >
            <span className="text-[10px] font-mono font-black">MODE B</span>
            <span className="text-[8px] text-slate-500">BassForge (Compensated)</span>
          </button>

          <button
            onClick={() => {
              startBlindTest();
            }}
            className={`p-2 rounded-lg border text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-1 ${isBlindActive
              ? 'bg-gold-500/10 border-gold-500/40 text-gold-400 font-bold shadow-md'
              : 'bg-obsidian-950/40 border-transparent hover:bg-obsidian-850/60 text-slate-400 hover:text-slate-200'
              }`}
          >
            <span className="text-[10px] font-mono font-black">BLIND TEST</span>
            <span className="text-[8px] text-slate-500">Evaluate Objectively</span>
          </button>
        </div>

        {isBlindActive && (
          <div className="bg-obsidian-950/65 border border-obsidian-800/45 rounded-lg p-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[9px] font-mono text-gold-500 uppercase tracking-widest font-bold">Blind Test Active</span>
              <span className="text-[9px] font-mono text-slate-400">
                Score: {blindStats.bfVotes} BF / {blindStats.origVotes} Original
              </span>
            </div>

            <p className="text-[10px] text-slate-400 leading-normal">
              Listen to Option X and Option Y below. Select which sounds better to you.
            </p>

            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => selectBlindOption('x')}
                className={`py-2 rounded-md font-mono text-xs font-bold transition-all cursor-pointer ${currentListeningOption === 'x'
                  ? 'bg-gold-500 text-obsidian-950'
                  : 'bg-obsidian-900 border border-obsidian-800/40 text-slate-300 hover:bg-obsidian-850'
                  }`}
              >
                Listen to Option X
              </button>
              <button
                onClick={() => selectBlindOption('y')}
                className={`py-2 rounded-md font-mono text-xs font-bold transition-all cursor-pointer ${currentListeningOption === 'y'
                  ? 'bg-gold-500 text-obsidian-950'
                  : 'bg-obsidian-900 border border-obsidian-800/40 text-slate-300 hover:bg-obsidian-850'
                  }`}
              >
                Listen to Option Y
              </button>
            </div>

            <div className="flex gap-2 justify-center pt-1">
              <button
                onClick={() => castBlindVote('x')}
                className="bg-obsidian-900 border border-obsidian-800/40 hover:border-gold-500/20 text-slate-300 hover:text-white px-3 py-1.5 rounded text-[10px] font-bold transition-all cursor-pointer"
              >
                Option X is Better
              </button>
              <button
                onClick={() => castBlindVote('y')}
                className="bg-obsidian-900 border border-obsidian-800/40 hover:border-gold-500/20 text-slate-300 hover:text-white px-3 py-1.5 rounded text-[10px] font-bold transition-all cursor-pointer"
              >
                Option Y is Better
              </button>
            </div>

            {blindReveal && (
              <div className="text-center p-2 rounded bg-gold-500/10 border border-gold-500/20 text-[10px] space-y-1">
                <p className="font-bold text-white uppercase tracking-wider">Result Revealed!</p>
                <p className="text-slate-300 leading-normal">{blindReveal}</p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* SIMPLE LISTENING MODES */}
      <div className="space-y-2">
        <span className="text-[9px] font-mono tracking-widest text-slate-500 uppercase block font-bold">
          LISTENING MODES
        </span>
        <div className="grid grid-cols-3 gap-2">
          {listeningModes.map((mode) => {
            const Icon = mode.icon;
            const isSelected = audioState.listeningMode === mode.id || (mode.id === 'none' && (audioState.listeningMode === 'none' || !audioState.listeningMode));
            const isHovered = hoveredMode === mode.id;

            return (
              <button
                key={mode.id}
                onClick={() => setListeningMode(mode.id)}
                onMouseEnter={() => setHoveredMode(mode.id)}
                onMouseLeave={() => setHoveredMode(null)}
                className={`p-2.5 rounded-xl border flex flex-col items-center justify-between text-center transition-all cursor-pointer ${isSelected
                  ? 'bg-gold-500/10 border-gold-500/40 text-gold-400 font-bold shadow-md'
                  : 'bg-obsidian-900/40 border-transparent hover:bg-obsidian-850/60 text-slate-400 hover:text-slate-200'
                  }`}
              >
                <Icon className={`w-4.5 h-4.5 mb-1.5 transition-transform duration-200 ${isSelected ? 'text-gold-500 scale-110' : 'text-slate-500'
                  } ${isHovered ? 'scale-110' : ''}`} />
                <span className="text-[10px] block font-bold leading-tight w-full truncate">{mode.name}</span>
                <span className="text-[8px] text-slate-500 block leading-tight mt-0.5 w-full truncate">
                  {mode.desc}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* OUTCOME ENHANCERS ROW (Phase 3 & 4) */}
      <div className="grid grid-cols-2 gap-3.5">
        {/* Dialogue Enhancer */}
        <div
          className={`p-3.5 rounded-xl border flex flex-col justify-between transition-all group ${audioState.dialogueEnhancer
            ? 'bg-gold-500/5 border-gold-500/30'
            : 'bg-obsidian-900/40 border-obsidian-800/40 hover:border-gold-500/15'
            }`}
        >
          <div className="flex items-center justify-between w-full">
            <button
              onClick={toggleDialogueEnhancer}
              className="flex items-center gap-3 text-left focus:outline-none flex-1 cursor-pointer"
            >
              <div className={`w-8 h-8 rounded-lg flex items-center justify-center border transition-all ${audioState.dialogueEnhancer
                ? 'bg-gold-500/10 border-gold-500/20 text-gold-500'
                : 'bg-obsidian-950 border-obsidian-800 text-slate-500 group-hover:border-gold-500/20'
                }`}>
                <Mic className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-[11px] font-bold text-slate-200 group-hover:text-white transition-all">Dialogue Enhancer</h4>
                <p className="text-[9px] text-slate-500 leading-normal mt-0.5">Boost speech presence</p>
              </div>
            </button>
            <button
              onClick={toggleDialogueEnhancer}
              className={`w-7 h-4 rounded-full p-0.5 transition-colors relative cursor-pointer ${audioState.dialogueEnhancer ? 'bg-gold-500' : 'bg-obsidian-950 border border-obsidian-800'
                }`}
            >
              <div className={`w-3.5 h-3.5 rounded-full bg-obsidian-950 transition-all transform ${audioState.dialogueEnhancer ? 'translate-x-3' : 'translate-x-0'
                }`} />
            </button>
          </div>

          {audioState.dialogueEnhancer && (
            <div className="flex gap-1.5 mt-2.5 pt-2 border-t border-obsidian-800/40 w-full">
              {(['low', 'balanced', 'strong'] as const).map((strength) => (
                <button
                  key={strength}
                  onClick={() => setDialogueStrength(strength)}
                  className={`flex-1 py-1 rounded text-[8px] font-bold uppercase transition-all cursor-pointer ${(audioState.dialogueStrength || 'balanced') === strength
                    ? 'bg-gold-500 text-obsidian-950 shadow-sm'
                    : 'bg-obsidian-950 text-slate-500 border border-obsidian-800 hover:text-slate-300'
                    }`}
                >
                  {strength}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Playback Hardware Selector */}
        <div className="p-3.5 rounded-xl bg-obsidian-900/40 border border-obsidian-800/40 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-obsidian-950 border border-obsidian-800 flex items-center justify-center text-slate-500">
              <Headphones className="w-4 h-4" />
            </div>
            <div>
              <span className="text-[9px] font-mono text-slate-500 block uppercase">CALIBRATED DEVICE</span>
              <select
                value={audioState.deviceType}
                onChange={(e) => setDeviceType(e.target.value as any)}
                className="bg-transparent text-slate-200 text-xs font-bold focus:outline-none cursor-pointer mt-0.5 py-0.5"
              >
                <option value="wired-earbuds" className="bg-obsidian-950">Wired Earbuds</option>
                <option value="wireless-earbuds" className="bg-obsidian-950">Wireless Earbuds</option>
                <option value="gaming-headset" className="bg-obsidian-950">Gaming Headset</option>
                <option value="closed-headphones" className="bg-obsidian-950">Closed Headphones</option>
                <option value="open-headphones" className="bg-obsidian-950">Open Headphones</option>
                <option value="laptop-speakers" className="bg-obsidian-950">Laptop Speakers</option>
                <option value="bluetooth-speaker" className="bg-obsidian-950">Bluetooth Speaker</option>
                <option value="studio" className="bg-obsidian-950">Studio Monitors</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* AUDIO HEALTH CHECK & AUTO CORRECT (Phase 5) */}
      <div className="glass-panel p-4 rounded-xl border border-obsidian-800/30 flex items-center justify-between gap-4">
        {/* Score and status */}
        <div className="flex items-center gap-4">
          <div className="relative w-11 h-11 flex items-center justify-center rounded-full bg-obsidian-950 border border-obsidian-800 flex-shrink-0">
            <span className="text-xs font-mono font-bold text-gold-500">{qualityScore}</span>
            <span className="text-[7px] text-slate-500 absolute bottom-1.5">/100</span>
          </div>

          <div className="min-w-0">
            <span className="text-[9px] font-mono tracking-widest text-slate-500 uppercase block">
              AUDIO HEALTH MONITOR
            </span>
            {hasHealthAlerts ? (
              <div className="text-[10px] text-gold-500 font-bold truncate max-w-[320px] mt-0.5 flex items-center gap-1">
                <ShieldAlert className="w-3.5 h-3.5 flex-shrink-0" />
                <span>Issues found: {activeWarnings.slice(0, 2).join(', ')}</span>
              </div>
            ) : (
              <div className="text-[10px] text-emerald-500 font-medium truncate mt-0.5 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" />
                <span>Excellent Audio Quality. Sound response is balanced.</span>
              </div>
            )}
          </div>
        </div>

        {/* Corrective Action */}
        {hasHealthAlerts && (
          <button
            onClick={fixAudioQualityAutomatically}
            className="bg-gold-500 hover:bg-gold-400 text-obsidian-950 font-bold px-3 py-2 rounded-lg text-[10px] tracking-wider transition-all cursor-pointer flex-shrink-0 shadow-lg"
          >
            FIX AUTOMATICALLY
          </button>
        )}
      </div>

      {/* ACTIVE WEBSITE PROFILE BAR */}
      <div className="glass-panel px-3 py-2 rounded-xl border border-obsidian-800/30 flex justify-between items-center text-[10px]">
        <div className="flex items-center gap-3 text-slate-500">
          <span>Active Website: <strong className="text-slate-300 font-sans">{activeTabDomain || 'browser'}</strong></span>
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
          <span className="capitalize text-slate-400 font-mono text-[9px] bg-obsidian-950 px-1.5 py-0.5 rounded">
            {activeMode?.name} + {onboardingDevices.find(d => d.id === audioState.deviceType)?.name || 'Studio'}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="text-slate-500 uppercase tracking-widest text-[8px] font-mono">Auto Profiles</span>
          <button
            onClick={() => toggleAutoSwitchProfiles(!autoSwitchProfiles)}
            className={`w-6 h-3 rounded-full p-[1px] transition-colors cursor-pointer ${autoSwitchProfiles ? 'bg-emerald-500' : 'bg-obsidian-950 border border-obsidian-800'
              }`}
          >
            <div className={`w-2.5 h-2.5 rounded-full bg-obsidian-900 transition-all transform ${autoSwitchProfiles ? 'translate-x-3' : 'translate-x-0'
              }`} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
