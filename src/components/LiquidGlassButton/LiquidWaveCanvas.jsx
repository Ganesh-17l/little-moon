import React, { useEffect, useRef } from 'react';
import { LIQUID_FRAGMENT_SHADER, LIQUID_VERTEX_SHADER } from './liquidShader';

function cloneStops(src) {
  return {
    c1: [...src.c1],
    c2: [...src.c2],
    c3: [...src.c3],
    c4: [...src.c4],
    c5: [...src.c5],
    c6: [...src.c6],
  };
}

function lerpVec3InPlace(cur, target, t) {
  cur[0] += (target[0] - cur[0]) * t;
  cur[1] += (target[1] - cur[1]) * t;
  cur[2] += (target[2] - cur[2]) * t;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function mixVec3(c1, c2, t) {
  return [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)];
}

function vec3ToRgba(c, alpha = 1) {
  return `rgba(${Math.round(c[0] * 255)}, ${Math.round(c[1] * 255)}, ${Math.round(c[2] * 255)}, ${alpha})`;
}

function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function createProgram(gl) {
  const vert = compileShader(gl, gl.VERTEX_SHADER, LIQUID_VERTEX_SHADER);
  const frag = compileShader(gl, gl.FRAGMENT_SHADER, LIQUID_FRAGMENT_SHADER);
  if (!vert || !frag) {
    if (vert) gl.deleteShader(vert);
    if (frag) gl.deleteShader(frag);
    return null;
  }

  const program = gl.createProgram();
  if (!program) {
    gl.deleteShader(vert);
    gl.deleteShader(frag);
    return null;
  }

  gl.attachShader(program, vert);
  gl.attachShader(program, frag);
  gl.linkProgram(program);

  gl.deleteShader(vert);
  gl.deleteShader(frag);

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }

  return program;
}

/**
 * Automatic HTML5 2D Canvas fluid-ribbon fallback driven by the 6 lerped c1-c6 stops.
 */
function render2DFallback(ctx, width, height, state, nowSec) {
  const hov = state.hover;
  const act = state.active;
  const pal = state.colors;

  let baseTop = mixVec3(pal.c6, pal.c4, hov);
  let baseMid = mixVec3(pal.c6, pal.c3, hov);
  let waveCol = mixVec3(pal.c5, pal.c4, hov);

  baseTop = mixVec3(baseTop, pal.c2, act);
  baseMid = mixVec3(baseMid, pal.c3, act);
  waveCol = mixVec3(waveCol, pal.c2, act);

  const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
  bgGrad.addColorStop(0, vec3ToRgba(baseTop, 0.88));
  bgGrad.addColorStop(0.5, vec3ToRgba(baseMid, 0.94));
  bgGrad.addColorStop(1, vec3ToRgba(baseTop, 0.92));
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  const t = state.phaseTime;
  const pullY = (0.5 - state.my) * 10 * state.mInfluence;
  const energy = 1 + 0.35 * hov;

  const drawRibbon = (offsetFrac, amp, speed, alpha, highlight) => {
    ctx.beginPath();
    const steps = 36;
    for (let i = 0; i <= steps; i += 1) {
      const fx = i / steps;
      const d = (fx - 0.43) / 0.34;
      const valley = Math.exp(-(d * d));
      const baseNormalized =
        offsetFrac + 0.36 * valley - 0.1 * Math.max(0, (fx - 0.52) * 2);
      const md = (fx - state.mx) / 0.25;
      const waveOffset =
        Math.sin(fx * 5.0 - t * speed + offsetFrac * 4) * (amp * energy) +
        pullY * Math.exp(-(md * md));
      const py = baseNormalized * height + waveOffset;
      if (i === 0) ctx.moveTo(0, py);
      else ctx.lineTo(fx * width, py);
    }

    if (highlight) {
      ctx.strokeStyle = `rgba(255, 255, 255, ${0.52 * (1 - 0.65 * hov)})`;
      ctx.lineWidth = Math.max(1.5, height * 0.02);
      ctx.stroke();
    }

    ctx.lineTo(width, height + 10);
    ctx.lineTo(0, height + 10);
    ctx.closePath();
    ctx.fillStyle = vec3ToRgba(waveCol, alpha);
    ctx.fill();
  };

  drawRibbon(0.4, height * 0.04, 0.76, 0.42 + 0.16 * hov, true);
  drawRibbon(0.55, height * 0.032, 0.58, 0.28 + 0.14 * hov, false);
  drawRibbon(0.72, height * 0.025, 0.45, 0.24 + 0.14 * hov, false);

  if (state.clickStartSec !== null) {
    const age = nowSec - state.clickStartSec;
    if (age >= 0 && age < 1.2) {
      const r = age * Math.max(width, height) * 1.1;
      const cx = state.clickX * width;
      const cy = (1 - state.clickY) * height;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle = vec3ToRgba(pal.c6, Math.max(0, 0.65 * (1 - age / 1.2)));
      ctx.lineWidth = Math.max(2, height * 0.05);
      ctx.stroke();
    }
  }
}

