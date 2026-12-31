/* ==========================================================================
   Custom GLSL Shaders — Velvet Twilight Sky, Crisp Calligraphic Sparks,
   Unified Horizon Fog, Firefly-Wisp Tap FX & Whisper-Soft Flash
   ========================================================================== */

export const SKY_VERTEX_SHADER = `
  varying vec3 vWorldDir;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const SKY_FRAGMENT_SHADER = `
  uniform float uTime;
  uniform float uSunset;
  uniform float uDusk;
  uniform float uNight;

  varying vec3 vWorldDir;

  vec3 toLin(vec3 srgb) {
    return pow(max(srgb, vec3(0.0)), vec3(2.2));
  }

  float hash21(vec2 p) {
    p = fract(p * vec2(234.34, 435.345));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float up = clamp(dir.y, 0.0, 1.0);

    // 0.0-4.5s Golden Hour — warm sunlit apricot-rose dusk bloom (no flat beige!)
    vec3 gH = toLin(vec3(0.941, 0.643, 0.451)); // #F0A473
    vec3 gM = toLin(vec3(0.788, 0.478, 0.494)); // #C97A7E
    vec3 gZ = toLin(vec3(0.459, 0.341, 0.475)); // #755779
    vec3 goldSky = mix(gH, gM, smoothstep(0.0, 0.34, up));
    goldSky = mix(goldSky, gZ, smoothstep(0.26, 0.78, up));

    // Soft warm sunlit glow bloom centered low behind the rolling hills
    vec3 sunDir = normalize(vec3(0.06, 0.09, -1.0));
    float sunDot = max(dot(dir, sunDir), 0.0);
    float sunBloom = pow(sunDot, 5.5) * 0.58 + pow(sunDot, 22.0) * 0.42;
    float lowBand = exp(-abs(up - 0.07) * 6.2) * smoothstep(-0.2, 0.5, -dir.z);
    goldSky += toLin(vec3(1.0, 0.835, 0.620)) * (sunBloom * 0.62 + lowBand * 0.24); // #FFD59E

    // 4.5-9.0s Fiery Coral Sunset
    vec3 sH = toLin(vec3(0.949, 0.388, 0.220)); // #F26338
    vec3 sM = toLin(vec3(0.788, 0.255, 0.388)); // #C94163
    vec3 sZ = toLin(vec3(0.231, 0.118, 0.298)); // #3B1E4C
    vec3 sunsetSky = mix(sH, sM, smoothstep(0.0, 0.28, up));
    sunsetSky = mix(sunsetSky, sZ, smoothstep(0.22, 0.85, up));

    // 9.0-12.0s Deepening Dusk
    vec3 dH = toLin(vec3(0.431, 0.169, 0.341)); // #6E2B57
    vec3 dZ = toLin(vec3(0.106, 0.067, 0.212)); // #1B1136
    vec3 duskSky = mix(dH, dZ, smoothstep(0.0, 0.72, up));

    // 12.0s+ Rich Velvet Twilight Night (#060714 -> #0E1028 -> #1F1533 plum horizon)
    vec3 nH = toLin(vec3(0.122, 0.082, 0.200)); // #1F1533
    vec3 nM = toLin(vec3(0.055, 0.063, 0.157)); // #0E1028
    vec3 nZ = toLin(vec3(0.024, 0.027, 0.078)); // #060714
    vec3 nightSky = mix(nH, nM, smoothstep(0.0, 0.34, up));
    nightSky = mix(nightSky, nZ, smoothstep(0.28, 0.82, up));

    vec3 sky = mix(goldSky, sunsetSky, uSunset);
    sky = mix(sky, duskSky, uDusk);
    sky = mix(sky, nightSky, uNight);

    // Subtle wispy silk clouds
    if (up > 0.05) {
      vec2 cuv = dir.xz / (up + 0.24) * 1.35 + vec2(uTime * 0.008, -uTime * 0.003);
      float c = noise(cuv) * 0.6 + noise(cuv * 2.2 + 3.1) * 0.4;
      float cloudMask = smoothstep(0.54, 0.86, c) * smoothstep(0.05, 0.2, up) * (1.0 - smoothstep(0.55, 0.88, up));
      vec3 cCol = mix(toLin(vec3(0.98, 0.83, 0.71)), toLin(vec3(0.94, 0.44, 0.32)), uSunset);
      cCol = mix(cCol, toLin(vec3(0.14, 0.10, 0.26)), max(uDusk, uNight));
      sky = mix(sky, cCol, cloudMask * mix(0.2, 0.12, uNight));
    }

    // Crisp circular pinpoint white twinkling stars
    float starVis = smoothstep(0.18, 0.82, uDusk) * smoothstep(0.04, 0.24, up);
    if (starVis > 0.005) {
      vec2 suv = vec2(atan(dir.z, dir.x), asin(clamp(dir.y, -1.0, 1.0)));

      vec2 g1 = suv * 88.0;
      vec2 id1 = floor(g1);
      vec2 gv1 = fract(g1) - 0.5;
      float r1 = hash21(id1);
      if (r1 > 0.935) {
        vec2 off = (vec2(hash21(id1 + 11.7), hash21(id1 + 61.3)) - 0.5) * 0.56;
        float d = length(gv1 - off);
        float tw = 0.56 + 0.44 * sin(uTime * (1.6 + fract(r1 * 19.0) * 2.4) + r1 * 64.0);
        float dot1 = smoothstep(0.075, 0.0, d);
        vec3 sc = mix(toLin(vec3(1.0, 0.96, 0.88)), toLin(vec3(0.84, 0.91, 1.0)), fract(r1 * 41.0));
        sky += sc * dot1 * tw * starVis * 0.92;
      }

      vec2 g2 = suv * 160.0;
      vec2 id2 = floor(g2);
      vec2 gv2 = fract(g2) - 0.5;
      float r2 = hash21(id2 + 73.1);
      if (r2 > 0.955) {
        float d2 = length(gv2);
        float tw2 = 0.62 + 0.38 * sin(uTime * 2.0 + r2 * 40.0);
        sky += toLin(vec3(0.95, 0.93, 1.0)) * smoothstep(0.08, 0.0, d2) * tw2 * starVis * 0.48;
      }
    }

    gl_FragColor = vec4(sky, 1.0);
  }
