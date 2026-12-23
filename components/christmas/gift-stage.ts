import * as THREE from 'three';
import type { Gift } from '@/lib/christmas-gifts';
import { buildGiftBox, buildOrnament, rng } from './ornaments';

/**
 * Everything on the stage around the tree: the big box a sent tree arrives in,
 * the gift boxes friends leave, and what happens when one is opened.
 */

type Hooks = {
  onUnwrapped: () => void;
  onGiftOut: (id: string) => void;
  free: (o: THREE.Object3D) => void;
};

type Box = {
  id: string;
  surprise?: string;
  root: THREE.Group;
  body: THREE.Group;
  lid: THREE.Group;
  toy: THREE.Group | null;
  size: number;
  height: number;
  age: number; // negative while it waits its turn to drop in
  opened: boolean;
  out: number; // how far the surprise is out of the box, 0 to 1
};

/** [angle, distance, size]: seven bigger boxes by the pot, thirteen small ones in front. */
const SPOTS: [number, number, number][] = [
  ...[-0.5, 0.5, -1, 1, 0, -1.5, 1.5].map((a): [number, number, number] => [a, 1.06, 0.42]),
  ...[-0.25, 0.25, -0.75, 0.75, 0, -1.25, 1.25, -0.5, 0.5, -1, 1, -1.5, 1.5].map((a): [number, number, number] => [a, 1.5, 0.27]),
];
const SHAKE = 0.6; // seconds a box rattles before the lid goes
const BIG = { w: 1.75, h: 1.85 };
const CONFETTI = 260;
const COLORS = ['#a01438', '#e3bf74', '#f6efe2', '#e58d95', '#3f7d59'];

/** Springy 0 to 1, overshooting a touch. */
const spring = (t: number) => (t <= 0 ? 0 : t > 1.1 ? 1 : 1 - Math.exp(-6 * t) * Math.cos(10 * t));
/** Falls from 1 and lands at 0 with one small bounce. */
const drop = (t: number) => (t <= 0 ? 1 : t < 0.4 ? 1 - (t / 0.4) ** 2 : t < 0.65 ? 0.05 * Math.sin(((t - 0.4) / 0.25) * Math.PI) : 0);

export class GiftStage {
  root = new THREE.Group();
  /** 0 while the tree is boxed, 1 once it stands on the stage. */
  treeScale = 1;
  /** 0 with no gifts, 1 when the stage has widened to hold them. */
  spread = 0;
  focus = { zoom: 0, target: new THREE.Vector3(), size: 2 };
  wrapped = false;

  private big: { object: THREE.Group; lid: THREE.Group } | null = null;
  private burstAt = -1; // seconds since the big box was tapped, -1 when idle
  private boxes = new Map<string, Box>();
  private active: string | null = null;
  private activeAge = 0;
  private told = false;
  private confetti: THREE.InstancedMesh;
  private bits: { p: THREE.Vector3; v: THREE.Vector3; r: THREE.Euler; s: number; life: number }[] = [];
  private nextBit = 0;
  private flash: THREE.Sprite;
  private flashLife = 0;
  private rand = rng(77);

