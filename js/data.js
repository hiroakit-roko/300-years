// ゲームデータ定義
export const RES = {
  food: { name: '食料', icon: '🍖', tip: '人口1人につき毎秒0.15減る。尽きると人が減る。採集場・農場・漁場で増やす。' },
  wood: { name: '木材', icon: '🪵', tip: '建設の基本素材。森の隣の伐採所で増やす。' },
  stone: { name: '資材', icon: '🪨', tip: '石や鉄。丈夫な建物、塔、兵の小屋に使う。山の隣の石切り場で増やす。' },
  gold: { name: '金', icon: '💰', tip: '高度な建物、兵と塔の維持費に使う。市場・銀行・税で増やす。' },
  know: { name: '知識', icon: '💡', tip: '研究（🔬）に使う。焚き火・神殿・大学で増やす。上限なし。' },
};
export const RES_KEYS = Object.keys(RES);

export const TERRAIN = { GRASS: 0, FOREST: 1, WATER: 2, MOUNTAIN: 3 };
export const TERRAIN_ICON = ['🌿', '🌲', '🌊', '⛰️'];
export const FEAT = { NONE: 0, FERTILE: 1, ORE: 2, RUINS: 3, IRON: 4, GOLD: 5, CRYSTAL: 6, COAL: 7, WONDER: 8 };
/** 鉱脈：山のマスに眠る資源。となりの石切り場は産出 +20%。種類ごとに、となりに置くと +20% になる建物と、石切り場が掘り出すものが違う（重ならない） */
export const VEIN = {
  [FEAT.ORE]: { name: '良石の山', icon: '🔶', for: ['quarry'], tip: 'となりの石切り場の産出 +20%' },
  [FEAT.IRON]: { name: '鉄の山', icon: '🔩', for: ['quarry'], color: '#e0703c', tip: 'となりに石切り場を置くと鉄がとれる。鉄がないと、中世と近世の兵舎・城・石の塔・砲台に要る資材が 1.5 倍。あると、鉄の武器を持つ兵の攻撃 +20%' },
  [FEAT.GOLD]: { name: '金の山', icon: '🟡', for: ['quarry', 'market', 'bank'], color: '#ffd23c', dig: { gold: 0.3 }, tip: 'となりの石切り場は、資材 +20% に加えて金も掘る（毎秒 0.3）。となりの市場・銀行も +20%' },
  [FEAT.CRYSTAL]: { name: '水晶の山', icon: '🔮', for: ['quarry', 'campfire', 'temple', 'university', 'lab'], color: '#b79cff', tip: 'となりの焚き火・神殿・大学・研究所の知識 +20%。石切り場も +20%' },
  [FEAT.COAL]: { name: '石炭の山', icon: '⚫', for: ['quarry', 'factory', 'coalplant'], color: '#8d8a94', tip: 'となりの工場の産出と、火力発電所の電力 +20%。石切り場も +20%' },
};
/** 鉄：産地（鉄の山のとなりで動いている石切り場）がないと need の建物の資材が dear 倍。free の技術（鉄道）で運べるようになると割高は消える。産地があれば arms の兵の攻撃が hit 倍 */
export const IRON = { need: ['hut_sword', 'castle', 'hut_crossbow', 'hut_musket', 'hut_cannon', 'stonetower', 'cannontower'], dear: 1.5, free: 'steam', arms: ['swordsman', 'knight', 'crossbow', 'musketeer', 'cannon'], hit: 1.2 };

/**
 * 建物の強化（1棟ごと・ランク3まで。ランク0から始まる）。伸びは小さく、同じ費用なら同じ建物をもう1つ建てるほうが得。
 * 働き手も数の枠も使わないので、枠や人手がいっぱいになってから効いてくる。
 * per：1段の伸び / cost：その建物の値段に掛ける割合 / 条件：2段目は鉄（学問の建物は印刷）と時代、3段目はさらに時代と金貨
 */
export const BOOST = {
  max: 3, cost: [0.3, 0.5, 0.8], floor: 50, stone: 0.15, gold: 0.25, era2: 2, era3: 4,
  kinds: {
    dmg: { icon: '💥', name: '威力', per: 0.1, eff: '攻撃力強化', tip: '塔の与える傷が増える' },
    rng: { icon: '🎯', name: '射程', per: 0.2, unit: 'マス', eff: '射程強化', tip: '遠くの敵まで届く' },
    crit: { icon: '⭐', name: 'クリティカル', per: 0.06, eff: 'クリティカル率強化', tip: 'クリティカル（2倍の傷）が出やすくなる' },
    hp: { icon: '❤️', name: '体力', per: 0.1, eff: '体力強化', tip: 'この小屋の兵が倒れにくくなる' },
    atk: { icon: '⚔️', name: '攻撃', per: 0.1, eff: '攻撃力強化', tip: 'この小屋の兵の与える傷が増える' },
    out: { icon: '⚙️', name: '生産速度', per: 0.08, eff: '生産速度強化', tip: 'この建物が資源を生むのが速くなる' },
  },
};
/** 強化の題名：[絵, 名前]。建物ごとに、何を良くするのかを言う（効き目は kinds の eff） */
export const BOOST_NAME = {
  watchtower: { dmg: ['🏹', '矢の先鋭化'], rng: ['🪜', '見張り台のかさ上げ'], crit: ['🎯', '射手の鍛錬'] },
  stonetower: { dmg: ['🏹', '太矢の先鋭化'], rng: ['🪢', '弦の張り増し'], crit: ['🎯', '弩手の鍛錬'] },
  cannontower: { dmg: ['💣', '火薬の増量'], rng: ['📏', '砲身の延長'], crit: ['🎯', '照準の改良'] },
  turret: { dmg: ['🔫', '徹甲弾の配備'], rng: ['📏', '銃身の延長'], crit: ['🎯', '照準器の改良'] },
  lasertower: { dmg: ['🔆', '光線の増幅'], rng: ['🔭', 'レンズの研磨'], crit: ['🎯', '自動照準の改良'] },
  hut_warrior: { atk: ['🪓', '石斧の研ぎ上げ'], hp: ['🧥', '毛皮の重ね着'] },
  hut_archer: { atk: ['🏹', '矢の先鋭化'], hp: ['🦺', '革の胸当て'] },
  barracks: { atk: ['🔱', '槍の穂先の強化'], hp: ['🛡️', '盾の補強'] },
  hut_sword: { atk: ['🗡️', '剣の強化'], hp: ['🛡️', '鎖かたびらの補強'] },
  hut_crossbow: { atk: ['🏹', '太矢の強化'], hp: ['🦺', '胸当ての補強'] },
  hut_musket: { atk: ['🔫', '銃弾の改良'], hp: ['🦺', '胸甲の補強'] },
  hut_cannon: { atk: ['💣', '火薬の増量'], hp: ['🛞', '砲車の補強'] },
  hut_rifle: { atk: ['🔫', '徹甲弾の配備'], hp: ['🪖', '鉄かぶとの改良'] },
  hut_tank: { atk: ['💥', '主砲の強化'], hp: ['🛡️', '装甲の追加'] },
  hut_plane: { atk: ['💥', '機首機銃の増設'], hp: ['✈️', '機体の補強'] },
  hut_drone: { atk: ['💥', '搭載砲の強化'], hp: ['🛸', '機体の補強'] },
  hut_missile: { atk: ['🚀', '弾頭の強化'], hp: ['🛡️', '発射台の補強'] },
  hut_mech: { atk: ['🤖', '武装の強化'], hp: ['🛡️', '複合装甲の追加'] },
  castle: { atk: ['🐎', '騎士の槍の強化'], hp: ['🛡️', '甲冑の強化'] },
  gatherer: { out: ['🧺', 'かごの改良'] }, hunter: { out: ['🪤', '罠の改良'] }, fisher: { out: ['🎣', '網の改良'] }, farm: { out: ['🌾', '農具の改良'] }, port: { out: ['⚓', '荷揚げの改良'] },
  woodcutter: { out: ['🪓', '斧の改良'] }, quarry: { out: ['⛏️', 'つるはしの改良'] },
  temple: { out: ['📜', '教えの書き写し'] }, university: { out: ['📚', '蔵書の充実'] }, lab: { out: ['🔬', '実験器具の改良'] },
  market: { out: ['⚖️', '秤の改良'] }, bank: { out: ['📒', '帳簿の改良'] }, factory: { out: ['⚙️', '機械の改良'] },
};
/** 傷のばらつき。味方は 5% でクリティカル（2倍）。平均は、ばらつきのないときとほぼ同じになる */
export const LUCK = { lo: 0.82, hi: 1.08, crit: 0.05, mul: 2, foe: 0.13 };

export const MAP_W = 44;
export const MAP_H = 30;

// need: この時代へ進む条件（人口・資源・前時代の技術数）
/** 時代の呼び名。「現代の時代」のように重ならないようにする */
export const eraTitle = (e) => { const n = ERAS[e]?.name || ''; return /[代世ス]$/.test(n) ? n : n + 'の時代'; };
export const ERAS = [
  { name: '原始', icon: '🦴', year: -10000, rate: 20, color: '#c98a45' },
  { name: '古代', icon: '🏺', year: -3000, rate: 8, color: '#d9a93c', need: { pop: 15, techs: 3, cost: { food: 100, wood: 80, stone: 40 } } },
  { name: '中世', icon: '🏰', year: 500, rate: 3, color: '#8fa0b3', need: { pop: 45, techs: 4, cost: { food: 400, wood: 300, stone: 300, gold: 100 } } },
  { name: 'ルネサンス', icon: '🎭', year: 1400, rate: 1.5, color: '#d0679a', need: { pop: 110, techs: 3, cost: { gold: 600, stone: 800 } } },
  { name: '産業', icon: '🏭', year: 1760, rate: 0.5, color: '#b08468', need: { pop: 220, techs: 3, cost: { gold: 1500, stone: 600, wood: 800 } } },
  { name: '現代', icon: '🏙️', year: 1900, rate: 0.25, color: '#4f96dd', need: { pop: 400, techs: 3, cost: { gold: 4000, stone: 3000 } } },
  { name: '情報', icon: '🖥️', year: 1980, rate: 0.15, color: '#2fbfb1', need: { pop: 700, techs: 3, cost: { gold: 10000, stone: 3000 } } },
  { name: '宇宙', icon: '🚀', year: 2030, rate: 0.1, color: '#8f73ff', need: { pop: 1100, techs: 3, cost: { gold: 25000, stone: 5000 } } },
];

