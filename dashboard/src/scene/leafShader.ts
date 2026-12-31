/** GLSL for one coffee leaf. Everything is computed from the leaf's own coordinates:
 * u runs across the blade from -1 to 1, t runs along it from the petiole (0) to the tip (1).
 * No image files, so a leaf is as sharp at 40 px as it is at 400.
 */

/** Outline and hashes, shared by the vertex, fragment and shadow programs. */
export const LEAF_COMMON = /* glsl */ `
float leafHash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

vec2 leafHash2(vec2 p) {
  return vec2(leafHash(p), leafHash(p + 17.17));
}

float leafNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(leafHash(i), leafHash(i + vec2(1.0, 0.0)), f.x),
    mix(leafHash(i + vec2(0.0, 1.0)), leafHash(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

/* Coffea arabica: an elliptic blade, widest just below the middle, drawn out to a drip tip. */
float leafHalfWidth(float t) {
  if (t <= 0.0) return 0.0105;
  float s = clamp(t, 0.0, 1.0);
  float blade = pow(max(sin(3.14159265 * pow(s, 0.94)), 0.0), 0.86);
  float tip = 1.0 - 0.60 * smoothstep(0.72, 0.96, s);
  return 0.212 * blade * tip + 0.0105 * (1.0 - smoothstep(0.0, 0.09, s)) + 0.0015;
}
`;

export const LEAF_VERTEX_PARS = /* glsl */ `
attribute vec4 aLeaf;   // rank, seed, youth, length in px
attribute vec3 aShape;  // bend, twist, wave
uniform float uTime;
uniform float uSway;
varying vec2 vLeafUT;
varying vec4 vLeafId;
varying float vLeafDepth;
${LEAF_COMMON}

vec3 leafPoint(float u, float t) {
  float w = leafHalfWidth(t);
  float side = u < 0.0 ? -1.0 : 1.0;
  float au = abs(u);
  float body = smoothstep(0.02, 0.2, t) * (1.0 - smoothstep(0.86, 1.0, t));
  float x = u * w;
  /* A shallow trough at the base that relaxes into a slight dome towards the tip. */
  float z = au * au * w * mix(0.62, -0.16, smoothstep(0.0, 0.85, t));
  /* The wavy margin that arabica leaves have. */
  z += aShape.z * au * au * au * w * body * sin(t * 27.0 + aLeaf.y * 40.0 + side * 0.9);

  float gust = sin(uTime * 1.15 + aLeaf.y * 31.0) + 0.5 * sin(uTime * 2.3 + aLeaf.y * 57.0);
  float k = aShape.x + uSway * 0.10 * gust;
  k = abs(k) < 0.002 ? 0.002 : k;
  float a = k * max(t, 0.0);
  float y = t < 0.0 ? t : sin(a) / k;
  float zc = t < 0.0 ? 0.0 : -(1.0 - cos(a)) / k;
  vec3 p = vec3(x, y + z * sin(a), zc + z * cos(a));

  float tw = (aShape.y + uSway * 0.06 * sin(uTime * 0.9 + aLeaf.y * 19.0)) * t;
  float c = cos(tw);
  float s = sin(tw);
  return vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z);
}
`;

/** Position and a finite-difference normal, so waves and bends light correctly. */
export const LEAF_BEGIN_NORMAL = /* glsl */ `
float leafU = position.x;
float leafT = position.y;
vec3 leafP = leafPoint(leafU, leafT);
vec3 leafDu = leafPoint(leafU + 0.02, leafT) - leafPoint(leafU - 0.02, leafT);
vec3 leafDt = leafPoint(leafU, leafT + 0.006) - leafPoint(leafU, leafT - 0.006);
vec3 objectNormal = normalize(cross(leafDu, leafDt));
`;

export const LEAF_BEGIN_VERTEX = /* glsl */ `
vec3 transformed = leafP;
vLeafUT = vec2(leafU, leafT);
vLeafId = aLeaf;
vLeafDepth = (modelMatrix * instanceMatrix * vec4(leafP, 1.0)).z;
`;

