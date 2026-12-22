// 侵攻と防衛の表示：主人公・兵・敵・弾・体力バー・選択の輪（モデルは war.js）
import * as THREE from 'three';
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
import { createCamp, createCampRuin } from './camps.js';
import { createScaffold } from './scaffold.js';
import { createScene } from './scenes.js';
import { createActor } from './life.js';
import { createKeepsake } from './keepsake.js';
import { BUILDINGS as B, UNITS, FOES, UNIT_OF_ERA } from './data.js';
import { visible as fogVis, seen as fogSeen } from './fog.js';
import { unitMaxHp, bldMaxHp } from './battle.js';

const SC = 2.3;   // 兵の見やすさ（建物の間でも目立つ大きさ）
const CAMP_ID = ['den', 'warcamp', 'fort', 'outpost', 'hive'], CAMP_SC = 1.7;
// 敵の拠点の目印：足もとの赤い輪と、遠くからでも見える光の柱
// 兵と敵の足もとの印（味方は青、主人公は金、敵は赤）。引いた画面でも見分けられる
const BASE_GEO = new THREE.CircleGeometry(0.2, 20).rotateX(-Math.PI / 2);
const PUFF_GEO = new THREE.CircleGeometry(0.09, 10).rotateX(-Math.PI / 2);
const BASE_MAT = { foe: new THREE.MeshBasicMaterial({ color: '#ff3b3b', transparent: true, opacity: 0.55, depthWrite: false }), unit: new THREE.MeshBasicMaterial({ color: '#4aa8ff', transparent: true, opacity: 0.55, depthWrite: false }), hero: new THREE.MeshBasicMaterial({ color: '#ffd166', transparent: true, opacity: 0.6, depthWrite: false }) };
// 主人公が率いている範囲（この中の戦士と塔は強くなる）と、率いられている戦士の印
const LEAD_R = 2.5;
const LEAD_GEO = new THREE.RingGeometry(0.975, 1, 64).rotateX(-Math.PI / 2);
BASE_MAT.led = new THREE.MeshBasicMaterial({ color: '#ffd166', transparent: true, opacity: 0.7, depthWrite: false });
const CAMP_RING = new THREE.RingGeometry(0.78, 0.9, 40).rotateX(-Math.PI / 2);
const CAMP_BEAM = new THREE.CylinderGeometry(0.05, 0.16, 3.2, 10, 1, true).translate(0, 1.6, 0);
const BIG = { cannon: 1.1, artillery: 1.15, missile: 1.15, tank: 1.15, mech: 1.1, ram: 1.15, armored: 1.15, warmech: 1.1, horseman: 1.3 };
let white = null;
const tex = () => (white ||= new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1)) && ((white.needsUpdate = true), white);

