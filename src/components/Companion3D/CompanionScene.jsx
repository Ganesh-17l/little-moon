import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import {
  addCompanionStudioLights,
  buildCompanionRig,
  createSkyStudioEnvMap,
} from '../../utils/companionRigBuilder';
import styles from './CompanionScene.module.css';

const CompanionScene = ({
  expression = 'neutral',
  animation = 'floatIdle',
  aiState = 'idle', // 'idle' | 'thinking' | 'streaming' | 'completed' | 'error' | 'cancelled'
  height = '320px',
  width = '100%',
  compact = false,
  interactive = true,
  onModelClick,
}) => {
  const mountRef = useRef(null);
  const currentExprRef = useRef(expression);
  const currentAnimRef = useRef(animation);
  const currentAiStateRef = useRef(aiState);
  const compactRef = useRef(compact);

  useEffect(() => {
    currentExprRef.current = expression;
  }, [expression]);

  useEffect(() => {
    currentAnimRef.current = animation;
  }, [animation]);

  useEffect(() => {
    currentAiStateRef.current = aiState;
  }, [aiState]);

  useEffect(() => {
    compactRef.current = compact;
  }, [compact]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let animationFrameId;
    const canvasWidth = container.clientWidth || 320;
    const canvasHeight = container.clientHeight || 320;

    // 1. Scene & Camera
    const scene = new THREE.Scene();
    const aspect = canvasWidth / canvasHeight;
    const baseCameraZ = aspect < 1.35 ? 5.15 + (1.35 - aspect) * 2.4 : 5.15;
    const camera = new THREE.PerspectiveCamera(34, aspect, 0.1, 100);
    camera.position.set(0, compactRef.current ? 0.06 : 0.14, compactRef.current ? 5.25 : baseCameraZ);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
    renderer.setSize(canvasWidth, canvasHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);

    // 2. Sky Studio Environment IBL & Calibrated Lighting
    const envTarget = createSkyStudioEnvMap(renderer);
    scene.environment = envTarget.texture;
    const { coolFillLight, skyRimLight } = addCompanionStudioLights(scene);

    // 3. Companion Rig (Pearl Body, Cheek Blushes, Glossy Catchlight Eyes, Sky-Silk Wings, Little Moon Charm)
    const rig = buildCompanionRig();
    scene.add(rig.rigRoot);

    // 4. Ground Sky-Shadow + Glowing Elliptical Halo Ring
    function createGroundHaloTexture() {
      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 256;
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, 256, 256);

      // Soft ambient drop shadow in the center
      const shadowGrad = ctx.createRadialGradient(128, 128, 12, 128, 128, 86);
      shadowGrad.addColorStop(0.0, 'rgba(14, 92, 173, 0.16)');
      shadowGrad.addColorStop(0.6, 'rgba(29, 140, 248, 0.06)');
      shadowGrad.addColorStop(1.0, 'rgba(29, 140, 248, 0)');
      ctx.fillStyle = shadowGrad;
      ctx.beginPath();
      ctx.ellipse(128, 128, 88, 44, 0, 0, Math.PI * 2);
      ctx.fill();

      // Outer luminous sky aura
      ctx.beginPath();
      ctx.ellipse(128, 128, 102, 54, 0, 0, Math.PI * 2);
      ctx.lineWidth = 22;
      ctx.strokeStyle = 'rgba(29, 140, 248, 0.18)';
      ctx.stroke();

      // Silk-blue mid ring
      ctx.beginPath();
      ctx.ellipse(128, 128, 102, 54, 0, 0, Math.PI * 2);
      ctx.lineWidth = 8;
      ctx.strokeStyle = 'rgba(122, 196, 255, 0.72)';
      ctx.stroke();

      // Crisp inner pearl highlight
      ctx.beginPath();
      ctx.ellipse(128, 128, 102, 54, 0, 0, Math.PI * 2);
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.96)';
      ctx.stroke();

      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    }

    const groundHaloGeo = new THREE.PlaneGeometry(2.65, 1.42);
    const groundHaloTex = createGroundHaloTexture();
    const groundHaloMat = new THREE.MeshBasicMaterial({
      map: groundHaloTex,
      transparent: true,
      opacity: compactRef.current ? 0 : 0.92,
      depthWrite: false,
    });
    const groundHalo = new THREE.Mesh(groundHaloGeo, groundHaloMat);
    groundHalo.rotation.x = -Math.PI / 2;
    groundHalo.position.y = -1.24;
    scene.add(groundHalo);

    // 4.1 Primary 3D Translucent Orbital Ring
    const primaryOrbitGroup = new THREE.Group();
    primaryOrbitGroup.rotation.x = 0.36;
    primaryOrbitGroup.rotation.z = -0.22;
    scene.add(primaryOrbitGroup);

    const orbitRingGeo = new THREE.TorusGeometry(1.52, 0.014, 16, 128);
    const orbitRingMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#E9F5FF'),
      emissive: new THREE.Color('#1D8CF8'),
      emissiveIntensity: 0.45,
      roughness: 0.15,
      clearcoat: 1.0,
      transparent: true,
      opacity: compactRef.current ? 0 : 0.65,
    });
    const orbitRing = new THREE.Mesh(orbitRingGeo, orbitRingMat);
    orbitRing.rotation.x = Math.PI / 2;
    orbitRing.scale.set(1.12, 0.84, 1.0);
    primaryOrbitGroup.add(orbitRing);

    // Secondary Whisper Ring
    const secondaryOrbitGeo = new THREE.TorusGeometry(1.38, 0.008, 12, 120);
    const secondaryOrbitMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#7AC4FF'),
      transparent: true,
      opacity: compactRef.current ? 0 : 0.34,
    });
    const secondaryRing = new THREE.Mesh(secondaryOrbitGeo, secondaryOrbitMat);
    secondaryRing.rotation.x = Math.PI / 2 + 0.24;
    secondaryRing.rotation.y = 0.32;
    secondaryRing.scale.set(1.06, 0.92, 1.0);
    primaryOrbitGroup.add(secondaryRing);

    // 4.2 Orbiting Star Node Sprites
    function createStarSpriteTexture() {
      const canvas = document.createElement('canvas');
      canvas.width = 64;
      canvas.height = 64;
      const ctx = canvas.getContext('2d');
      const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
      grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
      grad.addColorStop(0.32, 'rgba(29, 140, 248, 0.78)');
      grad.addColorStop(0.68, 'rgba(122, 196, 255, 0.28)');
      grad.addColorStop(1, 'rgba(122, 196, 255, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(32, 32, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(32, 4);
      ctx.quadraticCurveTo(32, 32, 4, 32);
      ctx.quadraticCurveTo(32, 32, 32, 60);
      ctx.quadraticCurveTo(32, 32, 60, 32);
      ctx.quadraticCurveTo(32, 32, 32, 4);
      ctx.fill();
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    }

    const starTexture = createStarSpriteTexture();
    const starMaterial = new THREE.SpriteMaterial({
      map: starTexture,
      transparent: true,
      opacity: compactRef.current ? 0 : 0.95,
    });

    const starNode1 = new THREE.Sprite(starMaterial);
    starNode1.scale.set(0.32, 0.32, 1);
    primaryOrbitGroup.add(starNode1);

    const starNode2 = new THREE.Sprite(starMaterial);
    starNode2.scale.set(0.24, 0.24, 1);
    primaryOrbitGroup.add(starNode2);

    const starNode3 = new THREE.Sprite(starMaterial);
    starNode3.scale.set(0.18, 0.18, 1);
    primaryOrbitGroup.add(starNode3);

    const orbitCurve = new THREE.EllipseCurve(0, 0, 1.52 * 1.12, 1.52 * 0.84, 0, Math.PI * 2, false, 0);

    // 5. Drag to Orbit + Gentle Gaze Tracking Support
    let isDragging = false;
    let hasMoved = false;
    let prevMouseX = 0;
    let targetRotY = 0;
    let pointerGazeX = 0;
    let pointerGazeY = 0;

    const onPointerDown = (e) => {
      if (!interactive) return;
      isDragging = true;
      hasMoved = false;
      prevMouseX = e.clientX || (e.touches && e.touches[0].clientX) || 0;
    };

    const onPointerMove = (e) => {
      const clientX = e.clientX || (e.touches && e.touches[0].clientX);
      const clientY = e.clientY || (e.touches && e.touches[0].clientY);

      if (typeof clientX === 'number' && typeof clientY === 'number' && container) {
        const rect = container.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          const nx = ((clientX - rect.left) / rect.width) * 2 - 1;
          const ny = ((clientY - rect.top) / rect.height) * 2 - 1;
          pointerGazeX = THREE.MathUtils.clamp(nx, -1, 1);
          pointerGazeY = THREE.MathUtils.clamp(ny, -1, 1);
        }
      }

      if (!isDragging || !interactive) return;
      const cx = clientX || 0;
      const deltaX = cx - prevMouseX;
      if (Math.abs(deltaX) > 2) hasMoved = true;
      prevMouseX = cx;
      targetRotY += deltaX * 0.015;
    };

    const onPointerLeave = () => {
      pointerGazeX = 0;
      pointerGazeY = 0;
    };

    const onPointerUp = () => {
      if (isDragging && !hasMoved) {
        // Tap/click: Joyful 360 spin!
        targetRotY += Math.PI * 2;
        if (onModelClick) onModelClick();
      }
      isDragging = false;
    };

    const domElement = renderer.domElement;
    domElement.addEventListener('mousedown', onPointerDown);
    domElement.addEventListener('touchstart', onPointerDown, { passive: true });
    domElement.addEventListener('mouseleave', onPointerLeave);
    window.addEventListener('mousemove', onPointerMove);
    window.addEventListener('touchmove', onPointerMove, { passive: true });
    window.addEventListener('mouseup', onPointerUp);
    window.addEventListener('touchend', onPointerUp);

    // 6. Animation Loop
    const clock = new THREE.Clock();
    let nextBlink = 3.0;
    let isBlinking = false;
    let lastRenderedExpr = 'neutral';

    const animate = () => {
      animationFrameId = requestAnimationFrame(animate);
      const elapsed = clock.getElapsedTime();

      const targetExpr = currentExprRef.current || 'neutral';
      if (targetExpr !== lastRenderedExpr && !isBlinking) {
        lastRenderedExpr = targetExpr;
        rig.applyEyes(targetExpr);
      }

      // Auto-blink
      if (['neutral', 'curious'].includes(targetExpr)) {
        if (!isBlinking && elapsed > nextBlink) {
          isBlinking = true;
          rig.applyEyes('closedBlink');
        } else if (isBlinking && elapsed > nextBlink + 0.14) {
          isBlinking = false;
          rig.applyEyes(targetExpr);
          nextBlink = elapsed + 3.2 + Math.random() * 2.5;
        }
      }

      const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const motionScale = prefersReduced ? 0.2 : 1.0;

      const currentAiState = currentAiStateRef.current || 'idle';
      const currentAnim = currentAnimRef.current || 'floatIdle';
      const isCompact = compactRef.current;

      let floatY = 0;
      let flap = 0;
      let wingSweepZ = 0;
      let tiltZ = 0;
      let rotX = 0;
      let scaleTarget = 1.0;
      let targetRimIntensity = 1.25;
      let targetFillIntensity = 1.15;

      if (currentAiState === 'thinking') {
        floatY = Math.sin(elapsed * 2.8) * 0.04 * motionScale;
        flap = (0.04 + Math.sin(elapsed * 3.2) * 0.06) * motionScale;
        wingSweepZ = Math.sin(elapsed * 3.2) * 0.04 * motionScale;
        rotX = 0.08 * motionScale;
        scaleTarget = 1.015 + Math.sin(elapsed * 2.5) * 0.012 * motionScale;
        targetRimIntensity = 1.65 + Math.sin(elapsed * 3.2) * 0.35;
        targetFillIntensity = 1.35 + Math.cos(elapsed * 3.2) * 0.25;
      } else if (currentAiState === 'streaming') {
        floatY = Math.sin(elapsed * 2.3) * 0.055 * motionScale;
        flap = Math.sin(elapsed * 2.6) * 0.095 * motionScale;
        wingSweepZ = Math.cos(elapsed * 2.6) * 0.05 * motionScale;
        rotX = 0.03 * motionScale;
        scaleTarget = 1.008 + Math.sin(elapsed * 2.0) * 0.008 * motionScale;
        targetRimIntensity = 1.45 + Math.sin(elapsed * 2.2) * 0.2;
        targetFillIntensity = 1.2 + Math.sin(elapsed * 2.0) * 0.15;
      } else if (currentAiState === 'completed') {
        const completionNod = Math.max(0, Math.sin(elapsed * 3.8)) * 0.07;
        floatY = completionNod * motionScale;
        flap = Math.sin(elapsed * 4.5) * 0.15 * motionScale;
        scaleTarget = 1.02;
        targetRimIntensity = 1.5;
        targetFillIntensity = 1.25;
      } else {
        const primaryWave = Math.sin(elapsed * 1.6) * 0.045;
        const secondaryHarmonic = Math.sin(elapsed * 0.75 + 0.4) * 0.015;
        floatY = (primaryWave + secondaryHarmonic) * motionScale;
        flap = Math.sin(elapsed * 1.8) * 0.06 * motionScale;
        wingSweepZ = Math.cos(elapsed * 1.8) * 0.025 * motionScale;
        scaleTarget = 1.0 + Math.sin(elapsed * 1.4) * 0.01 * motionScale;
        targetRimIntensity = 1.25 + Math.sin(elapsed * 1.1) * 0.14;
        targetFillIntensity = 1.1 + Math.sin(elapsed * 1.3 + 1.0) * 0.1;
      }

      if (currentAnim === 'greeting') {
        floatY = (Math.sin(elapsed * 2.5) * 0.08 + Math.abs(Math.sin(elapsed * 4.0)) * 0.06) * motionScale;
        flap = Math.sin(elapsed * 5.5) * 0.18 * motionScale;
      } else if (currentAnim === 'excitedBounce') {
        const bounce = Math.abs(Math.sin(elapsed * 4.2));
        floatY = bounce * 0.16 * motionScale;
        flap = Math.sin(elapsed * 4.2) * 0.24 * motionScale;
      } else if (currentAnim === 'tiltLeft') {
        tiltZ = 0.18 * motionScale;
      } else if (currentAnim === 'tiltRight') {
        tiltZ = -0.18 * motionScale;
      }

      // Expressive blush boost on joyful expressions
      const targetBlushOpacity =
        targetExpr === 'love'
          ? 0.92
          : targetExpr === 'happy' || targetExpr === 'laugh'
            ? 0.82
            : 0.68;
      rig.blushMaterial.opacity = THREE.MathUtils.lerp(
        rig.blushMaterial.opacity,
        targetBlushOpacity,
        0.08
      );

      // Gentle cursor gaze tracking (spherical rotation keeps conformed eyes flush with body)
      const gazeRotY = !isCompact && interactive ? pointerGazeX * 0.12 * motionScale : 0;
      const gazeRotX = !isCompact && interactive ? pointerGazeY * 0.07 * motionScale : 0;

      rig.rigBody.position.y = THREE.MathUtils.lerp(rig.rigBody.position.y, floatY, 0.12);
      rig.rigBody.rotation.x = THREE.MathUtils.lerp(rig.rigBody.rotation.x, rotX + gazeRotX, 0.08);
      rig.rigBody.rotation.z = THREE.MathUtils.lerp(rig.rigBody.rotation.z, tiltZ, 0.1);
      rig.rigRoot.rotation.y = THREE.MathUtils.lerp(rig.rigRoot.rotation.y, targetRotY + gazeRotY, 0.1);

      rig.eyeGroup.rotation.y = THREE.MathUtils.lerp(rig.eyeGroup.rotation.y, gazeRotY * 0.55, 0.12);
      rig.eyeGroup.rotation.x = THREE.MathUtils.lerp(rig.eyeGroup.rotation.x, gazeRotX * 0.45, 0.12);

      rig.companionBody.scale.setScalar(
        THREE.MathUtils.lerp(rig.companionBody.scale.x, scaleTarget, 0.1)
      );

      skyRimLight.intensity = THREE.MathUtils.lerp(skyRimLight.intensity, targetRimIntensity, 0.08);
      coolFillLight.intensity = THREE.MathUtils.lerp(coolFillLight.intensity, targetFillIntensity, 0.08);

      // Wings flap + subtle pitch sweep
      rig.rigWingRight.rotation.y = -0.18 - flap;
      rig.rigWingLeft.rotation.y = 0.18 + flap;
      rig.rigWingRight.rotation.z = wingSweepZ;
      rig.rigWingLeft.rotation.z = -wingSweepZ;

      // Floating Little Moon charm gentle bob + starlet shimmer
      rig.moonCharm.group.position.y = 1.18 + Math.sin(elapsed * 2.1 + 0.6) * 0.04 * motionScale;
      rig.moonCharm.group.rotation.y = Math.sin(elapsed * 1.1) * 0.18 * motionScale;
      rig.moonCharm.starMesh.rotation.z = elapsed * 0.9 * motionScale;

      // Smooth fade for compact header vs full welcome stage
      const targetStageAlpha = isCompact ? 0 : 1;
      groundHaloMat.opacity = THREE.MathUtils.lerp(groundHaloMat.opacity, 0.92 * targetStageAlpha, 0.1);
      orbitRingMat.opacity = THREE.MathUtils.lerp(orbitRingMat.opacity, 0.65 * targetStageAlpha, 0.1);
      secondaryOrbitMat.opacity = THREE.MathUtils.lerp(secondaryOrbitMat.opacity, 0.34 * targetStageAlpha, 0.1);
      starMaterial.opacity = THREE.MathUtils.lerp(starMaterial.opacity, 0.95 * targetStageAlpha, 0.1);
      camera.position.y = THREE.MathUtils.lerp(camera.position.y, isCompact ? 0.06 : 0.12, 0.1);

      // Orbital star nodes & ground halo pulse
      if (orbitRingMat.opacity > 0.01) {
        const t1 = elapsed * 0.42;
        const t2 = elapsed * 0.42 + Math.PI * 0.72;
        const t3 = elapsed * 0.42 + Math.PI * 1.42;
        const p1 = orbitCurve.getPoint((t1 / (Math.PI * 2)) % 1);
        const p2 = orbitCurve.getPoint((t2 / (Math.PI * 2)) % 1);
        const p3 = orbitCurve.getPoint((t3 / (Math.PI * 2)) % 1);
        starNode1.position.set(p1.x, 0, p1.y);
        starNode2.position.set(p2.x, 0, p2.y);
        starNode3.position.set(p3.x, 0, p3.y);

        secondaryRing.rotation.z = elapsed * 0.15 * motionScale;

        const haloPulse = 1.0 + Math.sin(elapsed * 2.2) * 0.04;
        groundHalo.scale.set(haloPulse, haloPulse, 1.0);
      }

      renderer.render(scene, camera);

      // Capture live 3D companion snapshot for message avatars on first render
      if (!window.__COMPANION_3D_LIVE_SNAPSHOT_V3__) {
        try {
          const liveUrl = renderer.domElement.toDataURL('image/png');
          if (liveUrl && liveUrl.length > 500) {
            window.__COMPANION_3D_LIVE_SNAPSHOT_V3__ = liveUrl;
            try {
              localStorage.setItem('companion_3d_avatar_v3_live', liveUrl);
            } catch {
              // ignore
            }
            window.dispatchEvent(
              new CustomEvent('companion-avatar-updated', { detail: liveUrl })
            );
          }
        } catch {
          // ignore
        }
      }
    };

    animate();

    // 7. Resize handling (including smooth container height transitions)
    const handleResize = () => {
      if (!container) return;
      const newW = container.clientWidth || 320;
      const newH = container.clientHeight || 320;
      const newAspect = newW / newH;
      camera.aspect = newAspect;
      if (!compactRef.current) {
        camera.position.z = newAspect < 1.35 ? 5.15 + (1.35 - newAspect) * 2.4 : 5.15;
      }
      camera.updateProjectionMatrix();
      renderer.setSize(newW, newH);
    };

    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : null;
    resizeObserver?.observe(container);
    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(animationFrameId);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', handleResize);
      domElement.removeEventListener('mousedown', onPointerDown);
      domElement.removeEventListener('touchstart', onPointerDown);
      domElement.removeEventListener('mouseleave', onPointerLeave);
      window.removeEventListener('mousemove', onPointerMove);
      window.removeEventListener('touchmove', onPointerMove);
      window.removeEventListener('mouseup', onPointerUp);
      window.removeEventListener('touchend', onPointerUp);
      if (renderer.domElement && renderer.domElement.parentNode) {
        renderer.domElement.parentNode.removeChild(renderer.domElement);
      }

      rig.dispose();
      groundHaloGeo.dispose();
      groundHaloTex.dispose();
      groundHaloMat.dispose();
      orbitRingGeo.dispose();
      orbitRingMat.dispose();
      secondaryOrbitGeo.dispose();
      secondaryOrbitMat.dispose();
      starTexture.dispose();
      starMaterial.dispose();
      envTarget.dispose();
      renderer.dispose();
    };
  }, [interactive]);

  return (
    <div
      ref={mountRef}
      className={`${styles.canvasContainer} ${compact ? styles.compactCanvas : ''}`}
      style={{ width, height }}
      role="region"
      aria-label="3D AI Companion Brother"
    />
  );
};

export default CompanionScene;
