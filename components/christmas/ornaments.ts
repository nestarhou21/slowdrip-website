import * as THREE from 'three';
import type { RibbonId, WrapId } from '@/lib/christmas-data';

/**
 * Every piece from the picking table, modelled in code. No downloads, and each
 * one hangs from its own origin: y = 0 is the hook, the piece hangs below it,
 * +z faces the customer.
 */

const C = {
  burgundy: '#760c28',
  burgundyDark: '#45061a',
  white: '#f3f0ea',
  brown: '#5c2915',
  pink: '#e58d95',
  champagne: '#d2c2a4',
  gold: '#efcf86',
  silver: '#eceff3',
  red: '#c4142c',
};

// Deterministic noise so a piece looks the same every time it is made.
export function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ─── Materials and textures (shared, built once) ───────────────────────────

const cache = new Map<string, unknown>();
function once<T>(key: string, make: () => T): T {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key) as T;
}

/** Frees everything shared between pieces. Call when the scene goes away. */
export function disposeShared() {
  cache.forEach((v) => (v as { dispose?: () => void }).dispose?.());
  cache.clear();
}

function canvasTexture(
  w: number,
  h: number,
  draw: (g: CanvasRenderingContext2D) => void,
  color = true,
) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const metal = (color: string, roughness = 0.28) =>
  once(`metal${color}${roughness}`, () => new THREE.MeshStandardMaterial({ color, metalness: 0.9, roughness }));

const matte = (color: string, roughness = 0.75) =>
  once(`matte${color}${roughness}`, () => new THREE.MeshStandardMaterial({ color, roughness }));

const velvet = (color: string) =>
  once(`velvet${color}`, () => new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.85,
    sheen: 1,
    sheenRoughness: 0.45,
    sheenColor: new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.35),
    side: THREE.DoubleSide,
  }));

type Finish = 'plain' | 'wave' | 'gold' | 'swirl' | 'gloss' | 'glitter';

function ballMaterial(color: string, finish: Finish) {
  return once(`ball${color}${finish}`, () => {
    if (finish === 'gloss') {
      return new THREE.MeshPhysicalMaterial({ color, metalness: 0.55, roughness: 0.16, clearcoat: 1 });
    }
    const W = 1024;
    const H = 512;
    const rand = rng(7);
    if (finish === 'glitter') {
      const map = canvasTexture(W, H, (g) => {
        g.fillStyle = color;
        g.fillRect(0, 0, W, H);
        for (let i = 0; i < 9000; i++) {
          g.fillStyle = ['#fffaf0', '#b2935d', '#e9d7b0', '#8d7142'][Math.floor(rand() * 4)];
          const s = 2 + rand() * 5;
          g.fillRect(rand() * W, rand() * H, s, s);
        }
      });
      return new THREE.MeshStandardMaterial({ map, metalness: 0.55, roughness: 0.38 });
    }

    const lineY = (row: number, x: number, rows: number) =>
      ((row + 0.5) / rows) * H + Math.sin((x / W) * Math.PI * 12 + row * 0.9) * 9;

    const bump = canvasTexture(W, H, (g) => {
      g.fillStyle = '#888';
      g.fillRect(0, 0, W, H);
      for (let i = 0; i < 14000; i++) {
        g.fillStyle = rand() > 0.5 ? '#999' : '#777';
        g.fillRect(rand() * W, rand() * H, 2, 2);
      }
      if (finish === 'wave') {
        g.lineWidth = 13;
        g.strokeStyle = '#111';
        g.filter = 'blur(4px)';
        for (let r = 0; r < 13; r++) {
          g.beginPath();
          for (let x = -8; x <= W + 8; x += 8) g.lineTo(x, lineY(r, x, 13));
          g.stroke();
        }
      }
    }, false);

    const map = canvasTexture(W, H, (g) => {
      g.fillStyle = color;
      g.fillRect(0, 0, W, H);
      const light = new THREE.Color(color).lerp(new THREE.Color('#fff'), 0.3).getStyle();
      for (let i = 0; i < 1600; i++) {
        g.globalAlpha = rand() * 0.5;
        g.fillStyle = light;
        g.fillRect(rand() * W, rand() * H, 2, 2);
      }
      g.globalAlpha = 1;
      if (finish === 'wave') {
        g.lineWidth = 10;
        g.globalAlpha = 0.38;
        g.strokeStyle = new THREE.Color(color).multiplyScalar(0.3).getStyle();
        for (let r = 0; r < 13; r++) {
          g.beginPath();
          for (let x = -8; x <= W + 8; x += 8) g.lineTo(x, lineY(r, x, 13));
          g.stroke();
        }
      }
      if (finish === 'gold') {
        g.lineWidth = 7;
        g.strokeStyle = '#e8c368';
        for (let r = 1; r < 8; r++) {
          g.beginPath();
          for (let x = -8; x <= W + 8; x += 8) {
            g.lineTo(x, (r / 8) * H + Math.sin((x / W) * Math.PI * 4 + r * 0.35) * 26);
          }
          g.stroke();
        }
      }
      if (finish === 'swirl') {
        g.lineWidth = 7;
        g.strokeStyle = '#e8c368';
        for (let k = 0; k < 6; k++) {
          const cx = ((k + 0.5) / 6) * W;
          for (const s of [30, 62, 94]) {
            g.beginPath();
            g.ellipse(cx, H * 0.5, s * 0.8, s * 1.9, k % 2 ? 0.25 : -0.25, 0, Math.PI * 2);
            g.stroke();
          }
        }
      }
    });
    return new THREE.MeshPhysicalMaterial({
      map,
      bumpMap: bump,
      bumpScale: finish === 'wave' ? 5 : 1.2,
      roughness: 0.8,
      sheen: 0.9,
      sheenRoughness: 0.4,
      sheenColor: new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.4),
    });
  });
}

// ─── Small helpers ─────────────────────────────────────────────────────────

function mesh(
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  pos: [number, number, number] = [0, 0, 0],
  rot: [number, number, number] = [0, 0, 0],
  scale: [number, number, number] | number = 1,
) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...pos);
  m.rotation.set(...rot);
  if (typeof scale === 'number') m.scale.setScalar(scale);
  else m.scale.set(...scale);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

const sphere = (r: number, seg = 24) =>
  once(`sph${r}${seg}`, () => new THREE.SphereGeometry(r, seg, Math.round(seg * 0.7)));

function group(...children: THREE.Object3D[]) {
  const g = new THREE.Group();
  g.add(...children);
  return g;
}