// 3工程で建造。stage: 各工程のコスト / time: 1工程の所要ティック
// 主人公の寿命と時間の進み方
// 時代は、研究した技術の時代ポイント（TECHS の pts）の合計で自動的に進む。ERA_PTS[n] は時代 n に入るのに要る合計
export const ERA_PTS = [0, 6, 13, 20, 28, 38, 52, 64];
// 技術の研究に使う資源（知識の費用に対する倍率。技術の時代ごと）
export const TECH_RES = [
  { wood: 0.2 },
  { wood: 0.2, stone: 0.1 },
  { wood: 0.2, stone: 0.1 },
  { stone: 0.05, gold: 0.1 },
  { stone: 0.05, gold: 0.1 },
  { stone: 0.05, gold: 0.1 },
  { stone: 0.05, gold: 0.1 },
  { stone: 0.05, gold: 0.1 },
];
export const LIFE = { years: 300, ticksPerYear: 7 / 1.1, burn: 15 };   /* 300年＝約32分。敵の波は実時間で来るので、年だけを速めると帰りの船が間に合いにくくなる */   /* burn：知識が足りない技術を、寿命で払うときの年数（丸ごと足りないとき） */
// 物語（短く、事実だけ）
export const STORY = {
  intro: [
    { img: 'img/story-0.jpg', text: '……ここは、どこだ。2031年、研究所の事故――。私は物理学者の朝比奈 航（わたる）。気がつくと、一万年前の草原に立っていた。' },
    { img: 'img/era-0.jpg', text: '計算したところ、いまの老化の速さなら、あと300年は生きられる。……300年、か。' },
    { img: 'img/story-1.jpg', text: '美咲……。陽菜……。二人のいる時代へ帰るには、時を越える船が要る。' },
    { img: 'img/title.jpg', text: '私の知識を使って、文明を加速することができれば、あるいは……。待っていてくれ。必ず、帰る。' },
  ],
  // 時代が進むたびに出る一言
  era: [
    '',
    '陽菜に読んでやった絵本に、こんな神殿が出てきた。',
    '美咲と旅した城下町を、思い出すなあ。',
    '陽菜が好きだった帆船の模型。本物は、ずっと大きい。',
    '煙の匂い。祖父の工場と同じだ。',
    '見覚えのある街並みになってきた。',
    '画面の光。あの朝、陽菜が見ていたのと同じだ。',
    'あと少し。船を完成させれば、帰れる。',
  ],
  // 過ごした年数の節目に出る独白
  years: {
    10: '十年。言葉が通じるようになった。',
    50: '五十年。最初に火を分けた子が、もう長老だ。',
    100: '百年。陽菜の顔を、絵に描いて残した。',
    150: '半分が過ぎた。まだ遠い。',
    200: '二百年。美咲の声を、まだ覚えている。',
    250: 'あと五十年。急がなければ。',
    280: 'あと二十年。',
    295: 'あと五年。',
  },
  // 初めての出来事で一度だけ出る独白
  first: {
    raid: '守るものができた。研究室では考えもしなかった。',
    dis_tornado: '竜巻。予報も警報もない。通り道を空けておくしかない。',
    dis_quake: '地震だ。陽菜は机の下にもぐる練習を、学校でしていた。',
    dis_flood: '川があふれた。水辺に建てすぎたのは、私の判断だ。',
    dis_meteor: '空から石が落ちた。あの朝の事故も、こんな光だった。',
    dis_plague: '病がうつっている。井戸と距離。知っていることを、全部教える。',
    dis_drought: '雨が降らない。美咲は、ベランダの鉢に毎朝水をやっていた。',
    dis_blizzard: '吹雪で何も見えない。三人で入ったかまくらを思い出す。',
    outpost: '旗を立てた。ここまでが、私たちの土地だ。',
    built: '図面はない。それでも彼らは建てた。陽菜の積み木を思い出す。',
    cache: '誰かが置いていった物資だ。ありがたく使わせてもらう。',
    queue: '職人の手が足りない。どれを先に建てるか、決めるのは私だ。',
    garrison: '兵がついた。倒れても、小屋から戻ってくるらしい。頼もしいが、私の指示ひとつで傷つく人たちだ。',
    lodge: '職人の小屋ができた。教えた道具を、彼らはもう自分で直している。',
    explore: '地図のない土地だ。歩いて確かめるしかない。',
    found_ruin: '遺跡だ。私たちより前に、ここに誰かがいた。',
    found_camp: '敵の拠点を見つけた。あれを壊さないかぎり、襲撃は終わらない。',
    shelter: '逃げ込む場所を作った。あの朝、研究所にはそれがなかった。',
    down: '倒れても死ねない体らしい。痛みだけは本物だ。',
    shipraid: '船の火を見て集まってきた。組み上がるまで、宇宙センターに近づけるな。',
    burn: '三百年のうちの数年だ。二人に会える日が近づくなら、安い。',
    horde: '来るぞ。壁の内側で、みんなが私を見ている。',
    canal: '水路に水が通った。陽菜は、砂場に川を作るのが得意だった。',
    district: '店が並んで、通りになった。美咲なら、端から端まで全部のぞく。',
    scar: '災いのあとに、恵みが残った。失うだけでは終わらないらしい。',
    nowire: '電気が届いていない。線は、道に沿って引くものだった。',
    cross: '二つの塔が同じ敵を撃つと、足が止まる。挟み撃ちだ。',
    landmark: '通りの角に、誰かが碑を建てた。頼んだ覚えはない。街が自分で育ちはじめた。',
    crowd: '同じ場所に並べても、獲物は増えない。陽菜と行った釣り堀も、隣とは離れて座った。',
    ember: '火の粉が風に乗って飛んだ。風下に家を寄せすぎた。',
    winter: '初めての冬。陽菜は雪が降ると、窓に張りついて離れなかった。',
    caravan: 'よその集落と品物が行き交いはじめた。美咲は市場を歩くのが好きだった。',
    feast: '収穫の祭り。三人で行った秋祭りの屋台を思い出す。',
    rainbow: '虹。陽菜は、根元に宝物があると信じていた。',
    spring: '花が咲いた。陽菜の入学式の日も、こんな色だった。',
    bridge: '川に橋をかけた。美咲と渡った吊り橋は、もっと揺れた。',
    tower: '見張りの塔。高いところは、陽菜が怖がった。',
    wonder: '大きなものが建った。写真に撮って、二人に見せたい。',
    fire: '火は隣へ移る。家を詰めて建てたのは私だ。',
    parade: '行列が道を通る。陽菜は肩車をせがんで、私の髪をつかんだ。',
    photo: '事故のとき、ポケットに写真が一枚だけ入っていた。',
    sketch: '写真が色あせる前に、二人の顔を石に写しておく。',
    wave: '陽菜の髪留め。あの朝、玄関で拾ったままだ。',
    slab: '誰かが石に花を置いていった。二人のことは、誰にも話していないのに。',
    slabRoof: '石に屋根がかかった。雨の日も、二人は濡れない。',
    tribe: '私は科学者だ。槍は持てない。代わりに、この部族が戦ってくれる。',
    ambush: '先に打って出た。こんな決断をする人間ではなかったはずだ。',
  },
  win: { img: 'img/story-2.jpg', text: '船は時を越えた。玄関の灯りがついている。「おかえり」' },
  // 帰り着いた年で変わる結末（その年より前なら、この一言）
  timeVeil: '最後の夕日が、丘に落ちる。',
  timeSlab: '石に描いた二人の前には、今日も誰かが花を置いていく。',
  // 結末にそえる一文：この世界に残したもの（いちばん目立つもの1つ）
  legacy: {
    canal: '引いた水路は、私がいなくなっても流れ続ける。',
    district: '店の並ぶ通りには、明日も人が行き交う。',
    wonder: '建てたものは、千年先まで残るだろう。',
    grid: '夜の街に、灯りがともっている。',
    wall: '壁の内側で、子どもたちは襲撃を知らずに育つ。',
  },
  winBy: [
    [150, '船は時を越えた。事故の朝に間に合った。陽菜はまだ寝ている。'],
    [230, '船は時を越えた。玄関の灯りがついている。「おかえり」'],
    [285, '船は時を越えた。夕食は冷めていたが、二人は起きて待っていた。'],
    [301, '船は時を越えた。寿命の尽きる寸前だった。陽菜が手を握っている。'],
  ],
  time: [
    '寿命が尽きた。焚き火のそばで、人々が見送ってくれた。',
    '寿命が尽きた。神殿に名が刻まれた。',
    '寿命が尽きた。城の鐘が鳴り続けた。',
    '寿命が尽きた。残した手記は、後の学者たちが読み継いだ。',
    '寿命が尽きた。機関車の汽笛が遠くで聞こえた。',
    '寿命が尽きた。あの街まで、あと一歩だった。',
    '寿命が尽きた。二人の時代まで、あと少しだった。',
    '寿命が尽きた。船は完成しなかったが、いつか誰かが飛ばすだろう。',
  ],
  lose: '集落は消えた。帰る道は、もうない。',
};
// 資源の基本上限（時代ごと）。倉庫で増える。知識は上限なし
export const STORE_BASE = [150, 500, 1000, 2000, 5000, 12000, 30000, 60000];
// 兵。兵の小屋（BUILDINGS の gar）から1体ずつ出る。keep は毎秒の維持費（cost は使っていない）
export const UNITS = {
  hero: { name: '航', ruby: 'わたる', icon: '🧑‍🔬', hp: 125, dmg: 7, r: 1, cd: 1, sp: 1.6, tip: '科学者。自分では戦わないが、部族の護衛を連れていて、1つの部隊として動き、戦う。護衛の装備は時代が進むと新しくなる。ただし部隊の強さは兵1体ぶんほどで、ひとりでは集落を守りきれない。⚔️ 兵の小屋を建てて兵をそろえること。近くの建物の産出+10%、近くの兵と塔の攻撃+10%。疫病の家のそばにいると、3倍の速さで治り、うつらなくなる。倒れても集落で起き上がる。' },
  warrior: { name: '戦士', icon: '🪓', hp: 100, dmg: 6, r: 0.7, cd: 1, sp: 1.2, keep: { food: 0.1 } },
  spearman: { name: '槍兵', icon: '🛡️', hp: 135, dmg: 7, r: 0.8, cd: 1, sp: 1.2, keep: { food: 0.15 } },
  knight: { name: '騎士', icon: '⚔️', hp: 150, dmg: 12, r: 0.8, cd: 1, sp: 2, keep: { food: 0.2, gold: 0.15 } },
  musketeer: { name: '銃兵', icon: '🔫', hp: 85, dmg: 16, r: 3.3, cd: 1.1, sp: 1.2, shot: 'bullet', keep: { food: 0.15, gold: 0.15 } },
  rifleman: { name: '小銃兵', icon: '🪖', hp: 100, dmg: 10, r: 3.3, cd: 0.6, sp: 1.4, shot: 'bullet', keep: { food: 0.15, gold: 0.25 } },
  tank: { name: '戦車', icon: '🚜', hp: 250, dmg: 23, r: 1.8, cd: 1.3, sp: 1.9, shot: 'ball', keep: { gold: 0.4 } },
  // 兵の小屋から出る、時代ごとの兵（war2.js の模型）
  archer: { name: '弓兵', icon: '🏹', hp: 45, dmg: 8, r: 2.8, cd: 1, sp: 1.2, shot: 'arrow', keep: { food: 0.1 } },
  swordsman: { name: '剣士', icon: '🗡️', hp: 210, dmg: 9, r: 0.7, cd: 1, sp: 1.2, keep: { food: 0.2, gold: 0.05 } },
  crossbow: { name: '弩兵', icon: '🎯', hp: 75, dmg: 18, r: 3.2, cd: 1.5, sp: 1.2, shot: 'bolt', keep: { food: 0.15, gold: 0.1 } },
  cannon: { name: '大砲', icon: '💣', hp: 110, dmg: 26, r: 3.6, cd: 2, sp: 0.9, shot: 'ball', keep: { gold: 0.25 } },
  fighter: { name: '戦闘機', icon: '✈️', hp: 95, dmg: 12, r: 3.4, cd: 0.65, sp: 2.3, shot: 'bullet', fly: true, keep: { gold: 0.35 } },
  skydrone: { name: '無人機', icon: '🛸', hp: 115, dmg: 10, r: 3.6, cd: 0.5, sp: 2, shot: 'bullet', fly: true, keep: { gold: 0.45 } },
  missile: { name: 'ミサイル車', icon: '🚀', hp: 155, dmg: 44, r: 4.2, cd: 2, sp: 1.2, shot: 'rocket', keep: { gold: 0.6 } },
  mech: { name: '機動兵', icon: '🤖', hp: 300, dmg: 26, r: 2.2, cd: 1.2, sp: 2.1, shot: 'laser', keep: { gold: 0.65 } },
};
// 兵の役割：何に強いか。兵の小屋の role と同じ分け方
export const ROLE = {
  melee: { icon: '🛡️', name: '近接', guard: 0.8, hold: 2, tip: '足止め役。となりに来た地上の敵を 2 体まで引きつけ、その場で戦わせる（隊長は 2 体ぶん）。受ける傷は 2 割減る。3 体目からは素通りするので、後ろに射手や塔を置く。飛ぶ敵には手が出ない。' },
  ranged: { icon: '🏹', name: '射手', cover: 0.6, reach: 1, air: true, tip: '離れて撃つ。飛ぶ敵を撃てる唯一の兵で、いれば先に狙う。壁・門のとなりに立つと物陰から撃てる（🧱）：射程 +1、受ける傷が 6 割になる。山のとなりは高台（⛰️）：射程 +1。' },
  mounted: { icon: '🐎', name: '機動', vs: 1.15, tip: '足が速い予備隊。手薄な方角へ回す。攻城の敵と敵の砦に与える傷が +15%。敵を足止めはできない。' },
  siege: { icon: '💥', name: '攻城', camp: 1.2, splash: 0.4, blast: 1.2, max: 3, tip: '範囲攻撃。当たった敵のまわり 1.2 マスの地上の敵 3 体までに、4 割の傷。敵の砦に与える傷が +20%。足が遅く、飛ぶ敵は撃てない。' },
};
export const ROLE_OF = { warrior: 'melee', spearman: 'melee', swordsman: 'melee', archer: 'ranged', crossbow: 'ranged', musketeer: 'ranged', rifleman: 'ranged', fighter: 'ranged', skydrone: 'ranged', knight: 'mounted', tank: 'mounted', mech: 'mounted', cannon: 'siege', missile: 'siege' };
export const UNIT_OF_ERA = ['warrior', 'spearman', 'knight', 'musketeer', 'musketeer', 'rifleman', 'tank', 'mech'];
// 兵舎などが養える兵の数
export const UNIT_CAP = {};   /* 雇う仕組みは廃止。兵は兵の小屋（gar）から出る */
/** 兵の小屋の兵が倒れてから、戻るまでの秒数 */
export const GAR_RESPAWN = 30;
/** 時代ごとの数の上限（0〜7 の時代順）。守りは枠の中でやりくりする：どこを厚くするかを選ぶ */
export const CAPS = {
  tw: [2, 3, 5, 6, 8, 10, 12, 14],          /* 塔ぜんぶ */
  gar: [2, 3, 5, 6, 8, 9, 11, 12],          /* 兵の小屋ぜんぶ（城を含む） */
  early: [2, 3, 4, 4, 4, 4, 4, 4],          /* うち、戦士・弓兵の小屋 */
  mounted: [1, 1, 1, 1, 2, 2, 3, 3],        /* うち、機動の兵 */
  siege: [1, 1, 1, 1, 2, 2, 3, 3],          /* うち、攻城の兵 */
  wall: [8, 12, 18, 24, 30, 36, 42, 48],    /* 柵・城壁・門 */
  gate: [1, 1, 2, 3, 4, 4, 5, 6],           /* うち、門 */
  id: {
    woodcutter: [2, 3, 4, 5, 6, 7, 8, 9], quarry: [2, 3, 4, 5, 6, 7, 8, 9],
    gatherer: [3, 4, 5, 6, 6, 6, 6, 6], hunter: [3, 4, 5, 6, 6, 6, 6, 6], fisher: [3, 4, 5, 6, 6, 6, 6, 6],
    farm: [2, 4, 6, 8, 10, 12, 14, 16],
    storehouse: [1, 2, 2, 3, 3, 4, 4, 5], depot: [1, 2, 2, 3, 3, 4, 4, 5], lodge: [1, 1, 1, 1, 2, 2, 3, 3],
    campfire: [2, 3, 3, 3, 3, 3, 3, 3], temple: [1, 3, 4, 4, 4, 4, 4, 4], market: [1, 3, 4, 5, 5, 5, 5, 5],
    port: [1, 1, 1, 2, 3, 4, 4, 4], park: [1, 1, 1, 2, 3, 4, 4, 4], hospital: [1, 1, 1, 2, 3, 4, 4, 4],
    well: [2, 3, 4, 5, 6, 7, 8, 9], levee: [2, 3, 4, 5, 6, 7, 8, 9], shelter: [2, 3, 4, 5, 6, 7, 8, 9],
  },
};
/** 敵を倒した報酬（金）と、波を退けた報酬（資材）。小さい：守りは稼ぎにならない */
export const BOUNTY = { kill: 1, siege: 2, boss: 5, cap: (b) => 6 + 4 * b, clear: (b) => 4 + 2 * b };
/** 波を退けたあとの修復：集落は +60、ほかの建物は最大の 15% */
export const MEND = { center: 60, other: 0.15 };
// 敵（基礎値）。kind: 種別 / dmg: 兵への威力 / bd: 建物への威力 / fly: 壁と地形を越える
// 実際の強さは、波の基準時代 b で決まる（battle.js の mkFoe：基礎値 × (1+0.1b)）
export const FOES = {
  wolf: { name: '狼', icon: '🐺', kind: 'swarm', hp: 20, dmg: 4, bd: 4, r: 0.55, cd: 1, sp: 1.2 },
  raider: { name: '蛮族', icon: '👹', kind: 'swarm', hp: 24, dmg: 5, bd: 6, r: 0.55, cd: 1, sp: 0.95 },
  raider_spear: { name: '襲撃兵', icon: '🗡️', kind: 'heavy', hp: 55, dmg: 7, bd: 9, r: 0.65, cd: 1, sp: 0.85 },
  horseman: { name: '騎馬賊', icon: '🏇', kind: 'fast', hp: 34, dmg: 5, bd: 7, r: 0.6, cd: 0.8, sp: 1.75 },
  ram: { name: '破城槌', icon: '🪵', kind: 'siege', hp: 85, dmg: 3, bd: 42, r: 0.8, cd: 1.5, sp: 0.65 },
  brigand: { name: '山賊', icon: '🏴‍☠️', kind: 'swarm', hp: 32, dmg: 7, bd: 7, r: 1.8, cd: 1.2, sp: 1, shot: 'bullet' },
  rebel: { name: '武装兵', icon: '🚀', kind: 'siege', hp: 95, dmg: 8, bd: 34, r: 2.2, cd: 1.4, sp: 0.85, shot: 'rocket' },
  armored: { name: '装甲車', icon: '🚙', kind: 'heavy', hp: 100, dmg: 10, bd: 14, r: 1.4, cd: 1.1, sp: 1.05, shot: 'bullet' },
  drone: { name: 'ドローン', icon: '🛸', kind: 'air', hp: 48, dmg: 4, bd: 9, r: 1.2, cd: 1, sp: 1.4, shot: 'bullet', fly: true },
  warmech: { name: '機動兵器', icon: '👾', kind: 'boss', hp: 320, dmg: 16, bd: 28, r: 1.6, cd: 1.2, sp: 0.85, shot: 'laser' },
};
/** 野の動物（中立）：こちらからは襲ってこない。狙うと攻撃でき、倒すと肉（食料）が少し手に入る
 *  meat 原始の量（時代ごとに少し増える） / flee 逃げ足 / mad 殴った相手に向かってくる秒数 / era いる時代 / n 同時にいる数 / size 体の大きさ */
