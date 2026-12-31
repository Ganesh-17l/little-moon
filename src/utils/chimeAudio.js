/**
 * Cinema-grade procedural Web Audio API sound engine.
 * 100% zero-dependency, offline-ready for Vercel & Capacitor WebView.
 * All audio safely degrades to silent no-op if Web Audio is unavailable or locked.
 */

const BLOOM_PENTATONIC = [440.0, 493.88, 554.37, 659.25, 739.99, 880.0, 987.77]; // A4, B4, C#5, E5, F#5, A5, B5

let sharedCtx = null;
let masterGain = null;
let compressor = null;
let reverbNode = null;
let reverbBus = null;
let pinkNoiseBuffer = null;
let isMuted = true;
let visibilityBound = false;

// Stage 4 continuous ambient bed state (StrictMode-safe singleton)
let ambience = null;

function handleVisibilityChange() {
  if (!sharedCtx || !masterGain || sharedCtx.state === 'closed') return;
  const target = document.hidden || isMuted ? 0.0001 : 1.0;
  try {
    masterGain.gain.setTargetAtTime(target, sharedCtx.currentTime, 0.08);
  } catch {
    // Ignore automation errors on restricted contexts
  }
}

function createHallImpulse(ctx, seconds = 2.8) {
  const rate = ctx.sampleRate;
  const len = Math.max(1, Math.floor(rate * seconds));
  const buffer = ctx.createBuffer(2, len, rate);

  for (let ch = 0; ch < 2; ch += 1) {
    const data = buffer.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i += 1) {
      const t = i / len;
      const env = Math.pow(1 - t, 2.75) * Math.min(1, i / (rate * 0.014));
      const white = Math.random() * 2 - 1;
      // Gentle low-pass damping so hall tail sounds warm, never fizzy
      lp += 0.28 * (white - lp);
      data[i] = lp * env * 0.85;
    }
  }
  return buffer;
}

function createPinkNoiseBuffer(ctx, seconds = 2.0) {
  const rate = ctx.sampleRate;
  const len = Math.max(1, Math.floor(rate * seconds));
  const buffer = ctx.createBuffer(1, len, rate);
  const data = buffer.getChannelData(0);
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  let b5 = 0;
  let b6 = 0;

  for (let i = 0; i < len; i += 1) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.969 * b2 + white * 0.153852;
    b3 = 0.8665 * b3 + white * 0.3104856;
    b4 = 0.55 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.016898;
    data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.055;
    b6 = white * 0.115926;
  }
  return buffer;
}

function ensureAudioGraph() {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;

  if (!sharedCtx || sharedCtx.state === 'closed') {
    sharedCtx = new AudioCtx();

    // Master limiter -> smooth master gain -> destination
    compressor = sharedCtx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-14, sharedCtx.currentTime);
    compressor.knee.setValueAtTime(18, sharedCtx.currentTime);
    compressor.ratio.setValueAtTime(3.2, sharedCtx.currentTime);
    compressor.attack.setValueAtTime(0.008, sharedCtx.currentTime);
    compressor.release.setValueAtTime(0.24, sharedCtx.currentTime);

    masterGain = sharedCtx.createGain();
    masterGain.gain.setValueAtTime(isMuted ? 0.0001 : 1.0, sharedCtx.currentTime);

    compressor.connect(masterGain);
    masterGain.connect(sharedCtx.destination);

    // Shared stereo hall reverb send bus
    reverbNode = sharedCtx.createConvolver();
    reverbNode.buffer = createHallImpulse(sharedCtx, 2.8);
    reverbBus = sharedCtx.createGain();
    reverbBus.gain.setValueAtTime(0.42, sharedCtx.currentTime);
    reverbNode.connect(reverbBus);
    reverbBus.connect(compressor);

    pinkNoiseBuffer = createPinkNoiseBuffer(sharedCtx, 2.0);
  }

  if (!visibilityBound && typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibilityChange);
    visibilityBound = true;
  }

  return sharedCtx;
}