/** Thread loop ending at y = 0. */
function loop(color: string, len = 0.12) {
  return mesh(
    new THREE.TorusGeometry(len * 0.5, 0.0065, 6, 20),
    metal(color, 0.45),
    [0, -len * 0.55, 0],
    [0, Math.PI / 4, 0],
    [0.45, 1.05, 0.45],
  );
}

/** A strip of ribbon swept along `path`, wide in `y`, so bows catch the light like cloth. */
function ribbon(
  rows: number,
  cols: number,
  at: (t: number, v: number) => [number, number, number],
) {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= rows; i++) {
    for (let j = 0; j <= cols; j++) {
      pos.push(...at(i / rows, (j / cols) * 2 - 1));
      uv.push(i / rows, j / cols);
    }
  }
  const w = cols + 1;
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      const k = i * w + j;
      idx.push(k, k + 1, k + w, k + 1, k + w + 1, k + w);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Red and white check, for the bows on the velvet bells. */
const gingham = () => once('gingham', () => new THREE.MeshStandardMaterial({
  roughness: 0.9,
  side: THREE.DoubleSide,
  map: canvasTexture(256, 64, (c) => {
    c.fillStyle = '#fbf3f0';
    c.fillRect(0, 0, 256, 64);
    c.fillStyle = 'rgba(196, 20, 44, 0.62)';
    for (let x = 0; x < 256; x += 32) c.fillRect(x, 0, 16, 64);
    for (let y = 0; y < 64; y += 32) c.fillRect(0, y, 256, 16);
  }),
}));

/** Two puffed loops, a knot and two tails. `s` is half the bow's width. */
function bow(mat: THREE.Material, s: number, tails = 1, tailLen = 1) {
  const g = new THREE.Group();
  for (const side of [-1, 1]) {
    g.add(mesh(ribbon(28, 8, (t, v) => {
      const th = t * Math.PI * 2;
      const out = (1 - Math.cos(th)) / 2;
      const width = s * (0.16 + 0.34 * Math.pow(out, 0.8));
      const pleat = Math.cos(v * Math.PI * 2.5) * 0.05 * s * (1 - out);
      return [
        side * s * out * (1 - 0.16 * v ** 4 * out),
        v * width * (1 - 0.1 * out ** 6) + s * 0.1 * out,
        Math.sin(th) * s * 0.24 + pleat + s * 0.05,
      ];
    }), mat));
    if (tails) {
      g.add(mesh(ribbon(20, 4, (t, v) => {
        const len = s * 1.15 * tailLen;
        const notch = t > 0.9 ? (Math.abs(v) - 0.5) * s * 0.18 * ((t - 0.9) / 0.1) : 0;
        return [
          side * s * (0.06 + 0.42 * t) + v * s * (0.1 + 0.09 * t),
          -t * len - notch,
          s * (0.06 + 0.07 * Math.sin(t * Math.PI * 1.6)),
        ];
      }), mat));
    }
  }
  g.add(mesh(sphere(1), mat, [0, 0, s * 0.1], [0, 0, 0], [s * 0.17, s * 0.2, s * 0.17]));
  return g;
}

// ─── Balls ─────────────────────────────────────────────────────────────────

function ball(r: number, color: string, finish: Finish, trim = C.gold) {
  const cap = r * 0.2;
  const top = -0.1;
  const g = group(
    loop(trim),
    mesh(new THREE.CylinderGeometry(cap, cap * 1.05, cap * 1.1, 16), metal(trim), [0, top - cap * 0.4, 0]),
    mesh(sphere(r, 40), ballMaterial(color, finish), [0, top - cap * 0.8 - r, 0], [0.12, 0.4, 0.06]),
  );
  return g;
}

// ─── Charms ────────────────────────────────────────────────────────────────

function starShape(outer: number, inner: number) {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? inner : outer;
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    pts.push(new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r));
  }
  return pts;
}

function bell() {
  const profile = [
    [0.03, 0], [0.065, -0.02], [0.08, -0.08], [0.095, -0.17], [0.13, -0.26], [0.19, -0.33], [0.185, -0.345], [0, -0.33],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const lines = [-0.1, -0.18, -0.26].map((y, i) =>
    mesh(new THREE.TorusGeometry([0.084, 0.1, 0.132][i], 0.006, 6, 32), velvet(C.burgundyDark), [0, y - 0.1, 0], [Math.PI / 2, 0, 0]));
  const b = bow(gingham(), 0.13, 1, 0.6);
  b.position.set(0, -0.1, 0.07);
  return group(
    loop(C.gold),
    mesh(new THREE.LatheGeometry(profile, 36), velvet('#850f2d'), [0, -0.1, 0]),
    mesh(sphere(0.04), metal(C.gold), [0, -0.455, 0]),
    ...lines,
    b,
  );
}

function velvetStar() {
  const shape = new THREE.Shape(starShape(0.2, 0.098));
  shape.holes.push(new THREE.Path(starShape(0.115, 0.055).reverse()));
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.035, bevelEnabled: true, bevelSize: 0.014, bevelThickness: 0.014, bevelSegments: 3,
  });
  const b = bow(metal(C.gold, 0.45), 0.085, 0);
  b.position.set(0, -0.09, 0.05);
  return group(loop(C.gold), mesh(geo, velvet('#850f2d'), [0, -0.29, -0.015]), b);
}

function silverStar() {
  const pts = starShape(0.21, 0.084);
  const pos: number[] = [];
  for (let i = 0; i < 10; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % 10];
    pos.push(0, 0, 0.065, p.x, p.y, 0, q.x, q.y, 0);
    pos.push(0, 0, -0.065, q.x, q.y, 0, p.x, p.y, 0);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  return group(loop(C.silver), mesh(geo, metal('#dfe4ea', 0.32), [0, -0.29, 0.02]));
}

function boot() {
  const s = new THREE.Shape();
  s.moveTo(-0.075, 0.13);
  s.lineTo(-0.085, -0.15);
  s.lineTo(0.17, -0.15);
  s.quadraticCurveTo(0.2, -0.045, 0.1, -0.03);
  s.quadraticCurveTo(0.07, -0.02, 0.07, 0.03);
  s.lineTo(0.07, 0.13);
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.07, bevelEnabled: true, bevelSize: 0.022, bevelThickness: 0.03, bevelSegments: 5, curveSegments: 14,
  });
  const cuff = mesh(new THREE.CapsuleGeometry(0.045, 0.13, 6, 16), matte('#ffffff', 0.95), [0, -0.11, 0.035], [0, 0, Math.PI / 2], [1, 1, 1.4]);
  const b = bow(matte('#ffffff', 0.6), 0.07, 0);
  b.position.set(0, -0.22, 0.125);
  return group(
    loop(C.silver),
    mesh(geo, once('boot', () => new THREE.MeshPhysicalMaterial({ color: '#eceef0', metalness: 0.2, roughness: 0.3, clearcoat: 0.6 })), [0, -0.255, 0]),
    mesh(new THREE.BoxGeometry(0.3, 0.025, 0.14), matte('#ffffff', 0.9), [0.045, -0.435, 0.035]),
    cuff,
    b,
  );
}