export const LEAF_FRAGMENT_PARS = /* glsl */ `
uniform float uCount;
uniform float uSeverity;
uniform float uWet;
uniform float uDim;
uniform vec2 uDimRange;
uniform float uHaze;
uniform vec3 uHazeColor;
varying vec2 vLeafUT;
varying vec4 vLeafId;
varying float vLeafDepth;
float leafSpot = 0.0;
float leafDrop = 0.0;
float leafGlint = 0.0;
float leafHeight = 0.0;
float leafDimmed = 0.0;
${LEAF_COMMON}

vec3 leafBump(vec3 pos, vec3 n, float h, float face) {
  vec3 sx = dFdx(pos);
  vec3 sy = dFdy(pos);
  vec3 r1 = cross(sy, n);
  vec3 r2 = cross(n, sx);
  float det = dot(sx, r1) * face;
  vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
  return normalize(abs(det) * n - g);
}
`;

/** Albedo: blade, veins, then the leaf spots of a leaf whose rank is under the week's count. */
export const LEAF_COLOR = /* glsl */ `
{
  float u = vLeafUT.x;
  float t = vLeafUT.y;
  float au = abs(u);
  float side = u < 0.0 ? 0.0 : 1.0;
  float w = leafHalfWidth(t);
  float x = u * w;
  float seed = vLeafId.y;
  float youth = vLeafId.z;
  vec2 q = vec2(x, t);

  /* Nine or so pairs of lateral veins, curving towards the tip near the margin. */
  float sweep = (t - 0.215 * au * (1.0 - 0.30 * au)) * 10.5;
  float dv = abs(fract(sweep + side * 0.18 + seed) - 0.5);
  float pix = fwidth(sweep);
  float offRib = smoothstep(0.0, 0.10, au);
  float laterals = (1.0 - smoothstep(0.02, 0.075 + pix, dv)) * (1.0 - 0.55 * au) * offRib;
  float quilt = sin(dv * 3.14159265);
  quilt *= quilt * offRib;
  float midrib = 1.0 - smoothstep(0.0035, 0.0105, abs(x) + 0.004 * t);
  float inBlade = smoothstep(0.0, 0.05, t);
  float detail = 1.0 - smoothstep(0.16, 0.42, pix);

  float mottle = leafNoise(q * 26.0 + seed * 50.0);
  vec3 deep = vec3(0.012, 0.074, 0.018);
  vec3 mid = vec3(0.036, 0.172, 0.026);
  vec3 fresh = vec3(0.200, 0.410, 0.040);
  vec3 leafCol = mix(deep, mid, 0.30 + 0.42 * quilt * detail + 0.22 * mottle + 0.30 * (seed - 0.5));
  leafCol = mix(leafCol, fresh, youth * 0.82);
  leafCol *= 1.0 - 0.20 * smoothstep(0.78, 1.0, au);
  vec3 veinCol = mix(vec3(0.150, 0.315, 0.070), vec3(0.40, 0.55, 0.14), youth);
  leafCol = mix(leafCol, veinCol, laterals * 0.42 * detail * inBlade);
  leafCol = mix(leafCol, veinCol * 1.35, midrib * 0.85);
  leafCol = mix(vec3(0.13, 0.21, 0.055), leafCol, inBlade);

  float sick = clamp(uCount - vLeafId.x, 0.0, 1.0);
  float halo = 0.0;
  vec3 spotCol = vec3(0.0);
  if (sick > 0.001) {
    float wobble = (leafNoise(q * 62.0 + seed * 90.0) - 0.5) * 0.013;
    for (int i = 0; i < 9; i++) {
      float fi = float(i);
      vec2 r = leafHash2(vec2(seed * 211.7 + fi * 7.31, vLeafId.x * 1.37 + fi * 3.1));
      float ct = 0.13 + 0.72 * fract(r.y * 0.35 + fi * 0.618 + seed);
      float cu = (r.x * 2.0 - 1.0) * 0.74;
      vec2 c = vec2(cu * leafHalfWidth(ct), ct);
      float start = fi * 0.06;
      float grow = smoothstep(start, start + 0.45, sick);
      float size = leafHash(vec2(fi * 5.7, seed * 77.0));
      float rad = (0.013 + 0.040 * size * size) * grow * uSeverity;
      if (rad < 0.002) continue;
      float d = (length((q - c) * vec2(1.0, 0.86)) + wobble) / rad;
      halo = max(halo, 1.0 - smoothstep(0.95, 1.75, d));
      float inside = 1.0 - smoothstep(0.90, 1.04, d);
      if (inside > leafSpot) {
        /* Myrothecium spots are brown with faint concentric rings and a dark rim. */
        float ring = 0.5 + 0.5 * cos(d * 16.0);
        vec3 body = mix(vec3(0.255, 0.098, 0.028), vec3(0.150, 0.050, 0.014), ring * 0.6);
        spotCol = mix(body, vec3(0.055, 0.016, 0.006), smoothstep(0.66, 0.98, d));
        leafSpot = inside;
      }
    }
    leafCol = mix(leafCol, vec3(0.200, 0.235, 0.022), 0.40 * sick * inBlade);
    leafCol = mix(leafCol, vec3(0.470, 0.345, 0.030), halo * 0.66);
    leafCol = mix(leafCol, spotCol, leafSpot);
  }

  /* The underside is paler and matt. */
  if (!gl_FrontFacing) leafCol = mix(leafCol, vec3(0.115, 0.235, 0.085), 0.62);

  /* Rain beads. Each one is a small lens: dark on the side the light comes from, bright on the
   * far side, with one hard glint. The outward direction comes from screen derivatives, so the
   * light stays put however the leaf is turned. */
  float bead = 0.0;
  float room = smoothstep(90.0, 170.0, vLeafId.w);
  if (uWet * room > 0.001 && gl_FrontFacing) {
    vec2 g = q * vec2(15.0, 13.0) + seed * 31.0;
    vec2 cell = floor(g);
    vec2 r = leafHash2(cell + seed * 13.0);
    float size = 0.09 + 0.27 * r.x * r.x;
    float dd = length((fract(g) - (0.5 + (r - 0.5) * (1.0 - 2.0 * size))) * vec2(1.0, 1.15));
    vec2 outward = normalize(vec2(dFdx(dd), dFdy(dd)) + 1e-6);
    vec2 toLight = vec2(-0.55, 0.835);
    float on = step(leafHash(cell * 1.7 + 4.0), uWet * room * 0.42) * step(au, 0.93) * inBlade;
    float facing = dot(outward, toLight);
    float edge = clamp(dd / size, 0.0, 1.0);
    bead = on * (1.0 - smoothstep(size * 0.86, size, dd));
    float shade = on * (1.0 - bead) * (1.0 - smoothstep(size, size * 1.55, dd)) * smoothstep(0.1, -0.9, facing);
    leafCol *= 1.0 - 0.45 * shade;
    leafCol = mix(leafCol, leafCol * (1.0 - 0.34 * facing * edge) + vec3(0.10, 0.16, 0.07) * edge * edge * smoothstep(0.1, -1.0, facing), bead);
    float away = sqrt(max(dd * dd + 0.17 * size * size - 0.82 * dd * size * facing, 0.0));
    leafGlint = bead * (1.0 - smoothstep(0.10 * size, 0.24 * size, away));
  }
  leafDrop = bead;
  float ridge = 1.0 - smoothstep(0.0, 0.020, abs(x));

  leafHeight = vLeafId.w * (0.0085 * quilt * detail * (1.0 - pow(au, 5.0)) * inBlade
    - 0.0050 * ridge - 0.0030 * leafSpot) * (1.0 - bead);

  float rank = vLeafId.x + 0.5;
  leafDimmed = uDim * (rank > uDimRange.y ? 1.0 : rank < uDimRange.x ? 0.62 : 0.0);
  diffuseColor.rgb = leafCol;
}
`;