function canPlay() {
  const ctx = sharedCtx;
  if (!ctx || ctx.state !== 'running' || isMuted) return null;
  if (typeof document !== 'undefined' && document.hidden) return null;
  return ctx;
}

function connectDryWet(node, wet = 0.3) {
  if (!compressor || !reverbNode || !sharedCtx) return;
  node.connect(compressor);
  if (wet > 0) {
    const send = sharedCtx.createGain();
    send.gain.setValueAtTime(wet, sharedCtx.currentTime);
    node.connect(send);
    send.connect(reverbNode);
  }
}

export async function unlockAudio() {
  try {
    const ctx = ensureAudioGraph();
    if (!ctx) return false;
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    isMuted = false;
    if (masterGain && !(typeof document !== 'undefined' && document.hidden)) {
      masterGain.gain.setTargetAtTime(1.0, ctx.currentTime, 0.04);
    }
    return ctx.state === 'running';
  } catch {
    return false;
  }
}

export function setAudioMuted(muted) {
  isMuted = Boolean(muted);
  if (!sharedCtx || !masterGain || sharedCtx.state === 'closed') return;
  try {
    const target = isMuted || (typeof document !== 'undefined' && document.hidden) ? 0.0001 : 1.0;
    masterGain.gain.setTargetAtTime(target, sharedCtx.currentTime, 0.06);
  } catch {
    // Ignore automation errors
  }
}

export function playTone(
  freq,
  { duration = 1.6, gainPeak = 0.06, delay = 0, type = 'sine', wet = 0.3, filterHz = 0 } = {}
) {
  try {
    const ctx = canPlay();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, gainPeak), now + 0.025);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    let out = env;
    if (filterHz > 0) {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(filterHz, now);
      osc.connect(lp);
      lp.connect(env);
    } else {
      osc.connect(env);
    }
    connectDryWet(out, wet);

    osc.start(now);
    osc.stop(now + duration + 0.08);
  } catch {
    // Safe silent fallback
  }
}

/**
 * Single soft glass acknowledgment ping on unmute so the user instantly knows sound is live.
 */
export function playUnmuteAck() {
  playTone(659.25, { duration: 0.75, gainPeak: 0.036, type: 'sine', wet: 0.42 });
  playTone(1318.5, { duration: 0.55, gainPeak: 0.014, delay: 0.02, type: 'sine', wet: 0.48 });
}

/**
 * 1. Stage 1 — Ultra-quiet warm wooden/felt clock tick (deeper resonant pulse on final 10s).
 */
export function playCountdownTick(isFinalTen = false) {
  try {
    const ctx = canPlay();
    if (!ctx || !pinkNoiseBuffer) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = pinkNoiseBuffer;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(isFinalTen ? 920 : 1120, now);
    bp.Q.setValueAtTime(isFinalTen ? 6.2 : 8.5, now);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(isFinalTen ? 0.095 : 0.055, now + 0.004);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.048);

    src.connect(bp);
    bp.connect(env);
    connectDryWet(env, 0.14);

    src.start(now, Math.random() * 1.4, 0.06);

    if (isFinalTen) {
      // Soft felt heartbeat resonance beneath final 10 ticks
      playTone(110, { duration: 0.24, gainPeak: 0.045, type: 'sine', wet: 0.16 });
    }
  } catch {
    // Ignore
  }
}

/**
 * 2. Stage 1 -> Stage 2 — Warm celestial midnight bell toll with long blooming reverb tail.
 */