function candyCane() {
  const pts = [new THREE.Vector3(-0.07, -0.5, 0), new THREE.Vector3(-0.07, -0.36, 0), new THREE.Vector3(-0.07, -0.2, 0)];
  for (let i = 1; i <= 7; i++) {
    const a = Math.PI - (i / 7) * Math.PI * 1.08;
    pts.push(new THREE.Vector3(0.015 + Math.cos(a) * 0.085, -0.17 + Math.sin(a) * 0.085, 0));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const mat = once('cane', () => {
    const map = canvasTexture(256, 64, (g) => {
      g.fillStyle = '#fffdf9';
      g.fillRect(0, 0, 256, 64);
      g.fillStyle = C.red;
      for (let i = -1; i < 9; i++) {
        g.beginPath();
        g.moveTo(i * 32, 0);
        g.lineTo(i * 32 + 16, 0);
        g.lineTo(i * 32 + 48, 64);
        g.lineTo(i * 32 + 32, 64);
        g.fill();
      }
    });
    return new THREE.MeshPhysicalMaterial({ map, roughness: 0.25, clearcoat: 0.8 });
  });
  const end = pts[pts.length - 1];
  return group(
    mesh(new THREE.TubeGeometry(curve, 60, 0.028, 12), mat),
    mesh(sphere(0.028, 12), matte('#fffdf9', 0.3), [-0.07, -0.5, 0]),
    mesh(sphere(0.028, 12), matte(C.red, 0.3), [end.x, end.y, end.z]),
  );
}

function donut() {
  const R = 0.125;
  const r = 0.075;
  const y = -0.31;
  const rand = rng(21);
  const mat = once('donut', () => {
    const map = canvasTexture(512, 64, (g) => {
      // u runs around the ring, so half white icing, half blue
      g.fillStyle = '#2f9fc4';
      g.fillRect(0, 0, 512, 64);
      g.fillStyle = '#fbfaf7';
      g.fillRect(20, 0, 250, 64);
    });
    return new THREE.MeshPhysicalMaterial({ map, roughness: 0.3, clearcoat: 0.7 });
  });
  const sprinkles = new THREE.InstancedMesh(
    new THREE.CapsuleGeometry(0.0065, 0.018, 3, 6),
    once('sprinkle', () => new THREE.MeshStandardMaterial({ roughness: 0.4 })),
    90,
  );
  const o = new THREE.Object3D();
  const colors = ['#ef4f7d', '#f4b63f', '#ffffff', '#7a54c7', '#e8372c', '#ffd9ec'];
  for (let i = 0; i < 90; i++) {
    const a = Math.PI + rand() * Math.PI * 1.25;
    const b = (rand() - 0.5) * 2;
    o.position.set(Math.cos(a) * (R + Math.sin(b) * r), y + Math.sin(a) * (R + Math.sin(b) * r), Math.cos(b) * r);
    o.rotation.set(rand() * 3, rand() * 3, rand() * 3);
    o.updateMatrix();
    sprinkles.setMatrixAt(i, o.matrix);
    sprinkles.setColorAt(i, new THREE.Color(colors[i % colors.length]));
  }
  return group(
    loop(C.silver),
    mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.04, 14), metal(C.silver), [0, -0.12, 0]),
    mesh(new THREE.TorusGeometry(R, r, 20, 48), mat, [0, y, 0]),
    sprinkles,
  );
}

function acorn() {
  const body = [[0, -0.45], [0.012, -0.435], [0.04, -0.415], [0.075, -0.375], [0.1, -0.32], [0.115, -0.26], [0.118, -0.2], [0.1, -0.18]]
    .map(([x, y]) => new THREE.Vector2(x, y));
  const geo = new THREE.LatheGeometry(body, 48);
  // Ribs down the nut
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i));
    const k = 1 + 0.05 * Math.cos(a * 16);
    p.setX(i, p.getX(i) * k);
    p.setZ(i, p.getZ(i) * k);
  }
  geo.computeVertexNormals();
  return group(
    loop(C.gold),
    mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.05, 10), metal(C.gold), [0, -0.095, 0]),
    mesh(new THREE.SphereGeometry(0.135, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.55), ballMaterial(C.champagne, 'glitter'), [0, -0.225, 0], [0, 0, 0], [1, 0.85, 1]),
    mesh(geo, metal('#d9c7a4', 0.4)),
  );
}

function reindeer() {
  const pearl = ballMaterial('#e3d3b6', 'gloss');
  const glitter = ballMaterial(C.champagne, 'glitter');
  const g = group(
    loop(C.gold),
    mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.045, 14), metal(C.gold), [0, -0.115, 0]),
    mesh(sphere(0.12, 32), pearl, [0, -0.24, 0]),
    mesh(sphere(0.165, 32), pearl, [0, -0.36, 0.01]),
    mesh(sphere(0.055), glitter, [0, -0.345, 0.17]),
    mesh(new THREE.TorusGeometry(0.095, 0.007, 6, 24, Math.PI * 0.8), glitter, [0, -0.385, 0.135], [0.35, 0, Math.PI * 1.1]),
  );
  for (const s of [-1, 1]) {
    g.add(
      mesh(sphere(0.034, 16), matte('#ffffff', 0.25), [s * 0.04, -0.235, 0.11]),
      mesh(sphere(0.016, 12), matte('#141414', 0.2), [s * 0.036, -0.238, 0.14]),
      mesh(sphere(0.06, 16), pearl, [s * 0.155, -0.2, 0], [0, 0, s * 0.45], [1, 0.42, 0.35]),
    );
    const main = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 0.05, -0.14, 0), new THREE.Vector3(s * 0.1, -0.05, 0), new THREE.Vector3(s * 0.12, 0.05, 0),
    ]);
    const branch = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 0.1, -0.05, 0), new THREE.Vector3(s * 0.155, -0.02, 0.01), new THREE.Vector3(s * 0.18, 0.04, 0.01),
    ]);
    g.add(mesh(new THREE.TubeGeometry(main, 12, 0.014, 8), glitter), mesh(new THREE.TubeGeometry(branch, 10, 0.012, 8), glitter));
  }
  return g;
}

