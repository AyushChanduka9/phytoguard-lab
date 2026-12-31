/** A hundred coffee leaves, because the data counts leaves: incidence is infected leaves
 * over leaves observed. Leaves whose rank is under the week's incidence carry spots, so the
 * picture is a unit chart that also happens to be a plant.
 *
 * Two arrangements share the same hundred leaves: "branch" (five shoots, ten pairs each) and
 * "count" (laid out in ranked columns, so the spotted block reads as a bar from 0 to 100).
 * World units are CSS pixels, which lets the page's own layout place the leaves.
 */

import * as THREE from "three";
import { leafLength } from "./grid";
import {
  LEAF_BEGIN_NORMAL,
  LEAF_BEGIN_VERTEX,
  LEAF_COLOR,
  LEAF_COMMON,
  LEAF_FRAGMENT_PARS,
  LEAF_GLOW,
  LEAF_NORMAL,
  LEAF_OUTPUT,
  LEAF_ROUGHNESS,
  LEAF_VERTEX_PARS,
} from "./leafShader";

export const LEAVES = 100;
const BRANCHES = 5;
const PAIRS = LEAVES / (BRANCHES * 2);
const CAMERA_DISTANCE = 1900;
const MAX_STREAKS = 900;
const SHADOW_Z = -40;

export type Box = { left: number; top: number; width: number; height: number };

export type StageLayout = {
  width: number;
  height: number;
  /** Where the ranked columns go, in canvas pixels. */
  count: Box;
  columns: number;
  rows: number;
  /** On a tall screen the leaves keep above this line, so they never sit behind the headline. */
  canopy: number;
};

export type StageTargets = {
  /** Incidence, 0 to 100: how many of the hundred leaves carry spots. */
  count: number;
  /** Severity index in percent: how large the spots are drawn. */
  severity: number;
  /** Weekly rainfall in mm: how many streaks fall. */
  rain: number;
};

type Pose = { position: THREE.Vector3; quaternion: THREE.Quaternion; length: number };

type Leaf = {
  rank: number;
  seed: number;
  youth: number;
  branch: Pose;
  count: Pose;
  delay: number;
  spin: THREE.Vector3;
};

type Shoot = { from: [number, number]; via: [number, number]; to: [number, number]; z: number; size: number };

/** Shoots as quadratic curves in fractions of the canvas, drawn from the frame inwards.
 * Low z is far away: smaller, hazier, drawn behind. */
const SHOOTS: Record<"wide" | "tall", Shoot[]> = {
  wide: [
    { from: [0.72, -0.16], via: [0.52, -0.06], to: [0.335, 0.085], z: -300, size: 0.82 },
    { from: [1.02, -0.20], via: [0.76, 0.00], to: [0.535, 0.235], z: -70, size: 1.12 },
    { from: [1.12, 0.00], via: [0.93, 0.18], to: [0.685, 0.485], z: 130, size: 1.42 },
    { from: [1.16, 0.30], via: [1.01, 0.42], to: [0.825, 0.705], z: 20, size: 1.22 },
    { from: [1.12, -0.18], via: [1.00, -0.02], to: [0.835, 0.215], z: -330, size: 0.98 },
  ],
  tall: [
    { from: [0.60, -0.10], via: [0.34, -0.03], to: [0.09, 0.085], z: -260, size: 0.86 },
    { from: [1.10, -0.10], via: [0.66, 0.02], to: [0.29, 0.175], z: -40, size: 1.12 },
    { from: [1.24, 0.00], via: [0.96, 0.11], to: [0.58, 0.275], z: 110, size: 1.3 },
    { from: [1.28, 0.16], via: [1.06, 0.22], to: [0.83, 0.345], z: 10, size: 1.1 },
    { from: [1.20, -0.08], via: [1.02, 0.00], to: [0.76, 0.095], z: -300, size: 0.9 },
  ],
};

/** Leaf length and youth from the growing tip back to the older wood. */
const SIZE_FROM_TIP = [0.36, 0.62, 0.84, 0.97, 1.0, 1.0, 1.0, 1.0, 0.98, 0.96];
const YOUTH_FROM_TIP = [1.0, 0.62, 0.26, 0.08, 0, 0, 0, 0, 0, 0];
const NODE_FROM_TIP = [0.0, 0.075, 0.165, 0.265, 0.37, 0.48, 0.59, 0.70, 0.81, 0.92];