export function playMidnightBell() {
  try {
    const ctx = canPlay();
    if (!ctx) return;

    const partials = [
      { freq: 220.0, peak: 0.11, dur: 4.6, delay: 0, type: 'sine', wet: 0.65 },
      { freq: 440.0, peak: 0.068, dur: 3.9, delay: 0.01, type: 'sine', wet: 0.62 },
      { freq: 329.63, peak: 0.052, dur: 4.1, delay: 0.018, type: 'triangle', wet: 0.6 },
      { freq: 880.0, peak: 0.026, dur: 2.8, delay: 0.008, type: 'sine', wet: 0.72 },
      { freq: 1318.5, peak: 0.015, dur: 2.2, delay: 0.025, type: 'sine', wet: 0.78 },
    ];
    partials.forEach((p) => {
      playTone(p.freq, {
        duration: p.dur,
        gainPeak: p.peak,
        delay: p.delay,
        type: p.type,
        wet: p.wet,
        filterHz: 2600,
      });
    });
  } catch {
    // Ignore
  }
}

export function playMidnightChime() {
  playMidnightBell();
}

/**
 * 3. Stage 2 — Intimate silk-glass lock-screen two-note chime (E5 -> B5 ascending fifth).
 */
export function playNotificationChime() {
  playTone(659.25, { duration: 0.85, gainPeak: 0.048, delay: 0, type: 'triangle', wet: 0.45, filterHz: 3200 });
  playTone(1318.5, { duration: 0.65, gainPeak: 0.016, delay: 0.01, type: 'sine', wet: 0.5 });
  playTone(987.77, { duration: 0.95, gainPeak: 0.052, delay: 0.13, type: 'triangle', wet: 0.52, filterHz: 3600 });
  playTone(1975.53, { duration: 0.62, gainPeak: 0.014, delay: 0.14, type: 'sine', wet: 0.58 });
}

/**
 * 4. Stage 3 — Wax-seal snap + cream cotton envelope slide/unfold + barely-there harp G4.
 */
export function playSealAndOpen() {
  try {
    const ctx = canPlay();
    if (!ctx || !pinkNoiseBuffer) return;
    const now = ctx.currentTime;

    // Tiny crisp wax-seal snap (25ms resonant high-mid impulse)
    const snap = ctx.createBufferSource();
    snap.buffer = pinkNoiseBuffer;
    const snapBp = ctx.createBiquadFilter();
    snapBp.type = 'bandpass';
    snapBp.frequency.setValueAtTime(1950, now);
    snapBp.Q.setValueAtTime(5.5, now);
    const snapEnv = ctx.createGain();
    snapEnv.gain.setValueAtTime(0.0001, now);
    snapEnv.gain.exponentialRampToValueAtTime(0.14, now + 0.003);
    snapEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);
    snap.connect(snapBp);
    snapBp.connect(snapEnv);
    connectDryWet(snapEnv, 0.22);
    snap.start(now, 0.2, 0.04);

    // Cream cotton envelope slide/unfold sweeping 420 -> 1350 -> 600Hz over 0.55s
    const slideStart = now + 0.06;
    const slide = ctx.createBufferSource();
    slide.buffer = pinkNoiseBuffer;
    const slideBp = ctx.createBiquadFilter();
    slideBp.type = 'bandpass';
    slideBp.frequency.setValueAtTime(420, slideStart);
    slideBp.frequency.exponentialRampToValueAtTime(1350, slideStart + 0.24);
    slideBp.frequency.exponentialRampToValueAtTime(600, slideStart + 0.55);
    slideBp.Q.setValueAtTime(1.4, slideStart);
    const slideEnv = ctx.createGain();
    slideEnv.gain.setValueAtTime(0.0001, slideStart);
    slideEnv.gain.exponentialRampToValueAtTime(0.11, slideStart + 0.14);
    slideEnv.gain.exponentialRampToValueAtTime(0.0001, slideStart + 0.56);
    slide.connect(slideBp);
    slideBp.connect(slideEnv);
    connectDryWet(slideEnv, 0.34);
    slide.start(slideStart, 0.5, 0.6);

    // Whisper-soft harp G4 accent
    playTone(392.0, { duration: 1.9, gainPeak: 0.032, delay: 0.14, type: 'triangle', wet: 0.58, filterHz: 1800 });
  } catch {
    // Ignore
  }
}