class Bar {
  static rx = 1; static ry = 0; static rz = 0;   /* 画面の右向き（カメラから毎フレーム入れる） */
  constructor(parent, color) {
    this.bg = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex(), color: '#10141c', depthTest: false, transparent: true, opacity: 0.8 }));
    this.fg = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex(), color, depthTest: false })); this.color = color;
    for (const sp of [this.bg, this.fg]) { sp.renderOrder = 6; parent.add(sp); }
    this.bg.renderOrder = 5;
    this.bg.visible = this.fg.visible = false;
  }
  set(x, y, z, k, show, w = 0.34) {
    show = !!show;
    this.bg.visible = this.fg.visible = show;
    if (!show) return;
    k = Math.max(0, Math.min(1, k));
    this.bg.scale.set(w + 0.02, 0.055, 1); this.fg.scale.set(Math.max(0.001, w * k), 0.035, 1);
    this.fg.center.set(0, 0.5);   /* 左端が基準 */
    this.fg.material.color.set(k > 0.5 ? this.color : k > 0.25 ? '#ffb14a' : '#ff5a5a');   /* 減ると黄、さらに減ると赤 */
    this.bg.position.set(x, y, z); this.fg.position.set(x - Bar.rx * w / 2, y - Bar.ry * w / 2, z - Bar.rz * w / 2);
  }
  dispose(parent) { parent.remove(this.bg, this.fg); }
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
    this.t = 0; this.acc = 0;
    this.warn = null; this.banner = null;
  }
  reset() {
    for (const e of this.ents.values()) { this.g.remove(e.obj, e.base); e.bar.dispose(this.g); }
    for (const r of this.pinRings || []) r.visible = false;
    this.ents.clear();
    for (const c of this.corpses || []) this.g.remove(c.obj); this.corpses = [];
    for (const sh of this.shots) this.g.remove(sh.obj);
    this.shots.length = 0;
    for (const p of this.props) this.g.remove(p.obj);
    this.props.length = 0;
    for (const b of this.bbars.values()) b.dispose(this.g);
    this.bbars.clear();
    for (const sc of this.scaf.values()) this.g.remove(sc); this.scaf.clear();
    for (const e of (this.camps || new Map()).values()) { this.g.remove(e.obj, e.ring, e.beam); e.bar.dispose(this.g); }
    this.camps?.clear();
    for (const r of this.ruins || []) this.g.remove(r.obj);
    this.ruins = [];
  }
  #make(o, foe) {
    let obj;
    if (o.type === 'hero') {
      obj = new THREE.Group();
      const era = this.era || 0, walk = createHeroWalk3(era) || actor('scientist'), pose = (createHeroScene3(era) || createHeroScene2() || createScene('hero'));
      walk.scale.setScalar(1.15); pose.scale.setScalar(1.05);
      // 家族を思う姿：夜は写真、昼に長く立ち止まると石板の絵か、遠くを眺める
      const keep = { photo: heroKeep('hero_photo', era), sketch: heroKeep('hero_sketch', era), wave: heroKeep('hero_wave', era) };
      for (const k of Object.values(keep)) { k.scale.setScalar(1.05); k.visible = false; }
      obj.add(walk, pose, ...Object.values(keep));
      obj.userData = { walk, pose, keep, still: 0, esc: [], escType: null, era };
    } else obj = createWar(o.type);
    const sc = SC * (BIG[o.type] ? BIG[o.type] / 1.3 : 1);
    obj.scale.setScalar(sc);
    this.g.add(obj);
    const base = new THREE.Mesh(BASE_GEO, BASE_MAT[foe ? 'foe' : o.type === 'hero' ? 'hero' : 'unit']); base.renderOrder = 2; this.g.add(base);
    let pin = null; if (!foe) { pin = new THREE.Sprite(pinMat('・', false, false)); pin.center.set(0.5, 0); pin.renderOrder = o.type === 'hero' ? 9 : 8; this.g.add(pin); }
    return { obj, base, pin, type: o.type, foe, sc, bar: new Bar(this.g, foe ? '#ff5a5a' : o.type === 'hero' ? '#ffd166' : '#6fd08c'), rot: o.a || 0 };
  }
  #corpses(dt) {
    const list = this.corpses; if (!list || !list.length) return;
    for (let i = list.length - 1; i >= 0; i--) {
      const c = list[i], o = c.obj; c.t += dt;
      const a = Math.min(1, c.t / 0.42), fall = a * a;                       /* 倒れはじめはゆっくり、最後は速く */
      const bounce = c.t > 0.42 && c.t < 0.7 ? Math.sin(((c.t - 0.42) / 0.28) * Math.PI) * 0.09 : 0;   /* 地面で一度はずむ */
      o.rotation.x = -(Math.PI / 2) * (fall - bounce);
      o.rotation.z = c.side * 0.35 * fall;
      if (c.fly) o.rotation.y += dt * 9 * (1 - a);                           /* 飛ぶ敵は、回りながら落ちる */
      const sink = Math.max(0, (c.t - 1.7) / 0.9);
      o.position.y = (c.fly ? -0.32 * fall : 0.04 * fall) - sink * 0.3;
      o.scale.setScalar(c.sc * (1 - 0.35 * sink));
      if (sink >= 1) { this.g.remove(o); list.splice(i, 1); }
    }
  }
  #syncList(list, foe, s, ox, oz, dt, sel, seen) {
    for (const o of list) {
      let e = this.ents.get(o.uid);
      /* 時代が進んだら、主人公を年を重ねた姿に作り替える */
      if (e && (e.type !== o.type || (o.type === 'hero' && e.obj.userData.era !== (this.era || 0)))) { this.g.remove(e.obj, e.base); if (e.pin) this.g.remove(e.pin); e.bar.dispose(this.g); e = null; }
      if (!e) { e = this.#make(o, foe); e.born = this.t; this.ents.set(o.uid, e); }
      seen.add(o.uid);
      const obj = e.obj, x = o.x + ox, z = o.y + oz;
      let df = (o.a ?? e.rot) - e.rot;
      while (df > Math.PI) df -= 2 * Math.PI;
      while (df < -Math.PI) df += 2 * Math.PI;
      e.rot += df * Math.min(1, dt * 10);
      obj.position.set(x, 0, z);
      obj.rotation.y = e.rot;
      /* 引くほど大きく描く（最大1.7倍）。寄ったときは元の大きさ */
      const zf = this.zf ?? 1;
      /* 出てきたとき：小さいところから、少し行きすぎてから元の大きさへ */
      const age = (this.t - e.born) / 0.45, pop = age >= 1 || !(this.t > 1) ? 1 : 1 + 2.7 * Math.pow(age - 1, 3) + 1.7 * Math.pow(age - 1, 2);
      obj.scale.setScalar(e.sc * zf * Math.max(0.05, pop));
      if (!foe && o.type !== 'hero') { const h = this.hero; e.base.material = h && Math.hypot(h.x - o.x, h.y - o.y) <= LEAD_R ? BASE_MAT.led : BASE_MAT.unit; }
      e.base.position.set(x, FOES[o.type]?.fly ? 0.03 : 0.028, z); e.base.scale.setScalar((BIG[o.type] ? 1.5 : 1) * (0.8 + zf * 0.5)); e.base.visible = !o.down;
      const act = o.down ? 'idle' : o.act || 'idle';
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
          u.esc.forEach((q, k) => { q.visible = !o.down; q.userData.animate?.(this.t + k * 0.21, act); }); }
        // 立ち止まって 6 秒で、夜は写真を見つめる。昼は 14 秒で絵か遠望（立ち止まるたびにどちらか）。侵攻中や倒れている間は出さない
        if (moving || o.down || s.raid?.live) { u.still = 0; u.dayPose = null; } else u.still += dt;
        let show = u.pose;
        if (u.still > 6) {
          if ((this.night || 0) > 0.5) show = u.keep.photo;
          else if (u.still > 14) show = u.keep[u.dayPose ||= s.told?.photo && Math.random() < 0.5 ? 'sketch' : 'wave'];   // 石板の絵は、写真を一度見たあとから
        }
        /* 赤いリボンの子が手を振っているあいだ：立ち止まっていれば、顔を上げて手を振り返す */
        if (!moving && !o.down && this.t < (this.waveBack || 0)) show = u.keep.wave;
        u.walk.visible = moving;
        for (const q of [u.pose, ...Object.values(u.keep)]) q.visible = !moving && q === show;
        this.heroPose = moving ? 'walk' : show === u.pose ? 'note' : Object.keys(u.keep).find((k) => u.keep[k] === show);
        this.heroObj = obj;
        (moving ? u.walk : show).userData.animate(this.t, true);
        e.lay = (e.lay || 0) + ((o.down ? 1 : 0) - (e.lay || 0)) * Math.min(1, dt * (o.down ? 6 : 3));
        obj.rotation.x = -(Math.PI / 2) * e.lay * e.lay;
        obj.position.y = 0.04 * e.lay;
      } else obj.userData.animate?.(this.t + (o.uid % 7) * 0.13, act);
      // 撃退の直後、兵は跳ねて喜ぶ
      if (this.t < (this.cheerUntil || 0) && !o.down && !foe) obj.position.y = Math.abs(Math.sin(this.t * 9 + o.uid)) * 0.14;
      const inView = !foe || fogVis(s, o.x, o.y);   /* 視界の外の敵は見えない */
      if (inView && act === 'walk' && !FOES[o.type]?.fly && dt > 0) { e.dustIn = (e.dustIn ?? Math.random() * 0.3) - dt; if (e.dustIn <= 0) { e.dustIn = 0.16; this.#puff(x - Math.sin(e.rot) * 0.1, z - Math.cos(e.rot) * 0.1, BIG[o.type] ? 1.7 : 1); } }
      obj.visible = inView; if (!inView) e.base.visible = false;
      const max = foe ? o.max : unitMaxHp(s, o), k = o.hp / max;
      const top = ((foe ? (FOES[o.type].fly ? 0.5 : 0.3) : o.type === 'hero' ? 0.3 : 0.25) * e.sc + (BIG[o.type] ? 0.25 : 0)) * zf;
      e.bar.set(x, top, z, k, !o.down && (k < 0.999 || (sel && sel.includes(o.uid))));
      if (e.pin) { const hero = o.type === 'hero', on = !!(sel && sel.includes(o.uid)); e.pin.visible = !o.down && !this.quiet;
        if (e.pin.visible) { e.pin.material = pinMat(hero ? '🧑‍🔬' : UNITS[o.type]?.icon || '⚔️', hero, on); const h = this.pinK * (hero ? 60 : 38) * (on ? 1.18 : 1); e.pin.scale.set(h * 0.8, h, 1); e.pin.position.set(x, top + 0.07 + (hero || on ? 0.025 * (1 + Math.sin(this.t * 3.2 + o.uid)) : 0), z); if (hero) e.base.scale.multiplyScalar(1.12 + 0.1 * Math.sin(this.t * 3.2)); } }
    }
  }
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
    if (!m) { m = new THREE.Mesh(PUFF_GEO, new THREE.MeshBasicMaterial({ color: '#efe2c2', transparent: true, opacity: 0, depthWrite: false })); m.renderOrder = 1; this.g.add(m); this.puffs[this.puffN] = m; }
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
    for (const c of s.camps || []) if (!c.dead && (c.fort || fogSeen(s, c.x + 0.5, c.y + 0.5)) && Math.hypot(c.x + 0.5 - x, c.y + 0.5 - y) < 1) return { camp: c };
    return null;
  }
  /** 画面で押した位置との近さ（1 未満なら当たり）。模型の体の高さに沿って何点か取り、いちばん近い点で測る。
   *  地面の点だけで見ると、背の高い砦や敵の上半分を押したときに外れる */
  #near(view, cx, cy, x, y, hs, rw) {
    const a = view.project(x - 0.5, y - 0.5, 0), b = view.project(x + 0.5, y - 0.5, 0), c = view.project(x - 0.5, y + 0.5, 0);
    if (a.z >= 1) return 9;
    const k = Math.max(Math.hypot(b.x - a.x, b.y - a.y), Math.hypot(c.x - a.x, c.y - a.y));   /* 1マスが画面で何ピクセルか */
    let m = 1e9; for (const h of hs) { const q = view.project(x - 0.5, y - 0.5, h); m = Math.min(m, Math.hypot(q.x - cx, q.y - cy)); }
    return m / Math.max(rw * k, 16);
  }
  /** 画面で押した位置にいる敵・砦（見た目の体で当てる）。敵が先 */
  pickEnemyAt(s, cx, cy, view) {
    let best = null, bd = 1;
    for (const f of s.foes || []) { if (f.dead || !fogVis(s, f.x, f.y)) continue; const z = BIG[f.type] || 1, d = this.#near(view, cx, cy, f.x, f.y, [0.1 * z, 0.35 * z, 0.6 * z], 0.45 * z); if (d < bd) { bd = d; best = { foe: f.uid }; } }
    if (best) return best;
    for (const c of s.camps || []) { if (c.dead || !(c.fort || fogSeen(s, c.x + 0.5, c.y + 0.5))) continue; const d = this.#near(view, cx, cy, c.x + 0.5, c.y + 0.5, [0, 0.3, 0.6, 0.9, 1.2], 0.9); if (d < bd) { bd = d; best = { camp: c }; } }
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
    if (e.kind === 'melee') { v.burst(e.tx - 0.5, e.ty - 0.5, 1, e.bld ? '#cbb89a' : '#ffffff'); return; }
    const obj = (this.pool[e.kind] ||= []).pop() || createWar(e.kind);
    const a = new THREE.Vector3(e.x + ox, e.h, e.y + oz), b = new THREE.Vector3(e.tx + ox, e.fly ? 0.45 : 0.14, e.ty + oz);
    const d = a.distanceTo(b), laser = e.kind === 'laser';
    obj.visible = true; obj.scale.set(1.6, 1.6, laser ? d / 0.5 : 1.6);
    obj.position.copy(laser ? a.clone().lerp(b, 0.5) : a);
    obj.lookAt(b);
    this.g.add(obj);
    this.shots.push({ obj, a, b, t: 0, life: laser ? 0.12 : d / (e.kind === 'arrow' || e.kind === 'bolt' ? 7 : e.kind === 'ball' || e.kind === 'rocket' ? 6 : 14), kind: e.kind, laser, arc: e.kind === 'ball' || e.kind === 'arrow' ? d * 0.12 : 0, foe: e.foe });
  }
  /** battle.js の出来事を画面に反映する */
  event(e, s, ox, oz) {
    const v = this.view;
    if (e.t === 'campDown') {
      this.cheerUntil = this.t + 6;
      v.burst(e.x, e.y, 30, '#6d6258');
      const obj = createCampRuin(e.tier); obj.scale.setScalar(CAMP_SC); obj.position.set(e.x + 0.5 + ox, 0, e.y + 0.5 + oz);
      this.g.add(obj); (this.ruins ||= []).push({ obj, until: this.t + 45 });
    }
    if (e.t === 'shot') this.#shot(e, ox, oz);
    else if (e.t === 'die') v.burst(e.x - 0.5, e.y - 0.5, 6, e.foe ? '#5a2020' : '#9fc4ff');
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
    this.t += dt;
    { const v = this.view, d = v.camera.position.distanceTo(v.controls.target); this.zf = Math.max(1, Math.min(1.7, d / 11)); this.pinK = 2 * Math.tan(v.camera.fov * Math.PI / 360) / Math.max(1, v.canvas.clientHeight || innerHeight); const c = document.body.classList; this.quiet = c.contains('cine') || c.contains('filming') || c.contains('filmhold'); }
    { const m = this.view.camera.matrixWorld.elements; Bar.rx = m[0]; Bar.ry = m[1]; Bar.rz = m[2]; }
    this.#corpses(dt);
    this.era = s.era || 0;
    this.hero = s.units.find((u) => u.type === 'hero' && !u.down) || null;
    this.#puffStep(dt);
    // 選んだ兵が狙っている的に、赤い輪を出す
    { this.aims ||= []; let n = 0; const done = new Set();
      for (const u of s.units) {
        if (!u.tgt || !sel || !sel.includes(u.uid)) continue;
        const key = u.tgt.f != null ? 'f' + u.tgt.f : 'c' + u.tgt.cx + ',' + u.tgt.cy; if (done.has(key)) continue; done.add(key);
        const f = u.tgt.f != null ? s.foes.find((q) => q.uid === u.tgt.f) : null; if (u.tgt.f != null && !f) continue;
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
    for (const [uid, e] of this.ents) if (!seen.has(uid)) {
      this.g.remove(e.base); if (e.pin) this.g.remove(e.pin); e.bar.dispose(this.g); this.ents.delete(uid);
      if (e.obj.visible && this.t > 1) { (this.corpses ||= []).push({ obj: e.obj, t: 0, sc: e.obj.scale.x, side: uid % 2 ? 1 : -1, fly: e.foe && !!FOES[e.type]?.fly }); if (this.corpses.length > 40) this.g.remove(this.corpses.shift().obj); }
      else this.g.remove(e.obj);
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
    /* 大侵攻の入り口：予告のあいだ、赤い輪が脈打つ */
    { const r = s.raid, gs = (s.shipRaid && s.tick < s.shipRaid.until && s.shipRaid.gates) || [];   /* 予告のあいだ、出る砦は見せない（どの方角から来るかは、出てくるまで分からない） */   /* 次の波で出る砦：予告のあいだ、赤い輪が脈打つ */
      this.gateRings ||= [];
      while (this.gateRings.length < gs.length) { const r = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.95, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff3b3b', transparent: true, opacity: 0.8, depthTest: false })); r.renderOrder = 4; const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.16, 5, 8, 1, true).translate(0, 2.5, 0), new THREE.MeshBasicMaterial({ color: '#ff4a3a', transparent: true, opacity: 0.55, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending })); beam.renderOrder = 4; r.userData.beam = beam; this.g.add(r, beam); this.gateRings.push(r); }
      this.gateRings.forEach((r, k) => { const g = gs[k]; r.visible = !!g; if (g) { const p = (this.t * 0.9 + k * 0.5) % 1; r.position.set(g.x + 0.5 + ox, 0.06, g.y + 0.5 + oz); r.scale.setScalar(0.6 + p * 1.6); r.material.opacity = 0.9 * (1 - p); r.userData.beam.position.set(g.x + 0.5 + ox, 0, g.y + 0.5 + oz); r.userData.beam.material.opacity = 0.4 + 0.25 * Math.sin(this.t * 6 + k); } r.userData.beam.visible = !!g; }); }
    /* 選んだ敵・敵の拠点の赤い輪 */
    { const q = this.selFoe, f = q && q.foe != null ? s.foes.find((x) => x.uid === q.foe && !x.dead) : null, c = q && q.camp != null ? s.camps.find((x) => x.uid === q.camp && !x.dead) : null;
      if (!this.foeRing) { this.foeRing = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color: '#ff5a4a', transparent: true, opacity: 0.95, depthTest: false })); this.foeRing.renderOrder = 4; this.campSel = new THREE.Mesh(new THREE.RingGeometry(1.26, 1.34, 48).rotateX(-Math.PI / 2), this.foeRing.material); this.campSel.renderOrder = 4; this.g.add(this.foeRing, this.campSel); }
      this.foeRing.visible = !!f; this.campSel.visible = !f && !!c;
      if (f) { this.foeRing.position.set(f.x + ox, 0.03, f.y + oz); this.foeRing.scale.setScalar(1.15 + Math.sin(this.t * 5) * 0.07); }
      else if (c) { this.campSel.position.set(c.x + 0.5 + ox, 0.05, c.y + 0.5 + oz); this.campSel.scale.setScalar(1 + Math.sin(this.t * 4) * 0.04); } }
    if (this.banner && this.banner.visible) { this.banner.userData.animate?.(this.t); if (this.t > this.bannerUntil) this.banner.visible = false; }
    // 弾
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const sh = this.shots[i];
      sh.t += dt * Math.max(1, Math.min(sp, 3));
      const k = sh.t / sh.life;
      if (k >= 1) {
        sh.obj.visible = false; this.g.remove(sh.obj); this.pool[sh.kind].push(sh.obj); this.shots.splice(i, 1);
        if (sh.kind === 'ball' || sh.kind === 'rocket') this.view.burst(sh.b.x - ox - 0.5, sh.b.z - oz - 0.5, 7, '#ffb066');
        continue;
      }
      if (!sh.laser) {
        sh.obj.position.lerpVectors(sh.a, sh.b, k);
        sh.obj.position.y += Math.sin(k * Math.PI) * sh.arc;
      }
    }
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
    this.camps ||= new Map();
    const seenC = new Set();
    for (const c of s.camps || []) {
      seenC.add(c.uid);
      let e = this.camps.get(c.uid);
      if (!e) {
        const obj = createCamp(CAMP_ID[c.tier] || 'den'); obj.scale.setScalar(CAMP_SC); obj.rotation.y = Math.atan2(s.cx - c.x, s.cy - c.y);
        this.g.add(obj);
        const ring = new THREE.Mesh(CAMP_RING, new THREE.MeshBasicMaterial({ color: '#ff3b3b', transparent: true, opacity: 0.8, depthWrite: false }));
        const beam = new THREE.Mesh(CAMP_BEAM, new THREE.MeshBasicMaterial({ color: '#ff4a3a', transparent: true, opacity: 0.25, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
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
      { const sv = c.fort || fogSeen(s, c.x + 0.5, c.y + 0.5); e.obj.visible = sv; e.ring.visible = e.beam.visible = sv && !c.ruin; e.hid = !sv || !!c.ruin; }   /* 砦は霧の中でも見える。壊れているあいだは輪もバーも出さない */
      e.obj.userData.setDamage?.(c.ruin ? 1 : 1 - c.hp / c.max); e.obj.userData.setAlert?.(!!c.alert || c.cd < 3);
      e.obj.userData.animate?.(this.t);
      e.bar.set(c.x + 0.5 + ox, (e.obj.userData.height || 0.8) * CAMP_SC + 0.25, c.y + 0.5 + oz, c.hp / c.max, !e.hid, 0.9);
      if (c.hp < c.max * 0.6 && Math.random() < dt * 3) this.view.smoke(c.x + 0.5, c.y + 0.5, c.hp < c.max * 0.3);
    }
    for (const [id, e] of this.camps) if (!seenC.has(id)) { this.g.remove(e.obj, e.ring, e.beam); e.ring.material.dispose(); e.beam.material.dispose(); e.bar.dispose(this.g); this.camps.delete(id); }
    for (let i = (this.ruins ||= []).length - 1; i >= 0; i--) { const r = this.ruins[i]; r.obj.userData.animate?.(this.t); if (this.t > r.until) { this.g.remove(r.obj); this.ruins.splice(i, 1); } }
    for (const sc of this.scaf.values()) sc.userData.animate(this.t, sc.userData.k);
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
        { const d0 = B[b.id], want = !s.raid?.live && !b.fire && !b.flood && !d0.fixed && !d0.road && !d0.wall && !d0.levee && !d0.bridge;
          let sc = this.scaf.get(i);
          const kind = s.era < 2 ? 'scaffold_wood' : s.era < 4 ? 'scaffold_timber' : 'scaffold_steel';
          if (sc && sc.userData.kind !== kind) { this.g.remove(sc); this.scaf.delete(i); sc = null; }   /* 時代が変わったら組み直す */
          if (want && !sc) { sc = createScaffold(kind); sc.userData.kind = kind; sc.position.set((i % s.w) + 0.5 + ox, 0, ((i / s.w) | 0) + 0.5 + oz); sc.userData.k = k; this.g.add(sc); this.scaf.set(i, sc); }
          else if (!want && sc) { this.g.remove(sc); this.scaf.delete(i); }
          if (sc) sc.userData.k = k; }
        if (B[b.id].fixed) bar.set((i % s.w) + ox, 1.75, ((i / s.w) | 0) + oz, k, true, 1.5);   /* 集落：大きく、高く */
        else bar.set((i % s.w) + 0.5 + ox, 0.95, ((i / s.w) | 0) + 0.5 + oz, k, true, 0.6);
        // 傷んだ建物は煙を上げ、半分を切ると燃える
        if ((k < 0.8 || b.fire) && !B[b.id].road && (k < 0.5 || b.fire || Math.random() < 0.5)) this.view.smoke((i % s.w) + 0.5, ((i / s.w) | 0) + 0.5, k < 0.5 || !!b.fire);
        if (b.fire) this.view.blaze((i % s.w) + 0.5, ((i / s.w) | 0) + 0.5);
      }
      for (const [i, bar] of this.bbars) if (!live.has(i)) { bar.dispose(this.g); this.bbars.delete(i); }
      for (const [i, sc] of this.scaf) if (!live.has(i)) { this.g.remove(sc); this.scaf.delete(i); }
    }
  }
}