export class LeafStage {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(30, 1, 100, 6000);
  private key = new THREE.DirectionalLight(0xfff1d6, 2.1);
  private leaves: Leaf[] = [];
  private mesh: THREE.InstancedMesh;
  private shadows: THREE.InstancedMesh;
  private stems: THREE.Mesh[] = [];
  private stemMaterial: THREE.MeshStandardMaterial;
  private rain: THREE.InstancedMesh;
  private leafUniforms = {
    uTime: { value: 0 },
    uSway: { value: 1 },
    uCount: { value: 0 },
    uSeverity: { value: 1 },
    uWet: { value: 0 },
    uDim: { value: 0 },
    uDimRange: { value: new THREE.Vector2(0, LEAVES) },
    uHaze: { value: 0.5 },
    uHazeColor: { value: new THREE.Vector3(0.8, 0.86, 0.87) },
  };
  private shadowUniforms = { uStrength: { value: 0 }, uTint: { value: new THREE.Vector3(0.07, 0.14, 0.11) } };
  private rainUniforms = {
    uTime: { value: 0 },
    uSize: { value: new THREE.Vector2(1, 1) },
    uAlpha: { value: 0 },
    uColor: { value: new THREE.Vector3(0.93, 0.97, 1.0) },
  };

  private layout: StageLayout | null = null;
  private targets: StageTargets = { count: 0, severity: 6, rain: 0 };
  private shown = { count: 0, severity: 1, rain: 0, wet: 0 };
  private progress = 0;
  private progressShown = 0;
  private rainOver = 0;
  private miss = { from: 0, to: 0, amount: 0 };
  private missShown = { from: 0, to: 0, amount: 0 };
  private still = false;
  private running = false;
  private frame = 0;
  private last = 0;
  private scratch = {
    matrix: new THREE.Matrix4(),
    position: new THREE.Vector3(),
    quaternion: new THREE.Quaternion(),
    extra: new THREE.Quaternion(),
    scale: new THREE.Vector3(),
    euler: new THREE.Euler(),
  };

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    this.scene.environment = skyEnvironment(this.renderer);
    this.scene.environmentIntensity = 1.0;

    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048);
    this.key.shadow.radius = 5;
    this.key.shadow.bias = -0.0016;
    this.key.shadow.normalBias = 2.4;
    this.scene.add(this.key, this.key.target);

    this.seedLeaves();
    this.mesh = this.buildLeaves();
    this.shadows = this.buildShadows();
    this.stemMaterial = new THREE.MeshStandardMaterial({ color: 0x5f6b34, roughness: 0.75 });
    this.rain = this.buildRain();
    this.scene.add(this.shadows, this.mesh, this.rain);
  }

  // --- building ---------------------------------------------------------------

  private seedLeaves() {
    const random = mulberry(20180528);
    const ranks = shuffle([...Array(LEAVES).keys()], random);
    for (let i = 0; i < LEAVES; i += 1) {
      const fromTip = Math.floor((i % (PAIRS * 2)) / 2);
      this.leaves.push({
        rank: ranks[i],
        seed: random(),
        youth: YOUTH_FROM_TIP[fromTip],
        branch: emptyPose(),
        count: emptyPose(),
        delay: random(),
        spin: new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5),
      });
    }
  }

  private buildLeaves() {
    const geometry = leafGeometry(12, 44);
    const ids = new Float32Array(LEAVES * 4);
    const shape = new Float32Array(LEAVES * 3);
    const random = mulberry(20191021);
    this.leaves.forEach((leaf, i) => {
      ids.set([leaf.rank, leaf.seed, leaf.youth, 120], i * 4);
      shape.set([0.30 + random() * 0.60, (random() - 0.5) * 0.6, 0.07 + random() * 0.11], i * 3);
    });
    geometry.setAttribute("aLeaf", new THREE.InstancedBufferAttribute(ids, 4));
    geometry.setAttribute("aShape", new THREE.InstancedBufferAttribute(shape, 3));

    const material = new THREE.MeshPhysicalMaterial({
      roughness: 0.52,
      specularIntensity: 0.3,
      clearcoat: 0.3,
      clearcoatRoughness: 0.24,
      side: THREE.DoubleSide,
    });
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.leafUniforms);
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", `#include <common>\n${LEAF_VERTEX_PARS}`)
        .replace("#include <beginnormal_vertex>", LEAF_BEGIN_NORMAL)
        .replace("#include <begin_vertex>", LEAF_BEGIN_VERTEX);
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", `#include <common>\n${LEAF_FRAGMENT_PARS}`)
        .replace("#include <color_fragment>", LEAF_COLOR)
        .replace("#include <roughnessmap_fragment>", LEAF_ROUGHNESS)
        .replace("#include <normal_fragment_maps>", LEAF_NORMAL)
        .replace("#include <emissivemap_fragment>", LEAF_GLOW)
        .replace("#include <fog_fragment>", `${LEAF_OUTPUT}\n#include <fog_fragment>`);
    };

    const depth = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });
    depth.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.leafUniforms);
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", `#include <common>\n${LEAF_VERTEX_PARS}`)
        .replace("#include <begin_vertex>", `vec3 leafP = leafPoint(position.x, position.y);\nfloat leafU = position.x;\nfloat leafT = position.y;\n${LEAF_BEGIN_VERTEX}`);
    };

    const mesh = new THREE.InstancedMesh(geometry, material, LEAVES);
    mesh.customDepthMaterial = depth;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    return mesh;
  }

  /** Soft contact shadows for the counting table, drawn from the leaf's own outline. */
  private buildShadows() {
    const geometry = new THREE.PlaneGeometry(1, 1.5);
    geometry.translate(0, 0.5, 0);
    const lift = new THREE.InstancedBufferAttribute(new Float32Array(LEAVES * 2), 2);
    lift.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute("aLift", lift);
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: this.shadowUniforms,
      vertexShader: /* glsl */ `
        attribute vec2 aLift;   // height off the table, and how much of the shadow to keep
        varying vec2 vP;
        varying float vLift;
        varying float vKeep;
        void main() {
          vP = position.xy;
          vLift = aLift.x;
          vKeep = aLift.y;
          gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float uStrength;
        uniform vec3 uTint;
        varying vec2 vP;
        varying float vLift;
        varying float vKeep;
        ${LEAF_COMMON}
        void main() {
          float soft = 0.045 + 0.20 * vLift;
          float t = vP.y;
          float across = smoothstep(soft, -soft * 0.55, abs(vP.x) - leafHalfWidth(clamp(t, 0.02, 0.98)));
          float along = smoothstep(-soft, soft, t) * (1.0 - smoothstep(1.0 - soft, 1.0 + soft * 0.6, t));
          float a = across * along * uStrength * vKeep * (1.0 - 0.75 * vLift);
          if (a < 0.003) discard;
          gl_FragColor = vec4(uTint, a);
        }`,
    });
    const mesh = new THREE.InstancedMesh(geometry, material, LEAVES);
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.renderOrder = -1;
    return mesh;
  }

  private buildRain() {
    const geometry = new THREE.PlaneGeometry(1, 1);
    const seeds = new Float32Array(MAX_STREAKS * 4);
    const random = mulberry(656);
    for (let i = 0; i < seeds.length; i += 1) seeds[i] = random();
    geometry.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seeds, 4));
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: this.rainUniforms,
      vertexShader: /* glsl */ `
        attribute vec4 aSeed;
        uniform float uTime;
        uniform vec2 uSize;
        varying vec2 vUv2;
        varying float vFade;
        void main() {
          float near = aSeed.z;
          float len = mix(26.0, 74.0, near);
          float wide = mix(0.8, 1.7, near);
          float speed = mix(900.0, 1750.0, near);
          float span = uSize.y + 240.0;
          float y = uSize.y * 0.5 + 120.0 - mod(aSeed.y * span + uTime * speed, span);
          float x = (aSeed.x - 0.5) * (uSize.x + 200.0) - y * 0.07;
          vec3 p = vec3(x + position.x * wide + position.y * len * 0.07, y + position.y * len, mix(-300.0, 260.0, near));
          vUv2 = position.xy + 0.5;
          vFade = mix(0.35, 1.0, near);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float uAlpha;
        uniform vec3 uColor;
        varying vec2 vUv2;
        varying float vFade;
        void main() {
          float along = smoothstep(0.0, 0.25, vUv2.y) * (1.0 - smoothstep(0.35, 1.0, vUv2.y));
          float across = 1.0 - abs(vUv2.x * 2.0 - 1.0);
          gl_FragColor = vec4(uColor, uAlpha * vFade * along * across);
        }`,
    });
    const mesh = new THREE.InstancedMesh(geometry, material, MAX_STREAKS);
    const identity = new THREE.Matrix4();
    for (let i = 0; i < MAX_STREAKS; i += 1) mesh.setMatrixAt(i, identity);
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.renderOrder = 5;
    return mesh;
  }

  // --- layout -----------------------------------------------------------------

  setLayout(layout: StageLayout) {
    this.layout = layout;
    const { width, height } = layout;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height, false);
    this.camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(height / 2 / CAMERA_DISTANCE));
    this.camera.aspect = width / height;
    this.camera.position.set(0, 0, CAMERA_DISTANCE);
    this.camera.updateProjectionMatrix();

    const reach = Math.max(width, height) * 0.62;
    this.key.position.set(-reach * 0.55, reach * 0.95, reach * 1.25);
    const shadow = this.key.shadow.camera;
    shadow.left = -reach;
    shadow.right = reach;
    shadow.top = reach;
    shadow.bottom = -reach;
    shadow.near = 10;
    shadow.far = reach * 4;
    shadow.updateProjectionMatrix();

    this.rainUniforms.uSize.value.set(width, height);
    this.placeBranches();
    this.placeCount();
    this.draw(0);
  }

  private placeBranches() {
    if (!this.layout) return;
    const { width, height } = this.layout;
    const wide = width / height > 1;
    const shoots = wide ? SHOOTS.wide : SHOOTS.tall;
    /* The tall shoots are drawn for a canopy that ends 0.44 of the way down. */
    const drop = wide ? height : Math.min(height, this.layout.canopy / 0.44);
    const base = wide ? Math.min(height * 0.25, width * 0.15) : Math.min(width * 0.36, drop * 0.17);
    const random = mulberry(22431);
    const point = ([fx, fy]: [number, number], z: number) => new THREE.Vector3((fx - 0.5) * width, height / 2 - fy * drop, z);

    for (const stem of this.stems) {
      stem.geometry.dispose();
      this.scene.remove(stem);
    }
    const tangent = new THREE.Vector3();
    const along = new THREE.Vector3();
    const face = new THREE.Vector3();
    const across = new THREE.Vector3();
    const basis = new THREE.Matrix4();
    this.stems = shoots.map((shoot, b) => {
      const curve = new THREE.QuadraticBezierCurve3(point(shoot.from, shoot.z), point(shoot.via, shoot.z + 40), point(shoot.to, shoot.z - 10));
      for (let k = 0; k < PAIRS; k += 1) {
        for (let side = 0; side < 2; side += 1) {
          const leaf = this.leaves[b * PAIRS * 2 + k * 2 + side];
          const at = 1 - NODE_FROM_TIP[k] * 0.97;
          curve.getPoint(at, leaf.branch.position);
          curve.getTangent(at, tangent);
          const heading = Math.atan2(tangent.y, tangent.x);
          const spread = THREE.MathUtils.degToRad(k === 0 ? 20 + random() * 8 : 46 + random() * 26) * (side ? 1 : -1);
          /* Which way the blade points: off the stem, then pulled down by its own weight. */
          const weight = k === 0 ? 0.12 : 0.26 + random() * 0.40;
          along.set(Math.cos(heading + spread), Math.sin(heading + spread) - weight, (random() - 0.36) * 0.95).normalize();
          /* Which way its glossy side faces: up and towards us, never quite the same twice. */
          face.set((random() - 0.5) * 0.9, 0.10 + random() * 0.62, 1).addScaledVector(along, -face.dot(along)).normalize();
          across.crossVectors(along, face).normalize();
          face.crossVectors(across, along);
          leaf.branch.quaternion.setFromRotationMatrix(basis.makeBasis(across, along, face));
          leaf.branch.length = base * shoot.size * SIZE_FROM_TIP[k] * (0.90 + random() * 0.18);
          leaf.branch.position.z += (random() - 0.5) * 22 + k * 2;
        }
      }
      const stem = new THREE.Mesh(taperedTube(curve, base * 0.026 * shoot.size, base * 0.009), this.stemMaterial);
      stem.castShadow = true;
      stem.receiveShadow = true;
      this.scene.add(stem);
      return stem;
    });
  }

  private placeCount() {
    if (!this.layout) return;
    const { width, height, count, columns, rows } = this.layout;
    const cellW = count.width / columns;
    const cellH = count.height / rows;
    const length = leafLength(count.width, count.height, { columns, rows });
    const random = mulberry(5050);
    for (const leaf of this.leaves) {
      const column = Math.floor(leaf.rank / rows);
      const row = leaf.rank % rows;
      const turn = (random() - 0.5) * 0.16;
      leaf.count.length = length * (0.96 + random() * 0.08);
      leaf.count.quaternion
        .setFromAxisAngle(AXIS_Z, turn)
        .multiply(new THREE.Quaternion().setFromAxisAngle(AXIS_X, -0.02 - random() * 0.10))
        .multiply(new THREE.Quaternion().setFromAxisAngle(AXIS_Y, (random() - 0.5) * 0.34));
      const cx = count.left + (column + 0.5) * cellW - width / 2;
      const cy = height / 2 - (count.top + (row + 0.5) * cellH);
      /* The leaf hangs from its petiole, so step back half a blade to centre it in the cell. */
      leaf.count.position
        .set(0, -leaf.count.length * 0.47, 0)
        .applyQuaternion(leaf.count.quaternion)
        .add(new THREE.Vector3(cx, cy, 14 + random() * 6));
    }
  }

  // --- what the page sets -----------------------------------------------------

  setTargets(targets: Partial<StageTargets>) {
    Object.assign(this.targets, targets);
    if (this.still) this.settle();
  }

  /** 0 is the living shoots, 1 is the counting table. */
  setProgress(progress: number) {
    this.progress = Math.min(1, Math.max(0, progress));
    if (this.still) this.settle();
  }

  /** Keep the rain falling and the leaves wet while they lie on the counting table. */
  setRainOver(on: boolean) {
    this.rainOver = on ? 1 : 0;
    if (this.still) this.settle();
  }

  /** Fade every leaf except ranks from..to, the ones a prediction left out. */
  setMiss(from: number, to: number, amount: number) {
    this.miss = { from, to, amount };
    if (this.still) this.settle();
  }

  /** Background colours the haze and the fade land on, as "r g b" in 0..1 sRGB. */
  setGround(color: [number, number, number]) {
    this.leafUniforms.uHazeColor.value.set(...color);
  }

  /** No sway, no falling rain, no easing: every change is drawn once. */
  setStill(still: boolean) {
    this.still = still;
    if (still) {
      this.stop();
      this.settle();
    }
  }

  start() {
    if (this.running || this.still) return;
    this.running = true;
    this.last = performance.now();
    const loop = (now: number) => {
      if (!this.running) return;
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      this.draw(dt);
      this.frame = requestAnimationFrame(loop);
    };
    this.frame = requestAnimationFrame(loop);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.frame);
  }

  /** Jump to the targets and draw one frame. */
  settle() {
    this.shown.count = this.targets.count;
    this.shown.severity = severityScale(this.targets.severity);
    this.shown.rain = this.targets.rain;
    this.shown.wet = Math.min(1, this.targets.rain / 260);
    this.progressShown = this.progress;
    this.missShown = { ...this.miss };
    this.draw(0);
  }

  dispose() {
    this.stop();
    this.scene.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.geometry.dispose();
        (Array.isArray(object.material) ? object.material : [object.material]).forEach((m) => m.dispose());
      }
    });
    this.scene.environment?.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }

  // --- drawing ----------------------------------------------------------------

  private draw(dt: number) {
    if (!this.layout) return;
    const waking = Math.min(1, 0.16 + this.leafUniforms.uTime.value * 0.36);
    const ease = (rate: number) => (dt > 0 ? 1 - Math.exp(-dt * rate) : 0);
    this.shown.count += (this.targets.count - this.shown.count) * ease(5 * waking);
    this.shown.severity += (severityScale(this.targets.severity) - this.shown.severity) * ease(4);
    this.shown.rain += (this.targets.rain - this.shown.rain) * ease(3 * waking);
    this.shown.wet += (Math.min(1, this.targets.rain / 260) - this.shown.wet) * ease(1.6);
    this.progressShown += (this.progress - this.progressShown) * ease(9);
    this.missShown.from += (this.miss.from - this.missShown.from) * ease(6);
    this.missShown.to += (this.miss.to - this.missShown.to) * ease(6);
    this.missShown.amount += (this.miss.amount - this.missShown.amount) * ease(6);

    const time = this.leafUniforms.uTime.value + dt;
    const p = this.progressShown;
    this.leafUniforms.uTime.value = time;
    this.leafUniforms.uSway.value = this.still ? 0 : 1 - 0.86 * p;
    this.leafUniforms.uCount.value = this.shown.count;
    this.leafUniforms.uSeverity.value = this.shown.severity;
    this.leafUniforms.uWet.value = this.shown.wet * Math.max(this.rainOver, 1 - smooth(p * 1.4));
    this.leafUniforms.uHaze.value = 0.62 * (1 - smooth(p));
    this.leafUniforms.uDim.value = 0.80 * this.missShown.amount;
    this.leafUniforms.uDimRange.value.set(this.missShown.from, this.missShown.to);
    this.shadowUniforms.uStrength.value = 0.42 * smooth((p - 0.35) / 0.65);
    this.rainUniforms.uTime.value = time;
    this.rainUniforms.uAlpha.value = 0.62 * Math.max(this.rainOver, 1 - smooth(p * 1.6));
    const area = Math.min(1, (this.layout.width * this.layout.height) / (1440 * 830));
    this.rain.count = Math.round(Math.min(1, this.shown.rain / 656) * MAX_STREAKS * Math.max(0.35, area));

    this.placeLeaves(p, time);
    for (const stem of this.stems) {
      const total = stem.geometry.index?.count ?? 0;
      const keep = Math.max(0, 1 - p / 0.42);
      stem.geometry.setDrawRange(0, Math.floor((total * keep) / 6) * 6);
      stem.visible = keep > 0;
    }
    this.renderer.render(this.scene, this.camera);
  }

  private placeLeaves(p: number, time: number) {
    const { matrix, position, quaternion, extra, scale, euler } = this.scratch;
    const ids = this.mesh.geometry.getAttribute("aLeaf") as THREE.InstancedBufferAttribute;
    const lifts = this.shadows.geometry.getAttribute("aLift") as THREE.InstancedBufferAttribute;
    const sway = this.still ? 0 : 1 - p;
    this.leaves.forEach((leaf, i) => {
      const local = smooth((p * 1.55 - leaf.delay * 0.55) / 1);
      const arc = Math.sin(local * Math.PI);
      const branchIndex = Math.floor(i / (PAIRS * 2));
      const breath = Math.sin(time * 0.55 + branchIndex * 1.7) * 5 * sway;

      position.lerpVectors(leaf.branch.position, leaf.count.position, local);
      position.y += breath + arc * (30 + leaf.delay * 60);
      position.x += breath * 0.4;
      position.z += arc * (120 + leaf.delay * 160);

      const missed = leaf.rank + 0.5 >= this.missShown.from && leaf.rank + 0.5 <= this.missShown.to;
      position.z += missed ? this.missShown.amount * 26 : 0;

      quaternion.slerpQuaternions(leaf.branch.quaternion, leaf.count.quaternion, local);
      if (arc > 0.001) {
        euler.set(leaf.spin.x * arc * 2.4, leaf.spin.y * arc * 2.8, leaf.spin.z * arc * 1.4);
        quaternion.multiply(extra.setFromEuler(euler));
      }
      const length = THREE.MathUtils.lerp(leaf.branch.length, leaf.count.length, local);
      scale.setScalar(length);
      this.mesh.setMatrixAt(i, matrix.compose(position, quaternion, scale));
      ids.setXYZW(i, leaf.rank, leaf.seed, leaf.youth * (1 - local * 0.55), length);

      const lift = Math.min(1, Math.max(0, (position.z - 12) / 300));
      const rank = leaf.rank + 0.5;
      const faded = rank > this.missShown.to ? 1 : rank < this.missShown.from ? 0.62 : 0;
      lifts.setXY(i, lift, 1 - 0.78 * faded * this.missShown.amount);
      const recede = (CAMERA_DISTANCE - SHADOW_Z) / (CAMERA_DISTANCE - position.z);
      const reach = Math.min(1, length / 100);
      position.x = position.x * recede + (3 + lift * 90) * reach;
      position.y = position.y * recede - (6 + lift * 150) * reach;
      position.z = SHADOW_Z;
      this.shadows.setMatrixAt(i, matrix.compose(position, quaternion, scale));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
    this.shadows.instanceMatrix.needsUpdate = true;
    ids.needsUpdate = true;
    lifts.needsUpdate = true;
  }
}

// --- helpers --------------------------------------------------------------------

const AXIS_X = new THREE.Vector3(1, 0, 0);
const AXIS_Y = new THREE.Vector3(0, 1, 0);
const AXIS_Z = new THREE.Vector3(0, 0, 1);

function emptyPose(): Pose {
  return { position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), length: 1 };
}