/**
 * 5. Stage 3 — Light tactile paper page brush (distinct sweep forward vs. back).
 */
export function playPageTurn(direction = 1) {
  try {
    const ctx = canPlay();
    if (!ctx || !pinkNoiseBuffer) return;
    const now = ctx.currentTime;
    const forward = direction >= 0;

    const src = ctx.createBufferSource();
    src.buffer = pinkNoiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(forward ? 850 : 1200, now);
    bp.frequency.exponentialRampToValueAtTime(forward ? 1700 : 700, now + 0.26);
    bp.Q.setValueAtTime(1.8, now);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(0.075, now + 0.06);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);

    src.connect(bp);
    bp.connect(env);
    connectDryWet(env, 0.22);
    src.start(now, Math.random() * 1.1, 0.3);
  } catch {
    // Ignore
  }
}

/**
 * 6. Stage 3 -> Stage 4 — Warm opening bloom swell (D4 - A4 - F#5 pad low-pass sweep).
 */
export function playGardenTransition() {
  try {
    const ctx = canPlay();
    if (!ctx) return;
    const now = ctx.currentTime;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(280, now);
    lp.frequency.exponentialRampToValueAtTime(2400, now + 1.15);
    lp.frequency.exponentialRampToValueAtTime(1100, now + 1.9);

    const padEnv = ctx.createGain();
    padEnv.gain.setValueAtTime(0.0001, now);
    padEnv.gain.exponentialRampToValueAtTime(0.048, now + 0.65);
    padEnv.gain.exponentialRampToValueAtTime(0.0001, now + 2.2);

    lp.connect(padEnv);
    connectDryWet(padEnv, 0.6);

    [293.66, 440.0, 739.99].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx === 2 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc.detune.setValueAtTime(idx === 1 ? -4 : idx === 2 ? 5 : 0, now);
      osc.connect(lp);
      osc.start(now);
      osc.stop(now + 2.3);
    });
  } catch {
    // Ignore
  }
}

/**
 * 7. Stage 4 — Continuous evolving ambient bed: meadow breeze -> nocturnal fifth shimmer + rare wind-chime glints.
 */