export const LiquidWaveCanvas = ({
  isHovered,
  isActive,
  isFocused,
  colors,
  mousePosRef,
  clickTrigger,
  prefersReducedMotion,
  onRendererDetected,
}) => {
  const canvasRef = useRef(null);
  const targetsRef = useRef({
    isHovered,
    isActive,
    isFocused,
    colors,
    clickTrigger,
    prefersReducedMotion,
  });

  useEffect(() => {
    targetsRef.current = {
      isHovered,
      isActive,
      isFocused,
      colors,
      clickTrigger,
      prefersReducedMotion,
    };
  }, [isHovered, isActive, isFocused, colors, clickTrigger, prefersReducedMotion]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    let isDisposed = false;
    let isInViewport = true;
    let isTabVisible =
      typeof document !== 'undefined' ? document.visibilityState === 'visible' : true;
    let rafId = null;
    let lastTimestamp = performance.now();

    const state = {
      hover: isHovered ? 1 : 0,
      active: isActive ? 1 : 0,
      focus: isFocused ? 1 : 0,
      mx: 0.5,
      my: 0.55,
      mInfluence: 0,
      phaseTime: Math.random() * 8,
      lastClickId: -1,
      clickStartSec: null,
      clickX: 0.5,
      clickY: 0.5,
      colors: cloneStops(colors),
    };

    let gl = null;
    let program = null;
    let vao = null;
    let ctx2d = null;
    let uniforms = null;

    const initWebGL = () => {
      try {
        gl = canvas.getContext('webgl2', {
          alpha: true,
          premultipliedAlpha: true,
          antialias: true,
          powerPreference: 'high-performance',
        });
      } catch {
        gl = null;
      }

      if (gl) {
        program = createProgram(gl);
        if (!program) {
          gl = null;
        }
      }

      if (gl && program) {
        vao = gl.createVertexArray();
        const names = [
          'uResolution',
          'uTime',
          'uHover',
          'uActive',
          'uFocus',
          'uMouse',
          'uMouseInfluence',
          'uClickPos',
          'uClickTime',
          'uC1',
          'uC2',
          'uC3',
          'uC4',
          'uC5',
          'uC6',
        ];
        uniforms = {};
        for (const name of names) {
          uniforms[name] = gl.getUniformLocation(program, name);
        }
        onRendererDetected?.('webgl2');
      } else {
        ctx2d = canvas.getContext('2d');
        onRendererDetected?.('canvas2d');
      }
    };

    const syncCanvasSize = () => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.max(1, Math.round(rect.width * dpr));
      const targetH = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
    };

    initWebGL();
    syncCanvasSize();

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => syncCanvasSize())
        : null;
    resizeObserver?.observe(canvas);

    const intersectionObserver =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              const entry = entries[0];
              isInViewport = entry ? entry.isIntersecting : true;
              if (isInViewport && isTabVisible && rafId === null && !isDisposed) {
                lastTimestamp = performance.now();
                rafId = window.requestAnimationFrame(tick);
              }
            },
            { threshold: 0.01 }
          )
        : null;
    intersectionObserver?.observe(canvas);

    const handleVisibilityChange = () => {
      isTabVisible = document.visibilityState === 'visible';
      if (isTabVisible && isInViewport && rafId === null && !isDisposed) {
        lastTimestamp = performance.now();
        rafId = window.requestAnimationFrame(tick);
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    const handleContextLost = (e) => {
      e.preventDefault();
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const handleContextRestored = () => {
      initWebGL();
      syncCanvasSize();
      if (isInViewport && isTabVisible && rafId === null && !isDisposed) {
        lastTimestamp = performance.now();
        rafId = window.requestAnimationFrame(tick);
      }
    };

    canvas.addEventListener('webglcontextlost', handleContextLost);
    canvas.addEventListener('webglcontextrestored', handleContextRestored);

    function tick(nowMs) {
      if (isDisposed || !isInViewport || !isTabVisible) {
        rafId = null;
        return;
      }

      const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastTimestamp) / 1000));
      lastTimestamp = nowMs;
      const nowSec = nowMs / 1000;

      const tgt = targetsRef.current;
      const alphaFast = 1 - Math.exp(-dt / 0.115);
      const alphaColor = 1 - Math.exp(-dt * 5.0);
      const alphaMouse = 1 - Math.exp(-dt / 0.095);

      state.hover = lerp(state.hover, tgt.isHovered ? 1 : 0, alphaFast);
      state.active = lerp(state.active, tgt.isActive ? 1 : 0, 1 - Math.exp(-dt / 0.075));
      state.focus = lerp(state.focus, tgt.isFocused ? 1 : 0, alphaFast);

      Object.keys(state.colors).forEach((stopKey) => {
        lerpVec3InPlace(state.colors[stopKey], tgt.colors[stopKey], alphaColor);
      });

      const currentMouse = mousePosRef.current;
      state.mx = lerp(state.mx, currentMouse.x, alphaMouse);
      state.my = lerp(state.my, 1 - currentMouse.y, alphaMouse);
      state.mInfluence = lerp(
        state.mInfluence,
        currentMouse.active && !tgt.prefersReducedMotion ? 1 : 0,
        alphaFast
      );

      if (tgt.clickTrigger && tgt.clickTrigger.id !== state.lastClickId) {
        state.lastClickId = tgt.clickTrigger.id;
        state.clickStartSec = nowSec;
        state.clickX = tgt.clickTrigger.x;
        state.clickY = 1 - tgt.clickTrigger.y;
      }

      const motionScale = tgt.prefersReducedMotion ? 0.16 : 0.78;
      const flowSpeed = 1.0 + 0.45 * state.hover;
      state.phaseTime += dt * flowSpeed * motionScale;

      const clickAge = state.clickStartSec !== null ? nowSec - state.clickStartSec : -1.0;

      if (gl && program && uniforms) {
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.disable(gl.BLEND);
        gl.useProgram(program);
        if (vao) gl.bindVertexArray(vao);

        gl.uniform2f(uniforms.uResolution, canvas.width, canvas.height);
        gl.uniform1f(uniforms.uTime, state.phaseTime);
        gl.uniform1f(uniforms.uHover, state.hover);
        gl.uniform1f(uniforms.uActive, state.active);
        gl.uniform1f(uniforms.uFocus, state.focus);
        gl.uniform2f(uniforms.uMouse, state.mx, state.my);
        gl.uniform1f(uniforms.uMouseInfluence, state.mInfluence);
        gl.uniform2f(uniforms.uClickPos, state.clickX, state.clickY);
        gl.uniform1f(uniforms.uClickTime, clickAge);

        gl.uniform3fv(uniforms.uC1, state.colors.c1);
        gl.uniform3fv(uniforms.uC2, state.colors.c2);
        gl.uniform3fv(uniforms.uC3, state.colors.c3);
        gl.uniform3fv(uniforms.uC4, state.colors.c4);
        gl.uniform3fv(uniforms.uC5, state.colors.c5);
        gl.uniform3fv(uniforms.uC6, state.colors.c6);

        gl.drawArrays(gl.TRIANGLES, 0, 3);
        if (vao) gl.bindVertexArray(null);
      } else if (ctx2d) {
        render2DFallback(ctx2d, canvas.width, canvas.height, state, nowSec);
      }

      rafId = window.requestAnimationFrame(tick);
    }

    rafId = window.requestAnimationFrame(tick);

    return () => {
      isDisposed = true;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      canvas.removeEventListener('webglcontextrestored', handleContextRestored);

      if (gl) {
        if (vao) gl.deleteVertexArray(vao);
        if (program) gl.deleteProgram(program);
      }
    };
  }, [mousePosRef, onRendererDetected]);

  return <canvas ref={canvasRef} className="bu-webgl-canvas" aria-hidden="true" />;
};

export default LiquidWaveCanvas;