export const WILD = {
  rabbit: { name: 'うさぎ', icon: '🐇', hp: 8, meat: 4, sp: 0.7, flee: 1.9, era: [0, 7], n: 3, size: 0.6, tip: '小さくてすばしこい。矢なら一息。' },
  deer: { name: '鹿', icon: '🦌', hp: 26, meat: 10, sp: 0.5, flee: 2.1, era: [0, 7], n: 4, size: 1, tip: '気づかれると群れごと逃げる。しばらく走ると疲れて足が止まる。' },
  boar: { name: '猪', icon: '🐗', hp: 45, meat: 12, dmg: 5, cd: 1.1, sp: 0.4, flee: 1.7, mad: 7, era: [0, 4], n: 3, size: 0.85, tip: '傷つけると突進してくる。' },
  mammoth: { name: 'マンモス', icon: '🦣', hp: 260, meat: 45, dmg: 15, cd: 1.7, sp: 0.28, flee: 0.95, mad: 16, era: [0, 0], n: 2, size: 1.7, tip: 'とても強い。殴ると怒って向かってくるので、何人かで囲む。' },
};
export const FOE_KIND = {
  swarm: { icon: '👥', name: '群れ', tip: '数で押してくる。目についた近い建物から襲う。範囲攻撃と連射が効く。' },
  heavy: { icon: '🛡️', name: '重装', tip: '硬い。矢と銃弾の傷が 2 割減る。開拓地と家を先に狙う。石の塔や弩で貫く。' },
  fast: { icon: '💨', name: '高速', tip: '足が速い。手前の家を素通りして、奥の資源の建物や開拓地を襲う。近接の兵で足を止める。' },
  siege: { icon: '🪓', name: '攻城', tip: '壁・門・塔を壊しにくる（ほかの建物には弱い）。近づく前に集中して倒す。' },
  air: { icon: '🪽', name: '飛行', tip: '壁も地形も兵も越えて、塔か集落へ飛ぶ。集落の射撃は当たらない。' },
  boss: { icon: '👑', name: '隊長', tip: '体力がとても多い。寄り道せず、集落へまっすぐ向かう。' },
};
/** 種別ごとの狙い：sight 建物が見える距離 / claim 開拓地が見える距離 / armor 矢と銃弾の効き / soft 壁と塔のほかを殴る威力（基礎値） */
export const FOE_AIM = { swarm: { sight: 2.6, claim: 3.2 }, heavy: { sight: 2.6, claim: 3.2, armor: 0.8 }, fast: { sight: 4, claim: 4 }, siege: { sight: 3.2, claim: 3.2, soft: 12 }, air: { sight: 3.5 }, boss: { sight: 0 } };
export const FOES_OF_ERA = [['wolf', 'raider'], ['raider', 'raider_spear'], ['raider_spear', 'horseman', 'ram'], ['horseman', 'brigand', 'ram'], ['brigand', 'brigand', 'ram'], ['rebel', 'armored'], ['armored', 'drone'], ['drone', 'warmech']];
// ---- 波：1分ごとに、4つの砦（北N・東E・南S・西W）のうち2〜4か所から同時に出る ----
// first: 最初の波まで / every: 間隔 / warn: 何秒前から強く予告するか / gap: 同じ列の敵が出る間隔
export const RAID = { first: 60, every: 60, warn: 25, gap: 0.65 };
export const WAVE_KEY = { w: 'wolf', r: 'raider', s: 'raider_spear', h: 'horseman', m: 'ram', b: 'brigand', u: 'rebel', a: 'armored', d: 'drone', X: 'warmech' };
/** 節目の波（4の倍数）に1体まじる隊長（B）。模型は id のものを使い、強さはここの値 */
export const BOSS = { 4: { id: 'raider', hp: 65, dmg: 6, bd: 8 }, 8: { id: 'raider_spear', hp: 95, dmg: 8, bd: 10 }, 12: { id: 'horseman', hp: 140, dmg: 10, bd: 14 }, 16: { id: 'brigand', hp: 180, dmg: 12, bd: 18 }, 20: { id: 'armored', hp: 230, dmg: 14, bd: 22 }, 24: { id: 'armored', hp: 270, dmg: 15, bd: 25 }, 28: { id: 'warmech', hp: 320, dmg: 16, bd: 28 } };
/** 波の予定表：[出る砦, 砦ごとの列（/ 区切り。先頭が主攻）]。n 番目の波の基準時代は b = min(7, floor(n/4)) */
export const WAVES = [
  ['NS', 'ww/rr'], ['EW', 'rww/rr'], ['NE', 'rrr/rww'], ['SW', 'Bsw/rrr'], ['NW', 'sw/hrr'], ['ES', 'hrr/srr'], ['NS', 'srr/srr'],
  ['EW', 'Bmrr/srr'], ['NE', 'shrr/srr'], ['SW', 'mrr/shrr'], ['ENS', 'mrr/hrr/srr'], ['NEW', 'Bmbrw/bbbr/shrr'], ['ESW', 'sshh/bbbr/mbrw'],
  ['SWN', 'mbbrr/shrr/bbrhhw'], ['WNE', 'sshh/mbbrr/srbbbr'], ['NES', 'Bmbbrr/ubbhh/abbbr'], ['ESW', 'bbrhhw/srbbbr/abbbr'], ['SWN', 'ubbhh/abbbr/mbbrr'],
  ['WNE', 'ubbhh/arbbhhw/aubbrr'], ['NES', 'Babbbr/ubbhh/uhhbbd'], ['ESW', 'arbbhhw/aubbrr/abbdd'], ['SWNE', 'abbbr/ubbhh/bbrhhw/srbbbr'],
  ['WNES', 'aubbrr/arbbhhw/uhhbbd/abbbr'], ['NESW', 'Babbdd/aubbrr/abbbr/ubbhh'], ['ESWN', 'dddhbb/arbbhhw/aubbrr/uhhbbd'], ['SWNE', 'aahbbd/dddhbb/uhhbbd/aubbrr'],
  ['WNES', 'aahbbd/arbbhhw/auhhbbd/auddhbb'], ['NESW', 'Baabbbrrh/aahbbd/auubbd/dddhbb'], ['ESWN', 'abr/auddhbb/auhhbbd/aauhbbr'], ['SWNE', 'auubbd/aauhbbr/aahbbd/aabbbrrh'],
  ['WNES', 'adbbr/auddhbb/aauhbbr/auhhbbd'], ['NESW', 'auddhhbb/aauhbbr/auubbd/aabbbrrh'], ['ESWN', 'Xdbbr/aauhbbr/auddhhbb/auddhbb'], ['SWNE', 'Xdbbr/aauhbbr/auddhhbb/auubbd'],
];
export const GATE = { N: { name: '北', arrow: '↑', dx: 0, dy: -1 }, E: { name: '東', arrow: '→', dx: 1, dy: 0 }, S: { name: '南', arrow: '↓', dx: 0, dy: 1 }, W: { name: '西', arrow: '←', dx: -1, dy: 0 } };
/** 敵の砦（基準時代ごと）。hp・dmg は基礎値。r 射程 / cd 間隔。壊すと、その方角の次の sup 波が半分になり、そのあと別の場所に建て直される。near：領土の縁までこのマス数より近いと、次の襲撃で移る / far：移り先が領土から離れるマス数 */
export const FORT = { hp: [180, 240, 320, 400, 500, 620, 760, 900], dmg: [6, 7, 9, 10, 12, 14, 16, 18], r: 4.5, cd: 1.5, sup: 2, near: 4, far: 6 };
/** 集落の自動射撃：集落は最初から、近づいた地上の敵を自分で撃つ。時代が進むと弾と威力が変わる（dmg は基礎値） */
export const CENTER_GUN = { r: 3, cd: 1.25, dmg: [5, 6, 7, 8, 9, 10, 11, 13], shot: ['arrow', 'arrow', 'bolt', 'bolt', 'bullet', 'bullet', 'laser', 'laser'] };
/** 相性表：縦は敵の種別、横は守りの手段。3 得意 / 2 有効 / 1 補助向き / 0 攻撃できない。説明文（カーソルを合わせたときの言葉）はここから作る */
export const MATCH_COLS = ['watchtower', 'stonetower', 'cannontower', 'turret', 'lasertower', 'gun', 'melee', 'ranged', 'siege', 'mounted'];
export const MATCHUP = {
  swarm: [2, 2, 3, 3, 2, 2, 2, 2, 3, 2],
  heavy: [1, 3, 2, 1, 3, 1, 2, 3, 2, 2],
  fast: [1, 2, 1, 3, 2, 1, 3, 2, 1, 2],
  siege: [1, 3, 2, 2, 2, 1, 2, 2, 2, 3],
  air: [0, 0, 0, 3, 3, 0, 0, 3, 0, 0],
  boss: [1, 3, 1, 2, 3, 1, 2, 2, 1, 2],
};
/** 段階⑥（経済の付け替え）までの仮の倍率：いまの建物・兵・塔の桁に、敵の基礎値を合わせる。基準時代 b で引く */
// 敵の拠点：first 最初にできるまで / every 次ができるまで / max 時代ごとの同時数 / wave 敵を送り出す間隔
// squad [基本, 拠点の強さ1段あたり, 時代1つあたり] / grow 強さが1段上がる秒数 / alive 拠点1つが同時に出しておける敵の数
export const CAMP = { first: 120, every: [70, 110], max: [1, 1, 2, 2, 2, 3, 3, 3], tier: [0, 1, 2, 2, 3, 3, 4, 4], wave: 32, squad: [1.3, 0.45, 0.35], lvHp: 0.08, hpEra: [240, 520, 2200, 3600, 9700, 14800, 16000, 40000]   /* 拠点の体力（時代ごと）。主人公＋兵3体で20〜30秒 */, grow: 110, maxLv: 5, alive: 12, hp: 240, gold: 22, guardEvery: 14, lootCd: 2.4, lootKill: 3 };
// 数値の説明（カーソルを合わせると出る）
// 季節：35秒（5年）ごとに移る。畑と採集の産出が変わる
export const SEASONS = [
  { name: '春', icon: '🌸', food: 1.05, tint: [3.4, 0.95, 2.4] },
  { name: '夏', icon: '☀️', food: 1, tint: [1, 1, 1] },
  { name: '秋', icon: '🍂', food: 1.1, tint: [3.0, 1.1, 0.5] },
  { name: '冬', icon: '❄️', food: 0.85, tint: [2.2, 1.6, 2.4] },
];
export const SEASON_TICKS = 35;
export const TIPS = {
  range: '塔の射程。山のとなりは高台になり +0.8（2つまで）。まわりに森が残っていると見通しが悪く -0.3 ずつ（4つまで）。壁・門のとなりは +0.5（2つまで）。2 つの塔が続けて同じ敵を撃つと十字砲火になり、その敵の足が止まる。',
  season: '季節は5年ごとに移る。畑と採集所の産出は 春+5% / 秋+10% / 冬-15%。秋の入りに食料が上限の7割以上あると収穫祭（秋のあいだ幸福+5）、足りないと-5。冬に備えて食料を蓄えるか、漁や牧畜など季節に左右されない食料を持とう。',
  pop: '人口 / 住める人数。住居を増やすと人が増える。',
  work: '手の空いている働き手 / 人口。建物と兵は働き手を使う。足りないと職場は建てられない。家は働き手がいなくても建てられ、人口が増える。',
  idle: '手の空いている人。働く建物を増やせる。',
  happy: '幸福。高いと産出と人口の伸びが上がる。文化施設で上げ、煙や住宅不足で下がる。',
  defense: '守りの固さ。塔の威力が上がる（守り 20 で +17%、60 で +38%、最大 +60%）。城・壁・塔・焚き火で上がる。',
  power: '電力の供給 / 需要。足りないと電気を使う建物が止まる。電気は発電所から 6 マス以内に届く。発電所が集落か道のそばにあれば、集落のまわりと道のそばの建物すべてにも届く（届かない建物には 🔌 が出る）。',
  district: '働き手のいる同じ働きの建物（知識・金・工業。煙を出す建物は工業）を 3 軒以上、縦横にとなり合わせると街になり、産出が上がる（3 軒 +10%、5 軒 +20%）。足もとに色のついた敷石が出る。',
  poll: '汚染。多いと幸福が下がる。公園で減らせる。煙は風下へ5マス流れ、家の住み心地と食料の建物の産出を下げる。森（木が残るマス）と山で止まる。火事も風下へ移りやすく、火の粉は 1 マス飛びこえる。',
  flow: '道の効き目。集落のまわりと道のそばの建物に効き、集落から近いほど大きい（6マスまで +20%、20マスより先は +5%）。道のそばの市場・貯蔵庫からは数え直す。',
  army: 'いま動ける兵の数 / 兵の小屋の数。🛡️近接は敵を2体まで足止めし、🏹射手は飛ぶ敵も撃て、💥攻城は範囲攻撃、🐎機動は足が速い。敵は、足止めされないかぎり兵にかまわず建物と集落へ向かう。⚔️ の兵の小屋を1つ建てると兵が1体つき、倒れても30秒ほどで小屋から戻る（焚き火・神殿・病院が2マス以内なら半分）。航の部隊は兵の数に入らない。兵を選び、敵や敵の拠点を右クリックすると攻撃する。',
  life: '航（わたる）の残りの寿命。年とともに減り、0になる前に時空ロケットを組み上げる。⏱ は次の時代の自己最速までの年数（過ぎると ▼）。',
};
export const SHIP = { name: '時空ロケット', icon: '🚀', stages: ['🛠️', '🫧', '🔥'], stage: { gold: 700, stone: 400, know: 1100 }, time: 45, techs: ['rocketry', 'lifesupport'], haltR: 2.5, slow: 1 / 3, final: { rows: [32, 33, 34], hp: [1.1, 1.15, 1.2] } };   /* raid：組み立てを始めるたびに二方から来る敵の数（1方向あたり） */