export function startGardenAmbience() {
  try {
    const ctx = ensureAudioGraph();
    if (!ctx || !pinkNoiseBuffer) return;
    if (ambience) stopGardenAmbience();

    const now = ctx.currentTime;
    const bedGain = ctx.createGain();
    bedGain.gain.setValueAtTime(0.0001, now);
    bedGain.gain.setTargetAtTime(1.0, now, 0.55);
    connectDryWet(bedGain, 0.35);

    // Golden-hour meadow breeze (LFO-modulated bandpass pink noise 240–520Hz)
    const breezeSrc = ctx.createBufferSource();
    breezeSrc.buffer = pinkNoiseBuffer;
    breezeSrc.loop = true;

    const breezeBp = ctx.createBiquadFilter();
    breezeBp.type = 'bandpass';
    breezeBp.frequency.setValueAtTime(380, now);
    breezeBp.Q.setValueAtTime(0.95, now);

    const breezeLfo = ctx.createOscillator();
    const lfoAmt = ctx.createGain();
    breezeLfo.type = 'sine';
    breezeLfo.frequency.setValueAtTime(0.14, now);
    lfoAmt.gain.setValueAtTime(140, now);
    breezeLfo.connect(lfoAmt);
    lfoAmt.connect(breezeBp.frequency);

    const breezeGain = ctx.createGain();
    breezeGain.gain.setValueAtTime(0.04, now);

    breezeSrc.connect(breezeBp);
    breezeBp.connect(breezeGain);
    breezeGain.connect(bedGain);

    // Starry-night warm fifth harmonic shimmer (A2 / E3 detuned low-pass drone)
    const nightLp = ctx.createBiquadFilter();
    nightLp.type = 'lowpass';
    nightLp.frequency.setValueAtTime(420, now);
    const nightGain = ctx.createGain();
    nightGain.gain.setValueAtTime(0.0001, now);
    nightLp.connect(nightGain);
    nightGain.connect(bedGain);

    const oscA = ctx.createOscillator();
    oscA.type = 'triangle';
    oscA.frequency.setValueAtTime(110.0, now);
    oscA.detune.setValueAtTime(-3, now);
    oscA.connect(nightLp);

    const oscE = ctx.createOscillator();
    oscE.type = 'sine';
    oscE.frequency.setValueAtTime(164.81, now);
    oscE.detune.setValueAtTime(3, now);
    oscE.connect(nightLp);

    breezeSrc.start(now);
    breezeLfo.start(now);
    oscA.start(now);
    oscE.start(now);

    let nightLevel = 0;
    const chimeNotes = [1318.5, 1479.98, 1760.0, 1975.53];
    const scheduleGlint = () => {
      const waitMs = 5200 + Math.random() * 3800;
      return window.setTimeout(() => {
        if (!ambience) return;
        if (nightLevel > 0.35 && canPlay()) {
          const f = chimeNotes[Math.floor(Math.random() * chimeNotes.length)];
          playTone(f, { duration: 2.2, gainPeak: 0.011 * nightLevel, type: 'sine', wet: 0.72 });
        }
        if (ambience) ambience.glintTimer = scheduleGlint();
      }, waitMs);
    };

    ambience = {
      bedGain,
      breezeGain,
      nightGain,
      sources: [breezeSrc, breezeLfo, oscA, oscE],
      setNight(factor) {
        nightLevel = Math.max(0, Math.min(1, factor));
        if (!sharedCtx || sharedCtx.state === 'closed') return;
        const t = sharedCtx.currentTime;
        breezeGain.gain.setTargetAtTime(0.042 * (1 - nightLevel * 0.72), t, 0.35);
        nightGain.gain.setTargetAtTime(0.0001 + 0.022 * nightLevel, t, 0.45);
      },
      glintTimer: scheduleGlint(),
    };
  } catch {
    // Ignore
  }
}

export function updateGardenAmbience(nightFactor = 0) {
  if (!ambience) return;
  try {
    ambience.setNight(nightFactor);
  } catch {
    // Ignore
  }
}

export function stopGardenAmbience() {
  if (!ambience) return;
  const active = ambience;
  ambience = null;

  if (active.glintTimer !== null) {
    window.clearTimeout(active.glintTimer);
  }
  try {
    if (sharedCtx && sharedCtx.state !== 'closed') {
      const now = sharedCtx.currentTime;
      active.bedGain.gain.setTargetAtTime(0.0001, now, 0.08);
      window.setTimeout(() => {
        active.sources.forEach((s) => {
          try {
            s.stop();
          } catch {
            // Already stopped
          }
        });
      }, 280);
    }
  } catch {
    // Ignore
  }
}

/**
 * 8. Stage 4 — Delicate crystalline ascending shimmer distinct per sky message phrase.
 */
export function playSkyMorphShimmer(phraseIndex = 0) {
  const palettes = [
    [659.25, 880.0, 1108.73], // "for you" — warm A major
    [739.99, 987.77, 1318.5], // "my little sister" — tender F#m/sus
    [880.0, 1108.73, 1760.0], // "New Year 2027" — bright triumphant octave
  ];
  const notes = palettes[Math.abs(phraseIndex) % palettes.length];
  notes.forEach((freq, idx) => {
    playTone(freq, {
      duration: 1.55,
      gainPeak: 0.022 - idx * 0.003,
      delay: idx * 0.11,
      type: 'sine',
      wet: 0.68,
    });
  });
}

/**
 * 9. Stage 4 — Warm kalimba/celesta harmonic pluck (pitch influenced by tap height yNorm).
 * Preserves existing export signature (`playBloomNote`).
 */
