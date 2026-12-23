import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { BACKDROPS, ITEM_BY_ID, type Placed, type TreeState } from '@/lib/christmas-data';
import type { Gift } from '@/lib/christmas-gifts';
import { GiftStage } from './gift-stage';
import { POT, buildGiftBox, buildOrnament, buildPostcard, buildPot, disposeShared, rng } from './ornaments';

const FOLIAGE_Y = POT.height - 0.06;
const FOLIAGE_H = 3.35;
const TAU = Math.PI * 2;

/** Radius of the cypress at height u (0 pot, 1 tip). */
function radiusAt(u: number) {
  const skirt = 0.86 + 0.14 * THREE.MathUtils.smoothstep(u, 0, 0.09);
  return (0.045 + 0.9 * Math.pow(Math.max(0, 1 - u), 0.84)) * skirt;
}

type Node = {
  root: THREE.Group; // sits on the leaves, turned to face outwards
  swing: THREE.Group; // pops in and sways
  id: string;
  u: number;
  a: number;
  depth: number;
  radius: number;
  age: number;
  sway: number;
  leaving: boolean;
};

export type SceneEvents = {
  onSelect: (uid: string | null) => void;
  onMove: (uid: string, u: number, a: number) => void;
  onOpenCard: () => void;
  /** The big box was tapped, and then: it has burst open. */
  onTapWrapped: () => void;
  onUnwrapped: () => void;
  /** A friend's box was tapped, and then: its surprise is out. */
  onTapGift: (id: string) => void;
  onGiftOut: (id: string) => void;
};

const CARD = 'card';
const CARD_SPOT: [number, number] = [0.24, 1.18];

export class TreeScene {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(28, 1, 0.1, 60);
  private tree = new THREE.Group();
  private hull: THREE.Mesh;
  private stage: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  private floorShadow: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private key: THREE.DirectionalLight;
  private pot: THREE.Group | null = null;
  private potKey = '';
  private cardKey = '';
  private lights = new THREE.Group();
  private bulbs!: THREE.InstancedMesh;
  private glow!: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;
  private garland!: THREE.InstancedMesh;
  private snow: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;
  private ring: THREE.Mesh;
  private gifts: GiftStage;
  private nodes = new Map<string, Node>();
  private selected: string | null = null;
  private editing = false;
  private yaw = 0;
  private yawTarget = 0;
  private pitch = 0.1;
  private pitchTarget = 0.1;
  private idle = 1;
  private time = 0;
  private last = 0;
  private raf = 0;
  private visible = true;
  private ray = new THREE.Raycaster();
  private cleanups: (() => void)[] = [];

  constructor(
    private host: HTMLElement,
    private events: SceneEvents,
    private reducedMotion: boolean,
  ) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const el = this.renderer.domElement;
    el.style.cssText = 'display:block;width:100%;height:100%;cursor:grab;touch-action:pan-y';
    el.setAttribute('aria-hidden', 'true');
    host.appendChild(el);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = env.texture;
    this.scene.environmentIntensity = 0.5;
    pmrem.dispose();
    this.cleanups.push(() => env.dispose());