`;

export const GROUND_VERTEX_SHADER = `
  varying vec3 vWorldPos;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const GROUND_FRAGMENT_SHADER = `
  uniform sampler2D uTurfMap;
  uniform float uSunset;
  uniform float uDusk;
  uniform float uNight;
  uniform vec3 uHorizonColor;
  varying vec3 vWorldPos;
  varying vec2 vUv;

  vec3 toLin(vec3 srgb) {
    return pow(max(srgb, vec3(0.0)), vec3(2.2));
  }

  void main() {
    // Seamless mottled meadow turf texture (never a flat uniform green slab!)
    vec3 turf = texture2D(uTurfMap, vUv * 16.0).rgb;
    float macro = sin(vWorldPos.x * 0.22 + vWorldPos.z * 0.14) * cos(vWorldPos.z * 0.20 - vWorldPos.x * 0.11) * 0.5 + 0.5;
    vec3 turfVar = turf * mix(0.86, 1.18, macro);

    vec3 dayG = turfVar * toLin(vec3(1.16, 1.04, 0.82)) * 1.15;
    vec3 sunsetG = turfVar * toLin(vec3(1.12, 0.78, 0.64));
    vec3 duskG = turfVar * toLin(vec3(0.62, 0.54, 0.62));
    // Subtle moonlit emerald-teal bounce at night + soft warm hint under flower bank
    vec3 nightBase = turfVar * toLin(vec3(0.32, 0.56, 0.50)) + toLin(vec3(0.022, 0.056, 0.050));
    float bankDist = dot(vWorldPos.xz - vec2(0.0, -3.5), vWorldPos.xz - vec2(0.0, -3.5));
    float bankGlow = exp(-bankDist * 0.026);
    vec3 nightG = nightBase + toLin(vec3(0.085, 0.050, 0.058)) * bankGlow;

    vec3 groundCol = mix(dayG, sunsetG, uSunset * (1.0 - uDusk));
    groundCol = mix(groundCol, duskG, uDusk * (1.0 - uNight));
    groundCol = mix(groundCol, nightG, uNight);

    float fogF = smoothstep(14.0, 56.0, length(vWorldPos.xz - cameraPosition.xz));
    gl_FragColor = vec4(mix(groundCol, uHorizonColor, fogF), 1.0);
  }
`;

