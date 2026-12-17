// ゲームデータ定義
export const RES = {
  food: { name: '食料', icon: '🍖', tip: '人口1人につき毎秒0.15減る。尽きると人が減る。採集場・農場・漁場で増やす。' },
  wood: { name: '木材', icon: '🪵', tip: '建設の基本素材。森の隣の伐採所で増やす。' },
  stone: { name: '石材', icon: '🪨', tip: '丈夫な建物や塔に使う。山の隣の石切り場で増やす。' },
  metal: { name: '金属', icon: '⚙️', tip: '武具や機械に使う。山の隣の鉱山で増やす。' },
  gold: { name: '金', icon: '💰', tip: '高度な建物、兵と塔の維持費に使う。市場・鍛冶場・税で増やす。' },
  know: { name: '知識', icon: '💡', tip: '研究（🔬）に使う。焚き火・書記院・大学で増やす。上限なし。' },
};
export const RES_KEYS = Object.keys(RES);

export const TERRAIN = { GRASS: 0, FOREST: 1, WATER: 2, MOUNTAIN: 3 };
export const TERRAIN_ICON = ['🌿', '🌲', '🌊', '⛰️'];
export const FEAT = { NONE: 0, FERTILE: 1, ORE: 2, RUINS: 3 };

export const MAP_W = 44;
export const MAP_H = 30;

// need: この時代へ進む条件（人口・資源・前時代の技術数）
export const ERAS = [
  { name: '原始', icon: '🦴', year: -10000, rate: 20, color: '#c98a45' },
  { name: '古代', icon: '🏺', year: -3000, rate: 8, color: '#d9a93c', need: { pop: 15, techs: 3, cost: { food: 100, wood: 80, stone: 40 } } },
  { name: '中世', icon: '🏰', year: 500, rate: 3, color: '#8fa0b3', need: { pop: 45, techs: 4, cost: { food: 400, wood: 300, stone: 300, gold: 100 } } },
  { name: 'ルネサンス', icon: '🎭', year: 1400, rate: 1.5, color: '#d0679a', need: { pop: 110, techs: 3, cost: { gold: 600, stone: 600, metal: 200 } } },
  { name: '産業', icon: '🏭', year: 1760, rate: 0.5, color: '#b08468', need: { pop: 220, techs: 3, cost: { gold: 1500, metal: 600, wood: 800 } } },
  { name: '現代', icon: '🏙️', year: 1900, rate: 0.25, color: '#4f96dd', need: { pop: 400, techs: 3, cost: { gold: 4000, metal: 1500, stone: 1500 } } },
  { name: '情報', icon: '🖥️', year: 1980, rate: 0.15, color: '#2fbfb1', need: { pop: 700, techs: 3, cost: { gold: 10000, metal: 3000 } } },
  { name: '宇宙', icon: '🚀', year: 2030, rate: 0.1, color: '#8f73ff', need: { pop: 1100, techs: 3, cost: { gold: 25000, metal: 5000 } } },
];

