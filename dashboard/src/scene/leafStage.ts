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
  LEAF_NORMAL,
  LEAF_OUTPUT,
  LEAF_VERTEX_PARS,
  STEM_OUTPUT,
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
};

/** Paper and ink as sRGB triples. Where the ink is the lighter of the two, light draws the lines. */
export type Ground = { paper: [number, number, number]; ink: [number, number, number] };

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
  branch: Pose;
  count: Pose;
  delay: number;
  spin: THREE.Vector3;
  /** How far the cursor has pushed this leaf, and how fast it is swinging back. */
  push: THREE.Vector2;
  swing: THREE.Vector2;
};

type Shoot = { from: [number, number]; via: [number, number]; to: [number, number]; z: number; size: number };

/** Shoots as quadratic curves in fractions of the canvas. They leave the top left and the bottom
 * right clear for the two halves of the question. Low z is far away: smaller and paler. */
const SHOOTS: Shoot[] = [
  { from: [1.1, -0.12], via: [0.86, 0.2], to: [0.462, 0.545], z: 90, size: 1.22 },
  { from: [1.0, -0.26], via: [0.8, -0.04], to: [0.565, 0.135], z: -170, size: 1.02 },
  { from: [1.2, 0.06], via: [1.02, 0.2], to: [0.8, 0.395], z: -40, size: 1.06 },
  { from: [-0.17, 1.12], via: [0.02, 0.95], to: [0.268, 0.83], z: 20, size: 1.02 },
  { from: [0.04, 1.38], via: [0.16, 1.18], to: [0.415, 1.03], z: -120, size: 0.98 },
];

/** Leaf length from the growing tip back to the older wood. */
const SIZE_FROM_TIP = [0.36, 0.62, 0.84, 0.97, 1.0, 1.0, 1.0, 1.0, 0.98, 0.96];
const NODE_FROM_TIP = [0.0, 0.075, 0.165, 0.265, 0.37, 0.48, 0.59, 0.7, 0.81, 0.92];

export class LeafStage {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(30, 1, 100, 6000);
  private key = new THREE.DirectionalLight(0xffffff, 3.1);
  private leaves: Leaf[] = [];
  private mesh: THREE.InstancedMesh;
  private shadows: THREE.InstancedMesh;
  private stems: THREE.Mesh[] = [];
  private stemMaterial: THREE.MeshLambertMaterial;
  private rain: THREE.InstancedMesh;
  private leafUniforms = {
    uTime: { value: 0 },
    uSway: { value: 1 },
    uCount: { value: 0 },
    uSeverity: { value: 1 },
    uPaper: { value: new THREE.Vector3(1, 1, 1) },
    uInk: { value: new THREE.Vector3(0, 0, 0) },
    uReverse: { value: 0 },
  };
  private shadowUniforms = { uStrength: { value: 0 }, uTint: { value: new THREE.Vector3(0, 0, 0) } };
  private rainUniforms = {
    uTime: { value: 0 },
    uSize: { value: new THREE.Vector2(1, 1) },
    uAlpha: { value: 0 },
    uColor: { value: new THREE.Vector3(0.62, 0.81, 0.98) },
  };

  private onTurn?: (turn: number) => void;

