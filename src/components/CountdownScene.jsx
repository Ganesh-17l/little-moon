import React, { useEffect, useRef } from 'react';
import styles from './CountdownScene.module.css';

function createStars(width, height) {
  const count = Math.min(130, Math.max(70, Math.floor((width * height) / 8600)));
  return Array.from({ length: count }, () => ({
    x: Math.random() * width,
    y: Math.random() * height * 0.72,
    r: 0.65 + Math.random() * 1.4,
    baseAlpha: 0.32 + Math.random() * 0.6,
    phase: Math.random() * Math.PI * 2,
    speed: 0.8 + Math.random() * 1.5,
    warm: Math.random() < 0.34,
  }));
}

function createFireflies(width, height) {
  const count = Math.min(30, Math.max(16, Math.floor(width / 46)));
  return Array.from({ length: count }, () => ({
    x: Math.random() * width,
    y: height * (0.68 + Math.random() * 0.32),
    r: 0.9 + Math.random() * 1.4,
    vx: (Math.random() - 0.5) * 0.14,
    vy: -(0.07 + Math.random() * 0.15),
    phase: Math.random() * Math.PI * 2,
    alpha: 0.32 + Math.random() * 0.45,
  }));
}

// Tiny distant warm lights nestled gently along the shadowed ridge curve
const RIDGE_LIGHTS = [
  { left: '14%', bottom: '17%', delay: '0.2s' },
  { left: '23%', bottom: '14.5%', delay: '1.1s' },
  { left: '34%', bottom: '12.5%', delay: '2.4s' },
  { left: '52%', bottom: '13%', delay: '0.8s' },
  { left: '66%', bottom: '15.5%', delay: '1.7s' },
  { left: '78%', bottom: '14%', delay: '2.9s' },
  { left: '86%', bottom: '16.5%', delay: '0.5s' },
];

function CelestialAstrolabe() {
  return (
    <div className={styles.astrolabeWrap} aria-hidden="true">
      <svg className={styles.astrolabeSvg} viewBox="0 0 560 560" fill="none">
        <circle cx="280" cy="280" r="242" stroke="rgba(246, 210, 162, 0.12)" strokeWidth="1" />
        <circle
          cx="280"
          cy="280"
          r="214"
          stroke="rgba(246, 210, 162, 0.08)"
          strokeWidth="0.9"
          strokeDasharray="3 14"
        />
        {/* Cardinal hairline ticks */}
        <path
          d="M280 22 V44 M280 516 V538 M22 280 H44 M516 280 H538"
          stroke="rgba(246, 210, 162, 0.2)"
          strokeWidth="1"
          strokeLinecap="round"
        />
        {/* Tiny cardinal 4-point star sparkles */}
        <circle cx="280" cy="38" r="2" fill="rgba(255, 243, 176, 0.44)" />
        <circle cx="280" cy="522" r="1.6" fill="rgba(255, 243, 176, 0.3)" />
        <circle cx="38" cy="280" r="1.6" fill="rgba(243, 182, 207, 0.32)" />
        <circle cx="522" cy="280" r="1.6" fill="rgba(243, 182, 207, 0.32)" />
      </svg>
    </div>
  );
}

function GoldenCrescentMoon() {
  return (
    <div className={styles.moonAnchor} aria-hidden="true">
      <svg className={styles.moonSvg} viewBox="0 0 180 180" width="144" height="144" fill="none">
        <defs>
          <filter id="crescentEdgeGlow2" x="-60%" y="-60%" width="220%" height="220%">
            <feGaussianBlur in="SourceGraphic" stdDeviation="3.4" result="tight" />
            <feGaussianBlur in="SourceGraphic" stdDeviation="10.5" result="soft" />
            <feColorMatrix
              in="soft"
              type="matrix"
              values="1 0 0 0 0  0 0.88 0 0 0  0 0 0.48 0 0  0 0 0 0.44 0"
              result="softGold"
            />
            <feMerge>
              <feMergeNode in="softGold" />
              <feMergeNode in="tight" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <linearGradient id="crescentGold2" x1="118" y1="54" x2="72" y2="122" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFF3B0" />
            <stop offset="52%" stopColor="#F8D772" />
            <stop offset="100%" stopColor="#F5C449" />
          </linearGradient>
          <mask id="crescentCutout2">
            <rect x="0" y="0" width="180" height="180" fill="#000000" />
            <circle cx="90" cy="90" r="35" fill="#FFFFFF" />
            <circle cx="75" cy="83.5" r="31" fill="#000000" />
          </mask>
        </defs>
        <g transform="rotate(-18 90 90)" filter="url(#crescentEdgeGlow2)">
          <rect x="28" y="28" width="124" height="124" fill="url(#crescentGold2)" mask="url(#crescentCutout2)" />
        </g>
      </svg>

      <div className={styles.silkCloud1} />
      <div className={styles.silkCloud2} />
    </div>
  );
}

