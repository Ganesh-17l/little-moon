import React, { useEffect, useRef, useState } from 'react';
import { ArrowUp, Volume2, VolumeX } from 'lucide-react';
import { SURPRISE_CONFIG } from '../config/surpriseConfig';
import { playFinalEndCadence, playLanternRelease } from '../utils/chimeAudio';
import styles from './FinaleScene.module.css';

const WISH_STORAGE_KEY = 'ny2027_saved_wish';
const ASCENT_DURATION_MS = 4400;

function readSavedWish() {
  try {
    return window.localStorage.getItem(WISH_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

function saveWish(text) {
  try {
    if (text) window.localStorage.setItem(WISH_STORAGE_KEY, text);
  } catch {
    // Ignore storage failures in private/restricted WebViews
  }
}

function CrescentMoon() {
  return (
    <svg className={styles.moonSvg} viewBox="0 0 120 120" fill="none" aria-hidden="true">
      <defs>
        <filter id="endMoonGlow" x="-45%" y="-45%" width="190%" height="190%">
          <feGaussianBlur stdDeviation="5.2" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <linearGradient id="endMoonGrad" x1="25" y1="20" x2="92" y2="95" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF6C4" />
          <stop offset="55%" stopColor="#F8DA7A" />
          <stop offset="100%" stopColor="#E6B64A" />
        </linearGradient>
        <mask id="endCrescentMask">
          <rect x="0" y="0" width="120" height="120" fill="#000" />
          <circle cx="60" cy="60" r="30" fill="#fff" />
          <circle cx="48" cy="52" r="26" fill="#000" />
        </mask>
      </defs>
      <circle
        cx="60"
        cy="60"
        r="30"
        fill="url(#endMoonGrad)"
        mask="url(#endCrescentMask)"
        filter="url(#endMoonGlow)"
        transform="rotate(-14 60 60)"
      />
    </svg>
  );
}

function PaperLanternSvg() {
  return (
    <svg className={styles.lanternSvg} viewBox="0 0 160 190" fill="none" aria-hidden="true">
      <defs>
        {/* Whisper-soft radial warm halo fading to 0 well before SVG edges */}
        <radialGradient id="lanternSoftHalo" cx="50%" cy="52%" r="48%">
          <stop offset="0%" stopColor="#FFE6A8" stopOpacity="0.46" />
          <stop offset="40%" stopColor="#F5A65B" stopOpacity="0.18" />
          <stop offset="76%" stopColor="#E07D48" stopOpacity="0.04" />
          <stop offset="100%" stopColor="#E07D48" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="lanternParchment" cx="50%" cy="62%" r="58%">
          <stop offset="0%" stopColor="#FFF8DF" />
          <stop offset="38%" stopColor="#FFD382" />
          <stop offset="76%" stopColor="#E38952" />
          <stop offset="100%" stopColor="#9C4535" />
        </radialGradient>
        <radialGradient id="lanternFlameGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="48%" stopColor="#FFE6A0" />
          <stop offset="100%" stopColor="#F59F45" stopOpacity="0" />
        </radialGradient>
      </defs>

      <circle cx="80" cy="96" r="74" fill="url(#lanternSoftHalo)" />

      {/* Tapered ivory-amber parchment body */}
      <path
        d="M61 52 Q80 44 99 52 L106 88 Q102 120 92 134 L68 134 Q58 120 54 88 Z"
        fill="url(#lanternParchment)"
      />

      {/* Ultra-fine curved bamboo ribs */}
      <path d="M80 48 L80 134" stroke="rgba(120, 52, 26, 0.2)" strokeWidth="0.9" />
      <path d="M68 50 Q61 88 72 134" stroke="rgba(120, 52, 26, 0.18)" strokeWidth="0.85" />
      <path d="M92 50 Q99 88 88 134" stroke="rgba(120, 52, 26, 0.18)" strokeWidth="0.85" />
      <path d="M56 85 Q80 79 104 85" stroke="rgba(120, 52, 26, 0.14)" strokeWidth="0.8" />
      <path d="M60 111 Q80 107 100 111" stroke="rgba(120, 52, 26, 0.14)" strokeWidth="0.8" />

      {/* Delicate rim light at top lip */}
      <path d="M62 53 Q80 46 98 53" stroke="rgba(255, 248, 224, 0.44)" strokeWidth="1" strokeLinecap="round" />

      {/* Dark bronze bottom wire rim */}
      <ellipse cx="80" cy="134" rx="12" ry="3" fill="#3B1E17" stroke="#7A4D2E" strokeWidth="0.9" />

      {/* Tiny breathing candle flame */}
      <circle className={styles.flameBreath} cx="80" cy="130" r="7.5" fill="url(#lanternFlameGlow)" />
      <ellipse className={styles.flameBreath} cx="80" cy="128" rx="2.1" ry="3.8" fill="#FFFDF4" />
    </svg>
  );
}

export default function FinaleScene({
  soundEnabled,
  onToggleSound,
  onReadLetter,
  onRevisitGarden,
  startAtEnd = false,
  prefersReducedMotion = false,
}) {
  const [phase, setPhase] = useState(startAtEnd ? 'end' : 'wish');
  const [wishInput, setWishInput] = useState('');
  const [savedWish, setSavedWish] = useState(() => (startAtEnd ? readSavedWish() : ''));
  const [releasingFade, setReleasingFade] = useState(false);

  const canvasRef = useRef(null);
  const lanternRef = useRef(null);
  const wishFloatRef = useRef(null);
  const ascentRef = useRef({ active: false, startMs: 0 });
  const phaseRef = useRef(phase);
  const endSoundPlayedRef = useRef(false);
  const soundEnabledRef = useRef(soundEnabled);
  const releaseTimerRef = useRef(null);

  const copy = SURPRISE_CONFIG.finale;

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    return () => {
      if (releaseTimerRef.current !== null) window.clearTimeout(releaseTimerRef.current);
    };
  }, []);

  // Play the resolving felt-piano/celesta ending cadence once when Beat C reveals
  useEffect(() => {
    if (phase === 'end' && !endSoundPlayedRef.current) {
      endSoundPlayedRef.current = true;
      if (soundEnabledRef.current) {
        playFinalEndCadence();
      }
    }
    if (phase === 'wish') {
      endSoundPlayedRef.current = false;
    }
  }, [phase]);

  // Continuous midnight sky canvas: crisp circular pinpoint stars + gentle warm embers + lantern trailing sparks
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    let w = window.innerWidth || 390;
    let h = window.innerHeight || 844;
    let pr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      w = window.innerWidth || 390;
      h = window.innerHeight || 844;
      pr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * pr);
      canvas.height = Math.round(h * pr);
      ctx.setTransform(pr, 0, 0, pr, 0, 0);
    };
    resize();

    const starCount = w <= 640 ? 68 : 118;
    const stars = Array.from({ length: starCount }, () => ({
      x: Math.random() * w,
      y: Math.random() * h * 0.88,
      r: 0.65 + Math.random() * 1.35,
      spd: 0.85 + Math.random() * 2.1,
      phase: Math.random() * Math.PI * 2,
      cool: Math.random() > 0.65,
    }));

    const embers = Array.from({ length: w <= 640 ? 12 : 20 }, () => ({
      x: Math.random() * w,
      y: h * (0.48 + Math.random() * 0.52),
      r: 0.85 + Math.random() * 1.25,
      vy: -(0.08 + Math.random() * 0.14),
      vx: (Math.random() - 0.5) * 0.12,
      phase: Math.random() * Math.PI * 2,
    }));

    const sparks = [];
    let lastEmitMs = 0;
    let rafId = null;

    const tick = (now) => {
      const t = now * 0.001;
      ctx.clearRect(0, 0, w, h);

      // Pinpoint circular stars (zero squares!)
      for (const s of stars) {
        const tw = prefersReducedMotion
          ? 0.72
          : 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(t * s.spd + s.phase));
        const rad = s.r * 2.4;
        const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, rad);
        if (s.cool) {
          g.addColorStop(0, `rgba(222, 232, 255, ${(tw * 0.86).toFixed(3)})`);
          g.addColorStop(0.35, `rgba(210, 224, 255, ${(tw * 0.22).toFixed(3)})`);
          g.addColorStop(1, 'rgba(210, 224, 255, 0)');
        } else {
          g.addColorStop(0, `rgba(255, 244, 214, ${(tw * 0.9).toFixed(3)})`);
          g.addColorStop(0.35, `rgba(246, 210, 162, ${(tw * 0.24).toFixed(3)})`);
          g.addColorStop(1, 'rgba(246, 210, 162, 0)');
        }
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(s.x, s.y, rad, 0, Math.PI * 2);
        ctx.fill();
      }

      // Subtle slow drifting warm embers
      for (const e of embers) {
        if (!prefersReducedMotion) {
          e.x += e.vx + Math.sin(t * 0.45 + e.phase) * 0.09;
          e.y += e.vy;
          if (e.y < h * 0.22) {
            e.y = h + 8;
            e.x = Math.random() * w;
          }
          if (e.x < -8) e.x = w + 8;
          if (e.x > w + 8) e.x = -8;
        }
        const a = 0.2 + 0.16 * Math.sin(t * 1.2 + e.phase);
        const rad = e.r * 2.6;
        const g = ctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, rad);
        g.addColorStop(0, `rgba(255, 224, 152, ${a.toFixed(3)})`);
        g.addColorStop(1, 'rgba(246, 180, 96, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(e.x, e.y, rad, 0, Math.PI * 2);
        ctx.fill();
      }

      // Beat B — Calm sine wind-arc ascent from ~56% down toward upper-center/left near the moon
      const asc = ascentRef.current;
      if (asc.active && phaseRef.current === 'ascending') {
        const rawP = Math.min(1, (now - asc.startMs) / ASCENT_DURATION_MS);
        const easeP = 1 - Math.pow(1 - rawP, 2.15);
        const startX = w * 0.5;
        const startY = h * 0.56;
        const endX = w * (w <= 640 ? 0.36 : 0.42);
        const endY = h * (w <= 640 ? 0.17 : 0.19);
        const swayAmp = (w <= 640 ? 22 : 38) * (1 - rawP * 0.58);
        const lx = startX + (endX - startX) * easeP + Math.sin(rawP * Math.PI * 2.1) * swayAmp;
        const ly = startY + (endY - startY) * easeP;
        const scale = 1.0 - 0.84 * easeP;

        if (lanternRef.current) {
          lanternRef.current.style.transform = `translate(${lx}px, ${ly}px) translate(-50%, -50%) scale(${scale.toFixed(3)})`;
          lanternRef.current.style.opacity =
            rawP > 0.86 ? `${(1 - ((rawP - 0.86) / 0.14) * 0.32).toFixed(3)}` : '1';
        }
        if (wishFloatRef.current) {
          const wishOp =
            rawP < 0.12
              ? rawP / 0.12
              : rawP > 0.42
                ? Math.max(0, 1 - (rawP - 0.42) / 0.24)
                : 1;
          wishFloatRef.current.style.transform = `translate(${lx + (w <= 640 ? 0 : 12)}px, ${ly + 52 * scale + 22}px) translate(-50%, 0)`;
          wishFloatRef.current.style.opacity = wishOp.toFixed(3);
        }

        if (now - lastEmitMs > 48 && rawP < 0.94) {
          lastEmitMs = now;
          for (let i = 0; i < 2; i += 1) {
            sparks.push({
              x: lx + (Math.random() - 0.5) * 14 * scale,
              y: ly + 38 * scale + (Math.random() - 0.5) * 5,
              vx: (Math.random() - 0.5) * 0.5,
              vy: 0.2 + Math.random() * 0.55,
              r: (0.9 + Math.random() * 1.35) * Math.max(0.45, scale),
              life: 1.0,
              decay: 0.014 + Math.random() * 0.018,
            });
          }
        }

        if (rawP >= 1) {
          asc.active = false;
          setPhase('end');
        }
      }

      // Fade circular golden trailing sparks
      for (let i = sparks.length - 1; i >= 0; i -= 1) {
        const sp = sparks[i];
        sp.x += sp.vx;
        sp.y += sp.vy;
        sp.life -= sp.decay;
        if (sp.life <= 0) {
          sparks.splice(i, 1);
          continue;
        }
        const rad = sp.r * 2.5;
        const g = ctx.createRadialGradient(sp.x, sp.y, 0, sp.x, sp.y, rad);
        g.addColorStop(0, `rgba(255, 236, 178, ${(sp.life * 0.85).toFixed(3)})`);
        g.addColorStop(1, 'rgba(246, 180, 96, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, rad, 0, Math.PI * 2);
        ctx.fill();
      }

      if (!prefersReducedMotion) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    if (prefersReducedMotion) {
      tick(performance.now());
    } else {
      rafId = window.requestAnimationFrame(tick);
    }

    window.addEventListener('resize', resize);
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [prefersReducedMotion]);

  const handleReleaseLantern = (e) => {
    if (e) e.preventDefault();
    if (phase !== 'wish' || releasingFade) return;

    const trimmed = wishInput.trim();
    if (trimmed) {
      saveWish(trimmed);
      setSavedWish(trimmed);
    } else {
      setSavedWish('');
    }

    if (soundEnabledRef.current) {
      playLanternRelease();
    }
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate([18, 22, 32]);
    }

    if (prefersReducedMotion) {
      setPhase('end');
      return;
    }

    setReleasingFade(true);
    ascentRef.current = { active: true, startMs: performance.now() };
    phaseRef.current = 'ascending';
    setPhase('ascending');
    releaseTimerRef.current = window.setTimeout(() => {
      setReleasingFade(false);
      releaseTimerRef.current = null;
    }, 520);
  };

  const handleResetToWish = () => {
    ascentRef.current.active = false;
    setReleasingFade(false);
    setWishInput('');
    setPhase('wish');
  };

  const line1Words = copy.endLine1.split(/\s+/);
  const line2Words = copy.endLine2.split(/\s+/);

  return (
    <div className={styles.scene}>
      <div className={styles.skyBackdrop} aria-hidden="true" />
      <canvas ref={canvasRef} className={styles.skyCanvas} aria-hidden="true" />

      {/* Ultra-clean low distant dark ridge (~8%) */}
      <svg className={styles.horizonRidge} viewBox="0 0 1440 120" preserveAspectRatio="none" aria-hidden="true">
        <path
          d="M0 72 C240 44 480 86 760 58 C1020 34 1240 76 1440 62 L1440 120 L0 120 Z"
          fill="#090717"
          opacity="0.72"
        />
        <path
          d="M0 88 C260 64 520 96 840 74 C1120 56 1290 88 1440 78 L1440 120 L0 120 Z"
          fill="#05040E"
          opacity="0.94"
        />
      </svg>

      {/* Curved yellow crescent moon resting cleanly high upper-right */}
      <CrescentMoon />

      {/* Distant tiny lantern star glowing peacefully alongside the moon on Beat C */}
      {phase === 'end' && <span className={styles.distantLantern} aria-hidden="true" />}

      {/* Bare top-right sound toggle */}
      <div className={styles.topRight}>
        <button
          type="button"
          className={styles.soundBtn}
          onClick={onToggleSound}
          aria-label={soundEnabled ? 'Mute sound' : 'Enable sound'}
          title={soundEnabled ? 'Sound on' : 'Sound off'}
        >
          {soundEnabled ? (
            <Volume2 size={18} strokeWidth={1.5} aria-hidden="true" />
          ) : (
            <VolumeX size={18} strokeWidth={1.5} aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Beat A — Quiet Wish & Hovering Lantern (ZERO boxes, ZERO chips, ZERO badges) */}
      {phase === 'wish' && (
        <main className={`${styles.wishStage} ${releasingFade ? styles.wishDissolve : ''}`}>
          <h1 className={styles.wishPrompt}>{copy.wishPrompt}</h1>

          <div className={styles.hoverLanternWrap} aria-hidden="true">
            <PaperLanternSvg />
          </div>

          <form className={styles.wishForm} onSubmit={handleReleaseLantern}>
            <input
              type="text"
              className={styles.wishInput}
              value={wishInput}
              onChange={(e) => setWishInput(e.target.value)}
              placeholder={copy.inputPlaceholder}
              maxLength={54}
              aria-label="Write an optional wish for 2027"
            />
            <button type="submit" className={styles.releaseBtn}>
              <span>{copy.releaseLabel}</span>
              <ArrowUp
                size={13}
                strokeWidth={1.6}
                className={styles.releaseArrow}
                aria-hidden="true"
              />
            </button>
          </form>
        </main>
      )}

      {/* Beat B — Ascending Sky Lantern */}
      {phase === 'ascending' && (
        <div className={styles.ascentLayer} aria-live="polite">
          <div ref={lanternRef} className={styles.ascentLantern}>
            <PaperLanternSvg />
          </div>
          {savedWish && (
            <p ref={wishFloatRef} className={styles.floatingWish}>
              “{savedWish}”
            </p>
          )}
        </div>
      )}

      {/* Beat C — Film-Grade Final End Section (PURE stillness, ZERO boxes/badges/icons) */}
      {phase === 'end' && (
        <main className={styles.endStage} aria-label="Closing New Year message">
          <p className={styles.endPrelude}>{copy.endPrelude}</p>
          <div className={styles.endRule} aria-hidden="true" />

          <h1 className={styles.endHero}>
            <span className={styles.endLine1}>
              {line1Words.map((word, idx) => (
                <span key={`l1-${idx}`} className={styles.wordMask}>
                  <span
                    className={styles.wordRise1}
                    style={{ '--d': `${1000 + idx * 95}ms` }}
                  >
                    {word}
                  </span>
                </span>
              ))}
            </span>

            <span className={styles.endLine2}>
              {line2Words.map((word, idx) => (
                <span key={`l2-${idx}`} className={styles.wordMask}>
                  <span
                    className={styles.wordRise2}
                    style={{ '--d': `${1850 + idx * 125}ms` }}
                  >
                    {word}
                  </span>
                </span>
              ))}
            </span>
          </h1>

          <p className={styles.endDate}>{copy.endDate}</p>

          {savedWish && <p className={styles.endWishEcho}>“{savedWish}”</p>}

          <nav className={styles.endNav} aria-label="Revisit experience">
            <button type="button" className={styles.endLink} onClick={onReadLetter}>
              Letter
            </button>
            <span className={styles.endDot} aria-hidden="true">·</span>
            <button type="button" className={styles.endLink} onClick={onRevisitGarden}>
              Garden
            </button>
            <span className={styles.endDot} aria-hidden="true">·</span>
            <button type="button" className={styles.endLink} onClick={handleResetToWish}>
              Again
            </button>
          </nav>
        </main>
      )}
    </div>
  );
}
