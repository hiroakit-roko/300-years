// 映画の再生機：カット（shot）を順に映す。カメラの動き・演技・字幕・音の合図・場面のつなぎを受け持つ。
// 画面いっぱいの 3D をその場で描くので、画質は画面に合い、時代で変わる主人公の姿もそのまま出る。
import { Ease } from './ease.js';
import { reveal } from './reveal.js';
import { Ahead, rehearse } from './ahead.js';
import * as THREE from 'three';
import { Post, LOOK } from './post.js';
import { disposeSet, quality, lerp } from './sets.js';
import { sfx } from './sfx.js';
import { voice } from './voice.js';
import { LINES } from './lines.js';

const V = (a) => new THREE.Vector3(...a), io = (k) => k * k * (3 - 2 * k), EASE = { io, lin: (k) => k, out: (k) => 1 - (1 - k) ** 3, in: (k) => k * k };
const el = (cls, html = '') => { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; return d; };
/** 通り道の点の列から、なめらかな位置を求める */
const path = (P, k) => { if (P.length === 1) return V(P[0]); if (P.length === 2) return V(P[0]).lerp(V(P[1]), k); return new THREE.CatmullRomCurve3(P.map(V), false, 'centripetal').getPoint(Math.max(0, Math.min(1, k))); };

const REST = 0.9;   /* 言い終えてから、字幕が残る秒数 */
export class Cinema {
  constructor(view) {
    this.view = view; this.r = view.renderer; const low = matchMedia('(pointer: coarse)').matches; if (low) quality.grass = 0.4;
    this.post = new Post(this.r, 4, low ? 4 : 2); this.low = low; if (!low) view.post = this.post;   /* 盤面の仕上げにも使う */ this.cam = new THREE.PerspectiveCamera(40, 1.78, 0.05, 2000);
    this.ui = el('film'); this.ui.id = 'film'; this.ui.hidden = true; this.ui.innerHTML = '<div class="fcount"></div><div class="fcard"></div><div class="fsub"></div><div class="fgo"><span class="fhint">クリックで先へ</span><button data-film="skip">スキップ ▸▸</button></div>'; document.body.appendChild(this.ui);
    this.sub = this.ui.querySelector('.fsub'); this.card = this.ui.querySelector('.fcard'); this.count = this.ui.querySelector('.fcount'); this.go = this.ui.querySelector('.fgo'); this.ui.addEventListener('click', (e) => { if (!this.shots || this.quiet) return; e.stopPropagation(); if (e.target.dataset.film === 'skip') this.skip(); else this.next(); });
  }
  get active() { return !!this.shots; }
  /** film: [{ set, dur, cam, act, look, cues, sub, fade, mix, over }]。mix：前の場面の絵から、この秒数で溶けて移る。over：台詞の途中でも場面を替え、声と字幕は次の場面へ続ける。quiet なら字幕と操作を出さない（タイトルや窓の背景） */
  play(film, { done = null, onHold = null, quiet = false, bars = 0.105, firm = false } = {}) {
    this.stop(true); this.firm = firm; this.shots = film; this.done = done; this.quiet = quiet; this.barsTo = bars; this.bars = quiet ? bars : this.bars || 0; this.i = -1; this.onHold = onHold; this.jolt = 0; this.time = 0; this.boardPR = this.view.prMax; if (this.pr) { this.view.prMax = this.pr; this.view.resize(); }
    this.ui.hidden = quiet; document.body.classList.toggle('filming', !quiet); document.body.classList.add('cin'); this.snow = this.view.snowU.value; this.view.snowU.value = 0; this.#cut(0); this.ahead = new Ahead(this.r, this.post.a, film);
  }
  /** 最初の場面を、映す前に用意する（舞台を作る → シェーダーを裏で組み立てる → 黒いまま1回描く）。on(進み 0〜1) */
  async warm(film, on = () => {}) {
    const S = film[0], o = S.set(), r = this.r, C = this.cam, T = this.post.ready(), t = r.getRenderTarget(), ch = new MessageChannel(), rest = () => new Promise((q) => { ch.port1.onmessage = q; ch.port2.postMessage(0); }); await on(0.5);   /* setTimeout は区切りごとに 4ms 以上待たされる */
    C.position.set(0, 2, 6); C.lookAt(0, 1.4, 0); C.updateMatrixWorld();
    await on(0.6); await reveal(r, o.scene, C, T, rest);   /* 少しずつ現して、何コマかに分けて送る */
    { let t0 = performance.now(); for (const q of rehearse(r, o.scene, T, C)) if (q === 'rest' || performance.now() - t0 > 10) { await rest(); t0 = performance.now(); } }   /* いまは隠してある物（これから現れる人など）も送っておく。映り始めの1コマに集中すると、画面が止まる */
    await on(0.9); this.post.render(o.scene, C, { ...LOOK, fade: 1, focus: 6 }, 0); ch.port1.close(); await on(1);
  }
  #cut(i, flow = false) {
    const S = this.shots[i]; if (!S) return this.#end(); const talk = flow && this.S?.over && this.talk && !this.talk.done ? this.talk : null; this.mixT = i && S.mix && !this.quiet && this.post.hold() ? S.mix : 0; this.i = i; this.S = S; this.t = 0; this.cue = 0; this.subK = -1; this.sayK = 0; this.talk = talk; this.cues = (S.cues || []).slice().sort((a, b) => a[0] - b[0]);
    const was = this.o; this.o = S.set(); (this.ease ||= new Ease()).reset(this.o.scene); if (was && was !== this.o && !was.shared && !this.shots.slice(i).some((q) => q.sc && q.sc === was.sc)) disposeSet(was);
    if (!talk) this.sub.classList.remove('on'); if (!S.holdCard) { this.card.className = 'fcard'; this.card.innerHTML = ''; } this.count.textContent = ''; S.enter?.(this.o, this); this.o.scene.traverse((h) => h.userData.snap?.());
    if (i && this.post.a) { const r = this.r, t = r.getRenderTarget(); r.setRenderTarget(this.post.a); r.compile(this.o.scene, this.cam); r.setRenderTarget(t); this.fresh = true; }   /* いまは画面の外にいる物の描き方も、切り替わりの一瞬で用意する。カットの途中で初めて映ったときに、つっかえないように */
  }
  /** 次の区切りへ（一回のクリック） */
  next() { if (!this.shots) return; const S = this.S; if (S.hold || this.time < 1.2 || this.t < 0.6) return;   /* 読み込みの黒い画面で押したぶんや、続けざまの押しすぎでは進めない（this.time は絵が出ているあいだだけ進む） */ let j = this.i + 1; while (this.shots[j] && !this.shots[j].ch) j++; if (!this.shots[j] && this.firm) return;   /* 導入は、押しただけでは終わらせない。終えるのは「スキップ」だけ */ voice.hush(); if (!this.shots[j]) return this.skip(); this.#cut(j); }
  skip() { if (!this.shots || this.time < 0.5) return; voice.hush(); const h = this.shots.findIndex((q, j) => q.hold && j >= this.i); if (h >= 0) { if (h !== this.i) { this.#cut(h); this.hurry = true; } return; } this.#end(); }
  #end() { const d = this.done; this.stop(); d?.(); }
  stop(next = false) { if (!this.shots) return; for (const q of this.ahead?.made || []) if (q !== this.o && !q.shared) disposeSet(q); /* 用意したまま映さなかった舞台 */ this.ahead = null; if (this.o && !this.o.shared) disposeSet(this.o); this.post.letGo(); this.ease?.reset(null);   /* 終わった舞台を握り続けない */ this.o = null; this.shots = null; this.S = null; this.done = null; this.onHold = null; this.hurry = false; this.ui.hidden = true; document.body.classList.remove('filmhold'); this.pr = this.view.prMax; this.view.prMax = this.boardPR; this.view.snowU.value = this.snow || 0; document.body.classList.remove('filming'); if (!next) { document.body.classList.remove('cin'); this.bars = 0; } sfx.filmStop?.(); this.view.camera.aspect = 0; this.view.resize(); }
  /** 黒から盤面へ、ゆっくり明ける */
  lift(sec = 1.1, until = null) { const d = el('fveil'), go = () => { d.style.animationPlayState = 'running'; setTimeout(() => d.remove(), sec * 1000); }; d.style.animationDuration = sec + 's'; if (until) d.style.animationPlayState = 'paused'; document.body.appendChild(d); if (until) until.then(go, go); else go(); }   /* until：この約束が済むまで、黒のまま待つ */
  /** 題字。big：大きな文字、small：添える文字 */
  title(big, small = '', cls = '') { if (document.body.classList.contains('filmhold')) return;   /* 結果の札が出たあとは重ねない */ this.card.innerHTML = `${small ? `<small>${small}</small>` : ''}<b>${big}</b>`; this.card.className = 'fcard'; void this.card.offsetWidth; this.card.className = 'fcard on ' + cls; }
  untitle() { this.card.classList.remove('on'); }
  year(txt) { if (this.count.textContent !== txt) this.count.textContent = txt; }
  /** 影を落とす灯りが2つ以上あるときは、影の絵を1コマおきに交代で描く（ランプやたき火は、1つにつき6方向ぶん描くので重い）。1/60 秒の遅れは、ぼけた影では見えない */
  #lamps(o) {
    if (this.lampO !== o) { this.lampO = o; this.lampN = 0; this.lampL = []; o.scene.traverse((l) => { if (l.isLight && l.castShadow && (l.shadow.autoUpdate || 'burn' in l.userData)) this.lampL.push(l); }); }
    const L = this.lampL.filter((l) => l.visible && l.userData.burn !== false), n = this.lampN++, P = L.filter((l) => l.isPointLight), k = Math.max(2, P.length); if (!P.length || L.length < 2) { for (const l of L) l.shadow.autoUpdate = true; return; }
    for (const l of L) { l.shadow.autoUpdate = n < 4; const i = P.indexOf(l); if (i >= 0 ? n % k === i : n % 2 === P.length % 2) l.shadow.needsUpdate = true; }
  }
  /** 人の服や髪は骨で動くので、three.js の見積もりでは「見えているか」を判定できず、画面の外でも、灯りの影の6方向すべてでも描いていた。腰を中心にした球を毎コマ渡して、見えない向きでは描かない */
  #bounds(o) { if (this.manO !== o || !(this.manN-- > 0)) { this.manO = o; this.manN = 20; this.men = []; o.scene.traverse((p) => { const r = p.userData.rig; if (!r?.hips || !p.userData.height) return; const b = (p.userData.ball ||= new THREE.Sphere()); this.men.push([p, r.hips, b]); p.traverse((m) => { if (m.isSkinnedMesh && m.boundingSphere !== b) { m.boundingSphere = b; m.frustumCulled = true; } }); }); }
    for (const [p, h, b] of this.men) { p.worldToLocal(h.getWorldPosition(b.center)); b.radius = 1.02 * p.userData.height; } }
  #talking(S) { return !S.over && (!!S.say && this.sayK < S.say.length || !!this.talk && !this.talk.done); }
  /** 台詞：声の再生位置に字幕を合わせる（映像が重くて遅れても、ずれない）。言い終えてから REST 秒は字幕を残す */
  #speak(S, dt) {
    let q = this.talk;
    if (q && !q.done) {
      if (q.a && voice.line === q.a) { q.wait += dt; if (q.a.currentTime > 0) q.e = Math.max(q.e, q.a.currentTime); else if (q.wait > 2.5) { q.a = null; q.e = 0; } } else q.e += dt;
      let n = 0; q.sub.forEach(([a], j) => { if (q.e >= a - 0.06) n = j; }); if (n !== q.n) { q.n = n; this.#caption(q.sub[n][1]); }
      if (q.e >= q.len + REST) { q.done = true; this.sub.classList.remove('on'); }
    }
    const next = S.say?.[this.sayK];
    if (next && this.t >= next[0] && (!q || q.done || q.e >= q.len + 0.3)) { const [len, sub] = LINES[next[1]]; this.sayK++; this.talk = q = { len, sub, e: 0, wait: 0, n: -1, a: null, done: false }; if (voice.tell('story_in_' + next[1])) q.a = voice.line; q.n = 0; this.#caption(sub[0][1]); }
  }
  #caption(txt) { this.sub.classList.remove('on'); this.sub.innerHTML = txt; void this.sub.offsetWidth; this.sub.classList.add('on'); }
  #pace(dt) { if (document.hidden || dt >= 0.1 || this.t < 1) { this.pT = this.pN = 0; return; } this.pT = (this.pT || 0) + dt; this.pN = (this.pN || 0) + 1; if (this.pT < 1.5) return; const ms = this.pT / this.pN * 1000; this.pT = this.pN = 0; const pr = this.r.getPixelRatio(); const lo = Math.min(this.view.prFloor, this.view.prCap); if (ms > 24 && this.low && this.post.samples) this.post.samples = 0;   /* スマホで重いときは、まず輪郭の処理を外す */ else if (ms > 27 && pr > lo + 0.01) { this.view.prMax = Math.max(lo, pr - 0.25); this.view.resize(); } else if (ms > 30 && quality.grass > 0.2) { quality.grass *= 0.6; this.o?.scene?.traverse((m) => { if (m.userData.grass) m.count = Math.round(m.count * 0.6); if (m.isPointLight) m.castShadow = false; }); } }
  update(dt) {
    if (!this.shots) return; const t0 = performance.now(); this.#pace(dt); dt = Math.min(dt, 0.05); this.time += dt; this.t += dt; let S = this.S;
    if (!S.hold && this.t >= S.dur && !this.#talking(S)) { this.#cut(this.i + 1, true); if (!this.shots) return; S = this.S; }
    const t = this.t, k = Math.min(1, t / S.dur), o = this.o;
    if (S.hold && this.onHold && t > (this.hurry ? 1.2 : S.dur * 0.85)) { const f = this.onHold; this.onHold = null; this.untitle(); this.sub.classList.remove('on'); document.body.classList.remove('filming'); document.body.classList.add('filmhold'); f(); }
    while (this.cue < this.cues.length && this.cues[this.cue][0] <= t) this.cues[this.cue++][1](o, this);
    if (S.say || this.talk) this.#speak(S, dt); else if (S.sub) { let n = -1; S.sub.forEach(([a], j) => { if (t >= a) n = j; }); if (n !== this.subK) { this.subK = n; const q = S.sub[n]; this.sub.classList.remove('on'); if (q && q[1]) { this.sub.innerHTML = q[1]; void this.sub.offsetWidth; this.sub.classList.add('on'); } } }
    S.act?.(o, t, dt, k, this); this.ease.step(dt);
    const C = this.cam, sc = S.tall && innerWidth < innerHeight * 0.8 ? S.tall : S.cam, c = typeof sc === 'function' ? sc(o, t, k) : sc,   /* tall：縦長の画面で、人が端で切れる場面だけの構図 */ e = (EASE[c.ease || 'io'])(k), p = path(c.p, e), l = path(c.l, e), h = (c.shake ?? 0.35) * 0.012 * p.distanceTo(l) * 0.35;
    p.x += Math.sin(this.time * 0.9) * h + Math.sin(this.time * 2.3) * h * 0.3; p.y += Math.cos(this.time * 1.1) * h * 0.8 + Math.sin(this.time * 1.9 + 2) * h * 0.3; if (this.jolt > 0.001) { const j = this.jolt * p.distanceTo(l) * 0.03; p.x += (Math.random() - 0.5) * j; p.y += (Math.random() - 0.5) * j; this.jolt *= Math.exp(-dt * (S.joltDecay ?? 2.5)); }
    C.position.copy(p); C.up.set(Math.sin(c.roll ? lerp(c.roll[0], c.roll[1], e) : 0), 1, 0).normalize(); C.lookAt(l); const asp = (this.r.domElement.clientWidth || innerWidth) / (this.r.domElement.clientHeight || innerHeight), f = c.fov ? lerp(c.fov[0], c.fov[1] ?? c.fov[0], e) : 40;
    C.fov = asp < 1.3 ? Math.min(82, f * (1.3 / asp) ** 0.62) : f; C.aspect = asp; C.near = S.near ?? 0.05; C.far = S.far ?? 1500; C.updateProjectionMatrix();
    const L = { ...LOOK, bloom: 0.5, vignette: 0.45, grain: 0.035, focus: 0, ...(typeof S.look === 'function' ? S.look(t, k, p, l, o) : S.look) }; if (!L.focus) L.focus = p.distanceTo(l);
    const [fi = 0, fo = 0] = S.fade || []; let fd = 0; if (fi && t < fi) fd = 1 - t / fi; if (fo && !S.hold && t > S.dur - fo) fd = Math.max(fd, (t - S.dur + fo) / fo); L.fade = Math.max(L.fade || 0, io(fd)); L.fadeColor = t < fi ? S.fadeIn || L.fadeColor : S.fadeOut || L.fadeColor;
    L.mix = t < this.mixT ? 1 - io(t / this.mixT) : 0;
    this.bars += ((asp < 1.3 ? 0.06 : this.barsTo) - this.bars) * Math.min(1, dt * 3); L.bars = this.bars;
    this.#lamps(o); this.#bounds(o); o.preDraw?.(C); const all = []; if (this.fresh) { this.fresh = false; o.scene.traverseVisible((m) => { if (m.frustumCulled && m.geometry) { m.frustumCulled = false; all.push(m); } }); }   /* 切り替わりの 1 コマだけは、画面の外の物も描いて支度を終える */ this.post.render(o.scene, C, L, this.time); for (const m of all) m.frustumCulled = true;
    if (this.t > 0.3) this.ahead?.step(o, dt > 0.034 ? 8 : Math.min(3.5, 9 - (performance.now() - t0)));   /* 残りの時間で、先の舞台を少しずつ用意する */
  }
}
/* 別の画面へ移ったら声も止め、戻ったら続きから */
document.addEventListener('visibilitychange', () => { const a = voice.line; if (!a || !document.body.classList.contains('filming')) return; if (document.hidden) a.pause(); else a.play().catch(() => {}); });
