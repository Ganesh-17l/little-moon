import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';
import styles from './App.module.css';

const TARGET_ISO = '2027-01-01T00:00:00+05:30';
const TARGET_MS = Date.parse(TARGET_ISO);

function isPreviewLiveQuery() {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('preview') === 'live';
}

function getCountdownSnapshot(nowMs, forceLive) {
  if (forceLive || nowMs >= TARGET_MS) {
    return {
      isLive: true,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
    };
  }

  const totalSeconds = Math.max(0, Math.floor((TARGET_MS - nowMs) / 1000));
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return { isLive: false, days, hours, minutes, seconds };
}

function padTwo(value) {
  return String(value).padStart(2, '0');
}

function createAmbientDust(width, height) {
  const count = Math.min(64, Math.max(28, Math.floor((width * height) / 22000)));
  const palette = [
    '244, 247, 251', // alabaster
    '125, 211, 252', // ice-blue
    '245, 208, 138', // champagne-gold
  ];

  return Array.from({ length: count }, (_, idx) => {
    const color = idx % 7 === 0 ? palette[2] : idx % 3 === 0 ? palette[1] : palette[0];
    return {
      x: Math.random() * width,
      y: Math.random() * height,
      r: 0.7 + Math.random() * 1.45,
      vx: (Math.random() - 0.5) * 0.14,
      vy: -(0.06 + Math.random() * 0.18),
      baseAlpha: 0.16 + Math.random() * 0.36,
      phase: Math.random() * Math.PI * 2,
      twinkleSpeed: 0.35 + Math.random() * 0.65,
      color,
    };
  });
}

function createBurstParticles(width, height) {
  const originX = width * 0.5;
  const originY = height * 0.42;
  const count = 96;
  const palette = [
    '245, 208, 138', // champagne-gold
    '244, 247, 251', // alabaster
    '125, 211, 252', // ice-blue
  ];

  return Array.from({ length: count }, (_, idx) => {
    const angle = (Math.PI * 2 * idx) / count + (Math.random() - 0.5) * 0.24;
    const speed = 1.6 + Math.random() * 5.2;
    const maxLife = 85 + Math.random() * 75;
    return {
      x: originX,
      y: originY,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 1.15,
      r: 1.1 + Math.random() * 2.2,
      life: maxLife,
      maxLife,
      color: palette[idx % palette.length],
    };
  });
}