export function playBloomNote(step = 0, yNorm = 0.5) {
  const clampedY = Math.max(0, Math.min(1, yNorm));
  const heightBias = Math.round((1 - clampedY) * 2);
  const idx = (Math.abs(step) + heightBias) % BLOOM_PENTATONIC.length;
  const freq = BLOOM_PENTATONIC[idx];

  // Warm soft mallet body + crystalline overtone tail
  playTone(freq, { duration: 1.35, gainPeak: 0.04, type: 'triangle', wet: 0.48, filterHz: 2200 });
  playTone(freq * 2, { duration: 0.52, gainPeak: 0.015, delay: 0.008, type: 'sine', wet: 0.55 });
}

/**
 * 10. Stage 5 (Beat A -> B) — Warm air-lift whoosh & rising glowing harmonic interval (E4 -> B4 -> E5).
 */
export function playLanternRelease() {
  try {
    const ctx = canPlay();
    if (!ctx || !pinkNoiseBuffer) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = pinkNoiseBuffer;
    src.loop = true;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(160, now);
    lp.frequency.exponentialRampToValueAtTime(620, now + 1.4);
    lp.frequency.exponentialRampToValueAtTime(240, now + 2.4);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(0.075, now + 0.55);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 2.45);

    src.connect(lp);
    lp.connect(env);
    connectDryWet(env, 0.46);
    src.start(now, 0.1, 2.55);

    playTone(329.63, { duration: 2.8, gainPeak: 0.036, delay: 0.1, type: 'sine', wet: 0.65 });
    playTone(493.88, { duration: 2.9, gainPeak: 0.032, delay: 0.42, type: 'triangle', wet: 0.68, filterHz: 1800 });
    playTone(659.25, { duration: 3.1, gainPeak: 0.028, delay: 0.78, type: 'sine', wet: 0.74 });
  } catch {
    // Ignore
  }
}

/**
 * 11. Stage 5 (Beat C) — Intimate felt-piano/celesta Dmaj9 resolving cadence (~6s reverb fade).
 */
export function playFinalEndCadence() {
  const cadence = [
    { freq: 146.83, peak: 0.075, dur: 5.8, delay: 0.0, type: 'triangle', filterHz: 780 }, // D3 warm foundation
    { freq: 220.0, peak: 0.056, dur: 5.5, delay: 0.28, type: 'triangle', filterHz: 960 }, // A3
    { freq: 369.99, peak: 0.048, dur: 5.2, delay: 0.58, type: 'triangle', filterHz: 1380 }, // F#4
    { freq: 554.37, peak: 0.038, dur: 4.9, delay: 0.92, type: 'sine', filterHz: 1900 }, // C#5
    { freq: 659.25, peak: 0.034, dur: 4.8, delay: 1.24, type: 'sine', filterHz: 2100 }, // E5
    { freq: 739.99, peak: 0.028, dur: 4.6, delay: 1.72, type: 'sine', filterHz: 2200 }, // F#5 soft bloom
    { freq: 587.33, peak: 0.032, dur: 5.4, delay: 2.18, type: 'sine', filterHz: 1800 }, // D5 gentle landing
  ];
  cadence.forEach((n) => {
    playTone(n.freq, {
      duration: n.dur,
      gainPeak: n.peak,
      delay: n.delay,
      type: n.type,
      wet: 0.72,
      filterHz: n.filterHz,
    });
  });
}

export function playClosingChord() {
  playFinalEndCadence();
}

export function disposeAudio() {
  stopGardenAmbience();
  if (visibilityBound && typeof document !== 'undefined') {
    document.removeEventListener('visibilitychange', handleVisibilityChange);
    visibilityBound = false;
  }
  if (sharedCtx && sharedCtx.state !== 'closed') {
    sharedCtx.close().catch(() => {});
  }
  sharedCtx = null;
  masterGain = null;
  compressor = null;
  reverbNode = null;
  reverbBus = null;
  pinkNoiseBuffer = null;
}
