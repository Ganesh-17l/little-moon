import * as THREE from 'three';
import {
  addCompanionStudioLights,
  buildCompanionRig,
  createSkyStudioEnvMap,
} from './companionRigBuilder';

// In-memory cache for rendered 3D companion avatar snapshots (v2)
const snapshotCache = new Map();

/**
 * Generate a transparent PNG data URL of the real 3D companion model.
 * Uses Three.js offscreen renderer, matching CompanionScene.jsx 1:1.
 */
export function generate3DCompanionSnapshot(expression = 'neutral') {
  if (typeof window === 'undefined') return null;

  if (snapshotCache.has(expression)) {
    return snapshotCache.get(expression);
  }

  try {
    const localSaved = localStorage.getItem(`companion_3d_avatar_v3_${expression}`);
    if (localSaved && localSaved.startsWith('data:image/png')) {
      snapshotCache.set(expression, localSaved);
      return localSaved;
    }
  } catch {
    // ignore storage quota/security restrictions
  }

  try {
    const width = 180;
    const height = 180;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 100);
    camera.position.set(0, 0.14, 6.45);

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(1);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const envTarget = createSkyStudioEnvMap(renderer);
    scene.environment = envTarget.texture;
    addCompanionStudioLights(scene);

    const rig = buildCompanionRig();
    rig.applyEyes(expression);
    scene.add(rig.rigRoot);

    renderer.render(scene, camera);
    const dataUrl = canvas.toDataURL('image/png');

    rig.dispose();
    envTarget.dispose();
    renderer.dispose();

    snapshotCache.set(expression, dataUrl);
    try {
      localStorage.setItem(`companion_3d_avatar_v3_${expression}`, dataUrl);
    } catch {
      // ignore
    }

    return dataUrl;
  } catch (err) {
    console.error('Failed to generate 3D companion avatar:', err);
    return null;
  }
}