function App() {
  const forceLive = useMemo(() => isPreviewLiveQuery(), []);
  const [countdown, setCountdown] = useState(() => getCountdownSnapshot(Date.now(), forceLive));
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  const canvasRef = useRef(null);
  const burstQueuedRef = useRef(false);
  const burstFiredRef = useRef(false);

  // Subscribe to prefers-reduced-motion changes
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handleChange = (event) => setPrefersReducedMotion(event.matches);

    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', handleChange);
      return () => mediaQuery.removeEventListener('change', handleChange);
    }
    mediaQuery.addListener(handleChange);
    return () => mediaQuery.removeListener(handleChange);
  }, []);

  // Countdown tick aligned with wall clock (prevents drift)
  useEffect(() => {
    if (forceLive) return undefined;

    const tick = () => {
      const next = getCountdownSnapshot(Date.now(), false);
      setCountdown(next);
      return next.isLive;
    };

    if (tick()) return undefined;

    const intervalId = window.setInterval(() => {
      if (tick()) {
        window.clearInterval(intervalId);
      }
    }, 1000);

    return () => window.clearInterval(intervalId);
  }, [forceLive]);

  // Queue the one-shot celebratory burst when entering live state
  useEffect(() => {
    if (countdown.isLive && !burstFiredRef.current && !prefersReducedMotion) {
      burstQueuedRef.current = true;
      burstFiredRef.current = true;
    }
  }, [countdown.isLive, prefersReducedMotion]);

  // Ambient dust/star motes + one-shot celebration burst on native HTML5 Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let rafId = null;
    let dust = [];
    let burst = [];

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      dust = createAmbientDust(width, height);
    };

    const drawStaticFrame = () => {
      ctx.clearRect(0, 0, width, height);
      for (const mote of dust) {
        ctx.beginPath();
        ctx.arc(mote.x, mote.y, mote.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${mote.color}, ${mote.baseAlpha.toFixed(3)})`;
        ctx.fill();
      }
    };

    resize();

    if (prefersReducedMotion) {
      drawStaticFrame();
      const handleReducedResize = () => {
        resize();
        drawStaticFrame();
      };
      window.addEventListener('resize', handleReducedResize);
      return () => {
        window.removeEventListener('resize', handleReducedResize);
      };
    }

    let lastTime = performance.now();

    const animate = (now) => {
      const dt = Math.min(2.2, Math.max(0.5, (now - lastTime) / 16.667));
      lastTime = now;
      const elapsedSec = now * 0.001;

      ctx.clearRect(0, 0, width, height);

      // Slow ambient dust/star motes
      for (const mote of dust) {
        mote.x += mote.vx * dt;
        mote.y += mote.vy * dt;

        if (mote.y < -12) {
          mote.y = height + 12;
          mote.x = Math.random() * width;
        }
        if (mote.x < -12) mote.x = width + 12;
        if (mote.x > width + 12) mote.x = -12;

        const twinkle = 0.65 + 0.35 * Math.sin(elapsedSec * mote.twinkleSpeed + mote.phase);
        const alpha = mote.baseAlpha * twinkle;

        ctx.beginPath();
        ctx.arc(mote.x, mote.y, mote.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${mote.color}, ${alpha.toFixed(3)})`;
        ctx.fill();
      }

      // Trigger one-shot burst if queued
      if (burstQueuedRef.current) {
        burstQueuedRef.current = false;
        burst = createBurstParticles(width, height);
      }

      // Render one-shot celebration particles until faded out
      if (burst.length > 0) {
        let writeIndex = 0;
        for (let i = 0; i < burst.length; i += 1) {
          const p = burst[i];
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vx *= Math.pow(0.972, dt);
          p.vy = p.vy * Math.pow(0.972, dt) + 0.042 * dt;
          p.life -= dt;

          if (p.life > 0) {
            const progress = p.life / p.maxLife;
            const alpha = Math.pow(progress, 1.35) * 0.9;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r * (0.55 + 0.45 * progress), 0, Math.PI * 2);
            ctx.fillStyle = `rgba(${p.color}, ${alpha.toFixed(3)})`;
            ctx.fill();
            burst[writeIndex] = p;
            writeIndex += 1;
          }
        }
        burst.length = writeIndex;
      }

      rafId = window.requestAnimationFrame(animate);
    };

    window.addEventListener('resize', resize);
    rafId = window.requestAnimationFrame(animate);

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [prefersReducedMotion]);

  const showDays = countdown.days > 0;
  const tiles = showDays
    ? [
        { key: 'days', label: 'Days', value: padTwo(countdown.days) },
        { key: 'hours', label: 'Hours', value: padTwo(countdown.hours) },
        { key: 'minutes', label: 'Minutes', value: padTwo(countdown.minutes) },
        { key: 'seconds', label: 'Seconds', value: padTwo(countdown.seconds) },
      ]
    : [
        { key: 'hours', label: 'Hours', value: padTwo(countdown.hours) },
        { key: 'minutes', label: 'Minutes', value: padTwo(countdown.minutes) },
        { key: 'seconds', label: 'Seconds', value: padTwo(countdown.seconds) },
      ];

  return (
    <div className={styles.page}>
      {/* Ambient star/dust & one-shot celebration canvas */}
      <canvas ref={canvasRef} className={styles.ambientCanvas} aria-hidden="true" />

      {/* Architectural radial background glow */}
      <div className={styles.backdropGlow} aria-hidden="true">
        <div className={styles.haloPrimary} />
        <div className={styles.haloAccent} />
      </div>

      <main className={styles.container}>
        {/* Top Minimal Status Pill */}
        <div className={styles.statusPill} role="status">
          <span
            className={`${styles.statusDot} ${countdown.isLive ? styles.statusDotLive : ''}`}
            aria-hidden="true"
          />
          <span>APP UNDER WAY</span>
        </div>

        {/* Eyebrow & Hero Typography */}
        <header className={styles.hero}>
          <p className={styles.eyebrow}>REBUILDING FOR 2027</p>

          {countdown.isLive ? (
            <h1 className={`${styles.title} ${styles.titleLive}`}>
              Welcome to <span className={styles.yearAccent}>2027</span>
            </h1>
          ) : (
            <h1 className={styles.title}>
              New Year <span className={styles.yearAccent}>2027</span>
            </h1>
          )}

          {countdown.isLive && (
            <p className={`${styles.subtitle} ${styles.liveTransition}`}>
              App Under Way — Something new is taking shape.
            </p>
          )}
        </header>

        {/* Centerpiece: Frosted Countdown Tiles OR Live Status Pill */}
        <section className={styles.stage} aria-live={countdown.isLive ? 'polite' : 'off'}>
          {countdown.isLive ? (
            <div className={`${styles.livePill} ${styles.liveTransition}`}>
              <Sparkles size={16} strokeWidth={1.75} className={styles.liveIcon} aria-hidden="true" />
              <span>Building in Progress · 2027</span>
            </div>
          ) : (
            <>
              <div
                className={`${styles.countdownRow} ${showDays ? styles.rowFour : styles.rowThree}`}
                role="timer"
                aria-label="Countdown to New Year 2027 IST"
              >
                {tiles.map((tile, index) => (
                  <React.Fragment key={tile.key}>
                    <div className={styles.tile}>
                      <span className={styles.digit}>{tile.value}</span>
                      <span className={styles.unit}>{tile.label}</span>
                    </div>
                    {index < tiles.length - 1 && (
                      <span className={styles.separator} aria-hidden="true">
                        :
                      </span>
                    )}
                  </React.Fragment>
                ))}
              </div>
              <p className={styles.timezoneNote}>IST (UTC+5:30)</p>
            </>
          )}
        </section>

        {/* Supporting Line */}
        {!countdown.isLive && (
          <p className={styles.supportingLine}>
            A fresh chapter is in progress. Checking back soon.
          </p>
        )}
      </main>

      <footer className={styles.footer}>© 2027</footer>
    </div>
  );
}

export default App;
