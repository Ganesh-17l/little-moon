import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Generates a luminous sky-blue & white studio environment map via PMREMGenerator
 * so clearcoat, iridescence, and translucent glass wings reflect crisp studio highlights.
 */
export function createSkyStudioEnvMap(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#DCEEFF');

  const disposables = [];
  const addPanel = (geo, colorHex, emissiveHex, intensity, pos, rot) => {
    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(colorHex),
      emissive: new THREE.Color(emissiveHex),
      emissiveIntensity: intensity,
      roughness: 0.2,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(...pos);
    if (rot) mesh.rotation.set(...rot);
    envScene.add(mesh);
    disposables.push(geo, mat);
  };

  // Overhead white softbox
  addPanel(new THREE.PlaneGeometry(14, 14), '#FFFFFF', '#FFFFFF', 2.4, [0, 7, 0], [Math.PI / 2, 0, 0]);
  // Front-top pearl key reflection
  addPanel(new THREE.CircleGeometry(3.8, 32), '#FFFFFF', '#FFFFFF', 1.9, [-2.5, 4.5, 6.2], [0.4, -0.35, 0]);
  // Left luminous sky-silk rim strip
  addPanel(new THREE.PlaneGeometry(6, 10), '#7AC4FF', '#7AC4FF', 2.1, [-7.5, 1.5, 1], [0, Math.PI / 2, 0]);
  // Right sapphire accent strip
  addPanel(new THREE.PlaneGeometry(6, 10), '#1D8CF8', '#1D8CF8', 1.9, [7.5, 1.5, -1], [0, -Math.PI / 2, 0]);
  // Lower frosted-mist bounce floor
  addPanel(new THREE.PlaneGeometry(16, 16), '#E9F5FF', '#E9F5FF', 1.15, [0, -6.5, 0], [-Math.PI / 2, 0, 0]);

  const target = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  disposables.forEach((d) => d.dispose());

  return target;
}

function createColoredBodyTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  // Rich Sky-Blue Optical Gradient (top luminous sky -> vibrant c4 azure -> c3 sapphire depth)
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, '#9AD4FF');
  grad.addColorStop(0.32, '#5BB4FF');
  grad.addColorStop(0.68, '#1D8CF8');
  grad.addColorStop(1.0, '#0E5CAD');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Soft brighter azure face glow centered at u=0.25 (+Z front of Three.js SphereGeometry)
  const faceGlow = ctx.createRadialGradient(128, 250, 18, 128, 250, 170);
  faceGlow.addColorStop(0.0, 'rgba(205, 238, 255, 0.55)');
  faceGlow.addColorStop(0.55, 'rgba(122, 196, 255, 0.25)');
  faceGlow.addColorStop(1.0, 'rgba(29, 140, 248, 0.0)');
  ctx.fillStyle = faceGlow;
  ctx.fillRect(0, 0, 512, 512);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWingTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  // Luminous Ice-Cyan to Deep Sapphire wing gradient for crisp separation from sky-blue body
  const grad = ctx.createLinearGradient(30, 440, 480, 60);
  grad.addColorStop(0.0, '#E9F5FF');
  grad.addColorStop(0.28, '#9CD8FF');
  grad.addColorStop(0.58, '#4CC3FF');
  grad.addColorStop(0.84, '#1D8CF8');
  grad.addColorStop(1.0, '#09366E');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Luminous radial inner wing glow
  const radial = ctx.createRadialGradient(140, 290, 20, 220, 256, 300);
  radial.addColorStop(0.0, 'rgba(255, 255, 255, 0.52)');
  radial.addColorStop(0.55, 'rgba(122, 196, 255, 0.2)');
  radial.addColorStop(1.0, 'rgba(9, 54, 110, 0.12)');
  ctx.fillStyle = radial;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle silk feather sheen streaks
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.26)';
  ctx.lineWidth = 4;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(40, 180 + i * 38);
    ctx.quadraticCurveTo(250, 140 + i * 34, 480, 90 + i * 38);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBlushTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 58);
  grad.addColorStop(0.0, 'rgba(255, 118, 168, 0.85)');
  grad.addColorStop(0.45, 'rgba(255, 152, 192, 0.42)');
  grad.addColorStop(1.0, 'rgba(255, 182, 212, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPetalLobeGeometry(length, maxWidth, thickness, upwardSweep, curveBack) {
  const geo = new THREE.SphereGeometry(1, 44, 32);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const u = (v.x + 1) * 0.5;
    const widthEnvelope = 0.26 + 0.74 * Math.sin(Math.pow(u, 0.66) * Math.PI * 0.93);
    const thickEnvelope = (0.46 + 0.54 * Math.sin(u * Math.PI * 0.88)) * (1.0 - 0.14 * v.y * v.y);
    const x = u * length;
    const y = v.y * maxWidth * widthEnvelope + Math.pow(u, 1.55) * upwardSweep;
    const crease = Math.exp(-Math.pow((v.y - 0.12) * 3.2, 2)) * Math.sin(u * Math.PI) * 0.036;
    const z =
      v.z * thickness * thickEnvelope -
      Math.pow(u, 1.38) * curveBack -
      (v.z > 0 ? crease : 0);
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

function createWingRig(isRightSide, wingMaterial) {
  const dir = isRightSide ? 1 : -1;
  const rigWing = new THREE.Group();

  const upperGeo = createPetalLobeGeometry(1.22, 0.47, 0.22, 0.24, 0.07);
  upperGeo.applyMatrix4(
    new THREE.Matrix4().compose(
      new THREE.Vector3(0, 0.11, 0),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0.06, -0.1 * dir, 0.49 * dir)),
      new THREE.Vector3(dir, 1, 1)
    )
  );

  const midGeo = createPetalLobeGeometry(0.82, 0.35, 0.19, 0.06, 0.05);
  midGeo.applyMatrix4(
    new THREE.Matrix4().compose(
      new THREE.Vector3(-0.03 * dir, -0.16, -0.04),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0.03, -0.14 * dir, 0.04 * dir)),
      new THREE.Vector3(dir, 1, 1)
    )
  );

  const lowGeo = createPetalLobeGeometry(0.54, 0.26, 0.16, -0.02, 0.03);
  lowGeo.applyMatrix4(
    new THREE.Matrix4().compose(
      new THREE.Vector3(-0.07 * dir, -0.37, -0.08),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0.02, -0.18 * dir, -0.32 * dir)),
      new THREE.Vector3(dir, 1, 1)
    )
  );

  if (!isRightSide) {
    [upperGeo, midGeo, lowGeo].forEach((g) => {
      const index = g.index;
      for (let i = 0; i < index.count; i += 3) {
        const tmp = index.getX(i + 1);
        index.setX(i + 1, index.getX(i + 2));
        index.setX(i + 2, tmp);
      }
      g.computeVertexNormals();
    });
  }

  const mergedGeo = BufferGeometryUtils.mergeGeometries([upperGeo, midGeo, lowGeo], false);
  mergedGeo.computeVertexNormals();
  const wingMesh = new THREE.Mesh(mergedGeo, wingMaterial);
  rigWing.add(wingMesh);

  rigWing.position.set(0.88 * dir, 0.05, -0.1);
  rigWing.rotation.y = -0.18 * dir;
  return rigWing;
}

function conformGeometryToSphere(geometry, centerX, centerY, radiusOffset = 0) {
  const pos = geometry.attributes.position;
  const v = new THREE.Vector3();
  const baseRadius = 0.996 + radiusOffset;

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const px = v.x + centerX;
    const py = v.y + centerY;
    const r = baseRadius + (v.z + 0.5) * 0.018;
    const distSq = px * px + py * py;
    const pz = Math.sqrt(Math.max(0.01, r * r - distSq));
    pos.setXYZ(i, px, py, pz);
  }
  geometry.computeVertexNormals();
  return geometry;
}

function createConformedMesh(shapes, cx, cy, material, radiusOffset = 0) {
  const geo = new THREE.ExtrudeGeometry(shapes, {
    depth: 1.0,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.008,
    bevelThickness: 0.25,
    curveSegments: 26,
  });
  geo.translate(0, 0, -0.5);
  conformGeometryToSphere(geo, cx, cy, radiusOffset);
  return new THREE.Mesh(geo, material);
}