function berries() {
  const rand = rng(5);
  const berry = once('berry', () => new THREE.MeshPhysicalMaterial({ color: '#c8101f', roughness: 0.22, clearcoat: 1 }));
  const stem = matte('#4a2f1f');
  const g = new THREE.Group();
  for (let i = 0; i < 17; i++) {
    const a = i * 2.4;
    const r = 0.035 + 0.032 * Math.sqrt(i);
    const x = Math.cos(a) * r;
    const y = -0.2 + Math.sin(a) * r * 1.15;
    const z = 0.05 + rand() * 0.07 - r * 0.25;
    g.add(mesh(sphere(0.037, 18), berry, [x, y, z]));
    const c = new THREE.LineCurve3(new THREE.Vector3(0.02, -0.26, 0), new THREE.Vector3(x, y, z));
    g.add(mesh(new THREE.TubeGeometry(c, 2, 0.005, 5), stem));
  }
  g.add(mesh(new THREE.CylinderGeometry(0.008, 0.01, 0.2, 6), stem, [0.05, -0.4, 0], [0, 0, 0.25]));
  return g;
}

function pineCone() {
  const n = 130;
  const scale = new THREE.SphereGeometry(0.036, 10, 6);
  scale.scale(1, 0.32, 0.95);
  scale.translate(0, 0, 0.018);
  const inst = new THREE.InstancedMesh(scale, once('cone', () => new THREE.MeshStandardMaterial({ roughness: 0.7 })), n);
  const o = new THREE.Object3D();
  const tip = new THREE.Color('#86603c');
  const base = new THREE.Color('#321d10');
  const rand = rng(3);
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const a = i * 2.39996;
    const r = 0.09 * Math.pow(Math.sin(Math.PI * (0.13 + t * 0.8)), 0.8);
    o.position.set(Math.sin(a) * r, -0.11 - t * 0.34, Math.cos(a) * r);
    o.rotation.set(0.55 - t * 0.9, a, 0, 'YXZ');
    o.scale.setScalar(0.72 + 0.45 * Math.sin(Math.PI * t));
    o.updateMatrix();
    inst.setMatrixAt(i, o.matrix);
    inst.setColorAt(i, base.clone().lerp(tip, 0.25 + rand() * 0.75));
  }
  inst.castShadow = inst.receiveShadow = true;
  return group(
    loop(C.gold),
    mesh(sphere(0.1, 16), matte('#2f190d'), [0, -0.28, 0], [0, 0, 0], [0.78, 1.6, 0.78]),
    inst,
  );
}

// ─── Friends ───────────────────────────────────────────────────────────────

type Blob = { p: [number, number, number]; r: [number, number, number]; c?: string; fur?: number };
type Friend = {
  fur: string;
  pad: string;
  ears: 'bear' | 'bunny' | 'puppy' | 'deer';
  neck: { kind: 'bow' | 'scarf' | 'plaid'; a: string; b?: string };
  extra?: 'goggles' | 'santa' | 'snowflake';
  nose?: string;
};

/** Fluff: thousands of tiny tufts standing on the body, all lit as if they were the skin. */
function fluff(blobs: Blob[], fur: string) {
  const density = 5200;
  const inside = (x: number, y: number, z: number, skip: number) =>
    blobs.some((b, i) => i !== skip &&
      ((x - b.p[0]) / b.r[0]) ** 2 + ((y - b.p[1]) / b.r[1]) ** 2 + ((z - b.p[2]) / b.r[2]) ** 2 < 0.86);
  const tuft = once('tuft', () => {
    const g = new THREE.ConeGeometry(0.0085, 0.05, 4, 1, true);
    g.translate(0, 0.016, 0);
    const n = g.attributes.normal;
    for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
    return g;
  });
  const rand = rng(11);
  const mats: THREE.Matrix4[] = [];
  const cols: THREE.Color[] = [];
  const o = new THREE.Object3D();
  const n = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  blobs.forEach((b, bi) => {
    const area = (b.r[0] * b.r[1] + b.r[1] * b.r[2] + b.r[0] * b.r[2]) / 3;
    const count = Math.round(density * area * 4 * Math.PI);
    for (let i = 0; i < count; i++) {
      const y = 1 - (2 * (i + 0.5)) / count;
      const s = Math.sqrt(1 - y * y);
      const a = i * 2.39996;
      n.set(Math.cos(a) * s, y, Math.sin(a) * s);
      o.position.set(b.p[0] + n.x * b.r[0], b.p[1] + n.y * b.r[1], b.p[2] + n.z * b.r[2]);
      if (inside(o.position.x, o.position.y, o.position.z, bi)) continue;
      n.set(n.x / b.r[0], n.y / b.r[1], n.z / b.r[2]).normalize();
      n.x += (rand() - 0.5) * 0.7;
      n.y += (rand() - 0.5) * 0.7 - 0.15;
      n.z += (rand() - 0.5) * 0.7;
      o.quaternion.setFromUnitVectors(up, n.normalize());
      o.scale.setScalar((b.fur ?? 1) * (0.7 + rand() * 0.6));
      o.updateMatrix();
      mats.push(o.matrix.clone());
      cols.push(new THREE.Color(b.c ?? fur).multiplyScalar(0.88 + rand() * 0.14));
    }
  });
  const inst = new THREE.InstancedMesh(tuft, once('fur', () => new THREE.MeshStandardMaterial({ roughness: 1, side: THREE.DoubleSide })), mats.length);
  mats.forEach((m, i) => { inst.setMatrixAt(i, m); inst.setColorAt(i, cols[i]); });
  inst.castShadow = true;
  inst.receiveShadow = true;
  return inst;
}

