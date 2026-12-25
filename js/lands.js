// 風土：ゲームごとに変わる土地柄。地形の形・草木と水の色・山の種類・その土地の得意なことを決める。
// 自然の名所：領土に取り込むと、ずっと効く。開拓地をどこへ伸ばすかの目当てになる。
export const LANDS = {
  plain: { name: '緑の平原', icon: '🌿', tip: '畑がよく実る。どこへでも広げやすい', fx: { mult: { farm: 1.1 } },
    water: 0.14, peak: 0.88, wood: 0.68,
    ground: ['#6f9f4a', '#86b257', '#4c7a3a', '#cdbd8c', '#6f8a4c'], tuft: [0.235, 0.44, 0.27], leaf: [[0.36, 0.4, 0.25], [0.25, 0.5, 0.36], [0.95, 0.3, 0.9]], sea: [1, 1, 1], mounts: [0, 1, 2, 3, 4] },
  river: { name: '大河の国', icon: '🏞️', tip: '川が土地を分ける。漁と港がにぎわう', fx: { mult: { fisher: 1.2, port: 1.1 } },
    water: 0.13, peak: 0.9, wood: 0.7, river: 1,
    ground: ['#5f9a45', '#7db44f', '#3f7236', '#d6c795', '#5f8443'], tuft: [0.27, 0.5, 0.26], leaf: [[0.36, 0.42, 0.24], [0.27, 0.52, 0.35], [0.93, 0.36, 0.88]], sea: [0.95, 1, 0.95], mounts: [2, 0, 2, 4, 1] },
  isles: { name: '入り江の国', icon: '🏝️', tip: '入り組んだ海。漁がよくとれ、港が金を生む', fx: { mult: { fisher: 1.15, port: 1.2 } },
    water: 0.27, peak: 0.92, wood: 0.74, coast: 1,
    ground: ['#7cab4c', '#98c065', '#578a41', '#ead9a8', '#86a058'], tuft: [0.22, 0.5, 0.31], leaf: [[0.31, 0.44, 0.27], [0.23, 0.55, 0.39], [0.15, 0.62, 0.5]], bloom: 1, sea: [1.5, 1.38, 1.12], mounts: [4, 2, 4, 3, 2] },
  highland: { name: '山の国', icon: '🏔️', tip: '険しい峰が連なる。石がよくとれ、道は狭い', fx: { res: { stone: 1.12 } },
    water: 0.09, peak: 0.77, wood: 0.66, ridge: 1,
    ground: ['#64906a', '#83a878', '#40694e', '#b9b8a4', '#6f8a6c'], tuft: [0.33, 0.28, 0.29], leaf: [[0.4, 0.32, 0.22], [0.3, 0.32, 0.33], [0.46, 0.24, 0.46]], bloom: 1, pine: 0.85, sea: [0.85, 0.95, 1.15], mounts: [0, 0, 4, 0, 2] },
  woods: { name: '紅葉の森', icon: '🍁', tip: '深い森。木材に困らないが、見通しは悪い', fx: { res: { wood: 1.15 } },
    water: 0.11, peak: 0.91, wood: 0.5, thin: 1,
    ground: ['#8a9148', '#a59f55', '#7a6a38', '#c6b58a', '#7f8048'], tuft: [0.16, 0.42, 0.31], leaf: [[0.33, 0.36, 0.22], [0.075, 0.72, 0.42], [0.015, 0.78, 0.4]], pine: 0.36, warm: 1, sea: [1.05, 0.88, 0.78], mounts: [2, 2, 0, 4, 3] },
  dry: { name: '黄金の草原', icon: '🌾', tip: '赤い岩山と乾いた草の海。交易が盛んで、金が集まる', fx: { res: { gold: 1.12 } },
    water: 0.08, peak: 0.88, wood: 0.86,
    ground: ['#b99a50', '#d0b565', '#8d8544', '#dcc39a', '#ad8450'], tuft: [0.125, 0.52, 0.4], leaf: [[0.24, 0.3, 0.28], [0.18, 0.4, 0.34], [0.09, 0.6, 0.5]], pine: 0.12, warm: 1, sea: [1.5, 1.15, 0.88], mounts: [1, 1, 3, 1, 4] },
};
export const landOf = (s) => LANDS[s?.land] || LANDS.plain;