    this.key = new THREE.DirectionalLight('#fff1dc', 2.25);
    this.key.position.set(-3.2, 7, 6);
    this.key.target.position.set(0, 2, 0);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048);
    this.key.shadow.radius = 5;
    this.key.shadow.bias = -0.0006;
    this.key.shadow.normalBias = 0.02;
    Object.assign(this.key.shadow.camera, { left: -2.6, right: 2.6, top: 3.4, bottom: -3, near: 1, far: 16 });
    const rim = new THREE.DirectionalLight('#cfe0ff', 1.1);
    rim.position.set(5, 4, -4);
    this.scene.add(this.key, this.key.target, rim, new THREE.HemisphereLight('#ffffff', '#6a4a3a', 0.75), this.tree);

    this.stage = new THREE.Mesh(
      new THREE.CylinderGeometry(1.4, 1.4, 0.16, 96),
      new THREE.MeshStandardMaterial({ color: '#6b0d27', roughness: 0.95 }),
    );
    this.stage.position.y = -0.08;
    this.stage.receiveShadow = true;
    this.floorShadow = this.makeFloorShadow();
    this.scene.add(this.stage, this.floorShadow);

    this.tree.add(this.makeFoliage(), this.lights);
    this.hull = this.makeHull();
    this.tree.add(this.hull);
    this.makeFairyLights();
    this.makeGarland();
    this.snow = this.makeSnow();
    this.scene.add(this.snow);

    this.ring = new THREE.Mesh(
      new THREE.RingGeometry(0.94, 1, 56),
      new THREE.MeshBasicMaterial({ color: '#fff3d0', transparent: true, opacity: 0.95, depthTest: false }),
    );
    this.ring.renderOrder = 10;
    this.ring.visible = false;
    this.scene.add(this.ring);

    this.gifts = new GiftStage(this.softDot(), this.reducedMotion, {
      onUnwrapped: () => this.events.onUnwrapped(),
      onGiftOut: (id) => this.events.onGiftOut(id),
      free: (o) => this.free(o),
    });
    this.scene.add(this.gifts.root);

    this.bindPointer(el);
    const ro = new ResizeObserver(() => this.resize());
    ro.observe(host);
    const io = new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; });
    io.observe(host);
    this.cleanups.push(() => ro.disconnect(), () => io.disconnect());
    this.resize();
    this.raf = requestAnimationFrame(this.tick);
  }

  // ─── Building the set ────────────────────────────────────────────────────

  private makeFoliage() {
    // One feathery cypress spray: a rib with leaflets, cupped slightly forward.
    const pos: number[] = [];
    const nor: number[] = [];
    const leaf = (x: number, y: number, ang: number, len: number, w: number) => {
      const dx = Math.sin(ang);
      const dy = Math.cos(ang);
      const z = 0.05 * (y / 0.4);
      const tip = [x + dx * len, y + dy * len, z + 0.012];
      const mid = [x + dx * len * 0.5, y + dy * len * 0.5];
      const l = [mid[0] - dy * w, mid[1] + dx * w, z + 0.004];
      const r = [mid[0] + dy * w, mid[1] - dx * w, z + 0.004];
      const b = [x, y, z];
      pos.push(...b, ...r, ...tip, ...b, ...tip, ...l);
      for (const p of [b, r, tip, b, tip, l]) {
        const n = new THREE.Vector3(p[0] * 3.2, 0.35, 1).normalize();
        nor.push(n.x, n.y, n.z);
      }
    };
    for (let i = 0; i < 8; i++) {
      const t = i / 8;
      const len = 0.115 * (1 - t * 0.6) * (i === 0 ? 0.75 : 1);
      const y = 0.03 + t * 0.29;
      leaf(0, y, 0.72, len, 0.0135);
      leaf(0, y, -0.72, len, 0.0135);
    }
    leaf(0, 0.0, 0, 0.4, 0.014);
    const spray = new THREE.BufferGeometry();
    spray.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    spray.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));

    const palette = ['#1d4431', '#2b5c40', '#3a7350', '#4b8558', '#5f9962', '#77ad72'].map((c) => new THREE.Color(c));
    const n = 2300;
    const inst = new THREE.InstancedMesh(
      spray,
      new THREE.MeshStandardMaterial({ roughness: 0.85, side: THREE.DoubleSide }),
      n,
    );
    const rand = rng(42);
    const m = new THREE.Matrix4();
    const X = new THREE.Vector3();
    const Y = new THREE.Vector3();
    const Z = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      const u = 1 - Math.sqrt(1 - (i + 0.5) / n * 0.995); // even cover on a cone
      const a = i * 2.39996 + rand() * 0.5;
      const layer = rand(); // 0 deep in the tree, 1 on the surface
      const r = Math.max(0, radiusAt(u) - 0.17 + layer * 0.13);
      const out = new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
      const side = new THREE.Vector3(out.z, 0, -out.x);
      Y.set(0, 1, 0).addScaledVector(out, 0.42 + rand() * 0.35).addScaledVector(side, (rand() - 0.5) * 0.9).normalize();
      X.crossVectors(Y, out).normalize();
      Z.crossVectors(X, Y).normalize();
      const s = (0.8 + rand() * 0.45) * (1 - u * 0.35);
      m.makeBasis(X, Y, Z).scale(new THREE.Vector3(s, s, s));
      m.setPosition(out.x * r, FOLIAGE_Y + u * FOLIAGE_H - 0.12, out.z * r);
      inst.setMatrixAt(i, m);
      const k = Math.min(5, Math.max(0, layer * 4.2 + rand() * 1.9 - 0.4));
      inst.setColorAt(i, palette[Math.floor(k)].clone().lerp(palette[Math.min(5, Math.floor(k) + 1)], k % 1));
    }
    inst.castShadow = true;
    inst.receiveShadow = true;
    inst.frustumCulled = false;

    const core: THREE.Vector2[] = [];
    for (let i = 0; i <= 16; i++) core.push(new THREE.Vector2(Math.max(0, radiusAt(i / 16) - 0.17), FOLIAGE_Y + (i / 16) * FOLIAGE_H));
    const inner = new THREE.Mesh(
      new THREE.LatheGeometry(core, 40),
      new THREE.MeshStandardMaterial({ color: '#143323', roughness: 1, side: THREE.DoubleSide }),
    );
    const g = new THREE.Group();
    g.add(inst, inner);
    return g;
  }

  /** Invisible cone the pointer slides pieces across. */
  private makeHull() {
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i <= 24; i++) pts.push(new THREE.Vector2(radiusAt(i / 24), FOLIAGE_Y + (i / 24) * FOLIAGE_H));
    const hull = new THREE.Mesh(new THREE.LatheGeometry(pts, 48), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    hull.visible = false;
    return hull;
  }

  private softDot() {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d')!;
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.25, 'rgba(255,255,255,.5)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c);
    this.cleanups.push(() => t.dispose());
    return t;
  }

  private makeFloorShadow() {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(6.4, 6.4),
      new THREE.MeshBasicMaterial({ map: this.softDot(), color: '#000', transparent: true, opacity: 0.55, depthWrite: false }),
    );
    m.rotation.x = -Math.PI / 2;
    m.position.y = -0.17;
    return m;
  }

  private helix(turns: number, lift: number, count: number, sag = 0, phase = 0) {
    return Array.from({ length: count }, (_, i) => {
      const t = i / (count - 1);
      const u = 0.03 + t * 0.9;
      const a = phase + t * turns * TAU;
      const r = radiusAt(u) + lift;
      return new THREE.Vector3(Math.sin(a) * r, FOLIAGE_Y + u * FOLIAGE_H + Math.sin(a * 5) * sag, Math.cos(a) * r);
    });
  }

  private makeFairyLights() {
    const curve = new THREE.CatmullRomCurve3(this.helix(6.5, 0.05, 200, 0.03));
    this.lights.add(new THREE.Mesh(
      new THREE.TubeGeometry(curve, 500, 0.0045, 4),
      new THREE.MeshStandardMaterial({ color: '#17301f', roughness: 0.8 }),
    ));
    const spots = curve.getSpacedPoints(110);
    this.bulbs = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.024, 10, 8),
      new THREE.MeshBasicMaterial({ color: '#ffe9b0' }),
      spots.length,
    );
    const m = new THREE.Matrix4();
    spots.forEach((p, i) => this.bulbs.setMatrixAt(i, m.makeTranslation(p.x, p.y, p.z)));
    const geo = new THREE.BufferGeometry().setFromPoints(spots);
    this.glow = new THREE.Points(geo, new THREE.PointsMaterial({
      map: this.softDot(), color: '#ffb94f', size: 0.36, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    this.lights.add(this.bulbs, this.glow);
  }

  private makeGarland() {
    const pts = new THREE.CatmullRomCurve3(this.helix(4, 0.045, 160, 0.09, 1.6)).getSpacedPoints(300);
    this.garland = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.02, 12, 10),
      new THREE.MeshStandardMaterial({ color: '#eef2f6', metalness: 0.75, roughness: 0.22 }),
      pts.length,
    );
    const m = new THREE.Matrix4();
    pts.forEach((p, i) => {
      const s = i % 6 === 0 ? 1.55 : 0.72;
      this.garland.setMatrixAt(i, m.makeScale(s, s, s).setPosition(p.x, p.y, p.z));
    });
    this.garland.castShadow = true;
    this.tree.add(this.garland);
  }

  private makeSnow() {
    const rand = rng(9);
    const pos = new Float32Array(130 * 3);
    for (let i = 0; i < 130; i++) {
      pos[i * 3] = (rand() - 0.5) * 9;
      pos[i * 3 + 1] = rand() * 6;
      pos[i * 3 + 2] = (rand() - 0.5) * 5;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const p = new THREE.Points(geo, new THREE.PointsMaterial({
      map: this.softDot(), color: '#ffffff', size: 0.1, transparent: true, opacity: 0.8, depthWrite: false,
    }));
    p.visible = !this.reducedMotion;
    return p;
  }

  // ─── State in ────────────────────────────────────────────────────────────

  setTree(t: TreeState) {
    const backdrop = BACKDROPS.find((b) => b.id === t.backdrop) ?? BACKDROPS[0];
    this.stage.material.color.set(backdrop.stage);
    this.floorShadow.material.opacity = backdrop.dark ? 0.55 : 0.2;
    this.lights.visible = t.lights;
    this.garland.visible = t.garland;

    const potKey = `${t.wrap}|${t.ribbon}`;
    if (potKey !== this.potKey) {
      if (this.pot) { this.tree.remove(this.pot); this.free(this.pot); }
      this.pot = buildPot(t.wrap, t.ribbon);
      this.tree.add(this.pot);
      this.potKey = potKey;
    }

    const live = new Set<string>([CARD]);
    const variants = new Map<string, number>();
    t.items.forEach((p) => {
      live.add(p.uid);
      const variant = variants.get(p.id) ?? 0;
      variants.set(p.id, variant + 1);
      const node = this.nodes.get(p.uid);
      if (node && !node.leaving) this.seat(node, p.u, p.a);
      else this.addPiece(p, variant);
    });

    const cardKey = JSON.stringify([t.to, t.wish, t.gems]);
    if (cardKey !== this.cardKey) {
      const old = this.nodes.get(CARD);
      const card = buildPostcard(t.to ? `To ${t.to}` : '', t.wish, t.gems);
      if (old) {
        old.swing.children.slice().forEach((c) => { old.swing.remove(c); this.free(c); });
        old.swing.add(card);
        old.sway = 1;
      } else {
        this.mount(CARD, CARD, card, CARD_SPOT[0], CARD_SPOT[1], 0.27, -0.3, 0.26);
      }
      this.cardKey = cardKey;
    }

    this.nodes.forEach((n, uid) => {
      if (!live.has(uid) && !n.leaving) { n.leaving = true; n.age = 0; }
    });
  }

  private addPiece(p: Placed, variant: number) {
    const b = buildOrnament(p.id, variant);
    this.mount(p.uid, p.id, b.object, p.u, p.a, b.depth, b.centre, b.radius);
  }

  private mount(uid: string, id: string, object: THREE.Object3D, u: number, a: number, depth: number, centre: number, radius: number) {
    const stale = this.nodes.get(uid);
    if (stale) this.drop(uid, stale);
    const root = new THREE.Group();
    const swing = new THREE.Group();
    // Pieces hang from the hook, so the swing pivots there
    swing.position.y = -centre;
    swing.add(object);
    root.add(swing);
    const node: Node = { root, swing, id, u, a, depth, radius, age: this.reducedMotion ? 9 : -this.nodes.size * 0.02, sway: 1, leaving: false };
    this.seat(node, u, a);
    this.tree.add(root);
    this.nodes.set(uid, node);
  }

  private seat(n: Node, u: number, a: number) {
    if (n.u !== u || n.a !== a) n.sway = 1;
    n.u = u;
    n.a = a;
    const r = radiusAt(u) + n.depth;
    n.root.position.set(Math.sin(a) * r, FOLIAGE_Y + u * FOLIAGE_H, Math.cos(a) * r);
    // The postcard stays turned to the front so it can be read
    n.root.rotation.y = n.id === CARD ? a * 0.4 : a;
  }

  private drop(uid: string, n: Node) {
    this.tree.remove(n.root);
    this.free(n.root);
    if (this.nodes.get(uid) === n) this.nodes.delete(uid);
  }

  private free(o: THREE.Object3D) {
    o.traverse((c) => {
      c.userData.dispose?.();
      (c as THREE.Mesh).geometry?.dispose();
      if (c instanceof THREE.InstancedMesh) c.dispose();
    });
  }

  // ─── Gifts ───────────────────────────────────────────────────────────────

  /** Hides the tree inside one big box. Turning it off again skips the show; `unwrap` plays it. */
  setWrapped(on: boolean, pale: boolean) { this.gifts.setWrapped(on, pale); }
  unwrap() { this.gifts.unwrap(); this.faceFront(); }
  setGifts(list: Gift[], opened: Set<string>) { this.gifts.setGifts(list, opened); }
  openGift(id: string) { this.gifts.open(id); }
  closeGift() { this.gifts.close(); }

  setEditing(on: boolean) {
    this.editing = on;
    this.renderer.domElement.style.touchAction = on ? 'none' : 'pan-y';
    if (!on) this.select(null);
  }

  select(uid: string | null) {
    this.selected = uid;
  }

  /** Turn the tree so this piece faces the customer. */
  faceTo(uid: string) {
    const n = this.nodes.get(uid);
    if (n) this.yawTarget = this.nearest(-n.a * 0.75);
  }

  faceCard() {
    this.yawTarget = this.nearest(-CARD_SPOT[1] * 0.6);
  }

  faceFront() {
    this.yawTarget = this.nearest(0);
    this.pitchTarget = 0.1;
  }

  private nearest(angle: number) {
    return angle + Math.round((this.yawTarget - angle) / TAU) * TAU;
  }

  // ─── Pointer: drag a piece to move it, drag anywhere else to turn ────────

  private bindPointer(el: HTMLCanvasElement) {
    let mode: 'none' | 'turn' | 'piece' = 'none';
    let pointer = -1;
    let hit: string | null = null;
    let sx = 0;
    let sy = 0;
    let px = 0;
    let py = 0;
    let moved = false;

    const aim = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      this.ray.setFromCamera(
        new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1),
        this.camera,
      );
    };
    const pick = () => {
      if (this.gifts.wrapped) return null;
      let best: string | null = null;
      let bestDist = Infinity;
      const c = new THREE.Vector3();
      const out = new THREE.Vector3();
      this.nodes.forEach((n, uid) => {
        if (n.leaving) return;
        n.root.getWorldPosition(c);
        out.set(Math.sin(n.a + this.yaw), 0, Math.cos(n.a + this.yaw));
        if (out.dot(new THREE.Vector3().subVectors(this.camera.position, c).setY(0).normalize()) < -0.1) return;
        const miss = this.ray.ray.distanceToPoint(c) / Math.max(n.radius, 0.17);
        if (miss < 1.12 && miss < bestDist) { bestDist = miss; best = uid; }
      });
      return best;
    };

    let gift: string | null = null;
    const down = (e: PointerEvent) => {
      if (pointer !== -1) return;
      aim(e);
      gift = this.gifts.pick(this.ray);
      pointer = e.pointerId;
      sx = px = e.clientX;
      sy = py = e.clientY;
      moved = false;
      hit = gift ? null : pick();
      mode = hit && hit !== CARD && this.editing ? 'piece' : 'turn';
      el.setPointerCapture(e.pointerId);
      el.style.cursor = 'grabbing';
      if (mode === 'piece') { this.selected = hit; this.events.onSelect(hit); }
    };
    const move = (e: PointerEvent) => {
      if (pointer === -1) {
        if (e.pointerType === 'mouse') {
          aim(e);
          const over = pick();
          el.style.cursor = this.gifts.pick(this.ray) || (over && (this.editing || over === CARD)) ? 'pointer' : 'grab';
        }
        return;
      }
      if (e.pointerId !== pointer) return;
      if (Math.hypot(e.clientX - sx, e.clientY - sy) > 5) moved = true;
      if (mode === 'turn') {
        this.yawTarget += (e.clientX - px) * 0.0085;
        if (this.editing || e.pointerType === 'mouse') {
          this.pitchTarget = THREE.MathUtils.clamp(this.pitchTarget + (e.clientY - py) * 0.003, -0.02, 0.5);
        }
        this.idle = 0;
      } else if (mode === 'piece' && moved && hit) {
        aim(e);
        const at = this.ray.intersectObject(this.hull, false)[0];
        const n = this.nodes.get(hit);
        if (at && n) {
          const p = this.tree.worldToLocal(at.point.clone());
          this.seat(n, THREE.MathUtils.clamp((p.y - FOLIAGE_Y) / FOLIAGE_H, 0.02, 0.95), Math.atan2(p.x, p.z));
        }
      }
      px = e.clientX;
      py = e.clientY;
    };
    const up = (e: PointerEvent) => {
      if (e.pointerId !== pointer) return;
      pointer = -1;
      el.style.cursor = 'grab';
      const n = hit ? this.nodes.get(hit) : null;
      if (mode === 'piece' && moved && hit && n) this.events.onMove(hit, n.u, n.a);
      if (!moved && e.type === 'pointerup') {
        if (gift) { if (this.gifts.wrapped) this.events.onTapWrapped(); else this.events.onTapGift(gift); }
        else if (hit === CARD) this.events.onOpenCard();
        else if (!hit) { this.selected = null; this.events.onSelect(null); }
      }
      mode = 'none';
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  }

  // ─── Frame loop ──────────────────────────────────────────────────────────

  private frameCamera(aspect: number, margin = 1) {
    const t = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    let dist = Math.max(5.75 / (2 * t), (2.9 + this.gifts.spread * 0.8) / (2 * t * aspect)) * margin;
    let pitch = this.pitch;
    const at = new THREE.Vector3(0, 2.08, 0);
    // Lean in on whatever is being opened
    const { zoom, target, size } = this.gifts.focus;
    if (zoom > 0) {
      at.lerp(target, zoom);
      dist = THREE.MathUtils.lerp(dist, Math.max(size / (2 * t), (size * 0.8) / (2 * t * aspect)), zoom);
      pitch = THREE.MathUtils.lerp(pitch, 0.24, zoom);
    }
    this.camera.aspect = aspect;
    this.camera.position.set(at.x, at.y + Math.sin(pitch) * dist, at.z + Math.cos(pitch) * dist);
    this.camera.lookAt(at);
    this.camera.updateProjectionMatrix();
  }

  private resize() {
    const w = this.host.clientWidth;
    const h = this.host.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.draw();
  }

  private draw() {
    this.frameCamera(this.host.clientWidth / Math.max(1, this.host.clientHeight));
    this.renderer.render(this.scene, this.camera);
  }

  private tick = (now: number) => {
    this.raf = requestAnimationFrame(this.tick);
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    if (!this.visible || !this.host.clientWidth) return;
    this.time += dt;
    const ease = 1 - Math.exp(-dt * 7);

    const wantIdle = this.editing || this.reducedMotion ? 0 : 1;
    this.idle += (wantIdle - this.idle) * (1 - Math.exp(-dt * 0.6));
    const target = this.yawTarget + Math.sin(this.time * 0.45) * 0.5 * this.idle;
    this.yaw += (target - this.yaw) * ease;
    this.pitch += (this.pitchTarget - this.pitch) * ease;
    this.tree.rotation.y = this.yaw;

    this.nodes.forEach((n, uid) => {
      n.age += dt;
      if (n.leaving) {
        const k = 1 - n.age / 0.18;
        if (k <= 0 || this.reducedMotion) this.drop(uid, n);
        else n.swing.scale.setScalar(k);
        return;
      }
      // Springy pop: overshoots a touch, then settles
      const t = Math.max(0, n.age);
      n.swing.scale.setScalar(t > 0.9 ? 1 : Math.max(0.001, 1 - Math.exp(-7 * t) * Math.cos(11 * t)));
      n.sway *= Math.exp(-dt * 1.7);
      n.swing.rotation.z = this.reducedMotion ? 0 : Math.sin(this.time * 7) * 0.2 * n.sway;
    });

    const sel = this.selected ? this.nodes.get(this.selected) : null;
    this.ring.visible = !!sel && !sel.leaving && this.editing;
    if (sel && this.ring.visible) {
      this.tree.updateMatrixWorld();
      sel.root.getWorldPosition(this.ring.position);
      this.ring.quaternion.copy(this.camera.quaternion);
      this.ring.scale.setScalar(sel.radius * 1.3);
    }

    if (this.lights.visible && !this.reducedMotion) {
      this.glow.material.opacity = 0.68 + Math.sin(this.time * 1.6) * 0.14;
    }
    if (this.snow.visible) {
      const p = this.snow.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) {
        let y = p.getY(i) - dt * (0.16 + (i % 7) * 0.025);
        if (y < -0.3) y = 5.8;
        p.setY(i, y);
        p.setX(i, p.getX(i) + Math.sin(this.time * 0.6 + i) * dt * 0.06);
      }
      p.needsUpdate = true;
    }
    this.gifts.tick(dt, this.time);
    this.tree.visible = this.gifts.treeScale > 0;
    this.tree.scale.setScalar(Math.max(0.001, this.gifts.treeScale));
    const wide = 1 + this.gifts.spread * 0.27;
    this.stage.scale.set(wide, 1, wide);
    this.draw();
  };

  // ─── Pictures out ────────────────────────────────────────────────────────

  /** Renders the front of the tree on its own, for the photo card. */
  snapshot(width: number, height: number, margin = 1): HTMLCanvasElement {
    const { yaw, pitch } = this;
    const ratio = this.renderer.getPixelRatio();
    this.pitch = 0.1;
    this.tree.rotation.y = 0;
    this.ring.visible = false;
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(width, height, false);
    this.frameCamera(width / height, margin);
    this.renderer.render(this.scene, this.camera);
    const out = document.createElement('canvas');
    out.width = width;
    out.height = height;
    out.getContext('2d')!.drawImage(this.renderer.domElement, 0, 0);
    this.pitch = pitch;
    this.tree.rotation.y = yaw;
    this.renderer.setPixelRatio(ratio);
    this.resize();
    return out;
  }

  /** One piece on a clear background. Used by scripts/christmas-thumbs.mjs. */
  thumbnail(kind: 'item' | 'pot' | 'box', id: string, size = 256): string {
    const object = kind === 'item'
      ? buildOrnament(id).object
      : kind === 'box' ? buildGiftBox(id, 0.44, 0.42).object : buildPot(id.split('|')[0] as TreeState['wrap'], id.split('|')[1] as TreeState['ribbon']);
    const hidden = this.scene.children.filter((c) => c.visible && !(c as THREE.Light).isLight);
    hidden.forEach((c) => { c.visible = false; });
    this.scene.add(object);
    object.rotation.y = ITEM_BY_ID.get(id)?.kind === 'friend' ? 0.12 : kind === 'box' ? 0.45 : 0.2;
    const box = new THREE.Box3().setFromObject(object);
    const c = box.getCenter(new THREE.Vector3());
    const s = box.getSize(new THREE.Vector3());
    object.position.set(-c.x, 2.2 - c.y, -c.z);
    const d = (Math.max(s.x, s.y) * 0.54) / Math.tan(THREE.MathUtils.degToRad(12)) + s.z / 2;
    const cam = new THREE.PerspectiveCamera(24, 1, 0.01, 50);
    cam.position.set(0, 2.2 + d * (kind === 'box' ? 0.32 : 0.06), d);
    cam.lookAt(0, 2.2, 0);
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(size, size, false);
    this.renderer.render(this.scene, cam);
    const url = this.renderer.domElement.toDataURL('image/png');
    this.scene.remove(object);
    this.free(object);
    hidden.forEach((o) => { o.visible = true; });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.resize();
    return url;
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.cleanups.forEach((f) => f());
    this.free(this.scene);
    this.scene.traverse((o) => {
      const m = (o as THREE.Mesh).material;
      (Array.isArray(m) ? m : m ? [m] : []).forEach((x) => x.dispose());
    });
    disposeShared();
    this.key.shadow.map?.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
