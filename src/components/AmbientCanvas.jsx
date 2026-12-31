import React, { useEffect, useRef } from 'react';

function createMotes(width, height, mood) {
  const count = Math.min(48, Math.max(24, Math.floor((width * height) / 28000)));
  const isWarm = mood === 'letter';
  const palette = ['246, 210, 162', '243, 182, 207', '250, 242, 238'];

  return Array.from({ length: count }, (_, idx) => {
    const isPetal = isWarm && idx % 5 === 0;
    const isBokeh = isWarm && !isPetal && idx % 7 === 0;
    const color = palette[idx % palette.length];
    return {
      x: Math.random() * width,
      y: Math.random() * height,
      r: isBokeh ? 14 + Math.random() * 20 : isPetal ? 3 + Math.random() * 2.2 : 0.75 + Math.random() * 1.4,
      vx: (Math.random() - 0.5) * (isPetal ? 0.24 : 0.1),
      vy: -(isBokeh ? 0.05 + Math.random() * 0.07 : isPetal ? 0.16 + Math.random() * 0.2 : 0.07 + Math.random() * 0.15),
      baseAlpha: isBokeh ? 0.045 + Math.random() * 0.04 : isPetal ? 0.22 + Math.random() * 0.18 : 0.22 + Math.random() * 0.42,
      phase: Math.random() * Math.PI * 2,
      twinkle: 0.35 + Math.random() * 0.65,
      rot: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 0.015,
      isBokeh,
      isPetal,
      color,
    };
  });
}

function createEmberBurst(width, height) {
  const originX = width * 0.5;
  const originY = height * 0.46;
  const count = 88;
  const palette = ['246, 210, 162', '250, 242, 238', '243, 182, 207', '242, 169, 126'];

  return Array.from({ length: count }, (_, idx) => {
    const angle = (Math.PI * 2 * idx) / count + (Math.random() - 0.5) * 0.26;
    const speed = 1.4 + Math.random() * 4.5;
    const maxLife = 95 + Math.random() * 80;
    return {
      x: originX,
      y: originY,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 1.25,
      r: 0.85 + Math.random() * 1.85,
      life: maxLife,
      maxLife,
      color: palette[idx % palette.length],
    };
  });
}

export default function AmbientCanvas({
  mood = 'twilight',
  burstTrigger = 0,
  prefersReducedMotion = false,
  className = '',
}) {
  const canvasRef = useRef(null);
  const lastBurstRef = useRef(0);
  const burstQueuedRef = useRef(false);

  useEffect(() => {
    if (burstTrigger > 0 && burstTrigger !== lastBurstRef.current) {
      lastBurstRef.current = burstTrigger;
      if (!prefersReducedMotion) {
        burstQueuedRef.current = true;
      }
    }
  }, [burstTrigger, prefersReducedMotion]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let rafId = null;
    let motes = [];
    let burst = [];

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      motes = createMotes(width, height, mood);
    };

    const drawStatic = () => {
      ctx.clearRect(0, 0, width, height);
      for (const m of motes) {
        if (m.isPetal || m.isBokeh) continue;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${m.color}, ${m.baseAlpha.toFixed(3)})`;
        ctx.fill();
      }
    };

    resize();

    if (prefersReducedMotion) {
      drawStatic();
      const onResize = () => {
        resize();
        drawStatic();
      };
      window.addEventListener('resize', onResize);
      return () => window.removeEventListener('resize', onResize);
    }

    let lastNow = performance.now();

    const tick = (now) => {
      const dt = Math.min(2.2, Math.max(0.5, (now - lastNow) / 16.667));
      lastNow = now;
      const elapsedSec = now * 0.001;

      ctx.clearRect(0, 0, width, height);

      for (const m of motes) {
        m.x += (m.vx + Math.sin(elapsedSec * 0.48 + m.phase) * (m.isPetal ? 0.16 : 0.03)) * dt;
        m.y += m.vy * dt;
        m.rot += m.rotSpeed * dt;

        const pad = m.isBokeh ? m.r + 18 : 14;
        if (m.y < -pad) {
          m.y = height + pad;
          m.x = Math.random() * width;
        }
        if (m.x < -pad) m.x = width + pad;
        if (m.x > width + pad) m.x = -pad;

        const alpha = m.baseAlpha * (0.62 + 0.38 * Math.sin(elapsedSec * m.twinkle + m.phase));

        if (m.isBokeh) {
          const g = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, m.r);
          g.addColorStop(0, `rgba(${m.color}, ${alpha.toFixed(3)})`);
          g.addColorStop(1, `rgba(${m.color}, 0)`);
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
          ctx.fill();
        } else if (m.isPetal) {
          ctx.save();
          ctx.translate(m.x, m.y);
          ctx.rotate(m.rot);
          ctx.fillStyle = `rgba(${m.color}, ${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.ellipse(0, 0, m.r * 1.4, m.r * 0.65, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else {
          ctx.beginPath();
          ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${m.color}, ${alpha.toFixed(3)})`;
          ctx.fill();
        }
      }

      if (burstQueuedRef.current) {
        burstQueuedRef.current = false;
        burst = createEmberBurst(width, height);
      }

      if (burst.length > 0) {
        let write = 0;
        for (let i = 0; i < burst.length; i += 1) {
          const p = burst[i];
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vx *= Math.pow(0.974, dt);
          p.vy = p.vy * Math.pow(0.974, dt) + 0.024 * dt;
          p.life -= dt;
          if (p.life <= 0) continue;

          const prog = p.life / p.maxLife;
          const alpha = Math.pow(prog, 1.35) * 0.9;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * (0.55 + 0.45 * prog), 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${p.color}, ${alpha.toFixed(3)})`;
          ctx.fill();
          burst[write] = p;
          write += 1;
        }
        burst.length = write;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    window.addEventListener('resize', resize);
    rafId = window.requestAnimationFrame(tick);

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [mood, prefersReducedMotion]);

  return <canvas ref={canvasRef} className={className} aria-hidden="true" />;
}