function makeOvalShape(rx, ry) {
  const shape = new THREE.Shape();
  for (let i = 0; i <= 32; i++) {
    const a = (i / 32) * Math.PI * 2;
    const x = Math.cos(a) * rx;
    const y = Math.sin(a) * ry;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  return shape;
}

function makeArcShape(radius, startAngle, endAngle, thickness) {
  const shape = new THREE.Shape();
  const steps = 22;
  const rOuter = radius + thickness * 0.5;
  const rInner = radius - thickness * 0.5;
  for (let i = 0; i <= steps; i++) {
    const a = startAngle + (i / steps) * (endAngle - startAngle);
    const x = Math.cos(a) * rOuter;
    const y = Math.sin(a) * rOuter;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  for (let i = steps; i >= 0; i--) {
    const a = startAngle + (i / steps) * (endAngle - startAngle);
    shape.lineTo(Math.cos(a) * rInner, Math.sin(a) * rInner);
  }
  shape.closePath();
  return shape;
}

function makeHeartShape(scale = 0.12) {
  const shape = new THREE.Shape();
  for (let i = 0; i <= 36; i++) {
    const t = (i / 36) * Math.PI * 2;
    const x = scale * 0.078 * (16 * Math.pow(Math.sin(t), 3));
    const y =
      scale *
      0.078 *
      (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
    if (i === 0) shape.moveTo(x, y + 0.015);
    else shape.lineTo(x, y + 0.015);
  }
  return shape;
}

function createConformedBlushPatch(cx, cy, tilt, material) {
  const geo = new THREE.PlaneGeometry(0.24, 0.14, 10, 8);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  const radius = 1.003;
  const cosT = Math.cos(tilt);
  const sinT = Math.sin(tilt);

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const rx = v.x * cosT - v.y * sinT;
    const ry = v.x * sinT + v.y * cosT;
    const px = rx + cx;
    const py = ry + cy;
    const pz = Math.sqrt(Math.max(0.01, radius * radius - px * px - py * py));
    pos.setXYZ(i, px, py, pz);
  }
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, material);
}

/**
 * Builds the signature floating crystal crescent moon & starlet charm above the companion.
 */
function createLittleMoonCharm() {
  const group = new THREE.Group();
  group.position.set(0.46, 1.18, 0.14);
  group.rotation.z = -0.28;

  const shape = new THREE.Shape();
  const outerR = 0.155;
  const innerR = 0.125;
  const offsetX = 0.065;
  const steps = 32;

  for (let i = 0; i <= steps; i++) {
    const a = -Math.PI * 0.62 + (i / steps) * (Math.PI * 1.24);
    const x = Math.cos(a) * outerR;
    const y = Math.sin(a) * outerR;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  for (let i = steps; i >= 0; i--) {
    const a = -Math.PI * 0.56 + (i / steps) * (Math.PI * 1.12);
    const x = Math.cos(a) * innerR + offsetX;
    const y = Math.sin(a) * innerR;
    shape.lineTo(x, y);
  }
  shape.closePath();

  const moonGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.036,
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize: 0.014,
    bevelThickness: 0.014,
    curveSegments: 24,
  });
  moonGeo.center();

  const moonMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#FFE58F'),
    emissive: new THREE.Color('#F59E0B'),
    emissiveIntensity: 0.3,
    roughness: 0.14,
    metalness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    iridescence: 0.45,
    sheen: 0.55,
    sheenColor: new THREE.Color('#FFFBEB'),
  });

  const moonMesh = new THREE.Mesh(moonGeo, moonMat);
  group.add(moonMesh);

  // Tiny 4-point starlet beside the crescent
  const starShape = new THREE.Shape();
  const rOut = 0.042;
  const rIn = 0.014;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const r = i % 2 === 0 ? rOut : rIn;
    const sx = Math.cos(a) * r;
    const sy = Math.sin(a) * r;
    if (i === 0) starShape.moveTo(sx, sy);
    else starShape.lineTo(sx, sy);
  }
  starShape.closePath();

  const starGeo = new THREE.ExtrudeGeometry(starShape, {
    depth: 0.018,
    bevelEnabled: true,
    bevelSegments: 2,
    bevelSize: 0.005,
    bevelThickness: 0.005,
  });
  starGeo.center();

  const starMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#FFF7CC'),
    emissive: new THREE.Color('#FBBF24'),
    emissiveIntensity: 0.55,
    roughness: 0.1,
    clearcoat: 1.0,
  });
  const starMesh = new THREE.Mesh(starGeo, starMat);
  starMesh.position.set(0.14, 0.08, 0.02);
  group.add(starMesh);

  return { group, moonMat, starMat, starMesh };
}

/**
 * Adds studio lights calibrated for the Sky Blue optical palette.
 */
