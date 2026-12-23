// 1コマのうち、新しい模型を作ることに使ってよい時間。盤面が出た直後に、人・情景・砦・積み荷などをいっぺんに作って画面が止まるのを防ぐ
// 数えるのは模型づくりにかかった時間だけ。描画などが重い機械でも、作るほうが後回しになり続けることはない
const MS = 8;
let used = 0, denied = false, late = false;
/** コマの始めに呼ぶ */
export function turn() { late = denied; denied = false; used = 0; }
/** いま新しく作ってよいか。急ぐもの（兵・敵）は、ms を長めに渡して先に作る */
export function room(ms = MS) { if (used < ms) return true; denied = true; return false; }
/** 作る。かかった時間を、このコマの持ち時間から引く */
export function spend(fn) { const t = performance.now(); try { return fn(); } finally { used += performance.now() - t; } }
/** 前のコマで、作り残しが出たか */
export const owing = () => denied || late;
/** 色ちがいの番号を選ぶ。もう作ってあるものがあれば、その中から（なければ、どれか） */
export function pick(cache, id, n) { const have = []; for (let v = 0; v < n; v++) if (cache.has(id + v)) have.push(v); return have.length ? have[Math.floor(Math.random() * have.length)] : Math.floor(Math.random() * n); }