export const LEAF_ROUGHNESS = /* glsl */ `
float roughnessFactor = roughness;
roughnessFactor = mix(roughnessFactor, 0.86, leafSpot);
roughnessFactor = mix(roughnessFactor, 0.62, gl_FrontFacing ? 0.0 : 1.0);
roughnessFactor = mix(roughnessFactor, 0.12, leafDrop);
`;

export const LEAF_NORMAL = /* glsl */ `
normal = leafBump(-vViewPosition, normal, leafHeight, faceDirection);
`;

/** Light coming through the blade from behind, strongest on young leaves. */
export const LEAF_GLOW = /* glsl */ `
totalEmissiveRadiance += diffuseColor.rgb * (0.10 + 0.22 * vLeafId.z) * (1.0 - leafSpot) + vec3(0.92, 0.97, 1.0) * leafGlint;
`;

/** Distance haze, and the fade used to single out the leaves a model missed. Both are mixed
 * in output colour, so they land exactly on the page's own background. */
export const LEAF_OUTPUT = /* glsl */ `
float leafFar = uHaze * smoothstep(40.0, -340.0, vLeafDepth);
gl_FragColor.rgb = mix(gl_FragColor.rgb, uHazeColor, clamp(max(leafFar, leafDimmed), 0.0, 1.0));
`;
