import * as THREE from 'three';
import { buildGiftBox, rng } from './ornaments';

/**
 * The big box a sent tree arrives in, and the confetti when it is opened.
 */

type Hooks = {
  onUnwrapped: () => void;
  free: (o: THREE.Object3D) => void;
};

const SHAKE = 0.6; // seconds a box rattles before the lid goes
const BIG = { w: 1.75, h: 1.85 };
const CONFETTI = 260;
const COLORS = ['#a01438', '#e3bf74', '#f6efe2', '#e58d95', '#3f7d59'];

/** Springy 0 to 1, overshooting a touch. */
const spring = (t: number) => (t <= 0 ? 0 : t > 1.1 ? 1 : 1 - Math.exp(-6 * t) * Math.cos(10 * t));
export class GiftStage {
  root = new THREE.Group();
  /** 0 while the tree is boxed, 1 once it stands on the stage. */
  treeScale = 1;
  wrapped = false;

  private big: { object: THREE.Group; lid: THREE.Group } | null = null;
  private burstAt = -1; // seconds since the big box was tapped, -1 when idle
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

  /** Is the pointer on the box? */
  pick(ray: THREE.Raycaster): boolean {
    return !!this.big && this.wrapped && ray.intersectObject(this.big.object, true).length > 0;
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

    this.tickConfetti(dt, time);
  }
}
