export const LIQUID_VERTEX_SHADER = `#version 300 es
precision highp float;

const vec2 POSITIONS[3] = vec2[3](
  vec2(-1.0, -1.0),
  vec2( 3.0, -1.0),
  vec2(-1.0,  3.0)
);

out vec2 vUv;

void main() {
  vec2 pos = POSITIONS[gl_VertexID];
  vUv = pos * 0.5 + 0.5;
  gl_Position = vec4(pos, 0.0, 1.0);
}
`;

export const LIQUID_FRAGMENT_SHADER = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform float uTime;
uniform vec2 uResolution;
uniform float uHover;
uniform float uActive;
uniform float uFocus;
uniform vec2 uMouse;
uniform float uMouseInfluence;
uniform vec2 uClickPos;
uniform float uClickTime;

// Strictly calibrated 6-stop theme palette uniforms
uniform vec3 uC1; // Ink
uniform vec3 uC2; // Deep Press
uniform vec3 uC3; // Velvet Hover
uniform vec3 uC4; // Core Accent
uniform vec3 uC5; // Luminous Silk
uniform vec3 uC6; // Frosted Mist

float sq(float v) {
  return v * v;
}

float gauss(float x, float center, float width) {
  float d = (x - center) / width;
  return exp(-sq(d));
}

vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec2 mod289(vec2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec3 permute(vec3 x) { return mod289(((x * 34.0) + 1.0) * x); }

float snoise(vec2 v) {
  const vec4 C = vec4(
    0.211324865405187,
    0.366025403784439,
    -0.577350269189626,
    0.024390243902439
  );
  vec2 i  = floor(v + dot(v, C.yy));
  vec2 x0 = v - i + dot(i, C.xx);
  vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz;
  x12.xy -= i1;
  i = mod289(i);
  vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
  vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
  m = m * m;
  m = m * m;
  vec3 x = 2.0 * fract(p * C.www) - 1.0;
  vec3 h = abs(x) - 0.5;
  vec3 ox = floor(x + 0.5);
  vec3 a0 = x - ox;
  m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
  vec3 g;
  g.x  = a0.x * x0.x + h.x * x0.y;
  g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130.0 * dot(m, g);
}

void main() {
  vec2 uv = vUv;
  float aspect = uResolution.x / max(uResolution.y, 1.0);

  vec2 p = vec2((uv.x - 0.5) * aspect, uv.y - 0.5);
  vec2 mouseP = vec2((uMouse.x - 0.5) * aspect, uMouse.y - 0.5);
  vec2 clickP = vec2((uClickPos.x - 0.5) * aspect, uClickPos.y - 0.5);

  // Capsule meniscus refraction
  float halfSpan = max(0.0, 0.5 * aspect - 0.5);
  vec2 q = vec2(max(abs(p.x) - halfSpan, 0.0) * sign(p.x), p.y);
  float capsuleDist = length(q);
  float edgeFactor = smoothstep(0.22, 0.50, capsuleDist);
  vec2 edgeDir = q / max(capsuleDist, 0.0001);
  vec2 lensUv = uv - edgeDir * (sq(edgeFactor) * 0.022 * vec2(1.0 / aspect, 1.0));

  // Magnetic cursor fluid warp
  vec2 toMouse = p - mouseP;
  float mouseDist = length(toMouse);
  vec2 mouseDir = toMouse / max(mouseDist, 0.0001);
  float mousePull = exp(-sq(mouseDist * 1.45)) * (0.015 + 0.052 * uMouseInfluence);
  vec2 warpedUv = lensUv - mouseDir * (mousePull * vec2(1.0 / aspect, 1.0));

  // Internal refractive click shockwave
  float shockRing = 0.0;
  vec2 shockOffset = vec2(0.0);
  if (uClickTime >= 0.0 && uClickTime < 1.35) {
    vec2 toClick = p - clickP;
    float cDist = length(toClick);
    vec2 cDir = toClick / max(cDist, 0.0001);
    float radius = uClickTime * 2.35;
    float waveWidth = 0.14 + uClickTime * 0.11;
    float ringEnv = gauss(cDist, radius, waveWidth);
    float fade = smoothstep(1.35, 0.0, uClickTime);
    shockRing = ringEnv * fade;
    shockOffset = cDir * (sin((cDist - radius) * 26.0) * 0.022 * shockRing);
  }

  vec2 flowUv = warpedUv + shockOffset;
  float rippleEnergy = 1.0 + 0.35 * uHover;

  float t = uTime;
  float n1 = snoise(vec2(flowUv.x * 2.1 - t * 0.34, flowUv.y * 2.5 + t * 0.14));
  float n2 = snoise(vec2(flowUv.x * 3.5 + n1 * 0.52 - t * 0.48, flowUv.y * 3.0 - t * 0.22));
  float n3 = snoise(vec2(flowUv.x * 1.55 - t * 0.20 + n2 * 0.34, flowUv.y * 1.9 + t * 0.16));

  float x = flowUv.x;
  float valley = gauss(x, 0.43, 0.34);
  float sweepCurve = 0.60 - 0.39 * valley - 0.08 * smoothstep(0.0, 1.0, x) + 0.14 * smoothstep(0.55, 1.0, x);

  // Current 1: Primary liquid-silk wave body + curved specular crest
  float y1 = sweepCurve + n1 * (0.046 * rippleEnergy) + (0.024 * rippleEnergy) * sin(x * 4.8 - t * 0.92 + n2 * 0.65);
  float fill1 = smoothstep(y1 + 0.025, y1 - 0.16, flowUv.y);
  float crest1Sharp = gauss(flowUv.y, y1, 0.011);
  float crest1Soft = gauss(flowUv.y, y1 - 0.018, 0.062);

  // Current 2: Overlapping translucent silk ribbon fold
  float valley2 = gauss(x, 0.52, 0.38);
  float y2 = 0.45 - 0.24 * valley2 + 0.09 * smoothstep(0.42, 1.0, x)
           + n2 * (0.042 * rippleEnergy) + (0.022 * rippleEnergy) * cos(x * 3.9 - t * 0.68 + 1.5);
  float ribbon2 = gauss(flowUv.y, y2, 0.115) * (0.65 + 0.35 * sin(x * 3.5 - t * 0.8 + n1));
  float crest2 = gauss(flowUv.y, y2, 0.018);

  // Current 3: Deep lower caustic ribbon
  float y3 = 0.24 - 0.08 * sin(x * 3.2 - t * 0.54 + 2.2) + n3 * (0.036 * rippleEnergy);
  float fill3 = smoothstep(y3 + 0.04, y3 - 0.16, flowUv.y);
  float crest3 = gauss(flowUv.y, y3, 0.028);

  // 1. Default (Rest): Frosted uC6 base with uC5 (body) + uC4 (depth) waves
  vec3 restBase = mix(mix(vec3(1.0), uC6, 0.78), uC6, smoothstep(1.0, 0.0, uv.y));
  vec3 colRest = mix(restBase, uC5, fill1 * 0.48);
  colRest = mix(colRest, uC4, fill3 * 0.28);
  colRest = mix(colRest, mix(uC5, vec3(1.0), 0.36), ribbon2 * 0.32);

  // 2. Focus: Maintains crisp rest readability without blown-out neon glare
  vec3 colFocus = mix(colRest, mix(uC6, uC5, 0.22), 0.14);
  colRest = mix(colRest, colFocus, uFocus * (1.0 - uHover));

  // 3. Hover: Central glass band deepens to uC3 across center, transitioning to uC4 toward rims
  float centerBand = smoothstep(0.14, 0.44, uv.y) * smoothstep(0.86, 0.56, uv.y);
  vec3 hoverBase = mix(uC4, uC3, centerBand * 0.88 + 0.12);
  vec3 colHover = mix(hoverBase, uC4, fill1 * 0.38);
  colHover = mix(colHover, uC5, fill3 * (0.34 * (1.0 - centerBand * 0.65)));
  colHover = mix(colHover, mix(uC4, uC5, 0.55), ribbon2 * (0.34 * (1.0 - centerBand * 0.55)));

  // 4. Press / Click (Active): Deepens into saturated uC2 -> uC3 with inner uC1 depression
  vec3 activeBase = mix(uC2, uC3, smoothstep(0.0, 1.0, uv.x * 0.4 + uv.y * 0.6));
  vec3 colActive = mix(activeBase, uC2, fill1 * 0.45);
  colActive = mix(colActive, uC3, ribbon2 * 0.28);
  float topLipShade = smoothstep(0.68, 1.0, uv.y);
  colActive = mix(colActive, uC1, topLipShade * 0.42 + edgeFactor * 0.18);

  vec3 color = mix(colRest, colHover, uHover);
  color = mix(color, colActive, uActive);

  // Attenuate bright white caustic peaks inside central text band (uv.y 0.30..0.70) on hover
  float textBandMask = smoothstep(0.20, 0.33, uv.y) * smoothstep(0.80, 0.67, uv.y);
  float rimEmphasis = 1.0 - textBandMask;
  float hoverPeakAtten = mix(1.0, 0.14 + 0.86 * rimEmphasis, uHover);

  vec3 pearl = vec3(1.0);
  float causticScale = (1.0 + 0.28 * uHover - 0.35 * uActive) * hoverPeakAtten;
  color += mix(pearl, uC5, 0.30 * uHover) * crest1Soft * (0.18 * causticScale);
  color = mix(
    color,
    pearl,
    clamp(crest1Sharp * (0.58 + 0.20 * uHover) * hoverPeakAtten * (1.0 - 0.35 * uActive), 0.0, 0.85)
  );
  color += mix(pearl, uC5, 0.35 * uHover) * crest2 * (0.14 * causticScale);
  color += mix(pearl, uC5, 0.40 * uHover) * crest3 * (0.12 * causticScale);

  // Subtle cursor-tracked glass glint
  float cursorShimmer = exp(-sq(mouseDist * 1.9)) * (0.14 * uMouseInfluence) * mix(1.0, 0.42 + 0.58 * rimEmphasis, uHover) * (1.0 - 0.35 * uActive);
  color += mix(pearl, uC6, 0.45) * cursorShimmer;

  // Pearlescent upper glass arc
  float upperDome = smoothstep(0.70, 0.98, uv.y) * (1.0 - 0.62 * uActive);
  color = mix(color, mix(pearl, uC6, 0.25), upperDome * mix(0.38, 0.26, uHover));

  // Edge Fresnel glow tinted by uC5 on hover
  float fresnel = sq(edgeFactor) * edgeFactor;
  color += mix(pearl, uC5, 0.45 * uHover) * fresnel * mix(0.18, 0.28, uHover) * (1.0 - 0.5 * uActive);

  // Lower inner rim glossy uC5/white light flares
  float lowerRimGlow = smoothstep(0.25, 0.0, uv.y) * (0.16 + 0.34 * uHover) * (1.0 - 0.6 * uActive);
  float flareLeft  = exp(-length(vec2((uv.x - 0.30) * aspect, (uv.y - 0.05) * 2.1)) * 2.6);
  float flareRight = exp(-length(vec2((uv.x - 0.70) * aspect, (uv.y - 0.05) * 2.1)) * 2.6);
  color += mix(pearl, uC5, 0.52) * (lowerRimGlow + (flareLeft + flareRight) * (0.14 + 0.36 * uHover) * (1.0 - 0.6 * uActive));

  // Refractive click shockwave luminous ring
  color += mix(pearl, uC6, 0.35) * shockRing * 0.45;

  // Translucent frosted c6 base alpha (~0.84 at rest) rising cleanly on hover/active
  float glassAlpha = mix(mix(0.84, 0.94, uHover), 0.97, uActive);
  vec3 finalRgb = clamp(color, 0.0, 1.0);
  fragColor = vec4(finalRgb * glassAlpha, glassAlpha);
}
`;
