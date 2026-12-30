// 声：選んだときの一言（主人公・兵）と、技術の朗読。
// 音声は voice/ の m4a（Google の音声合成で作ったもの）。voice/manifest.json にあるものだけ鳴らす。
import { sound } from './player.js';
const BASE = 'voice/';
const QUIET = 0.25;   // 朗読のあいだの、一言と独白の音量（朗読はそのまま）
/** 一言の台本。ファイル名は「組_番号」（例：hero_select_0） */
/** 選んだときの一言を言い直さない時間（ミリ秒）。主人公と部隊は別々に数える */
export const SELECT_GAP = 12000;
export const LINES = {
  hero_select: ['さて、何をしようか。', '次の一手は……', '聞いているよ。', 'どこへ行こうか。', '考えがある。', 'うん、行けるよ。'],
  hero_move: ['わかった、向かおう。', '行ってみよう。', 'そこだね。', '足もとに気をつけて。'],
  hero_attack: ['やるしかないか。', 'みんな、離れないで。', '守るためだ。'],
  hero_explore: ['何があるか、見てこよう。', '歩いて確かめよう。'],
  army_select: ['いつでも。', 'ご命令を。'],
  army_move: ['了解。', '進め。', '向かいます。'],
  army_attack: ['かかれ！', '突撃！', '迎え撃て！'],
  army_raid: ['敵襲だ！', '敵が来たぞ！', '敵襲！ 持ち場につけ！'],          /* 波が出たとき */
  army_die: ['ぐあっ！', 'うわああああっ！', 'ここまで、か……', 'ぐ、ぐううっ……！'],          /* 兵が倒れたとき */
  foe_die: ['ぐおおっ！', 'ぎゃあああっ！', 'ぐ、ぐああっ……！', 'ぐはっ！'],                  /* 人の敵が倒れたとき */
  hero_down: ['ぐっ……まだ、倒れるわけには……', 'すまない……美咲……陽菜……', 'くそっ……こんな、ところで……'],   /* 航が倒れたとき */
  army_alarm: ['攻撃されているぞ！', '建物がやられている！', '敵が取りついた！'],   /* 敵が建物を叩きはじめたとき */
};
class Voice {
  on = true; files = new Set(); last = 0; prev = {};
  line = null;      // いま鳴っている一言
  narr = null;      // いま鳴っている朗読
  nowId = null;     // 朗読中の技術
  queue = [];       // 順番を待っている技術
  onstate = null;   // 朗読の状態が変わったら呼ぶ（画面の印のため）
  async init() { try { const r = await fetch(BASE + 'manifest.json'); if (r.ok) this.files = new Set((await r.json()).files || []); } catch { /* 声なしで動く */ } }
  setOn(v) { this.on = v; if (!v) this.stop(); }
  has(name) { return this.files.has(name); }
  get narrating() { return !!this.nowId; }
  /** 一言：続けて鳴らしすぎない。朗読の最中は、こちらを小さくして重ねる */
  say(group, chance = 1) {
    const now = performance.now(), list = LINES[group];
    if (!this.on || !list || now - this.last < 2200 || Math.random() > chance) return false;
    /* 選んだときの一言は、続けて選び直しても一定時間は言い直さない */
    if (group.endsWith('_select') && now - ((this.at ||= {})[group] || -1e9) < SELECT_GAP) return false;
    const can = list.map((_, j) => j).filter((j) => this.files.has(`${group}_${j}`)); if (!can.length) return false;   /* 音のあるものだけから選ぶ */
    let n = Math.floor(Math.random() * can.length); if (can.length > 1 && can[n] === this.prev[group]) n = (n + 1) % can.length; const i = can[n];
    const name = `${group}_${i}`;
    if (!this.files.has(name)) return false;
    if (this.line) this.line.pause();
    const a = sound(BASE + name + '.m4a'); a.volume = this.narr ? QUIET : 0.95; this.line = a;
    const back = () => { if (this.line === a) this.line = null; };
    a.addEventListener('ended', back); a.addEventListener('error', back);
    a.play().catch(back);
    this.prev[group] = i; this.last = now; (this.at ||= {})[group] = now; return true;
  }
  /** 叫び：やられたときの短い声。ほかの声を止めずに重ねる。続けて鳴らしすぎない。1 回ごとに高さを少し変える */
  cry(group, vol = 0.7) {
    const now = performance.now(), list = LINES[group];
    if (!this.on || !list || now - ((this.cryAt ||= {})[group] || -1e9) < 700) return false;
    const i = Math.floor(Math.random() * list.length), name = `${group}_${i}`;
    if (!this.files.has(name)) return false;
    const a = sound(BASE + name + '.m4a'); a.volume = this.narr ? vol * 0.5 : vol; a.preservesPitch = false; a.playbackRate = 0.9 + Math.random() * 0.22;
    a.play().catch(() => {});
    this.cryAt[group] = now; return true;
  }
  /** 物語の一文（主人公の独白）。名前で指定して鳴らす。朗読の最中は、こちらを小さくして重ねる */
  tell(name) {
    if (!this.on || !this.files.has(name)) return false;
    if (this.line) this.line.pause();
    const a = sound(BASE + name + '.m4a'); a.volume = this.narr ? QUIET : 1; this.line = a;
    const back = () => { if (this.line === a) this.line = null; };
    a.addEventListener('ended', back); a.addEventListener('error', back);
    a.play().catch(back);
    this.last = performance.now() + 1500; return true;
  }
  /** 敵のセリフ。声は一度に一人だけ。本筋の言葉は脇の声をさえぎり、脇の声は誰かが話していれば黙る。話す者ごとに高さを少し変える */
  foe(e, vol, speed = 1) {
    if (!this.on || !e.say || !this.files.has(e.say)) return false;
    const cur = this.foeLine; if (cur && (!e.main || (cur.sq !== e.sq && (cur.lead || !e.lead)) || (speed > 1 && !(e.big && !cur.big)))) return false;   /* 別の隊の言葉で、隊長の声を切らない */
      /* 早送りでは、言いかけた言葉を最後まで聞かせる */
    if (cur) cur.a.pause();
    const a = sound(BASE + e.say + '.m4a'), me = this.foeLine = { a, big: !!e.big, sq: e.sq, lead: !!e.lead }; a.preservesPitch = false;
    a.playbackRate = e.boss ? 0.94 : 0.97 + ((e.uid * 7) % 5) * 0.02; a.volume = this.narr ? vol * 0.4 : vol;
    const back = () => { if (this.foeLine === me) this.foeLine = null; };
    a.addEventListener('ended', back); a.addEventListener('error', back); a.play().catch(back); return true;
  }
  /** これから話す声を、先に取りに行く */
  cue(names) { if (this.on) for (const n of names) if (this.files.has(n)) fetch(BASE + n + '.m4a').catch(() => {}); }
  /** いまの一言・独白をやめる */
  hush() { if (this.line) { this.line.pause(); this.line = null; } }
  /** 技術の朗読。前の朗読が続いていれば、終わってから読む。窓を閉じても止めない */
  narrate(id) {
    if (!this.on || !this.files.has('tech_' + id)) return false;
    if (this.nowId) { if (this.nowId !== id && !this.queue.includes(id)) this.queue.push(id); this.onstate && this.onstate(); return true; }
    this.#start(id); return true;
  }
  #start(id) {
    const a = sound(BASE + 'tech_' + id + '.m4a'); a.volume = 1; if (this.line) this.line.volume = QUIET;
    this.narr = a; this.nowId = id;
    const done = () => { if (this.narr !== a) return; this.narr = null; this.#next(); };
    a.addEventListener('ended', done); a.addEventListener('error', done);
    a.play().catch(done);
    this.onstate && this.onstate();
  }
  #next() {
    const id = this.queue.shift();
    if (!id) { this.nowId = null; this.onstate && this.onstate(); return; }
    this.nowId = id; this.onstate && this.onstate();          /* 次との間を少しあける */
    setTimeout(() => { if (this.nowId === id && !this.narr) this.#start(id); }, 1200);
  }
  /** いまの朗読をやめて、待っている次へ */
  skip() { if (this.narr) { const a = this.narr; this.narr = null; a.pause(); } if (this.nowId) this.#next(); }
  stop() { this.queue.length = 0; if (this.foeLine) { this.foeLine.a.pause(); this.foeLine = null; } if (this.narr) { this.narr.pause(); this.narr = null; } if (this.line) { this.line.pause(); this.line = null; } this.nowId = null; this.onstate && this.onstate(); }
}
export const voice = new Voice();