function friend(f: Friend) {
  const g = new THREE.Group();
  // y = 0 hook, head just below, feet at about -0.72
  const head: Blob = { p: [0, -0.2, 0.02], r: [0.165, 0.15, 0.145] };
  const blobs: Blob[] = [
    head,
    { p: [0, -0.49, 0], r: [0.175, 0.185, 0.145] },
    { p: [-0.175, -0.43, 0.045], r: [0.062, 0.095, 0.062] },
    { p: [0.175, -0.43, 0.045], r: [0.062, 0.095, 0.062] },
    { p: [-0.1, -0.645, 0.085], r: [0.076, 0.07, 0.092] },
    { p: [0.1, -0.645, 0.085], r: [0.076, 0.07, 0.092] },
  ];
  const black = '#1c1a1c';
  for (const s of [-1, 1]) {
    if (f.ears === 'bear') blobs.push({ p: [s * 0.125, -0.075, 0], r: [0.057, 0.057, 0.036], fur: 0.8 });
    if (f.ears === 'bunny') blobs.push({ p: [s * 0.075, 0.045, -0.01], r: [0.045, 0.145, 0.032], fur: 0.8 });
    if (f.ears === 'puppy') blobs.push({ p: [s * 0.185, -0.15, 0], r: [0.05, 0.105, 0.045], c: black, fur: 0.7 });
    if (f.ears === 'deer') blobs.push({ p: [s * 0.185, -0.125, 0], r: [0.068, 0.034, 0.03], fur: 0.8 });
  }
  g.add(...blobs.map((b) => mesh(sphere(1), matte(b.c ?? f.fur, 1), b.p, [0, 0, 0], b.r)), fluff(blobs, f.fur));

  // Inner ears, paws, muzzle
  const pad = matte(f.pad, 0.95);
  for (const s of [-1, 1]) {
    if (f.ears === 'bear') g.add(mesh(sphere(1), pad, [s * 0.125, -0.078, 0.034], [0, 0, 0], [0.033, 0.033, 0.018]));
    if (f.ears === 'bunny') g.add(mesh(sphere(1), pad, [s * 0.075, 0.045, 0.022], [0, 0, 0], [0.024, 0.105, 0.018]));
    g.add(mesh(sphere(1), pad, [s * 0.1, -0.645, 0.17], [0, 0, 0], [0.043, 0.043, 0.022]));
    g.add(mesh(sphere(0.021, 14), matte('#17120f', 0.15), [s * 0.062, -0.175, 0.166]));
    g.add(mesh(sphere(0.006, 8), matte('#ffffff', 0.2), [s * 0.062 - 0.007, -0.167, 0.186]));
    if (f.ears === 'deer') {
      const antler = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.055, -0.07, 0), new THREE.Vector3(s * 0.085, 0.01, 0), new THREE.Vector3(s * 0.135, 0.07, 0),
      ]);
      const tine = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.085, 0.01, 0), new THREE.Vector3(s * 0.07, 0.05, 0), new THREE.Vector3(s * 0.05, 0.075, 0),
      ]);
      g.add(
        mesh(new THREE.TubeGeometry(antler, 12, 0.014, 8), matte('#efe2cb', 0.9)),
        mesh(new THREE.TubeGeometry(tine, 8, 0.012, 8), matte('#efe2cb', 0.9)),
      );
    }
  }
  g.add(
    mesh(sphere(1), pad, [0, -0.233, 0.145], [0, 0, 0], [0.066, 0.05, 0.042]),
    mesh(sphere(1), matte(f.nose ?? '#17120f', 0.25), [0, -0.213, 0.188], [0, 0, 0], [0.023, 0.017, 0.014]),
  );

  // Something round the neck
  if (f.neck.kind === 'bow') {
    const b = bow(velvet(f.neck.a), 0.125, f.neck.b ? 1 : 0, 1.1);
    b.position.set(0, -0.345, 0.15);
    g.add(b);
  } else {
    const mat = once(`scarf${f.neck.a}${f.neck.b}`, () => {
      const map = canvasTexture(256, 32, (c) => {
        for (let i = 0; i < 16; i++) {
          c.fillStyle = i % 2 ? f.neck.a : f.neck.b!;
          c.fillRect(i * 16, 0, 16, 32);
        }
        if (f.neck.kind !== 'plaid') return;
        // Dark tartan: wide bands of both colours, crossed by a second set and a pale thread
        c.fillStyle = f.neck.a;
        c.fillRect(0, 0, 256, 32);
        c.globalAlpha = 0.75;
        c.fillStyle = f.neck.b!;
        for (let x = 0; x < 256; x += 32) c.fillRect(x, 0, 9, 32);
        c.fillRect(0, 11, 256, 9);
        c.globalAlpha = 0.6;
        c.fillStyle = '#ffffff';
        for (let x = 20; x < 256; x += 32) c.fillRect(x, 0, 2, 32);
        c.fillRect(0, 26, 256, 2);
      });
      return new THREE.MeshStandardMaterial({ map, roughness: 1, side: THREE.DoubleSide });
    });
    g.add(mesh(new THREE.TorusGeometry(0.128, 0.036, 12, 40), mat, [0, -0.345, 0.015], [Math.PI / 2 - 0.12, 0, 0], [1.05, 0.95, 1]));
    const tail = ribbon(12, 3, (t, v) => [0.075 + v * 0.038 + t * 0.018, -0.345 - t * 0.2, 0.165 + Math.sin(t * 2.4) * 0.03]);
    const uv: number[] = [];
    for (let i = 0; i <= 12; i++) for (let j = 0; j <= 3; j++) uv.push((i / 12) * 0.55, j / 3);
    tail.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.add(mesh(tail, mat));
  }

  if (f.extra === 'snowflake') {
    const gold = metal(C.gold, 0.4);
    for (let i = 0; i < 3; i++) g.add(mesh(new THREE.BoxGeometry(0.13, 0.016, 0.012), gold, [0, -0.51, 0.205], [0, 0, (i * Math.PI) / 3]));
  }
  if (f.extra === 'goggles') {
    const rubber = matte('#1d1b1d', 0.45);
    g.add(mesh(new THREE.TorusGeometry(0.158, 0.014, 8, 40), rubber, [0, -0.17, 0.012], [Math.PI / 2, 0, 0], [1.04, 1, 1.6]));
    for (const s of [-1, 1]) {
      g.add(
        mesh(new THREE.TorusGeometry(0.052, 0.017, 10, 28), rubber, [s * 0.064, -0.17, 0.178], [0, s * 0.28, 0]),
        mesh(new THREE.TorusGeometry(0.047, 0.006, 8, 28), metal(C.silver), [s * 0.066, -0.17, 0.192], [0, s * 0.28, 0]),
      );
    }
    g.add(mesh(new THREE.BoxGeometry(0.03, 0.014, 0.014), metal(C.silver), [0, -0.17, 0.192]));
  }
  if (f.extra === 'santa') {
    const hat = new THREE.Group();
    const pts = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.015, 0.07, 0), new THREE.Vector3(0.07, 0.11, 0.01), new THREE.Vector3(0.125, 0.085, 0.02)];
    const curve = new THREE.CatmullRomCurve3(pts);
    const geo = new THREE.TubeGeometry(curve, 24, 0.085, 18);
    // Taper the tube into a cone that flops over
    const p = geo.attributes.position;
    for (let i = 0; i <= 24; i++) {
      const c = curve.getPointAt(i / 24);
      const k = 1 - 0.82 * (i / 24);
      for (let j = 0; j <= 18; j++) {
        const q = i * 19 + j;
        p.setXYZ(q, c.x + (p.getX(q) - c.x) * k, c.y + (p.getY(q) - c.y) * k, c.z + (p.getZ(q) - c.z) * k);
      }
    }
    geo.computeVertexNormals();
    const brim: Blob[] = [];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      brim.push({ p: [Math.cos(a) * 0.085, 0, Math.sin(a) * 0.085], r: [0.03, 0.026, 0.03], fur: 0.6 });
    }
    brim.push({ p: [0.13, 0.075, 0.02], r: [0.034, 0.034, 0.034], fur: 0.6 });
    hat.add(
      mesh(geo, velvet(C.red)),
      ...brim.map((b) => mesh(sphere(1), matte('#ffffff', 1), b.p, [0, 0, 0], b.r)),
      fluff(brim, '#ffffff'),
    );
    hat.position.set(0.05, -0.075, 0.01);
    hat.rotation.z = -0.22;
    hat.scale.setScalar(1.25);
    g.add(hat);
  }
  g.add(mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.1, 5), metal(C.gold), [0, -0.03, -0.02]));
  return g;
}