  constructor(dot: THREE.Texture, private reducedMotion: boolean, private hooks: Hooks) {
    this.confetti = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(0.05, 0.075),
      new THREE.MeshStandardMaterial({ roughness: 0.5, side: THREE.DoubleSide }),
      CONFETTI,
    );
    this.confetti.frustumCulled = false;
    this.confetti.visible = false;
    for (let i = 0; i < CONFETTI; i++) {
      this.bits.push({ p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), s: 1, life: 0 });
      this.confetti.setColorAt(i, new THREE.Color(COLORS[i % COLORS.length]));
    }
    this.flash = new THREE.Sprite(new THREE.SpriteMaterial({
      map: dot, color: '#ffdc93', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    this.flash.visible = false;
    this.root.add(this.confetti, this.flash);
  }

  // ─── The big box ─────────────────────────────────────────────────────────

  setWrapped(on: boolean, pale: boolean) {
    if (on === this.wrapped || (!on && this.burstAt >= SHAKE)) return;
    this.wrapped = on;
    this.burstAt = -1;
    this.treeScale = on ? 0 : 1;
    this.focus.zoom = 0;
    this.dropBig();
    if (on) {
      this.big = buildGiftBox(pale ? 'burgundy' : 'drops', BIG.w, BIG.h, 3);
      this.big.object.rotation.y = 0.35;
      this.root.add(this.big.object);
    }
  }

  unwrap() {
    if (!this.wrapped || this.burstAt >= 0) return;
    if (this.reducedMotion) {
      this.setWrapped(false, false);
      this.hooks.onUnwrapped();
      return;
    }
    this.burstAt = 0;
  }

  private dropBig() {
    if (!this.big) return;
    for (const o of [this.big.object, this.big.lid]) {
      o.removeFromParent();
      this.hooks.free(o);
    }
    this.big = null;
  }

  // ─── Friends' boxes ──────────────────────────────────────────────────────

  setGifts(list: Gift[], opened: Set<string>) {
    const live = new Set(list.map((g) => g.id));
    this.boxes.forEach((b, id) => {
      if (live.has(id)) return;
      this.root.remove(b.root);
      this.hooks.free(b.root);
      this.boxes.delete(id);
      if (this.active === id) this.active = null;
    });
    let fresh = 0;
    list.slice(0, SPOTS.length).forEach((g, i) => {
      const old = this.boxes.get(g.id);
      if (old) { old.surprise = g.surprise; return; }
      const [a, r, size] = SPOTS[i];
      const jitter = rng(i * 31 + 5);
      const height = size * (0.8 + jitter() * 0.3);
      const { object: body, lid } = buildGiftBox(g.box, size, height);
      const root = new THREE.Group();
      root.position.set(Math.sin(a) * r, 0, Math.cos(a) * r);
      root.rotation.y = a * 0.55 + (jitter() - 0.5) * 0.5;
      root.add(body);
      root.visible = false; // until its turn to drop in
      this.root.add(root);
      const box: Box = {
        id: g.id, surprise: g.surprise, root, body, lid, toy: null, size, height,
        age: this.reducedMotion ? 9 : -0.15 - fresh++ * 0.12, opened: false, out: 0,
      };
      this.boxes.set(g.id, box);
      if (opened.has(g.id) && g.surprise) this.reveal(box);
    });
  }

  /** Lid off, surprise sitting in the box. */
  private reveal(b: Box) {
    b.opened = true;
    b.lid.visible = false;
    if (b.toy) return;
    const { object, centre } = buildOrnament(b.surprise ?? 'white-bear');
    object.position.y = -centre;
    b.toy = new THREE.Group();
    b.toy.add(object);
    b.root.add(b.toy);
    this.poseToy(b, 0);
  }

  private poseToy(b: Box, turn: number) {
    if (!b.toy) return;
    const k = b.out;
    b.toy.scale.setScalar(Math.max(0.001, THREE.MathUtils.lerp(b.size * 1.35, 0.85, k)));
    b.toy.position.y = THREE.MathUtils.lerp(b.height * 1.02, b.height + 0.42, k);
    // Out of the box it faces the person, whichever way the box is turned
    b.toy.rotation.y = -b.root.rotation.y * k + turn;
  }

  open(id: string) {
    const b = this.boxes.get(id);
    if (!b || this.wrapped || this.active === id) return;
    this.active = id;
    this.told = false;
    // Already opened once: skip the rattle, just bring the surprise back out
    this.activeAge = b.opened ? SHAKE : 0;
    b.age = Math.max(b.age, 1);
    this.focus.target.set(b.root.position.x, b.height + 0.28, b.root.position.z);
    this.focus.size = 1.75;
    if (this.reducedMotion) {
      this.reveal(b);
      b.out = 1;
      this.poseToy(b, 0);
      this.focus.zoom = 1;
      this.told = true;
      this.hooks.onGiftOut(id);
    }
  }

  close() { this.active = null; }

  pick(ray: THREE.Raycaster): string | null {
    if (this.big && this.wrapped) return ray.intersectObject(this.big.object, true).length ? 'big' : null;
    if (this.active) return null;
    let best: string | null = null;
    let bestDist = Infinity;
    const c = new THREE.Vector3();
    this.boxes.forEach((b) => {
      c.copy(b.root.position).setY(b.height * (b.opened ? 0.9 : 0.6));
      const miss = ray.ray.distanceToPoint(c) / Math.max(0.3, b.size * 0.75);
      if (miss < 1 && miss < bestDist) { bestDist = miss; best = b.id; }
    });
    return best;
  }

  // ─── Surprise ────────────────────────────────────────────────────────────

  private burst(at: THREE.Vector3, count: number, power: number) {
    for (let i = 0; i < count; i++) {
      const b = this.bits[this.nextBit];
      this.nextBit = (this.nextBit + 1) % CONFETTI;
      const a = this.rand() * Math.PI * 2;
      const out = this.rand() * 0.55;
      b.p.copy(at);
      b.v.set(Math.sin(a) * out, 0.65 + this.rand() * 0.75, Math.cos(a) * out).multiplyScalar(power);
      b.r.set(this.rand() * 6, this.rand() * 6, this.rand() * 6);
      b.s = 0.7 + this.rand() * 0.8;
      b.life = 2.6 + this.rand() * 1.4;
    }
    this.confetti.visible = true;
    this.flash.position.copy(at);
    this.flash.scale.setScalar(power * 0.9);
    this.flash.userData.size = power * 0.9;
    this.flashLife = 1;
  }

  private tickConfetti(dt: number, time: number) {
    if (this.flashLife > 0) {
      this.flashLife = Math.max(0, this.flashLife - dt * 1.5);
      this.flash.visible = this.flashLife > 0;
      (this.flash.material as THREE.SpriteMaterial).opacity = this.flashLife ** 2;
      this.flash.scale.setScalar(this.flash.userData.size * (1.7 - this.flashLife * 0.7));
    }
    if (!this.confetti.visible) return;
    const o = new THREE.Object3D();
    let any = false;
    this.bits.forEach((b, i) => {
      if (b.life > 0) {
        any = true;
        b.life -= dt;
        b.v.y -= 5.2 * dt;
        b.v.multiplyScalar(Math.exp(-dt * 1.25));
        b.v.y = Math.max(b.v.y, -0.95); // paper flutters, it does not plummet
        b.p.addScaledVector(b.v, dt);
        b.p.x += Math.sin(time * 5 + i) * dt * 0.12;
        const flat = b.p.y < 0.012 && Math.hypot(b.p.x, b.p.z) < 1.7;
        if (flat) { b.p.y = 0.012; b.v.set(0, 0, 0); b.r.x = Math.PI / 2; b.r.y = 0; } else { b.r.x += dt * 5; b.r.y += dt * 3.4; }
      }
      o.position.copy(b.p);
      o.rotation.copy(b.r);
      o.scale.setScalar(Math.max(0.0001, b.s * Math.min(1, Math.max(0, b.life) * 2)));
      o.updateMatrix();
      this.confetti.setMatrixAt(i, o.matrix);
    });
    this.confetti.instanceMatrix.needsUpdate = true;
    this.confetti.visible = any;
  }

  /** Lid thrown up and away, `t` seconds after it left. */
  private throwLid(lid: THREE.Group, home: number, t: number, s: number) {
    lid.visible = t < 1;
    lid.position.set(t * 1.1 * s, home + (t * 4.6 - t * t * 3.4) * s, -t * 0.9 * s);
    lid.rotation.set(-t * 3.2, 0, -t * 4.4);
    lid.scale.setScalar(t < 0.6 ? 1 : Math.max(0.001, 1 - (t - 0.6) / 0.4));
  }

  tick(dt: number, time: number) {
    const ease = 1 - Math.exp(-dt * 6);

    if (this.big) {
      const { object, lid } = this.big;
      const home = lid.userData.home ??= lid.position.y;
      if (this.burstAt < 0) {
        // Something inside gives it a nudge every few seconds
        const beat = this.reducedMotion ? 1 : (time % 3.4) / 0.55;
        const k = beat < 1 ? Math.sin(beat * Math.PI) : 0;
        object.rotation.z = Math.sin(time * 34) * 0.022 * k;
        lid.position.y = home + 0.05 * k;
      } else {
        const before = this.burstAt;
        this.burstAt += dt;
        const t = this.burstAt;
        if (t < SHAKE) {
          const k = t / SHAKE;
          object.rotation.z = Math.sin(t * 46) * 0.05 * k;
          object.scale.set(1 + 0.07 * k, 1 - 0.1 * k, 1 + 0.07 * k);
        } else {
          if (before < SHAKE) {
            this.wrapped = false;
            this.burst(new THREE.Vector3(0, BIG.h, 0), CONFETTI, 4.6);
            object.rotation.z = 0;
            object.scale.setScalar(1);
            // The lid flies on its own while the box folds away beneath it
            this.root.attach(lid);
            let i = 0;
            this.boxes.forEach((b) => { b.age = -1.1 - i++ * 0.12; });
            this.hooks.onUnwrapped();
          }
          const p = t - SHAKE;
          this.throwLid(lid, home, p, 1.5);
          const s = Math.max(0, 1 - p / 0.5);
          object.visible = s > 0;
          object.scale.set(0.35 + 0.65 * s, Math.max(0.001, s * s), 0.35 + 0.65 * s);
          this.treeScale = Math.max(0.001, spring(p * 0.85));
          if (p > 1.4) { this.dropBig(); this.treeScale = 1; this.burstAt = -1; }
        }
      }
    }

    const wide = this.boxes.size && !this.wrapped ? 1 : 0;
    this.spread += (wide - this.spread) * (this.reducedMotion ? 1 : ease * 0.6);

    this.boxes.forEach((b) => {
      b.age += dt;
      b.root.visible = !this.wrapped && b.age > 0;
      b.root.position.y = drop(b.age) * 4.8;
      const active = this.active === b.id;
      if (active && !this.reducedMotion) {
        const before = this.activeAge;
        this.activeAge += dt;
        const t = this.activeAge;
        if (t < SHAKE) {
          const k = t / SHAKE;
          b.body.rotation.z = Math.sin(t * 50) * 0.09 * k;
          b.body.scale.set(1 + 0.1 * k, 1 - 0.14 * k, 1 + 0.1 * k);
        } else {
          const p = t - SHAKE;
          if (before < SHAKE) {
            const top = b.root.position.clone().setY(b.height);
            this.reveal(b);
            this.burst(top, 90, 2.3);
          }
          b.body.rotation.z = 0;
          b.body.scale.setScalar(1 + 0.12 * Math.exp(-p * 6) * Math.cos(p * 22));
          b.out = spring(p * 1.1);
          this.poseToy(b, (1 - Math.min(1, p / 0.9)) ** 2 * -Math.PI * 2 + Math.sin(time * 1.7) * 0.14);
          if (b.toy) b.toy.position.y += Math.sin(time * 2.3) * 0.02;
          if (!this.told && p > 0.85) { this.told = true; this.hooks.onGiftOut(b.id); }
        }
      } else if (!active && b.out > 0) {
        b.out = b.out < 0.005 || this.reducedMotion ? 0 : b.out * (1 - ease);
        this.poseToy(b, 0);
      }
      // The lid keeps flying even if the note is closed early
      if (b.opened && b.lid.userData.home !== undefined) {
        const age = (b.lid.userData.age += dt);
        this.throwLid(b.lid, b.lid.userData.home, age, b.size * 1.6);
        if (age > 1) delete b.lid.userData.home;
      } else if (active && !b.opened) {
        b.lid.userData.home ??= b.lid.position.y;
        b.lid.userData.age = 0;
      }
    });

    const want = this.active ? 1 : 0;
    this.focus.zoom += (want - this.focus.zoom) * (this.reducedMotion ? 1 : ease * 0.75);
    if (!want && this.focus.zoom < 0.002) this.focus.zoom = 0;
    this.tickConfetti(dt, time);
  }
}