export const RIDGE_VERTEX_SHADER = `
  varying vec3 vLocalPos;
  void main() {
    vLocalPos = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const RIDGE_FRAGMENT_SHADER = `
  uniform vec3 uHorizonColor;
  uniform float uDarkFactor;
  uniform float uOpacity;
  uniform float uSunRim;
  varying vec3 vLocalPos;

  vec3 toLin(vec3 srgb) {
    return pow(max(srgb, vec3(0.0)), vec3(2.2));
  }

  void main() {
    float h = clamp((vLocalPos.y + 3.0) / 14.0, 0.0, 1.0);
    vec3 ridgeCol = uHorizonColor * uDarkFactor;
    vec3 col = mix(uHorizonColor, ridgeCol, smoothstep(0.0, 0.72, h));
    // Subtle sunlit apricot-gold crest rim warmth facing the sunset bloom
    float frontGlow = smoothstep(0.0, 0.85, max(-normalize(vLocalPos.xz + vec2(0.001)).y, 0.0));
    float rim = smoothstep(0.56, 0.94, h) * uSunRim * (0.45 + 0.55 * frontGlow);
    col = mix(col, toLin(vec3(1.0, 0.82, 0.60)), rim * 0.42);
    float alpha = smoothstep(0.0, 0.18, h) * (1.0 - smoothstep(0.75, 1.0, h) * 0.35) * uOpacity;
    gl_FragColor = vec4(col, alpha);
  }
`;

export const STRUCTURE_VERTEX_SHADER = `
  varying vec3 vWorldPos;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const STRUCTURE_FRAGMENT_SHADER = `
  uniform vec3 uHorizonColor;
  uniform vec3 uBaseColor;
  varying vec3 vWorldPos;

  void main() {
    float fogF = smoothstep(16.0, 62.0, length(vWorldPos.xz - cameraPosition.xz));
    vec3 col = mix(uBaseColor, uHorizonColor, fogF * 0.56);
    gl_FragColor = vec4(col, 1.0);
  }
`;

export const MOON_VERTEX_SHADER = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const MOON_FRAGMENT_SHADER = `
  uniform float uOpacity;
  varying vec2 vUv;

  float sdMoon(vec2 p, float d, float ra, float rb) {
    p.y = abs(p.y);
    float a = (ra * ra - rb * rb + d * d) / (2.0 * d);
    float b = sqrt(max(ra * ra - a * a, 0.0));
    if (d * (p.x * b - p.y * a) > d * d * max(b - p.y, 0.0)) {
      return length(p - vec2(a, b));
    }
    return max(length(p) - ra, -(length(p - vec2(d, 0.0)) - rb));
  }

  void main() {
    vec2 p = vUv - 0.5;
    float rot = 0.36;
    float cs = cos(rot);
    float sn = sin(rot);
    vec2 q = vec2(cs * p.x - sn * p.y, sn * p.x + cs * p.y);
    q.x = -q.x;

    float dist = sdMoon(q, 0.08, 0.16, 0.14);
    float fillMask = smoothstep(0.0035, -0.0025, dist);

    float rim = smoothstep(0.09, 0.0, max(-dist, 0.0));
    vec3 innerGold = pow(vec3(0.96, 0.78, 0.34), vec3(2.2)) * 0.82;
    vec3 rimGold = pow(vec3(1.00, 0.94, 0.66), vec3(2.2)) * 0.86;
    vec3 moonCol = mix(innerGold, rimGold, rim);

    float radialFade = smoothstep(0.49, 0.22, length(p));
    float outerDist = max(dist, 0.0);
    float tightGlow = exp(-outerDist * 38.0) * 0.34;
    float softHalo = exp(-outerDist * 16.0) * 0.08;
    float pocketClear = smoothstep(-0.08, 0.06, q.x);
    float glowAlpha = (tightGlow + softHalo * (0.45 + 0.55 * pocketClear)) * radialFade;
    vec3 glowCol = pow(vec3(1.0, 0.90, 0.56), vec3(2.2));

    vec3 col = mix(glowCol, moonCol, fillMask);
    float alpha = clamp(fillMask + glowAlpha, 0.0, 1.0) * uOpacity;

    if (alpha < 0.002) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

export const GRASS_VERTEX_SHADER = `
  attribute vec3 aColor;
  attribute float aPhase;
  attribute float aTip;
  uniform float uTime;
  varying vec3 vColor;
  varying float vTip;
  varying vec3 vWorldPos;

  void main() {
    vColor = aColor;
    vTip = aTip;

    vec4 instPos = instanceMatrix * vec4(position, 1.0);
    float sway = sin(uTime * 1.4 + instPos.x * 0.45 + instPos.z * 0.35 + aPhase) * 0.15
               + cos(uTime * 0.9 + instPos.z * 0.32 + aPhase * 1.3) * 0.07;
    instPos.x += sway * vTip * vTip;
    instPos.z += sway * 0.38 * vTip * vTip;

    vWorldPos = instPos.xyz;
    gl_Position = projectionMatrix * viewMatrix * instPos;
  }