const FRIENDS: Record<string, Friend> = {
  'white-bear': { fur: '#fbf8f3', pad: '#ddd8ce', ears: 'bear', neck: { kind: 'bow', a: '#b3152c' } },
  'white-deer': { fur: '#fbf8f3', pad: '#e8e2d6', ears: 'deer', neck: { kind: 'scarf', a: '#b3152c', b: '#2d6b45' } },
  'yellow-teddy': { fur: '#f8d987', pad: '#efc877', ears: 'bear', neck: { kind: 'bow', a: '#d9976a', b: 'tails' }, extra: 'snowflake' },
  'goggle-puppy': { fur: '#f7f4ee', pad: '#ece7dd', ears: 'puppy', neck: { kind: 'scarf', a: '#1d1b1d', b: '#f4f1ea' }, extra: 'goggles' },
  'santa-puppy': { fur: '#fbf9f5', pad: '#efebe3', ears: 'puppy', neck: { kind: 'scarf', a: '#c4142c', b: '#f7f4ee' }, extra: 'santa' },
  'scarf-bunny': { fur: '#fcf8f6', pad: '#f2b3c8', ears: 'bunny', neck: { kind: 'scarf', a: '#ee9c9f', b: '#fff6f4' }, nose: '#d3839a' },
  'white-bunny': { fur: '#f8f4ea', pad: '#eadfce', ears: 'bunny', neck: { kind: 'bow', a: '#f0e4c8', b: 'tails' }, nose: '#8c6f64' },
  'grey-bear': { fur: '#8d8580', pad: '#655e5a', ears: 'bear', neck: { kind: 'plaid', a: '#252124', b: '#e58ba0' } },
};

// ─── Registry ──────────────────────────────────────────────────────────────

/** `depth` is how far the piece's centre sits off the leaves. */
type Built = { object: THREE.Object3D; depth: number; centre: number; radius: number };

/** `variant` alternates finishes the way the real mixed boxes do. */
export function buildOrnament(id: string, variant = 0): Built {
  const mixed = (a: Finish, b: Finish): Finish => (variant % 2 ? b : a);
  const big = (o: THREE.Object3D, r = 0.225): Built => ({ object: o, depth: r * 0.62, centre: -0.12 - r, radius: r });
  const small = (o: THREE.Object3D): Built => ({ object: o, depth: 0.09, centre: -0.25, radius: 0.15 });
  const charm = (o: THREE.Object3D, depth = 0.09): Built => ({ object: o, depth, centre: -0.28, radius: 0.2 });

  switch (id) {
    case 'big-burgundy': return big(ball(0.225, C.burgundy, mixed('wave', 'plain')));
    case 'big-white': return big(ball(0.225, C.white, mixed('wave', 'plain'), C.silver));
    case 'big-brown': return big(ball(0.225, C.brown, mixed('wave', 'plain')));
    case 'big-pink': return big(ball(0.225, C.pink, mixed('wave', 'plain'), C.silver));
    case 'big-patterned': return big(ball(0.225, C.burgundy, 'swirl'));
    case 'big-gold': return big(ball(0.27, C.burgundy, 'gold'), 0.27);
    case 'small-burgundy': return small(ball(0.135, C.burgundy, mixed('plain', 'wave')));
    case 'small-champagne': return small(ball(0.135, C.champagne, mixed('glitter', 'gloss'), C.silver));
    case 'small-brown': return small(ball(0.135, C.brown, mixed('plain', 'wave')));
    case 'small-pink': return small(ball(0.135, C.pink, mixed('plain', 'wave'), C.silver));
    case 'bell': return charm(bell(), 0.13);
    case 'velvet-star': return charm(velvetStar(), 0.05);
    case 'silver-star': return charm(silverStar(), 0.06);
    case 'boot': return charm(boot(), 0.05);
    case 'candy-cane': return charm(candyCane(), 0.06);
    case 'donut': return charm(donut(), 0.07);
    case 'acorn': return charm(acorn(), 0.09);
    case 'reindeer': return charm(reindeer(), 0.11);
    case 'berries': return charm(berries(), 0.02);
    case 'pine-cone': return charm(pineCone(), 0.08);
    default:
      return { object: friend(FRIENDS[id] ?? FRIENDS['white-bear']), depth: 0.13, centre: -0.4, radius: 0.32 };
  }
}

// ─── Pot, wrap and ribbon ──────────────────────────────────────────────────

export const POT = { height: 1.3, top: 0.68, bottom: 0.54 };
const potRadius = (y: number) => POT.bottom + (POT.top - POT.bottom) * (y / POT.height);