export default function CountdownScene({ blurred = false, prefersReducedMotion = false }) {
  const rootRef = useRef(null);
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const root = rootRef.current;
    if (!canvas || !root) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let rafId = null;
    let stars = [];
    let fireflies = [];

    const targetP = { x: 0, y: 0 };
    const currentP = { x: 0, y: 0 };
    let shootTimer = 3.2 + Math.random() * 3.8;
    let meteor = null;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      stars = createStars(width, height);
      fireflies = createFireflies(width, height);
    };

    const drawCircleGlow = (x, y, r, colorRgb, alpha) => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r * 2.5);
      g.addColorStop(0, `rgba(${colorRgb}, ${alpha.toFixed(3)})`);
      g.addColorStop(0.42, `rgba(${colorRgb}, ${(alpha * 0.36).toFixed(3)})`);
      g.addColorStop(1, `rgba(${colorRgb}, 0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r * 2.5, 0, Math.PI * 2);
      ctx.fill();
    };

    const drawStatic = () => {
      ctx.clearRect(0, 0, width, height);
      for (const s of stars) {
        drawCircleGlow(s.x, s.y, s.r, s.warm ? '255, 243, 176' : '250, 242, 238', s.baseAlpha);
      }
      for (const f of fireflies) {
        drawCircleGlow(f.x, f.y, f.r, '245, 196, 73', f.alpha * 0.78);
      }
    };

    resize();

    const handlePointerMove = (e) => {
      targetP.x = (e.clientX / Math.max(1, width)) * 2 - 1;
      targetP.y = (e.clientY / Math.max(1, height)) * 2 - 1;
    };

    if (prefersReducedMotion) {
      drawStatic();
      const onResizeStatic = () => {
        resize();
        drawStatic();
      };
      window.addEventListener('resize', onResizeStatic);
      return () => window.removeEventListener('resize', onResizeStatic);
    }

    let lastNow = performance.now();

    const tick = (now) => {
      const dtSec = Math.min(0.05, (now - lastNow) * 0.001);
      lastNow = now;
      const elapsed = now * 0.001;

      currentP.x += (targetP.x - currentP.x) * (1 - Math.exp(-3.2 * dtSec));
      currentP.y += (targetP.y - currentP.y) * (1 - Math.exp(-3.2 * dtSec));
      root.style.setProperty('--px', currentP.x.toFixed(4));
      root.style.setProperty('--py', currentP.y.toFixed(4));

      ctx.clearRect(0, 0, width, height);

      for (const s of stars) {
        const tw = 0.54 + 0.46 * Math.sin(elapsed * s.speed + s.phase);
        drawCircleGlow(
          s.x + currentP.x * -6,
          s.y + currentP.y * -4,
          s.r,
          s.warm ? '255, 243, 176' : '250, 242, 238',
          s.baseAlpha * tw
        );
      }

      shootTimer -= dtSec;
      if (shootTimer <= 0 && !meteor) {
        shootTimer = 8.4 + Math.random() * 2.4;
        meteor = {
          x: width * (0.1 + Math.random() * 0.5),
          y: height * (0.06 + Math.random() * 0.2),
          vx: 380 + Math.random() * 140,
          vy: 150 + Math.random() * 65,
          life: 0,
          maxLife: 0.72,
        };
      }

      if (meteor) {
        meteor.life += dtSec;
        meteor.x += meteor.vx * dtSec;
        meteor.y += meteor.vy * dtSec;
        const p = meteor.life / meteor.maxLife;
        const fade = p < 0.2 ? p / 0.2 : Math.max(0, 1 - (p - 0.2) / 0.8);
        const tailLen = 104;
        const tx = meteor.x - (meteor.vx / 400) * tailLen;
        const ty = meteor.y - (meteor.vy / 400) * tailLen;
        const grad = ctx.createLinearGradient(tx, ty, meteor.x, meteor.y);
        grad.addColorStop(0, 'rgba(255, 243, 176, 0)');
        grad.addColorStop(1, `rgba(255, 246, 214, ${(fade * 0.88).toFixed(3)})`);
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(meteor.x, meteor.y);
        ctx.stroke();
        drawCircleGlow(meteor.x, meteor.y, 1.8, '255, 248, 224', fade * 0.92);
        if (meteor.life >= meteor.maxLife) meteor = null;
      }

      for (const f of fireflies) {
        f.x += (f.vx + Math.sin(elapsed * 0.7 + f.phase) * 0.08) * (dtSec * 60);
        f.y += f.vy * (dtSec * 60);
        if (f.y < height * 0.56) {
          f.y = height + 8;
          f.x = Math.random() * width;
        }
        if (f.x < -10) f.x = width + 10;
        if (f.x > width + 10) f.x = -10;
        const pulse = 0.52 + 0.48 * Math.sin(elapsed * 2.1 + f.phase);
        drawCircleGlow(f.x, f.y, f.r, '245, 196, 73', f.alpha * pulse);
      }

      rafId = window.requestAnimationFrame(tick);
    };

    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', handlePointerMove);
    rafId = window.requestAnimationFrame(tick);

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', handlePointerMove);
    };
  }, [prefersReducedMotion]);

  return (
    <div
      ref={rootRef}
      className={`${styles.scene} ${blurred ? styles.sceneBlurred : ''}`}
      aria-hidden="true"
    >
      <div className={styles.sky} />
      <div className={styles.horizonGlow} />
      <div className={styles.atmosphereVignette} />

      <canvas ref={canvasRef} className={styles.starCanvas} />

      <CelestialAstrolabe />
      <GoldenCrescentMoon />

      {/* 3 Layered Misty Rolling Ridges */}
      <div className={styles.ridgeFar}>
        <svg viewBox="0 0 1440 300" preserveAspectRatio="none" fill="none">
          <defs>
            <linearGradient id="cdFarR2" x1="720" y1="70" x2="720" y2="300" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#6E3564" stopOpacity="0.76" />
              <stop offset="56%" stopColor="#351841" stopOpacity="0.94" />
              <stop offset="100%" stopColor="#140A23" />
            </linearGradient>
          </defs>
          <path
            d="M0 176 C160 128 290 92 436 124 C570 154 678 166 802 142 C946 114 1068 78 1228 118 C1320 140 1388 134 1440 120 L1440 300 L0 300 Z"
            fill="url(#cdFarR2)"
          />
          <path
            d="M0 176 C160 128 290 92 436 124 C570 154 678 166 802 142 C946 114 1068 78 1228 118 C1320 140 1388 134 1440 120"
            stroke="rgba(228, 140, 100, 0.42)"
            strokeWidth="1.6"
          />
        </svg>
      </div>

      <div className={styles.ridgeMid}>
        <svg viewBox="0 0 1440 240" preserveAspectRatio="none" fill="none">
          <defs>
            <linearGradient id="cdMidR2" x1="720" y1="60" x2="720" y2="240" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#2F163B" stopOpacity="0.95" />
              <stop offset="65%" stopColor="#1A0C2A" />
              <stop offset="100%" stopColor="#0C0617" />
            </linearGradient>
          </defs>
          <path
            d="M0 128 C210 88 380 152 612 132 C806 116 998 78 1218 116 C1318 134 1388 122 1440 110 L1440 240 L0 240 Z"
            fill="url(#cdMidR2)"
          />
        </svg>
      </div>

      {/* Tiny warm twinkling distant lights along shadowed ridge */}
      <div className={styles.ridgeLightsLayer}>
        {RIDGE_LIGHTS.map((pt, idx) => (
          <span
            key={idx}
            className={styles.ridgeDot}
            style={{ left: pt.left, bottom: pt.bottom, animationDelay: pt.delay }}
          />
        ))}
      </div>

      <div className={styles.ridgeNear}>
        <svg viewBox="0 0 1440 160" preserveAspectRatio="none" fill="none">
          <path
            d="M0 96 C260 66 520 122 820 96 C1080 74 1280 98 1440 86 L1440 160 L0 160 Z"
            fill="#090514"
          />
        </svg>
      </div>

      {/* Graceful Curved Outer Corner Botanical Silhouettes */}
      <div className={styles.cornerFlora}>
        <svg className={styles.floraLeft} viewBox="0 0 320 180" fill="none" preserveAspectRatio="xMinYMax meet">
          <g className={styles.swayL}>
            <path d="M4 180 Q2 110 38 42 Q20 118 28 180 Z" fill="#060410" />
            <path d="M28 180 Q22 88 74 24 Q46 100 50 180 Z" fill="#070412" />
            <path d="M58 180 Q76 112 118 58 Q88 124 84 180 Z" fill="#0A0516" />
            <path d="M96 180 Q118 122 152 84" stroke="#090514" strokeWidth="2.2" strokeLinecap="round" />
            <circle cx="154" cy="82" r="5" fill="#351845" />
            <circle cx="154" cy="81" r="2.3" fill="#F5C449" opacity="0.62" />
            <path d="M138 180 Q162 134 196 112" stroke="#080512" strokeWidth="1.9" strokeLinecap="round" />
            <circle cx="198" cy="110" r="3.8" fill="#853860" opacity="0.72" />
          </g>
        </svg>

        <svg className={styles.floraRight} viewBox="0 0 320 180" fill="none" preserveAspectRatio="xMaxYMax meet">
          <g className={styles.swayR}>
            <path d="M316 180 Q318 110 282 40 Q300 118 292 180 Z" fill="#060410" />
            <path d="M292 180 Q298 86 246 24 Q274 100 270 180 Z" fill="#070412" />
            <path d="M262 180 Q244 114 202 60 Q232 124 236 180 Z" fill="#0A0516" />
            <path d="M224 180 Q202 124 168 86" stroke="#090514" strokeWidth="2.2" strokeLinecap="round" />
            <circle cx="166" cy="84" r="5" fill="#351845" />
            <circle cx="166" cy="83" r="2.3" fill="#FFF3B0" opacity="0.58" />
            <path d="M182 180 Q158 136 124 114" stroke="#080512" strokeWidth="1.9" strokeLinecap="round" />
            <circle cx="122" cy="112" r="3.8" fill="#F3B6CF" opacity="0.62" />
          </g>
        </svg>
      </div>
    </div>
  );
}