export function addCompanionStudioLights(scene) {
  const hemiLight = new THREE.HemisphereLight(0xffffff, 0xc8e4ff, 1.05);
  scene.add(hemiLight);

  const studioKeyLight = new THREE.DirectionalLight(0xffffff, 1.35);
  studioKeyLight.position.set(2.8, 4.0, 4.6);
  scene.add(studioKeyLight);

  const coolFillLight = new THREE.DirectionalLight(0x7ac4ff, 1.15);
  coolFillLight.position.set(-4.2, 1.4, 2.4);
  scene.add(coolFillLight);

  const skyRimLight = new THREE.DirectionalLight(0x1d8cf8, 1.25);
  skyRimLight.position.set(3.2, 2.4, -3.8);
  scene.add(skyRimLight);

  return { hemiLight, studioKeyLight, coolFillLight, skyRimLight };
}

/**
 * Builds the complete Little Moon 3D Companion rig (pearl body, cheek blushes,
 * glossy catchlight eyes, translucent sky-silk wings, and floating crescent charm).
 */
export function buildCompanionRig() {
  const rigRoot = new THREE.Group();
  rigRoot.name = 'Rig_Root';

  const rigBody = new THREE.Group();
  rigBody.name = 'Rig_Body';
  rigRoot.add(rigBody);

  // 1. Colored Sky-Blue Optical Body
  const bodyTex = createColoredBodyTexture();
  const bodyGeometry = new THREE.SphereGeometry(1.0, 64, 64);
  const bodyMaterial = new THREE.MeshPhysicalMaterial({
    name: 'Mat_Companion_Body_SkyBlue',
    map: bodyTex,
    color: new THREE.Color('#FFFFFF'),
    emissive: new THREE.Color('#0E5CAD'),
    emissiveIntensity: 0.1,
    roughness: 0.18,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    reflectivity: 0.72,
    iridescence: 0.45,
    iridescenceIOR: 1.32,
    iridescenceThicknessRange: [120, 420],
    sheen: 0.6,
    sheenColor: new THREE.Color('#BAE6FF'),
    sheenRoughness: 0.28,
    envMapIntensity: 1.12,
  });
  const companionBody = new THREE.Mesh(bodyGeometry, bodyMaterial);
  rigBody.add(companionBody);

  // 2. Soft Conformed Cheek Blushes
  const blushTex = createBlushTexture();
  const blushMaterial = new THREE.MeshBasicMaterial({
    map: blushTex,
    transparent: true,
    opacity: 0.7,
    depthWrite: false,
  });
  const blushLeft = createConformedBlushPatch(-0.34, -0.145, 0.12, blushMaterial);
  const blushRight = createConformedBlushPatch(0.34, -0.145, -0.12, blushMaterial);
  rigBody.add(blushLeft, blushRight);

  // 3. Translucent Sky-Silk Petal Wings
  const wingTexture = createWingTexture();
  const wingMaterial = new THREE.MeshPhysicalMaterial({
    name: 'Mat_Companion_Wing_SkySilk',
    map: wingTexture,
    color: new THREE.Color('#8AD0FF'),
    emissive: new THREE.Color('#1D8CF8'),
    emissiveIntensity: 0.08,
    roughness: 0.14,
    metalness: 0.0,
    transmission: 0.44,
    thickness: 0.65,
    ior: 1.4,
    clearcoat: 0.88,
    clearcoatRoughness: 0.1,
    iridescence: 0.55,
    iridescenceIOR: 1.35,
    sheen: 0.68,
    sheenColor: new THREE.Color('#E9F5FF'),
    envMapIntensity: 1.25,
  });

  const rigWingLeft = createWingRig(false, wingMaterial);
  const rigWingRight = createWingRig(true, wingMaterial);
  rigBody.add(rigWingLeft, rigWingRight);

  // 4. Glossy Surface-Conformed Eyes + Specular Catchlight Sparkles
  const eyeMaterial = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#041328'),
    roughness: 0.06,
    metalness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.35,
  });

  const heartEyeMaterial = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#E11D74'),
    emissive: new THREE.Color('#8F001A'),
    emissiveIntensity: 0.16,
    roughness: 0.08,
    metalness: 0.02,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.35,
  });

  const catchlightMaterial = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#FFFFFF'),
  });

  const eyeGroup = new THREE.Group();
  const eyeLeftGroup = new THREE.Group();
  const eyeRightGroup = new THREE.Group();
  eyeGroup.add(eyeLeftGroup, eyeRightGroup);
  rigBody.add(eyeGroup);

  const eyeX = 0.2;
  const eyeY = 0.04;

  const disposeGroupChildren = (grp) => {
    while (grp.children.length > 0) {
      const child = grp.children[0];
      grp.remove(child);
      if (child.geometry) child.geometry.dispose();
    }
  };

  const applyEyes = (exprKey) => {
    disposeGroupChildren(eyeLeftGroup);
    disposeGroupChildren(eyeRightGroup);

    let leftShapes;
    let rightShapes;
    let showCatchlights = false;

    switch (exprKey) {
      case 'happy':
      case 'laugh':
        leftShapes = [makeArcShape(0.088, Math.PI * 0.15, Math.PI * 0.85, 0.046)];
        rightShapes = [makeArcShape(0.088, Math.PI * 0.15, Math.PI * 0.85, 0.046)];
        break;
      case 'love':
        leftShapes = [makeHeartShape(0.125)];
        rightShapes = [makeHeartShape(0.125)];
        showCatchlights = true;
        break;
      case 'closedBlink':
        leftShapes = [makeArcShape(0.09, Math.PI * 1.2, Math.PI * 1.8, 0.042)];
        rightShapes = [makeArcShape(0.09, Math.PI * 1.2, Math.PI * 1.8, 0.042)];
        break;
      case 'curious':
        leftShapes = [makeOvalShape(0.088, 0.158)];
        rightShapes = [makeOvalShape(0.074, 0.122)];
        showCatchlights = true;
        break;
      case 'content':
        leftShapes = [makeArcShape(0.092, Math.PI * 0.2, Math.PI * 0.8, 0.042)];
        rightShapes = [makeArcShape(0.092, Math.PI * 0.2, Math.PI * 0.8, 0.042)];
        break;
      case 'neutral':
      default:
        leftShapes = [makeOvalShape(0.09, 0.156)];
        rightShapes = [makeOvalShape(0.09, 0.156)];
        showCatchlights = true;
        break;
    }

    const activeEyeMat = exprKey === 'love' ? heartEyeMaterial : eyeMaterial;
    eyeLeftGroup.add(createConformedMesh(leftShapes, -eyeX, eyeY, activeEyeMat));
    eyeRightGroup.add(createConformedMesh(rightShapes, eyeX, eyeY, activeEyeMat));

    if (showCatchlights) {
      const topDotRx = exprKey === 'love' ? 0.022 : 0.028;
      const topDotRy = exprKey === 'love' ? 0.022 : 0.036;
      const botDot = 0.014;
      const offsetYTop = exprKey === 'love' ? eyeY + 0.045 : eyeY + 0.056;
      const offsetYBot = exprKey === 'love' ? eyeY - 0.02 : eyeY - 0.046;

      eyeLeftGroup.add(
        createConformedMesh([makeOvalShape(topDotRx, topDotRy)], -eyeX - 0.024, offsetYTop, catchlightMaterial, 0.02),
        createConformedMesh([makeOvalShape(botDot, botDot)], -eyeX + 0.022, offsetYBot, catchlightMaterial, 0.02)
      );
      eyeRightGroup.add(
        createConformedMesh([makeOvalShape(topDotRx, topDotRy)], eyeX - 0.024, offsetYTop, catchlightMaterial, 0.02),
        createConformedMesh([makeOvalShape(botDot, botDot)], eyeX + 0.022, offsetYBot, catchlightMaterial, 0.02)
      );
    }
  };

  applyEyes('neutral');

  // 5. Floating Crystal Crescent Moon & Starlet Charm
  const moonCharm = createLittleMoonCharm();
  rigBody.add(moonCharm.group);

  const dispose = () => {
    rigRoot.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
    });
    bodyTex.dispose();
    bodyMaterial.dispose();
    blushTex.dispose();
    blushMaterial.dispose();
    wingTexture.dispose();
    wingMaterial.dispose();
    eyeMaterial.dispose();
    heartEyeMaterial.dispose();
    catchlightMaterial.dispose();
    moonCharm.moonMat.dispose();
    moonCharm.starMat.dispose();
  };

  return {
    rigRoot,
    rigBody,
    companionBody,
    rigWingLeft,
    rigWingRight,
    eyeGroup,
    blushMaterial,
    moonCharm,
    applyEyes,
    dispose,
  };
}
