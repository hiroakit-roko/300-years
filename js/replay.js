// 大きな模型を、コマをまたいで少しずつ作る。模型を作る関数は「できた部品は飛ばす」作りなので、
// 時間が来たら途中でやめ（rest が PAUSE を投げる）、次のコマに頭から呼び直して続きを進める
import { room, spend } from './spare.js';
const PAUSE = { pause: true };
let end = Infinity;
/** 部品を1つ作り終えるたびに呼ぶ。持ち時間を過ぎていたら、ここで手を離す */
export const rest = () => { if (performance.now() > end) throw PAUSE; };
/** ms のあいだだけ作る。終わらなければ undefined */
export function slice(ms, fn) { const was = end; end = performance.now() + ms; try { return fn(); } catch (e) { if (e !== PAUSE) throw e; return undefined; } finally { end = was; } }

const jobs = [];
/** make を少しずつ進め、できたら done(模型) を呼ぶ。もうできている物なら、その場で呼ぶ。live() が false になったらやめる */
export function soon(make, done, live) {
  const o = room() ? spend(() => slice(4, make)) : undefined; if (o !== undefined) { done(o); return; }
  jobs.push({ make, done, live });
}
/** 毎コマ呼ぶ。空いた時間のぶんだけ進める */
export function work() {
  while (jobs.length && room()) { const j = jobs[0]; if (!j.live()) { jobs.shift(); continue; } const o = spend(() => slice(4, j.make)); if (o !== undefined) { jobs.shift(); j.done(o); } }
  while (!jobs.length && idle.length && room()) if (spend(() => slice(4, idle[0])) !== undefined) idle.shift();
}
/** 急がない下ごしらえ。soon の用が無いときだけ、少しずつ作って控えておく */
const idle = [];
export function later(make) { idle.push(make); }
/** 色ちがいの番号。作りかけがあれば続きを、できた物があればたいていその中から */
export function variant(n, state) {
  const have = []; for (let v = 0; v < n; v++) { const s = state(v); if (s === 'wip') return v; if (s === 'done') have.push(v); }
  return have.length && Math.random() > 0.25 ? have[Math.floor(Math.random() * have.length)] : Math.floor(Math.random() * n);
}