export function buildPot(wrap: WrapId, ribbonId: RibbonId) {
  const g = new THREE.Group();
  const { height: H, top: T, bottom: B } = POT;

  if (wrap === 'burlap') {
    const weave = (color: boolean) => (c: CanvasRenderingContext2D) => {
      const rand = rng(17);
      c.fillStyle = color ? '#a88558' : '#222';
      c.fillRect(0, 0, 256, 256);
      for (let y = 0; y < 32; y++) {
        for (let x = 0; x < 32; x++) {
          const v = 0.78 + rand() * 0.3;
          c.fillStyle = color
            ? `rgb(${216 * v},${180 * v},${130 * v})`
            : `rgb(${200 * v},${200 * v},${200 * v})`;
          if ((x + y) % 2) c.fillRect(x * 8, y * 8 + 1.5, 9, 5);
          else c.fillRect(x * 8 + 1.5, y * 8, 5, 9);
        }
      }
    };
    const mat = once('burlap', () => {
      const map = canvasTexture(256, 256, weave(true));
      const bump = canvasTexture(256, 256, weave(false), false);
      map.repeat.set(5, 2);
      bump.repeat.set(5, 2);
      return new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 3, roughness: 1, side: THREE.DoubleSide });
    });
    g.add(mesh(new THREE.CylinderGeometry(T, B, H, 64, 1, true), mat, [0, H / 2, 0]));
    // Folded cuff with a soft, uneven hem
    const cuff = new THREE.CylinderGeometry(T + 0.045, T + 0.03, 0.17, 96, 2, true);
    const p = cuff.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const a = Math.atan2(p.getZ(i), p.getX(i));
      const wob = Math.sin(a * 9) * 0.008 + Math.sin(a * 23) * 0.006;
      p.setY(i, p.getY(i) + (p.getY(i) < 0 ? wob * 1.6 : wob));
    }
    cuff.computeVertexNormals();
    g.add(mesh(cuff, mat, [0, H - 0.05, 0]));
  } else {
    // Folded paper: flat facets with a zigzag top edge
    const n = 14;
    const pos: number[] = [];
    for (let i = 0; i < n; i++) {
      const at = (k: number) => {
        const a = (k / n) * Math.PI * 2;
        const odd = k % 2 ? 1 : 0;
        const rt = T + (odd ? 0.075 : 0.015);
        const rb = B + (odd ? 0.05 : 0.01);
        const top = H + (odd ? 0.09 : -0.02);
        return {
          t: [Math.sin(a) * rt, top, Math.cos(a) * rt],
          b: [Math.sin(a) * rb, 0, Math.cos(a) * rb],
        };
      };
      const p = at(i);
      const q = at(i + 1);
      pos.push(...p.b, ...q.b, ...p.t, ...q.b, ...q.t, ...p.t);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.computeVertexNormals();
    g.add(mesh(geo, once('paper', () => new THREE.MeshStandardMaterial({ color: '#f7f6f3', roughness: 0.85, side: THREE.DoubleSide }))));
  }
  g.add(mesh(new THREE.CircleGeometry(T - 0.01, 40), matte('#2a1c12', 1), [0, H - 0.1, 0], [-Math.PI / 2, 0, 0]));

  const y = H * 0.56;
  const out = wrap === 'white' ? 0.075 : 0.02;
  const r = potRadius(y) + out;
  if (ribbonId === 'twine') {
    const twine = matte('#ead2a0', 0.95);
    for (const dy of [-0.045, 0.03]) {
      g.add(mesh(new THREE.TorusGeometry(potRadius(y + dy) + out, 0.017, 8, 64), twine, [0, y + dy, 0], [Math.PI / 2, 0, 0]));
    }
    for (const s of [-1, 1]) {
      const lp = [[0, 0], [0.14, 0.1], [0.3, 0.085], [0.32, 0], [0.18, -0.055], [0, 0]]
        .map(([x, yy]) => new THREE.Vector3(s * x, y + yy, r + 0.05 - x * x * 0.55));
      const tail = [[0, 0], [0.08, -0.14], [0.2, -0.36]]
        .map(([x, yy]) => new THREE.Vector3(s * x, y + yy, r + 0.045 + yy * 0.06));
      g.add(
        mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lp), 40, 0.015, 8), twine),
        mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(tail), 20, 0.015, 8), twine),
      );
    }
    const cone = pineCone();
    cone.children[0].visible = false;
    cone.position.set(0, y + 0.18, r + 0.1);
    cone.scale.setScalar(0.85);
    g.add(cone);
  } else {
    const mat = ribbonId === 'velvet'
      ? velvet(C.burgundy)
      : once('sheer', () => new THREE.MeshPhysicalMaterial({
        color: '#ffffff', transparent: true, opacity: 0.72, roughness: 0.5, sheen: 1, sheenColor: new THREE.Color('#fff'), side: THREE.DoubleSide,
      }));
    const w = 0.15;
    g.add(mesh(new THREE.CylinderGeometry(potRadius(y + w / 2) + out, potRadius(y - w / 2) + out, w, 64, 1, true), mat, [0, y, 0]));
    const b = bow(mat, 0.5, 1, 0.95);
    b.position.set(0, y, r + 0.03);
    b.rotation.x = -0.08;
    g.add(b);
  }
  return g;
}

// ─── Postcard ──────────────────────────────────────────────────────────────