// 3工程で建造。stage: 各工程のコスト / time: 1工程の所要ティック
// 主人公の寿命と時間の進み方
// 時代は、研究した技術のポイント（技術の時代+1）の合計で自動的に進む。ERA_PTS[n] は時代 n に入るのに要る合計
export const ERA_PTS = [0, 3, 11, 22, 36, 54, 76, 100];
// 技術の研究に使う資源（知識の費用に対する倍率。技術の時代ごと）
export const TECH_RES = [
  { food: 1.5, wood: 1 },
  { food: 1.2, wood: 1, stone: 0.4 },
  { wood: 0.8, stone: 0.8, gold: 0.4 },
  { stone: 1, gold: 0.8, metal: 0.4 },
  { gold: 0.8, metal: 0.5 },
  { gold: 0.6, metal: 0.4 },
  { gold: 0.5, metal: 0.3 },
  { gold: 0.5, metal: 0.3 },
];
export const LIFE = { years: 300, ticksPerYear: 7 };
// 物語（短く、事実だけ）
export const STORY = {
  intro: [
    { img: 'img/story-0.jpg', text: '2031年。研究所の事故に巻き込まれ、気がつくと一万年前の草原にいた。' },
    { img: 'img/era-0.jpg', text: '体は歳をとらなくなっていた。ただし、もつのは300年だけ。' },
    { img: 'img/story-1.jpg', text: '妻の美咲と、娘の陽菜。二人のいる時代へ帰るには、時を越える船が要る。' },
    { img: 'img/title.jpg', text: 'この人々を導き、300年で宇宙時代まで文明を進める。' },
  ],
  // 時代が進むたびに出る一言
  era: [
    '',
    '陽菜に読んでやった絵本に、こんな神殿が出てきた。',
    '美咲と旅した城下町を思い出す。',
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
  timeSlab: '石に描いた二人の前には、今日も誰かが花を置いていく。',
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
  hero: { name: '主人公', icon: '🧑‍🔬', hp: 90, dmg: 0, r: 0.6, cd: 0.8, sp: 1.3, tip: '科学者。自分では戦わないが、部族の護衛を連れていて、1つの部隊として動き、戦う。護衛の装備は時代が進むと新しくなる。ただし部隊の強さは兵2体ぶんほどで、ひとりでは集落を守りきれない。⚔️ 兵の小屋を建てて兵をそろえること。近くの建物の産出+25%、近くの兵と塔の攻撃+50%。疫病の家のそばにいると、3倍の速さで治り、うつらなくなる。倒れても集落で起き上がる。' },
  warrior: { name: '戦士', icon: '🪓', hp: 55, dmg: 6, r: 0.5, cd: 0.8, sp: 1.2, cost: { food: 30 }, keep: { food: 0.15 } },
  spearman: { name: '槍兵', icon: '🛡️', hp: 90, dmg: 11, r: 0.6, cd: 0.8, sp: 1.2, cost: { food: 50, metal: 10 }, keep: { food: 0.2 } },
  knight: { name: '騎士', icon: '⚔️', hp: 260, dmg: 28, r: 0.6, cd: 0.8, sp: 1.3, cost: { food: 80, metal: 40, gold: 30 }, keep: { food: 0.3, gold: 0.1 } },
  musketeer: { name: '銃兵', icon: '🔫', hp: 300, dmg: 60, r: 2.2, cd: 1.6, sp: 1.2, shot: 'bullet', cost: { food: 100, metal: 60, gold: 80 }, keep: { food: 0.3, gold: 0.3 } },
  rifleman: { name: '小銃兵', icon: '🪖', hp: 700, dmg: 90, r: 2.6, cd: 0.6, sp: 1.4, shot: 'bullet', cost: { food: 150, metal: 150, gold: 250 }, keep: { food: 0.4, gold: 0.8 } },
  tank: { name: '戦車', icon: '🚜', hp: 3000, dmg: 500, r: 3, cd: 1.8, sp: 1.8, shot: 'ball', cost: { metal: 800, gold: 1200 }, keep: { gold: 3 } },
  // 兵の小屋から出る、時代ごとの兵（war2.js の模型）
  archer: { name: '弓兵', icon: '🏹', hp: 38, dmg: 6, r: 2.3, cd: 1.1, sp: 1.2, shot: 'arrow', keep: { food: 0.15 } },
  swordsman: { name: '剣士', icon: '🗡️', hp: 300, dmg: 30, r: 0.55, cd: 0.7, sp: 1.2, keep: { food: 0.25 } },
  crossbow: { name: '弩兵', icon: '🎯', hp: 180, dmg: 46, r: 2.5, cd: 1.6, sp: 1.1, shot: 'bolt', keep: { food: 0.25, gold: 0.05 } },
  cannon: { name: '大砲', icon: '💣', hp: 240, dmg: 170, r: 3.1, cd: 3, sp: 0.8, shot: 'ball', keep: { gold: 0.3 } },
  medic: { name: '衛生兵', icon: '🩹', hp: 320, dmg: 6, r: 1.6, cd: 1.2, sp: 1.3, heal: 30, keep: { food: 0.3, gold: 0.2 } },
  artillery: { name: '野砲', icon: '🎇', hp: 650, dmg: 520, r: 3.7, cd: 3, sp: 0.8, shot: 'ball', keep: { gold: 1 } },
  skydrone: { name: '無人機', icon: '🛸', hp: 1600, dmg: 240, r: 2.7, cd: 0.5, sp: 2.2, shot: 'bullet', keep: { gold: 3 } },
  missile: { name: 'ミサイル車', icon: '🚀', hp: 4200, dmg: 2600, r: 4.2, cd: 3, sp: 1.2, shot: 'rocket', keep: { gold: 8 } },
  mech: { name: '機動兵', icon: '🤖', hp: 9000, dmg: 900, r: 3.2, cd: 0.9, sp: 2, shot: 'laser', cost: { metal: 2500, gold: 4000 }, keep: { gold: 8 } },
};
export const UNIT_OF_ERA = ['warrior', 'spearman', 'knight', 'musketeer', 'musketeer', 'rifleman', 'tank', 'mech'];
// 兵舎などが養える兵の数
export const UNIT_CAP = {};   /* 雇う仕組みは廃止。兵は兵の小屋（gar）から出る */
/** 兵の小屋の兵が倒れてから、戻るまでの秒数 */
export const GAR_RESPAWN = 30;
// 敵。bd: 建物への威力 / fly: 壁を無視して飛ぶ
export const FOES = {
  wolf: { name: '狼', icon: '🐺', hp: 22, dmg: 4, bd: 3, r: 0.5, cd: 0.8, sp: 1.3 },
  raider: { name: '蛮族', icon: '👹', hp: 38, dmg: 6, bd: 8, r: 0.5, cd: 0.9, sp: 0.9 },
  raider_spear: { name: '襲撃兵', icon: '🗡️', hp: 100, dmg: 13, bd: 16, r: 0.6, cd: 0.9, sp: 0.9 },
  horseman: { name: '騎馬賊', icon: '🏇', hp: 240, dmg: 30, bd: 30, r: 0.6, cd: 0.8, sp: 1.7 },
  ram: { name: '破城槌', icon: '🪵', hp: 900, dmg: 5, bd: 220, r: 0.7, cd: 1.6, sp: 0.6 },
  brigand: { name: '山賊', icon: '🏴‍☠️', hp: 450, dmg: 55, bd: 90, r: 2, cd: 1.4, sp: 1, shot: 'bullet' },
  rebel: { name: '武装兵', icon: '🚀', hp: 900, dmg: 110, bd: 300, r: 2.4, cd: 1.5, sp: 1.1, shot: 'rocket' },
  armored: { name: '装甲車', icon: '🚙', hp: 4200, dmg: 260, bd: 500, r: 2.6, cd: 0.6, sp: 1.6, shot: 'bullet' },
  drone: { name: 'ドローン', icon: '🛸', hp: 2600, dmg: 300, bd: 700, r: 2.2, cd: 0.7, sp: 2, shot: 'bullet', fly: true },
  warmech: { name: '機動兵器', icon: '👾', hp: 16000, dmg: 900, bd: 2500, r: 3, cd: 1.1, sp: 1.1, shot: 'laser' },
};
export const FOES_OF_ERA = [['wolf', 'raider'], ['raider', 'raider_spear'], ['raider_spear', 'horseman', 'ram'], ['horseman', 'brigand', 'ram'], ['brigand', 'brigand', 'ram'], ['rebel', 'armored'], ['armored', 'drone'], ['drone', 'warmech']];
// 侵攻の間隔（秒）と、最初の侵攻まで
export const RAID = { first: 170, every: [150, 210], warn: 45 };
// 敵の拠点：first 最初にできるまで / every 次ができるまで / max 時代ごとの同時数 / wave 敵を送り出す間隔
// squad [基本, 拠点の強さ1段あたり, 時代1つあたり] / grow 強さが1段上がる秒数 / alive 拠点1つが同時に出しておける敵の数
export const CAMP = { first: 120, every: [70, 110], max: [1, 1, 2, 2, 2, 3, 3, 3], tier: [0, 1, 2, 2, 3, 3, 4, 4], wave: 32, squad: [1.3, 0.7, 0.35], grow: 110, maxLv: 5, alive: 12, hp: 240, gold: 22, guardEvery: 14, lootCd: 2.4, lootKill: 3 };
// 数値の説明（カーソルを合わせると出る）
// 季節：35秒（5年）ごとに移る。畑と採集の産出が変わる
export const SEASONS = [
  { name: '春', icon: '🌸', food: 1.1, tint: [3.4, 0.95, 2.4] },
  { name: '夏', icon: '☀️', food: 1, tint: [1, 1, 1] },
  { name: '秋', icon: '🍂', food: 1.3, tint: [3.0, 1.1, 0.5] },
  { name: '冬', icon: '❄️', food: 0.6, tint: [2.2, 1.6, 2.4] },
];
export const SEASON_TICKS = 35;
export const TIPS = {
  range: '塔の射程。山のとなりは高台になり +0.8（2つまで）。まわりに森が残っていると見通しが悪く -0.3 ずつ（4つまで）。',
  season: '季節は5年ごとに移る。畑と採集所の産出は 春+10% / 秋+30% / 冬-40%。秋の入りに食料が上限の7割以上あると収穫祭（秋のあいだ幸福+10）、足りないと-5。冬に備えて食料を蓄えるか、漁や牧畜など季節に左右されない食料を持とう。',
  pop: '人口 / 住める人数。住居を増やすと人が増える。',
  work: '手の空いている働き手 / 人口。建物と兵は働き手を使う。足りないと建てられない。家を建てて人口を増やす。',
  idle: '手の空いている人。働く建物を増やせる。',
  happy: '幸福。高いと産出と人口の伸びが上がる。文化施設で上げ、煙や住宅不足で下がる。',
  defense: '守りの固さ。大侵攻などの災厄に耐える力。槍兵の兵舎・城・塔で上がる。',
  power: '電力の供給 / 需要。足りないと電気を使う建物が止まる。',
  poll: '汚染。多いと幸福が下がる。公園で減らせる。',
  flow: '道の流れ。道1マスで建物2軒ぶん。つないだ建物に対して道が少ないと混雑し、道の効果（+15%）が薄れる。道を延ばすと解消する。',
  army: 'いま動ける兵の数 / 兵の小屋の数。⚔️ の兵の小屋を1つ建てると兵が1体つき、倒れても30秒ほどで小屋から戻る。主人公の部隊は兵の数に入らない。兵を選び、敵や敵の拠点を右クリックすると攻撃する。',
  life: '主人公の残り寿命。0になる前に時空船を飛ばす。⏱ は次の時代の自己最速までの年数（過ぎると ▼）。',
};
export const SHIP = { name: '時空船', icon: '🚀', stages: ['🛠️', '🫧', '🔥'], stage: { gold: 20000, metal: 5000, know: 30000 }, time: 45, techs: ['rocketry', 'lifesupport'] };

export const WORK_ORDER = ['site', 'food', 'army', 'infra', 'logi', 'material', 'economy', 'culture', 'wonder', 'house'];
export const CATS = {
  house: { name: '住居', icon: '🏠', tip: '人が住む建物。住める人数が人口の上限になり、人口は働き手になる。' },
  food: { name: '食料', icon: '🍖', tip: '採集・狩り・畑・漁など。食料が足りないと人が減る。地形のそばに置くと多く採れる。' },
  material: { name: '資源', icon: '⛏️', tip: '木・石・金属を集める建物。森や山のとなりに置く。' },
  culture: { name: '文化', icon: '🎭', tip: '幸福と知識を生む建物。幸福が高いほど産出が増え、知識で技術を研究する。' },
  economy: { name: '経済', icon: '💰', tip: '金を稼ぐ建物。金は技術の研究、兵、後の時代の建物に使う。' },
  infra: { name: '防衛・電力', icon: '🛡️', tip: '塔・柵・門と、後の時代の発電所。敵の拠点から集落を守る。' },
  army: { name: '兵', icon: '⚔️', tip: '兵の小屋。1つ建てると、その兵が1体つく（兵は働き手を1人使う）。倒れても、しばらくすると小屋から戻ってくる。小屋を壊されると兵もいなくなる。新しい時代の技術で、強い兵の小屋が建てられる。' },
  logi: { name: '道・備え', icon: '🛣️', tip: '道、貯蔵庫、井戸（火事と疫病）、堤防（洪水）、避難所（竜巻・地震・隕石）、開拓地（領土を広げる）。' },
  wonder: { name: '遺産', icon: '🏆', tip: 'それぞれ1つだけ建てられる大きな建物。高いが、文明全体に効く。' },
};

const T = TERRAIN;
// adj: 隣接ボーナス {t:地形}|{b:建物}|{cat:カテゴリ} per=1つあたり max=上限 / need: 隣接必須の地形
export const BUILDINGS = {
  center: { name: '集落', icon: '🏕️', cat: 'house', era: 0, fixed: true, cost: {}, housing: 9, happy: 5, defense: 2, prod: { food: 0.5, wood: 0.2, know: 0.25 } },

  tent: { name: 'テント', icon: '⛺', cat: 'house', era: 0, cost: { wood: 10 }, housing: 4, up: 'hut' },
  hut: { name: '家', icon: '🛖', cat: 'house', era: 1, tech: 'building', cost: { wood: 25, stone: 10 }, housing: 8, up: 'stonehouse' },
  stonehouse: { name: '石の家', icon: '🏘️', cat: 'house', era: 2, tech: 'castle', cost: { stone: 60, wood: 30 }, housing: 14, up: 'apartment' },
  apartment: { name: 'アパート', icon: '🏢', cat: 'house', era: 4, tech: 'sanitation', cost: { stone: 250, metal: 100, gold: 150 }, housing: 32, up: 'tower' },
  tower: { name: '高層住宅', icon: '🏙️', cat: 'house', era: 5, tech: 'urban', cost: { stone: 300, metal: 400, gold: 800 }, housing: 70 },

  gatherer: { name: '採集場', icon: '🧺', cat: 'food', era: 0, cost: { wood: 8 }, workers: 2, prod: { food: 1.0 }, adj: { t: T.FOREST, per: 0.1, max: 0.5 } },
  hunter: { name: '狩猟小屋', icon: '🏹', cat: 'food', era: 0, tech: 'hunting', cost: { wood: 20 }, workers: 2, prod: { food: 1.6 }, need: T.FOREST },
  fisher: { name: '漁場', icon: '🎣', cat: 'food', era: 0, tech: 'hunting', cost: { wood: 20 }, workers: 2, prod: { food: 1.8 }, need: T.WATER },
  farm: { name: '農場', icon: '🌾', cat: 'food', era: 1, tech: 'farming', cost: { wood: 30 }, workers: 3, prod: { food: 3.0 }, adj: { t: T.WATER, per: 0.15, max: 0.45 } },
  mill: { name: '風車', icon: '🥖', cat: 'food', era: 2, tech: 'rotation', cost: { wood: 80, stone: 60 }, workers: 2, prod: { food: 1.5 }, adj: { b: 'farm', per: 0.5, max: 3 } },
  port: { name: '港', icon: '⚓', cat: 'food', era: 3, tech: 'navigation', cost: { wood: 250, gold: 100 }, workers: 6, prod: { food: 5, gold: 3 }, need: T.WATER },

  woodcutter: { name: '伐採所', icon: '🪓', cat: 'material', era: 0, tech: 'tools', cost: { wood: 10 }, workers: 2, prod: { wood: 0.8 }, need: T.FOREST, adj: { t: T.FOREST, per: 0.15, max: 0.9 } },
  quarry: { name: '石切り場', icon: '⛏️', cat: 'material', era: 0, tech: 'tools', cost: { wood: 25 }, workers: 3, prod: { stone: 0.8 }, need: T.MOUNTAIN },
  mine: { name: '鉱山', icon: '⚒️', cat: 'material', era: 1, tech: 'bronze', cost: { wood: 60, stone: 20 }, workers: 4, prod: { metal: 0.6, stone: 0.4 }, need: T.MOUNTAIN },
  steelworks: { name: '製鉄所', icon: '🔩', cat: 'material', era: 4, tech: 'steam', cost: { stone: 300, gold: 300, metal: 100 }, workers: 16, prod: { metal: 5 }, pollution: 6, adj: { b: 'mine', per: 0.3, max: 0.6 } },

  campfire: { name: '焚き火', icon: '🔥', cat: 'culture', era: 0, tech: 'fire', cost: { wood: 15 }, happy: 8, defense: 1, prod: { know: 0.3 }, max: 5 },
  temple: { name: '神殿', icon: '🏛️', cat: 'culture', era: 1, tech: 'building', cost: { stone: 60, wood: 30 }, workers: 1, happy: 20, prod: { know: 0.2 } },
  scribe: { name: '書記院', icon: '📜', cat: 'culture', era: 1, tech: 'writing', cost: { wood: 50, stone: 30 }, workers: 2, prod: { know: 1.0 } },
  university: { name: '大学', icon: '🎓', cat: 'culture', era: 3, tech: 'printing', cost: { stone: 200, gold: 150 }, workers: 8, prod: { know: 5 }, cons: { gold: 0.5 }, adj: { b: 'scribe', per: 0.2, max: 0.6 } },
  theater: { name: '劇場', icon: '🎭', cat: 'culture', era: 3, tech: 'arts', cost: { wood: 150, stone: 150, gold: 100 }, workers: 4, happy: 45, cons: { gold: 0.3 } },
  hospital: { name: '病院', icon: '🏥', noFest: true, cat: 'culture', era: 5, tech: 'medicine', cost: { stone: 400, metal: 200, gold: 600 }, workers: 12, power: -5, happy: 60 },
  park: { name: '公園', icon: '🌳', cat: 'culture', era: 5, tech: 'urban', cost: { wood: 200, gold: 200 }, happy: 25, pollution: -6 },
  lab: { name: '研究所', icon: '🔬', cat: 'culture', era: 5, tech: 'science', cost: { stone: 400, metal: 300, gold: 800 }, workers: 16, power: -8, prod: { know: 25 }, cons: { gold: 2 }, adj: { b: 'university', per: 0.3, max: 0.6 } },
  datacenter: { name: 'データセンター', icon: '🖥️', cat: 'culture', era: 6, tech: 'computer', cost: { metal: 800, gold: 2500 }, workers: 20, power: -20, prod: { know: 80, gold: 10 }, adj: { b: 'lab', per: 0.25, max: 0.5 } },

  market: { name: '市場', icon: '🏪', cat: 'economy', era: 1, tech: 'currency', cost: { wood: 60, stone: 40 }, workers: 2, prod: { gold: 0.8 }, adj: { cat: 'house', per: 0.1, max: 0.8 } },
  smithy: { name: '鍛冶場', icon: '🔨', cat: 'economy', era: 2, tech: 'iron', cost: { stone: 80, wood: 60 }, workers: 3, prod: { gold: 1.8 }, cons: { metal: 0.3 } },
  bank: { name: '銀行', icon: '🏦', cat: 'economy', era: 3, tech: 'banking', cost: { stone: 200, gold: 200 }, workers: 6, prod: { gold: 4 }, adj: { b: 'market', per: 0.2, max: 0.6 } },
  factory: { name: '工場', icon: '🏭', cat: 'economy', era: 4, tech: 'steam', cost: { stone: 300, metal: 200, gold: 300 }, workers: 20, prod: { gold: 10 }, pollution: 8, adj: { b: 'steelworks', per: 0.25, max: 0.5 } },
  telegraph: { name: '電信局', icon: '☎️', cat: 'economy', era: 4, tech: 'electricity', cost: { stone: 200, metal: 200, gold: 300 }, workers: 6, power: -5, prod: { gold: 5, know: 3 } },

  hut_warrior: { name: '戦士の小屋', icon: '🪓', cat: 'army', era: 0, cost: { wood: 20, food: 15 }, hp: 160, gar: 'warrior', role: 'melee', up: 'barracks', hut: true },
  hut_archer: { name: '弓兵の小屋', icon: '🏹', cat: 'army', era: 0, tech: 'hunting', cost: { wood: 35, food: 20 }, hp: 140, gar: 'archer', role: 'ranged', up: 'hut_crossbow', hut: true },
  barracks: { name: '槍兵の兵舎', icon: '🛡️', cat: 'army', era: 1, tech: 'bronze', cost: { wood: 60, stone: 40 }, defense: 12, gar: 'spearman', role: 'melee', up: 'hut_sword' },
  hut_sword: { name: '剣士の兵舎', icon: '🗡️', cat: 'army', era: 2, tech: 'iron', cost: { wood: 80, stone: 40, metal: 15 }, hp: 420, gar: 'swordsman', role: 'melee', hut: true },
  hut_crossbow: { name: '弩兵の射場', icon: '🎯', cat: 'army', era: 2, tech: 'guilds', cost: { wood: 100, metal: 20, gold: 20 }, hp: 360, gar: 'crossbow', role: 'ranged', up: 'hut_musket', hut: true },
  hut_musket: { name: '銃兵の屯所', icon: '🔫', cat: 'army', era: 3, tech: 'banking', cost: { wood: 150, metal: 120, gold: 150 }, hp: 700, gar: 'musketeer', role: 'ranged', up: 'hut_rifle', hut: true },
  hut_cannon: { name: '砲兵の陣地', icon: '💣', cat: 'army', era: 3, tech: 'navigation', cost: { wood: 150, metal: 200, gold: 200 }, hp: 700, gar: 'cannon', role: 'siege', up: 'hut_artillery', hut: true },
  hut_rifle: { name: '小銃兵の兵営', icon: '🪖', cat: 'army', era: 4, tech: 'steam', cost: { stone: 300, metal: 300, gold: 400 }, hp: 1400, gar: 'rifleman', role: 'ranged', hut: true },
  hut_medic: { name: '野戦病院', icon: '🩹', cat: 'army', era: 4, tech: 'sanitation', cost: { wood: 300, gold: 500 }, hp: 1200, gar: 'medic', role: 'support', hut: true },
  hut_tank: { name: '戦車庫', icon: '🚜', cat: 'army', era: 5, tech: 'massprod', cost: { metal: 1500, gold: 2000 }, hp: 3000, gar: 'tank', role: 'mounted', up: 'hut_mech', hut: true },
  hut_artillery: { name: '野砲の陣地', icon: '🎇', cat: 'army', era: 5, tech: 'science', cost: { metal: 1200, gold: 1500 }, hp: 2600, gar: 'artillery', role: 'siege', up: 'hut_missile', hut: true },
  hut_drone: { name: '無人機の格納庫', icon: '🛸', cat: 'army', era: 6, tech: 'computer', cost: { metal: 4000, gold: 6000 }, hp: 5000, gar: 'skydrone', role: 'ranged', hut: true },
  hut_missile: { name: 'ミサイル基地', icon: '🚀', cat: 'army', era: 7, tech: 'rocketry', cost: { metal: 10000, gold: 15000 }, hp: 9000, gar: 'missile', role: 'siege', hut: true },
  hut_mech: { name: '機動兵の格納庫', icon: '🤖', cat: 'army', era: 7, tech: 'fusion', cost: { metal: 12000, gold: 18000 }, hp: 9000, gar: 'mech', role: 'mounted', hut: true },
  castle: { name: '城', icon: '🏰', cat: 'army', era: 2, tech: 'castle', cost: { stone: 300, metal: 60 }, workers: 3, defense: 40, happy: 15, gar: 'knight', role: 'mounted' },
  coalplant: { name: '火力発電所', icon: '🔌', cat: 'infra', era: 4, tech: 'electricity', cost: { stone: 300, metal: 300, gold: 400 }, workers: 10, power: 50, pollution: 12, cons: { gold: 1 } },
  solar: { name: '太陽光発電', icon: '☀️', cat: 'infra', era: 6, tech: 'renewable', cost: { metal: 600, gold: 1500 }, workers: 3, power: 40 },
  fusion: { name: '核融合炉', icon: '⚛️', cat: 'infra', era: 7, tech: 'fusion', cost: { metal: 3000, gold: 12000 }, workers: 30, power: 300 },
  spacecenter: { name: '宇宙センター', icon: '🛰️', cat: 'infra', era: 7, tech: 'rocketry', cost: { stone: 2000, metal: 2500, gold: 10000 }, workers: 80, power: -60, prod: { know: 100 }, unique: true },

  // 防御塔・壁（敵の侵攻を止める。tw: 射程・威力・間隔・弾 / hp: 耐久 / keep: 毎秒の維持費）
  watchtower: { name: '見張り台', icon: '🏹', cat: 'infra', era: 0, tech: 'hunting', workers: 1, cost: { wood: 30 }, defense: 3, hp: 120, tw: { r: 2.6, dmg: 6, cd: 1.1, shot: 'arrow' }, up: 'stonetower', tip: '近づく敵を弓で撃つ。' },
  stonetower: { name: '石の塔', icon: '🗼', cat: 'infra', era: 2, tech: 'castle', workers: 2, cost: { stone: 150, metal: 30 }, defense: 10, hp: 500, keep: { gold: 0.1 }, tw: { r: 3.2, dmg: 22, cd: 1.3, shot: 'bolt' }, up: 'cannontower', tip: '射程の長い弩で撃つ。' },
  cannontower: { name: '砲台', icon: '💣', cat: 'infra', era: 3, tech: 'navigation', workers: 3, cost: { stone: 250, metal: 120, gold: 150 }, defense: 20, hp: 1100, keep: { gold: 0.3 }, tw: { r: 3.6, dmg: 70, cd: 2.2, shot: 'ball', splash: 0.9 }, up: 'turret', tip: '着弾の周りも巻き込む。' },
  turret: { name: '機銃塔', icon: '🔫', cat: 'infra', era: 5, tech: 'massprod', workers: 3, cost: { metal: 500, gold: 600 }, defense: 40, hp: 2600, keep: { gold: 1 }, power: -3, tw: { r: 4, dmg: 45, cd: 0.25, shot: 'bullet' }, up: 'lasertower', tip: '連射で群れを止める。電力が要る。' },
  lasertower: { name: 'レーザー塔', icon: '🔆', cat: 'infra', era: 7, tech: 'fusion', workers: 4, cost: { metal: 2000, gold: 5000 }, defense: 100, hp: 7000, keep: { gold: 4 }, power: -15, tw: { r: 5, dmg: 420, cd: 0.8, shot: 'laser' }, tip: '長射程・高威力。電力が要る。' },
  palisade: { name: '柵', icon: '🪵', cat: 'infra', era: 0, tech: 'tools', cost: { wood: 6 }, hp: 90, wall: true, up: 'stonewall', tip: '敵の足を止める。敵はすき間や道を選んで進む。' },
  gate: { name: '城門', icon: '⛩️', cat: 'infra', era: 2, tech: 'castle', cost: { stone: 60, wood: 30 }, hp: 600, wall: true, gate: true, tip: '道をつないだまま壁を閉じられる。味方と住民は通れ、敵は通れない。' },
  stonewall: { name: '城壁', icon: '🧱', cat: 'infra', era: 2, tech: 'castle', cost: { stone: 25 }, hp: 700, wall: true, defense: 1, tip: '壊されにくい壁。すき間に塔を置いて敵を集める。' },

  // 道・倉庫
  road: { name: '道', icon: '🛣️', cat: 'logi', era: 0, cost: { wood: 2 }, road: true, hp: 9999, tip: '45秒ごとに隊商が来て、道でつながった商いの建物（金を生む建物）に金を落とす。集落から道でつながった建物は産出・収容+15%。道1マスで2軒まで。足りないと混雑して効果が薄れる。兵は道の上を速く進む（敵も）。祝いの行列は道を通り、沿道の家2軒につき幸福+1、焚き火・神殿・劇場・公園・大聖堂は1軒で+2（最大+15）。' },
  well: { name: '井戸', icon: '⛲', cat: 'logi', era: 0, tech: 'tools', cost: { wood: 8, stone: 12 }, well: true, tip: 'まわり2マスの建物を火事から守る。火が移ってこなくなり、出火してもすぐ消える。近くの家は住みやすくなる。' },
  bridge: { name: '橋', icon: '🌉', cat: 'logi', era: 0, tech: 'tools', cost: { wood: 14 }, hp: 9999, road: true, bridge: true, water: true, tip: '水の上に道を通す。対岸を道でつなぐ近道になり、兵も渡れる。ただし敵も渡ってくる。' },
  outpost: { name: '開拓地', icon: '🚩', cat: 'logi', era: 0, tech: 'tools', cost: { wood: 40, food: 30 }, workers: 2, hp: 260, claim: 4, keep: { food: 0.2 }, tip: 'まわり4マスを領土にする。領土の中にしか建てられないので、端に置いて外へ広げる。壊されると領土が縮み、領土の外に残った建物は止まる。時代+2か所まで。' },
  levee: { name: '堤防', icon: '🧱', cat: 'logi', era: 0, tech: 'tools', cost: { wood: 12, stone: 6 }, levee: true, hp: 300, tip: 'となりの8マスを洪水から守る。水辺に沿って並べると、内側を広く守れる。堤防そのものは水に浸からない。' },
  shelter: { name: '避難所', icon: '⛑️', cat: 'logi', era: 0, tech: 'fire', cost: { wood: 30, stone: 20 }, workers: 1, shelter: 3, hp: 500, tip: 'まわり3マスの家は、竜巻・地震・隕石で人を失わない（建物は壊れる）。災害のとき、近くの人はここへ走る。' },
  lodge: { name: '職人小屋', icon: '🛠️', cat: 'logi', era: 0, tech: 'tools', cost: { wood: 45, stone: 15 }, workers: 2, lodge: 1, hp: 300, tip: '職人の組が1つ増え、同時に建てられる数が1つ増える。職人はここからも出るので、建てたい場所の近くに置くと早く着く。' },
  /* 建設中の敷地：職人が集落から歩いて来て建てる。建ち上がると of の建物に置き換わる */
  site: { name: '建設中', icon: '🏗️', cat: 'site', era: 0, workers: 1, hp: 120, site: true, tip: '職人が集落の中心か、近い開拓地から来て建てている。遠いほど着くのに時間がかかり、道でつながっていれば1.6倍速く着く。働き手が足りないと遅くなる。同時に動ける職人の組は 2＋時代＋開拓地＋🛠️職人小屋の数で、超えた敷地は置いた順に待つ（💤）。' },
  storehouse: { name: '貯蔵庫', icon: '📦', cat: 'logi', era: 0, workers: 1, cost: { wood: 25 }, store: 250, up: 'warehouse', tip: '資源の上限を増やす。上限を超えた分は捨てられる。' },
  warehouse: { name: '倉庫', icon: '🏚️', cat: 'logi', era: 2, tech: 'guilds', workers: 2, cost: { wood: 120, stone: 80 }, store: 1500, keep: { gold: 0.1 }, up: 'depot', tip: '資源の上限を増やす。' },
  depot: { name: '物流倉庫', icon: '🏗️', cat: 'logi', era: 4, tech: 'steam', cost: { stone: 300, metal: 200 }, store: 8000, keep: { gold: 0.5 }, up: 'vault', tip: '資源の上限を増やす。' },
  vault: { name: '自動倉庫', icon: '🗄️', cat: 'logi', era: 6, tech: 'computer', cost: { metal: 800, gold: 2000 }, store: 40000, keep: { gold: 2 }, power: -5, tip: '資源の上限を増やす。' },

  // 遺産（各1つ・全体効果）
  stonehenge: { name: '巨石の環', icon: '🗿', cat: 'wonder', era: 0, tech: 'fire', cost: { stone: 60, wood: 60 }, unique: true, happy: 10, fx: { res: { know: 1.15 } } },
  pyramid: { name: 'ピラミッド', icon: '🔺', cat: 'wonder', era: 1, tech: 'building', cost: { stone: 450, food: 250 }, unique: true, fx: { cost: 0.85 } },
  greatlibrary: { name: '大図書館', icon: '📚', cat: 'wonder', era: 1, tech: 'writing', cost: { wood: 300, stone: 200 }, unique: true, fx: { res: { know: 1.25 } } },
  cathedral: { name: '大聖堂', icon: '⛪', cat: 'wonder', era: 2, tech: 'castle', cost: { stone: 800, gold: 300 }, unique: true, happy: 30, fx: { happy: 8 } },
  observatory: { name: '天文台', icon: '🔭', cat: 'wonder', era: 3, tech: 'printing', cost: { stone: 600, gold: 800, metal: 200 }, unique: true, fx: { tech: 0.85 } },
  expo: { name: '万博会場', icon: '🎡', cat: 'wonder', era: 4, tech: 'steam', cost: { metal: 800, gold: 2000, stone: 500 }, unique: true, fx: { res: { gold: 1.25 } } },
};

// 技術ツリー  req: 前提 / row: 表示行 / excl: 二者択一の相手
export const TECHS = {
  tools: { name: '石器', icon: '🪨', era: 0, row: 0, cost: 20 },
  fire: { name: '火', icon: '🔥', era: 0, row: 2, cost: 12 },
  hunting: { name: '狩猟', icon: '🏹', era: 0, row: 4, cost: 30, req: ['tools'] },

  building: { name: '建築', icon: '🧱', era: 1, row: 0, cost: 70, req: ['tools'] },
  bronze: { name: '青銅', icon: '⚒️', era: 1, row: 1, cost: 100, req: ['tools'] },
  writing: { name: '文字', icon: '📜', era: 1, row: 2, cost: 90, req: ['fire'] },
  currency: { name: '通貨', icon: '🪙', era: 1, row: 3, cost: 90, req: ['writing'], fx: { tax: 1 } },
  farming: { name: '農耕', icon: '🌾', era: 1, row: 4, cost: 60, req: ['hunting'] },
  theocracy: { name: '神権', icon: '🙏', era: 1, row: 5, cost: 80, req: ['fire'], excl: 'warrior', fx: { mult: { temple: 2 }, happy: 6 } },
  warrior: { name: '戦士団', icon: '⚔️', era: 1, row: 6, cost: 80, req: ['fire'], excl: 'theocracy', fx: { defense: 2, defAdd: 6 } },

  castle: { name: '築城', icon: '🏰', era: 2, row: 0, cost: 240, req: ['building'] },
  iron: { name: '鉄', icon: '🗡️', era: 2, row: 1, cost: 200, req: ['bronze'], fx: { mult: { woodcutter: 1.5, quarry: 1.5, mine: 1.5 } } },
  guilds: { name: 'ギルド', icon: '🧵', era: 2, row: 3, cost: 260, req: ['currency'], fx: { mult: { market: 1.5, smithy: 1.5 } } },
  rotation: { name: '三圃制', icon: '🥖', era: 2, row: 4, cost: 220, req: ['farming'], fx: { mult: { farm: 1.25 } } },
  feudal: { name: '封建制', icon: '👑', era: 2, row: 5, cost: 250, excl: 'republic', fx: { mult: { 'cat:food': 1.2 }, defense: 1.3 } },
  republic: { name: '共和制', icon: '🏛️', era: 2, row: 6, cost: 250, excl: 'feudal', fx: { res: { gold: 1.25, know: 1.1 } } },

  arts: { name: '芸術', icon: '🎨', era: 3, row: 0, cost: 500, req: ['castle'] },
  printing: { name: '印刷', icon: '📖', era: 3, row: 2, cost: 500, req: ['writing'], fx: { mult: { scribe: 2 } } },
  banking: { name: '銀行', icon: '🏦', era: 3, row: 3, cost: 550, req: ['guilds'] },
  navigation: { name: '航海', icon: '⛵', era: 3, row: 4, cost: 600, req: ['rotation'], fx: { mult: { fisher: 1.5 } } },

  sanitation: { name: '衛生', icon: '🚰', era: 4, row: 0, cost: 1300, req: ['arts'] },
  steam: { name: '蒸気', icon: '🚂', era: 4, row: 1, cost: 1200, req: ['iron'], fx: { mult: { woodcutter: 2, quarry: 2, mine: 2 } } },
  electricity: { name: '電気', icon: '💡', era: 4, row: 2, cost: 1500, req: ['printing'] },
  fertilizer: { name: '肥料', icon: '🧪', era: 4, row: 4, cost: 1400, req: ['rotation'], fx: { mult: { farm: 1.5 } } },
  market_eco: { name: '自由市場', icon: '📈', era: 4, row: 5, cost: 1300, excl: 'welfare', fx: { res: { gold: 1.3 }, poll: 1.2 } },
  welfare: { name: '福祉', icon: '🤝', era: 4, row: 6, cost: 1300, excl: 'market_eco', fx: { happy: 12, growth: 1.3 } },

  urban: { name: '都市計画', icon: '🏙️', era: 5, row: 0, cost: 4000, req: ['sanitation'] },
  massprod: { name: '大量生産', icon: '🏭', era: 5, row: 1, cost: 5000, req: ['steam'], fx: { mult: { factory: 1.5, steelworks: 1.5, quarry: 1.5, mine: 1.5 } } },
  science: { name: '科学', icon: '🔬', era: 5, row: 2, cost: 4500, req: ['electricity'], fx: { mult: { university: 1.5 } } },
  medicine: { name: '医学', icon: '💊', era: 5, row: 3, cost: 4500, req: ['sanitation'] },

  computer: { name: '計算機', icon: '🖥️', era: 6, row: 2, cost: 14000, req: ['science'], fx: { mult: { factory: 1.5, steelworks: 1.5 } } },
  internet: { name: 'ネット', icon: '🌐', era: 6, row: 3, cost: 18000, req: ['computer'], fx: { res: { know: 1.5, gold: 1.25 } } },
  renewable: { name: '再エネ', icon: '☀️', era: 6, row: 1, cost: 14000, req: ['electricity'] },
  green: { name: '環境主義', icon: '🌱', era: 6, row: 5, cost: 10000, excl: 'technocracy', fx: { poll: 0.4, mult: { solar: 1.5 }, happy: 5 } },
  technocracy: { name: '技術主義', icon: '🤖', era: 6, row: 6, cost: 10000, excl: 'green', fx: { res: { know: 1.3 }, mult: { 'cat:material': 1.3 } } },

  rocketry: { name: 'ロケット', icon: '🚀', era: 7, row: 2, cost: 40000, req: ['computer'] },
  fusion: { name: '核融合', icon: '⚛️', era: 7, row: 1, cost: 45000, req: ['renewable'] },
  lifesupport: { name: '生命維持', icon: '🫧', era: 7, row: 3, cost: 40000, req: ['medicine'] },
};

// 特性（時代が進むたびに3択）  r: 0=並 1=希少 2=伝説 3=呪い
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
  prospect: { name: '山師', icon: '⛏️', r: 1, fx: { res: { metal: 1.4 } } },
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
  industry: { name: '産業の申し子', icon: '⚙️', r: 2, fx: { mult: { factory: 1.5, steelworks: 1.5, smithy: 1.5 } } },
  battery: { name: '蓄電', icon: '🔋', r: 2, fx: { power: 1.5 } },
  doublecrop: { name: '二毛作', icon: '🌾', r: 2, fx: { mult: { 'cat:food': 1.4 } } },
  megalith: { name: '巨石建築', icon: '🗿', r: 2, fx: { wonder: 0.6, res: { stone: 1.2 } } },
  conqueror: { name: '征服者', icon: '🩸', r: 3, fx: { res: { gold: 1.5 }, happy: -10 } },
  soot: { name: '煤の繁栄', icon: '🌫️', r: 3, fx: { all: 1.2, poll: 2, pollAdd: 6 } },
  forbidden: { name: '禁断の知', icon: '👁️', r: 3, fx: { res: { know: 1.6 }, growth: 0.6 } },
  hoard: { name: '強欲', icon: '🐉', r: 3, fx: { res: { gold: 1.3, metal: 1.3 }, cost: 1.15 } },
  spartan: { name: '質実剛健', icon: '🏋️', r: 3, fx: { all: 1.15, happy: -8 } },
  // 文明の型（古代到達時に3択）
  maritime: { name: '海洋文明', icon: '⚓', r: 4, fx: { mult: { fisher: 2.2, port: 2, farm: 0.75 } } },
  industrial: { name: '工業文明', icon: '⚙️', r: 4, fx: { mult: { 'cat:material': 1.6, smithy: 1.6, factory: 1.6 }, poll: 1.5 } },
  scholarly: { name: '学術文明', icon: '📚', r: 4, fx: { tech: 0.7, cost: 1.15 } },
  agrarian: { name: '農耕文明', icon: '🌾', r: 4, fx: { mult: { farm: 1.5, mill: 1.5 }, growth: 1.4, res: { know: 0.85 } } },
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
  sage: { name: '賢者', icon: '🧙', cost: 20, fx: { res: { know: 1.2 } }, start: { know: 15 } },
  builder: { name: '棟梁', icon: '👷', cost: 20, fx: { cost: 0.85 }, start: { wood: 40 } },
  merchant: { name: '商人', icon: '🧑‍💼', cost: 50, fx: { res: { gold: 1.25 } }, start: { food: 60 } },
  general: { name: '将軍', icon: '💂', cost: 50, fx: { defense: 2, defAdd: 5 }, start: { stone: 30 } },
  prophet: { name: '預言者', icon: '🔮', cost: 120, fx: { happy: 5 }, start: {}, perk: true },
};

