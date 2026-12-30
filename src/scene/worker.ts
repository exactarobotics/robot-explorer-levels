// Draws our SO-101 leader and follower. It runs in its own thread, so drawing
// never delays the motor commands, even on a computer without a graphics card.
import * as T from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MOTORS, type Motor, type Pose } from '../arm.ts';
import model from '../assets/arms.glb?url';
import { SIDE, type Point } from '../kin.ts';

export type Role = 'follower' | 'leader';
export type BallState = 'next' | 'idle' | 'hit' | 'miss';
export type View = 'start' | 'front' | 'side' | 'top';
export interface Look { arms: 'one' | 'two'; table: boolean; close: number; colors?: boolean }
export type ToScene =
  | { type: 'start'; canvas: OffscreenCanvas; ratio: number; look: Look }
  | { type: 'size'; w: number; h: number }
  | { type: 'pose'; role: Role; q: Pose }
  | { type: 'only'; role: Role }
  | { type: 'leader'; on: boolean }
  | { type: 'turn'; dx: number; dy: number }
  | { type: 'view'; name: View }
  | { type: 'balls'; at: (Point & { state: BallState; label?: string })[] }
  | { type: 'pad'; at: Point }
  | { type: 'show'; cube?: boolean; pad?: boolean; blue?: boolean }
  | { type: 'plan'; at: Point[] }
  | { type: 'cloud'; at: Point[] }
  | { type: 'cams'; on: boolean; /** Below the whole arm, not in place of it. */ below?: boolean }
  | { type: 'photo'; id: number }
  | { type: 'cube'; at: Point | { d: number; c: number; s: number }; good: boolean; /** Between the open fingers. */ ready?: boolean; /** Put there, not pushed. */ jump?: boolean }
  | { type: 'trail'; mode: 'on' | 'rainbow' | 'off' | 'clear' }
  | { type: 'run'; on: boolean };

// The colours of our own arms, by part.
const PAINT: Record<Role, Record<string, number>> = {
  follower: { base_link: 0xd6cebf, shoulder_link: 0xd6cebf, upper_arm_link: 0xd6cebf, lower_arm_link: 0x7d7a75, wrist_link: 0xe9e4d8, gripper_link: 0xff6a1c, moving_jaw_so101_v1_link: 0xff6a1c },
  leader: { upper_arm_link: 0xaba398, lower_arm_link: 0xaba398 },
};
/** In the lesson about the equations, each part has the colour of the joint that turns it (the same as in equation.ts). */
const TURNED: Record<string, number> = { shoulder_link: 0x3b6cf0, upper_arm_link: 0xe8692e, lower_arm_link: 0x17a673, wrist_link: 0x9461f5, gripper_link: 0xe0448c, moving_jaw_so101_v1_link: 0xe0448c };
const ROLES: Role[] = ['follower', 'leader'];
const GREY = 0x6c6d6f, ORANGE = 0xff7020, BLACK = 0x1f2622, GREEN = 0x2bd46a;
// Each motor sits in the part before the joint it turns.
const HOLDS: Record<Motor, string> = { shoulder_pan: 'base_link', shoulder_lift: 'shoulder_link', elbow_flex: 'upper_arm_link', wrist_flex: 'lower_arm_link', wrist_roll: 'wrist_link', gripper: 'gripper_link' };
const toModel = (role: Role, m: Motor, v: number) => T.MathUtils.degToRad(m !== 'gripper' ? v : role === 'follower' ? -10 + v * 1.1 : v * 0.45);
const PAN_X = 0.03884; // the base motor's axis in the model, in metres
const place = (o: T.Object3D, p: Point) => o.position.set(PAN_X + p.x / 100, p.y / 100, p.z / 100);
const CUBE = SIDE / 100;
/** How much of the picture the two cameras take when they are below the arm (also in common.css). */
const CAMS = 0.4;
const BESIDE = 0.42; // the leader stands this far to the left of the follower, in metres
export const PAD: Point = { x: 18, y: -9, z: 0 };
const BALL: Record<BallState, [number, number]> = { idle: [0x58a6ff, 0.35], next: [0xffd33d, 1], hit: [0x3fb950, 1], miss: [0xf85149, 1] };