export const WONDERS = {
  giant: { name: '千年樹', icon: '🌳', tip: '木材 +8%・幸福 +2', fx: { res: { wood: 1.08 }, happy: 2 } },
  spring: { name: '湯けむりの泉', icon: '♨️', tip: '幸福 +3・人の増え方 +10%', fx: { happy: 3, growth: 1.1 } },
  stones: { name: '見守りの石像', icon: '🗿', tip: '知識 +8%', fx: { res: { know: 1.08 } } },
  meadow: { name: '花の谷', icon: '🌸', tip: '食料 +6%・幸福 +2', fx: { res: { food: 1.06 }, happy: 2 } },
  star: { name: '星の落ちた跡', icon: '☄️', tip: '知識 +5%・資材 +5%', fx: { res: { know: 1.05, stone: 1.05 } } },
  arch: { name: '風の石橋', icon: '🌉', tip: '金 +8%', fx: { res: { gold: 1.08 } } },
};
/** 風土ごとに、よく見つかる名所 */
const LIKELY = { plain: ['meadow', 'giant', 'stones'], river: ['spring', 'giant', 'meadow'], isles: ['arch', 'spring', 'star'], highland: ['spring', 'stones', 'arch'], woods: ['giant', 'stones', 'spring'], dry: ['star', 'arch', 'stones'] };

/** 風土に合わせて、土地の高さと湿り気を彫りなおす（elev・moist を書き換える） */
export function carve(land, seed, elev, moist, w, h, noise) {
  const L = LANDS[land] || LANDS.plain, cx = (w - 1) / 2, cy = (h - 1) / 2, a = ((seed % 997) / 997) * 6.283, side = seed % 2 ? 1 : -1;
  if (L.river) {   /* 集落のわきを抜けて、端から端へ流れる川。途中で一度、支流を分ける */
    const tilt = Math.cos(a) * 0.35, along = seed % 3 ? 1 : 0, off = side * (4.6 + (seed % 5) * 0.35);
    for (let i = 0; i < w * h; i++) { const x = i % w - cx, y = ((i / w) | 0) - cy, u = along ? x : y, v = along ? y : x, mid = off + tilt * u + 2.1 * Math.sin(u * 0.27 + a) + 0.8 * Math.sin(u * 0.61 + a * 2), d = Math.abs(v - mid); elev[i] -= 1.1 * Math.exp(-((d / 0.95) ** 2)); moist[i] += 0.12 * Math.exp(-((d / 4) ** 2));
      const fork = u - side * 5; if (fork * side > 0) { const m2 = mid + side * fork * side * 0.85, d2 = Math.abs(v - m2); elev[i] -= 0.8 * Math.exp(-((d2 / 0.8) ** 2)); } }
  }
  if (L.coast) for (let i = 0; i < w * h; i++) { const x = (i % w - cx) / cx, y = (((i / w) | 0) - cy) / cy, d = Math.max(Math.abs(x), Math.abs(y)); elev[i] = 0.62 * elev[i] + 0.38 * noise[i] - 0.34 * Math.max(0, d - 0.42) ** 1.3 + 0.1 * Math.max(0, 0.3 - d); }
  if (L.ridge) for (let i = 0; i < w * h; i++) { const x = i % w - cx, y = ((i / w) | 0) - cy, u = x * Math.cos(a) + y * Math.sin(a), v = -x * Math.sin(a) + y * Math.cos(a), r = Math.abs(Math.sin(v * 0.34 + 0.9 * Math.sin(u * 0.21 + a))), near = Math.max(0, 1 - Math.hypot(x, y) / 6.5); elev[i] += 0.3 * (1 - r) ** 2 - 0.42 * near; }
  return L;
}
/** 名所の場所を決める。1つ目は開拓地ひとつで届く所、あとの2つはもっと遠く、方角を変えて */
export function layWonders(m, land, rand, ok) {
  const { w, h, cx, cy } = m, kinds = [...(LIKELY[land] || LIKELY.plain)], got = [];
  for (let k = kinds.length - 1; k > 0; k--) { const j = Math.floor(rand() * (k + 1)); [kinds[k], kinds[j]] = [kinds[j], kinds[k]]; }
  for (const [n, [lo, hi]] of [[8.2, 10.6], [10.5, 14], [13, 18]].entries()) {
    const list = []; for (let i = 0; i < w * h; i++) { const x = i % w, y = (i / w) | 0, d = Math.hypot(x - cx, y - cy); if (d < lo || d > hi || x < 2 || y < 2 || x > w - 3 || y > h - 3 || !ok(x, y)) continue; if (got.some((q) => Math.hypot(q.x - x, q.y - y) < 8)) continue; const a = Math.atan2(y - cy, x - cx), turn = Math.min(2, ...got.map((q) => Math.abs(Math.atan2(Math.sin(a - q.a), Math.cos(a - q.a))))); list.push([turn + rand() * 0.8, x, y, a]); }
    if (!list.length) continue; const [, x, y, a] = list.sort((p, q) => q[0] - p[0])[0]; got.push({ k: kinds[n], x, y, a });
  }
  return got.map(({ k, x, y }) => ({ k, x, y }));
}