export function buildPostcard(to: string, wish: string, gems: boolean) {
  const map = canvasTexture(640, 440, (c) => {
    c.fillStyle = '#fffdf8';
    c.fillRect(0, 0, 640, 440);
    c.strokeStyle = C.burgundy;
    c.lineWidth = 9;
    c.strokeRect(24, 24, 592, 392);
    c.fillStyle = C.burgundy;
    c.font = '700 50px sans-serif';
    c.textBaseline = 'middle';
    if (to) c.fillText(to, 62, 98, 516);
    c.fillStyle = '#5d4a4f';
    if (wish) {
      // Khmer has no spaces between words, so wrap by letter cluster, not by word
      const Seg = typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter(undefined, { granularity: 'word' }) : null;
      const parts = Seg ? Array.from(Seg.segment(wish), (s) => s.segment) : wish.split(/(\s+)/);
      const top = to ? 145 : 62;
      const room = 385 - top;
      const wrap = () => {
        const lines = [''];
        for (const part of parts) {
          const [first, ...rest] = part.split('\n');
          if (lines[lines.length - 1] && c.measureText(lines[lines.length - 1] + first).width > 510) lines.push(first.trimStart());
          else lines[lines.length - 1] += first;
          lines.push(...rest);
        }
        return lines;
      };
      // A longer wish is written smaller, down to a size that still reads as writing
      let size = 38;
      let lines: string[];
      do {
        size -= 2;
        c.font = `${size}px sans-serif`;
        lines = wrap();
      } while (size > 20 && lines.length * size * 1.42 > room);
      const step = size * 1.42;
      const fits = Math.floor(room / step);
      if (lines.length > fits) { lines = lines.slice(0, fits); lines[fits - 1] += '…'; }
      lines.forEach((l, i) => c.fillText(l, 62, top + step * (i + 0.5), 516));
    } else {
      c.globalAlpha = 0.35;
      for (let i = to ? 1 : 0; i < 4; i++) c.fillRect(62, 105 + i * 72, i % 2 ? 420 : 500, 9);
      c.globalAlpha = 1;
    }
    if (gems) {
      const colors = ['#d81f45', '#f3b53b', '#3a9ed0', '#58b368', '#a067d4', '#ef7fb0'];
      const spot = (x: number, y: number, i: number) => {
        c.fillStyle = colors[i % 6];
        c.beginPath(); c.arc(x, y, 15, 0, 7); c.fill();
        c.fillStyle = 'rgba(255,255,255,.75)';
        c.beginPath(); c.arc(x - 5, y - 5, 5, 0, 7); c.fill();
      };
      for (let i = 0; i < 11; i++) { spot(24 + i * 59, 24, i); spot(24 + i * 59, 416, i + 3); }
      for (let i = 1; i < 7; i++) { spot(24, 24 + i * 56, i + 1); spot(616, 24 + i * 56, i + 4); }
    }
  });
  const front = new THREE.MeshStandardMaterial({ map, roughness: 0.8 });
  const edge = matte('#efe8da', 0.9);
  const card = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.316, 0.01), [edge, edge, edge, edge, front, edge]);
  card.position.y = -0.31;
  card.rotation.z = -0.12;
  card.castShadow = card.receiveShadow = true;
  const string = new THREE.CatmullRomCurve3([new THREE.Vector3(-0.03, 0.02, -0.03), new THREE.Vector3(-0.005, -0.07, 0.012), new THREE.Vector3(0.02, -0.17, 0.008)]);
  const g = group(mesh(new THREE.TubeGeometry(string, 12, 0.006, 6), matte('#ead2a0')), card);
  g.userData.dispose = () => { map.dispose(); front.dispose(); };
  return g;
}

// ─── Gift boxes ────────────────────────────────────────────────────────────

/** Papers for the gift boxes. `print` draws one repeat of the pattern, 256 px square. */
const PAPERS: Record<string, { ground: string; ribbon: () => THREE.Material; print?: (c: CanvasRenderingContext2D) => void }> = {
  drops: {
    ground: '#f6efe2',
    ribbon: () => velvet(C.burgundy),
    print: (c) => {
      c.fillStyle = C.burgundy;
      for (const [x, y] of [[64, 60], [192, 188]]) {
        c.beginPath();
        c.moveTo(x, y - 40);
        c.bezierCurveTo(x + 8, y - 14, x + 26, y, x + 26, y + 16);
        c.arc(x, y + 16, 26, 0, Math.PI);
        c.bezierCurveTo(x - 26, y, x - 8, y - 14, x, y - 40);
        c.fill();
      }
    },
  },
  burgundy: {
    ground: C.burgundy,
    ribbon: () => once('goldribbon', () => new THREE.MeshStandardMaterial({ color: '#e3bf74', metalness: 0.45, roughness: 0.38, side: THREE.DoubleSide })),
  },
  pine: {
    ground: '#234f39',
    ribbon: () => once('ivoryribbon', () => new THREE.MeshStandardMaterial({ color: '#faf4e8', roughness: 0.6, side: THREE.DoubleSide })),
    print: (c) => {
      c.fillStyle = '#eef4ee';
      for (const [x, y, r] of [[40, 48, 9], [150, 30, 5], [210, 110, 10], [96, 130, 6], [30, 200, 5], [160, 214, 9]]) {
        c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
      }
    },
  },
  kraft: { ground: '#b98a58', ribbon: gingham },
};

export type GiftBox = { object: THREE.Group; lid: THREE.Group };

/** Stands on y = 0. The lid is its own group, pivoting where it meets the box. */
export function buildGiftBox(id: string, w: number, h: number, repeat = 1): GiftBox {
  const kind = PAPERS[id] ? id : 'drops';
  const { ground, ribbon: ribbonOf, print } = PAPERS[kind];
  const paper = once(`paper${kind}${repeat}`, () => {
    const m = new THREE.MeshStandardMaterial({ color: print ? '#ffffff' : ground, roughness: 0.62 });
    if (print) {
      m.map = canvasTexture(256, 256, (c) => { c.fillStyle = ground; c.fillRect(0, 0, 256, 256); print(c); });
      m.map.repeat.set(repeat, repeat);
    }
    return m;
  });
  const none = once('none', () => new THREE.MeshBasicMaterial({ visible: false }));
  const inside = once('boxinside', () => new THREE.MeshStandardMaterial({ color: '#e9dcc4', roughness: 1, side: THREE.BackSide }));
  const band = ribbonOf();
  const bw = w * 0.15;
  const bodyH = h * 0.8;
  const sides = (m: THREE.Material) => [m, m, none, m, m, m] as unknown as THREE.Material;

  const object = group(
    mesh(new THREE.BoxGeometry(w, bodyH, w), sides(paper), [0, bodyH / 2, 0]),
    mesh(new THREE.BoxGeometry(w * 0.96, bodyH * 0.98, w * 0.96), sides(inside), [0, bodyH / 2 + 0.004, 0]),
  );
  for (const s of [-1, 1]) {
    object.add(
      mesh(new THREE.BoxGeometry(bw, bodyH, w * 0.012), band, [0, bodyH / 2, (s * w) / 2]),
      mesh(new THREE.BoxGeometry(w * 0.012, bodyH, bw), band, [(s * w) / 2, bodyH / 2, 0]),
    );
  }
  const edge = matte(ground, 0.62); // the pattern would stretch on the lid's thin sides
  const lw = w * 1.08;
  const lh = h * 0.22;
  const knot = bow(band, w * 0.4, 0);
  knot.position.set(0, lh + w * 0.1, 0);
  knot.rotation.x = -0.35;
  const lid = group(
    mesh(new THREE.BoxGeometry(lw, lh, lw), [edge, edge, paper, edge, edge, edge] as unknown as THREE.Material, [0, lh / 2, 0]),
    mesh(new THREE.BoxGeometry(bw, lh * 1.03, lw * 1.012), band, [0, lh / 2, 0]),
    mesh(new THREE.BoxGeometry(lw * 1.012, lh * 1.03, bw), band, [0, lh / 2, 0]),
    knot,
  );
  lid.position.y = bodyH - lh * 0.12;
  object.add(lid);
  return { object, lid };
}
