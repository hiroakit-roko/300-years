// 侵攻と防衛の表示：主人公・兵・敵・弾・体力バー・選択の輪（モデルは war.js）
import { bounce } from './leap.js';
import { mark, settle, heroStep } from './crossfade.js';
import * as THREE from 'three';
import { beamGlow } from './ground.js';
import { createWar as createWar1 } from './war.js';
import { WAR2, createWar2 } from './war2.js';
/** 兵の模型：新しい兵（war2.js）と、もとからの兵・敵（war.js） */
import { createWar3 } from './war3.js';   /* Astra 6.3 作：丸みと等身のある作り直し */
/* 兵・敵・動物・乗り物は新しい模型（war3）。無いものだけ前の模型を使う */
import { createActor2, createHeroScene2, createHeroKeepsake2 } from './life2.js';   /* Astra 6.3 作：等身と丸みのある住民・動物・主人公 */
import { createActor3 } from './life3.js';   /* Astra 6.3 作：乗り物・船・鳥・飛行機 */
const actor = (id) => createActor2(id) || createActor3(id) || createActor(id);
import { createHeroWalk3, createHeroScene3, createHeroKeepsake3 } from './hero3.js';   /* Astra 6.3 作：時代ごとに老いていく主人公 */
const heroKeep = (id, era = 0) => createHeroKeepsake3(id, era) || createHeroKeepsake2(id) || createKeepsake(id);

const createWar = (id) => createWar3(id) || (WAR2[id] ? createWar2(id) : createWar1(id));
import { room, spend } from './spare.js';
import { slice } from './replay.js';
import { createCamp, createCampRuin } from './camps.js';
import { createScaffold } from './scaffold.js';
import { createScene } from './scenes.js';
import { createActor } from './life.js';
import { createKeepsake } from './keepsake.js';
import { BUILDINGS as B, UNITS, FOES, UNIT_OF_ERA, WILD } from './data.js';
import { visible as fogVis, seen as fogSeen } from './fog.js';
import { unitMaxHp, bldMaxHp, WIND } from './battle.js';
import { SkillFx, pose, MOVE, CHARGE } from './skillfx.js';
import { Fray } from './fray.js';   /* 火花・残光・爆発・傷の数字 */
import { createBlaze } from './detail.js';
import { KIND, ARC, moveOf } from './swing.js';   /* 打ち合いの型 */

const SC = 2.3;   // 兵の見やすさ（建物の間でも目立つ大きさ）
const CAMP_ID = ['den', 'warcamp', 'fort', 'outpost', 'hive'], CAMP_SC = 1.7;
// 敵の拠点の目印：足もとの赤い輪と、遠くからでも見える光の柱
// 兵と敵の足もとの印（味方は青、主人公は金、敵は赤）。引いた画面でも見分けられる
const BASE_GEO = new THREE.CircleGeometry(0.2, 48).rotateX(-Math.PI / 2);
const NP = new THREE.Vector3();
const PUFF_GEO = new THREE.PlaneGeometry(0.26, 0.26).rotateX(-Math.PI / 2);
/** 土ぼこりの絵：小さな煙の塊を重ね、外へ薄れさせる */
let puffTex; const puffMap = () => { if (puffTex) return puffTex; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 17 * Math.sqrt(i / 26), x = 32 + Math.cos(a) * r, y = 32 + Math.sin(a) * r, q = 7 + (i * 7 % 5) * 1.4, d = g.createRadialGradient(x, y, 0, x, y, q); d.addColorStop(0, 'rgba(255,255,255,.3)'); d.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = d; g.fillRect(0, 0, 64, 64); } puffTex = new THREE.CanvasTexture(c); return puffTex; };
const BASE_MAT = { foe: new THREE.MeshBasicMaterial({ color: '#ff3b3b', transparent: true, opacity: 0.55, depthWrite: false }), unit: new THREE.MeshBasicMaterial({ color: '#4aa8ff', transparent: true, opacity: 0.55, depthWrite: false }), hero: new THREE.MeshBasicMaterial({ color: '#ffd166', transparent: true, opacity: 0.6, depthWrite: false }) };
// 主人公が率いている範囲（この中の戦士と塔は強くなる）と、率いられている戦士の印
const LEAD_R = 2.5;
const LEAD_GEO = new THREE.RingGeometry(0.975, 1, 64).rotateX(-Math.PI / 2);
BASE_MAT.led = new THREE.MeshBasicMaterial({ color: '#ffd166', transparent: true, opacity: 0.7, depthWrite: false });
const CAMP_RING = new THREE.RingGeometry(0.78, 0.9, 40).rotateX(-Math.PI / 2);
const V = new THREE.Vector3();
/** 空を飛ぶ兵（敵の無人機と、味方の戦闘機・無人機） */ const flies = (type) => !!(UNITS[type] || FOES[type])?.fly;
/** 棒や目印が頭に刺さらないよう、背の高い機械だけ上へ足す（体の大きさに対する割合） */ const TALL = { mech: 0.13, warmech: 0.18, missile: 0.07 };
const BIG = { cannon: 1.1, artillery: 1.15, missile: 1.15, tank: 1.15, mech: 1.1, ram: 1.15, armored: 1.15, warmech: 1.1, horseman: 1.3 };
BASE_MAT.wild = new THREE.MeshBasicMaterial({ color: '#fff3d0', transparent: true, opacity: 0.3, depthWrite: false });
/* 足もとの印は、べた塗りの円でなく、縁の光る輪と、内へ薄れる色にする（足もとの草が透けて見える） */
for (const m of Object.values(BASE_MAT)) { m.onBeforeCompile = (sh) => { sh.vertexShader = 'varying vec2 vBq;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vBq = position.xz / 0.2;'); sh.fragmentShader = 'varying vec2 vBq;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n { float r = length(vBq), w = fwidth(r); diffuseColor.a *= (1.0 - smoothstep(1.0 - 1.5 * w, 1.0, r)) * (0.2 + 0.45 * r * r * r + 1.0 * smoothstep(0.84 - w, 0.88, r)); }'); }; }
/* 機械は倒れずに爆発する。四つ足は横に倒れる */
const MACHINE = new Set(['fighter', 'tank', 'armored', 'missile', 'mech', 'warmech', 'drone', 'skydrone', 'cannon', 'artillery', 'ram']), BEAST = new Set(['wolf', 'horseman', ...Object.keys(WILD)]);
const METAL = new Set(['fighter', 'tank', 'armored', 'missile', 'mech', 'warmech', 'drone', 'skydrone', 'knight', 'swordsman', 'spearman', 'raider_spear', 'ram', 'cannon']);
const WILD_SC = { rabbit: 2.2, deer: 1.95, boar: 2.1, mammoth: 1.75 }, WILD_TOP = { rabbit: 0.09, deer: 0.21, boar: 0.12, mammoth: 0.33 };
/* 打たれた瞬間に白く光る／壊れた機械は黒く焦げる */
const FLASH = new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(2.7, 2.5, 2.3), toneMapped: false }), CHAR = new THREE.MeshStandardMaterial({ vertexColors: true, color: '#4a4440', roughness: 1 });
const CHUNK = { wood: ['#8a5c34', '#a9763f', '#5e3d24'], stone: ['#a9a59b', '#7f7b73', '#c5c1b6'] };
const calmEye = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const numTxt = (n) => (n >= 10000 ? (n / 10000).toFixed(1) + '万' : String(Math.max(1, Math.round(n))));
let white = null;
const tex = () => (white ||= new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1)) && ((white.needsUpdate = true), white);

/** 体力の帯。傷を受けると、緑（赤）の帯がすばやく滑って縮み、減ったぶんは明るい帯で少し残ってから追いかけて消える */
class Bar {
  static rx = 1; static ry = 0; static rz = 0;   /* 画面の右向き（カメラから毎フレーム入れる） */
  static c = new THREE.Color();
  constructor(parent, color) {
    const mk = (o, order) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex(), depthTest: false, depthWrite: false, toneMapped: false, fog: false, transparent: true, ...o })); sp.renderOrder = order; sp.visible = false; parent.add(sp); return sp; };
    this.bg = mk({ color: '#0b0e14', opacity: 0.85 }, 5); this.tr = mk({ color: '#fff0b8' }, 6); this.fg = mk({ color }, 7); this.hi = mk({ color: '#ffffff', opacity: 0.28 }, 8);
    for (const sp of [this.tr, this.fg, this.hi]) sp.center.set(0, 0.5);   /* 左端が基準 */
    this.color = new THREE.Color(color); this.v = this.lag = this.k = 1; this.wait = 0; this.jolt = 0; this.on = false; this.t = 0;
  }
  /** いまの値と場所。動きは step がつける */
  set(x, y, z, k, show, w = 0.34) {
    k = Math.max(0, Math.min(1, k)); if (k < this.k - 0.002) { this.jolt = 1; this.wait = 0.28; }
    this.k = k; this.x = x; this.y = y; this.z = z; this.w = w; this.on = !!show;
  }
  step(dt) {
    this.t += dt; this.v += (this.k - this.v) * Math.min(1, dt * 11); if (Math.abs(this.v - this.k) < 0.002) this.v = this.k;
    if (this.wait > 0) this.wait -= dt; else if (this.lag > this.v) this.lag = Math.max(this.v, this.lag - dt * (0.35 + (this.lag - this.v) * 3.2));
    if (this.lag < this.v) this.lag = this.v;
    this.jolt = Math.max(0, this.jolt - dt * 4.5);
    const on = this.on; for (const q of [this.bg, this.tr, this.fg, this.hi]) q.visible = on; if (!on) return;
    const w = this.w, j = this.jolt, s = w > 0.5 ? 1.25 : 1, h = 0.04 * s * (1 + 0.55 * j), sh = Math.sin(this.t * 70) * 0.022 * j, x = this.x + Bar.rx * sh, y = this.y + Bar.ry * sh, z = this.z + Bar.rz * sh;
    this.bg.scale.set(w + 0.024, h + 0.024, 1); this.bg.position.set(x, y, z);
    const L = (q, dy = 0) => q.position.set(x - Bar.rx * w / 2, y - Bar.ry * w / 2 + dy, z - Bar.rz * w / 2);
    this.tr.scale.set(Math.max(0.001, w * this.lag), h, 1); L(this.tr); this.tr.visible = this.lag > this.v + 0.004;
    this.fg.scale.set(Math.max(0.001, w * this.v), h, 1); L(this.fg); this.hi.scale.set(Math.max(0.001, w * this.v), h * 0.35, 1); L(this.hi, h * 0.26);
    const c = this.fg.material.color; c.copy(this.v > 0.5 ? this.color : Bar.c.set(this.v > 0.25 ? '#ffb14a' : '#ff5a5a'));   /* 減ると黄、さらに減ると赤 */
    if (this.v <= 0.25) c.multiplyScalar(0.8 + 0.3 * Math.sin(this.t * 9)); if (j > 0.35) c.lerp(Bar.c.set('#ffffff'), (j - 0.35) * 1.3);
  }
  dispose(parent) { for (const q of [this.bg, this.tr, this.fg, this.hi]) { parent.remove(q); q.material.dispose(); } }
}