  private layout: StageLayout | null = null;
  private targets: StageTargets = { count: 0, severity: 6, rain: 0 };
  private shown = { count: 0, severity: 1, rain: 0 };
  private grounds: [Ground, Ground] = [PLAIN, PLAIN];
  private cursor = { x: 0, y: 0, dx: 0, dy: 0 };
  private progress = 0;
  private progressShown = 0;
  private rainOver = 0;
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
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    /* Overcast light from above, a little from below, so no line ever closes up completely. */
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x9aa79a, 1.15));

    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048);
    this.key.shadow.radius = 5;
    this.key.shadow.bias = -0.0016;
    this.key.shadow.normalBias = 2.4;
    this.scene.add(this.key, this.key.target);

    this.seedLeaves();
    this.mesh = this.buildLeaves();
    this.shadows = this.buildShadows();
    this.stemMaterial = this.buildStemMaterial();
    this.rain = this.buildRain();
    this.scene.add(this.shadows, this.mesh, this.rain);
  }

  // --- building ---------------------------------------------------------------

  private seedLeaves() {
    const random = mulberry(20180528);
    const ranks = shuffle([...Array(LEAVES).keys()], random);
    for (let i = 0; i < LEAVES; i += 1) {
      this.leaves.push({
        rank: ranks[i],
        seed: random(),
        branch: emptyPose(),
        count: emptyPose(),
        delay: random(),
        spin: new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5),
        push: new THREE.Vector2(),
        swing: new THREE.Vector2(),
      });
    }
  }

  private buildLeaves() {
    const geometry = leafGeometry(12, 44);
    const ids = new Float32Array(LEAVES * 4);
    const shape = new Float32Array(LEAVES * 3);
    const random = mulberry(20191021);
    this.leaves.forEach((leaf, i) => {
      ids.set([leaf.rank, leaf.seed, 0, 120], i * 4);
      shape.set([0.3 + random() * 0.6, (random() - 0.5) * 0.6, 0.07 + random() * 0.11], i * 3);
    });
    geometry.setAttribute("aLeaf", new THREE.InstancedBufferAttribute(ids, 4));
    geometry.setAttribute("aShape", new THREE.InstancedBufferAttribute(shape, 3));

    const material = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.leafUniforms);
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", `#include <common>\n${LEAF_VERTEX_PARS}`)
        .replace("#include <beginnormal_vertex>", LEAF_BEGIN_NORMAL)
        .replace("#include <begin_vertex>", LEAF_BEGIN_VERTEX);
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", `#include <common>\n${LEAF_FRAGMENT_PARS}`)
        .replace("#include <color_fragment>", LEAF_COLOR)
        .replace("#include <normal_fragment_maps>", LEAF_NORMAL)
        .replace("#include <fog_fragment>", LEAF_OUTPUT);
    };

    const depth = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });
    depth.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.leafUniforms);
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", `#include <common>\n${LEAF_VERTEX_PARS}`)
        .replace(
          "#include <begin_vertex>",
          `vec3 leafP = leafPoint(position.x, position.y);\nfloat leafU = position.x;\nfloat leafT = position.y;\n${LEAF_BEGIN_VERTEX}`,
        );
    };

    const mesh = new THREE.InstancedMesh(geometry, material, LEAVES);
    mesh.customDepthMaterial = depth;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    return mesh;
  }

  private buildStemMaterial() {
    const material = new THREE.MeshLambertMaterial();
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.leafUniforms);
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nattribute float aStem;\nvarying float vStem;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvStem = aStem;");
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          "#include <common>\nuniform vec3 uPaper;\nuniform vec3 uInk;\nuniform float uReverse;\nvarying float vStem;",
        )
        .replace("#include <fog_fragment>", STEM_OUTPUT);
    };
    return material;
  }

  /** The shadow each leaf throws on the counting plate, ruled in level lines. */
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
          float rule = abs(fract(gl_FragCoord.y / 5.0) - 0.5) * 2.0;
          float line = 1.0 - smoothstep(a - 0.22, a + 0.22, rule);
          if (a * line < 0.01) discard;
          gl_FragColor = vec4(uTint, 0.75 * line * smoothstep(0.0, 0.12, a));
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
          float len = mix(34.0, 120.0, near);
          float wide = mix(1.2, 2.0, near);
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
          float along = smoothstep(0.0, 0.06, vUv2.y) * (1.0 - smoothstep(0.55, 1.0, vUv2.y));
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
    const base = Math.min(height * 0.27, width * 0.15);
    const random = mulberry(22431);
    const point = ([fx, fy]: [number, number], z: number) =>
      new THREE.Vector3((fx - 0.5) * width, height / 2 - fy * height, z);

    for (const stem of this.stems) {
      stem.geometry.dispose();
      this.scene.remove(stem);
    }
    const tangent = new THREE.Vector3();
    const along = new THREE.Vector3();
    const face = new THREE.Vector3();
    const across = new THREE.Vector3();
    const basis = new THREE.Matrix4();
    this.stems = SHOOTS.map((shoot, b) => {
      const curve = new THREE.QuadraticBezierCurve3(
        point(shoot.from, shoot.z),
        point(shoot.via, shoot.z + 40),
        point(shoot.to, shoot.z - 10),
      );
      for (let k = 0; k < PAIRS; k += 1) {
        for (let side = 0; side < 2; side += 1) {
          const leaf = this.leaves[b * PAIRS * 2 + k * 2 + side];
          const at = 1 - NODE_FROM_TIP[k] * 0.97;
          curve.getPoint(at, leaf.branch.position);
          curve.getTangent(at, tangent);
          const heading = Math.atan2(tangent.y, tangent.x);
          const spread = THREE.MathUtils.degToRad(k === 0 ? 20 + random() * 8 : 46 + random() * 26) * (side ? 1 : -1);
          /* Which way the blade points: off the stem, then pulled down by its own weight. */
          const weight = k === 0 ? 0.12 : 0.26 + random() * 0.4;
          along
            .set(Math.cos(heading + spread), Math.sin(heading + spread) - weight, (random() - 0.36) * 0.95)
            .normalize();
          /* Which way its glossy side faces: up and towards us, never quite the same twice. */
          face
            .set((random() - 0.5) * 0.9, 0.1 + random() * 0.62, 1)
            .addScaledVector(along, -face.dot(along))
            .normalize();
          across.crossVectors(along, face).normalize();
          face.crossVectors(across, along);
          leaf.branch.quaternion.setFromRotationMatrix(basis.makeBasis(across, along, face));
          leaf.branch.length = base * shoot.size * SIZE_FROM_TIP[k] * (0.9 + random() * 0.18);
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
        .multiply(new THREE.Quaternion().setFromAxisAngle(AXIS_X, -0.02 - random() * 0.1))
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

  /** Keep the rain falling while the leaves lie on the counting plate. */
  setRainOver(on: boolean) {
    this.rainOver = on ? 1 : 0;
    if (this.still) this.settle();
  }

  /** Paper and ink behind the shoots, and behind the counting plate. */
  setGrounds(shoots: Ground, plate: Ground) {
    this.grounds = [shoots, plate];
    if (this.still) this.settle();
  }

  /** Told on every frame how far the ground has turned from the shoots' paper to the plate's. */
  watchTurn(onTurn: (turn: number) => void) {
    this.onTurn = onTurn;
  }

  /** The cursor's place on the canvas, in pixels. Leaves close to its path are pushed aside. */
  brush(x: number, y: number) {
    this.cursor.dx += x - this.cursor.x;
    this.cursor.dy += y - this.cursor.y;
    this.cursor.x = x;
    this.cursor.y = y;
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
    this.progressShown = this.progress;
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
    this.progressShown += (this.progress - this.progressShown) * ease(9);
    const time = this.leafUniforms.uTime.value + dt;
    const p = this.progressShown;
    this.leafUniforms.uTime.value = time;
    this.leafUniforms.uSway.value = this.still ? 0 : 1 - 0.86 * p;
    this.leafUniforms.uCount.value = this.shown.count;
    this.leafUniforms.uSeverity.value = this.shown.severity;
    const [shoots, plate] = this.grounds;
    const turn = smooth((p - 0.15) / 0.6);
    this.onTurn?.(turn);
    this.leafUniforms.uPaper.value.set(...mixed(shoots.paper, plate.paper, turn));
    this.leafUniforms.uInk.value.set(...mixed(shoots.ink, plate.ink, turn));
    this.leafUniforms.uReverse.value = THREE.MathUtils.lerp(lighter(shoots), lighter(plate), turn);
    this.shadowUniforms.uTint.value.set(...plate.ink);
    this.shadowUniforms.uStrength.value = 0.62 * smooth((p - 0.55) / 0.45);
    this.rainUniforms.uTime.value = time;
    this.rainUniforms.uAlpha.value = 0.72 * Math.max(this.rainOver, 1 - smooth(p * 1.6));
    const area = Math.min(1, (this.layout.width * this.layout.height) / (1440 * 830));
    this.rain.count = Math.round(Math.min(1, this.shown.rain / 656) * MAX_STREAKS * Math.max(0.35, area));

    this.bendLeaves(dt);
    this.placeLeaves(p, time);
    for (const stem of this.stems) {
      const total = stem.geometry.index?.count ?? 0;
      const keep = Math.max(0, 1 - p / 0.42);
      stem.geometry.setDrawRange(0, Math.floor((total * keep) / 6) * 6);
      stem.visible = keep > 0;
    }
    this.renderer.render(this.scene, this.camera);
  }

  /** Each leaf is a damped spring. The cursor hands on some of its own speed as it passes. */
  private bendLeaves(dt: number) {
    if (!this.layout || dt <= 0) return;
    const { width, height } = this.layout;
    const { cursor } = this;
    const cx = cursor.x - width / 2;
    const cy = height / 2 - cursor.y;
    for (const leaf of this.leaves) {
      const at = this.progressShown > 0.5 ? leaf.count : leaf.branch;
      const reach = Math.max(70, at.length * 0.75);
      const near = Math.exp(
        -((at.position.x - cx) ** 2 + (at.position.y - at.length * 0.3 - cy) ** 2) / (reach * reach),
      );
      leaf.swing.x +=
        near * THREE.MathUtils.clamp(cursor.dx, -60, 60) * 0.11 - (leaf.push.x * 34 + leaf.swing.x * 5) * dt;
      leaf.swing.y +=
        near * THREE.MathUtils.clamp(-cursor.dy, -60, 60) * 0.11 - (leaf.push.y * 34 + leaf.swing.y * 5) * dt;
      leaf.push.addScaledVector(leaf.swing, dt);
      leaf.push.clampLength(0, 0.7);
    }
    cursor.dx = 0;
    cursor.dy = 0;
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

      quaternion.slerpQuaternions(leaf.branch.quaternion, leaf.count.quaternion, local);
      if (arc > 0.001) {
        euler.set(leaf.spin.x * arc * 2.4, leaf.spin.y * arc * 2.8, leaf.spin.z * arc * 1.4);
        quaternion.multiply(extra.setFromEuler(euler));
      }
      if (leaf.push.lengthSq() > 1e-6) {
        quaternion.premultiply(extra.setFromEuler(euler.set(-leaf.push.y, leaf.push.x, -leaf.push.x * 0.4)));
      }
      const length = THREE.MathUtils.lerp(leaf.branch.length, leaf.count.length, local);
      scale.setScalar(length);
      this.mesh.setMatrixAt(i, matrix.compose(position, quaternion, scale));
      ids.setXYZW(i, leaf.rank, leaf.seed, 0, length);

      const lift = Math.min(1, Math.max(0, (position.z - 12) / 300));
      lifts.setXY(i, lift, 1);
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

const PLAIN: Ground = { paper: [1, 1, 1], ink: [0, 0, 0] };

function lighter({ paper, ink }: Ground) {
  return ink[1] > paper[1] ? 1 : 0;
}

function mixed(a: Ground["paper"], b: Ground["paper"], t: number): Ground["paper"] {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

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
  const rings: number[] = [];
  const index: number[] = [];
  const reach = curve.getLength();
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
      rings.push((at * reach) / 5.5);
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
  geometry.setAttribute("aStem", new THREE.Float32BufferAttribute(rings, 1));
  geometry.setIndex(index);
  return geometry;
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