export const WORK_ORDER = ['site', 'food', 'army', 'infra', 'logi', 'material', 'economy', 'culture', 'wonder', 'house'];
export const CATS = {
  house: { name: '住居', icon: '🏠', tip: '人が住む建物。住める人数が人口の上限になり、人口は働き手になる。' },
  food: { name: '食料', icon: '🍖', tip: '採集・狩り・畑・漁など。地形のそばに置くと多く採れる。' },
  material: { name: '資源', icon: '⛏️', tip: '木と資材を集める建物。森や山のとなりに置く。' },
  culture: { name: '文化', icon: '🎭', tip: '幸福と知識を生む建物。幸福が高いほど産出が増え、知識で技術を研究する。' },
  economy: { name: '経済', icon: '💰', tip: '金を稼ぐ建物。金は技術の研究、兵、後の時代の建物に使う。' },
  infra: { name: '防衛・電力', icon: '🛡️', tip: '塔・柵・門と、後の時代の発電所。敵の拠点から集落を守る。' },
  army: { name: '兵', icon: '⚔️', tip: '兵の小屋。1つ建てると、その兵が1体つく（兵は働き手を1人使う）。倒れても、しばらくすると小屋から戻ってくる。小屋を壊されると兵もいなくなる。新しい時代の技術で、強い兵の小屋が建てられる。' },
  logi: { name: '開拓・備え', icon: '🚩', tip: '開拓地（領土を広げ、道が通る）、貯蔵庫、井戸（火事と疫病）、堤防（洪水）、避難所（竜巻・地震・隕石）、橋。' },
  wonder: { name: '遺産', icon: '🏆', tip: 'それぞれ1つだけ建てられる大きな建物。高いが、文明全体に効く。' },
};