/** The picture from the camera above the table: straight down, 2 pixels per cm. */
export const PHOTO = { w: 80, h: 60, perCm: 2, left: 20, far: 35 }; // left edge at y = 20 cm, top edge at x = 35 cm

/** The quarter turns that come nearest to a rotation. */
function quarter(q: T.Quaternion) {
  const m = new T.Matrix4().makeRotationFromQuaternion(q), x = new T.Vector3(), y = new T.Vector3(), z = new T.Vector3();
  m.extractBasis(x, y, z);
  const main = (v: T.Vector3, not = -1) => { const a = v.toArray().map((n, i) => (i === not ? 0 : Math.abs(n))), i = a.indexOf(Math.max(...a)); return [i, new T.Vector3().setComponent(i, Math.sign(v.getComponent(i)) || 1)] as const; };
  const [i, ax] = main(x), [, ay] = main(y, i);
  return new T.Quaternion().setFromRotationMatrix(m.makeBasis(ax, ay, ax.clone().cross(ay)));
}
interface Joint { turn: T.Object3D; motor: T.MeshStandardMaterial; goal: number; seen: boolean; movedAt: number; ref: number }

async function start({ canvas, ratio, look }: Extract<ToScene, { type: 'start' }>) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(model);
  renderer.setPixelRatio(ratio);
  renderer.toneMapping = T.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.VSMShadowMap;
  const scene = new T.Scene();
  const pmrem = new T.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.6;
  pmrem.dispose();

  const paint = (color: number, roughness = 0.55) => new T.MeshStandardMaterial({ color, roughness });
  const world = new T.Group();
  world.rotation.x = -Math.PI / 2; // the model's "up" is z
  scene.add(world);
  const smooth = new Map<T.BufferGeometry, T.BufferGeometry>();
  const arms = {} as Record<Role, { root: T.Object3D; tip: T.Object3D; joints: Record<Motor, Joint>; spots: T.Object3D[] }>;
  const WHITE = new T.Color(0xdde5ee);
  for (const role of ROLES) {
    const root = gltf.scene.getObjectByName(role)!;
    const joints = {} as Record<Motor, Joint>;
    for (const m of MOTORS) joints[m] = { turn: root.getObjectByName(`${role}-turn-${m}`)!, motor: paint(BLACK, 0.4), goal: 0, seen: false, movedAt: -1e9, ref: 0 };
    root.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      if (!smooth.has(o.geometry)) smooth.set(o.geometry, toCreasedNormals(o.geometry, 0.6));
      o.geometry = smooth.get(o.geometry)!;
      o.castShadow = o.receiveShadow = true;
      let named: T.Object3D = o;
      while (!named.name.startsWith(`${role}-`)) named = named.parent!;
      const [, link, part] = named.name.split('-');
      const holder = MOTORS.find((m) => HOLDS[m] === link);
      o.material = part.startsWith('motor') && !part.startsWith('motor_holder') && holder ? joints[holder].motor : paint(part.startsWith('Trigger') ? ORANGE : ((look.colors ? TURNED[link] : undefined) ?? PAINT[role][link] ?? GREY));
    });
    const tip = root.getObjectByName(`${role}-gripper_frame_link`)!;
    root.visible = role === 'follower' || look.arms === 'two';
    world.add(root);
    arms[role] = { root, tip, joints, spots: [tip, ...MOTORS.map((m) => joints[m].turn)] };
  }
  // -- two cameras: one looks at the whole table, one rides on the wrist --
  const eye = new T.PerspectiveCamera(38, 1, 0.02, 5), hand = new T.PerspectiveCamera(62, 1, 0.012, 5);
  {
    // every joint is still at 0 here: the gripper points along the model's x
    world.updateMatrixWorld(true);
    const at = world.worldToLocal(arms.follower.tip.getWorldPosition(new T.Vector3()));
    hand.up.set(0, 1, 0);
    hand.position.copy(world.localToWorld(at.clone().add(new T.Vector3(-0.1, 0.075, 0.01))));
    hand.lookAt(world.localToWorld(at.clone().add(new T.Vector3(0.012, 0, 0.015))));
    scene.add(hand);
    hand.updateMatrixWorld(true);
    arms.follower.tip.attach(hand);
    eye.position.copy(world.localToWorld(new T.Vector3(PAN_X - 0.2, 0, 0.78)));
    eye.lookAt(world.localToWorld(new T.Vector3(PAN_X + 0.16, 0, 0)));
  }
  let cams = false, below = false;
  const wide = { w: 1, h: 1 };
  /** The height of the camera pictures in the whole picture. */
  const strip = () => (cams ? (below ? Math.round(wide.h * CAMS) : wide.h) : 0);
  if (look.arms === 'two') arms.leader.root.position.set(-0.5, 0, 0);

  const floor = new T.Mesh(new T.PlaneGeometry(6, 6), new T.ShadowMaterial({ opacity: 0.3, depthWrite: false }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  const sun = new T.DirectionalLight(0xffffff, 2.3);
  sun.position.set(-0.16, 1.5, 0.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.radius = 5;
  sun.shadow.bias = -0.0005;
  Object.assign(sun.shadow.camera, { left: -0.9, right: 0.9, top: 0.9, bottom: -0.9, near: 0.1, far: 3 });
  scene.add(sun);

  // -- the table: a ring at the arm's reach, a 10 cm grid, the cube and its target --
  const cube = new T.Mesh(new T.BoxGeometry(CUBE, CUBE, CUBE), paint(0xf59e0b, 0.45));
  cube.castShadow = true;
  const pad = new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 0.002, 48), paint(0x3b82f6));
  pad.rotation.x = Math.PI / 2;
  const lines: T.Object3D[] = []; // drawn on the table for people; the camera above doesn't see them
  if (look.table) {
    const grid = new T.GridHelper(1, 10, 0x4b6a9b, 0x2b3f63);
    grid.rotation.x = Math.PI / 2;
    grid.position.set(PAN_X, 0, 0.0005);
    const ring = new T.Mesh(new T.RingGeometry(0.439, 0.441, 128), new T.MeshBasicMaterial({ color: 0x58a6ff, transparent: true, opacity: 0.4 }));
    ring.position.set(PAN_X, 0, 0.001);
    place(pad, PAD);
    world.add(grid, ring, pad, cube);
    lines.push(grid, ring, pad);
  }
  const rest = { at: new T.Vector3(), turn: new T.Quaternion(), going: false }; // where the cube glides to
  let balls: { mesh: T.Mesh<T.SphereGeometry, T.MeshStandardMaterial>; state: BallState }[] = [];
  function sign(text: string) {
    const c = new OffscreenCanvas(64, 64), g = c.getContext('2d')!;
    g.fillStyle = '#fff'; g.beginPath(); g.arc(32, 32, 29, 0, 7); g.fill();
    g.strokeStyle = '#1f2638'; g.lineWidth = 4; g.stroke();
    g.fillStyle = '#1f2638'; g.font = '900 38px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText(text, 32, 46);
    const s = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), depthTest: false }));
    s.scale.setScalar(0.036);
    s.position.z = 0.036;
    return s;
  }
  // -- a path that is planned, and places the tip could go --
  const plan = new T.Line(new T.BufferGeometry(), new T.LineDashedMaterial({ color: 0xffd33d, dashSize: 0.008, gapSize: 0.006 }));
  const cloud = new T.Points(new T.BufferGeometry(), new T.PointsMaterial({ color: 0x7ee7ff, size: 0.007, transparent: true, opacity: 0.75 }));
  plan.frustumCulled = cloud.frustumCulled = plan.visible = cloud.visible = false;
  world.add(plan, cloud);
  const place3 = (p: Point) => new T.Vector3(PAN_X + p.x / 100, p.y / 100, p.z / 100);
  function photo(id: number) {
    const { w, h, perCm, left, far: top } = PHOTO, W = w / perCm / 100, H = h / perCm / 100;
    const cam = new T.OrthographicCamera(-W / 2, W / 2, H / 2, -H / 2, 0.1, 3), mid = new T.Vector3(PAN_X + top / 100 - H / 2, left / 100 - W / 2, 0);
    cam.position.copy(world.localToWorld(mid.clone().setZ(1.5)));
    cam.up.set(1, 0, 0); // forwards is up in the picture
    cam.lookAt(world.localToWorld(mid.clone()));
    const film = new T.WebGLRenderTarget(w, h, { type: T.UnsignedByteType }), raw = new Uint8Array(w * h * 4), seen = [...lines, line, plan, cloud, ...balls.map((b) => b.mesh)].filter((o) => o.visible);
    seen.forEach((o) => (o.visible = false));
    scene.background = WHITE;
    renderer.setRenderTarget(film);
    renderer.render(scene, cam);
    renderer.readRenderTargetPixels(film, 0, 0, w, h, raw);
    renderer.setRenderTarget(null);
    scene.background = null;
    seen.forEach((o) => (o.visible = true));
    film.dispose();
    const rgb = new Uint8Array(w * h * 3), bright = (v: number) => Math.round(255 * Math.min(1, v / 255) ** (1 / 2.2));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let k = 0; k < 3; k++) rgb[(y * w + x) * 3 + k] = bright(raw[((h - 1 - y) * w + x) * 4 + k]);
    self.postMessage({ photo: id, rgb });
  }
  const ballShape = new T.SphereGeometry(0.013, 24, 16);

  // -- the line the gripper tip draws --
  const MOST = 2400;
  const line = new T.Line(new T.BufferGeometry(), new T.LineBasicMaterial({ vertexColors: true }));
  line.geometry.setAttribute('position', new T.BufferAttribute(new Float32Array(MOST * 3), 3));
  line.geometry.setAttribute('color', new T.BufferAttribute(new Float32Array(MOST * 3), 3));
  line.geometry.setDrawRange(0, 0);
  line.frustumCulled = false;
  scene.add(line);
  let points = 0, trail: 'on' | 'rainbow' | 'off' = 'off';
  const last = new T.Vector3(Infinity), now3 = new T.Vector3(), ink = new T.Color();
  function draw() {
    if (trail === 'off') return;
    arms.follower.tip.getWorldPosition(now3);
    if (now3.distanceTo(last) < 0.002 || points >= MOST) return;
    last.copy(now3);
    if (trail === 'rainbow') ink.setHSL((points * 0.006) % 1, 0.95, 0.6);
    else ink.set(0x7ee7ff);
    line.geometry.attributes.position.setXYZ(points, now3.x, now3.y, now3.z);
    line.geometry.attributes.color.setXYZ(points, ink.r, ink.g, ink.b);
    line.geometry.attributes.position.needsUpdate = line.geometry.attributes.color.needsUpdate = true;
    line.geometry.setDrawRange(0, ++points);
  }

  const camera = new T.PerspectiveCamera(26, 1, 0.05, 10);
  let dirty = true;
  const target = new T.Vector3();
  let around = 0, up = 0, far = 0;
  function aim() {
    camera.position.setFromSphericalCoords(far, Math.PI / 2 - up, around).add(target);
    camera.lookAt(target);
    camera.updateMatrixWorld();
    dirty = true;
  }
  function view(name: View) {
    target.set(look.arms === 'two' ? -0.07 : 0.17, look.table ? 0.12 : 0.15, 0);
    far = (look.arms === 'two' ? 1.4 : 1.05) * look.close;
    if (look.table && arms.leader.root.visible) { target.z = -BESIDE / 2; far = 1.5; }
    [around, up] = { start: [0.4, 0.23], front: [Math.PI / 2, 0.2], side: [0, 0.08], top: [Math.PI / 2, 1.45] }[name];
    if (name === 'start' && look.table) [around, up] = [0.75, 0.42];
    aim();
  }
  function shape() {
    camera.aspect = wide.w / (below ? wide.h - strip() : wide.h);
    camera.updateProjectionMatrix();
  }
  const spot = new T.Vector3();
  /** Step back when a part of the arm would leave the picture. */
  function fit() {
    let edge = 0;
    for (const role of ROLES) {
      if (!arms[role].root.visible) continue;
      for (const o of arms[role].spots) {
        spot.setFromMatrixPosition(o.matrixWorld).project(camera);
        edge = Math.max(edge, Math.abs(spot.x), Math.abs(spot.y));
      }
    }
    if (edge > 0.88 && far < 2.4) {
      far *= 1 + Math.min(0.03, (edge - 0.88) * 0.3);
      aim();
    }
  }
  view('start');

  let before = performance.now(), slow = 0, drawn = false;
  const frame = (now: number) => {
    const step = now - before;
    const k = 1 - Math.exp(-step / 45); // glide between readings
    before = now;
    let moved = false;
    for (const role of ROLES) {
      if (!arms[role].root.visible) continue;
      for (const m of MOTORS) {
        const j = arms[role].joints[m];
        const gap = j.goal - j.turn.rotation.z;
        if (Math.abs(gap) > 1e-4) {
          j.turn.rotation.z += gap * k;
          moved = dirty = true;
        }
        const color = now - j.movedAt < 350 ? GREEN : BLACK;
        if (j.motor.color.getHex() !== color) {
          j.motor.color.setHex(color);
          dirty = true;
        }
      }
    }
    if (rest.going) {
      const p = cube.position, free = cube.parent === world, z = p.z;
      p.lerp(rest.at, k);
      if (free && z > rest.at.z) p.z = Math.max(rest.at.z, z - step * 0.0009); // it falls
      cube.quaternion.slerp(rest.turn, k);
      rest.going = p.distanceTo(rest.at) > 1e-5 || cube.quaternion.angleTo(rest.turn) > 1e-3;
      dirty = true;
    }
    for (const b of balls) if (b.state === 'next') { b.mesh.scale.setScalar(1 + 0.2 * Math.sin(now / 140)); dirty = true; }
    if (!dirty) {
      slow = 0;
      return;
    }
    dirty = false;
    if (moved) {
      world.updateMatrixWorld();
      draw();
    }
    if (cams) {
      const size = renderer.getSize(new T.Vector2()), half = Math.floor(size.x / 2) - 2, high = strip();
      renderer.setScissorTest(true);
      if (below) { // three.js counts from the bottom
        renderer.setViewport(0, high, size.x, size.y - high);
        renderer.setScissor(0, high, size.x, size.y - high);
        renderer.render(scene, camera);
      }
      scene.background = WHITE;
      for (const [cam, x] of [[eye, 0], [hand, size.x - half]] as const) {
        cam.aspect = half / high;
        cam.updateProjectionMatrix();
        renderer.setViewport(x, 0, half, high);
        renderer.setScissor(x, 0, half, high);
        renderer.render(scene, cam);
      }
      renderer.setScissorTest(false);
      renderer.setViewport(0, 0, size.x, size.y);
      scene.background = null;
    } else renderer.render(scene, camera);
    if (!drawn && canvas.width > 1) {
      drawn = true;
      requestAnimationFrame(() => self.postMessage('drawn'));
    }
    if (!cams || below) fit();
    // Struggling for a while: draw it simpler, once.
    slow = step > 60 ? slow + 1 : 0;
    if (slow > 12 && renderer.shadowMap.enabled) {
      renderer.shadowMap.enabled = sun.castShadow = false;
      renderer.setPixelRatio(1);
      dirty = true;
    }
  };

  return (msg: ToScene) => {
    dirty = true;
    if (msg.type === 'size') {
      renderer.setSize(msg.w, msg.h, false);
      Object.assign(wide, { w: msg.w, h: msg.h });
      shape();
    } else if (msg.type === 'run') {
      before = performance.now();
      renderer.setAnimationLoop(msg.on ? frame : null);
    } else if (msg.type === 'only') {
      for (const r of ROLES) arms[r].root.visible = r === msg.role;
    } else if (msg.type === 'leader') {
      if (arms.leader.root.visible === msg.on) return;
      arms.leader.root.visible = msg.on;
      arms.leader.root.position.set(0, msg.on ? BESIDE : 0, 0);
      view('start');
    } else if (msg.type === 'turn') {
      around -= msg.dx * 0.008;
      up = Math.min(1.45, Math.max(0.03, up + msg.dy * 0.008));
      aim();
    } else if (msg.type === 'view') view(msg.name);
    else if (msg.type === 'pose') {
      for (const m of MOTORS) {
        const j = arms[msg.role].joints[m], v = msg.q[m];
        j.goal = toModel(msg.role, m, v);
        if (!j.seen) {
          j.turn.rotation.z = j.goal; // the first one: no glide from zero
          j.ref = v;
          j.seen = true;
        } else if (Math.abs(v - j.ref) > 0.4) {
          j.ref = v;
          j.movedAt = performance.now();
        }
      }
    } else if (msg.type === 'balls') {
      for (const b of balls) world.remove(b.mesh);
      balls = msg.at.map((p) => {
        const [color, opacity] = BALL[p.state];
        const mesh = new T.Mesh(ballShape, new T.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.5, transparent: opacity < 1, opacity }));
        place(mesh, p);
        if (p.label) mesh.add(sign(p.label));
        world.add(mesh);
        return { mesh, state: p.state };
      });
    } else if (msg.type === 'pad') place(pad, { ...msg.at, z: 0 });
    else if (msg.type === 'show') {
      if (msg.cube !== undefined) cube.visible = msg.cube;
      if (msg.pad !== undefined) pad.visible = msg.pad;
      if (msg.blue !== undefined) (cube.material as T.MeshStandardMaterial).color.set(msg.blue ? 0x1d4ed8 : 0xf59e0b);
    } else if (msg.type === 'plan' || msg.type === 'cloud') {
      const o = msg.type === 'plan' ? plan : cloud;
      o.visible = msg.at.length > 1;
      o.geometry.dispose();
      o.geometry = new T.BufferGeometry().setFromPoints(msg.at.map(place3));
      if (o === plan) plan.computeLineDistances();
    } else if (msg.type === 'cams') {
      cams = msg.on;
      below = msg.on && !!msg.below;
      shape();
    }
    else if (msg.type === 'photo') photo(msg.id);
    else if (msg.type === 'cube') {
      (pad.material as T.MeshStandardMaterial).color.set(msg.good ? 0x22c55e : 0x3b82f6);
      (cube.material as T.MeshStandardMaterial).emissive.set(msg.ready ? 0x15803d : 0);
      const to = 'd' in msg.at ? arms.follower.tip : world;
      if (cube.parent !== to) {
        world.updateMatrixWorld();
        to.attach(cube);
      }
      if ('d' in msg.at) rest.at.set(-msg.at.c, msg.at.s, msg.at.d).divideScalar(100);
      else rest.at.set(PAN_X + msg.at.x / 100, msg.at.y / 100, CUBE / 2);
      // a cube looks the same after a quarter turn: take the nearest one
      const yaw = new T.Quaternion();
      if (!('d' in msg.at)) {
        yaw.setFromAxisAngle(new T.Vector3(0, 0, 1), Math.atan2(msg.at.y, msg.at.x));
        if (msg.jump) cube.quaternion.copy(yaw);
      }
      rest.turn.copy(yaw).multiply(quarter(yaw.clone().invert().multiply(cube.quaternion)));
      if (msg.jump) cube.position.copy(rest.at);
      rest.going = true;
    } else if (msg.type === 'trail') {
      if (msg.mode === 'clear') {
        points = 0;
        line.geometry.setDrawRange(0, 0);
      } else {
        // lift the pen: a new line must not join the old one
        if (msg.mode !== 'off' && trail === 'off') { points = 0; line.geometry.setDrawRange(0, 0); }
        trail = msg.mode;
      }
      last.set(Infinity, 0, 0);
    }
  };
}

let handle: Promise<(msg: ToScene) => void> | null = null;
self.onmessage = (e: MessageEvent<ToScene>) => {
  const msg = e.data;
  if (msg.type === 'start') {
    handle = start(msg);
    handle.catch((err) => { console.warn('3D arm:', err); self.postMessage('failed'); });
  } else handle?.then((h) => h(msg), () => undefined);
};