/* 頭上の目印：動かせる味方の上に、吹き出し形の札を浮かべる。引いても寄っても画面上の大きさは同じ。航は金、兵は青。選ぶと白く縁取って大きくなる */
const pinMats = new Map();
function pinMat(icon, hero, on) {
  const key = icon + hero + on; let m = pinMats.get(key); if (m) return m;
  const c = document.createElement('canvas'); c.width = 128; c.height = 160; const g = c.getContext('2d'), r = 50, cx = 64, cy = 60;
  const drop = (k) => { g.beginPath(); g.arc(cx, cy, r + k, Math.PI * 0.8, Math.PI * 0.2); g.lineTo(cx, cy + 86 + k * 1.3); g.closePath(); };
  g.shadowColor = '#000a'; g.shadowBlur = 10; g.shadowOffsetY = 3; drop(on ? 9 : 5); g.fillStyle = on ? '#ffffff' : '#10141c'; g.fill(); g.shadowColor = 'transparent';
  const f = g.createLinearGradient(0, 8, 0, 146); if (hero) { f.addColorStop(0, '#ffc93c'); f.addColorStop(1, '#e88a00'); } else { f.addColorStop(0, '#7cc6ff'); f.addColorStop(1, '#1f6fd0'); } drop(0); g.fillStyle = f; g.fill();
  g.beginPath(); g.arc(cx, cy, 36, 0, 7); g.fillStyle = hero ? '#fff8e2' : '#eaf5ff'; g.fill();
  g.font = '54px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#223'; g.fillText(icon, cx, cy + 4);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; m = new THREE.SpriteMaterial({ map: t, color: '#cccccc', transparent: true, depthTest: false, depthWrite: false, sizeAttenuation: false, toneMapped: false, fog: false }); pinMats.set(key, m); return m;
}
const SCORCH_GEO = new THREE.CircleGeometry(0.46, 20);
const act0 = (o) => (o.down ? 'idle' : o.act || 'idle');
export class WarView {
  constructor(scene, view) {
    this.view = view;
    this.g = new THREE.Group();
    scene.add(this.g);
    this.ents = new Map();      // uid -> { obj, bar, type, foe }
    this.shots = []; this.pool = {};
    this.props = [];            // { obj, until }
    this.bbars = new Map();     // タイル番号 -> Bar
    this.scaf = new Map();      // タイル番号 -> 足場
    this.rings = [];
    this.ringGeo = new THREE.RingGeometry(0.24, 0.31, 28).rotateX(-Math.PI / 2);
    this.ringMat = new THREE.MeshBasicMaterial({ color: '#7dd3ff', transparent: true, opacity: 0.95, depthTest: false });
    this.fire = new Map();      // 塔のタイル番号 -> 発砲の残り時間
    this.burn = new Map(); this.blaze = createBlaze(); this.g.add(this.blaze);   /* 燃えている建物の炎 */
    this.t = 0; this.acc = 0;
    this.warn = null; this.banner = null;
    this.fx = new Fray(this.g); this.sk = new SkillFx(this.g, this.fx, (x, z, v) => this.#quake(x, z, v)); this.stuck = []; this.jolts = new Map();
  }
  reset() {
    for (const e of this.ents.values()) { this.g.remove(e.obj, e.base); e.bar.dispose(this.g); }
    for (const r of this.pinRings || []) r.visible = false;
    this.ents.clear();
    for (const c of this.corpses || []) { this.g.remove(c.obj); c.bar?.dispose(this.g); } this.corpses = [];
    this.critAt = 0; this.fx.reset(); this.sk.reset(); for (const q of this.stuck) q.obj.removeFromParent(); this.stuck.length = 0; this.jolts.clear();
    for (const sh of this.shots) this.g.remove(sh.obj);
    this.shots.length = 0;
    for (const p of this.props) this.g.remove(p.obj);
    this.props.length = 0;
    for (const b of this.bbars.values()) b.dispose(this.g);
    this.bbars.clear(); this.burn.clear();
    for (const sc of this.scaf.values()) this.g.remove(sc); this.scaf.clear();
    for (const e of (this.camps || new Map()).values()) { this.g.remove(e.obj, e.ring, e.beam); if (e.wreck) this.g.remove(e.wreck); e.bar.dispose(this.g); }
    this.camps?.clear();
    for (const r of this.ruins || []) this.g.remove(r.obj);
    this.ruins = [];
  }
  /** 建物 i の炎の強さを決める。形（屋根の高さと広さ）は、燃え始めに一度だけ測る */
  #ignite(i, want, n) {
    let q = this.burn.get(i);
    if (!want) { if (q) q.want = 0; return; }
    if (!q) {
      const m = this.view.models.get(i); if (!m) return;
      const bx = new THREE.Box3(), sz = new THREE.Vector3(), c = new THREE.Vector3(), one = new THREE.Box3(); m.g.updateMatrixWorld(true);
      m.g.traverse((o) => { if (o.isMesh && o.visible && !o.isInstancedMesh) { o.geometry.boundingBox || o.geometry.computeBoundingBox(); bx.union(one.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld)); } });
      if (bx.isEmpty()) return; bx.getSize(sz); bx.getCenter(c);
      q = { x: c.x, z: c.z, w: Math.min(sz.x, 1.1), d: Math.min(sz.z, 1.1), top: Math.min(Math.max(sz.y, 0.12), 1.3), k: 0 }; this.burn.set(i, q);
    }
    q.want = want; q.n = n; q.at = this.t;
  }
  #flames(dt) {
    for (const [i, q] of this.burn) {
      if (this.t - q.at > 0.7) q.want = 0;   /* 建物が無くなった */
      q.k += (q.want - q.k) * Math.min(1, dt * 1.6); if (!q.want && q.k < 0.04) { this.burn.delete(i); continue; }
      for (let j = 0; j < q.n; j++) {
        const a = j * 2.4 + i, r = j ? 0.36 : 0, big = j ? 0.62 + 0.3 * Math.abs(Math.sin(i * 1.7 + j * 2.3)) : 1, y = q.top * (j ? 0.3 + 0.16 * (j % 3) : 0.5);   /* 真ん中は屋根から、まわりは軒や窓の高さから */
        this.blaze.put(q.x + Math.cos(a) * q.w * r, y, q.z + Math.sin(a) * q.d * r, 0.5 * big, 0.85 * big, (i * 0.37 + j * 0.618) % 3, q.k);
      }
    }
    this.blaze.commit();
  }
  /** 主人公の姿（歩き・構え・家族を思う3つ）を、1つずつ先に作っておく。まとめて作ると画面が止まる */
  *heroSteps(era) {
    if (this.kit?.era === era) return; const q = { era };
    q.walk = createHeroWalk3(era) || actor('scientist'); yield; q.pose = createHeroScene3(era) || createHeroScene2() || createScene('hero'); yield;
    q.keep = {}; for (const [k, id] of [['photo', 'hero_photo'], ['sketch', 'hero_sketch'], ['wave', 'hero_wave']]) { q.keep[k] = heroKeep(id, era); yield; } this.kit = q;
  }
  #make(o, foe) {
    let obj;
    if (o.type === 'hero') {
      obj = new THREE.Group();
      const era = this.era || 0; for (const _ of this.heroSteps(era)); const { walk, pose, keep } = this.kit; this.kit = null;
      walk.scale.setScalar(1.15); pose.scale.setScalar(1.05);
      // 家族を思う姿：夜は写真、昼に長く立ち止まると石板の絵か、遠くを眺める
      for (const k of Object.values(keep)) { k.scale.setScalar(1.05); k.visible = false; }
      obj.add(walk, pose, ...Object.values(keep));
      /* 切り株は姿の外に置き、腰を下ろすのに合わせて地面からせり上げる */
      const stool = keep.photo.getObjectByName('seat'); if (stool) { const k = stool.parent.scale.x * 1.05, g = new THREE.Group(); g.scale.setScalar(k); g.add(stool); g.visible = false; obj.add(g); }
      obj.userData = { stool, up: 0, walk, pose, keep, still: 0, esc: [], escType: null, era };
    } else obj = foe === 'wild' ? actor(o.type) : createWar(o.type);
    obj.rotation.order = 'YXZ';   /* 倒れる・のけぞる向きを、体の向きに合わせる */
    const sc = foe === 'wild' ? WILD_SC[o.type] || 2 : SC * (BIG[o.type] ? BIG[o.type] / 1.3 : 1) * (o.boss ? 1.28 : 1);
    obj.scale.setScalar(sc);
    this.g.add(obj);
    const base = new THREE.Mesh(BASE_GEO, BASE_MAT[foe === 'wild' ? 'wild' : foe ? 'foe' : o.type === 'hero' ? 'hero' : 'unit']); base.renderOrder = 2; this.g.add(base);
    let pin = null; if (!foe) { pin = new THREE.Sprite(pinMat('・', false, false)); pin.center.set(0.5, 0); pin.renderOrder = o.type === 'hero' ? 9 : 8; this.g.add(pin); }
    return { obj, base, pin, type: o.type, foe, sc, bar: new Bar(this.g, foe === 'wild' ? '#f2d38a' : foe ? '#ff5a5a' : o.type === 'hero' ? '#ffd166' : '#6fd08c'), rot: o.a || 0, uid: o.uid, n: 0, pend: 0, land: 0, hit: 0, hx: 0, hz: 0, ph: Math.random() * 9 };
  }
  #corpses(dt) {
    const list = this.corpses; if (!list || !list.length) return;
    for (let i = list.length - 1; i >= 0; i--) {
      const c = list[i], o = c.obj; c.t += dt;
      if (c.bar && c.t > 0.5) { c.bar.dispose(this.g); c.bar = null; } c.bar?.step(dt);
      const a = Math.min(1, c.t / 0.42), fall = a * a;                       /* 倒れはじめはゆっくり、最後は速く */
      const bounce = c.t > 0.42 && c.t < 0.7 ? Math.sin(((c.t - 0.42) / 0.28) * Math.PI) * 0.09 : 0;   /* 地面で一度はずむ */
      const sl = 1 - (1 - Math.min(1, c.t / 0.5)) ** 3;                      /* 打たれた向きへ飛ばされる */
      o.position.x = c.x + c.hx * sl; o.position.z = c.z + c.hz * sl;
      const sink = Math.max(0, (c.t - 1.7) / 0.9), hop = Math.sin(Math.min(1, c.t / 0.42) * Math.PI) * 0.12;
      if (c.kind === 'machine') {   /* 機械：爆発し、傾いて黒煙を上げる */
        if (c.fly) { o.position.y = -0.62 * fall * c.zf; o.rotation.z = c.side * 1.1 * fall; o.rotation.y += dt * 9 * (1 - a); }
        else { o.rotation.z = c.side * 0.16 * fall; o.rotation.x = 0.1 * fall; o.position.y = hop * 0.5 - sink * 0.35; }
        if (!c.boom && c.t > (c.fly ? 0.4 : 0.02)) { c.boom = true; this.fx.boom(o.position.x, o.position.z, c.big ? 1.25 : 0.9); this.#quake(o.position.x, o.position.z, 0.16); this.#swap(o, CHAR); }
        c.smoke = (c.smoke || 0) - dt; if (c.boom && c.smoke < 0 && sink <= 0) { c.smoke = 0.09; this.fx.puff(o.position.x, 0.25, o.position.z, 0.22, '#3b3633', 1.1, 0.7, 0.5); if (Math.random() < 0.5) this.fx.flash(o.position.x + (Math.random() - 0.5) * 0.2, 0.2, o.position.z + (Math.random() - 0.5) * 0.2, 0.22, '#ff8a2a', 0.2, true); }
      } else {
        if (c.t < 0.5) { o.userData.animate?.(this.t, c.idle); settle(o, dt, 0.4); }   /* 振り上げた形のまま固まらず、力が抜けていく */
        if (c.kind === 'beast') { o.rotation.z = c.side * (Math.PI / 2) * (fall - bounce); o.rotation.x = 0; }
        else { o.rotation.x = c.dir * (Math.PI / 2) * (fall - bounce); o.rotation.z = c.side * 0.35 * fall; }
        o.position.y = (c.kind === 'beast' ? 0.05 * c.sc * fall : 0.04 * fall) + hop - sink * 0.3;
        if (!c.dust && c.t > 0.42) { c.dust = true; for (let k = 0; k < 4; k++) this.fx.puff(o.position.x + (Math.random() - 0.5) * 0.3, 0.06, o.position.z + (Math.random() - 0.5) * 0.3, 0.17, '#dccfb2', 0.6, 0.2, 0.6); }
      }
      o.scale.setScalar(c.sc * (1 - 0.35 * sink));
      if (sink >= 1) { this.g.remove(o); c.bar?.dispose(this.g); list.splice(i, 1); }
    }
  }
  /** 模型の材質をまとめて差し替える。元の材質の控えを返す（色を持たない部品はそのまま） */
  #swap(obj, mat) { const was = []; obj.traverse((m) => { if (m.isMesh && m.geometry?.attributes.color && !m.material.transparent) { was.push([m, m.material]); m.material = mat; } }); return was; }
  /** 見ているところの近くだけ、画面を小さく揺らす */
  #quake(x, z, v) { if (calmEye) return; const T = this.view.controls.target; if (Math.hypot(T.x - x, T.z - z) < 9) this.view.shake(v); }
  /** いまの一撃は技か。溜めに入ったら、振り終わるまで技のまま */
  #skill(e, o, cd, C) { if (e.foe) return false; if (cd > (e.skCd ?? cd) + 0.1) { e.skHit = e.skOn; e.skOn = false; } e.skCd = cd; if (o.skGo && cd < C * 0.75) { e.skOn = true; e.skHit = false; } if (e.skHit && C - cd >= Math.min(0.62, C * 0.62)) e.skHit = false; return !!(e.skOn || e.skHit); }
  /** 打つ相手と自分の間合い。次の一撃までの残り時間から、振りかぶり・命中・戻りのどこかを求める（傷が入る瞬間と必ず合う） */
  #blow(e, o, cd, C, off = 0) {
    if (o.drill > 0 || cd == null) { const T = this.t * 0.9 + e.uid * 0.37 + off, c = T % 1.15; return { p: c < 0.5 ? c / 0.5 - 1 : Math.min(1, (c - 0.5) / 0.55), v: Math.floor(T / 1.15) + e.uid, kneel: false }; }
    const sk = off === 0 && this.#skill(e, o, cd, C), W = sk && e.skHit ? 0 : sk && !e.first ? Math.min(CHARGE, C * 0.7) : e.first ? Math.min(WIND, C * 0.6) : Math.min(0.42, C * 0.5), rec = Math.min(sk ? 0.62 : 0.5, C * (sk ? 0.62 : 0.5)), since = C - cd;
    const p = cd <= W ? -cd / Math.max(0.01, W) : e.first ? -1 : since < rec ? since / rec : 1;
    return { p, v: sk && MOVE[o.type] ? MOVE[o.type] : e.uid * 5 + off + e.n + (e.lag || 0) - (p >= 0 ? 1 : 0), sk: sk ? o.type : null, kneel: e.uid % 3 === 0 };
  }
  /** 当たった瞬間：白く光り、のけぞり、火花と数字が出て、ゲージが減る */
  #impact(e, dmg, hx, hz, kind, crit) {
    const o = e.obj, x = o.position.x, z = o.position.z, zf = this.zf ?? 1, big = BIG[e.type] || e.sc > 3, h = (WILD_TOP[e.type] ? WILD_TOP[e.type] * e.sc * 0.6 : e.fly ? 0.68 : TALL[e.type] ? 0.46 : big ? 0.34 : 0.24) * zf;
    e.hit = 1; e.hx = hx; e.hz = hz; if (!o.visible) return;
    if (!e.was) { e.was = this.#swap(o, FLASH); } e.glow = 0.075;
    const hard = METAL.has(e.type), melee = kind === 'melee', px = x - hx * 0.1, pz = z - hz * 0.1;
    this.fx.flash(px, h, pz, (melee ? 0.46 : 0.34) * zf, hard ? '#ffe9b0' : e.foe ? '#fff0d0' : '#ffc0a8', 0.12);
    this.fx.spark(px, h, pz, melee && !hard ? hx : -hx, melee && !hard ? hz : -hz, hard ? 9 : 5, hard ? '#ffd76a' : '#ffe9c8', hard ? 1 : 0.75);
    this.fx.puff(x, 0.07, z, 0.14 * zf, '#e2d5b8', 0.45, 0.15, 0.5);
    if (crit && this.#crit(x, h + 0.36 * zf, z, dmg)) return;
    e.sum = (e.sum || 0) + (dmg || 0); if (e.sum >= 0.5 && !(e.numAt > this.t)) { this.fx.num(x, h + 0.2 * zf, z, numTxt(e.sum), e.foe ? 'hit' : 'hurt', Math.min(1.45, 0.85 + e.sum / Math.max(20, (e.max || 60) * 0.7)) * Math.min(1.35, zf)); e.sum = 0; e.numAt = this.t + 0.14; }
  }
  /** クリティカル：ギザギザの吹き出し。続けて出るときは間を空け、ふつうの数字に戻す */
  #crit(x, y, z, dmg) {
    if (this.critAt > this.t) return false;
    this.critAt = this.t + 0.16; this.fx.crit(x, y, z, numTxt(dmg), Math.min(1.35, this.zf ?? 1)); this.#quake(x, z, 0.05); this.onCrit?.(); return true;
  }
  /** 建物が叩かれた：破片が飛び、ぐらりと揺れる */
  #crack(x, z, tile, k = 1, h = 0.35) {
    const m = tile != null ? this.view.models.get(tile) : null, id = m?.id, stone = id && (/stone|castle|cannon|turret|laser|center/.test(id) || (this.era || 0) >= 3);
    this.fx.chunk(x, h, z, Math.round(4 * k), stone ? CHUNK.stone : CHUNK.wood, 0.8, 0.045 * Math.min(1.3, k)); this.fx.puff(x, h * 0.8, z, 0.24 * k, stone ? '#cfcac0' : '#d9c4a0', 0.7, 0.25, 0.6); this.fx.flash(x, h, z, 0.36 * k, '#fff0cf', 0.1);
    if (m?.g) { const j = this.jolts.get(tile); if (j && j.g === m.g) j.t = 0; else this.jolts.set(tile, { g: m.g, x: m.g.position.x, z: m.g.position.z, t: 0, k }); }
  }
  #syncList(list, foe, s, ox, oz, dt, sel, seen) {
    for (const o of list) {
      let e = this.ents.get(o.uid);
      /* 時代が進んだら、主人公を年を重ねた姿に作り替える */
      if (e && (e.type !== o.type || (o.type === 'hero' && e.obj.userData.era !== (this.era || 0)))) { this.g.remove(e.obj, e.base); if (e.pin) this.g.remove(e.pin); e.bar.dispose(this.g); e = null; }
      if (!e) { const h = o.type === 'hero'; if (!h && !room(16)) continue; e = spend(() => h ? this.#make(o, foe) : slice(9, () => this.#make(o, foe))); if (!e) continue;   /* 初めての兵は、数コマに分けて組み立てる */ e.born = this.t; this.ents.set(o.uid, e); }
      seen.add(o.uid);
      const obj = e.obj, x = o.x + ox, z = o.y + oz;
      let df = (o.a ?? e.rot) - e.rot;
      while (df > Math.PI) df -= 2 * Math.PI;
      while (df < -Math.PI) df += 2 * Math.PI;
      e.rot += df * Math.min(1, dt * 10);
      if (e.glow > 0) { e.glow -= dt; if (e.glow <= 0) this.#unglow(e); }
      e.max = foe ? o.max : 60; e.fly = flies(o.type);
      e.hit *= Math.exp(-dt * 8); const kb = e.hit > 0.01 ? e.hit : 0, fw = Math.sin(e.rot) * e.hx + Math.cos(e.rot) * e.hz, sd = Math.cos(e.rot) * e.hx - Math.sin(e.rot) * e.hz, stiff = BIG[o.type] || e.boss ? 0.35 : 1;
      obj.position.set(x + e.hx * kb * 0.15 * stiff, 0, z + e.hz * kb * 0.15 * stiff);
      obj.rotation.set(fw * kb * 0.34 * stiff, e.rot, -sd * kb * 0.34 * stiff);   /* 打たれた向きへのけぞる */
      /* 引くほど大きく描く（最大1.7倍）。寄ったときは元の大きさ */
      const zf = this.zf ?? 1;
      /* 出てきたとき：小さいところから、少し行きすぎてから元の大きさへ */
      const age = (this.t - e.born) / 0.45, pop = age >= 1 || !(this.t > 1) ? 1 : 1 + 2.7 * Math.pow(age - 1, 3) + 1.7 * Math.pow(age - 1, 2);
      obj.scale.setScalar(e.sc * zf * Math.max(0.05, pop));
      if (act0(o) !== 'attack') { e.first = true; }
      /* 打った瞬間は、命中の知らせ（event）より先に間合いの時計が戻ることがある。知らせを待つ間も同じ型で振り抜く */
      { const C = (foe === 'wild' ? WILD : foe ? FOES : UNITS)[o.type]?.cd || 1, cd = o.cd || 0, came = e.n - (e.n0 ?? e.n); if (cd > (e.cd0 ?? cd) + 0.1 && cd > C * 0.62 && act0(o) === 'attack') { e.first = false; e.lag = (e.lag || 0) + 1; } if (came) e.lag = Math.max(0, (e.lag || 0) - came); e.n0 = e.n; e.cd0 = cd; }
      if (!foe && o.type !== 'hero') { const h = this.hero; e.base.material = h && Math.hypot(h.x - o.x, h.y - o.y) <= LEAD_R ? BASE_MAT.led : BASE_MAT.unit; }
      e.base.position.set(x, e.fly ? 0.03 : 0.028, z); e.base.scale.setScalar((BIG[o.type] ? 1.5 : 1) * (0.8 + zf * 0.5)); e.base.visible = !o.down;
      const act = o.down ? 'idle' : o.act || 'idle';
      /* 画面の上で実際に進んだ速さ。歩幅と歩調をこれに合わせ、足が地面を滑らないようにする */
      if (dt > 0) { const v = Math.hypot(x - (e.px ?? x), z - (e.pz ?? z)) / dt / obj.scale.x, u = obj.userData; e.px = x; e.pz = z; if (act === 'walk' && v < 6) { if (e.was !== 'walk' && v > 0) { u.pace?.fresh?.(); u.walk?.userData.pace?.fresh?.(); u.esc?.forEach((q) => q.userData.pace?.fresh?.()); } if (v > 0) e.was = act; u.pace?.set(v, dt); u.walk?.userData.pace?.set(v / 1.15, dt); u.esc?.forEach((q) => q.userData.pace?.set(v / q.scale.x, dt)); } else e.was = act; }
      if (o.type === 'hero') {
        const u = obj.userData, moving = act === 'walk';
        // 率いている部族：その時代の戦士が3人、主人公の左右と後ろについて一緒に動く（時代が進むと装備が替わる）
        { const tt = UNIT_OF_ERA[s.era];
          if (u.escType !== tt) {
            for (const q of u.esc) obj.remove(q);
            const big = BIG[tt] ? 0.42 : 0.9, sp = BIG[tt] ? 0.2 : 0.14;
            u.esc = [[-sp, 0.02], [sp, 0.02], [0, -sp * 1.1]].map(([ex, ez]) => { const q = createWar(tt); q.scale.setScalar(big); q.position.set(ex, 0, ez); obj.add(q); return q; });
            u.escType = tt;
          }
          u.esc.forEach((q, k) => { q.visible = !o.down; mark(q, act, this.t + k * 0.21); q.userData.animate?.(this.t + k * 0.21, act, act === 'attack' ? this.#blow(e, o, Math.min(1, (o.cd || 0) + (o.cd > 0.5 ? 0 : k * 0.05)), UNITS.hero.cd, k) : undefined); settle(q, dt, act === 'attack' ? 0.12 : 0.22); }); }
        // 立ち止まって 6 秒で、夜は写真を見つめる。昼は 14 秒で絵か遠望（立ち止まるたびにどちらか）。侵攻中や倒れている間は出さない
        if (moving || o.down || s.raid?.live) { u.still = 0; u.dayPose = null; } else u.still += dt;
        let show = u.pose;
        if (u.still > 6) {
          if ((this.night || 0) > 0.5) show = u.keep.photo;
          else if (u.still > 14) show = u.keep[u.dayPose ||= s.told?.photo && Math.random() < 0.5 ? 'sketch' : 'wave'];   // 石板の絵は、写真を一度見たあとから
        }
        /* 赤いリボンの子が手を振っているあいだ：立ち止まっていれば、顔を上げて手を振り返す */
        if (!moving && !o.down && this.t < (this.waveBack || 0)) show = u.keep.wave;
        this.heroPose = moving ? 'walk' : show === u.pose ? 'note' : Object.keys(u.keep).find((k) => u.keep[k] === show);
        this.heroObj = obj;
        { const now = heroStep(u, moving, show, this.t, dt); for (const q of [u.walk, u.pose, ...Object.values(u.keep)]) q.visible = q === now;
          if (u.stool) { const on = now === u.keep.photo; u.up = Math.max(0, Math.min(1, u.up + (on ? dt / 0.4 : -dt / 0.3))); const k = u.up * u.up * (3 - 2 * u.up); u.stool.parent.visible = u.up > 0; u.stool.scale.set(0.7 + 0.3 * k, Math.max(0.01, k), 0.7 + 0.3 * k); u.stool.position.z = -26 * (1 - k);   /* 立った足と重ならないよう、後ろへ引きながら沈む */ } }
        e.lay = (e.lay || 0) + ((o.down ? 1 : 0) - (e.lay || 0)) * Math.min(1, dt * (o.down ? 6 : 3));
        obj.rotation.x = -(Math.PI / 2) * e.lay * e.lay;
        obj.position.y = 0.04 * e.lay;
      } else if (foe === 'wild') {
        e.ph += dt; mark(obj, act === 'walk', e.ph); obj.userData.animate?.(e.ph, act === 'walk'); settle(obj, dt);
        if (act === 'attack') { const a = this.#blow(e, o, o.cd, WILD[o.type].cd), f = a.p < 0 ? -0.09 * Math.min(1, (1 + a.p) * 2) * (a.p < -0.18 ? 1 : -a.p / 0.18) + (a.p > -0.18 ? 0.2 * (1 + a.p / 0.18) : 0) : 0.2 * (1 - a.p) ** 2; obj.position.x += Math.sin(e.rot) * f * e.sc * 0.6; obj.position.z += Math.cos(e.rot) * f * e.sc * 0.6; obj.rotation.x += f * 0.9; }   /* 突き上げ */
      } else { mark(obj, act, this.t + (o.uid % 7) * 0.13); const a = act === 'attack' ? this.#blow(e, o, o.cd, (foe ? FOES : UNITS)[o.type].cd) : undefined; obj.userData.animate?.(this.t + (o.uid % 7) * 0.13, act, a); settle(obj, dt, act === 'attack' ? 0.12 : 0.22);
        /* 技：溜めて、跳ぶ・回る・突っこむ */
        if (a && a.sk) { const q = pose(a.sk, a.p, this.t), z1 = zf; obj.position.x += Math.sin(e.rot) * q.f * z1; obj.position.z += Math.cos(e.rot) * q.f * z1; obj.position.y += q.y * z1; obj.rotation.y += q.spin; obj.rotation.x += q.pitch; obj.rotation.z += q.roll; obj.scale.y *= q.q;
          if (e.fly && (q.roll || q.pitch)) { const up = 0.62 * zf; V.set(0, up, 0).applyEuler(obj.rotation); obj.position.x -= V.x; obj.position.y += up - V.y; obj.position.z -= V.z; }   /* 飛ぶ兵は、足もとではなく機体の真ん中で回る */
          if (a.p < -0.02 && obj.visible && (this.sp || 1) < 5) this.sk.charge(a.sk, obj.position.x, (e.fly ? 0.62 : 0.34) * zf + obj.position.y, obj.position.z, 1 + a.p, dt, zf, e); else e.chOn = false; } }
      // 撃退の直後、兵は跳ねて喜ぶ
      if (foe === true && o.hop) obj.position.y = bounce(this.t, 0.3, o.uid) * 0.45;   /* 鬨の声 */
      if (foe === true && o.rush > 0) e.base.scale.multiplyScalar(1.3 + 0.2 * Math.sin(this.t * 14 + o.uid));   /* 突撃中：足もとの赤い輪が脈打つ */
      if (this.t < (this.cheerUntil || 0) && !o.down && !foe) obj.position.y = bounce(this.t, 0.24, o.uid) * 0.6;
      e.boss = !!o.boss; const inView = !foe || fogVis(s, o.x, o.y);   /* 視界の外の敵は見えない */
      if (inView && act === 'walk' && !e.fly && dt > 0) { e.dustIn = (e.dustIn ?? Math.random() * 0.3) - dt; if (e.dustIn <= 0) { e.dustIn = foe === true && o.rush > 0 ? 0.06 : 0.16; this.#puff(x - Math.sin(e.rot) * 0.1, z - Math.cos(e.rot) * 0.1, BIG[o.type] ? 1.7 : 1); } }
      obj.visible = inView; if (!inView) e.base.visible = false;
      const max = foe ? o.max : unitMaxHp(s, o), k = (Math.max(0, o.hp) + e.pend) / max;   /* 飛んでいる弾のぶんは、着くまで減らさない */
      const top = foe === 'wild' ? (WILD_TOP[o.type] * e.sc + 0.12) * zf : ((e.fly ? 0.5 : foe || o.type === 'hero' ? 0.3 : 0.25) * e.sc + (TALL[o.type] || 0) * e.sc + (BIG[o.type] ? 0.25 : 0)) * zf;
      e.top = top; e.bar.set(x, top + (o.boss ? 0.12 : 0), z, k, inView && !o.down && (k < 0.999 || (sel && sel.includes(o.uid))), o.boss ? 0.7 : BIG[o.type] || o.type === 'mammoth' ? 0.46 : 0.34); e.bar.step(dt);
      if (e.pin) { const hero = o.type === 'hero', on = !!(sel && sel.includes(o.uid)); e.pin.visible = !o.down && !this.quiet;
        if (e.pin.visible) { e.pin.material = pinMat(hero ? '🧑‍🔬' : UNITS[o.type]?.icon || '⚔️', hero, on); const h = this.pinK * (hero ? 60 : 38) * (on ? 1.18 : 1); e.pin.scale.set(h * 0.8, h, 1); e.pin.position.set(x, top + 0.07 + (hero || on ? 0.025 * (1 + Math.sin(this.t * 3.2 + o.uid)) : 0), z); if (hero) e.base.scale.multiplyScalar(1.12 + 0.1 * Math.sin(this.t * 3.2)); } }
    }
  }
  #unglow(e) { if (e.was) for (const [m, q] of e.was) if (m.material === FLASH) m.material = q; e.was = null; e.glow = 0; }
  /** 画面上の地点（タイル座標）に近い味方を返す */
  pickUnit(s, x, y, r = 0.6) {
    let best = null, bd = r;
    for (const u of s.units || []) { if (u.down) continue; const d = Math.hypot(u.x - x, u.y - y); if (d < bd) { bd = d; best = u; } }
    return best;
  }
  /** 足もとの土ぼこり：地面に広がって消える淡い円（使い回す） */
  #puff(x, z, k = 1) {
    this.puffs ||= []; this.puffN = ((this.puffN || 0) + 1) % 48;
    let m = this.puffs[this.puffN];
    if (!m) { m = new THREE.Mesh(PUFF_GEO, new THREE.MeshBasicMaterial({ color: '#efe2c2', map: puffMap(), transparent: true, opacity: 0, depthWrite: false })); m.renderOrder = 1; this.g.add(m); this.puffs[this.puffN] = m; }
    m.position.set(x + (Math.random() - 0.5) * 0.08, 0.035, z + (Math.random() - 0.5) * 0.08); m.userData.age = 0; m.userData.k = k; m.visible = true;
    m.material.color.set((this.view.snowU?.value || 0) > 0.4 ? '#ffffff' : '#efe2c2');
  }
  #puffStep(dt) {
    for (const m of this.puffs || []) { if (!m || !m.visible) continue; const a = (m.userData.age += dt) / 1.1; if (a >= 1) { m.visible = false; continue; } m.scale.setScalar((0.5 + a * 1.3) * m.userData.k * (this.zf ?? 1)); m.material.opacity = 0.8 * (1 - a) * (1 - a); m.position.y = 0.035 + a * 0.05; }
  }
  /** 押した場所の敵か敵の拠点 */
  pickEnemy(s, x, y) {
    let best = null, bd = 0.75;
    for (const f of s.foes || []) { if (f.dead || !fogVis(s, f.x, f.y)) continue; const d = Math.hypot(f.x - x, f.y - y); if (d < bd) { bd = d; best = { foe: f.uid }; } }
    if (best) return best;
    for (const f of s.wild || []) { if (f.dead || !fogVis(s, f.x, f.y)) continue; const d = Math.hypot(f.x - x, f.y - y); if (d < bd * 0.8) { bd = d; best = { wild: f.uid }; } }
    if (best) return best;
    for (const c of s.camps || []) if (!c.dead && (c.fort || fogSeen(s, c.x + 0.5, c.y + 0.5)) && Math.hypot(c.x + 0.5 - x, c.y + 0.5 - y) < 1) return { camp: c };
    return null;
  }
  /** 画面で押した位置との近さ（1 未満なら当たり）。模型の体の高さに沿って何点か取り、いちばん近い点で測る。
   *  地面の点だけで見ると、背の高い砦や敵の上半分を押したときに外れる */
  #near(view, cx, cy, x, y, hs, rw) {
    /* カメラの後ろや、すぐ手前（描かれない近さ）のものは当てない。投影した座標が裏返ったり膨らんだりして、画面のどこを押しても当たってしまう */
    const cam = view.camera, P = NP.set(x + view.ox, 0, y + view.oz), deep = -P.applyMatrix4(cam.matrixWorldInverse).z;
    if (deep < 0.5) return 9;
    const k = view.canvas.getBoundingClientRect().height / (2 * Math.tan(cam.fov * Math.PI / 360) * deep);   /* 1マスが画面で何ピクセルか */
    let m = 1e9; for (const h of hs) { const q = view.project(x - 0.5, y - 0.5, h); if (q.z <= -1 || q.z >= 1) continue; m = Math.min(m, Math.hypot(q.x - cx, q.y - cy)); }
    return m / Math.max(rw * k, 16);
  }
  /** 画面で押した位置にいる敵・砦（見た目の体で当てる）。敵が先 */
  pickEnemyAt(s, cx, cy, view) {
    let best = null, bd = 1;
    for (const f of s.foes || []) { if (f.dead || !fogVis(s, f.x, f.y)) continue; const z = BIG[f.type] || 1, d = this.#near(view, cx, cy, f.x, f.y, [0.1 * z, 0.35 * z, 0.6 * z], 0.45 * z); if (d < bd) { bd = d; best = { foe: f.uid }; } }
    if (best) return best;
    for (const f of s.wild || []) { if (f.dead || !fogVis(s, f.x, f.y)) continue; const z = WILD[f.type].size, d = this.#near(view, cx, cy, f.x, f.y, [0.06 * z, 0.2 * z, 0.38 * z], 0.36 * Math.max(0.8, z)); if (d < bd) { bd = d; best = { wild: f.uid }; } }
    if (best) return best;
    for (const c of s.camps || []) { if (c.dead || !(c.fort || fogSeen(s, c.x + 0.5, c.y + 0.5))) continue; const d = this.#near(view, cx, cy, c.x + 0.5, c.y + 0.5, [0, 0.25, 0.5, 0.75], 0.8); if (d < bd) { bd = d; best = { camp: c }; } }
    return best;
  }
  /** 画面で押した位置にいる味方（見た目の体で当てる） */
  pickUnitAt(s, cx, cy, view) {
    let best = null, bd = 1;
    for (const u of s.units || []) { if (u.down) continue; const d = this.#near(view, cx, cy, u.x, u.y, [0.1, 0.35, 0.6], 0.42); if (d < bd) { bd = d; best = u; } }
    return best;
  }
  /** 移動先の旗を少しの間立てる */
  flag(x, y, ox, oz) {
    if (!this.banner) { this.banner = createWar('banner'); this.banner.scale.setScalar(1.3); this.g.add(this.banner); }
    this.banner.visible = true; this.banner.position.set(x + ox, 0, y + oz); this.bannerUntil = this.t + 1.6;
  }
  #shot(e, ox, oz) {
    const v = this.view;
    if (e.tower != null) {
      const m = v.models.get(e.tower);
      if (m) { m.g.userData.aim?.(Math.atan2(e.tx - e.x, e.ty - e.y) - m.g.rotation.y); this.fire.set(e.tower, 0.25); }
    }
    const by = e.by != null ? this.ents.get(e.by) : null, to = e.to != null ? this.ents.get(e.to) : null, fx = this.fx, zf = this.zf ?? 1;
    const dx = e.tx - e.x, dz = e.ty - e.y, q = Math.hypot(dx, dz) || 1, hx = dx / q, hz = dz / q, ax = e.x + ox, az = e.y + oz, bx = e.tx + ox, bz = e.ty + oz, seen = !by || by.obj.visible || (to && to.obj.visible);
    const mv = by ? by.uid * 5 + by.n : 0; if (by) { by.n++; by.first = false; }
    if (e.kind === 'melee') {
      if (seen && by) {
        const rot = Math.atan2(dx, dz), col = by.foe ? '#ffd9c4' : by.type === 'hero' ? '#fff0c0' : '#e4f3ff', one = (type, v, x, z, k) => {
          const kd = KIND(type); if (kd) { const arc = ARC[moveOf(kd, v)]; if (arc) fx.slash(x, 0.27 * zf * k, z, rot, arc, 0.52 * zf * k, col); else fx.lunge(x, 0.3 * zf * k, z, rot, 0.42 * zf * k, col); }
          else if (type === 'horseman') fx.slash(x, 0.5 * zf, z, rot, [0.5, v % 2 ? 1 : -1, 2.5], 0.6 * zf, col);
          else if (type === 'wolf') { for (const w of [-0.05, 0.05]) fx.slash(bx - hx * 0.24 + hz * w, 0.17 * zf, bz - hz * 0.24 - hx * w, rot, [1.2, v % 2 ? 1 : -1, 1.5], 0.24 * zf, '#ffffff'); } };
        const k = by.boss ? 1.35 : 1;
        if (by.type === 'hero') { const tt = by.obj.userData.escType; by.obj.userData.esc.forEach((_, i) => { const off = [[-0.32, 0.05], [0.32, 0.05], [0, -0.35]][i]; one(tt, mv + i, ax + Math.cos(rot) * off[0] * zf + hx * off[1], az - Math.sin(rot) * off[0] * zf + hz * off[1], 0.9); }); }
        else one(by.type, mv, ax, az, k);
        if (by.type === 'ram') { fx.ring(bx - hx * 0.4, bz - hz * 0.4, 0.6, '#ffe9c0', 0.3); this.#quake(bx, bz, 0.12); } else if (by.boss || by.type === 'mammoth') this.#quake(bx, bz, 0.1);
      }
      if (e.sk && by && seen) this.#cast(e, by, to, ax, az, bx, bz, hx, hz);
      for (const [uid, dmg] of e.sp || []) { const m = this.ents.get(uid); if (!m) continue; const px = m.obj.position.x - ax, pz = m.obj.position.z - az, l = Math.hypot(px, pz) || 1; this.#impact(m, dmg, px / l, pz / l, 'melee'); }
      if (to) this.#impact(to, e.dmg, hx, hz, 'melee', e.crit);
      else if (seen && e.crit) { this.#crack(bx - hx * 0.42, bz - hz * 0.42, e.tile, 2); this.#crit(bx, 0.7 * zf, bz, e.dmg); }
      else if (seen) this.#crack(bx - hx * 0.42, bz - hz * 0.42, e.tile, by?.type === 'ram' ? 2 : 1);
      return;
    }
    if (!seen && e.foe) return this.#land({ e, b: { x: bx, y: 0.14, z: bz }, hx, hz, kind: e.kind, mute: true });
    // 撃った瞬間：発砲炎と煙、弓は弦の風
    const gun = e.kind === 'bullet' || e.kind === 'ball' || e.kind === 'rocket', fly0 = by?.fly, reach = by ? (BIG[by.type] ? 0.42 : 0.36) * zf : 0, up = by ? (fly0 ? 0.62 : BIG[by.type] ? 0.36 : 0.32) * zf : e.h;
    const sx = ax + hx * reach, sz = az + hz * reach;
    if (gun) { const k = e.kind === 'bullet' ? 0.4 : 0.85; fx.flash(sx, up, sz, k * zf, '#ffd98a', 0.09); fx.puff(sx, up, sz, 0.13 * (k + 0.6), '#e6e2da', 0.6, 0.3, 0.5); if (k > 0.5) { fx.puff(sx - hx * 0.1, up, sz - hz * 0.1, 0.32, '#cfc9c0', 0.9, 0.35, 0.6); this.#quake(sx, sz, 0.06); } }
    else if (e.kind === 'laser') fx.flash(sx, up, sz, 0.5 * zf, '#8af6ff', 0.14);
    if (e.sk && by && seen) this.#cast(e, by, to, ax, az, bx, bz, hx, hz);
    const laser = e.kind === 'laser', shaft = e.kind === 'arrow' || e.kind === 'bolt', n = e.kind === 'arrow' && (e.tower != null || e.gun || e.by == null) ? 3 : by?.type === 'hero' ? 3 : 1;   /* 塔の矢は三本まとめて飛ぶ（傷は一本ぶん） */
    const ty = to ? (WILD_TOP[to.type] ? WILD_TOP[to.type] * to.sc * 0.55 : to.fly ? 0.68 : TALL[to.type] ? 0.44 : BIG[to.type] ? 0.3 : 0.24) * zf : 0.3, S = (shaft ? 2.3 : e.kind === 'ball' ? 2 : 2.1) * Math.min(1.35, zf);
    let life = 0;
    for (let i = 0; i < n; i++) {
      const obj = (this.pool[e.kind] ||= []).pop() || createWar(e.kind), w = i ? (i % 2 ? 1 : -1) * 0.13 : 0;
      const a = new THREE.Vector3(sx + hz * w, up, sz - hx * w), b = new THREE.Vector3(bx - hx * 0.07 + hz * w * 1.5, i && !to ? 0.05 : ty + (i ? (Math.random() - 0.5) * 0.14 : 0), bz - hz * 0.07 - hx * w * 1.5), d = a.distanceTo(b);
      obj.visible = true; obj.scale.set(laser ? 2.4 : S, laser ? 2.4 : S, laser ? d / 0.5 : S); obj.position.copy(laser ? a.clone().lerp(b, 0.5) : a); obj.lookAt(b); this.g.add(obj);
      const L = laser ? 0.16 : Math.max(0.09, d / (shaft ? 6.2 : e.kind === 'ball' ? 5.6 : e.kind === 'rocket' ? 5.2 : 15));
      this.shots.push({ obj, a, b, d, t: -i * 0.055, life: L, kind: e.kind, laser, arc: e.kind === 'ball' ? d * 0.2 : e.kind === 'arrow' ? d * 0.15 : e.kind === 'bolt' ? d * 0.04 : 0, foe: e.foe, e: i ? null : e, hx, hz, S, tail: laser ? null : fx.tail(e.kind) }); if (!i) life = L;
    }
    if (laser) fx.flash(bx, ty, bz, 0.6 * zf, '#8af6ff', 0.2);
    life /= Math.max(1, Math.min(this.sp || 1, 3));
    const hold = (m, dmg) => { if (!m) return; m.pend += dmg || 0; m.land = Math.max(m.land, this.t + life); };
    hold(to, e.dmg); for (const [uid, dmg] of e.sp || []) hold(this.ents.get(uid), dmg);
  }
  /** 弾が着いた：待たせておいた傷をここで見せる */
  #land(sh) {
    const e = sh.e, fx = this.fx, { x, y, z } = sh.b, shaft = sh.kind === 'arrow' || sh.kind === 'bolt', bang = sh.kind === 'ball' || sh.kind === 'rocket', to = e && e.to != null ? this.ents.get(e.to) : null;
    const give = (m, dmg, crit) => { if (!m) return; m.pend = Math.max(0, m.pend - (dmg || 0)); if (m.pend < 0.01) { m.pend = 0; m.land = 0; } if (!sh.mute) { const px = bang ? m.obj.position.x - x : sh.hx, pz = bang ? m.obj.position.z - z : sh.hz, q = Math.hypot(px, pz) || 1; this.#impact(m, dmg, bang && q > 0.12 ? px / q : sh.hx, bang && q > 0.12 ? pz / q : sh.hz, sh.kind, crit); } };
    if (e) { if (sh.mute) { if (to) this.#impact(to, e.dmg, sh.hx, sh.hz, sh.kind, e.crit); } else { give(to, e.dmg, e.crit); if (!to && e.crit) this.#crit(x, y + 0.5, z, e.dmg); for (const [uid, dmg] of e.sp || []) give(this.ents.get(uid), dmg); } }
    if (sh.mute) return false;
    if (e?.sk) this.sk.land(e.sk, x, y, z, sh.hx, sh.hz, this.zf ?? 1, (e.sp || []).map(([uid]) => this.ents.get(uid)).filter(Boolean).map((m) => [m.obj.position.x, y, m.obj.position.z]));
    if (bang) { fx.boom(x, z, sh.kind === 'ball' ? 0.85 : 1, y); this.#quake(x, z, 0.13); if (e?.tile != null) this.#crack(x, z, e.tile, 1.6); }
    else if (e && !to) this.#crack(x - sh.hx * 0.35, z - sh.hz * 0.35, e.tile, 0.8);
    else if (sh.kind === 'bullet') fx.spark(x, y, z, -sh.hx, -sh.hz, 3, '#ffe08a', 0.8);
    if (!shaft) return false;
    /* 矢は刺さって、しばらく残る */
    const body = e && to && !this.#gone(to) ? to.obj : null; if (body) { body.updateWorldMatrix(true, false); body.attach(sh.obj); } else if (!e || !to) { sh.obj.position.y = Math.max(0.06, sh.obj.position.y); fx.puff(x, 0.06, z, 0.1, '#e2d5b8', 0.4, 0.15, 0.5); }
    this.stuck.push({ obj: sh.obj, kind: sh.kind, until: this.t + (body ? 3.5 : 5) }); if (this.stuck.length > 40) this.#unstick(this.stuck.shift());
    return true;
  }
  #gone(e) { return this.ents.get(e.uid) !== e; }
  #unstick(q) { q.obj.removeFromParent(); (this.pool[q.kind] ||= []).push(q.obj); }
  /** 技の効き目の印：気絶は回る星、足止めは氷の輪、燃えていれば体から炎 */
  #ails(s, ox, oz) {
    const zf = this.zf ?? 1; let n = 0;
    for (const f of s.foes || []) { if (f.dead || !(f.stun > 0 || f.slow > 0 || f.burn > 0) || n > 20 || !fogVis(s, f.x, f.y)) continue; const e = this.ents.get(f.uid); if (!e || e.land > this.t) continue; n++;   /* 弾が着くまでは出さない */ const p = e.obj.position, big = BIG[f.type] ? 1.35 : 1;
      if (f.stun > 0) this.sk.dizzy(p.x, p.y + (e.top || 0.6) - 0.06, p.z, f.uid, zf * big);
      if (f.slow > 0) this.sk.chill(p.x, p.z, f.uid, zf * big, f.slow);
      if (f.burn > 0) for (let i = 0; i < 3; i++) { const a = i * 2.1 + f.uid; this.blaze.put(p.x + Math.cos(a) * 0.09 * zf * big, 0.03 + i * 0.05, p.z + Math.sin(a) * 0.09 * zf * big, 0.26 * zf * big, 0.5 * zf * big, (f.uid * 0.37 + i * 0.6) % 3, Math.min(1, f.burn * 2)); } }
  }
  /** 技の一撃：打ち手・的・巻き込んだ敵の場所をそろえて、演出に渡す */
  #cast(e, by, to, ax, az, bx, bz, hx, hz) {
    const zf = this.zf ?? 1, y = (m) => (m.fly ? 0.68 : TALL[m.type] ? 0.44 : 0.28) * zf, sp = (e.sp || []).map(([uid]) => this.ents.get(uid)).filter(Boolean).map((m) => [m.obj.position.x, y(m), m.obj.position.z]);
    this.sk.strike(e.sk, { x: ax, z: az, tx: bx, tz: bz, ty: to ? y(to) : 0.28 * zf, hx, hz, rot: Math.atan2(hx, hz), up: (by.fly ? 0.62 : BIG[by.type] ? 0.36 : 0.32) * zf, zf, sp, uid: e.by });
    this.sk.title(e.sk, ax, (by.top || 0.7) + 0.5 * zf, az, 0.36 * Math.min(1.5, zf));
  }
  /** battle.js の出来事を画面に反映する */
  event(e, s, ox, oz) {
    const v = this.view;
    if (e.t === 'campDown') {
      this.cheerUntil = this.t + 6;
      v.burst(e.x, e.y, 30, '#6d6258');
    }
    if (e.t === 'shot') this.#shot(e, ox, oz);
    else if (e.t === 'gone') { const q = this.ents.get(e.uid); if (q) q.gone = true; }   /* 荷を持ったまま去った：倒れずに消える */
    else if (e.t === 'scorch') { const q = this.ents.get(e.uid); if (q && fogVis(s, e.x, e.y)) { this.fx.num(e.x + ox, 0.55 * (this.zf ?? 1), e.y + oz, numTxt(e.dmg), 'hit', 0.85); v.burst(e.x - 0.5, e.y - 0.5, 4, '#ff9a3a'); } }
    else if (e.t === 'regain') this.fx.num(e.x + ox, 0.85 * (this.zf ?? 1), e.y + oz, `取り返した +${e.n}`, 'gain', 1.2);
    else if (e.t === 'hunt') { this.fx.num(e.x + ox, 0.85 * (this.zf ?? 1), e.y + oz, `🍖+${e.n}`, 'gain', 1.25); v.burst(e.x - 0.5, e.y - 0.5, 5, '#e8d2a0'); }
    else if (e.t === 'raze') {
      v.burst(e.x, e.y, 22, '#6d6258');
      const obj = createWar('rubble');
      obj.position.set(e.x + 0.5 + ox, 0, e.y + 0.5 + oz); obj.rotation.y = Math.random() * 6.28;
      // 焼け跡：黒く焦げた地面が残り、しばらく燻る
      let scorch = null;
      if (e.burn) {
        scorch = new THREE.Mesh(SCORCH_GEO, new THREE.MeshBasicMaterial({ color: '#15110e', transparent: true, opacity: 0.7, depthWrite: false }));
        scorch.rotation.x = -Math.PI / 2; scorch.position.y = 0.025; scorch.renderOrder = 1;
        obj.add(scorch);
        obj.traverse((o) => { if (o.isMesh && o !== scorch) { o.material = o.material.clone(); o.material.color.multiplyScalar(0.35); } });
      }
      this.g.add(obj); this.props.push({ obj, until: this.t + (e.burn ? 70 : 45), tile: e.y * s.w + e.x, scorch, x: e.x + 0.5, y: e.y + 0.5, born: this.t });
    } else if (e.t === 'loot') v.burst(e.x, e.y, 4, '#ffd166');
    else if (e.t === 'down') v.burst(e.x - 0.5, e.y - 0.5, 10, '#ffffff');
  }
  update(dt, sp, s, ox, oz, sel) {
    if (!s || !s.units) return;
    this.t += dt; this.sp = sp;
    { const v = this.view, d = v.camera.position.distanceTo(v.controls.target); this.zf = Math.max(1, Math.min(1.7, d / 11)); this.pinK = 2 * Math.tan(v.camera.fov * Math.PI / 360) / Math.max(1, v.canvas.clientHeight || innerHeight); const c = document.body.classList; this.quiet = c.contains('cine') || c.contains('filming') || c.contains('filmhold'); }
    { const m = this.view.camera.matrixWorld.elements; Bar.rx = m[0]; Bar.ry = m[1]; Bar.rz = m[2]; }
    this.#corpses(dt);
    this.era = s.era || 0;
    this.hero = s.units.find((u) => u.type === 'hero' && !u.down) || null;
    this.#puffStep(dt); this.fx.update(dt, Math.min(1.5, this.zf)); if (!this.sk.on && s.b.some((b) => b && b.sk)) this.sk.warm();
    for (let i = this.stuck.length - 1; i >= 0; i--) if (this.t > this.stuck[i].until) this.#unstick(this.stuck.splice(i, 1)[0]);
    for (const [i, j] of this.jolts) { j.t += dt; const k = 1 - j.t / 0.32; if (k <= 0 || this.view.models.get(i)?.g !== j.g) { j.g.position.x = j.x; j.g.position.z = j.z; this.jolts.delete(i); continue; } j.g.position.x = j.x + Math.sin(j.t * 62) * 0.028 * k * Math.min(1.6, j.k); j.g.position.z = j.z + Math.cos(j.t * 51) * 0.018 * k; }   /* 叩かれた建物の揺れ */
    // 選んだ兵が狙っている的に、赤い輪を出す
    { this.aims ||= []; let n = 0; const done = new Set();
      for (const u of s.units) {
        if (!u.tgt || !sel || !sel.includes(u.uid)) continue;
        const tu = u.tgt.f ?? u.tgt.w, key = tu != null ? 'f' + tu : 'c' + u.tgt.cx + ',' + u.tgt.cy; if (done.has(key)) continue; done.add(key);
        const f = tu != null ? (u.tgt.f != null ? s.foes : s.wild || []).find((q) => q.uid === tu) : null; if (tu != null && !f) continue;
        let m = this.aims[n]; if (!m) { m = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff3b3b', transparent: true, opacity: 0.9, depthWrite: false, depthTest: false })); m.renderOrder = 6; this.g.add(m); this.aims[n] = m; }
        n++; m.visible = true; m.position.set((f ? f.x : u.tgt.cx + 0.5) + ox, 0.06, (f ? f.y : u.tgt.cy + 0.5) + oz); m.scale.setScalar((f ? 0.34 : 0.7) * (1 + 0.12 * Math.sin(this.t * 8)) * this.zf); m.rotation.y = this.t;
      }
      for (let k = n; k < this.aims.length; k++) this.aims[k].visible = false; }
    // 率いている範囲の輪：戦士か敵が近くにいるとき、または主人公を選んでいるときに出す
    if (!this.lead) { this.lead = new THREE.Mesh(LEAD_GEO, new THREE.MeshBasicMaterial({ color: '#ffd166', transparent: true, opacity: 0, depthWrite: false })); this.lead.renderOrder = 2; this.lead.scale.setScalar(LEAD_R); this.g.add(this.lead); }
    { const h = this.hero, near = h && (s.units.some((u) => u !== h && Math.hypot(u.x - h.x, u.y - h.y) <= LEAD_R) && s.foes.some((f) => Math.hypot(f.x - h.x, f.y - h.y) <= 7) || (sel && sel.includes(h.uid)));
      const m = this.lead.material; m.opacity += ((near ? 0.55 + 0.2 * Math.sin(this.t * 3) : 0) - m.opacity) * Math.min(1, dt * 5);
      this.lead.visible = m.opacity > 0.02; if (h) this.lead.position.set(h.x + ox, 0.035, h.y + oz); }
    const seen = new Set();
    this.#syncList(s.units, false, s, ox, oz, dt, sel, seen);
    this.#syncList(s.foes, true, s, ox, oz, dt, null, seen);
    this.#syncList(s.wild || [], 'wild', s, ox, oz, dt, null, seen);
    for (const [uid, e] of this.ents) if (!seen.has(uid)) {
      if (e.land > this.t) { mark(e.obj, 'idle'); e.obj.userData.animate?.(this.t, e.foe === 'wild' ? false : 'idle'); settle(e.obj, dt, 0.22); if (e.glow > 0) { e.glow -= dt; if (e.glow <= 0) this.#unglow(e); } e.bar.set(e.bar.x, e.bar.y, e.bar.z, e.pend / Math.max(1, e.max || 1), e.bar.on, e.bar.w); e.bar.step(dt); continue; }   /* とどめの弾がまだ飛んでいる：着いてから倒れる */
      this.g.remove(e.base); if (e.pin) this.g.remove(e.pin); this.ents.delete(uid); this.#unglow(e);
      if (e.obj.visible && this.t > 1 && !e.gone) {
        const o = e.obj, fw = Math.sin(e.rot) * e.hx + Math.cos(e.rot) * e.hz, mach = MACHINE.has(e.type), push = mach ? 0.05 : BEAST.has(e.type) ? 0.16 : 0.34; if (e.bar.on) e.bar.set(e.bar.x, e.bar.y, e.bar.z, 0, true, e.bar.w); o.rotation.set(0, e.rot, 0);
        mark(o, 'dead'); (this.corpses ||= []).push({ obj: o, idle: e.foe === 'wild' ? false : 'idle', bar: e.bar, t: 0, x: o.position.x, z: o.position.z, hx: e.hx * push, hz: e.hz * push, dir: fw > 0.3 ? 1 : -1, sc: o.scale.x, side: uid % 2 ? 1 : -1, fly: e.fly, zf: this.zf ?? 1, big: !!BIG[e.type], kind: mach ? 'machine' : BEAST.has(e.type) ? 'beast' : 'man' });
        if (e.boss) { this.fx.ring(o.position.x, o.position.z, 1.7, '#ffd166', 0.7); this.fx.flash(o.position.x, 0.4, o.position.z, 1.8, '#ffe6a0', 0.3); this.fx.spark(o.position.x, 0.4, o.position.z, 1, 0, 14, '#ffd166', 1.5); this.fx.spark(o.position.x, 0.4, o.position.z, -1, 0, 14, '#ffd166', 1.5); this.#quake(o.position.x, o.position.z, 0.3); }
        if (this.corpses.length > 40) { const c = this.corpses.shift(); this.g.remove(c.obj); c.bar?.dispose(this.g); }
      } else { this.g.remove(e.obj); e.bar.dispose(this.g); }
    }
    // 選択の輪
    const n = sel ? sel.length : 0;
    while (this.rings.length < n) { const r = new THREE.Mesh(this.ringGeo, this.ringMat); r.renderOrder = 4; this.g.add(r); this.rings.push(r); }
    this.rings.forEach((r, k) => {
      const u = k < n && s.units.find((q) => q.uid === sel[k]);
      r.visible = !!u;
      if (u) { r.position.set(u.x + ox, 0.03, u.y + oz); r.scale.setScalar(1 + Math.sin(this.t * 5) * 0.06); }
    });
    /* 十字砲火で足が止まっている敵：黄色い輪が縮みながら点滅する */
    { const pin = (s.foes || []).filter((f) => f.pin > 0 && !f.dead && fogVis(s, f.x, f.y)); this.pinRings ||= [];
      while (this.pinRings.length < Math.min(24, pin.length)) { const r = new THREE.Mesh(this.ringGeo, (this.pinMat ||= new THREE.MeshBasicMaterial({ color: '#ffd84a', transparent: true, opacity: 0.95, depthTest: false }))); r.renderOrder = 4; this.g.add(r); this.pinRings.push(r); }
      this.pinRings.forEach((r, k) => { const f = pin[k]; r.visible = !!f; if (f) { r.position.set(f.x + ox, 0.035, f.y + oz); r.scale.setScalar((BIG[f.type] || 1) * (1.25 + Math.sin(this.t * 14 + k) * 0.22)); } }); }
    this.sk.update(dt, this.zf ?? 1, (uid) => { const q = this.ents.get(uid), u = s.units.find((v) => v.uid === uid); return q && u && u.brace > 0 ? q.obj.position : null; }, this.blaze); this.#ails(s, ox, oz);
    /* 大侵攻の入り口：予告のあいだ、赤い輪が脈打つ */
    { const r = s.raid, gs = (s.shipRaid && s.tick < s.shipRaid.until && s.shipRaid.gates) || [];   /* 予告のあいだ、出る砦は見せない（どの方角から来るかは、出てくるまで分からない） */   /* 次の波で出る砦：予告のあいだ、赤い輪が脈打つ */
      this.gateRings ||= [];
      while (this.gateRings.length < gs.length) { const r = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.95, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff3b3b', transparent: true, opacity: 0.8, depthTest: false })); r.renderOrder = 41; const beam = beamGlow('#ff4a3a', 0.2, 5, 0.55); beam.material.depthTest = false; beam.renderOrder = 41;   /* 霧（40）より手前に。来る方角の知らせが、霧に沈まないように */ r.userData.beam = beam; this.g.add(r, beam); this.gateRings.push(r); }
      this.gateRings.forEach((r, k) => { const g = gs[k]; r.visible = !!g; if (g) { const p = (this.t * 0.9 + k * 0.5) % 1; r.position.set(g.x + 0.5 + ox, 0.06, g.y + 0.5 + oz); r.scale.setScalar(0.6 + p * 1.6); r.material.opacity = 0.9 * (1 - p); r.userData.beam.position.set(g.x + 0.5 + ox, 0, g.y + 0.5 + oz); r.userData.beam.material.opacity = 0.5 + 0.2 * Math.sin(this.t * 6 + k); { const w = Math.min(4, Math.max(1, this.view.camera.position.distanceTo(r.position) / 9)); r.userData.beam.scale.set(w, Math.sqrt(w), w); } }   /* 引いて見ても、細い糸にならない */ r.userData.beam.visible = !!g; }); }
    /* 選んだ敵・敵の拠点の赤い輪 */
    { const q = this.selFoe, f = q && q.foe != null ? s.foes.find((x) => x.uid === q.foe && !x.dead) : q && q.wild != null ? (s.wild || []).find((x) => x.uid === q.wild && !x.dead) : null, c = q && q.camp != null ? s.camps.find((x) => x.uid === q.camp && !x.dead) : null;
      if (!this.foeRing) { this.foeRing = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color: '#ff5a4a', transparent: true, opacity: 0.95, depthTest: false })); this.foeRing.renderOrder = 41; this.campSel = new THREE.Mesh(new THREE.RingGeometry(1.26, 1.34, 48).rotateX(-Math.PI / 2), this.foeRing.material); this.campSel.renderOrder = 41; this.g.add(this.foeRing, this.campSel); }
      this.foeRing.visible = !!f; this.campSel.visible = !f && !!c;
      if (f) { this.foeRing.position.set(f.x + ox, 0.03, f.y + oz); this.foeRing.scale.setScalar(1.15 + Math.sin(this.t * 5) * 0.07); }
      else if (c) { this.campSel.position.set(c.x + 0.5 + ox, 0.05, c.y + 0.5 + oz); this.campSel.scale.setScalar(1 + Math.sin(this.t * 4) * 0.04); } }
    if (this.banner && this.banner.visible) { this.banner.userData.animate?.(this.t); if (this.t > this.bannerUntil) this.banner.visible = false; }
    // 弾
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const sh = this.shots[i];
      sh.t += dt * Math.max(1, Math.min(sp, 3));
      const k = sh.t / sh.life;
      if (k < 0) { sh.obj.visible = false; continue; } sh.obj.visible = true;
      const at = (q, v) => { v.lerpVectors(sh.a, sh.b, q); v.y += Math.sin(q * Math.PI) * sh.arc; return v; };
      if (k >= 1) {
        if (!sh.laser) at(1, sh.obj.position); this.fx.tailEnd(sh.tail); this.shots.splice(i, 1);
        if (!this.#land(sh)) { sh.obj.visible = false; this.g.remove(sh.obj); this.pool[sh.kind].push(sh.obj); }
        continue;
      }
      if (sh.laser) { const q = 1 - k; sh.obj.scale.x = sh.obj.scale.y = 2.6 * (0.35 + q); continue; }
      at(k, sh.obj.position); sh.obj.lookAt(at(Math.min(1.02, k + 0.03), (this.v0 ||= new THREE.Vector3())));   /* 放物線の向きへ、やじりが傾く */
      this.fx.tailTo(sh.tail, sh.obj, k * sh.d, Math.min(1.4, this.zf));
      if (sh.kind === 'ball' || sh.kind === 'rocket') { sh.sm = (sh.sm || 0) - dt; if (sh.sm <= 0) { sh.sm = 0.035; const q = sh.obj.position; this.fx.puff(q.x, q.y, q.z, sh.kind === 'rocket' ? 0.16 : 0.11, sh.kind === 'rocket' ? '#f1ece4' : '#8d867c', 0.55, 0.1, 0.55); if (sh.kind === 'rocket') this.fx.flash(q.x, q.y, q.z, 0.22, '#ffa640', 0.08, true); } }
    }
    this.#flames(dt);
    // 塔の反動・発光
    for (const [i, left] of this.fire) {
      const m = this.view.models.get(i);
      if (m) m.g.userData.animate?.(this.t, left > 0);
      if (left <= 0) this.fire.delete(i); else this.fire.set(i, left - dt);
    }
    // 瓦礫・予告の旗・建物の体力
    for (let i = this.props.length - 1; i >= 0; i--) {
      const p = this.props[i];
      if (this.t > p.until || s.b[p.tile]) { this.g.remove(p.obj); if (p.scorch) p.scorch.material.dispose(); this.props.splice(i, 1); continue; }
      if (p.scorch) {
        const left = p.until - this.t;
        p.scorch.material.opacity = 0.7 * Math.min(1, left / 15);
        if (this.t - p.born < 30 && Math.random() < dt * 2.5) this.view.smoke(p.x, p.y, false);   // 燻る煙
      }
    }
    // 敵の拠点：傷むほど崩れ、敵を出している間は光る
    this.camps ||= new Map(); this.ruins ||= [];
    const seenC = new Set();
    for (const c of s.camps || []) {
      seenC.add(c.uid);
      let e = this.camps.get(c.uid);
      if (!e) { if (!room()) continue;
        const obj = spend(() => createCamp(CAMP_ID[c.tier] || 'den')); obj.scale.setScalar(CAMP_SC); obj.rotation.y = Math.atan2(s.cx - c.x, s.cy - c.y);
        this.g.add(obj);
        const ring = new THREE.Mesh(CAMP_RING, new THREE.MeshBasicMaterial({ color: '#ff3b3b', transparent: true, opacity: 0.8, depthWrite: false }));
        const beam = beamGlow('#ff4a3a', 0.24, 3.2, 0.25);
        ring.renderOrder = 2; beam.renderOrder = 3; this.g.add(ring, beam);
        e = { obj, ring, beam, bar: new Bar(this.g, '#ff5a5a'), born: this.t };
        this.camps.set(c.uid, e);
      }
      const grow = Math.min(1, (this.t - e.born) / 0.9), hitK = c.hit != null && s.tick - c.hit < 1 ? 1 + Math.sin(this.t * 40) * 0.025 : 1;
      e.obj.position.set(c.x + 0.5 + ox, 0, c.y + 0.5 + oz);
      e.obj.scale.setScalar(CAMP_SC * (0.2 + 0.8 * grow * (2 - grow)) * hitK);
      const pulse = 0.5 + 0.5 * Math.sin(this.t * (c.alert || c.cd < 3 ? 9 : 3));
      e.ring.position.set(c.x + 0.5 + ox, 0.03, c.y + 0.5 + oz); e.ring.scale.setScalar(1 + pulse * 0.08); e.ring.material.opacity = 0.45 + 0.4 * pulse;
      e.beam.position.set(c.x + 0.5 + ox, 0, c.y + 0.5 + oz); e.beam.material.opacity = 0.14 + 0.16 * pulse;
      { const sv = c.fort || fogSeen(s, c.x + 0.5, c.y + 0.5); e.obj.visible = sv; e.ring.visible = e.beam.visible = sv && !c.ruin; e.hid = !sv || !!c.ruin;
        /* 落とした砦は、建て直されるまで残骸だけを見せる */
        if (c.ruin && !e.wreck) { const w = e.wreck = createCampRuin(c.tier); w.scale.setScalar(CAMP_SC * 1.32); w.position.set(c.x + 0.5 + ox, 0, c.y + 0.5 + oz); w.rotation.y = e.obj.rotation.y; this.g.add(w); }
        else if (!c.ruin && e.wreck) { this.g.remove(e.wreck); e.wreck = null; e.born = this.t; }
        if (e.wreck) { e.obj.visible = false; e.wreck.visible = sv; e.wreck.userData.animate?.(this.t); } }   /* 砦は霧の中でも見える。壊れているあいだは輪もバーも出さない */
      e.obj.userData.setDamage?.(c.ruin ? 1 : 1 - c.hp / c.max); e.obj.userData.setAlert?.(!!c.alert || c.cd < 3);
      e.obj.userData.animate?.(this.t);
      e.bar.set(c.x + 0.5 + ox, (e.obj.userData.height || 0.8) * CAMP_SC + 0.25, c.y + 0.5 + oz, c.hp / c.max, !e.hid, 0.9); e.bar.step(dt);
      if (c.hp < c.max * 0.6 && Math.random() < dt * 3) this.view.smoke(c.x + 0.5, c.y + 0.5, c.hp < c.max * 0.3);
    }
    for (const [id, e] of this.camps) if (!seenC.has(id)) { if (e.wreck) { const w = e.wreck.position; if ((s.camps || []).some((c) => Math.hypot(c.x + 0.5 + ox - w.x, c.y + 0.5 + oz - w.z) < 1)) this.g.remove(e.wreck); else this.ruins.push({ obj: e.wreck, until: this.t + 45 }); }   /* 別の場所に建て直されたら、跡はしばらく残す */ this.g.remove(e.obj, e.ring, e.beam); e.ring.material.dispose(); e.beam.material.dispose(); e.bar.dispose(this.g); this.camps.delete(id); }
    for (let i = (this.ruins ||= []).length - 1; i >= 0; i--) { const r = this.ruins[i]; r.obj.userData.animate?.(this.t); if (this.t > r.until) { this.g.remove(r.obj); this.ruins.splice(i, 1); } }
    for (const sc of this.scaf.values()) sc.userData.animate(this.t, sc.userData.k);
    for (const bar of this.bbars.values()) bar.step(dt);
    this.acc += dt;
    if (this.acc > 0.2) {
      this.acc = 0;
      const live = new Set();
      for (let i = 0; i < s.b.length; i++) {
        const b = s.b[i];
        if (!b || b.hp == null) continue;
        live.add(i);
        let bar = this.bbars.get(i);
        if (!bar) { bar = new Bar(this.g, '#ffb14a'); this.bbars.set(i, bar); }
        const k = b.hp / bldMaxHp(B[b.id]);
        // 直している間は足場を組む（戦いの最中・燃えている間・道や壁は除く）
        { const d0 = B[b.id], want = !s.raid?.live && !b.fire && !b.flood && !d0.fixed && !d0.wall && !d0.levee && !d0.bridge;
          let sc = this.scaf.get(i);
          const kind = s.era < 2 ? 'scaffold_wood' : s.era < 4 ? 'scaffold_timber' : 'scaffold_steel';
          if (sc && sc.userData.kind !== kind) { this.g.remove(sc); this.scaf.delete(i); sc = null; }   /* 時代が変わったら組み直す */
          if (want && !sc) { sc = createScaffold(kind); sc.userData.kind = kind; sc.position.set((i % s.w) + 0.5 + ox, 0, ((i / s.w) | 0) + 0.5 + oz); sc.userData.k = k; this.g.add(sc); this.scaf.set(i, sc); }
          else if (!want && sc) { this.g.remove(sc); this.scaf.delete(i); }
          if (sc) sc.userData.k = k; }
        if (B[b.id].fixed) bar.set((i % s.w) + ox, 1.75, ((i / s.w) | 0) + oz, k, true, 1.5);   /* 集落：大きく、高く */
        else bar.set((i % s.w) + 0.5 + ox, 0.95, ((i / s.w) | 0) + 0.5 + oz, k, true, 0.6);
        // 傷んだ建物は煙を上げ、半分を切ると燃える
        if ((k < 0.8 || b.fire) && !B[b.id].bridge && (k < 0.5 || b.fire || Math.random() < 0.5)) this.view.smoke((i % s.w) + 0.5, ((i / s.w) | 0) + 0.5, k < 0.5 || !!b.fire);
        this.#ignite(i, b.fire ? Math.min(1, 0.55 + b.fire / 12) : k < 0.5 && !B[b.id].bridge && !B[b.id].wall ? 0.5 : 0, b.fire ? 6 : 2);
        if (b.fire) this.view.blaze((i % s.w) + 0.5, ((i / s.w) | 0) + 0.5);
      }
      for (const [i, bar] of this.bbars) if (!live.has(i)) { bar.dispose(this.g); this.bbars.delete(i); }
      for (const [i, sc] of this.scaf) if (!live.has(i)) { this.g.remove(sc); this.scaf.delete(i); }
    }
  }
}