const T = TERRAIN;
// adj: 隣接ボーナス {t:地形}|{b:建物}|{cat:カテゴリ} per=1つあたり max=上限 / need: 隣接必須の地形
export const BUILDINGS = {
  center: { name: '集落', icon: '🏕️', cat: 'house', era: 0, fixed: true, hp: 900, gun: true, tip: '近づいた地上の敵を、自分で撃つ（射程 3 マス。飛ぶ敵は撃てない）。時代が進むと、矢から弩、銃、光線へと強くなる。耐久が 0 になると、そこで終わり。波を退けるたびに少し直る。', cost: {}, housing: 5, happy: 5, defense: 2, prod: { food: 0.8, wood: 0.2, know: 0.4 } },
  plaza: { name: '集落', icon: '🏕️', cat: 'house', era: 0, fixed: true, part: true, cost: {}, hp: 99999 },   /* 集落の残り3マス（集落は 2×2） */

  tent: { name: 'テント', icon: '⛺', cat: 'house', era: 0, cost: { wood: 10 }, housing: 4, up: 'hut', hp: 80 },
  hut: { name: '家', icon: '🛖', cat: 'house', era: 1, tech: 'building', cost: { wood: 25, stone: 10 }, housing: 8, up: 'stonehouse', hp: 120 },
  stonehouse: { name: '石の家', icon: '🏘️', cat: 'house', era: 2, tech: 'castle', cost: { stone: 60, wood: 30 }, housing: 14, up: 'apartment', hp: 180 },
  apartment: { name: 'アパート', icon: '🏢', cat: 'house', era: 4, tech: 'sanitation', cost: { stone: 140, gold: 60 }, housing: 32, up: 'tower', hp: 260 },
  tower: { name: '高層住宅', icon: '🏙️', cat: 'house', era: 5, tech: 'massprod', cost: { stone: 280, gold: 220 }, housing: 70, hp: 340 },

  gatherer: { name: '採集場', icon: '🧺', cat: 'food', era: 0, cost: { wood: 8 }, workers: 2, prod: { food: 1.0 }, adj: { t: T.FOREST, per: 0.05, max: 0.15 }, hp: 90 },
  hunter: { name: '狩猟小屋', icon: '🏹', cat: 'food', era: 0, tech: 'hunting', cost: { wood: 20 }, workers: 2, prod: { food: 1.6 }, need: T.FOREST, hp: 110 },
  fisher: { name: '漁場', icon: '🎣', cat: 'food', era: 0, cost: { wood: 20 }, workers: 2, prod: { food: 1.8 }, need: T.WATER, hp: 100 },
  farm: { name: '農場', icon: '🌾', cat: 'food', era: 1, tech: 'farming', cost: { wood: 30 }, workers: 3, prod: { food: 3.0 }, adj: { t: T.WATER, per: 0.1, max: 0.2 }, hp: 120 },
  port: { name: '港', icon: '⚓', cat: 'food', era: 3, tech: 'navigation', cost: { wood: 120, gold: 60 }, workers: 6, prod: { food: 5, gold: 3 }, need: T.WATER, hp: 200 },

  woodcutter: { name: '伐採所', icon: '🪓', cat: 'material', era: 0, tech: 'tools', cost: { wood: 10 }, workers: 2, prod: { wood: 0.8 }, need: T.FOREST, adj: { t: T.FOREST, per: 0.05, max: 0.15 }, hp: 100 },
  quarry: { name: '石切り場', icon: '⛏️', cat: 'material', era: 0, cost: { wood: 25 }, workers: 3, prod: { stone: 0.8 }, need: T.MOUNTAIN, hp: 140 },

  campfire: { name: '焚き火', icon: '🔥', cat: 'culture', era: 0, tech: 'fire', cost: { wood: 15 }, happy: 5, defense: 1, prod: { know: 0.3 }, tip: 'まわり2マスの建物は吹雪でも凍らない（置くときに ♨️ が出る）。そばの兵の小屋は、兵の戻りが半分の時間になる。', hp: 80 },
  temple: { name: '神殿', icon: '🏛️', cat: 'culture', era: 1, tech: 'writing', cost: { wood: 30, stone: 45 }, workers: 1, happy: 10, prod: { know: 0.9 }, hp: 150 },
  university: { name: '大学', icon: '🎓', cat: 'culture', era: 3, tech: 'printing', cost: { stone: 130, gold: 90 }, workers: 6, prod: { know: 4 }, cons: { gold: 0.35 }, adj: { b: 'temple', per: 0.1, max: 0.2 }, hp: 230, max: 3 },
  hospital: { name: '病院', icon: '🏥', noFest: true, cat: 'culture', era: 5, tech: 'medicine', cost: { stone: 220, gold: 180 }, workers: 8, power: -5, happy: 15, hp: 260 },
  park: { name: '公園', icon: '🌳', cat: 'culture', era: 5, tech: 'welfare', cost: { wood: 80, gold: 80 }, happy: 10, pollution: -6, hp: 160 },
  lab: { name: '研究所', icon: '🔬', cat: 'culture', era: 5, tech: 'science', cost: { stone: 260, gold: 300 }, workers: 10, power: -8, prod: { know: 12 }, cons: { gold: 1 }, adj: { b: 'university', per: 0.1, max: 0.2 }, hp: 280, max: 4 },

  market: { name: '市場', icon: '🏪', cat: 'economy', era: 1, tech: 'currency', cost: { wood: 45, stone: 20 }, workers: 2, prod: { gold: 1 }, adj: { cat: 'house', per: 0.05, max: 0.2 }, hp: 120 },
  bank: { name: '銀行', icon: '🏦', cat: 'economy', era: 3, tech: 'banking', cost: { stone: 110, gold: 90 }, workers: 4, prod: { gold: 2.5 }, adj: { b: 'market', per: 0.1, max: 0.2 }, hp: 210, max: 4 },
  factory: { name: '工場', icon: '🏭', cat: 'economy', era: 4, tech: 'steam', cost: { stone: 200, gold: 150 }, workers: 8, prod: { gold: 2.5, stone: 1.5 }, pollution: 8, adj: { b: 'depot', per: 0.1, max: 0.2 }, hp: 260, max: 4 },

  hut_warrior: { name: '戦士の小屋', icon: '🪓', cat: 'army', era: 0, cost: { food: 15, wood: 20 }, hp: 140, gar: 'warrior', role: 'melee', up: 'barracks', hut: true },
  hut_archer: { name: '弓兵の小屋', icon: '🏹', cat: 'army', era: 0, tech: 'hunting', cost: { food: 20, wood: 35 }, hp: 120, gar: 'archer', role: 'ranged', up: 'hut_crossbow', hut: true },
  barracks: { name: '槍兵の兵舎', icon: '🛡️', cat: 'army', era: 1, tech: 'bronze', cost: { food: 25, wood: 40, stone: 25 }, gar: 'spearman', role: 'melee', up: 'hut_sword', hp: 200 },
  hut_sword: { name: '剣士の兵舎', icon: '🗡️', cat: 'army', era: 2, tech: 'iron', cost: { food: 35, wood: 40, stone: 55 }, hp: 260, gar: 'swordsman', role: 'melee', hut: true },
  hut_crossbow: { name: '弩兵の射場', icon: '🎯', cat: 'army', era: 2, tech: 'crossbow', cost: { food: 20, wood: 50, stone: 45, gold: 20 }, hp: 220, gar: 'crossbow', role: 'ranged', up: 'hut_musket', hut: true },
  hut_musket: { name: '銃兵の屯所', icon: '🔫', cat: 'army', era: 3, tech: 'gunpowder', cost: { food: 25, wood: 40, stone: 65, gold: 50 }, hp: 240, gar: 'musketeer', role: 'ranged', up: 'hut_rifle', hut: true },
  hut_cannon: { name: '砲兵の陣地', icon: '💣', cat: 'army', era: 3, tech: 'artillery', cost: { wood: 40, stone: 100, gold: 80 }, hp: 300, gar: 'cannon', role: 'siege', up: 'hut_missile', hut: true },
  hut_rifle: { name: '小銃兵の兵営', icon: '🪖', cat: 'army', era: 4, tech: 'rifling', cost: { food: 25, stone: 95, gold: 90 }, hp: 300, gar: 'rifleman', role: 'ranged', hut: true },
  hut_tank: { name: '戦車庫', icon: '🚜', cat: 'army', era: 5, tech: 'armor', cost: { stone: 155, gold: 170 }, hp: 400, gar: 'tank', role: 'mounted', up: 'hut_mech', hut: true },
  hut_plane: { name: '飛行場', icon: '✈️', cat: 'army', era: 5, tech: 'aviation', cost: { stone: 130, gold: 150 }, hp: 320, gar: 'fighter', role: 'ranged', up: 'hut_drone', hut: true },
  hut_drone: { name: '無人機の格納庫', icon: '🛸', cat: 'army', era: 6, tech: 'uav', cost: { stone: 160, gold: 200 }, hp: 350, gar: 'skydrone', role: 'ranged', hut: true },
  hut_missile: { name: 'ミサイル基地', icon: '🚀', cat: 'army', era: 7, tech: 'rocketry', cost: { stone: 230, gold: 260 }, hp: 420, gar: 'missile', role: 'siege', hut: true },
  hut_mech: { name: '機動兵の格納庫', icon: '🤖', cat: 'army', era: 7, tech: 'mecha', cost: { stone: 240, gold: 280 }, hp: 450, gar: 'mech', role: 'mounted', hut: true },
  castle: { name: '城', icon: '🏰', cat: 'army', era: 2, tech: 'castle', cost: { food: 30, wood: 40, stone: 90, gold: 30 }, workers: 1, defense: 8, happy: 5, gar: 'knight', role: 'mounted', gun: { r: 2.8, dmg: 10, cd: 1.5, shot: 'bolt' }, tip: '騎士が1体つく。城そのものも、近づいた地上の敵を弩で撃つ（騎士が出ているあいだも）。', hp: 400 },
  coalplant: { name: '火力発電所', icon: '🔌', cat: 'infra', era: 4, tech: 'electricity', cost: { stone: 180, gold: 140 }, workers: 5, power: 40, pollution: 12, cons: { gold: 0.5 }, hp: 280, max: 4 },
  fusion: { name: '核融合炉', icon: '⚛️', cat: 'infra', era: 7, tech: 'fusion', cost: { stone: 550, gold: 650 }, workers: 10, power: 100, hp: 400, unique: true },
  spacecenter: { name: '宇宙センター', icon: '🛰️', cat: 'infra', era: 7, tech: 'rocketry', cost: { stone: 450, gold: 900 }, workers: 20, power: -40, unique: true, hp: 600 },

  // 防御塔・壁（敵の侵攻を止める。tw: 射程・威力・間隔・弾 / hp: 耐久 / keep: 毎秒の維持費）
  watchtower: { name: '見張り台', icon: '🏹', cat: 'infra', era: 0, tech: 'tools', workers: 1, cost: { wood: 30 }, defense: 2, hp: 140, tw: { r: 3, dmg: 8, cd: 1, shot: 'arrow' }, up: 'stonetower', tip: '集落にいちばん近づいた地上の敵を弓で撃つ。飛ぶ敵は撃てない。山のとなりは遠くまで届き、森のとなりは届きにくい。壁・門のとなりに建てると射程が伸びる（🧱）。', max: 5 },
  stonetower: { name: '石の塔', icon: '🗼', cat: 'infra', era: 2, tech: 'castle', workers: 1, cost: { wood: 25, stone: 70 }, defense: 4, hp: 320, keep: { gold: 0.1 }, tw: { r: 3.8, dmg: 21, cd: 1.4, shot: 'bolt', prio: ['siege', 'heavy', 'boss'] }, tip: '射程の長い弩で、1 体を深く貫く。攻城・重装・隊長を先に狙う。飛ぶ敵は撃てない。', max: 6 },
  cannontower: { name: '砲台', icon: '💣', cat: 'infra', era: 3, tech: 'artillery', workers: 2, cost: { wood: 20, stone: 120, gold: 65 }, defense: 5, hp: 360, keep: { gold: 0.25 }, tw: { r: 3.5, dmg: 30, cd: 2, shot: 'ball', splash: 1.2, dense: true }, tip: '範囲攻撃。地上の敵がいちばん固まっているところへ撃ち、まわり 1.2 マスの 3 体までにも 4 割の傷。飛ぶ敵は撃てない。', max: 4 },
  turret: { name: '機銃塔', icon: '🔫', cat: 'infra', era: 5, tech: 'machinegun', workers: 2, cost: { stone: 160, gold: 180 }, defense: 6, hp: 420, keep: { gold: 0.5 }, power: -3, tw: { r: 3.4, dmg: 7, cd: 0.3, shot: 'bullet', air: true, prio: ['air', 'fast'] }, tip: '連射。飛ぶ敵と足の速い敵を先に狙う。重装には効きにくい。電力が要る。', max: 6 },
  lasertower: { name: 'レーザー塔', icon: '🔆', cat: 'infra', era: 6, tech: 'laser', workers: 2, cost: { stone: 210, gold: 250 }, defense: 6, hp: 400, keep: { gold: 0.65 }, power: -4, tw: { r: 4.3, dmg: 30, cd: 1.2, shot: 'laser', air: true, prio: ['air', 'boss', 'heavy'] }, tip: '遠くまで届く光線で 1 体を貫く。飛ぶ敵・隊長・重装を先に狙う。電力が要る。', max: 4 },
  palisade: { name: '柵', icon: '🪵', cat: 'infra', era: 0, tech: 'building', cost: { wood: 6 }, hp: 90, wall: true, up: 'stonewall', tip: '敵の足を止める。敵はすき間を選んで進む。' },
  gate: { name: '城門', icon: '⛩️', cat: 'infra', era: 2, tech: 'castle', cost: { wood: 20, stone: 35 }, hp: 180, wall: true, gate: true, tip: '道を通したまま壁を閉じられる。味方と住民は通れ、敵は通れない。' },
  stonewall: { name: '城壁', icon: '🧱', cat: 'infra', era: 2, tech: 'iron', cost: { stone: 20 }, hp: 240, wall: true, defense: 1, tip: '壊されにくい壁。すき間に塔を置いて敵を集める。' },

  // 道・倉庫
  canal: { name: '水路', icon: '💧', cat: 'logi', era: 1, tech: 'farming', cost: { stone: 6, wood: 4 }, canal: true, hp: 120, tip: '水辺からつなげて引くと水が流れる。水の流れる水路から 2 マス以内の畑・採集場は干ばつで枯れず、となりの農場は水辺のとなりと同じだけ収穫が増える。水辺につながっていない水路は乾いたまま。' },
  well: { name: '井戸', icon: '⛲', cat: 'logi', era: 0, tech: 'sanitation', cost: { wood: 8, stone: 12 }, well: true, tip: 'まわり2マスの建物を火事と病から守る。火が移ってこなくなり、出火してもすぐ消える。近くの家は住みやすくなる。数に上限があるので、守りたい場所を選んで置く。', hp: 120 },
  bridge: { name: '橋', icon: '🌉', cat: 'logi', era: 0, cost: { wood: 14 }, hp: 9999, bridge: true, water: true, tip: '水の上を渡れるようにする。開拓地を結ぶ道も、橋があればそこを通る。ただし敵も渡ってくる。' },
  outpost: { name: '開拓地', icon: '🚩', cat: 'logi', era: 0, tech: 'bronze', cost: { food: 30, wood: 40, stone: 15 }, workers: 2, hp: 220, claim: 4, keep: { food: 0.2 }, gun: { r: 2.2, dmg: 4, cd: 1.5, shot: 'arrow' }, tip: 'まわり4マスを領土に加え、いちばん近い開拓地（最初は集落）と道が自動で結ばれる。道の近くでは味方が1.2倍速く歩ける（敵は速くならない）。領土の縁の2マス外まで建てられる。領土を広げる手段は開拓地だけ。近づいた地上の敵を自分で撃つ（弱い）。外には肥えた土地（畑・採集場 +20%）と、🔩 鉄・🟡 金・🔮 水晶・⚫ 石炭の山がある。鉄の山は、最初の開拓地で届くところに必ずある。ただし敵は開拓地と外の建物を先に襲うので、広げるほど守る場所が増える。壊されると、その先の領土と建物は止まる。時代+1か所まで。' },
  levee: { name: '堤防', icon: '🧱', cat: 'logi', era: 0, cost: { wood: 12, stone: 6 }, levee: true, hp: 180, tip: 'となりの8マスを洪水から守る。水辺に沿って並べると、内側を広く守れる。堤防そのものは水に浸からない。' },
  shelter: { name: '避難所', icon: '⛑️', cat: 'logi', era: 0, tech: 'fire', cost: { wood: 30, stone: 20 }, workers: 1, shelter: 3, hp: 200, tip: 'まわり3マスの家は、竜巻・地震・隕石で人を失わない（建物は壊れる）。災害のとき、近くの人はここへ走る。' },
  lodge: { name: '職人小屋', icon: '🛠️', cat: 'logi', era: 0, tech: 'writing', cost: { wood: 45, stone: 15 }, workers: 2, lodge: 1, hp: 180, tip: '職人の組が1つ増え、同時に建てられる数が1つ増える。職人はここからも出るので、建てたい場所の近くに置くと早く着く。' },
  /* 建設中の敷地：職人が集落から歩いて来て建てる。建ち上がると of の建物に置き換わる */
  site: { name: '建設中', icon: '🏗️', cat: 'site', era: 0, workers: 1, hp: 120, site: true, tip: '職人が集落の中心か、近い開拓地から来て建てている。遠いほど着くのに時間がかかり、集落のまわりか道のそばなら1.2倍速く着く。働き手が足りないと遅くなる（家だけは、住む人が自分で建てるので遅れない）。同時に動ける職人の組は 2＋時代＋開拓地＋🛠️職人小屋の数で、超えた敷地は置いた順に待つ（💤）。' },
  storehouse: { name: '貯蔵庫', icon: '📦', cat: 'logi', era: 0, workers: 1, cost: { wood: 25 }, store: 250, up: 'depot', tip: '資源の上限を増やす。上限を超えた分は捨てられる。', hp: 140 },
  depot: { name: '物流倉庫', icon: '🏗️', cat: 'logi', era: 4, tech: 'steam', cost: { stone: 180 }, store: 1200, keep: { gold: 0.2 }, tip: '資源の上限を増やす。', hp: 240 },

  // 遺産（各1つ・全体効果）
  stonehenge: { name: '巨石の環', icon: '🗿', cat: 'wonder', era: 0, cost: { stone: 60, wood: 60 }, unique: true, happy: 5, fx: { res: { know: 1.15 } }, hp: 300 },
  pyramid: { name: 'ピラミッド', icon: '🔺', cat: 'wonder', era: 1, tech: 'currency', cost: { food: 100, stone: 180 }, unique: true, fx: { cost: 0.85 }, hp: 300 },
  greatlibrary: { name: '大図書館', icon: '📚', cat: 'wonder', era: 1, tech: 'writing', cost: { wood: 180, stone: 150 }, unique: true, fx: { res: { know: 1.2 } }, hp: 300 },
  cathedral: { name: '大聖堂', icon: '⛪', cat: 'wonder', era: 2, tech: 'welfare', cost: { stone: 240, gold: 100 }, unique: true, happy: 10, fx: { growth: 1.15 }, hp: 300 },
};