export const DIFFS = [
  { name: '易', icon: '🌤️', crisis: 0.7, tech: 0.9, score: 0.7 },
  { name: '普', icon: '⛅', crisis: 1, tech: 1, score: 1 },
  { name: '難', icon: '🌩️', crisis: 1.35, tech: 1.15, score: 1.5 },
];

// 時代ごとの大災厄  stat: 判定に使う値 / need: 必要量（pop倍率はper）
export const CRISES = [
  { name: '大寒波', desc: '長い冬が来た。食料の蓄えが足りていれば乗り切れる。', icon: '❄️', stat: 'food', per: 8, base: 30, fail: { pop: 0.3 }, delay: 200 },
  { name: '大侵攻', desc: '大軍が押し寄せた。防衛力（塔・柵・兵）が足りていれば追い返せる。', icon: '⚔️', stat: 'defense', base: 24, fail: { pop: 0.2, loot: 0.4 }, delay: 170 },
  { name: '黒死病', desc: '病が広がった。幸福が高い集落は持ちこたえる。', icon: '☠️', stat: 'happy', base: 62, fail: { pop: 0.35 }, delay: 170 },
  { name: '大飢饉', desc: '作物が実らない年が続いた。食料の蓄えが足りていれば乗り切れる。', icon: '🥀', stat: 'food', per: 12, base: 0, fail: { pop: 0.25 }, delay: 170 },
  { name: '大恐慌', desc: '市場が崩れた。金の蓄えが足りていれば持ちこたえる。', icon: '📉', stat: 'gold', base: 3500, fail: { goldLoss: 0.6, sad: 15 }, delay: 180 },
  { name: 'パンデミック', desc: '世界中に病が広がった。人口に見合う数の病院があれば抑え込める。', icon: '🦠', stat: 'hospital', per: 1 / 180, base: 0, fail: { pop: 0.3 }, delay: 200 },
  { name: '気候危機', desc: '気候が荒れた。汚染が少なければ（きれいさが高ければ）乗り切れる。', icon: '🌡️', stat: 'clean', base: 25, fail: { pop: 0.15, famine: 1 }, delay: 200 },
];
export const STAT_ICON = { food: '🍖', defense: '🛡️', happy: '😊', gold: '💰', hospital: '🏥', clean: '☁️' };

for (const k in BUILDINGS) BUILDINGS[k].id = k;
for (const k in TECHS) TECHS[k].id = k;
for (const k in PERKS) PERKS[k].id = k;
for (const k in LEADERS) LEADERS[k].id = k;