`;

export const GRASS_FRAGMENT_SHADER = `
  uniform float uSunset;
  uniform float uDusk;
  uniform float uNight;
  uniform vec3 uHorizonColor;
  varying vec3 vColor;
  varying float vTip;
  varying vec3 vWorldPos;

  vec3 toLin(vec3 srgb) {
    return pow(max(srgb, vec3(0.0)), vec3(2.2));
  }

  void main() {
    // Rich dark-emerald roots to warm olive-gold tips at golden hour (19:34)
    vec3 rootDark = toLin(vec3(0.042, 0.095, 0.036));
    vec3 dayTip = mix(vColor * 1.18, toLin(vec3(0.76, 0.72, 0.34)), vTip * 0.42);
    vec3 dayCol = mix(rootDark, dayTip, smoothstep(0.0, 0.9, vTip));
    vec3 sunTip = mix(dayCol, toLin(vec3(0.95, 0.52, 0.34)), vTip * 0.32 * uSunset * (1.0 - uDusk));

    // Living velvety moonlit emerald-teal grass at night (#1B3C33) + faint warm flower-bank bounce
    vec3 nightRoot = toLin(vec3(0.028, 0.072, 0.064));
    vec3 nightTip = toLin(vec3(0.106, 0.235, 0.200)); // #1B3C33
    float bankDist = dot(vWorldPos.xz - vec2(0.0, -3.5), vWorldPos.xz - vec2(0.0, -3.5));
    float bankWarm = exp(-bankDist * 0.028) * smoothstep(0.2, 1.0, vTip);
    vec3 nightCol = mix(nightRoot, mix(nightTip, vColor * toLin(vec3(0.32, 0.48, 0.44)), 0.34), smoothstep(0.0, 0.92, vTip));
    nightCol += toLin(vec3(0.16, 0.095, 0.098)) * bankWarm * 0.65;

    vec3 col = mix(sunTip, nightCol, max(uDusk * 0.52, uNight));

    float fogF = smoothstep(14.0, 56.0, length(vWorldPos.xz - cameraPosition.xz));
    col = mix(col, uHorizonColor, fogF);
    gl_FragColor = vec4(col, 1.0);
  }
`;

export const STEM_VERTEX_SHADER = `
  uniform float uTime;
  varying float vTip;
  varying vec3 vWorldPos;

  void main() {
    vTip = clamp(position.y, 0.0, 1.0);
    vec4 instPos = instanceMatrix * vec4(position, 1.0);
    float sway = sin(uTime * 1.25 + instPos.x * 0.36 + instPos.z * 0.25) * 0.09;
    instPos.x += sway * vTip * vTip;
    vWorldPos = instPos.xyz;
    gl_Position = projectionMatrix * viewMatrix * instPos;
  }