function smooth(value: number) {
  const x = Math.min(1, Math.max(0, value));
  return x * x * x * (x * (x * 6 - 15) + 10);
}

/** Severity in Table S1 runs from 0.79 to 12.52; spots scale from two thirds to one and a third. */
function severityScale(severity: number) {
  return 0.72 + 0.66 * Math.min(1, Math.max(0, severity / 12.52));
}

/** A grid in leaf coordinates: x is u (-1..1), y is t (petiole at -0.1, tip at 1). */
function leafGeometry(across: number, along: number) {
  const positions: number[] = [];
  const index: number[] = [];
  for (let j = 0; j <= along; j += 1) {
    const s = j / along;
    /* More rows near the drip tip, where the outline turns fastest. */
    const t = -0.1 + 1.1 * (1 - Math.pow(1 - s, 1.18));
    for (let i = 0; i <= across; i += 1) positions.push((i / across) * 2 - 1, t, 0);
  }
  const row = across + 1;
  for (let j = 0; j < along; j += 1) {
    for (let i = 0; i < across; i += 1) {
      const a = j * row + i;
      index.push(a, a + 1, a + row, a + 1, a + row + 1, a + row);
    }
  }
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  /* The shader works out the real normal. Without this attribute three.js shades flat facets. */
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(new Float32Array(positions.length), 3));
  geometry.setIndex(index);
  return geometry;
}