// 技術ツリー  req: 前提 / col・row: ツリー上の位置（列は前提の深さ。時代とは対応しない）/ pts: 研究すると入る時代ポイント
// pts は 2〜4：守りの技術 2、経済・生産 3、学問・医療 4（合計 95）。差は小さく保つ。era は副資源（TECH_RES）と絵の予備にだけ使う
/** 技術が何を伸ばすか（札の右上の印）。先に書いたものが主役で、名前まで出る。色は札の縁にも使う */
export const GAINS = {
  know: { name: '知識', icon: '💡', color: '#6fb7ff' }, food: { name: '食料', icon: '🍖', color: '#8bd45f' }, wood: { name: '木材', icon: '🪵', color: '#c99455' }, stone: { name: '資材', icon: '🪨', color: '#aebbc9' }, gold: { name: '金', icon: '💰', color: '#f4c84a' },
  home: { name: '人口', icon: '🏠', color: '#ff9f5a' }, happy: { name: '幸福', icon: '😊', color: '#ff93c4' }, safe: { name: '災害', icon: '⛑️', color: '#5fd3c6' }, power: { name: '電力', icon: '⚡', color: '#ffe14d' }, land: { name: '領土', icon: '🚩', color: '#ff8a7a' }, ship: { name: '宇宙船', icon: '🚀', color: '#b89dff' },
  atk: { name: '兵', icon: '⚔️', color: '#ff7a66' }, tower: { name: '塔', icon: '🗼', color: '#ff9e6b' }, wall: { name: '柵', icon: '🪵', color: '#c99455' },
};
/** ツリーの横の段。上の3段が軍備、下の5段が内政 */
export const LANES = [['🏹', '射撃'], ['⚔️', '近接・空'], ['🏰', '城・重砲'], ['⚒️', '産業'], ['💡', '学問'], ['💰', '商業'], ['🍖', '食料'], ['😊', '暮らし']];
export const TECHS = {
  tools: { name: '石器', icon: '🪨', gain: ['wood', 'tower'], era: 0, col: 0, row: 3, cost: 20, pts: 2 },
  fire: { name: '火', icon: '🔥', gain: ['know', 'safe'], era: 0, col: 0, row: 4, cost: 15, pts: 2 },
  hunting: { name: '狩猟', icon: '🏹', gain: ['atk', 'food'], war: 1, era: 0, col: 1, row: 0, cost: 45, pts: 2, req: ['tools'] },

  building: { name: '建築', icon: '🧱', gain: ['home', 'wall'], era: 1, col: 1, row: 3, cost: 55, pts: 2, req: ['tools'] },
  bronze: { name: '青銅', icon: '⚒️', gain: ['atk', 'land'], war: 1, era: 1, col: 1, row: 1, cost: 90, pts: 2, req: ['tools'] },
  writing: { name: '文字', icon: '📜', gain: ['know'], era: 1, col: 1, row: 4, cost: 75, pts: 3, req: ['fire'] },
  currency: { name: '通貨', icon: '🪙', gain: ['gold'], era: 1, col: 2, row: 5, cost: 140, pts: 3, req: ['writing'], fx: { tax: 1 } },
  farming: { name: '農耕', icon: '🌾', gain: ['food'], era: 1, col: 1, row: 6, cost: 95, pts: 3, req: ['fire'] },

  castle: { name: '築城', icon: '🏰', gain: ['tower', 'atk', 'home'], war: 1, era: 2, col: 2, row: 2, cost: 240, pts: 2, req: ['building', 'bronze'] },
  iron: { name: '鉄', icon: '🗡️', gain: ['atk', 'food', 'wood', 'stone'], war: 1, era: 2, col: 2, row: 1, cost: 220, pts: 2, req: ['bronze'], fx: { mult: { 'cat:food': 1.1 }, res: { wood: 1.1, stone: 1.1 } } },
  printing: { name: '印刷', icon: '📖', gain: ['know'], era: 3, col: 3, row: 4, cost: 420, pts: 4, req: ['currency'], fx: { res: { know: 1.1 } } },
  banking: { name: '銀行', icon: '🏦', gain: ['gold'], era: 3, col: 3, row: 5, cost: 540, pts: 3, req: ['currency'], fx: { res: { gold: 1.2 } } },
  navigation: { name: '航海', icon: '⛵', gain: ['food', 'gold'], era: 3, col: 3, row: 6, cost: 440, pts: 3, req: ['farming', 'currency'], fx: { mult: { fisher: 1.15 } } },
  sanitation: { name: '衛生', icon: '🚰', gain: ['home', 'safe'], era: 4, col: 3, row: 7, cost: 760, pts: 3, req: ['farming', 'currency'], fx: { growth: 1.1 } },
  steam: { name: '蒸気', icon: '🚂', gain: ['stone', 'gold'], era: 4, col: 4, row: 3, cost: 720, pts: 3, req: ['iron', 'printing'], fx: { res: { stone: 1.15 } } },
  electricity: { name: '電気', icon: '💡', gain: ['power'], era: 4, col: 4, row: 4, cost: 980, pts: 4, req: ['printing'] },
  welfare: { name: '福祉', icon: '🤝', gain: ['happy'], era: 4, col: 4, row: 7, cost: 940, pts: 3, req: ['banking', 'sanitation'], fx: { happy: 6 } },
  massprod: { name: '大量生産', icon: '🏭', gain: ['gold', 'home'], era: 5, col: 5, row: 3, cost: 1500, pts: 3, req: ['steam', 'electricity'], fx: { mult: { factory: 1.15 } } },
  science: { name: '科学', icon: '🔬', gain: ['know'], era: 5, col: 5, row: 4, cost: 1700, pts: 4, req: ['electricity'], fx: { mult: { university: 1.15 } } },
  medicine: { name: '医学', icon: '💊', gain: ['happy', 'safe'], era: 5, col: 5, row: 7, cost: 1500, pts: 4, req: ['sanitation'] },

  computer: { name: '計算機', icon: '🖥️', gain: ['gold', 'stone'], era: 6, col: 6, row: 4, cost: 2800, pts: 4, req: ['science'], fx: { mult: { factory: 1.1 } } },
  internet: { name: 'ネット', icon: '🌐', gain: ['know'], era: 6, col: 7, row: 4, cost: 3200, pts: 4, req: ['computer'], fx: { res: { know: 1.1 } } },
  rocketry: { name: 'ロケット', icon: '🚀', gain: ['ship', 'atk'], era: 7, col: 7, row: 3, cost: 4000, pts: 3, req: ['computer', 'massprod'] },
  fusion: { name: '核融合', icon: '⚛️', gain: ['power'], era: 7, col: 6, row: 3, cost: 3600, pts: 3, req: ['science', 'massprod'] },
  lifesupport: { name: '生命維持', icon: '🫧', gain: ['ship'], era: 7, col: 6, row: 7, cost: 3800, pts: 4, req: ['medicine', 'science'] },

  // 軍備（war: 1）：研究画面のいちばん上の3行。1つ研究するごとに、強い兵か塔が1〜2種類、必ず手に入る
  crossbow: { name: '弩', icon: '🎯', gain: ['atk'], war: 1, era: 2, col: 2, row: 0, cost: 180, pts: 2, req: ['hunting', 'bronze'] },
  gunpowder: { name: '火薬', icon: '🧨', gain: ['atk'], war: 1, era: 3, col: 3, row: 0, cost: 300, pts: 2, req: ['crossbow', 'iron'] },
  artillery: { name: '砲術', icon: '💣', gain: ['tower', 'atk'], war: 1, era: 3, col: 4, row: 2, cost: 380, pts: 2, req: ['gunpowder', 'castle'] },
  rifling: { name: 'ライフル', icon: '🪖', gain: ['atk'], war: 1, era: 4, col: 5, row: 0, cost: 620, pts: 2, req: ['gunpowder', 'steam'] },
  machinegun: { name: '機関銃', icon: '🔫', gain: ['tower'], war: 1, era: 5, col: 6, row: 0, cost: 950, pts: 2, req: ['rifling', 'electricity'] },
  aviation: { name: '航空技術', icon: '✈️', gain: ['atk'], war: 1, era: 5, col: 6, row: 1, cost: 1100, pts: 2, req: ['rifling', 'massprod'] },
  armor: { name: '戦車', icon: '🚜', gain: ['atk'], war: 1, era: 5, col: 6, row: 2, cost: 1150, pts: 2, req: ['artillery', 'massprod'] },
  laser: { name: 'レーザー', icon: '🔆', gain: ['tower'], war: 1, era: 6, col: 7, row: 0, cost: 1700, pts: 2, req: ['machinegun', 'computer'] },
  uav: { name: '無人機', icon: '🛸', gain: ['atk'], war: 1, era: 6, col: 7, row: 1, cost: 1600, pts: 2, req: ['aviation', 'computer'] },
  mecha: { name: '機動兵器', icon: '🤖', gain: ['atk'], war: 1, era: 7, col: 7, row: 2, cost: 2300, pts: 2, req: ['armor', 'fusion'] },
};

