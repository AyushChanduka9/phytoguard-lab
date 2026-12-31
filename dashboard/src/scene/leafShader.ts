/** GLSL for one coffee leaf, drawn the way an engraver would: lines that follow the side veins,
 * thick in shadow and thin in light, in one ink on one paper. The only other colour is disease.
 * u runs across the blade from -1 to 1, t runs along it from the petiole (0) to the tip (1).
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
uniform vec3 uPaper;
uniform vec3 uInk;
uniform float uReverse;   // 1 where the ink is lighter than the paper
varying vec2 vLeafUT;
varying vec4 vLeafId;
varying float vLeafDepth;
float leafHeight = 0.0;
float leafSweep = 0.0;
float leafVein = 0.0;
float leafSpot = 0.0;
float leafHalo = 0.0;
float leafRim = 0.0;
${LEAF_COMMON}

/* How far a value moves in one pixel, and never quite zero. */
float leafWidth(float v) {
  return max(fwidth(v), 0.0001);
}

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

/** Veins, relief, and the spots of a leaf whose rank is under the week's count. */
export const LEAF_COLOR = /* glsl */ `
{
  float u = vLeafUT.x;
  float t = vLeafUT.y;
  float au = abs(u);
  float side = u < 0.0 ? 0.0 : 1.0;
  float x = u * leafHalfWidth(t);
  float seed = vLeafId.y;
  vec2 q = vec2(x, t);
  float inBlade = smoothstep(0.0, 0.05, t);

  /* Nine or so pairs of side veins, curving towards the tip near the margin. */
  leafSweep = (t - 0.215 * au * (1.0 - 0.30 * au)) * 10.5 + side * 0.18 + seed;
  float dv = abs(fract(leafSweep) - 0.5);
  float pix = leafWidth(leafSweep);
  float quilt = sin(dv * 3.14159265);
  quilt *= quilt * smoothstep(0.0, 0.10, au);
  float rib = (1.0 - smoothstep(0.03, 0.03 + pix * 1.5, dv)) * smoothstep(0.02, 0.06, au) * (1.0 - smoothstep(0.80, 0.92, au));
  float mid = 1.0 - smoothstep(0.0055, 0.0055 + leafWidth(x) * 1.5, abs(x) + 0.003 * t);
  leafVein = max(rib * (1.0 - smoothstep(0.16, 0.36, pix)), mid) * inBlade;
  leafHeight = vLeafId.w * (0.0085 * quilt * (1.0 - pow(au, 5.0)) * inBlade
    - 0.0050 * (1.0 - smoothstep(0.0, 0.020, abs(x))));

  float sick = clamp(uCount - vLeafId.x, 0.0, 1.0);
  if (sick > 0.001) {
    float wobble = (leafNoise(q * 62.0 + seed * 90.0) - 0.5) * 0.010;
    for (int i = 0; i < 9; i++) {
      float fi = float(i);
      vec2 r = leafHash2(vec2(seed * 211.7 + fi * 7.31, vLeafId.x * 1.37 + fi * 3.1));
      float ct = 0.13 + 0.72 * fract(r.y * 0.35 + fi * 0.618 + seed);
      vec2 c = vec2((r.x * 2.0 - 1.0) * 0.74 * leafHalfWidth(ct), ct);
      float start = fi * 0.06;
      float size = leafHash(vec2(fi * 5.7, seed * 77.0));
      float rad = (0.015 + 0.042 * size * size) * smoothstep(start, start + 0.45, sick) * uSeverity;
      float grown = step(0.002, rad);
      float d = (length((q - c) * vec2(1.0, 0.90)) + wobble) / max(rad, 0.002);
      float fd = leafWidth(d);
      leafHalo = max(leafHalo, grown * (1.0 - smoothstep(1.42 - fd, 1.42 + fd, d)));
      float inside = grown * (1.0 - smoothstep(1.0 - fd, 1.0 + fd, d));
      if (inside > leafSpot) {
        /* Myrothecium spots grow in rings, so they are drawn as rings. */
        float ring = abs(fract(d * 2.6 + 0.1) - 0.5);
        leafRim = max(smoothstep(0.86 - fd, 0.86 + fd, d), (1.0 - smoothstep(0.10, 0.10 + fd * 2.6, ring)) * (1.0 - smoothstep(0.10, 0.22, fd)));
        leafSpot = inside;
      }
    }
  }
}
`;

export const LEAF_NORMAL = /* glsl */ `
normal = leafBump(-vViewPosition, normal, leafHeight, faceDirection);
`;

/** Light becomes line weight. Written last, in output colour, so paper and ink match the page. */
export const LEAF_OUTPUT = /* glsl */ `
{
  float tone = clamp(dot(outgoingLight, vec3(0.3, 0.6, 0.1)), 0.0, 1.4);
  if (!gl_FrontFacing) tone *= 0.72;
  /* A small leaf gets fewer lines, so they never run together, and heavier ones, so they show. */
  float small = 1.0 - smoothstep(110.0, 170.0, vLeafId.w);
  float dark = clamp(1.04 + 0.20 * small - tone * 0.80, 0.10, 0.94);
  float ink = mix(dark, 1.02 - dark, uReverse);
  float per = small > 0.5 ? 3.0 : 5.0;
  float at = leafSweep * per;
  float f = leafWidth(at);
  float cut = abs(fract(at) - 0.5) * 2.0;
  float line = mix(1.0 - smoothstep(ink - f * 1.6, ink + f * 1.6, cut), ink, smoothstep(0.35, 0.8, f));
  float mx = abs(vLeafUT.x);
  float edge = smoothstep(1.0 - leafWidth(mx) * 1.8, 1.0 - leafWidth(mx) * 0.6, mx);
  line = max(line * (1.0 - leafVein), edge * 0.9);
  if (vLeafUT.y < 0.03) line = 0.85;
  vec3 inkFar = mix(uInk, uPaper, 0.52 * smoothstep(60.0, -260.0, vLeafDepth));
  vec3 col = mix(uPaper, inkFar, line);
  col = mix(col, vec3(0.965, 0.725, 0.220), leafHalo);
  col = mix(col, mix(vec3(0.890, 0.330, 0.080), vec3(0.440, 0.105, 0.035), leafRim), leafSpot);
  gl_FragColor = vec4(col, 1.0);
}
`;

/** The same hatching for a stem: rings round the wood, closer to solid on the shaded side. */
export const STEM_OUTPUT = /* glsl */ `
{
  float tone = clamp(dot(outgoingLight, vec3(0.3, 0.6, 0.1)), 0.0, 1.4);
  float dark = clamp(1.10 - tone * 0.85, 0.12, 0.98);
  float ink = mix(dark, 1.05 - dark, uReverse);
  float at = vStem;
  float f = max(fwidth(at), 0.0001);
  float line = 1.0 - smoothstep(ink - f * 1.6, ink + f * 1.6, abs(fract(at) - 0.5) * 2.0);
  gl_FragColor = vec4(mix(uPaper, uInk, mix(line, ink, smoothstep(0.35, 0.8, f))), 1.0);
}
`;
