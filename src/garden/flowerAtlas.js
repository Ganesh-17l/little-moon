import * as THREE from 'three';

/**
 * Loads the real photorealistic 2048x1024 (4x2) flower cutout atlases from public/flowers/.
 * Zero Canvas 2D procedural arc()/ellipse()/bezier flower drawing!
 *
 * Slots:
 *   0: rose-red.png          1: peony-pink.png
 *   2: ranunculus-peach.png  3: marigold-orange.png
 *   4: cosmos-magenta.png    5: daisy-white.png
 *   6: lavender-purple.png   7: foliage-spray.png
 */

export const ATLAS_GRID = { COLS: 4, ROWS: 2 };

function configureAtlasTexture(tex) {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 4;
  tex.generateMipmaps = true;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

export function loadRealFlowerAtlases(dayPath, nightPath, onLoad, onError) {
  const loader = new THREE.TextureLoader();
  let dayTex = null;
  let nightTex = null;
  let settled = 0;
  let failed = false;

  const checkDone = () => {
    settled += 1;
    if (settled === 2 && !failed && dayTex && nightTex) {
      onLoad({
        dayAtlas: configureAtlasTexture(dayTex),
        nightAtlas: configureAtlasTexture(nightTex),
      });
    }
  };

  const handleErr = (err) => {
    if (!failed) {
      failed = true;
      onError?.(err);
    }
  };

  dayTex = loader.load(dayPath, checkDone, undefined, handleErr);
  nightTex = loader.load(nightPath, checkDone, undefined, handleErr);

  return () => {
    dayTex?.dispose();
    nightTex?.dispose();
  };
}