// 特性（時代が進むたびに3択）  r: 0=並 1=希少 2=伝説 3=呪い
// 置き方の決まり（特性）：短い表記
export const RULES = {
  hermit: '森のとなりで、集落と道から離れると ×1.3',
  terrace: '🌾畑が山のとなりなら ×1.5',
  hearth: '🔥焚き火から2マス以内 ×1.15',
  waterfront: '🏠家が水辺や水路のとなりなら ×1.3',
  compact: 'となり4軒〜 ×1.2／0軒 ×0.9',
  caravan: '🛣️道の効き目2倍／集落と道から離れると ×0.85',
};
export const PERKS = {
  bounty: { name: '豊穣', icon: '🌽', r: 0, fx: { mult: { 'cat:food': 1.2 } } },
  lumber: { name: '木こり', icon: '🪓', r: 0, fx: { res: { wood: 1.3 } } },
  mason: { name: '石工', icon: '🧱', r: 0, fx: { res: { stone: 1.3 } } },
  lore: { name: '語り部', icon: '📖', r: 0, fx: { res: { know: 1.15 } } },
  trade: { name: '交易', icon: '🐫', r: 0, fx: { res: { gold: 1.2 } } },
  family: { name: '大家族', icon: '👶', r: 0, fx: { growth: 1.5 } },
  sturdy: { name: '頑丈な家', icon: '🏠', r: 0, fx: { housing: 1.15 } },
  feast: { name: '祝祭', icon: '🎉', r: 0, fx: { happy: 8 } },
  watch: { name: '見張り', icon: '🗼', r: 0, fx: { defense: 1.5, defAdd: 5 } },
  pioneer: { name: '開拓', icon: '🚩', r: 0, fx: { terr: 2 } },
  thrift: { name: '倹約', icon: '🔨', r: 0, fx: { cost: 0.9 } },
  irrigation: { name: '灌漑', icon: '💧', r: 1, fx: { mult: { farm: 1.4 } } },
  prospect: { name: '山師', icon: '⛏️', r: 1, fx: { res: { stone: 1.4 } } },
  scholar: { name: '学者', icon: '🎓', r: 1, fx: { tech: 0.88 } },
  planner: { name: '区画整理', icon: '📐', r: 1, fx: { adj: 1.6 } },
  diligent: { name: '勤勉', icon: '💪', r: 1, fx: { all: 1.1 } },
  herbal: { name: '薬草', icon: '🌿', r: 1, fx: { guard: 0.5 } },
  goldroad: { name: '黄金の道', icon: '🛣️', r: 1, fx: { mult: { market: 1.4, bank: 1.4, port: 1.4 } } },
  discipline: { name: '鉄の規律', icon: '🛡️', r: 1, fx: { defense: 2 } },
  clearwater: { name: '清流', icon: '🏞️', r: 1, fx: { poll: 0.6 } },
  frontier: { name: '大開拓', icon: '🗺️', r: 1, fx: { terr: 4 } },
  genius: { name: '天才', icon: '🧠', r: 2, fx: { res: { know: 1.4 } } },
  alchemy: { name: '錬金術', icon: '⚗️', r: 2, fx: { res: { gold: 1.4 } } },
  giants: { name: '巨人の肩', icon: '🔭', r: 2, fx: { tech: 0.75 } },
  unyielding: { name: '不屈', icon: '🦁', r: 2, fx: { guard: 0.3, happy: 5 } },
  paradise: { name: '楽園', icon: '🌈', r: 2, fx: { happy: 15 } },
  industry: { name: '産業の申し子', icon: '⚙️', r: 2, fx: { mult: { factory: 1.5 } } },
  battery: { name: '蓄電', icon: '🔋', r: 2, fx: { power: 1.5 } },
  doublecrop: { name: '二毛作', icon: '🌾', r: 2, fx: { mult: { 'cat:food': 1.4 } } },
  megalith: { name: '巨石建築', icon: '🗿', r: 2, fx: { wonder: 0.6, res: { stone: 1.2 } } },
  conqueror: { name: '征服者', icon: '🩸', r: 3, fx: { res: { gold: 1.5 }, happy: -10 } },
  soot: { name: '煤の繁栄', icon: '🌫️', r: 3, fx: { all: 1.2, poll: 2, pollAdd: 6 } },
  forbidden: { name: '禁断の知', icon: '👁️', r: 3, fx: { res: { know: 1.6 }, growth: 0.6 } },
  hoard: { name: '強欲', icon: '🐉', r: 3, fx: { res: { gold: 1.3, stone: 1.3 }, cost: 1.15 } },
  spartan: { name: '質実剛健', icon: '🏋️', r: 3, fx: { all: 1.15, happy: -8 } },
  // 置き方の決まりを変える特性（fx.rule。効き方は sim.js の siteInfo）
  hermit: { name: '森の民', icon: '🌲', r: 1, fx: { rule: { hermit: 1 } } },
  terrace: { name: '棚田', icon: '⛰️', r: 1, fx: { rule: { terrace: 1 } } },
  hearth: { name: '炉端', icon: '🔥', r: 1, fx: { rule: { hearth: 1 } } },
  waterfront: { name: '水辺の都', icon: '🌊', r: 2, fx: { rule: { waterfront: 1 } } },
  compact: { name: '寄り合い', icon: '🏘️', r: 2, fx: { rule: { compact: 1 } } },
  caravan: { name: '街道筋', icon: '🐫', r: 2, fx: { rule: { caravan: 1 } } },
  // 文明の型（古代到達時に3択）
  maritime: { name: '海洋文明', icon: '⚓', r: 4, fx: { mult: { fisher: 2.2, port: 2, farm: 0.75 } } },
  industrial: { name: '工業文明', icon: '⚙️', r: 4, fx: { mult: { 'cat:material': 1.6, factory: 1.6 }, poll: 1.5 } },
  scholarly: { name: '学術文明', icon: '📚', r: 4, fx: { tech: 0.7, cost: 1.15 } },
  agrarian: { name: '農耕文明', icon: '🌾', r: 4, fx: { mult: { farm: 1.5 }, growth: 1.4, res: { know: 0.85 } } },
  martial: { name: '軍事文明', icon: '⚔️', r: 4, fx: { defense: 2.5, guard: 0.5, res: { gold: 1.15 }, happy: -5 } },
  mercantile: { name: '商業文明', icon: '🪙', r: 4, fx: { res: { gold: 1.5 }, mult: { 'cat:material': 0.85 } } },
};
export const RARITY = [
  { name: '並', color: '#b8c0cc', w: 56 },
  { name: '希少', color: '#5aa9ff', w: 26 },
  { name: '伝説', color: '#ffb84a', w: 8 },
  { name: '呪い', color: '#e05a6d', w: 10 },
  { name: '文明', color: '#ffd166', w: 0 },
];