function taperedTube(curve: THREE.Curve<THREE.Vector3>, thick: number, thin: number) {
  const steps = 60;
  const sides = 10;
  const positions: number[] = [];
  const normals: number[] = [];
  const index: number[] = [];
  const frames = curve.computeFrenetFrames(steps, false);
  for (let i = 0; i <= steps; i += 1) {
    const at = i / steps;
    const centre = curve.getPoint(at);
    const node = 1 + 0.18 * Math.pow(Math.abs(Math.sin(at * Math.PI * 10)), 14);
    const radius = THREE.MathUtils.lerp(thick, thin, Math.pow(at, 0.8)) * node;
    for (let j = 0; j <= sides; j += 1) {
      const angle = (j / sides) * Math.PI * 2;
      const normal = new THREE.Vector3()
        .addScaledVector(frames.normals[i], Math.cos(angle))
        .addScaledVector(frames.binormals[i], Math.sin(angle));
      normals.push(normal.x, normal.y, normal.z);
      positions.push(centre.x + normal.x * radius, centre.y + normal.y * radius, centre.z + normal.z * radius);
    }
  }
  const row = sides + 1;
  for (let i = 0; i < steps; i += 1) {
    for (let j = 0; j < sides; j += 1) {
      const a = i * row + j;
      index.push(a, a + row, a + 1, a + 1, a + row, a + row + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geometry.setIndex(index);
  return geometry;
}

/** An overcast monsoon sky: bright above, green below, one soft brighter patch to the upper left. */
function skyEnvironment(renderer: THREE.WebGLRenderer) {
  const scene = new THREE.Scene();
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(50, 48, 32),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: `varying vec3 vDir; void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vec3 d = normalize(vDir);
          vec3 sky = mix(vec3(0.34, 0.42, 0.44), vec3(1.04, 1.12, 1.18), smoothstep(0.0, 0.85, d.y));
          vec3 ground = vec3(0.050, 0.085, 0.040);
          vec3 c = mix(ground, sky, smoothstep(-0.30, 0.12, d.y));
          float patchA = smoothstep(0.80, 0.985, dot(d, normalize(vec3(-0.55, 0.62, 0.66))));
          float patchB = smoothstep(0.90, 0.995, dot(d, normalize(vec3(0.72, 0.50, 0.52))));
          c += vec3(1.0, 0.98, 0.92) * patchA * 4.6 + vec3(0.86, 0.95, 1.0) * patchB * 2.0;
          gl_FragColor = vec4(c, 1.0);
        }`,
    }),
  );
  scene.add(dome);
  const generator = new THREE.PMREMGenerator(renderer);
  const target = generator.fromScene(scene, 0.02);
  generator.dispose();
  dome.geometry.dispose();
  dome.material.dispose();
  return target.texture;
}

/** A small seeded generator, so the plant is the same plant on every visit. */
function mulberry(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: T[], random: () => number) {
  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}