`;

export const STEM_FRAGMENT_SHADER = `
  uniform float uNight;
  uniform vec3 uHorizonColor;
  varying float vTip;
  varying vec3 vWorldPos;

  vec3 toLin(vec3 srgb) {
    return pow(max(srgb, vec3(0.0)), vec3(2.2));
  }

  void main() {
    vec3 dayStem = mix(toLin(vec3(0.05, 0.10, 0.04)), toLin(vec3(0.18, 0.31, 0.13)), vTip);
    vec3 nightStem = mix(toLin(vec3(0.02, 0.03, 0.03)), toLin(vec3(0.06, 0.13, 0.12)), vTip);
    vec3 col = mix(dayStem, nightStem, uNight);
    float fogF = smoothstep(14.0, 56.0, length(vWorldPos.xz - cameraPosition.xz));
    col = mix(col, uHorizonColor, fogF);
    gl_FragColor = vec4(col, 1.0);
  }
`;

export const FLOWER_VERTEX_SHADER = `
  attribute float aSeed;
  attribute float aCell;
  attribute vec3 aTint;

  uniform float uTime;
  uniform vec2 uGrid;

  varying vec2 vUv;
  varying vec2 vCellUv;
  varying float vSeed;
  varying vec3 vWorldPos;
  varying vec3 vTint;

  void main() {
    vSeed = aSeed;
    vTint = aTint;
    vCellUv = uv;

    float idx = floor(aCell + 0.5);
    float col = mod(idx, uGrid.x);
    float row = floor((idx + 0.001) / uGrid.x);
    vec2 cellSize = 1.0 / uGrid;
    vUv = vec2(col, uGrid.y - 1.0 - row) * cellSize + uv * cellSize;

    vec4 wp = instanceMatrix * vec4(position, 1.0);
    float sway = sin(uTime * 1.25 + wp.x * 0.35 + aSeed * 18.0) * 0.08
               + cos(uTime * 0.8 + wp.z * 0.3 + aSeed * 11.0) * 0.04;
    wp.x += sway;

    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const FLOWER_FRAGMENT_SHADER = `
  uniform sampler2D uAtlasDay;
  uniform sampler2D uAtlasNight;
  uniform float uSunset;
  uniform float uNight;
  uniform vec3 uHorizonColor;

  varying vec2 vUv;
  varying vec2 vCellUv;
  varying float vSeed;
  varying vec3 vWorldPos;
  varying vec3 vTint;

  void main() {
    vec4 day = texture2D(uAtlasDay, vUv);
    vec4 night = texture2D(uAtlasNight, vUv);
    if (day.a < 0.18 && night.a < 0.18) discard;

    vec3 nightRaw = night.rgb * vTint;
    float nLum = dot(nightRaw, vec3(0.2126, 0.7152, 0.0722));
    float darkLift = mix(1.48, 0.62, smoothstep(0.08, 0.72, nLum));
    vec3 nightBalanced = nightRaw * darkLift;

    float daisyMask = smoothstep(0.42, 0.82, nLum);
    nightBalanced = mix(nightBalanced, nightBalanced * vec3(0.96, 0.93, 1.04), daisyMask * 0.38);

    float roseMask = (1.0 - smoothstep(0.04, 0.24, nLum)) * smoothstep(0.01, 0.08, nightRaw.r - nightRaw.b);
    nightBalanced += vec3(0.14, 0.015, 0.045) * roseMask;

    float bMax = max(max(nightBalanced.r, nightBalanced.g), nightBalanced.b);
    if (bMax > 0.74) {
      nightBalanced *= (0.74 + (bMax - 0.74) * 0.14) / bMax;
    }
    nightBalanced = min(nightBalanced, vec3(0.80));

    float k = smoothstep(0.0, 1.0, (uNight - 0.12 - vSeed * 0.45) / 0.34);
    vec3 goldenTint = pow(mix(vec3(1.06, 0.94, 0.80), vec3(1.12, 0.62, 0.56), uSunset), vec3(2.2));
    vec3 dayCol = min(day.rgb * vTint * goldenTint, vec3(0.82));
    vec3 col = mix(dayCol, nightBalanced, k);

    float alpha = mix(day.a, night.a, k) * smoothstep(0.0, 0.10, vCellUv.y);
    float fogF = smoothstep(14.0, 56.0, length(vWorldPos.xz - cameraPosition.xz));
    col = mix(col, uHorizonColor, fogF * 0.94);

    gl_FragColor = vec4(col, alpha);
  }
`;

/**
 * Razor-Sharp Calligraphic Sky-Text Fireflies
 * Mobile max clamped tightly (1.15 .. 2.7 * uPixelRatio), desktop max 4.8 * uPixelRatio.
 * Tight core falloff exp(-d*d*34) + alpha ~0.78 prevents cotton-blob blur!
 */
export const FIREFLY_VERTEX_SHADER = `
  attribute vec3 aStart;
  attribute vec3 aTargetFrom;
  attribute vec3 aTargetTo;
  attribute float aSeed;
  attribute vec3 aColor;

  uniform float uTime;
  uniform float uReveal;
  uniform float uGather;
  uniform float uMorph;
  uniform float uPixelRatio;
  uniform float uIsMobile;

  varying vec3 vColor;
  varying float vAlpha;
  varying float vTwinkle;

  void main() {
    vColor = aColor;

    float dx = sin(uTime * 0.72 + aSeed * 25.0) * 1.15 + cos(uTime * 0.36 + aSeed * 12.0) * 0.5;
    float dy = sin(uTime * 0.56 + aSeed * 31.0) * 0.45;
    float dz = cos(uTime * 0.62 + aSeed * 19.0) * 0.9;
    vec3 wander = aStart + vec3(dx, dy, dz);

    float localM = smoothstep(aSeed * 0.22, aSeed * 0.22 + 0.78, uMorph);
    float easeM = localM < 0.5
      ? 4.0 * localM * localM * localM
      : 1.0 - pow(-2.0 * localM + 2.0, 3.0) * 0.5;

    float arc = sin(easeM * 3.14159265);
    vec3 swirl = vec3(
      sin(aSeed * 42.0 + uTime * 1.4) * 1.75,
      cos(aSeed * 29.0 + uTime * 1.1) * 1.05,
      sin(aSeed * 33.0) * 1.4
    ) * arc;
    vec3 skyTarget = mix(aTargetFrom, aTargetTo, easeM) + swirl;

    float localG = smoothstep(aSeed * 0.28, aSeed * 0.28 + 0.72, uGather);
    float easeG = localG * localG * (3.0 - 2.0 * localG);
    vec3 pos = mix(wander, skyTarget, easeG);

    float breathe = 1.0 - easeG * 0.94;
    pos.x += sin(uTime * 1.7 + aSeed * 40.0) * (0.012 + 0.09 * breathe);
    pos.y += cos(uTime * 1.4 + aSeed * 37.0) * (0.012 + 0.07 * breathe);

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float twinkle = 0.72 + 0.28 * sin(uTime * (2.6 + aSeed * 3.2) + aSeed * 85.0);
    vTwinkle = twinkle;

    float baseSize = 0.24 + aSeed * 0.14;
    float rawSize = baseSize * (150.0 / max(12.0, -mvPosition.z)) * uPixelRatio;
    gl_PointSize = uIsMobile > 0.5
      ? clamp(rawSize, 1.15 * uPixelRatio, 2.7 * uPixelRatio)
      : clamp(rawSize, 1.6 * uPixelRatio, 4.8 * uPixelRatio);

    vAlpha = uReveal * twinkle * mix(0.68, 0.78, easeG);
  }
`;

export const FIREFLY_FRAGMENT_SHADER = `
  varying vec3 vColor;
  varying float vAlpha;
  varying float vTwinkle;

  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    if (d > 0.5) discard;

    // Tight crisp starlight pinpoint — zero cotton-blob bloom blowout
    float core = exp(-d * d * 34.0);
    float crossF = (exp(-abs(uv.y) * 32.0) * exp(-abs(uv.x) * 8.5)
                  + exp(-abs(uv.x) * 32.0) * exp(-abs(uv.y) * 8.5)) * 0.22 * vTwinkle;
    vec3 col = mix(vColor, vec3(1.0, 0.98, 0.92), core * 0.72) * (1.2 + core * 0.5);
    gl_FragColor = vec4(col, clamp(core + crossF, 0.0, 1.0) * vAlpha);
  }
`;

/**
 * Brief Whisper-Soft Solid Radial Light Flash on Tap (NO hollow ring outline!)
 */
export const FLASH_VERTEX_SHADER = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const FLASH_FRAGMENT_SHADER = `
  uniform float uOpacity;
  varying vec2 vUv;
  void main() {
    float r = length(vUv * 2.0 - 1.0);
    if (r > 1.0) discard;
    float feather = exp(-r * r * 6.5) * smoothstep(1.0, 0.25, r);
    vec3 col = pow(vec3(1.0, 0.92, 0.72), vec3(2.2));
    gl_FragColor = vec4(col, feather * uOpacity);
  }
`;

/**
 * Ultra-subtle sunlit golden pollen specks rising through the warm breeze (no polygon confetti!)
 */
export const POLLEN_VERTEX_SHADER = `
  attribute float aSeed;
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uPollenVis;
  varying float vAlpha;

  void main() {
    vec3 pos = position;
    pos.y += mod(uTime * (0.14 + aSeed * 0.16) + aSeed * 6.0, 5.2) - 0.6;
    pos.x += sin(uTime * (0.6 + aSeed * 0.5) + aSeed * 31.0) * 0.45;
    pos.z += cos(uTime * (0.5 + aSeed * 0.4) + aSeed * 23.0) * 0.35;

    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = clamp((1.2 + aSeed * 1.4) * uPixelRatio, 1.2 * uPixelRatio, 2.6 * uPixelRatio);

    float hFade = smoothstep(0.0, 0.8, pos.y) * smoothstep(5.4, 3.4, pos.y);
    float twinkle = 0.72 + 0.28 * sin(uTime * 2.2 + aSeed * 40.0);
    vAlpha = (0.35 + aSeed * 0.20) * hFade * twinkle * uPollenVis;
  }
`;

export const POLLEN_FRAGMENT_SHADER = `
  varying float vAlpha;

  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    if (d > 0.5) discard;
    float core = smoothstep(0.5, 0.08, d);
    vec3 col = pow(vec3(1.0, 0.88, 0.64), vec3(2.2));
    gl_FragColor = vec4(col, core * vAlpha);
  }
`;

/**
 * Tiny Firefly-Wisp Tap Sparks & Subtle Trailing Embers (zero fuzzy dots, zero wireframe rings!)
 */
export const TAP_SPARK_VERTEX_SHADER = `
  attribute float aLife;
  attribute float aSeed;
  attribute float aScale;
  attribute vec3 aColor;
  uniform float uPixelRatio;
  uniform float uIsMobile;
  uniform float uTime;
  varying float vLife;
  varying float vTwinkle;
  varying vec3 vColor;

  void main() {
    vLife = aLife;
    vColor = aColor;
    vTwinkle = 0.55 + 0.45 * sin(uTime * 15.0 + aSeed * 50.0);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    float raw = (2.0 + aSeed * 2.2) * aScale * uPixelRatio;
    gl_PointSize = uIsMobile > 0.5
      ? clamp(raw, 1.5 * uPixelRatio, 3.8 * uPixelRatio)
      : clamp(raw, 1.8 * uPixelRatio, 4.6 * uPixelRatio);
  }
`;

export const TAP_SPARK_FRAGMENT_SHADER = `
  varying float vLife;
  varying float vTwinkle;
  varying vec3 vColor;

  void main() {
    if (vLife <= 0.0) discard;
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    if (d > 0.5) discard;
    float core = exp(-d * d * 34.0);
    float glint = (exp(-abs(uv.y) * 30.0) * exp(-abs(uv.x) * 7.5)
                 + exp(-abs(uv.x) * 30.0) * exp(-abs(uv.y) * 7.5)) * 0.34 * vTwinkle;
    vec3 col = mix(vColor, vec3(1.0, 0.97, 0.92), core * 0.7) * 1.25;
    gl_FragColor = vec4(col, clamp((core + glint) * vLife, 0.0, 1.0));
  }
`;