// 指導者（遺産ポイントで解放）
export const LEADERS = {
  chief: { name: '族長', icon: '🧔', cost: 0, fx: {}, start: { food: 40 } },
  sage: { name: '賢者', icon: '🧙', cost: 20, fx: { res: { know: 1.1 } }, start: {} },
  builder: { name: '棟梁', icon: '👷', cost: 20, fx: { cost: 0.9 }, start: {} },
  merchant: { name: '商人', icon: '🧑‍💼', cost: 50, fx: { res: { gold: 1.1 } }, start: {} },
  general: { name: '将軍', icon: '💂', cost: 50, fx: { defAdd: 40 }, start: {} },
  prophet: { name: '預言者', icon: '🔮', cost: 120, fx: { happy: 5 }, start: {}, perk: true },
};

export const DIFFS = [
  { name: 'やさしい', icon: '🌤️', crisis: 0.7, tech: 1, score: 0.85, foeHp: 0.7, centerHp: 1400 },
  { name: 'ふつう', icon: '⛅', crisis: 1, tech: 1, score: 1, foeHp: 0.85, centerHp: 1200 },
  { name: 'むずかしい', icon: '🌩️', crisis: 1.35, tech: 1, score: 1.15, foeHp: 1, centerHp: 1000 },
];

// 時代ごとの大災厄  stat: 判定に使う値 / need: 必要量（pop倍率はper）
/** 国家の体制：時代が進むたびに、その時代の 3 つから 1 つ選んで切り替える。効き目は 1 つだけで、おだやか */
export const GOVS = {
  chiefdom: { name: '首長制', icon: '🪶', era: 1, fx: { mult: { 'cat:food': 1.15 } } },
  elders: { name: '長老会議', icon: '🧓', era: 1, fx: { res: { know: 1.15 } } },
  warband: { name: '戦士団', icon: '🛡️', era: 1, fx: { techOff: { iron: 0.8 } } },
  feudal: { name: '荘園自治', icon: '🌾', era: 2, fx: { mult: { 'cat:food': 1.15 } } },
  theocracy: { name: '神権政治', icon: '⛪', era: 2, fx: { mult: { temple: 1.2 } } },
  league: { name: '都市同盟', icon: '🪙', era: 2, fx: { res: { gold: 1.15 } } },
  monarchy: { name: '絶対王政', icon: '👑', era: 3, fx: { res: { gold: 1.15 } } },
  republic: { name: '市民議会', icon: '🗣️', era: 3, fx: { res: { know: 1.15 } } },
  guilds: { name: 'ギルド自治', icon: '⚒️', era: 3, fx: { cost: 0.9 } },
  constitutional: { name: '立憲君主制', icon: '📜', era: 4, fx: { growth: 1.15 } },
  liberal: { name: '自由主義', icon: '🏭', era: 4, fx: { all: 1.1 } },
  empire: { name: '帝国主義', icon: '⚔️', era: 4, fx: { defense: 1.2 } },
  democracy: { name: '民主政治', icon: '🗳️', era: 5, fx: { res: { know: 1.2 } } },
  socialism: { name: '社会主義', icon: '🚩', era: 5, fx: { mult: { 'cat:material': 1.2 } } },
  authoritarian: { name: '権威主義', icon: '🦅', era: 5, fx: { defense: 1.2 } },
  technocracy: { name: '技術官僚制', icon: '🧪', era: 6, fx: { tech: 0.9 } },
  welfare: { name: '社会連帯', icon: '🫂', era: 6, fx: { mult: { 'cat:food': 1.15 } } },
  market: { name: '市場国家', icon: '💹', era: 6, fx: { res: { gold: 1.2 } } },
  federation: { name: '地球連邦', icon: '🌍', era: 7, fx: { all: 1.1 } },
  direct: { name: '直接民主制', icon: '📱', era: 7, fx: { cost: 0.9 } },
  aigov: { name: 'AI 行政', icon: '🤖', era: 7, fx: { res: { know: 1.2 } } },
};
for (const k in GOVS) GOVS[k].id = k;
export const CRISES = [
  { name: '大寒波', desc: '集落じゅうが凍りついた。吹雪のあいだ建物はほとんど働かない。焚き火のそばは凍らない。飢えずに越せば勝ち。', icon: '❄️', win: '飢えずに吹雪が明けるまで', prep: ['🍖 食料をためる', '🔥 建物のそばに焚き火'], stat: 'food', per: 8, base: 30, fail: { sad: 10 }, delay: 200, board: 'blizzard', time: 55 },   /* 盤面で起きる：領土を覆う吹雪 */
  null,   /* 古代：大侵攻は廃止（毎分の波と、4の倍数の波の隊長に吸収した） */
  { name: '黒死病', desc: '病がいくつもの家から同時に広がった。井戸のまわりにはうつらず、科学者がそばにいれば早く治る。死者を 3 人までに抑えれば勝ち。', icon: '☠️', win: '死者 3 人まで', prep: ['⛲ 家のそばに井戸', '🧑‍🔬 科学者を近くに'], stat: 'happy', base: 62, fail: { sad: 15 }, delay: 170, board: 'plague', time: 110, seeds: 4, maxDead: 3 },   /* 盤面で起きる：あちこちで同時に出る疫病 */
  { name: '大飢饉', desc: '雨が降らない。水辺から離れた畑と採集場がすべて枯れる。飢えずに越せば勝ち。', icon: '🥀', win: '飢えずに雨が戻るまで', prep: ['🍖 食料をためる', '💧 畑は水辺・水路のそば'], stat: 'food', per: 12, base: 0, fail: { sad: 10 }, delay: 170, board: 'drought', time: 60 },   /* 盤面で起きる：水辺から遠い畑が枯れる */
  { name: '大恐慌', desc: '市場が崩れ、客が消えた。集落から道のりで 10 マスより遠いか、道から離れた、金を生む建物は 60 秒ほとんど働かない。金を切らさずに越せば勝ち。', icon: '📉', win: '金を切らさない', prep: ['💰 金をためる', '🛣️ 店は集落から道で 10 マス以内'], stat: 'gold', base: 3500, fail: { sad: 15 }, delay: 180, board: 'panic', time: 60 },   /* 盤面で起きる：道で遠い商いの建物が止まる */
  { name: 'パンデミック', desc: '病がいくつもの家から同時に広がった。病院と井戸のまわりにはうつらない。死者を 6 人までに抑えれば勝ち。', icon: '🦠', win: '死者 6 人まで', prep: ['🏥 病院', '⛲ 井戸'], stat: 'hospital', per: 1 / 180, base: 0, fail: { sad: 15 }, delay: 200, board: 'plague', time: 120, seeds: 8, maxDead: 6 },
  { name: '気候危機', desc: '嵐が荒れ狂う。竜巻が二つ通り、水辺があふれる。森は風よけ、堤防は水よけ。壊される建物を 4 棟までに抑えれば勝ち。', icon: '🌡️', win: '壊れる建物 4 棟まで', prep: ['🌲 森を残す', '🧱 水辺に堤防'], stat: 'clean', base: 25, fail: { sad: 15 }, delay: 200, board: 'storm', time: 60, maxLost: 4 },
];
export const STAT_ICON = { food: '🍖', defense: '🛡️', happy: '😊', gold: '💰', hospital: '🏥', clean: '☁️' };

for (const k in BUILDINGS) BUILDINGS[k].id = k;
for (const k in TECHS) TECHS[k].id = k;
for (const k in PERKS) PERKS[k].id = k;
/* 特性の効き目をおだやかにする：倍率は 1 からの差を 4 割に、足し算は半分に（文明の個性 r4 は使わない） */
{ const soft = (m) => Math.round((1 + (m - 1) * 0.4) * 100) / 100;
  for (const k in PERKS) { const f = PERKS[k].fx; if (!f || PERKS[k].r === 4) continue;
    for (const g of ['mult', 'res']) for (const j in f[g] || {}) f[g][j] = soft(f[g][j]);
    for (const j of ['all', 'housing', 'defense', 'growth', 'cost', 'tech', 'wonder', 'poll', 'power', 'adj', 'guard']) if (f[j] != null) f[j] = soft(f[j]);
    for (const j of ['happy', 'defAdd', 'terr', 'pollAdd']) if (f[j] != null) f[j] = (f[j] > 0 ? Math.ceil : Math.floor)(f[j] / 2); } }
for (const k in LEADERS) LEADERS[k].id = k;
