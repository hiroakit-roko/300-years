// 映画の再生機：カット（shot）を順に映す。カメラの動き・演技・字幕・音の合図・場面のつなぎを受け持つ。
// 画面いっぱいの 3D をその場で描くので、画質は画面に合い、時代で変わる主人公の姿もそのまま出る。
import { Ease } from './ease.js';
import * as THREE from 'three';
import { Post, LOOK } from './post.js';
import { disposeSet, quality, lerp } from './sets.js';
import { sfx } from './sfx.js';
import { voice } from './voice.js';

const V = (a) => new THREE.Vector3(...a), io = (k) => k * k * (3 - 2 * k), EASE = { io, lin: (k) => k, out: (k) => 1 - (1 - k) ** 3, in: (k) => k * k };
const el = (cls, html = '') => { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; return d; };
/** 通り道の点の列から、なめらかな位置を求める */
const path = (P, k) => { if (P.length === 1) return V(P[0]); if (P.length === 2) return V(P[0]).lerp(V(P[1]), k); return new THREE.CatmullRomCurve3(P.map(V), false, 'centripetal').getPoint(Math.max(0, Math.min(1, k))); };

export class Cinema {
  constructor(view) {
    this.view = view; this.r = view.renderer; const low = matchMedia('(pointer: coarse)').matches; if (low) quality.grass = 0.4;
    this.post = new Post(this.r, low ? 0 : 4); if (!low) view.post = this.post;   /* 盤面の仕上げにも使う */ this.cam = new THREE.PerspectiveCamera(40, 1.78, 0.05, 2000);
    this.ui = el('film'); this.ui.id = 'film'; this.ui.hidden = true; this.ui.innerHTML = '<div class="fcount"></div><div class="fcard"></div><div class="fsub"></div><div class="fgo"><span class="fhint">クリックで先へ</span><button data-film="skip">スキップ ▸▸</button></div>'; document.body.appendChild(this.ui);
    this.sub = this.ui.querySelector('.fsub'); this.card = this.ui.querySelector('.fcard'); this.count = this.ui.querySelector('.fcount'); this.go = this.ui.querySelector('.fgo'); this.ui.addEventListener('click', (e) => { if (!this.shots || this.quiet) return; e.stopPropagation(); if (e.target.dataset.film === 'skip') this.skip(); else this.next(); });
  }
  get active() { return !!this.shots; }
  /** film: [{ set, dur, cam, act, look, cues, sub, fade }]。quiet なら字幕と操作を出さない（タイトルや窓の背景） */
  play(film, { done = null, onHold = null, quiet = false, bars = 0.105 } = {}) {
    this.stop(true); this.shots = film; this.done = done; this.quiet = quiet; this.barsTo = bars; this.bars = quiet ? bars : this.bars || 0; this.i = -1; this.onHold = onHold; this.jolt = 0; this.time = 0; this.boardPR = this.r.getPixelRatio(); if (this.pr) this.r.setPixelRatio(this.pr);
    this.ui.hidden = quiet; document.body.classList.toggle('filming', !quiet); document.body.classList.add('cin'); this.snow = this.view.snowU.value; this.view.snowU.value = 0; this.#cut(0);
  }
  #cut(i) {
    const S = this.shots[i]; if (!S) return this.#end(); this.i = i; this.S = S; this.t = 0; this.cue = 0; this.subK = -1; this.cues = (S.cues || []).slice().sort((a, b) => a[0] - b[0]);
    const was = this.o; this.o = S.set(); (this.ease ||= new Ease()).reset(this.o.scene); if (was && was !== this.o && !was.shared && !this.shots.slice(i).some((q) => q.sc && q.sc === was.sc)) disposeSet(was);
    this.sub.textContent = ''; this.sub.classList.remove('on'); if (!S.holdCard) { this.card.className = 'fcard'; this.card.innerHTML = ''; } this.count.textContent = ''; S.enter?.(this.o, this);
  }
  /** 次の区切りへ（一回のクリック） */
  next() { if (!this.shots) return; const S = this.S; if (S.hold) return; voice.hush(); let j = this.i + 1; while (this.shots[j] && !this.shots[j].ch) j++; if (!this.shots[j]) return this.skip(); this.#cut(j); }
  skip() { if (!this.shots) return; voice.hush(); const h = this.shots.findIndex((q, j) => q.hold && j >= this.i); if (h >= 0) { if (h !== this.i) { this.#cut(h); this.hurry = true; } return; } this.#end(); }
  #end() { const d = this.done; this.stop(); d?.(); }
  stop(next = false) { if (!this.shots) return; if (this.o && !this.o.shared) disposeSet(this.o); this.o = null; this.shots = null; this.S = null; this.done = null; this.onHold = null; this.hurry = false; this.ui.hidden = true; document.body.classList.remove('filmhold'); this.pr = this.r.getPixelRatio(); this.r.setPixelRatio(this.boardPR); this.view.snowU.value = this.snow || 0; document.body.classList.remove('filming'); if (!next) { document.body.classList.remove('cin'); this.bars = 0; } sfx.filmStop?.(); this.view.camera.aspect = 0; this.view.resize(); }
  /** 黒から盤面へ、ゆっくり明ける */
  lift(sec = 1.1) { const d = el('fveil'); d.style.animationDuration = sec + 's'; document.body.appendChild(d); setTimeout(() => d.remove(), sec * 1000); }
  /** 題字。big：大きな文字、small：添える文字 */
  title(big, small = '', cls = '') { if (document.body.classList.contains('filmhold')) return;   /* 結果の札が出たあとは重ねない */ this.card.innerHTML = `${small ? `<small>${small}</small>` : ''}<b>${big}</b>`; this.card.className = 'fcard'; void this.card.offsetWidth; this.card.className = 'fcard on ' + cls; }
  untitle() { this.card.classList.remove('on'); }
  year(txt) { if (this.count.textContent !== txt) this.count.textContent = txt; }
  #pace(dt) { if (document.hidden || dt >= 0.1 || this.t < 1) { this.pT = this.pN = 0; return; } this.pT = (this.pT || 0) + dt; this.pN = (this.pN || 0) + 1; if (this.pT < 1.5) return; const ms = this.pT / this.pN * 1000; this.pT = this.pN = 0; const pr = this.r.getPixelRatio(); if (ms > 24 && pr > 0.75) { this.r.setPixelRatio(Math.max(0.75, pr - 0.25)); this.view.resize(); } else if (ms > 30 && quality.grass > 0.2) { quality.grass *= 0.6; this.o?.scene?.traverse((m) => { if (m.userData.grass) m.count = Math.round(m.count * 0.6); if (m.isPointLight) m.castShadow = false; }); } }
  update(dt) {
    if (!this.shots) return; this.#pace(dt); dt = Math.min(dt, 0.05); this.time += dt; this.t += dt; let S = this.S;
    if (!S.hold && this.t >= S.dur) { this.#cut(this.i + 1); if (!this.shots) return; S = this.S; }
    const t = this.t, k = Math.min(1, t / S.dur), o = this.o;
    if (S.hold && this.onHold && t > (this.hurry ? 1.2 : S.dur * 0.85)) { const f = this.onHold; this.onHold = null; this.untitle(); this.sub.classList.remove('on'); document.body.classList.remove('filming'); document.body.classList.add('filmhold'); f(); }
    while (this.cue < this.cues.length && this.cues[this.cue][0] <= t) this.cues[this.cue++][1](o, this);
    if (S.sub) { let n = -1; S.sub.forEach(([a], j) => { if (t >= a) n = j; }); if (n !== this.subK) { this.subK = n; const q = S.sub[n]; this.sub.classList.remove('on'); if (q && q[1]) { this.sub.innerHTML = q[1]; void this.sub.offsetWidth; this.sub.classList.add('on'); } } }
    S.act?.(o, t, dt, k, this); this.ease.step(dt);
    const C = this.cam, c = typeof S.cam === 'function' ? S.cam(o, t, k) : S.cam, e = (EASE[c.ease || 'io'])(k), p = path(c.p, e), l = path(c.l, e), h = (c.shake ?? 0.35) * 0.012 * p.distanceTo(l) * 0.35;
    p.x += Math.sin(this.time * 0.9) * h + Math.sin(this.time * 2.3) * h * 0.3; p.y += Math.cos(this.time * 1.1) * h * 0.8 + Math.sin(this.time * 1.9 + 2) * h * 0.3; if (this.jolt > 0.001) { const j = this.jolt * p.distanceTo(l) * 0.03; p.x += (Math.random() - 0.5) * j; p.y += (Math.random() - 0.5) * j; this.jolt *= Math.exp(-dt * (S.joltDecay ?? 2.5)); }
    C.position.copy(p); C.up.set(Math.sin(c.roll ? lerp(c.roll[0], c.roll[1], e) : 0), 1, 0).normalize(); C.lookAt(l); const asp = (this.r.domElement.clientWidth || innerWidth) / (this.r.domElement.clientHeight || innerHeight), f = c.fov ? lerp(c.fov[0], c.fov[1] ?? c.fov[0], e) : 40;
    C.fov = asp < 1.3 ? Math.min(82, f * (1.3 / asp) ** 0.62) : f; C.aspect = asp; C.near = S.near ?? 0.05; C.far = S.far ?? 1500; C.updateProjectionMatrix();
    const L = { ...LOOK, bloom: 0.5, vignette: 0.45, grain: 0.035, focus: 0, ...(typeof S.look === 'function' ? S.look(t, k, p, l, o) : S.look) }; if (!L.focus) L.focus = p.distanceTo(l);
    const [fi = 0, fo = 0] = S.fade || []; let fd = 0; if (fi && t < fi) fd = 1 - t / fi; if (fo && !S.hold && t > S.dur - fo) fd = Math.max(fd, (t - S.dur + fo) / fo); L.fade = Math.max(L.fade || 0, io(fd)); L.fadeColor = t < fi ? S.fadeIn || L.fadeColor : S.fadeOut || L.fadeColor;
    this.bars += ((asp < 1.3 ? 0.06 : this.barsTo) - this.bars) * Math.min(1, dt * 3); L.bars = this.bars;
    this.post.render(o.scene, C, L, this.time);
  }
}
