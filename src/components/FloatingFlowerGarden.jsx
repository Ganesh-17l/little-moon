import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ArrowRight, BookOpen, Moon, Sun, Volume2, VolumeX } from 'lucide-react';
import { SURPRISE_CONFIG } from '../config/surpriseConfig';
import {
  playBloomNote,
  playSkyMorphShimmer,
  startGardenAmbience,
  stopGardenAmbience,
  updateGardenAmbience,
} from '../utils/chimeAudio';
import { ATLAS_GRID, loadRealFlowerAtlases } from '../garden/flowerAtlas';
import {
  FIREFLY_FRAGMENT_SHADER,
  FIREFLY_VERTEX_SHADER,
  FLASH_FRAGMENT_SHADER,
  FLASH_VERTEX_SHADER,
  FLOWER_FRAGMENT_SHADER,
  FLOWER_VERTEX_SHADER,
  GRASS_FRAGMENT_SHADER,
  GRASS_VERTEX_SHADER,
  GROUND_FRAGMENT_SHADER,
  GROUND_VERTEX_SHADER,
  MOON_FRAGMENT_SHADER,
  MOON_VERTEX_SHADER,
  POLLEN_FRAGMENT_SHADER,
  POLLEN_VERTEX_SHADER,
  RIDGE_FRAGMENT_SHADER,
  RIDGE_VERTEX_SHADER,
  SKY_FRAGMENT_SHADER,
  SKY_VERTEX_SHADER,
  STEM_FRAGMENT_SHADER,
  STEM_VERTEX_SHADER,
  STRUCTURE_FRAGMENT_SHADER,
  STRUCTURE_VERTEX_SHADER,
  TAP_SPARK_FRAGMENT_SHADER,
  TAP_SPARK_VERTEX_SHADER,
} from '../garden/meadowShaders';
import styles from './FloatingFlowerGarden.module.css';

function terrainY(x, z) {
  const bowl = Math.min(1, Math.hypot(x * 0.022, (z + 8) * 0.02));
  const und =
    Math.sin(x * 0.09) * Math.cos(z * 0.08) * 0.9 +
    Math.sin((x + z) * 0.055) * 0.58 +
    Math.cos((x - z) * 0.13) * 0.22;
  return und * (0.38 + bowl * 0.92) + bowl * bowl * 1.9;
}

function formatTwilightClock(phase) {
  const startMin = 19 * 60 + 10;
  const endMin = 20 * 60 + 54;
  const totalMin = Math.round(startMin + Math.min(1, Math.max(0, phase)) * (endMin - startMin));
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function heartCurve(cx, cy, cz, scale, count = 36) {
  const pts = [];
  for (let i = 0; i < count; i += 1) {
    const t = (i / count) * Math.PI * 2;
    const x = 16 * Math.pow(Math.sin(t), 3);
    const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    pts.push(new THREE.Vector3(cx + (x / 16) * scale, cy + (y / 16) * scale, cz));
  }
  return pts;
}

function drawTrackedText(ctx, text, cx, cy, trackingPx) {
  const chars = [...text];
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const totalW = widths.reduce((a, b) => a + b, 0) + trackingPx * Math.max(0, chars.length - 1);
  let x = cx - totalW / 2;
  ctx.textAlign = 'left';
  chars.forEach((ch, idx) => {
    ctx.fillText(ch, x, cy);
    x += widths[idx] + trackingPx;
  });
  ctx.textAlign = 'center';
}

function samplePhraseTargets(phraseIndex, textCount, hearts, isMobile) {
  const canvas = document.createElement('canvas');
  const cw = 1024;
  const ch = 500;
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, cw, ch);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#ffffff';

  if (phraseIndex === 0) {
    ctx.font = '400 232px "Great Vibes", cursive';
    ctx.fillText('For You', cw / 2, ch * 0.5);
    if (!isMobile) {
      ctx.lineWidth = 1.2;
      ctx.strokeText('For You', cw / 2, ch * 0.5);
    }
  } else if (phraseIndex === 1) {
    if (isMobile) {
      // Generous ~1.35x line separation so capitalized cursive loops stay razor-sharp
      ctx.font = '400 164px "Great Vibes", cursive';
      ctx.fillText('My Little', cw / 2, ch * 0.27);
      ctx.fillText('Sister', cw / 2, ch * 0.72);
    } else {
      ctx.font = '400 166px "Great Vibes", cursive';
      ctx.fillText('My Little Sister', cw / 2, ch * 0.5);
      ctx.lineWidth = 1.2;
      ctx.strokeText('My Little Sister', cw / 2, ch * 0.5);
    }
  } else {
    ctx.font = '400 172px "Great Vibes", cursive';
    ctx.fillText('New Year', cw / 2, ch * 0.28);
    // Crisp sculpted Cinzel 500 Roman capitals "2027" with wide tracking
    ctx.font = '500 132px "Cinzel", Georgia, serif';
    drawTrackedText(ctx, '2027', cw / 2, ch * 0.74, 18);
  }

  const img = ctx.getImageData(0, 0, cw, ch).data;
  const candidates = [];
  const step = 3;
  for (let y = 0; y < ch; y += step) {
    for (let x = 0; x < cw; x += step) {
      if (img[(y * cw + x) * 4 + 3] > 140) {
        candidates.push([x / cw - 0.5, 0.5 - y / ch]);
      }
    }
  }

  for (let i = candidates.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = candidates[i];
    candidates[i] = candidates[j];
    candidates[j] = tmp;
  }

  // Span ~84% portrait mobile / ~56% desktop; lifted optically on mobile (~42% from top)
  const worldWidth = isMobile ? 7.5 : 13.6;
  const worldHeight = worldWidth * (ch / cw);
  const centerY = isMobile ? 6.95 : 6.05;
  const planeZ = -10.2;

  const out = new Float32Array((textCount + hearts.length) * 3);
  for (let i = 0; i < textCount; i += 1) {
    const c = candidates.length > 0 ? candidates[i % candidates.length] : [0, 0];
    out[i * 3] = c[0] * worldWidth + (Math.random() - 0.5) * 0.024;
    out[i * 3 + 1] = centerY + c[1] * worldHeight + (Math.random() - 0.5) * 0.024;
    out[i * 3 + 2] = planeZ + (Math.random() - 0.5) * 0.1;
  }
  for (let j = 0; j < hearts.length; j += 1) {
    const idx = textCount + j;
    out[idx * 3] = hearts[j].x;
    out[idx * 3 + 1] = hearts[j].y;
    out[idx * 3 + 2] = hearts[j].z;
  }
  return out;
}

// 4-5 smaller delicate well-spaced hearts on mobile, explicitly >= 2.2u clear of projected moon
function createHeartSet(isMobile) {
  const cy = isMobile ? 6.95 : 6.05;
  const pz = -10.2;
  if (isMobile) {
    // Projected mobile moon at z = -10.2 sits near (+2.32, +11.9) — keep all hearts strictly far left/below!
    return [
      ...heartCurve(-2.25, cy + 2.0, pz, 0.36, 36),
      ...heartCurve(-0.15, cy + 2.3, pz, 0.3, 32),
      ...heartCurve(-2.35, cy - 1.75, pz, 0.32, 34),
      ...heartCurve(0.15, cy - 2.05, pz, 0.28, 30),
      ...heartCurve(2.2, cy - 1.65, pz, 0.3, 32),
    ];
  }
  return [
    ...heartCurve(-5.9, cy + 1.65, pz, 0.62, 40),
    ...heartCurve(-2.6, cy + 2.45, pz, 0.5, 36),
    ...heartCurve(0.9, cy + 2.3, pz, 0.44, 34),
    ...heartCurve(4.2, cy + 1.25, pz, 0.52, 38),
    ...heartCurve(-4.1, cy - 1.65, pz, 0.42, 34),
    ...heartCurve(2.6, cy - 1.8, pz, 0.4, 34),
  ];
}

function createCuppedBlossomGeometry() {
  const geo = new THREE.PlaneGeometry(1.0, 1.0, 6, 6);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const r = Math.hypot(x, y);
    const ang = Math.atan2(y, x);
    pos.setZ(i, -r * r * 0.28 + Math.sin(ang * 5.0) * r * r * 0.045);
  }
  geo.computeVertexNormals();
  return geo;
}

function createCurvedStemGeometry() {
  const geo = new THREE.PlaneGeometry(0.046, 1.0, 1, 5);
  geo.translate(0, 0.5, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const y = pos.getY(i);
    pos.setX(i, pos.getX(i) * (1.0 - y * 0.35));
    pos.setZ(i, Math.sin(y * Math.PI) * 0.045);
  }
  geo.computeVertexNormals();
  return geo;
}

function createSeededRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Seamless tileable 512x512 procedural meadow turf texture (soil/moss/olive/emerald + grass strokes + clover/straw).
 */
function createMeadowTurfTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rng = createSeededRandom(20270101);

  ctx.fillStyle = '#24351f';
  ctx.fillRect(0, 0, size, size);

  const offsets = [-size, 0, size];
  const patchColors = [
    [45, 42, 28, 0.24], // warm loam soil
    [43, 74, 38, 0.26], // damp moss
    [70, 88, 42, 0.22], // warm olive
    [24, 56, 32, 0.28], // deep emerald
    [54, 82, 44, 0.2], // lush meadow patch
  ];

  for (let i = 0; i < 220; i += 1) {
    const cx = rng() * size;
    const cy = rng() * size;
    const r = 24 + rng() * 68;
    const [cr, cg, cb, ca] = patchColors[i % patchColors.length];
    for (let ox = 0; ox < offsets.length; ox += 1) {
      for (let oy = 0; oy < offsets.length; oy += 1) {
        const px = cx + offsets[ox];
        const py = cy + offsets[oy];
        if (px + r < 0 || px - r > size || py + r < 0 || py - r > size) continue;
        const grad = ctx.createRadialGradient(px, py, 0, px, py, r);
        grad.addColorStop(0, `rgba(${cr}, ${cg}, ${cb}, ${ca})`);
        grad.addColorStop(1, `rgba(${cr}, ${cg}, ${cb}, 0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Hundreds of short overlapping darker/lighter directional grass strokes (wrapped for seamless tiling)
  const strokePalette = ['#1b2f19', '#2b4c24', '#3d662d', '#4d7734', '#657c35', '#213a1e'];
  ctx.lineCap = 'round';
  for (let i = 0; i < 1800; i += 1) {
    const x0 = rng() * size;
    const y0 = rng() * size;
    const len = 7 + rng() * 15;
    const ang = -Math.PI * 0.5 + (rng() - 0.5) * 1.1;
    const x1 = x0 + Math.cos(ang) * len;
    const y1 = y0 + Math.sin(ang) * len;
    ctx.strokeStyle = strokePalette[Math.floor(rng() * strokePalette.length)];
    ctx.globalAlpha = 0.25 + rng() * 0.38;
    ctx.lineWidth = 0.9 + rng() * 1.5;

    for (let ox = 0; ox < offsets.length; ox += 1) {
      for (let oy = 0; oy < offsets.length; oy += 1) {
        const sx = x0 + offsets[ox];
        const sy = y0 + offsets[oy];
        const ex = x1 + offsets[ox];
        const ey = y1 + offsets[oy];
        if (Math.max(sx, ex) < -2 || Math.min(sx, ex) > size + 2) continue;
        if (Math.max(sy, ey) < -2 || Math.min(sy, ey) > size + 2) continue;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(ex, ey);
        ctx.stroke();
      }
    }
  }

  // Subtle tiny clover dots & straw flecks
  for (let i = 0; i < 240; i += 1) {
    const fx = rng() * size;
    const fy = rng() * size;
    const isStraw = i % 3 === 0;
    ctx.globalAlpha = isStraw ? 0.28 : 0.22;
    if (isStraw) {
      ctx.strokeStyle = '#9a8c4e';
      ctx.lineWidth = 0.85;
      const a = rng() * Math.PI * 2;
      const l = 3.5 + rng() * 5.5;
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.lineTo(fx + Math.cos(a) * l, fy + Math.sin(a) * l);
      ctx.stroke();
    } else {
      ctx.fillStyle = i % 2 === 0 ? '#4d7c42' : '#3d6938';
      ctx.beginPath();
      ctx.arc(fx, fy, 1.0 + rng() * 1.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Single merged BufferGeometry containing 6 curved, tapered grass blades fanning outward per clump.
 * Varied heights (0.38–0.88), widths (0.055–0.08 -> 0.004 tip), outward bends, and slight yaw rotations.
 */
function createGrassClumpGeometry() {
  const bladeConfigs = [
    { height: 0.42, width: 0.068, bend: 0.22, yaw: 0.08, rad: 0.035, lean: 0.14 },
    { height: 0.78, width: 0.076, bend: 0.34, yaw: 1.08, rad: 0.055, lean: 0.1 },
    { height: 0.56, width: 0.058, bend: 0.28, yaw: 2.16, rad: 0.042, lean: 0.16 },
    { height: 0.88, width: 0.08, bend: 0.36, yaw: 3.18, rad: 0.06, lean: 0.08 },
    { height: 0.38, width: 0.055, bend: 0.19, yaw: 4.24, rad: 0.032, lean: 0.18 },
    { height: 0.68, width: 0.065, bend: 0.3, yaw: 5.3, rad: 0.048, lean: 0.12 },
  ];
  const segs = 4;
  const positions = [];
  const tips = [];
  const indices = [];
  let vertBase = 0;

  bladeConfigs.forEach((cfg) => {
    const cs = Math.cos(cfg.yaw);
    const sn = Math.sin(cfg.yaw);
    const ox = cs * cfg.rad;
    const oz = sn * cfg.rad;

    for (let s = 0; s <= segs; s += 1) {
      const t = s / segs;
      const halfW = (cfg.width * (1 - Math.pow(t, 1.18)) + 0.004 * Math.pow(t, 1.18)) * 0.5;
      const ly = t * cfg.height;
      const outward = Math.pow(t, 1.75) * cfg.bend + t * cfg.lean * 0.35;

      const lxL = -halfW;
      const lxR = halfW;
      const wxL = ox + lxL * -sn + outward * cs;
      const wzL = oz + lxL * cs + outward * sn;
      const wxR = ox + lxR * -sn + outward * cs;
      const wzR = oz + lxR * cs + outward * sn;

      positions.push(wxL, ly, wzL, wxR, ly, wzR);
      tips.push(t, t);
    }

    for (let s = 0; s < segs; s += 1) {
      const a = vertBase + s * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }
    vertBase += (segs + 1) * 2;
  });

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('aTip', new THREE.Float32BufferAttribute(tips, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createRidgeRingGeometry(radius, height, phaseOffset, segs = 128) {
  const geo = new THREE.CylinderGeometry(radius, radius, height, segs, 1, true);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const y = pos.getY(i);
    if (y > 0) {
      const ang = Math.atan2(pos.getZ(i), pos.getX(i)) + phaseOffset;
      const peak =
        Math.sin(ang * 3.0) * 3.0 +
        Math.sin(ang * 7.0 - 1.1) * 1.6 +
        Math.cos(ang * 11.0 + 1.8) * 0.85;
      pos.setY(i, peak + height * 0.42);
    } else {
      pos.setY(i, -3.0);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

function getSkyMorphState(skyTime) {
  if (skyTime < 17.2) return { fromIdx: 0, toIdx: 0, morph: 0, activeIdx: 0 };
  if (skyTime < 19.3) return { fromIdx: 0, toIdx: 1, morph: (skyTime - 17.2) / 2.1, activeIdx: 1 };
  if (skyTime < 23.8) return { fromIdx: 1, toIdx: 1, morph: 0, activeIdx: 1 };
  if (skyTime < 26.0) return { fromIdx: 1, toIdx: 2, morph: (skyTime - 23.8) / 2.2, activeIdx: 2 };
  if (skyTime < 32.5) return { fromIdx: 2, toIdx: 2, morph: 0, activeIdx: 2 };
  const loopT = (skyTime - 32.5) % 21.5;
  if (loopT < 2.1) return { fromIdx: 2, toIdx: 0, morph: loopT / 2.1, activeIdx: 0 };
  if (loopT < 6.4) return { fromIdx: 0, toIdx: 0, morph: 0, activeIdx: 0 };
  if (loopT < 8.5) return { fromIdx: 0, toIdx: 1, morph: (loopT - 6.4) / 2.1, activeIdx: 1 };
  if (loopT < 12.9) return { fromIdx: 1, toIdx: 1, morph: 0, activeIdx: 1 };
  if (loopT < 15.0) return { fromIdx: 1, toIdx: 2, morph: (loopT - 12.9) / 2.1, activeIdx: 2 };
  return { fromIdx: 2, toIdx: 2, morph: 0, activeIdx: 2 };
}

export default function FloatingFlowerGarden({
  soundEnabled,
  onToggleSound,
  onReadNoteAgain,
  onEnterFinale,
  prefersReducedMotion = false,
}) {
  const mountRef = useRef(null);
  const soundEnabledRef = useRef(soundEnabled);
  const tapFxRef = useRef(null);
  const targetPointerRef = useRef({ x: 0, y: 0 });
  const clockLabelRef = useRef(prefersReducedMotion ? '20:54' : '19:10');
  const noteIdxRef = useRef(0);
  const phraseJumpRef = useRef(null);
  const activePhraseRef = useRef(0);
  const finaleTimerRef = useRef(null);
  const finaleLeaveTimerRef = useRef(null);

  const [clockText, setClockText] = useState(prefersReducedMotion ? '20:54' : '19:10');
  const [isNightIcon, setIsNightIcon] = useState(prefersReducedMotion);
  const [activePhrase, setActivePhrase] = useState(0);
  const [hintHidden, setHintHidden] = useState(false);
  const [atlasError, setAtlasError] = useState(false);
  const [showFinaleCta, setShowFinaleCta] = useState(prefersReducedMotion);
  const [enteringFinale, setEnteringFinale] = useState(false);

  const copy = SURPRISE_CONFIG.garden;

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    const timer = window.setTimeout(() => setHintHidden(true), 14000);
    return () => window.clearTimeout(timer);
  }, []);

  // Reveal "Make a Wish →" gently 1.5s after reaching "New Year 2027" (natural or via 3rd dot)
  useEffect(() => {
    if (finaleTimerRef.current !== null) {
      window.clearTimeout(finaleTimerRef.current);
      finaleTimerRef.current = null;
    }
    if (prefersReducedMotion) {
      setShowFinaleCta(true);
      return undefined;
    }
    if (activePhrase === 2) {
      finaleTimerRef.current = window.setTimeout(() => {
        setShowFinaleCta(true);
        finaleTimerRef.current = null;
      }, 1500);
    }
    return () => {
      if (finaleTimerRef.current !== null) {
        window.clearTimeout(finaleTimerRef.current);
        finaleTimerRef.current = null;
      }
    };
  }, [activePhrase, prefersReducedMotion]);

  useEffect(() => {
    return () => {
      if (finaleLeaveTimerRef.current !== null) {
        window.clearTimeout(finaleLeaveTimerRef.current);
        finaleLeaveTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return undefined;

    const getDims = () => ({
      w: window.innerWidth || container.clientWidth || 390,
      h: window.innerHeight || container.clientHeight || 844,
    });
    const { w: initW, h: initH } = getDims();
    const isMobile = initW <= 640;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isMobile,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      return undefined;
    }

    const dprCap = isMobile ? 1.5 : 1.75;
    const pixelRatio = Math.min(window.devicePixelRatio || 1, dprCap);
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(initW, initH);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.94;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(isMobile ? 54 : 46, initW / initH, 0.1, 200);

    // Tight bloom: mobile max 0.14 (radius 0.22), desktop max 0.20 (threshold 0.90)
    let composer = null;
    let bloomPass = null;
    try {
      composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      bloomPass = new UnrealBloomPass(
        new THREE.Vector2(initW, initH),
        prefersReducedMotion ? (isMobile ? 0.14 : 0.2) : 0.06,
        0.22,
        0.9
      );
      composer.addPass(bloomPass);
      composer.addPass(new OutputPass());
    } catch {
      composer = null;
      bloomPass = null;
    }

    // 1. Velvet Twilight Night Sky Dome
    const skyGeo = new THREE.SphereGeometry(125, 40, 24);
    const skyMat = new THREE.ShaderMaterial({
      vertexShader: SKY_VERTEX_SHADER,
      fragmentShader: SKY_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uSunset: { value: prefersReducedMotion ? 1.0 : 0.0 },
        uDusk: { value: prefersReducedMotion ? 1.0 : 0.0 },
        uNight: { value: prefersReducedMotion ? 1.0 : 0.0 },
      },
      side: THREE.BackSide,
      depthWrite: false,
    });
    scene.add(new THREE.Mesh(skyGeo, skyMat));

    // 2. Curved Yellow Crescent Moon (moved cleanly UP on mobile ~22% from top!)
    const moonGeo = new THREE.PlaneGeometry(16.0, 16.0);
    const moonMat = new THREE.ShaderMaterial({
      vertexShader: MOON_VERTEX_SHADER,
      fragmentShader: MOON_FRAGMENT_SHADER,
      uniforms: { uOpacity: { value: prefersReducedMotion ? 1.0 : 0.0 } },
      transparent: true,
      depthWrite: false,
    });
    const moonMesh = new THREE.Mesh(moonGeo, moonMat);
    scene.add(moonMesh);

    const positionMoon = (mobile) => {
      moonMesh.scale.setScalar(mobile ? 0.7 : 0.96);
      moonMesh.position.set(mobile ? 6.2 : 19.5, mobile ? 28.2 : 19.8, -42);
    };
    positionMoon(isMobile);

    const horizonColor = new THREE.Color('#f0a473');
    const disposableGeos = [];
    const disposableMats = [];
    const disposableTexs = [];

    // 3. Ground Terrain with seamless procedural meadow turf + exact shared horizon fog
    const turfTex = createMeadowTurfTexture();
    disposableTexs.push(turfTex);

    const groundGeo = new THREE.PlaneGeometry(140, 140, 72, 72);
    groundGeo.rotateX(-Math.PI / 2);
    const gPos = groundGeo.attributes.position;
    for (let i = 0; i < gPos.count; i += 1) {
      gPos.setY(i, terrainY(gPos.getX(i), gPos.getZ(i)));
    }
    groundGeo.computeVertexNormals();
    const groundMat = new THREE.ShaderMaterial({
      vertexShader: GROUND_VERTEX_SHADER,
      fragmentShader: GROUND_FRAGMENT_SHADER,
      uniforms: {
        uTurfMap: { value: turfTex },
        uSunset: { value: prefersReducedMotion ? 1.0 : 0.0 },
        uDusk: { value: prefersReducedMotion ? 1.0 : 0.0 },
        uNight: { value: prefersReducedMotion ? 1.0 : 0.0 },
        uHorizonColor: { value: horizonColor },
      },
    });
    scene.add(new THREE.Mesh(groundGeo, groundMat));

    // 4. 3-Layer Misty Hill Silhouette Rings with subtle sunlit crest rim warmth
    const ridgeGeos = [
      createRidgeRingGeometry(40, 9.5, 0.3, 96),
      createRidgeRingGeometry(52, 12.5, 1.9, 112),
      createRidgeRingGeometry(66, 16.0, 3.4, 128),
    ];
    const ridgeMats = [
      new THREE.ShaderMaterial({
        vertexShader: RIDGE_VERTEX_SHADER,
        fragmentShader: RIDGE_FRAGMENT_SHADER,
        uniforms: {
          uHorizonColor: { value: horizonColor },
          uDarkFactor: { value: 0.62 },
          uOpacity: { value: 0.68 },
          uSunRim: { value: prefersReducedMotion ? 0.0 : 1.0 },
        },
        side: THREE.BackSide,
        transparent: true,
        depthWrite: false,
      }),
      new THREE.ShaderMaterial({
        vertexShader: RIDGE_VERTEX_SHADER,
        fragmentShader: RIDGE_FRAGMENT_SHADER,
        uniforms: {
          uHorizonColor: { value: horizonColor },
          uDarkFactor: { value: 0.72 },
          uOpacity: { value: 0.56 },
          uSunRim: { value: prefersReducedMotion ? 0.0 : 1.0 },
        },
        side: THREE.BackSide,
        transparent: true,
        depthWrite: false,
      }),
      new THREE.ShaderMaterial({
        vertexShader: RIDGE_VERTEX_SHADER,
        fragmentShader: RIDGE_FRAGMENT_SHADER,
        uniforms: {
          uHorizonColor: { value: horizonColor },
          uDarkFactor: { value: 0.82 },
          uOpacity: { value: 0.42 },
          uSunRim: { value: prefersReducedMotion ? 0.0 : 1.0 },
        },
        side: THREE.BackSide,
        transparent: true,
        depthWrite: false,
      }),
    ];
    ridgeGeos.forEach((rg, idx) => scene.add(new THREE.Mesh(rg, ridgeMats[idx])));

    // 5. Double-Rail Slim Bronze Garden Arbor (#36293D) dressed with climbing real foliage & blossoms
    //    (Shepherd-hook lantern posts deleted completely!)
    const ironMat = new THREE.ShaderMaterial({
      vertexShader: STRUCTURE_VERTEX_SHADER,
      fragmentShader: STRUCTURE_FRAGMENT_SHADER,
      uniforms: {
        uHorizonColor: { value: horizonColor },
        uBaseColor: { value: new THREE.Color('#36293d') },
      },
    });
    disposableMats.push(ironMat);

    const archZ = -19;
    const archBaseY = terrainY(0, archZ);
    const archSpan = isMobile ? 3.4 : 4.2;
    const archH = isMobile ? 4.4 : 6.0;
    const railGap = 0.18;

    const archInnerCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-archSpan, archBaseY - 0.85, archZ),
      new THREE.Vector3(-archSpan, archBaseY + archH * 0.55, archZ),
      new THREE.Vector3(-archSpan * 0.62, archBaseY + archH * 0.88, archZ),
      new THREE.Vector3(0, archBaseY + archH, archZ),
      new THREE.Vector3(archSpan * 0.62, archBaseY + archH * 0.88, archZ),
      new THREE.Vector3(archSpan, archBaseY + archH * 0.55, archZ),
      new THREE.Vector3(archSpan, archBaseY - 0.85, archZ),
    ]);
    const archOuterCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-(archSpan + railGap), archBaseY - 0.85, archZ),
      new THREE.Vector3(-(archSpan + railGap), archBaseY + archH * 0.55, archZ),
      new THREE.Vector3(-(archSpan + railGap) * 0.63, archBaseY + archH * 0.88 + railGap * 0.82, archZ),
      new THREE.Vector3(0, archBaseY + archH + railGap, archZ),
      new THREE.Vector3((archSpan + railGap) * 0.63, archBaseY + archH * 0.88 + railGap * 0.82, archZ),
      new THREE.Vector3(archSpan + railGap, archBaseY + archH * 0.55, archZ),
      new THREE.Vector3(archSpan + railGap, archBaseY - 0.85, archZ),
    ]);

    const innerRailGeo = new THREE.TubeGeometry(archInnerCurve, 44, 0.042, 6, false);
    const outerRailGeo = new THREE.TubeGeometry(archOuterCurve, 44, 0.042, 6, false);
    scene.add(new THREE.Mesh(innerRailGeo, ironMat));
    scene.add(new THREE.Mesh(outerRailGeo, ironMat));
    disposableGeos.push(innerRailGeo, outerRailGeo);

    // Subtle thin cross-rungs joining inner & outer bronze rails
    const rungGeo = new THREE.CylinderGeometry(0.018, 0.018, 1.0, 5);
    const rungCount = 13;
    const rungMesh = new THREE.InstancedMesh(rungGeo, ironMat, rungCount);
    const rungDummy = new THREE.Object3D();
    const upAxis = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < rungCount; i += 1) {
      const u = 0.06 + (i / (rungCount - 1)) * 0.88;
      const pA = archInnerCurve.getPoint(u);
      const pB = archOuterCurve.getPoint(u);
      const diff = pB.clone().sub(pA);
      const len = diff.length();
      rungDummy.position.copy(pA).addScaledVector(diff, 0.5);
      rungDummy.quaternion.setFromUnitVectors(upAxis, diff.clone().normalize());
      rungDummy.scale.set(1, len, 1);
      rungDummy.updateMatrix();
      rungMesh.setMatrixAt(i, rungDummy.matrix);
    }
    rungMesh.instanceMatrix.needsUpdate = true;
    scene.add(rungMesh);
    disposableGeos.push(rungGeo);

    // Whisper-thin warm fairy-wire Line + tiny crisp pinpoints softly nestled inside the arch curve
    const wirePts = archInnerCurve.getPoints(48).map((p) => new THREE.Vector3(p.x, p.y + 0.05, p.z + 0.06));
    const wireGeo = new THREE.BufferGeometry().setFromPoints(wirePts);
    const wireMat = new THREE.LineBasicMaterial({
      color: new THREE.Color('#ffe0a3'),
      transparent: true,
      opacity: 0.32,
    });
    scene.add(new THREE.Line(wireGeo, wireMat));
    disposableGeos.push(wireGeo);
    disposableMats.push(wireMat);

    const fairyCount = 22;
    const fairyPos = new Float32Array(fairyCount * 3);
    const fairyLife = new Float32Array(fairyCount);
    const fairySeed = new Float32Array(fairyCount);
    const fairyScale = new Float32Array(fairyCount);
    const fairyCol = new Float32Array(fairyCount * 3);
    const warmAmber = new THREE.Color('#ffe0a3');
    for (let i = 0; i < fairyCount; i += 1) {
      const pt = archInnerCurve.getPoint(0.08 + (i / (fairyCount - 1)) * 0.84);
      fairyPos[i * 3] = pt.x;
      fairyPos[i * 3 + 1] = pt.y + 0.05;
      fairyPos[i * 3 + 2] = pt.z + 0.07;
      fairyLife[i] = 0.72;
      fairySeed[i] = Math.random();
      fairyScale[i] = 0.56;
      fairyCol[i * 3] = warmAmber.r;
      fairyCol[i * 3 + 1] = warmAmber.g;
      fairyCol[i * 3 + 2] = warmAmber.b;
    }
    const fairyGeo = new THREE.BufferGeometry();
    fairyGeo.setAttribute('position', new THREE.BufferAttribute(fairyPos, 3));
    fairyGeo.setAttribute('aLife', new THREE.BufferAttribute(fairyLife, 1));
    fairyGeo.setAttribute('aSeed', new THREE.BufferAttribute(fairySeed, 1));
    fairyGeo.setAttribute('aScale', new THREE.BufferAttribute(fairyScale, 1));
    fairyGeo.setAttribute('aColor', new THREE.BufferAttribute(fairyCol, 3));
    const fairyMat = new THREE.ShaderMaterial({
      vertexShader: TAP_SPARK_VERTEX_SHADER,
      fragmentShader: TAP_SPARK_FRAGMENT_SHADER,
      uniforms: {
        uPixelRatio: { value: pixelRatio },
        uIsMobile: { value: isMobile ? 1.0 : 0.0 },
        uTime: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    scene.add(new THREE.Points(fairyGeo, fairyMat));
    disposableGeos.push(fairyGeo);
    disposableMats.push(fairyMat);

    // 6. REAL Photographic 3D Cupped Flowers (Clustered Drifts, Zero Lonely Stray Peony) + Leafy Understory + Climbing Arbor Dress!
    const dummy = new THREE.Object3D();
    const restingCamX = 0;
    const restingCamZ = 8.8;

    const flowerCount = isMobile ? 560 : 960;
    const apronFoliageCount = isMobile ? 96 : 156;
    const arborDressCount = isMobile ? 76 : 92; // climbing foliage sprays + blush/cream/crimson blossoms on lower 65%
    const maxFlowerInstances = flowerCount + apronFoliageCount + arborDressCount;

    const blossomGeo = createCuppedBlossomGeometry();
    const stemGeo = createCurvedStemGeometry();
    const fSeeds = new Float32Array(maxFlowerInstances);
    const fCells = new Float32Array(maxFlowerInstances);
    const fTints = new Float32Array(maxFlowerInstances * 3);
    const placedRecords = [];
    const heroCenters = [];

    const flowerMat = new THREE.ShaderMaterial({
      vertexShader: FLOWER_VERTEX_SHADER,
      fragmentShader: FLOWER_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uAtlasDay: { value: null },
        uAtlasNight: { value: null },
        uSunset: { value: prefersReducedMotion ? 1.0 : 0.0 },
        uNight: { value: prefersReducedMotion ? 1.0 : 0.0 },
        uHorizonColor: { value: horizonColor },
        uGrid: { value: new THREE.Vector2(ATLAS_GRID.COLS, ATLAS_GRID.ROWS) },
      },
      transparent: true,
      alphaTest: 0.18,
      side: THREE.DoubleSide,
    });
    const stemMat = new THREE.ShaderMaterial({
      vertexShader: STEM_VERTEX_SHADER,
      fragmentShader: STEM_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uNight: { value: prefersReducedMotion ? 1.0 : 0.0 },
        uHorizonColor: { value: horizonColor },
      },
      side: THREE.DoubleSide,
    });

    const flowerMesh = new THREE.InstancedMesh(blossomGeo, flowerMat, maxFlowerInstances);
    const stemMesh = new THREE.InstancedMesh(stemGeo, stemMat, flowerCount);
    flowerMesh.visible = false;
    stemMesh.visible = false;

    let placedFlowers = 0;
    let placedStems = 0;
    const heroCount = isMobile ? 78 : 116;
    const corridorCount = isMobile ? 250 : 370;

    // Natural overlapping drift cluster centers so NO single flower sits isolated in open grass
    const heroDrifts = isMobile
      ? [
          [-3.2, -2.5],
          [-1.5, -1.9],
          [0.0, -2.3],
          [1.6, -1.85],
          [3.1, -2.6],
          [-2.4, -4.1],
          [0.1, -4.3],
          [2.4, -4.0],
        ]
      : [
          [-5.6, -1.8],
          [-3.2, -1.2],
          [-0.9, -1.5],
          [1.4, -1.1],
          [3.8, -1.6],
          [6.0, -2.2],
          [-4.2, -3.5],
          [-1.2, -3.4],
          [1.8, -3.3],
          [4.6, -3.6],
        ];
    const corridorDrifts = Array.from({ length: 16 }, (_, idx) => [
      ((idx % 4) - 1.5) * 7.2 + (Math.random() - 0.5) * 2.4,
      -19.5 + Math.floor(idx / 4) * 4.6 + (Math.random() - 0.5) * 1.4,
    ]);

    for (let i = 0; i < flowerCount; i += 1) {
      let fx;
      let fz;
      const isHero = i < heroCount;
      const isCorridor = !isHero && i < heroCount + corridorCount;

      if (isHero) {
        const anchor = heroDrifts[i % heroDrifts.length];
        fx = anchor[0] + (Math.random() - 0.5) * (isMobile ? 2.1 : 2.8);
        fz = anchor[1] + (Math.random() - 0.5) * (isMobile ? 1.5 : 1.7);
        fz = Math.min(isMobile ? -1.1 : 0.4, Math.max(-5.6, fz));
      } else if (isCorridor) {
        const anchor = corridorDrifts[i % corridorDrifts.length];
        fx = anchor[0] + (Math.random() - 0.5) * 5.6;
        fz = anchor[1] + (Math.random() - 0.5) * 3.8;
        // Pull EVERY near flower strictly into dense banking (zero stray flower in z > 0.8!)
        fz = Math.min(isMobile ? -1.25 : 0.65, Math.max(-22.0, fz));
      } else {
        fx = (Math.random() - 0.5) * 62;
        fz = -48 + Math.random() * 34;
      }

      if (Math.hypot(fx - restingCamX, fz - restingCamZ) < (isHero ? 6.2 : 4.8)) continue;

      const bandA = Math.sin(fx * 0.16 + fz * 0.09);
      const bandB = Math.cos(fz * 0.18 - fx * 0.09);
      let cell;
      if (isHero) {
        cell = [0, 1, 2, 3, 4, 5, 6, 7][i % 8];
      } else if (bandA > 0.35 && bandB > 0) {
        cell = i % 2 === 0 ? 0 : 1;
      } else if (bandA < -0.35 && bandB > 0) {
        cell = i % 2 === 0 ? 2 : 3;
      } else if (bandB < -0.35) {
        cell = i % 3 === 0 ? 4 : i % 3 === 1 ? 5 : 6;
      } else if (Math.random() < 0.16) {
        cell = 7;
      } else {
        cell = i % 7;
      }

      let baseScale;
      if (isHero) {
        if (isMobile) {
          baseScale = 0.48 + Math.random() * 0.34;
          if (cell === 0 || cell === 1) baseScale = Math.min(baseScale, 0.72);
        } else {
          baseScale = 0.7 + Math.random() * 0.5;
        }
      } else {
        const distBoost = fz < -18 ? 1.28 : 1.0;
        baseScale = (cell === 7 ? 0.88 + Math.random() * 0.44 : 0.76 + Math.random() * 0.64) * distBoost;
      }
      const blossomScale = cell === 5 ? baseScale * 0.78 : baseScale;
      const rB = blossomScale * 0.5;

      // Separation pass for blossoms in fz > -7 (zero peony/cosmos face slicing!)
      if (fz > -7.0) {
        let overlaps = false;
        for (let k = 0; k < placedRecords.length; k += 1) {
          const rec = placedRecords[k];
          const minDist = 0.62 * (rec.r + rB);
          const dx = fx - rec.x;
          const dz = fz - rec.z;
          if (dx * dx + dz * dz < minDist * minDist) {
            fz -= 0.45;
            const dz2 = fz - rec.z;
            if (dx * dx + dz2 * dz2 < minDist * minDist) {
              overlaps = true;
              break;
            }
          }
        }
        if (overlaps) continue;
        placedRecords.push({ x: fx, z: fz, r: rB });
      }

      if (isHero) heroCenters.push([fx, fz]);

      const fy = terrainY(fx, fz);
      const stemH = cell === 7 ? 0.48 + Math.random() * 0.32 : 0.62 + Math.random() * 0.52;
      const stemTopH = Math.max(0.22, stemH - 0.14);

      dummy.position.set(fx, fy - 0.04, fz - 0.08);
      dummy.rotation.set(0, Math.random() * Math.PI * 2, (Math.random() - 0.5) * 0.1);
      dummy.scale.set(0.86, stemTopH, 1.0);
      dummy.updateMatrix();
      stemMesh.setMatrixAt(placedStems, dummy.matrix);
      placedStems += 1;

      dummy.position.set(fx, fy + stemH - 0.06, fz);
      dummy.rotation.set(-0.3 + (Math.random() - 0.5) * 0.22, (Math.random() - 0.5) * 0.75, (Math.random() - 0.5) * 0.3);
      dummy.scale.set(blossomScale, blossomScale, blossomScale);
      dummy.updateMatrix();
      flowerMesh.setMatrixAt(placedFlowers, dummy.matrix);

      fSeeds[placedFlowers] = Math.random();
      fCells[placedFlowers] = cell;
      const shade = 0.9 + Math.random() * 0.16;
      fTints[placedFlowers * 3] = shade;
      fTints[placedFlowers * 3 + 1] = shade * (0.96 + Math.random() * 0.05);
      fTints[placedFlowers * 3 + 2] = shade * (0.96 + Math.random() * 0.07);
      placedFlowers += 1;
    }

    // Extra leafy understory foliage sprays (atlas cell 7) tucked low along front apron of flower bed
    for (let i = 0; i < apronFoliageCount && placedFlowers < maxFlowerInstances; i += 1) {
      const fx = (Math.random() - 0.5) * (isMobile ? 10.6 : 18.0);
      const fz = isMobile ? -5.6 + Math.random() * 4.8 : -4.8 + Math.random() * 5.6;
      const fy = terrainY(fx, fz);
      const fScale = (isMobile ? 0.62 : 0.76) + Math.random() * 0.38;

      dummy.position.set(fx, fy + 0.18 + Math.random() * 0.22, fz);
      dummy.rotation.set(-0.52 + (Math.random() - 0.5) * 0.24, (Math.random() - 0.5) * 1.1, (Math.random() - 0.5) * 0.45);
      dummy.scale.set(fScale, fScale * 0.92, fScale);
      dummy.updateMatrix();
      flowerMesh.setMatrixAt(placedFlowers, dummy.matrix);

      fSeeds[placedFlowers] = Math.random();
      fCells[placedFlowers] = 7;
      const shade = 0.78 + Math.random() * 0.22;
      fTints[placedFlowers * 3] = shade * 0.94;
      fTints[placedFlowers * 3 + 1] = shade * 1.04;
      fTints[placedFlowers * 3 + 2] = shade * 0.96;
      placedFlowers += 1;
    }

    // Climbing real foliage sprays (cell 7) + blush/cream/crimson blossoms wrapping lower 65% of BOTH arbor sides + base mounds
    const arborCells = [7, 7, 7, 1, 5, 0, 4];
    for (let i = 0; i < arborDressCount && placedFlowers < maxFlowerInstances; i += 1) {
      const isBaseMound = i < 16;
      if (isBaseMound) {
        const side = i % 2 === 0 ? -1 : 1;
        const px = side * (archSpan + railGap * 0.5) + (Math.random() - 0.5) * 1.45;
        const pz = archZ + 0.25 + (Math.random() - 0.5) * 1.1;
        const py = terrainY(px, pz) + 0.34 + Math.random() * 0.44;
        const isBloom = i >= 10;
        const sc = isBloom ? 0.58 + Math.random() * 0.24 : 0.95 + Math.random() * 0.38;

        dummy.position.set(px, py, pz);
        dummy.rotation.set(-0.24 + (Math.random() - 0.5) * 0.2, (Math.random() - 0.5) * 0.7, (Math.random() - 0.5) * 0.4);
        dummy.scale.set(sc, sc, sc);
        dummy.updateMatrix();
        flowerMesh.setMatrixAt(placedFlowers, dummy.matrix);

        fSeeds[placedFlowers] = Math.random();
        fCells[placedFlowers] = isBloom ? [0, 1, 5][i % 3] : 7;
        const shade = 0.88 + Math.random() * 0.16;
        fTints[placedFlowers * 3] = shade;
        fTints[placedFlowers * 3 + 1] = shade;
        fTints[placedFlowers * 3 + 2] = shade;
        placedFlowers += 1;
      } else {
        const side = i % 2 === 0 ? 0 : 1;
        const prog = Math.random() * 0.29; // lower ~65% height along each leg of the arbor curve
        const u = side === 0 ? 0.02 + prog : 0.98 - prog;
        const pIn = archInnerCurve.getPoint(u);
        const pOut = archOuterCurve.getPoint(u);
        const mixR = Math.random();
        const px = THREE.MathUtils.lerp(pIn.x, pOut.x, mixR) + (Math.random() - 0.5) * 0.32;
        const py = THREE.MathUtils.lerp(pIn.y, pOut.y, mixR) + (Math.random() - 0.5) * 0.24;
        const pz = archZ + 0.14 + Math.random() * 0.14;
        const cell = arborCells[i % arborCells.length];
        const sc = cell === 7 ? 0.76 + Math.random() * 0.34 : 0.38 + Math.random() * 0.2;

        dummy.position.set(px, py, pz);
        dummy.rotation.set(-0.12 + (Math.random() - 0.5) * 0.22, (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 1.0);
        dummy.scale.set(sc, sc, sc);
        dummy.updateMatrix();
        flowerMesh.setMatrixAt(placedFlowers, dummy.matrix);

        fSeeds[placedFlowers] = Math.random();
        fCells[placedFlowers] = cell;
        const shade = cell === 7 ? 0.8 + Math.random() * 0.18 : 0.92 + Math.random() * 0.14;
        fTints[placedFlowers * 3] = shade;
        fTints[placedFlowers * 3 + 1] = shade;
        fTints[placedFlowers * 3 + 2] = shade;
        placedFlowers += 1;
      }
    }

    flowerMesh.count = placedFlowers;
    stemMesh.count = placedStems;
    blossomGeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(fSeeds, 1));
    blossomGeo.setAttribute('aCell', new THREE.InstancedBufferAttribute(fCells, 1));
    blossomGeo.setAttribute('aTint', new THREE.InstancedBufferAttribute(fTints, 3));
    flowerMesh.instanceMatrix.needsUpdate = true;
    stemMesh.instanceMatrix.needsUpdate = true;
    scene.add(stemMesh);
    scene.add(flowerMesh);

    // 7. Dense 6-Blade Curved Grass Clumps (3,800 mobile = 22,800 blades! / 7,500 desktop = 45,000 blades!)
    const grassCount = isMobile ? 3800 : 7500;
    const grassGeo = createGrassClumpGeometry();
    const grassColors = new Float32Array(grassCount * 3);
    const grassPhases = new Float32Array(grassCount);
    const grassPalette = [
      new THREE.Color('#285a24'),
      new THREE.Color('#3b732d'),
      new THREE.Color('#5c8934'),
      new THREE.Color('#1f4c22'),
      new THREE.Color('#7f8a3f'),
    ];
    const grassMat = new THREE.ShaderMaterial({
      vertexShader: GRASS_VERTEX_SHADER,
      fragmentShader: GRASS_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uSunset: { value: prefersReducedMotion ? 1.0 : 0.0 },
        uDusk: { value: prefersReducedMotion ? 1.0 : 0.0 },
        uNight: { value: prefersReducedMotion ? 1.0 : 0.0 },
        uHorizonColor: { value: horizonColor },
      },
      side: THREE.DoubleSide,
    });
    const grassMesh = new THREE.InstancedMesh(grassGeo, grassMat, grassCount);
    let placedGrass = 0;
    const corridorGrassCut = Math.floor(grassCount * 0.7);
    for (let i = 0; i < grassCount; i += 1) {
      const inCorridor = i < corridorGrassCut;
      const gx = inCorridor ? (Math.random() - 0.5) * 36 : (Math.random() - 0.5) * 68;
      const gz = inCorridor ? -20 + Math.random() * 30 : -34 + Math.random() * 46;
      if (Math.hypot(gx - restingCamX, gz - restingCamZ) < 1.35) continue;

      let blocked = false;
      for (let h = 0; h < heroCenters.length; h += 1) {
        const dx = gx - heroCenters[h][0];
        const dz = gz - heroCenters[h][1];
        if (dx * dx + dz * dz < 0.36 * 0.36) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;

      const gy = terrainY(gx, gz);
      dummy.position.set(gx, gy - 0.04, gz);
      dummy.rotation.set((Math.random() - 0.5) * 0.14, Math.random() * Math.PI * 2, (Math.random() - 0.5) * 0.14);
      const hScale = gz > -2.5 ? 0.56 + Math.random() * 0.36 : 0.74 + Math.random() * 0.44;
      const wScale = 0.85 + Math.random() * 0.55;
      dummy.scale.set(wScale, hScale, wScale);
      dummy.updateMatrix();
      grassMesh.setMatrixAt(placedGrass, dummy.matrix);

      const c = grassPalette[i % grassPalette.length];
      grassColors[placedGrass * 3] = c.r;
      grassColors[placedGrass * 3 + 1] = c.g;
      grassColors[placedGrass * 3 + 2] = c.b;
      grassPhases[placedGrass] = Math.random() * Math.PI * 2;
      placedGrass += 1;
    }
    grassMesh.count = placedGrass;
    grassGeo.setAttribute('aColor', new THREE.InstancedBufferAttribute(grassColors, 3));
    grassGeo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(grassPhases, 1));
    grassMesh.instanceMatrix.needsUpdate = true;
    scene.add(grassMesh);

    // 8. Ultra-subtle sunlit golden pollen specks rising gently during golden hour/sunset (no polygon confetti!)
    const pollenCount = isMobile ? 80 : 130;
    const polPos = new Float32Array(pollenCount * 3);
    const polSeed = new Float32Array(pollenCount);
    for (let i = 0; i < pollenCount; i += 1) {
      const px = (Math.random() - 0.5) * (isMobile ? 16 : 28);
      const pz = -18 + Math.random() * 24;
      polPos[i * 3] = px;
      polPos[i * 3 + 1] = terrainY(px, pz) + 0.6 + Math.random() * 3.8;
      polPos[i * 3 + 2] = pz;
      polSeed[i] = Math.random();
    }
    const pollenGeo = new THREE.BufferGeometry();
    pollenGeo.setAttribute('position', new THREE.BufferAttribute(polPos, 3));
    pollenGeo.setAttribute('aSeed', new THREE.BufferAttribute(polSeed, 1));
    const pollenMat = new THREE.ShaderMaterial({
      vertexShader: POLLEN_VERTEX_SHADER,
      fragmentShader: POLLEN_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: pixelRatio },
        uPollenVis: { value: prefersReducedMotion ? 0.0 : 1.0 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    scene.add(new THREE.Points(pollenGeo, pollenMat));
    disposableGeos.push(pollenGeo);
    disposableMats.push(pollenMat);

    let unmounted = false;
    const disposeAtlasLoader = loadRealFlowerAtlases(
      SURPRISE_CONFIG.atlasDayPath,
      SURPRISE_CONFIG.atlasNightPath,
      ({ dayAtlas, nightAtlas }) => {
        if (unmounted) {
          dayAtlas.dispose();
          nightAtlas.dispose();
          return;
        }
        flowerMat.uniforms.uAtlasDay.value = dayAtlas;
        flowerMat.uniforms.uAtlasNight.value = nightAtlas;
        flowerMesh.visible = true;
        stemMesh.visible = true;
      },
      () => {
        if (!unmounted) setAtlasError(true);
      }
    );

    // 9. Crisp 3-Phrase Sky Text Fireflies
    const hearts = createHeartSet(isMobile);
    const textCount = isMobile ? 1020 : 1220;
    const totalSkyPts = textCount + hearts.length;

    let phraseBuffers = [
      samplePhraseTargets(0, textCount, hearts, isMobile),
      samplePhraseTargets(1, textCount, hearts, isMobile),
      samplePhraseTargets(2, textCount, hearts, isMobile),
    ];

    const fireflyGeo = new THREE.BufferGeometry();
    const ffPos = new Float32Array(totalSkyPts * 3);
    const ffStarts = new Float32Array(totalSkyPts * 3);
    const ffFrom = new Float32Array(phraseBuffers[0]);
    const ffTo = new Float32Array(phraseBuffers[0]);
    const ffSeeds = new Float32Array(totalSkyPts);
    const ffCols = new Float32Array(totalSkyPts * 3);
    const ffPalette = [
      new THREE.Color('#ffe8a3'),
      new THREE.Color('#fff8f0'),
      new THREE.Color('#f7b7c9'),
    ];

    for (let i = 0; i < totalSkyPts; i += 1) {
      const sx = (Math.random() - 0.5) * 28;
      const sz = (Math.random() - 0.5) * 20 - 8;
      const sy = terrainY(sx, sz) + 0.35 + Math.random() * 1.9;
      ffStarts[i * 3] = sx;
      ffStarts[i * 3 + 1] = sy;
      ffStarts[i * 3 + 2] = sz;
      ffPos[i * 3] = sx;
      ffPos[i * 3 + 1] = sy;
      ffPos[i * 3 + 2] = sz;
      ffSeeds[i] = Math.random();
      const c = ffPalette[i % ffPalette.length];
      ffCols[i * 3] = c.r;
      ffCols[i * 3 + 1] = c.g;
      ffCols[i * 3 + 2] = c.b;
    }

    fireflyGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
    fireflyGeo.setAttribute('aStart', new THREE.BufferAttribute(ffStarts, 3));
    fireflyGeo.setAttribute('aTargetFrom', new THREE.BufferAttribute(ffFrom, 3));
    fireflyGeo.setAttribute('aTargetTo', new THREE.BufferAttribute(ffTo, 3));
    fireflyGeo.setAttribute('aSeed', new THREE.BufferAttribute(ffSeeds, 1));
    fireflyGeo.setAttribute('aColor', new THREE.BufferAttribute(ffCols, 3));

    const fireflyMat = new THREE.ShaderMaterial({
      vertexShader: FIREFLY_VERTEX_SHADER,
      fragmentShader: FIREFLY_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uReveal: { value: prefersReducedMotion ? 1.0 : 0.0 },
        uGather: { value: prefersReducedMotion ? 1.0 : 0.0 },
        uMorph: { value: 0.0 },
        uPixelRatio: { value: pixelRatio },
        uIsMobile: { value: isMobile ? 1.0 : 0.0 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const fireflyPoints = new THREE.Points(fireflyGeo, fireflyMat);
    fireflyPoints.frustumCulled = false;
    scene.add(fireflyPoints);

    // Subtle low hovering meadow fireflies after sunset
    const meadowFfCount = isMobile ? 26 : 40;
    const mFfPos = new Float32Array(meadowFfCount * 3);
    const mFfLife = new Float32Array(meadowFfCount);
    const mFfSeed = new Float32Array(meadowFfCount);
    const mFfScale = new Float32Array(meadowFfCount);
    const mFfCol = new Float32Array(meadowFfCount * 3);
    for (let i = 0; i < meadowFfCount; i += 1) {
      const mx = (Math.random() - 0.5) * 18;
      const mz = -12 + Math.random() * 14;
      mFfPos[i * 3] = mx;
      mFfPos[i * 3 + 1] = terrainY(mx, mz) + 0.5 + Math.random() * 1.0;
      mFfPos[i * 3 + 2] = mz;
      mFfLife[i] = 0;
      mFfSeed[i] = Math.random();
      mFfScale[i] = 0.72;
      mFfCol[i * 3] = 0.98;
      mFfCol[i * 3 + 1] = 0.86;
      mFfCol[i * 3 + 2] = 0.48;
    }
    const mFfGeo = new THREE.BufferGeometry();
    mFfGeo.setAttribute('position', new THREE.BufferAttribute(mFfPos, 3));
    mFfGeo.setAttribute('aLife', new THREE.BufferAttribute(mFfLife, 1));
    mFfGeo.setAttribute('aSeed', new THREE.BufferAttribute(mFfSeed, 1));
    mFfGeo.setAttribute('aScale', new THREE.BufferAttribute(mFfScale, 1));
    mFfGeo.setAttribute('aColor', new THREE.BufferAttribute(mFfCol, 3));
    const mFfMat = new THREE.ShaderMaterial({
      vertexShader: TAP_SPARK_VERTEX_SHADER,
      fragmentShader: TAP_SPARK_FRAGMENT_SHADER,
      uniforms: {
        uPixelRatio: { value: pixelRatio },
        uIsMobile: { value: isMobile ? 1.0 : 0.0 },
        uTime: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    scene.add(new THREE.Points(mFfGeo, mFfMat));
    disposableGeos.push(mFfGeo);
    disposableMats.push(mFfMat);

    let lastFrom = -1;
    let lastTo = -1;
    if (typeof document !== 'undefined' && document.fonts) {
      Promise.allSettled([
        document.fonts.load('400 232px "Great Vibes"'),
        document.fonts.load('500 180px "Cinzel"'),
        document.fonts.ready,
      ]).then(() => {
        if (unmounted) return;
        phraseBuffers = [
          samplePhraseTargets(0, textCount, hearts, isMobile),
          samplePhraseTargets(1, textCount, hearts, isMobile),
          samplePhraseTargets(2, textCount, hearts, isMobile),
        ];
        lastFrom = -1;
        lastTo = -1;
      });
    }

    // 10. Clean Firefly-Wisp Tap Burst (24 sparks + subtle trailing embers on 8 sparks + brief 0.28s soft flash!)
    //     NO hollow wireframe rings, NO flat tumbling petal slivers!
    const maxSparks = 200; // fits overlapping bursts including trailing embers
    const spPos = new Float32Array(maxSparks * 3);
    const spLife = new Float32Array(maxSparks);
    const spSeed = new Float32Array(maxSparks);
    const spScale = new Float32Array(maxSparks);
    const spCol = new Float32Array(maxSparks * 3);
    const spVel = Array.from({ length: maxSparks }, () => new THREE.Vector3());
    const spDecay = new Float32Array(maxSparks);
    const spGeo = new THREE.BufferGeometry();
    spGeo.setAttribute('position', new THREE.BufferAttribute(spPos, 3));
    spGeo.setAttribute('aLife', new THREE.BufferAttribute(spLife, 1));
    spGeo.setAttribute('aSeed', new THREE.BufferAttribute(spSeed, 1));
    spGeo.setAttribute('aScale', new THREE.BufferAttribute(spScale, 1));
    spGeo.setAttribute('aColor', new THREE.BufferAttribute(spCol, 3));
    const spMat = new THREE.ShaderMaterial({
      vertexShader: TAP_SPARK_VERTEX_SHADER,
      fragmentShader: TAP_SPARK_FRAGMENT_SHADER,
      uniforms: {
        uPixelRatio: { value: pixelRatio },
        uIsMobile: { value: isMobile ? 1.0 : 0.0 },
        uTime: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const sparkPoints = new THREE.Points(spGeo, spMat);
    sparkPoints.frustumCulled = false;
    scene.add(sparkPoints);
    disposableGeos.push(spGeo);
    disposableMats.push(spMat);

    // Whisper-soft solid radial light flash pool (0.28s, opacity 0.22 — zero hollow circle!)
    const flashGeo = new THREE.PlaneGeometry(1.6, 1.6);
    disposableGeos.push(flashGeo);
    const flashes = Array.from({ length: 4 }, () => {
      const mat = new THREE.ShaderMaterial({
        vertexShader: FLASH_VERTEX_SHADER,
        fragmentShader: FLASH_FRAGMENT_SHADER,
        uniforms: { uOpacity: { value: 0 } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const mesh = new THREE.Mesh(flashGeo, mat);
      mesh.visible = false;
      scene.add(mesh);
      disposableMats.push(mat);
      return { mesh, mat, life: 0 };
    });

    let sparkCursor = 0;
    let flashCursor = 0;

    tapFxRef.current = (clientX, clientY) => {
      const ndc = new THREE.Vector2(
        (clientX / Math.max(1, window.innerWidth)) * 2 - 1,
        -(clientY / Math.max(1, window.innerHeight)) * 2 + 1
      );
      const rc = new THREE.Raycaster();
      rc.setFromCamera(ndc, camera);
      const origin = rc.ray.origin.clone().add(rc.ray.direction.clone().multiplyScalar(8.4));

      // 1 brief whisper-soft solid radial flash
      const fl = flashes[flashCursor % flashes.length];
      flashCursor += 1;
      fl.mesh.position.copy(origin);
      fl.mesh.quaternion.copy(camera.quaternion);
      fl.mesh.visible = true;
      fl.life = 1.0;

      // 24 crisp sparks in graceful upward fountain + 2-3 trailing embers behind 8 of them
      for (let i = 0; i < 24; i += 1) {
        const a = (i / 24) * Math.PI * 2 + (Math.random() - 0.5) * 0.22;
        const speed = 0.025 + Math.random() * 0.048;
        const vx = Math.cos(a) * speed;
        const vy = Math.abs(Math.sin(a)) * speed * 0.9 + 0.028 + Math.random() * 0.022;
        const vz = (Math.random() - 0.5) * 0.03;
        const c = ffPalette[i % ffPalette.length];
        const lifeDur = 0.9 + Math.random() * 0.3;

        const idx = sparkCursor % maxSparks;
        sparkCursor += 1;
        spPos[idx * 3] = origin.x;
        spPos[idx * 3 + 1] = origin.y;
        spPos[idx * 3 + 2] = origin.z;
        spCol[idx * 3] = c.r;
        spCol[idx * 3 + 1] = c.g;
        spCol[idx * 3 + 2] = c.b;
        spVel[idx].set(vx, vy, vz);
        spSeed[idx] = Math.random();
        spScale[idx] = 1.0;
        spDecay[idx] = 1 / lifeDur;
        spLife[idx] = 1.0;

        // Subtle miniature fading trail embers behind 8 of the sparks
        if (i < 8) {
          const trailCount = 2 + (i % 2);
          for (let tr = 1; tr <= trailCount; tr += 1) {
            const tidx = sparkCursor % maxSparks;
            sparkCursor += 1;
            const lag = 1 - tr * 0.16;
            spPos[tidx * 3] = origin.x;
            spPos[tidx * 3 + 1] = origin.y;
            spPos[tidx * 3 + 2] = origin.z;
            spCol[tidx * 3] = c.r;
            spCol[tidx * 3 + 1] = c.g;
            spCol[tidx * 3 + 2] = c.b;
            spVel[tidx].set(vx * lag, vy * lag, vz * lag);
            spSeed[tidx] = Math.random();
            spScale[tidx] = 0.52;
            spDecay[tidx] = 1 / (lifeDur * (0.68 - tr * 0.1));
            spLife[tidx] = 0.78;
          }
        }
      }
      spGeo.attributes.position.needsUpdate = true;
      spGeo.attributes.aColor.needsUpdate = true;
      spGeo.attributes.aSeed.needsUpdate = true;
      spGeo.attributes.aScale.needsUpdate = true;
      spGeo.attributes.aLife.needsUpdate = true;
    };

    let timeOffset = 0;
    const startTime = performance.now();
    phraseJumpRef.current = (targetIdx) => {
      const targetTimes = [13.6, 20.0, 26.8];
      timeOffset = targetTimes[targetIdx] - (performance.now() - startTime) * 0.001;
    };

    const hGold = new THREE.Color('#f0a473');
    const hSunset = new THREE.Color('#f26338');
    const hDusk = new THREE.Color('#6e2b57');
    const hNight = new THREE.Color('#1f1533'); // rich soft plum twilight horizon

    const camPosCurve = new THREE.CatmullRomCurve3(
      isMobile
        ? [
          new THREE.Vector3(7.4, 5.4, 15.8),
          new THREE.Vector3(4.4, 3.3, 11.8),
          new THREE.Vector3(2.0, 2.25, 9.8),
          new THREE.Vector3(-1.8, 2.08, 8.6),
          new THREE.Vector3(0.0, 2.1, 8.8),
        ]
        : [
          new THREE.Vector3(15.2, 11.4, 25.0),
          new THREE.Vector3(9.0, 5.5, 16.2),
          new THREE.Vector3(2.8, 2.3, 10.2),
          new THREE.Vector3(-2.2, 2.02, 8.5),
          new THREE.Vector3(0.0, 2.08, 8.8),
        ],
      false,
      'catmullrom',
      0.5
    );

    const camLookCurve = new THREE.CatmullRomCurve3(
      isMobile
        ? [
          new THREE.Vector3(0.0, 0.3, -6.2),
          new THREE.Vector3(0.0, 1.35, -7.8),
          new THREE.Vector3(-0.3, 2.4, -9.2),
          new THREE.Vector3(0.25, 4.15, -10.2),
          new THREE.Vector3(0.0, 5.4, -10.2),
        ]
        : [
          new THREE.Vector3(0.0, -0.4, -8.5),
          new THREE.Vector3(0.0, 1.0, -8.2),
          new THREE.Vector3(-0.4, 2.25, -9.4),
          new THREE.Vector3(0.3, 4.15, -10.2),
          new THREE.Vector3(0.0, 5.4, -10.2),
        ],
      false,
      'catmullrom',
      0.5
    );

    const tmpPos = new THREE.Vector3();
    const tmpLook = new THREE.Vector3();
    let smoothPx = 0;
    let smoothPy = 0;
    let lastMs = startTime;
    let lastNightSent = -1;
    let rafId = null;

    startGardenAmbience();

    const updateFrame = (nowMs) => {
      const dt = Math.min((nowMs - lastMs) * 0.001, 0.05);
      lastMs = nowMs;
      const t = prefersReducedMotion ? 27.0 : Math.max(0, (nowMs - startTime) * 0.001 + timeOffset);

      const damp = 1 - Math.exp(-3.2 * dt);
      smoothPx += (targetPointerRef.current.x - smoothPx) * damp;
      smoothPy += (targetPointerRef.current.y - smoothPy) * damp;

      const sunset = prefersReducedMotion ? 1 : THREE.MathUtils.smoothstep(t, 4.0, 8.2);
      const dusk = prefersReducedMotion ? 1 : THREE.MathUtils.smoothstep(t, 8.4, 11.4);
      const night = prefersReducedMotion ? 1 : THREE.MathUtils.smoothstep(t, 11.0, 14.5);
      const phase = prefersReducedMotion ? 1 : Math.min(1, t / 15.8);

      if (Math.abs(night - lastNightSent) > 0.02 || (night === 1 && lastNightSent !== 1)) {
        lastNightSent = night;
        updateGardenAmbience(night);
      }

      const nextClock = formatTwilightClock(phase);
      if (nextClock !== clockLabelRef.current) {
        clockLabelRef.current = nextClock;
        setClockText(nextClock);
        setIsNightIcon(phase >= 0.45);
      }

      horizonColor.copy(hGold).lerp(hSunset, sunset).lerp(hDusk, dusk).lerp(hNight, night);
      skyMat.uniforms.uTime.value = t;
      skyMat.uniforms.uSunset.value = sunset;
      skyMat.uniforms.uDusk.value = dusk;
      skyMat.uniforms.uNight.value = night;

      groundMat.uniforms.uSunset.value = sunset;
      groundMat.uniforms.uDusk.value = dusk;
      groundMat.uniforms.uNight.value = night;

      grassMat.uniforms.uTime.value = t;
      grassMat.uniforms.uSunset.value = sunset;
      grassMat.uniforms.uDusk.value = dusk;
      grassMat.uniforms.uNight.value = night;

      stemMat.uniforms.uTime.value = t;
      stemMat.uniforms.uNight.value = night;
      flowerMat.uniforms.uTime.value = t;
      flowerMat.uniforms.uSunset.value = sunset;
      flowerMat.uniforms.uNight.value = night;

      fairyMat.uniforms.uTime.value = t;
      pollenMat.uniforms.uTime.value = t;
      pollenMat.uniforms.uPollenVis.value = 1.0 - THREE.MathUtils.smoothstep(dusk, 0.1, 0.85);
      ridgeMats.forEach((rm) => {
        rm.uniforms.uSunRim.value = 1.0 - THREE.MathUtils.smoothstep(dusk, 0.0, 0.75);
      });
      mFfMat.uniforms.uTime.value = t;
      spMat.uniforms.uTime.value = t;

      const meadowVis = THREE.MathUtils.smoothstep(dusk, 0.2, 0.85);
      for (let i = 0; i < meadowFfCount; i += 1) {
        mFfLife[i] = meadowVis * (0.45 + 0.55 * Math.sin(t * 2.1 + mFfSeed[i] * 24.0));
        mFfPos[i * 3 + 1] += Math.sin(t * 1.1 + mFfSeed[i] * 18.0) * 0.002;
      }
      mFfGeo.attributes.aLife.needsUpdate = true;
      mFfGeo.attributes.position.needsUpdate = true;

      moonMat.uniforms.uOpacity.value = prefersReducedMotion ? 1 : THREE.MathUtils.smoothstep(t, 9.0, 12.6);
      moonMesh.quaternion.copy(camera.quaternion);

      const ffReveal = prefersReducedMotion ? 1 : THREE.MathUtils.smoothstep(t, 9.6, 11.0);
      const ffGather = prefersReducedMotion ? 1 : THREE.MathUtils.smoothstep(t, 10.0, 13.0);
      const morphState = prefersReducedMotion
        ? { fromIdx: 2, toIdx: 2, morph: 0, activeIdx: 2 }
        : getSkyMorphState(t);

      if (morphState.fromIdx !== lastFrom || morphState.toIdx !== lastTo) {
        lastFrom = morphState.fromIdx;
        lastTo = morphState.toIdx;
        fireflyGeo.attributes.aTargetFrom.array.set(phraseBuffers[lastFrom]);
        fireflyGeo.attributes.aTargetTo.array.set(phraseBuffers[lastTo]);
        fireflyGeo.attributes.aTargetFrom.needsUpdate = true;
        fireflyGeo.attributes.aTargetTo.needsUpdate = true;
      }
      if (morphState.activeIdx !== activePhraseRef.current) {
        activePhraseRef.current = morphState.activeIdx;
        setActivePhrase(morphState.activeIdx);
        if (soundEnabledRef.current && t > 11.0) {
          playSkyMorphShimmer(morphState.activeIdx);
        }
      }

      fireflyMat.uniforms.uTime.value = t;
      fireflyMat.uniforms.uReveal.value = ffReveal;
      fireflyMat.uniforms.uGather.value = ffGather;
      fireflyMat.uniforms.uMorph.value = morphState.morph;

      // Mobile max 0.14, desktop max 0.20 (zero cotton-blob bloom!)
      if (bloomPass) {
        bloomPass.strength = THREE.MathUtils.lerp(0.06, isMobile ? 0.14 : 0.2, night);
      }

      // Firefly-wisp spark burst fountain with gentle gravity & horizontal curl
      let anySpark = false;
      for (let i = 0; i < maxSparks; i += 1) {
        if (spLife[i] <= 0) continue;
        anySpark = true;
        spLife[i] = Math.max(0, spLife[i] - dt * spDecay[i]);
        spPos[i * 3] += spVel[i].x + Math.sin(t * 4.2 + spSeed[i] * 20.0) * 0.0025;
        spPos[i * 3 + 1] += spVel[i].y;
        spPos[i * 3 + 2] += spVel[i].z;
        spVel[i].multiplyScalar(0.968);
        spVel[i].y -= 0.0016; // gentle slow gravity fall
      }
      if (anySpark) {
        spGeo.attributes.position.needsUpdate = true;
        spGeo.attributes.aLife.needsUpdate = true;
      }

      // Brief 0.28s whisper-soft radial light flash (max opacity 0.22)
      for (const fl of flashes) {
        if (fl.life <= 0) continue;
        fl.life = Math.max(0, fl.life - dt / 0.28);
        fl.mat.uniforms.uOpacity.value = fl.life * fl.life * 0.22;
        if (fl.life <= 0) fl.mesh.visible = false;
      }

      if (prefersReducedMotion) {
        camPosCurve.getPoint(1, tmpPos);
        camLookCurve.getPoint(1, tmpLook);
        camera.position.copy(tmpPos);
        camera.lookAt(tmpLook);
      } else {
        const u = Math.min(1, t / 13.5);
        const eased = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
        camPosCurve.getPoint(eased, tmpPos);
        camLookCurve.getPoint(eased, tmpLook);

        const settle = THREE.MathUtils.smoothstep(t, 11.5, 15.0);
        const driftX = Math.sin((t - 11.5) * 0.16) * 0.42 * settle;
        const driftY = Math.cos((t - 11.5) * 0.2) * 0.08 * settle;
        const pWeight = THREE.MathUtils.smoothstep(t, 4.0, 10.0);

        const cx = tmpPos.x + driftX + smoothPx * 0.48 * pWeight;
        const cz = tmpPos.z;
        const cy = Math.max(terrainY(cx, cz) + 1.15, tmpPos.y + driftY - smoothPy * 0.16 * pWeight);

        camera.position.set(cx, cy, cz);
        camera.lookAt(tmpLook.x + driftX * 0.14, tmpLook.y, tmpLook.z);
      }

      if (composer) composer.render();
      else renderer.render(scene, camera);
    };

    if (prefersReducedMotion) updateFrame(performance.now());
    else {
      const animate = (now) => {
        rafId = window.requestAnimationFrame(animate);
        updateFrame(now);
      };
      rafId = window.requestAnimationFrame(animate);
    }

    const handleResize = () => {
      const { w: nw, h: nh } = getDims();
      const mobileNow = nw <= 640;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      const pr = Math.min(window.devicePixelRatio || 1, mobileNow ? 1.5 : 1.75);
      renderer.setPixelRatio(pr);
      renderer.setSize(nw, nh);
      if (composer) {
        composer.setPixelRatio(pr);
        composer.setSize(nw, nh);
      }
      if (bloomPass) bloomPass.resolution.set(nw, nh);
      positionMoon(mobileNow);
      fireflyMat.uniforms.uPixelRatio.value = pr;
      fireflyMat.uniforms.uIsMobile.value = mobileNow ? 1.0 : 0.0;
      fairyMat.uniforms.uPixelRatio.value = pr;
      fairyMat.uniforms.uIsMobile.value = mobileNow ? 1.0 : 0.0;
      pollenMat.uniforms.uPixelRatio.value = pr;
      mFfMat.uniforms.uPixelRatio.value = pr;
      mFfMat.uniforms.uIsMobile.value = mobileNow ? 1.0 : 0.0;
      spMat.uniforms.uPixelRatio.value = pr;
      spMat.uniforms.uIsMobile.value = mobileNow ? 1.0 : 0.0;
      if (prefersReducedMotion) updateFrame(performance.now());
    };

    window.addEventListener('resize', handleResize);
    let ro = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(handleResize);
      ro.observe(container);
    }

    return () => {
      unmounted = true;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      if (ro) ro.disconnect();
      tapFxRef.current = null;
      phraseJumpRef.current = null;
      stopGardenAmbience();
      disposeAtlasLoader();

      skyGeo.dispose();
      skyMat.dispose();
      moonGeo.dispose();
      moonMat.dispose();
      groundGeo.dispose();
      groundMat.dispose();
      ridgeGeos.forEach((g) => g.dispose());
      ridgeMats.forEach((m) => m.dispose());
      grassGeo.dispose();
      grassMat.dispose();
      stemGeo.dispose();
      stemMat.dispose();
      blossomGeo.dispose();
      flowerMat.dispose();
      fireflyGeo.dispose();
      fireflyMat.dispose();
      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
      disposableTexs.forEach((tx) => tx.dispose());
      if (composer) composer.dispose();

      if (renderer.domElement && renderer.domElement.parentNode) {
        renderer.domElement.parentNode.removeChild(renderer.domElement);
      }
      renderer.dispose();
    };
  }, [prefersReducedMotion]);

  const handlePointerDown = (event) => {
    setHintHidden(true);
    tapFxRef.current?.(event.clientX, event.clientY);
    if (soundEnabledRef.current) {
      const yNorm = event.clientY / Math.max(1, window.innerHeight);
      playBloomNote(noteIdxRef.current, yNorm);
      noteIdxRef.current += 1;
    }
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(10);
    }
  };

  const handlePointerMove = (event) => {
    targetPointerRef.current = {
      x: (event.clientX / Math.max(1, window.innerWidth)) * 2 - 1,
      y: (event.clientY / Math.max(1, window.innerHeight)) * 2 - 1,
    };
  };

  const handleJumpPhrase = (idx, event) => {
    event.stopPropagation();
    phraseJumpRef.current?.(idx);
    activePhraseRef.current = idx;
    setActivePhrase(idx);
    if (soundEnabledRef.current) {
      playSkyMorphShimmer(idx);
    }
  };

  const handleEnterFinaleClick = (event) => {
    event.stopPropagation();
    if (!onEnterFinale || enteringFinale) return;
    if (soundEnabledRef.current) {
      playBloomNote(4);
    }
    if (prefersReducedMotion) {
      onEnterFinale();
      return;
    }
    setEnteringFinale(true);
    finaleLeaveTimerRef.current = window.setTimeout(() => {
      onEnterFinale();
    }, 850);
  };

  return (
    <div className={`${styles.wrapper} ${enteringFinale ? styles.wrapperSkyward : ''}`}>
      <div
        ref={mountRef}
        className={styles.canvasMount}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        role="img"
        aria-label="Fullscreen 3D velvet twilight flower garden with foliage-wrapped bronze arbor, crescent moon, and crisp morphing sky text"
      />

      {atlasError && (
        <div className={styles.atlasNotice} role="status">
          Missing flower atlas PNGs in public/flowers/
        </div>
      )}

      <div className={styles.topCenterHud}>
        <div className={styles.twilightClock} aria-live="off">
          <span>{clockText}</span>
          {isNightIcon ? (
            <Moon size={12} strokeWidth={1.5} className={styles.clockIcon} aria-hidden="true" />
          ) : (
            <Sun size={12} strokeWidth={1.5} className={styles.clockIcon} aria-hidden="true" />
          )}
        </div>

        <div className={styles.phraseDots} role="tablist" aria-label="Sky message sequence">
          {copy.skySequence.map((label, idx) => (
            <button
              key={label}
              type="button"
              role="tab"
              aria-selected={activePhrase === idx}
              aria-label={`Show sky message: ${label}`}
              title={label}
              className={`${styles.phraseDot} ${activePhrase === idx ? styles.phraseDotActive : ''}`}
              onClick={(e) => handleJumpPhrase(idx, e)}
            />
          ))}
        </div>
      </div>

      <div className={styles.topRight}>
        <button
          type="button"
          className={styles.iconBtn}
          onClick={onToggleSound}
          aria-label={soundEnabled ? 'Mute sound' : 'Enable sound'}
          title={soundEnabled ? 'Sound on' : 'Sound off'}
        >
          {soundEnabled ? (
            <Volume2 size={16} strokeWidth={1.55} aria-hidden="true" />
          ) : (
            <VolumeX size={16} strokeWidth={1.55} aria-hidden="true" />
          )}
        </button>

        <button
          type="button"
          className={styles.iconBtn}
          onClick={onReadNoteAgain}
          aria-label="Read letter again"
          title="Read letter again"
        >
          <BookOpen size={15} strokeWidth={1.55} aria-hidden="true" />
        </button>
      </div>

      <div className={styles.bottomCaption}>
        <div className={styles.captionScrim} aria-hidden="true" />
        {showFinaleCta && onEnterFinale && (
          <button
            type="button"
            className={styles.finaleBtn}
            onClick={handleEnterFinaleClick}
          >
            <span>{copy.finaleCta}</span>
            <ArrowRight
              size={13}
              strokeWidth={1.6}
              className={styles.finaleArrow}
              aria-hidden="true"
            />
          </button>
        )}
        <p className={styles.captionLine}>{copy.caption}</p>
        <p className={`${styles.hintLine} ${hintHidden ? styles.hintFaded : ''}`}>{copy.hint}</p>
      </div>

      {/* Silky 0.85s skyward cosmic-indigo fade into Stage 5 Finale */}
      <div
        className={`${styles.skywardVeil} ${enteringFinale ? styles.skywardVeilVisible : ''}`}
        aria-hidden="true"
      />
    </div>
  );
}
