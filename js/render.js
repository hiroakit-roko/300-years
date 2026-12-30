// 3D描画（three.js）
import * as THREE from 'three';
import { MapControls } from 'three/addons/controls/MapControls.js';
import { TERRAIN as T, FEAT, BUILDINGS as B, UNITS, TERRAIN_ICON, SEASON_TICKS } from './data.js';
import { glassify, HI, noiseTable } from './detail.js';
/** 季節ごとの葉の色：広葉樹、桜（春だけ花、夏は葉桜） */
const LEAF_TINT = [[1.1, 1.15, 0.8], [1, 1, 1], [2.3, 0.85, 0.4], [1.35, 1.15, 1.2]], BLOOM_TINT = [[1, 0.8, 0.87], [0.3, 0.46, 0.2], [0.85, 0.3, 0.12], [0.55, 0.46, 0.42]];
import { buildMountains } from './mountains.js';
import { ReviveView, VeinView } from './badges.js';
import { WIND, leafMat, treeGeo, barkMat, wheatGeo } from './nature.js';
import { createBuildingModel, createRuins, createRocket, WINDOW_MAT } from './models.js';
const MUD = new THREE.Color(0.36, 0.27, 0.13);   /* 濁った水の色 */
const DARK_WINDOW = glassify(WINDOW_MAT.clone()); DARK_WINDOW.emissiveIntensity = 0; DARK_WINDOW.color.set('#1b2634');   /* 停電した建物の窓 */
import { roads } from './roads.js';
import { RoadView } from './roadview.js';
import { terrR, inTerr, windOf, DISTRICT, gridTiles, SHADE } from './sim.js';
import { Ambient } from './ambient.js';
import { Stage } from './stage.js';
import { Haul } from './haul.js';
import { WarView } from './warview.js';
import { turn } from './spare.js';
import { createWar as createWar1 } from './war.js';
import { createWar3 } from './war3.js';
import { createExtra } from './extra.js';
import { createBridge } from './bridge.js';
import { createWell } from './well.js';
import * as Fog from './fog.js';
import { createSite } from './construct.js';
import { BuildView, eraKind } from './buildview.js';
import { CacheView } from './cacheview.js';
import { createShelter } from './shelter.js';
import { createLodge } from './lodge.js';
import { Lod, lightShadows } from './lod.js';
import { Cull } from './cull.js';
import { steady, still } from './steady.js';
import { createTownhall } from './townhall.js';
import { createGarrison } from './garrison.js';
import { createLevee } from './levee.js';
import { createFarm2 } from './farm2.js';   /* Astra 6.3 作：季節で姿を変える畑 */
import { createCanal } from './canal.js';   /* Astra 6.3 作 */
import { landOf } from './lands.js';
import { SightView } from './sights.js';
import { createLandmark } from './landmark.js';   /* Astra 6.3 作：5 軒の街の端に建つ小さな名所 */
import { DisasterView } from './disasterview.js';
import { createOutpost } from './outpost.js';
import { shoreMap, waterize } from './water.js';
import { groundify, driftMat, lampPools, bowMat, beamGlow } from './ground.js';
import { Meadow } from './meadow.js';
import { createMemento } from './memento.js';
const createWar = (id) => createWar3(id) || createWar1(id);

const SEG = HI ? 8 : 6;
const WIND_SPEED = 1.15;   /* 煙が風下へ流れる速さ */
const WATER_Y = -0.1;
const h2 = (x, y) => {
  let n = (x * 374761393 + y * 668265263) | 0;
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
const lerp = (a, b, t) => a + (b - a) * t;
const C = (hex) => new THREE.Color(hex);

export const modelKey = (id, era) => (id === 'center' ? 'townhall_' + eraKind(era) : B[id].site ? 'site_' + eraKind(era) : B[id].hut ? 'gar_' + eraKind(B[id].era) + '_' + B[id].role : B[id].lodge ? 'lodge_' + eraKind(era) : B[id].shelter ? (era < 2 ? 'shelter_cave' : era < 4 ? 'shelter_cellar' : 'shelter_bunker') : B[id].levee ? (era < 2 ? 'levee_earth' : era < 5 ? 'levee_stone' : 'levee_concrete') : B[id].canal ? (era < 2 ? 'canal_earth' : era < 5 ? 'canal_stone' : 'canal_concrete') : B[id].claim ? (era < 2 ? 'outpost_stake' : era < 4 ? 'outpost_tower' : era < 6 ? 'outpost_station' : 'outpost_beacon') : B[id].well ? (era < 2 ? 'well_wood' : era < 4 ? 'well_stone' : 'well_hydrant') : B[id].bridge ? (era < 2 ? 'bridge_wood' : era < 4 ? 'bridge_stone' : 'bridge_steel') : id);

/** 建物1つの模型。盤面の建物と、建てる場所を選ぶときの見本の両方が使う */
export function buildModel(id, key, i = 0) {
  const def0 = B[id];
  let g = id === 'farm' ? createFarm2((i * 7) % 4) : def0.part ? new THREE.Group() : id === 'center' ? createTownhall(key) : def0.site ? createSite(key) : def0.hut ? createGarrison(eraKind(def0.era), UNITS[def0.gar]?.fly ? 'air' : def0.role) : def0.lodge ? createLodge(key) : def0.shelter ? createShelter(key) : def0.levee ? createLevee(key) : def0.canal ? createCanal(key, false) : def0.claim ? createOutpost(key) : def0.well ? createWell(key) : def0.bridge ? createBridge(key) : def0.store || def0.gate ? createExtra(id) : def0.tw || def0.wall ? createWar(id) : createBuildingModel(id);
  if (def0.tw) { const inner = g; inner.scale.setScalar(0.72); g = new THREE.Group(); g.add(inner); g.userData = inner.userData; }
  return g;
}

/** 建てる場所の段ごとの色と大きさ（site.js の LV と同じ順） */
export const SITE_COL = ['#ff5a4a', '#b9c6d6', '#4fe07a', '#ffc21f'], SITE_SIZE = [0.42, 0.42, 0.98, 1.16];
export class View {
  constructor(canvas) {
    this.canvas = canvas;
    const lowEnd = matchMedia('(pointer: coarse)').matches;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false /* 輪郭は js/post.js の側でなめらかにする */, powerPreference: 'high-performance' }); steady(this.renderer); still(THREE);
    /* シェーダーの誤りの確認は、描画の装置からの返事を1つずつ待つので画面が止まる。手元で作るときだけ行う（?real で公開と同じ条件） */
    this.renderer.debug.checkShaderErrors = /^(localhost|127\.)/.test(location.hostname) && !/[?&]real\b/.test(location.search);
    this.prMax = 9; this.lowEnd = lowEnd; this.gfx = 'auto';
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.scene = new THREE.Scene();
    this.scene.background = C('#9fc9ea');
    this.scene.fog = new THREE.Fog('#9fc9ea', 40, 95);
    this.camera = new THREE.PerspectiveCamera(38, 1, 0.5, 220);
    this.camera.position.set(0, 12, 13);
    this.controls = new MapControls(this.camera, canvas);
    this.controls.mouseButtons = { LEFT: -1, MIDDLE: THREE.MOUSE.PAN, RIGHT: THREE.MOUSE.ROTATE };   /* 左は範囲選択に使う。動かすのは画面の端・WASD・中ボタン */
    Object.assign(this.controls, { enableDamping: true, dampingFactor: 0.12, minDistance: 4, maxDistance: 46, maxPolarAngle: 1.2, minPolarAngle: 0.15, zoomToCursor: true, screenSpacePanning: false });

    this.hemi = new THREE.HemisphereLight('#cfe6ff', '#5b5a3c', 0.9);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight('#fff3dc', 2.6);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(lowEnd ? 1024 : 2048, lowEnd ? 1024 : 2048);
    const sc = this.sun.shadow.camera;
    sc.left = -22; sc.right = 22; sc.top = 22; sc.bottom = -22; sc.near = 1; sc.far = 120;
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.04;
    this.scene.add(this.sun, this.sun.target);

    this.terrU = { value: new THREE.Vector3(0, 0, 6) };
    /* 開拓地が広げる領土の円（最大10か所。使わない分は半径を負にしておく） */
    this.claimU = { value: Array.from({ length: 10 }, () => new THREE.Vector3(0, 0, -99)) };
    this.snowU = { value: 0 };   // 冬の積雪（0〜1）
    this.ray = new THREE.Raycaster();
    this.world = new THREE.Group();
    this.scene.add(this.world);
    this.bgroup = new THREE.Group();
    this.scene.add(this.bgroup);
    this.models = new Map(); // tile index -> {id, g, icon}
    this.anims = [];
    this.time = 0;
    this.day = 0.12;
    this.iconTex = {};
    this.road = new RoadView(this.scene, (m) => this.#terrify(m), (x, y) => this.groundH(x, y));
    this.#initFx();
    addEventListener('resize', () => this.resize());
    this.resize();
  }

  resize() {
    const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight;
    /* 描く細かさ。auto は約 700 万画素を上限に、重ければ下限（画面の細かさの 0.65 倍）までの間で動く。hi は画面と同じ細かさのまま。lite は約 330 万画素 */
    const D = Math.min(devicePixelRatio, 2), cap = Math.sqrt((this.gfx === 'lite' ? 3.3e6 : 7e6) / (w * h));
    this.prFloor = this.gfx === 'hi' ? D : this.gfx === 'lite' ? 0.7 : this.lowEnd ? Math.min(1, D) : Math.max(1, D * 0.65);
    this.prCap = this.gfx === 'hi' ? D : Math.min(D, this.lowEnd ? 1.5 : 2, Math.max(this.prFloor, cap));
    this.renderer.setPixelRatio(Math.max(Math.min(this.prMax, this.prCap), Math.min(this.prFloor, this.prCap)));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  /** 領土外を暗くし、境界線を描くシェーダ拡張 */
  /** 積雪：光を当てる前の地の色へ混ぜるので、影も起伏も残る。むらのある吹きだまりにして、地面の色をところどころ見せる */
  static SNOW = `
  uniform sampler3D uSnN;
  float snN(vec2 p) { vec2 i = floor(p), f = p - i; return textureLod(uSnN, vec3((i + f * f * (3.0 - 2.0 * f) + 0.5) / 64.0, 0.4), 0.0).r; }
  void snowOn(inout vec3 c, vec3 wp, float up, float thin) {
    if (uSnow < 0.002) return;
    float n = snN(wp.xz * 0.55 + 7.3) * 0.55 + snN(wp.xz * 1.9 + 3.1) * 0.3 + snN(wp.xz * 7.0) * 0.15;
    float t = mix(0.95, thin, uSnow), k = smoothstep(t, t + 0.2, n) * up;
    c = mix(c, vec3(0.46, 0.52, 0.60), uSnow * 0.13 * up);                       /* 霜：ごく薄く */
    c = mix(c, mix(vec3(0.42, 0.51, 0.65), vec3(0.62, 0.68, 0.76), smoothstep(t, t + 0.4, n)), k * 0.86);   /* 縁は青み、厚い所は白 */
  }
`;
  /** 建物用：上を向いた面（屋根・土台）だけに雪を積もらせる。同じマテリアルには一度だけ */
  #snowify(obj) {
    obj.traverse((o) => {
      for (const mat of o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []) {
        if (mat.userData.snow || !mat.isMeshStandardMaterial) continue;
        mat.userData.snow = true;
        const prev = mat.onBeforeCompile, pkey = mat.customProgramCacheKey();
        mat.onBeforeCompile = (sh, r) => {
          prev?.call(mat, sh, r);
          sh.uniforms.uSnow = this.snowU;
          sh.uniforms.uSnN = { value: noiseTable() };
          /* 位置と上向きの度合いは、雪のあるときだけ画素の側で求める（雪のない季節は1つの判定で終わる） */
          sh.fragmentShader = 'uniform float uSnow;\n' + View.SNOW + sh.fragmentShader.replace('#include <lights_physical_fragment>',
            'if (uSnow >= 0.002) { vec3 snP = cameraPosition - transpose(mat3(viewMatrix)) * vViewPosition; snowOn(diffuseColor.rgb, snP, smoothstep(0.45, 0.8, dot(nonPerturbedNormal, viewMatrix[1].xyz)), 0.40); }\n#include <lights_physical_fragment>');
        };
        mat.customProgramCacheKey = () => 'snow' + pkey;
        mat.needsUpdate = true;
      }
    });
  }
  /** rock=岩山。まだらでなく、上を向いた棚と頂に雪が積もる */
  #terrify(mat, rock = false) {
    const prev = Object.hasOwn(mat, 'onBeforeCompile') ? mat.onBeforeCompile : null, key = prev ? 'terr:' + (mat.userData.detail ? 'bark' : prev.toString().length) : 'terr';
    mat.customProgramCacheKey = () => key + (rock ? 'R' : '');
    mat.onBeforeCompile = (sh, r) => {
      prev?.call(mat, sh, r);
      sh.uniforms.uTerr = this.terrU;
      sh.uniforms.uClaim = this.claimU;
      sh.uniforms.uSnow = this.snowU; sh.uniforms.uSnN = { value: noiseTable() };
      sh.vertexShader = 'varying vec3 vWPos;\n' + sh.vertexShader.replace('#include <project_vertex>',
        '#include <project_vertex>\nvec4 wp4 = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\nwp4 = instanceMatrix * wp4;\n#endif\nvWPos = (modelMatrix * wp4).xyz;');
      const lit = mat.isMeshLambertMaterial ? '#include <lights_lambert_fragment>' : '#include <lights_physical_fragment>';   /* 光の計算の直前。軽い質感（スマホの木）は名前が違う */
      sh.fragmentShader = 'uniform vec3 uTerr;\nuniform vec3 uClaim[10];\nuniform float uSnow;\nvarying vec3 vWPos;\n' + View.SNOW + sh.fragmentShader.replace(lit, 'snowOn(diffuseColor.rgb, vWPos, smoothstep(-0.03, 0.01, vWPos.y) * ' + (rock ? 'smoothstep(0.38, 0.72, dot(normal, viewMatrix[1].xyz)), 0.12);' : 'smoothstep(0.1, 0.7, dot(normal, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz)), 0.38);') + '\n' + lit).replace('#include <dithering_fragment>',
        `#include <dithering_fragment>
        float dT = distance(vWPos.xz, uTerr.xy) - uTerr.z;
        for (int ci = 0; ci < 10; ci++) if (uClaim[ci].z > -1.0) dT = min(dT, distance(vWPos.xz, uClaim[ci].xy) - uClaim[ci].z);
        float kT = smoothstep(0.35, 1.4, dT);
        vec3 gT = vec3(dot(gl_FragColor.rgb, vec3(0.3, 0.5, 0.2)));
        gl_FragColor.rgb = mix(gl_FragColor.rgb, gT * vec3(0.62, 0.68, 0.78), kT * 0.3);
        float rT = ${mat.isMeshLambertMaterial ? '0.0' : 'smoothstep(0.07, 0.0, abs(dT - 0.5))'};   /* 境の線は地面だけ。木は黄色く染めない */
        gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(1.0, 0.88, 0.45), rT * 0.75);`);
    };
    return mat;
  }

  tileH(s, x, y) {
    x = Math.max(0, Math.min(s.w - 1, x)); y = Math.max(0, Math.min(s.h - 1, y));
    const t = s.terrain[y * s.w + x];
    if (t !== T.WATER) return 0;   /* 山の起伏は js/mountains.js が別に描く。ここでは平らな下地だけ */
    let n = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const nx = Math.max(0, Math.min(s.w - 1, x + dx)), ny = Math.max(0, Math.min(s.h - 1, y + dy));
      if (s.terrain[ny * s.w + nx] === t) n++;
    }
    return -0.3 - 0.05 * n;
  }

  // ---------- 状態からシーンを構築 ----------
  setState(s) { for (const _ of this.setSteps(s)); }
  /** setState を小分けに進める（起動のとき、題名を止めないように） */
  *setSteps(s) {
    this.s = s;
    this.ox = -s.w / 2; this.oz = -s.h / 2;
    this.world.clear();
    for (const m of this.models.values()) this.bgroup.remove(m.g);
    this.models.clear();
    if (this.marks) { for (const m of this.marks.values()) this.scene.remove(m.g); this.marks.clear(); }
    this.ambient.reset(); this.stage.reset(); this.haul.reset(); this.war.reset(); this.revive.clear(); this.dis.clear(); this.build.clear(); this.cachev.clear(); this.road.clear(); this.road.ver = null;
    this.terrU.value.set(s.cx + 0.5 + this.ox, s.cy + 0.5 + this.oz, terrR(s));
    this.claimR = [];
    this.#buildTerrain(s); yield;
    this.#buildWater(s); yield;
    this.#mounts(s); yield;
    this.#buildDecor(s); yield;
    this.mapVer = s.mapVer;
    this.controls.target.set(s.cx + 0.5 + this.ox, 0, s.cy + 0.5 + this.oz);
    this.camera.position.set(this.controls.target.x + 1, 9.5, this.controls.target.z + 10.5);
    this.sync(s, true);
  }

  #buildTerrain(s) {
    const { w, h } = s, nx = w * SEG + 1, nz = h * SEG + 1;
    const pos = new Float32Array(nx * nz * 3), col = new Float32Array(nx * nz * 3), uv = new Float32Array(nx * nz * 2), moved = new Uint8Array(nx * nz);   /* moved：岸の線へ寄せた点 */
    const heights = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) heights[y * w + x] = this.tileH(s, x, y);
    this.heights = heights;
    const cl = (v, m) => Math.max(0, Math.min(m - 1, v));
    const TH = (x, y) => heights[cl(y, h) * w + cl(x, w)];
    const TT = (x, y) => s.terrain[cl(y, h) * w + cl(x, w)];
    const land = landOf(s), [cGrassA, cGrassB, cForest, cSand, cMoss] = land.ground.map(C), cFert = C('#a9c44f'), cDeep = C('#2f5266');
    const tmp = new THREE.Color();
    const tileCol = (x, y, hh, out) => {
      const i = cl(y, h) * w + cl(x, w), t = s.terrain[i], r = h2(x, y);
      if (t === T.WATER) out.copy(cSand).lerp(cDeep, Math.min(1, -hh * 1.9));
      else if (t === T.MOUNTAIN) out.copy(cGrassA).lerp(cMoss, 0.5);
      else if (s.feat[i] === FEAT.FERTILE) out.copy(cFert).lerp(cGrassB, r * 0.3);
      else if (t === T.FOREST) out.copy(cForest).lerp(cGrassA, r * 0.35);
      else out.copy(cGrassA).lerp(cGrassB, r);
      return out;
    };
    const acc = new THREE.Color();
    /* 岸の角を丸める：L はまわり1マス四方の陸の割合、LW はそれをゆらしたもの */
    const dry = (x, y) => (x < 0 || y < 0 || x >= w || y >= h || s.terrain[y * w + x] !== T.WATER ? 1 : 0);
    const L = (x, y) => { const u = x - 0.5, v = y - 0.5, a = Math.floor(u), b = Math.floor(v), p0 = u - a, q0 = v - b, p = p0 * p0 * (3 - 2 * p0), q = q0 * q0 * (3 - 2 * q0);   /* なめらかにつなぐと、1マスの池もひし形でなく丸くなる */ return (dry(a, b) * (1 - p) + dry(a + 1, b) * p) * (1 - q) + (dry(a, b + 1) * (1 - p) + dry(a + 1, b + 1) * p) * q; };
    const LW = (X, Y) => L(X + 0.07 * Math.sin(Y * 4.3 + X * 1.7) + 0.05 * Math.sin(Y * 7.9 - X * 3.1), Y + 0.07 * Math.sin(X * 4.7 - Y * 1.3) + 0.05 * Math.sin(X * 8.3 + Y * 2.9));
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const tx = Math.floor(i / SEG), ty = Math.floor(j / SEG), rx = i % SEG, ry = j % SEG;
      const xs = rx === 0 ? [tx - 1, tx] : [tx], ys = ry === 0 ? [ty - 1, ty] : [ty];
      let hh = 0, n = 0, water = false, land = false;
      acc.setRGB(0, 0, 0);
      for (const yy of ys) for (const xx of xs) {
        const t = TT(xx, yy);
        hh += TH(xx, yy); n++;
        if (t === T.WATER) water = true; else land = true;
      }
      hh /= n;
      let sx = 0, sz = 0, near = 1;
      { /* 岸：まわりの陸の割合でなだらかに掘り下げる。角も丸くなる */ const X = i / SEG, Y = j / SEG, l0 = near = LW(X, Y);
        if (l0 > 0.02 && l0 < 0.98) { /* 岸の線に近い点は、線の上まで寄せる。マス目の段が消えて、岸がなめらかな曲線になる */ let a = 0, b = 0, ok = true; for (let n = 0; n < 3 && ok; n++) { const x = X + a, y = Y + b, gx = (LW(x + 0.04, y) - LW(x - 0.04, y)) / 0.08, gy = (LW(x, y + 0.04) - LW(x, y - 0.04)) / 0.08, g2 = gx * gx + gy * gy, e = (0.44 - LW(x, y)) / Math.max(g2, 1e-6); a += gx * e; b += gy * e; ok = g2 > 0.03 && Math.max(Math.abs(a), Math.abs(b)) < 0.62 / SEG; } if (ok) { sx = a; sz = b; } }
        const l = sx || sz ? 0.44 : Math.max(0, l0 + (h2(i + 31, j + 17) - 0.5) * 0.03), k = Math.max(0, Math.min(1, (0.44 - l) / 0.44)); let dp = 0; for (let q = -1; q <= 1; q++) for (let r = -1; r <= 1; r++) dp = Math.min(dp, TH(tx + r, ty + q)); hh = l < 0.44 ? dp * (1 - (1 - k) ** 2) : 0; }
      /* 水の上でなければ、まわりの陸の色だけを混ぜ、岸へ近いほど砂の色へ。マス目の形の色むらを出さない */
      let m = 0; const dryV = near >= 0.44 || sx || sz, X0 = i / SEG - 0.5, Y0 = j / SEG - 0.5, wet = near < 0.98;
      if (dryV && wet) { const u = Math.floor(X0), v = Math.floor(Y0), p = X0 - u, q = Y0 - v; for (const [a, b, k] of [[u, v, (1 - p) * (1 - q)], [u + 1, v, p * (1 - q)], [u, v + 1, (1 - p) * q], [u + 1, v + 1, p * q]]) if (k > 1e-4 && TT(a, b) !== T.WATER) { tileCol(a, b, 0, tmp); acc.r += tmp.r * k; acc.g += tmp.g * k; acc.b += tmp.b * k; m += k; } if (m) acc.multiplyScalar(1 / m); }
      if (!m) for (const yy of ys) for (const xx of xs) { tileCol(xx, yy, hh, tmp); acc.r += tmp.r / n; acc.g += tmp.g / n; acc.b += tmp.b / n; }
      if (m) acc.lerp(cSand, 0.62 * Math.max(0, Math.min(1, (0.82 - near) / 0.36)) ** 1.5); else if (water && land) acc.lerp(cSand, 0.12);   /* 水ぎわの砂利は ground.js が画素ごとに描く */
      const g = 0.93 + h2(i * 7 + 3, j * 5 + 1) * 0.14;
      const k = (j * nx + i) * 3;
      if (sx || sz) moved[j * nx + i] = 1;
      pos[k] = i / SEG + this.ox + sx; pos[k + 1] = hh; pos[k + 2] = j / SEG + this.oz + sz;
      col[k] = acc.r * g; col[k + 1] = acc.g * g; col[k + 2] = acc.b * g;
      uv[(j * nx + i) * 2] = i / SEG; uv[(j * nx + i) * 2 + 1] = j / SEG;
    }
    /* 岸で寄せた点のまわり：つぶれた三角やとがった面が出ないよう、裏返りかけた点は少し戻し、四角は岸の線に沿う向きで割る */
    const area = (a, b, c) => (pos[b * 3 + 2] - pos[a * 3 + 2]) * (pos[c * 3] - pos[a * 3]) - (pos[b * 3] - pos[a * 3]) * (pos[c * 3 + 2] - pos[a * 3 + 2]), thinA = 0.12 / (SEG * SEG);
    const cut = (a, b, c, d) => [Math.min(area(a, c, b), area(b, c, d)), Math.min(area(a, c, d), area(a, d, b))];
    const split = (a, b, c, d) => { const [o, e] = cut(a, b, c, d); if (Math.min(o, e) < thinA) return o > e; return Math.abs(pos[b * 3 + 1] - pos[c * 3 + 1]) < Math.abs(pos[a * 3 + 1] - pos[d * 3 + 1]); };
    for (let n = 0; n < 4; n++) { let bad = 0; for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, Q = [a, a + 1, a + nx, a + nx + 1]; if (!Q.some((q) => moved[q]) || Math.max(...cut(...Q)) >= thinA) continue; bad++; for (const q of Q) if (moved[q]) { const gx = (q % nx) / SEG + this.ox, gz = Math.floor(q / nx) / SEG + this.oz; pos[q * 3] = gx + (pos[q * 3] - gx) * 0.7; pos[q * 3 + 2] = gz + (pos[q * 3 + 2] - gz) * 0.7; } } if (!bad) break; }
    const idx = [];
    for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
      let odd = (i + j) % 2; if (moved[a] || moved[b] || moved[c] || moved[d]) odd = split(a, b, c, d);
      if (odd) idx.push(a, c, b, b, c, d); else idx.push(a, c, d, a, d, b);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    if (!this.terrMat) {
      const tm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 }); this.terrMat = this.#terrify(groundify(tm));
    }
    (this.terrMat.userData.warm ||= { value: 0 }).value = land.warm || 0;
    if (this.terrain) { this.terrain.geometry.dispose(); }
    this.gpos = pos; this.gnx = nx; this.gnz = nz;
    this.terrain = new THREE.Mesh(geo, this.terrMat);
    this.terrain.receiveShadow = true;
    this.terrain.castShadow = false;
    this.world.add(this.terrain);
  }

  /** 地面の高さ（マスの座標） */
  groundH(x, y) {
    const p = this.gpos, nx = this.gnx, u = Math.max(0, Math.min(nx - 1.001, x * SEG)), v = Math.max(0, Math.min(this.gnz - 1.001, y * SEG)), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, H = (q, r) => p[(r * nx + q) * 3 + 1];
    return (H(i, j) * (1 - a) + H(i + 1, j) * a) * (1 - b) + (H(i, j + 1) * (1 - a) + H(i + 1, j + 1) * a) * b;
  }

  #buildWater(s) {
    const geo = new THREE.PlaneGeometry(s.w + 60, s.h + 60, 96, 72);
    geo.rotateX(-Math.PI / 2);
    this.waterMat ||= this.#terrify(waterize(new THREE.MeshPhysicalMaterial({ color: '#3a93b8', roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.74, clearcoat: 0.6 }), this.lowEnd));
    { const u = this.waterMat.userData.water, m = shoreMap(s.w, s.h, (x, y) => s.terrain[y * s.w + x] === T.WATER); u.uWD.value?.dispose(); u.uWD.value = m.t; u.uWB.value.copy(m.box); u.uWO.value.set(this.ox, this.oz); u.uSea.value.set(...landOf(s).sea); }
    this.water = new THREE.Mesh(geo, this.waterMat);
    this.water.position.y = WATER_Y;
    this.water.receiveShadow = true;
    this.world.add(this.water);
    // 海底（マップの外側）
    const bed = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#27485a', roughness: 1 }));
    bed.position.y = -0.75;
    this.world.add(bed);
  }

  #mounts(s) {
    let mk0 = s.w + landOf(s).name.charCodeAt(0) * 64; for (let i = 0; i < s.terrain.length; i++) if (s.terrain[i] === T.MOUNTAIN || (s.feat[i] && s.feat[i] !== FEAT.FERTILE && s.feat[i] !== FEAT.RUINS && s.feat[i] !== FEAT.WONDER)) mk0 = (Math.imul(mk0, 31) + i * 8 + (s.terrain[i] === T.MOUNTAIN ? 1 : 0) + (s.feat[i] | 0) * 977) | 0;   /* 山と鉱脈が変わっていなければ、作った物を使い回す */
    if (!this.mount || this.mountK !== mk0) { this.mount?.group.removeFromParent(); this.mount = buildMountains(s, this.ox, this.oz, (m) => this.#terrify(m, true)); this.mountK = mk0; } return this.mount;
  }
  #buildDecor(s) {
    if (this.decor) { this.world.remove(this.decor); this.mount?.group.removeFromParent(); this.decor.traverse((o) => { if (o.isInstancedMesh) o.dispose(); }); }
    const d = (this.decor = new THREE.Group());
    this.world.add(d);
    const trees = [], wheat = [];
    const mt = this.#mounts(s); d.add(mt.group); this.veins.set(mt.spots, this.ox, this.oz);
    this.ruinObjs = [];
    for (let i = 0; i < s.w * s.h; i++) {
      const x = i % s.w, y = (i / s.w) | 0, wx = x + 0.5 + this.ox, wz = y + 0.5 + this.oz;
      if (s.terrain[i] === T.FOREST) {
        const n = landOf(s).thin ? 3 + Math.floor(h2(x + 9, y) * 1.6) : 4 + Math.floor(h2(x + 9, y) * 3);   /* 森の広い土地では、1マスの本数を少し減らして重くしない */
        for (let k = 0; k < n; k++) trees.push([wx + (h2(x * 3 + k, y * 5) - 0.5) * 0.86, wz + (h2(x * 7, y * 3 + k) - 0.5) * 0.86, 0.55 + h2(x + k * 11, y + k) * 0.6, h2(x + k, y * 13 + k)]);
      } else if (s.feat[i] === FEAT.FERTILE && !s.b[i]) {
        for (let k = 0; k < 7; k++) wheat.push([wx + (h2(x * 5 + k, y) - 0.5) * 0.8, wz + (h2(x, y * 5 + k) - 0.5) * 0.8]);
      }
      if (s.feat[i] === FEAT.RUINS) {
        const g = createRuins();
        g.position.set(wx, 0, wz);
        g.rotation.y = h2(x, y) * 6.28;
        const beam = beamGlow('#ffd873', 0.34, 2.8, 0.35);
        g.add(beam);
        g.userData = { beam, x, y };
        d.add(g);
        this.ruinObjs.push(g);
      }
    }
    /* 道の上の木と麦は取りのける */
    { const net = roads(s), W = s.w, off = (r) => (t) => { const x = t[0] - this.ox, y = t[1] - this.oz, i = Math.floor(y) * W + Math.floor(x); if (!(net.near[i] < 1.3)) return true; for (const e of net.edges) for (let k = 0; k < e.pts.length; k += 2) if (Math.abs(e.pts[k][0] - x) < r && Math.hypot(e.pts[k][0] - x, e.pts[k][1] - y) < r) return false; return true; }, keep = (L, r) => { const f = L.filter(off(r)); L.length = 0; L.push(...f); }; keep(trees, 0.44); keep(wheat, 0.36); }
    for (const t of mt.pines) trees.push(t);   /* 山の斜面の松（5 番目は高さ） */
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color();
    const yAxis = new THREE.Vector3(0, 1, 0);
    this.treeMats ||= { wheat: this.#terrify(new THREE.MeshStandardMaterial({ color: '#e3c95a', roughness: 0.9 })) };
    if (!this.treeMats.bark) { const M = this.treeMats; M.bark = this.#terrify(HI ? barkMat() : new THREE.MeshLambertMaterial({ vertexColors: true })); M.leaf = this.#terrify(leafMat('needle', 0.8, !HI)); M.leaf2 = this.#terrify(leafMat('broad', 0.8, !HI)); M.leaf3 = this.#terrify(leafMat('bloom', 0.8, !HI)); M.leaf3.color.setRGB(1, 0.8, 0.87); }
    const land = landOf(s), PF = land.pine ?? 0.55, coni = trees.filter((t) => t[4] != null || t[3] < PF), leaf = trees.filter((t) => t[4] == null && t[3] >= PF);
    const mk = (geo, mat, list, fn) => {
      if (!list.length) return null;
      const im = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((t, k) => fn(t, k, im));
      im.castShadow = true; im.receiveShadow = true;
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      d.add(im);
      return im;
    };
    const place = (t, k, im, tint) => {
      q.setFromAxisAngle(yAxis, t[3] * 40);
      m4.compose(v.set(t[0], t[4] || 0, t[1]), q, sc.set(t[2], t[2] * (0.9 + t[3] * 0.4), t[2]));
      im.setMatrixAt(k, m4);
      if (tint) im.setColorAt(k, col.setHSL(tint[0] + (t[3] - 0.5) * 0.05, tint[1], tint[2] + (h2(k, 3) - 0.5) * 0.08));
    };
    {
      // 幹から枝を伸ばし、葉の房を付けた木。樹形を混ぜて並べる
      const KS = 0.158, grown = (kind, list, mat, tint) => { const G = treeGeo(kind, HI ? 2 : 3), put = (t, k, im, c) => { place([t[0], t[1], t[2] * KS, t[3], t[4]], k, im, c); }; for (const [g, m, c] of [[G.wood, this.treeMats.bark, null], [G.leaf, mat, tint]]) { const im = mk(g, m, list, (t, k, i) => put(t, k, i, c)); if (im && !HI) { im.userData.near = true; im.renderOrder = -1; } if (im) im.onBeforeRender = () => { WIND.value = (performance.now() / 1000) % 3000; }; } };
      grown('pine', coni, this.treeMats.leaf, land.leaf[0]);
      ['oak', 'tall', 'cherry'].forEach((kd, j) => grown(kd, leaf.filter((t) => Math.floor(t[3] * 997) % 3 === j), j < 2 || land.warm || land.bloom ? this.treeMats.leaf2 : this.treeMats.leaf3, land.leaf[j < 2 ? 1 : 2]));
    }
    { /* 野生の麦：穂と葉のある株。1マスに多めに生やす */ const g = wheatGeo(1, HI ? 5 : 3), L = wheat.flatMap(([x, z], k) => [0, 1].map((j) => [x + (h2(k, j) - 0.5) * 0.3, z + (h2(j, k + 5) - 0.5) * 0.3, 0.15 + 0.07 * h2(k + j, 9), h2(k * 3 + j, 2)])); g.computeBoundingBox(); const top = 1 / Math.max(1e-3, g.boundingBox.max.y); mk(g, this.treeMats.ear ||= this.#terrify(new THREE.MeshStandardMaterial({ vertexColors: !!g.attributes.color, color: '#dcb24a', roughness: 0.85, side: THREE.DoubleSide })), L, (t, k, im) => { q.setFromAxisAngle(yAxis, t[3] * 6.28); const e = t[2] * top; m4.compose(v.set(t[0], 0, t[1]), q, sc.set(e, e, e)); im.setMatrixAt(k, m4); }); const w = d.children.at(-1); if (w?.material === this.treeMats.ear) w.castShadow = false; }
  }

  #icon(emoji) {
    if (!this.iconTex[emoji]) {
      const c = document.createElement('canvas');
      c.width = c.height = 96;
      const g = c.getContext('2d');
      g.fillStyle = 'rgba(20,24,32,.82)';
      g.beginPath(); g.arc(48, 48, 44, 0, 7); g.fill();
      g.strokeStyle = emoji === '🌥️' ? '#8aa0c0' : '#ff6b6b'; g.lineWidth = 6; g.stroke();   /* 日陰は警告ではないので、輪を灰青にする */
      g.font = '50px serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(emoji, 48, 52);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      this.iconTex[emoji] = new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true });
    }
    return this.iconTex[emoji];
  }

  /** 建物・地形の差分反映 */
  /** 名所：5 軒そろった街（+30%）ごとに 1 つ、道に面した端に小さな碑・時計・像が建つ（飾り。効き目はない） */
  #landmarks(s, instant) {
    const marks = (this.marks ||= new Map()), want = new Map(), seen = new Set(), D4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    const big = (j) => s.b[j] && s.b[j].dist && s.b[j].dist.add >= 0.3;
    for (let i = 0; i < s.b.length; i++) {
      if (seen.has(i) || !big(i)) continue;
      const k = s.b[i].dist.k, comp = [i]; seen.add(i);
      for (let h = 0; h < comp.length; h++) { const c = comp[h], cx = c % s.w, cy = (c / s.w) | 0; for (const [dx, dy] of D4) { const nx = cx + dx, ny = cy + dy, j = ny * s.w + nx; if (nx < 0 || ny < 0 || nx >= s.w || ny >= s.h || seen.has(j) || !big(j) || s.b[j].dist.k !== k) continue; seen.add(j); comp.push(j); } }
      /* 置き場所：街のいちばん若い番号の建物から順に、道（なければ空き地）に面した辺を探す */
      let spot = null;
      for (const pass of [0, 1]) { for (const c of comp) { const cx = c % s.w, cy = (c / s.w) | 0; for (const [dx, dy] of D4) { const nx = cx + dx, ny = cy + dy, j = ny * s.w + nx; if (nx < 0 || ny < 0 || nx >= s.w || ny >= s.h) continue; const nb = s.b[j]; if (pass === 0 ? roads(s).step[j] > 1 : !nb && s.terrain[j] === T.GRASS) { spot = [cx + 0.5 + dx * 0.5 + dy * 0.3, cy + 0.5 + dy * 0.5 + dx * 0.3, c]; break; } } if (spot) break; } if (spot) break; }
      if (spot) want.set(k + ':' + spot[2], { k, x: spot[0], y: spot[1] });
    }
    for (const [key, m] of marks) if (!want.has(key) || want.get(key).x !== m.x || want.get(key).y !== m.y) { this.scene.remove(m.g); marks.delete(key); }
    for (const [key, w] of want) if (!marks.has(key)) { const g = createLandmark('landmark_' + w.k); g.position.set(w.x + this.ox, 0, w.y + this.oz); g.scale.setScalar(1.5); this.scene.add(g); marks.set(key, { g, x: w.x, y: w.y, age: instant ? 9 : 0 }); if (!instant) this.onLandmark?.(w); }
  }
  /** 日陰のマスを、縁のやわらかい1枚の影にまとめる */
  #shade(s, set) {
    const m = this.shd, key = [...set].join(); if (m.userData.key === key) return; m.userData.key = key; m.visible = set.size > 0; if (!set.size) return;
    let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1; for (const k of set) { const x = k % s.w, y = (k / s.w) | 0; x0 = Math.min(x0, x - 1); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y - 1); y1 = Math.max(y1, y + 1); }
    const w = x1 - x0 + 1, h = y1 - y0 + 1, d = new Uint8Array(w * h * 4); for (const k of set) d[((y1 - ((k / s.w) | 0)) * w + (k % s.w) - x0) * 4 + 1] = 255;
    m.material.alphaMap?.dispose(); const t = new THREE.DataTexture(d, w, h); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; const first = !m.material.alphaMap; m.material.alphaMap = t; if (first) m.material.needsUpdate = true;
    m.scale.set(w, 1, h); m.position.set(x0 + w / 2 + this.ox, 0.05, y0 + h / 2 + this.oz);
  }
  sync(s, instant) {
    this.wind = windOf(s);
    this.#landmarks(s, instant);
    this.wireTiles = gridTiles(s).slice(0, 600);
    { const m4 = new THREE.Matrix4(), seen = new Set(); let n = 0;
      for (let i = 0; i < s.b.length && n < 200; i++) { const b = s.b[i], h = b && !b.site ? SHADE.tall[b.id] || 0 : 0; if (!h) continue; const x = i % s.w, y = (i / s.w) | 0;
        for (let d = 1; d <= h && n < 200; d++) { const ny = y - d, k = ny * s.w + x; if (ny < 0 || seen.has(k) || s.terrain[k] === T.WATER || s.terrain[k] === T.MOUNTAIN) continue; seen.add(k); n++; } }
      this.#shade(s, seen); }
    { const m4 = new THREE.Matrix4(), col = new THREE.Color(); let n = 0;
      /* 1マスを縁・中・縁に割って、塗る所を一度だけ塗る（板を重ねると、重なりが濃い帯になる） */
      const E = [0, 0.17, 0.83, 1], M = new Map(); for (let i = 0; i < s.b.length; i++) { const b = s.b[i]; if (!b || !b.dist) continue; const X = i % s.w, Y = (i / s.w) | 0; for (let v = -1; v < 4; v++) for (let u = -1; u < 4; u++) { const own = u >= 0 && u < 3 && v >= 0 && v < 3, k = (Y * 3 + v + 3) * 4096 + X * 3 + u + 3; if (own || !M.has(k)) M.set(k, [b.dist.k, own ? 0.4 : 1]); } }
      const P = [], K = []; for (const [k, [d, w]] of M) { const a = (k % 4096) - 3, c = Math.floor(k / 4096) - 3, X = Math.floor(a / 3), Y = Math.floor(c / 3), u = a - X * 3, v = c - Y * 3, x0 = X + E[u] + this.ox, x1 = X + E[u + 1] + this.ox, z0 = Y + E[v] + this.oz, z1 = Y + E[v + 1] + this.oz; col.set(DISTRICT[d].color); P.push(x0, 0, z0, x0, 0, z1, x1, 0, z1, x0, 0, z0, x1, 0, z1, x1, 0, z0); for (let q = 0; q < 6; q++) K.push(col.r, col.g, col.b, w); }
      this.pave.geometry.dispose(); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 4)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => +(i % 3 === 1)), 3)); this.pave.geometry = g; this.pave.visible = P.length > 0; }
    this.s = s;
    if (s.mapVer !== this.mapVer) {
      this.mapVer = s.mapVer;
      this.world.remove(this.terrain);
      this.#buildTerrain(s);
      this.#buildDecor(s);
    }
    if (this.road.sync(s, this.ox, this.oz, instant)) this.#buildDecor(s);
    (this.meadow ||= new Meadow(this.world, (m) => this.#terrify(m))).sync(s, this.ox, this.oz);
    let walls = false;
    const r = terrR(s);
    if (this.terrTarget !== r) { this.terrTarget = r; if (instant) this.terrU.value.z = r; }
    { const cl = s.claims || []; this.claimR ||= []; this.claimU.value.forEach((v, k) => { const c = cl[k]; if (c) { if (v.z < -1 || v.x !== c[0] + 0.5 + this.ox || v.y !== c[1] + 0.5 + this.oz) v.set(c[0] + 0.5 + this.ox, c[1] + 0.5 + this.oz, instant ? c[2] : 0); this.claimR[k] = c[2]; } else { this.claimR[k] = -99; if (instant || v.z <= 0.05) v.z = -99; } }); }
    for (let i = 0; i < s.b.length; i++) {
      const b = s.b[i], m = this.models.get(i), key = b ? modelKey(b.id, s.era) : null;
      if (m && (!b || key !== m.key)) {
        this.bgroup.remove(m.g);
        this.models.delete(i);
        if (!b) this.#puff(m.g.position, 10, '#b9a88a');
        walls = walls || !!(B[m.id].wall || B[m.id].tw);
      }
      if (b && (!m || key !== m.key)) {
        const def0 = B[b.id];
        let g = buildModel(b.id, key, i);
        /* 集落は 2×2 マス：右下のマスを基準に、左上へ半マスずらして置く（模型は js/townhall.js、時代ごと） */
        if (b.id === 'center') { const inner = g; inner.position.set(-0.5, 0, -0.5); g = new THREE.Group(); g.add(inner); g.userData = inner.userData; }
        walls = walls || !!(def0.wall || def0.tw);
        const x = i % s.w, y = (i / s.w) | 0;
        g.position.set(x + 0.5 + this.ox, 0, y + 0.5 + this.oz);
        const def = B[b.id];
        if (def.bridge) g.rotation.y = this.#bridgeDir(s, x, y);
        else if (def.wall || def.tw || def.fixed) g.rotation.y = 0;
        else if (!def.need && def.cat !== 'wonder') g.rotation.y = Math.floor(h2(x, y) * 4) * Math.PI / 2;
        else if (def.need != null) g.rotation.y = this.#faceTerrain(s, x, y, def.need);
        if (b.id === 'farm') g.userData.setSeason?.(Math.floor(s.tick / SEASON_TICKS) % 4, true);   /* 畑は季節で姿が変わる */
        this.#snowify(g);
        this.bgroup.add(g);
        const rec = { id: b.id, key, g, icon: null, born: instant ? -9 : this.time, anim: !!((b.id === 'center' || def.hut || def.lodge || def.store || def.well || def.shelter || def.levee || def.claim) && g.userData.animate) };
        this.models.set(i, rec);
        this.#badge(rec, b);
        if (!instant) { g.scale.setScalar(0.01); this.#puff(g.position, 8, '#d8c7a0'); }
      }
    }
    if (walls || instant) this.#linkWalls(s);
    // 建物は、となりに道があればそちらを正面にする（道がなければ元の向きのまま）
    for (const [i, m] of this.models) {
      const d = B[m.id];
      if (d.bridge || d.wall || d.tw || d.fixed || d.well || d.need != null || d.cat === 'wonder') continue;
      const x = i % s.w, y = (i / s.w) | 0;
      for (const [dx, dy] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
        const nx = x + dx, ny = y + dy;
        if (nx >= 0 && ny >= 0 && nx < s.w && ny < s.h && roads(s).step[ny * s.w + nx] > 1) { m.g.rotation.y = Math.atan2(dx, dy); break; }
      }
    }
    // 橋は、となりの道や陸に合わせて向きを直す
    for (const [i, m] of this.models) if (B[m.id].bridge) m.g.rotation.y = this.#bridgeDir(s, i % s.w, (i / s.w) | 0);
    this.#glow(s);
    // 稼働していない建物にアイコン
    for (const [i, m] of this.models) {
      const b = s.b[i], def = B[m.id];
      /* 電気の届かない建物は、夜になっても窓が灯らない */
      { const dark = !!b.nowire || (def.power < 0 && !(s.st.powerS > 0));   /* 発電所が 1 つも動いていないときも暗い */ if (!!m.dark !== dark) { m.dark = dark; const from = dark ? WINDOW_MAT : DARK_WINDOW, to = dark ? DARK_WINDOW : WINDOW_MAT; m.g.traverse((o) => { if (o.material === from) o.material = to; else if (Array.isArray(o.material)) o.material = o.material.map((q) => (q === from ? to : q)); }); } }
      let why = null;
      if (b.out || b.flood || b.dry || b.cold || b.panic || b.nowire) why = b.out ? '🚫' : b.flood ? '🌊' : b.dry ? '🏜️' : b.panic ? '📉' : b.nowire ? '🔌' : '❄️';
      else if (b.id === 'site' && b.wait) why = '💤';   /* 職人の順番待ち */   /* 領土の外・災害で止まっている */
      else if (b.eff !== undefined && b.eff < 0.5) why = !b.ok ? TERRAIN_ICON[def.need] : def.workers && (s.work?.[def.cat] ?? 1) === 0 ? '⏸' : def.power < 0 && s.st.pr < 0.5 ? '⚡' : def.workers && s.st.wrc[def.cat] < 0.5 ? '👷' : def.cons ? '💰' : null;
      if (!why && b.shade) why = '🌥️';   /* 背の高い建物の日陰 */
      if (def.part) why = '';   /* 集落の残りのマスには印を出さない */
      if (why !== m.why) {
        m.why = why;
        if (m.icon) { m.g.remove(m.icon); m.icon = null; }
        if (why) {
          m.icon = new THREE.Sprite(this.#icon(why));
          m.icon.scale.setScalar(why === '🌥️' ? 0.3 : 0.42);
          m.iy = m.id === 'center' ? (m.g.userData.height || 1.6) + 0.35 : 1.2; m.icon.position.y = m.iy; if (m.id === 'center') m.icon.position.set(-0.5, m.iy, -0.5);   /* 集落は背が高いので、てっぺんの上に出す */
          m.icon.renderOrder = 5;
          m.g.add(m.icon);
        }
      }
      m.active = (b.eff ?? 1) >= 0.5;
    }
    for (const g of this.ruinObjs) g.userData.beam.visible = inTerr(s, g.userData.x, g.userData.y);
    (this.sights ||= new SightView(this.scene, (m) => this.#terrify(m), () => this.treeMats)).set(s, this.ox, this.oz);
  }

  #faceTerrain(s, x, y, t) {
    const dirs = [[0, 1, 0], [1, 0, 1], [0, -1, 2], [-1, 0, 3]];
    for (const [dx, dy, k] of dirs) {
      const nx = x + dx, ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < s.w && ny < s.h && s.terrain[ny * s.w + nx] === t) return (k * Math.PI) / 2;
    }
    return 0;
  }

  // ---------- カーソル・候補地 ----------
  #initFx() {
    this.hover = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 0.96).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.4, depthWrite: false }));
    this.hover.position.y = 0.03;
    this.hover.visible = false;
    this.hover.renderOrder = 3;
    this.scene.add(this.hover);
    this.ghostMat = new THREE.MeshLambertMaterial({ color: '#7dff9a', emissive: '#7dff9a', emissiveIntensity: 0.08, transparent: true, opacity: 0.8 });
    this.ghost = null;
    this.sites = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.8, 0.8).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.42, depthWrite: false }), 1400);
    this.sites.count = 0;
    /* 洪水で浸かるマスの印（建てる道具を持っている間だけ） */
    this.risk = new THREE.InstancedMesh(new THREE.RingGeometry(0.3, 0.42, 4, 1, Math.PI / 4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#58b7ff', transparent: true, opacity: 0.75, depthWrite: false }), 600);
    this.risk.count = 0; this.risk.renderOrder = 3; this.risk.frustumCulled = false; this.risk.position.y = 0.045; this.scene.add(this.risk);
    /* 送電：電気の通っている道に、流れる光の点 */
    this.wire = new THREE.InstancedMesh(new THREE.CircleGeometry(0.07, 8).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffe680', transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }), 600);
    this.wire.count = 0; this.wire.renderOrder = 3; this.wire.frustumCulled = false; this.wire.position.y = 0.09; this.scene.add(this.wire); this.wireTiles = [];
    /* 街区の石畳：街になった建物の足もとに色のついた敷石 */
    /* 日陰のマス：背の高い建物の北側を少し暗くする */
    this.shd = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#0d1830', transparent: true, opacity: 0.26, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }));
    this.shd.material.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <alphamap_fragment>', 'diffuseColor.a *= smoothstep(0.18, 0.82, texture2D(alphaMap, vAlphaMapUv).g);'); };   /* 縁はぼかし、角は丸める */
    /* 水路の流れ：水面を下流へすべる細い光の筋 */
    this.flow = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.2, 0.03).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#e8fbff', transparent: true, opacity: 0.6, depthWrite: false, toneMapped: false }), 300);
    this.flow.count = 0; this.flow.frustumCulled = false; this.flow.renderOrder = 3; this.scene.add(this.flow);
    this.shd.visible = false; this.shd.renderOrder = 2; this.scene.add(this.shd);
    this.pave = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.55, depthWrite: false })); this.pave.receiveShadow = true;
    this.pave.visible = false; this.pave.renderOrder = 1; this.pave.frustumCulled = false; this.pave.position.y = 0.022;   /* 港や漁場の水面（0.03）より下に */ this.scene.add(this.pave);
    // 住環境の影響表示（範囲の枠と、影響を受ける住居のマーカー）
    // 住みやすさの色分け（空き地1マスに1枚）
    this.heat = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.9, 0.9).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.68, depthWrite: false }), 4096);
    this.heat.count = 0; this.heat.renderOrder = 3; this.heat.frustumCulled = false;
    this.scene.add(this.heat);
    this.aura = new THREE.InstancedMesh(new THREE.RingGeometry(0.3, 0.46, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9, depthTest: false }), 30);
    this.aura.count = 0; this.aura.frustumCulled = false; this.aura.renderOrder = 5; this.aura.position.y = 0.05;
    this.scene.add(this.aura);
    this.auraBox = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)), new THREE.LineBasicMaterial({ color: '#7dff9a', transparent: true, opacity: 0.85, depthTest: false }));
    this.auraBox.visible = false; this.auraBox.renderOrder = 5;
    this.scene.add(this.auraBox);
    this.auraFill = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#7dff9a', transparent: true, opacity: 0.16, depthWrite: false }));
    this.auraFill.renderOrder = 2;
    this.auraBox.add(this.auraFill);
    // 塔の射程（円）
    this.rangeRing = new THREE.Mesh(new THREE.RingGeometry(0.965, 1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#7dff9a', transparent: true, opacity: 0.9, depthTest: false, side: THREE.DoubleSide }));
    this.rangeRing.add(new THREE.Mesh(new THREE.CircleGeometry(1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#7dff9a', transparent: true, opacity: 0.13, depthWrite: false })));
    this.rangeRing.visible = false; this.rangeRing.renderOrder = 5;
    this.scene.add(this.rangeRing);
    this.sites.position.y = 0.025;
    this.sites.frustumCulled = false;
    this.sites.renderOrder = 2;
    this.scene.add(this.sites);
    // 煙
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 30);
    gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    this.smokeTex = new THREE.CanvasTexture(c);
    this.parts = [];
    this.partPool = [];
    // 雲
    this.clouds = new THREE.Group();
    const cm = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, transparent: true, opacity: 0.9 });
    for (let i = 0; i < 9; i++) {
      const cl = new THREE.Group();
      for (let k = 0; k < 5; k++) {
        const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1 + h2(i, k) * 1.2, 2), cm);
        m.position.set((k - 2) * 1.3, h2(k, i) * 0.5, (h2(i + 5, k) - 0.5) * 1.6);
        m.scale.y = 0.45;
        cl.add(m);
      }
      cl.position.set((h2(i, 1) - 0.5) * 90, 13 + h2(i, 2) * 5, (h2(i, 3) - 0.5) * 70);
      cl.userData.v = 0.25 + h2(i, 4) * 0.35;
      this.clouds.add(cl);
    }
    this.scene.add(this.clouds);
    // 住民・動物・乗り物
    this.ambient = new Ambient(this.scene, matchMedia('(pointer: coarse)').matches);
    this.haul = new Haul(this.scene, matchMedia('(pointer: coarse)').matches);
    this.haul.onFull = (x, z, kind, to) => { const now = performance.now(); if (now < (this.fullAt || 0)) return; this.fullAt = now + 6000; this.popIcon(to ?? Math.floor(z) * this.s.w + Math.floor(x), '📦'); };   /* いっぱいで下ろせない（出しすぎない） */
    this.haul.onDrop = (x, z) => this.burst(Math.floor(x), Math.floor(z), 3, '#e8d2a0');   /* 荷を下ろしたときの小さな土ぼこり */
    this.stage = new Stage(this.scene, matchMedia('(pointer: coarse)').matches);
    this.stage.blocked = this.haul.piles;
    this.stage.onCome = (a, who) => this.direct(a, who === 'elder' ? 4.5 : 4, who === 'elder' ? 18 : 9, 2);   /* 眺めるモード：長老やリボンの子が来たら映す */   /* 積み荷のあるマスには情景を出さない */
    this.war = new WarView(this.scene, this);
    this.revive = new ReviveView(this.scene); this.veins = new VeinView(this.scene);
    this.dis = new DisasterView(this.scene);
    this.build = new BuildView(this.scene);
    this.fogv = new Fog.FogView(this.scene);
    this.cachev = new CacheView(this.scene);
    // 夜の灯り
    this.glow = lampPools(600);
    this.glow.frustumCulled = false;
    this.scene.add(this.glow);
    // 花火
    this.sparks = []; this.sparkPool = []; this.fwQueue = [];
    // 雨・雪
    const RN = 2600, rp = new Float32Array(RN * 3);
    for (let i = 0; i < RN; i++) { rp[i * 3] = (Math.random() - 0.5) * 44; rp[i * 3 + 1] = Math.random() * 16; rp[i * 3 + 2] = (Math.random() - 0.5) * 36; }
    const rg = new THREE.BufferGeometry();
    rg.setAttribute('position', new THREE.BufferAttribute(rp, 3));
    this.snow = new THREE.Points(rg, new THREE.PointsMaterial({ color: '#ffffff', size: 0.13, map: this.smokeTex, transparent: true, opacity: 0, depthWrite: false }));
    this.snow.frustumCulled = false;
    this.scene.add(this.snow);
    const lp = new Float32Array(RN * 6), lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.BufferAttribute(lp, 3));
    this.rain = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: '#e4f0ff', transparent: true, opacity: 0, depthWrite: false }));
    this.rain.frustumCulled = false;
    this.scene.add(this.rain);
    this.wxKind = 'rain';
    this.weather = null; this.autoWeather = null; this.wetK = 0; this.nextWx = 40 + Math.random() * 60;
    this.pops = [];
    this.popPool = [];
    this.popTex = {};
  }

  /** 建物の上に資源アイコンを浮かべる */
  /** 建物の上に、種類のアイコンを常に出す（道・壁・水路などの線になるものは除く） */
  #badge(rec, b) {
    const def = B[b.id]; if (def.wall || def.canal || def.bridge || def.part || def.levee) return;
    const emoji = def.site ? (B[b.of]?.icon || def.icon) : def.icon, key = (def.site ? 'site:' : '') + emoji;
    this.badgeTex ||= {};
    if (!this.badgeTex[key]) { const c = document.createElement('canvas'); c.width = c.height = 96; const g = c.getContext('2d');
      g.fillStyle = def.site ? 'rgba(60,48,20,0.78)' : 'rgba(16,20,28,0.72)'; g.beginPath(); g.arc(48, 48, 44, 0, 6.3); g.fill(); g.lineWidth = 4; g.strokeStyle = def.site ? 'rgba(255,200,90,0.9)' : 'rgba(255,255,255,0.55)'; g.stroke();
      g.font = '56px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(emoji, 48, 53);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; this.badgeTex[key] = t; }
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.badgeTex[key], transparent: true, depthTest: false, toneMapped: false, opacity: 0.95 }));
    const h = Math.min(2.4, Math.max(0.25, (this.blkBox ||= new THREE.Box3()).setFromObject(rec.g).max.y));   /* 模型の高さを測って、そのすぐ上に */
    sp.scale.setScalar(b.id === 'center' ? 0.42 : 0.3); sp.position.set(b.id === 'center' ? -0.5 : 0, h + 0.24, b.id === 'center' ? -0.5 : 0); sp.renderOrder = 5; sp.userData.badge = true;
    sp.visible = this.badgesOn !== false; rec.badge = sp; rec.g.add(sp);
  }
  /** アイコンの表示・非表示 */
  setBadges(on) { this.badgesOn = on; for (const m of this.models.values()) if (m.badge) m.badge.visible = on; }
  popIcon(tileIndex, emoji) {
    const m = this.models.get(tileIndex);
    if (!m || this.pops.length > 40) return;
    if (!this.popTex[emoji]) {
      const c = document.createElement('canvas');
      c.width = c.height = 64;
      const g = c.getContext('2d');
      g.font = '46px serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(emoji, 32, 36);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      this.popTex[emoji] = t;
    }
    let p = this.popPool.pop();
    if (!p) { p = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false })); p.renderOrder = 6; this.scene.add(p); }
    p.material.map = this.popTex[emoji];
    p.material.needsUpdate = true;
    p.visible = true;
    if (m.id === 'center') p.position.set(m.g.position.x - 0.5, (m.g.userData.height || 1.6) + 0.1, m.g.position.z - 0.5);   /* 集落は 2×2 で背が高い：真ん中のてっぺんから */
    else p.position.set(m.g.position.x, 0.7, m.g.position.z);
    p.userData.age = 0; p.userData.y0 = p.position.y;
    this.pops.push(p);
  }

  setGhost(id, era = 0) {
    const key = id && B[id] ? modelKey(id, era) : null; if (this.ghostId === id && this.ghostKey === key) return;
    this.ghostId = id; this.ghostKey = key;
    if (this.ghost) { this.scene.remove(this.ghost); this.ghost = null; }
    if (id && B[id]) {
      this.ghost = buildModel(id, key);
      this.ghost.traverse((o) => { if (o.isSprite || o.isLight || o.isPoints || o.material?.isShaderMaterial) o.visible = false; if (o.isMesh) { o.material = this.ghostMat; o.castShadow = false; o.receiveShadow = false; } });
      this.ghost.visible = false;
      this.scene.add(this.ghost);
    }
  }
  /** color: 'ok' | 'bad' | 'sel' */
  setHover(x, y, color) {
    if (x == null) { this.hover.visible = false; if (this.ghost) this.ghost.visible = false; return; }
    const hex = color === 'ok' ? '#7dff9a' : color === 'bad' ? '#ff5a5a' : '#ffffff';
    this.hover.visible = true;
    this.hover.material.color.set(hex);
    this.hover.position.set(x + 0.5 + this.ox, 0.03, y + 0.5 + this.oz);
    if (this.ghost) {
      this.ghost.visible = true;
      this.ghostMat.color.set(hex); this.ghostMat.emissive.set(hex);
      this.ghost.position.set(x + 0.5 + this.ox, 0, y + 0.5 + this.oz);
    }
  }
  /** 建てられる場所を光らせる list:[{x,y,m}] */
  /** 傷んだ建物から上がる煙と炎 */
  /** 稲妻：空からそのマスへ落ちる、折れ曲がった光の筋 */
  bolt(x, y) {
    const pts = []; let px = x + this.ox + 1.5, pz = y + this.oz - 1;
    for (let h = 9; h > 0; h -= 1) { pts.push(new THREE.Vector3(px, h, pz)); px += (x + this.ox - px) / h + (Math.random() - 0.5) * 1.3; pz += (y + this.oz - pz) / h + (Math.random() - 0.5) * 1.3; }
    pts.push(new THREE.Vector3(x + this.ox, 0.3, y + this.oz));
    const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0), 40, 0.07, 5), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 1, fog: false }));
    this.scene.add(m); this.flash = 1;
    (this.bolts ||= []).push({ m, life: 0.5 });
    for (let i = 0; i < 10; i++) this.#emit(new THREE.Vector3(x + this.ox + (Math.random() - 0.5) * 0.5, 0.4 + Math.random() * 0.5, y + this.oz + (Math.random() - 0.5) * 0.5), '#fff6c2', 0.3, 1.2, 0.5, 0.2);
  }
  /** 消火の湯気 */
  steam(x, y) { for (let i = 0; i < 30; i++) this.#emit(new THREE.Vector3(x + this.ox + (Math.random() - 0.5) * 0.6, 0.3 + Math.random() * 0.9, y + this.oz + (Math.random() - 0.5) * 0.6), '#ffffff', 0.85, 0.5 + Math.random() * 0.5, 2.2, 0.06); }
  /** 火事の炎：屋根の高さまで立ちのぼる炎と、舞い上がる火の粉 */
  blaze(x, y) {
    const at = (h) => new THREE.Vector3(x + this.ox + (Math.random() - 0.5) * 0.7, h, y + this.oz + (Math.random() - 0.5) * 0.7);
    for (let i = 0; i < 2; i++) this.#emit(at(0.7 + Math.random() * 0.4), i ? '#ffd27a' : '#ff9a3a', 0.035, 1.3, 1.1, 0.14);   /* 炎そのものは warview の createBlaze */
    this.#emit(at(1.25), '#2e2a27', 0.42, 0.8, 2.4, 0.06);
  }
  smoke(x, y, fire) {
    const at = () => new THREE.Vector3(x + this.ox + (Math.random() - 0.5) * 0.5, 0.3 + Math.random() * 0.3, y + this.oz + (Math.random() - 0.5) * 0.5);
    this.#emit(at(), '#4a4541', 0.42, 0.6, 1.8, 0.05);
    if (fire) {
      const p = at(); p.y += 0.35; this.#emit(p, '#3a3632', 0.4, 0.7, 1.9, 0.06);
    }
  }
  /** 建設・解体の土煙 */
  /** 朝の炊事の煙：家の屋根の上から、白い煙がひとすじ上がる */
  /** 寿命を払ったしるし：主人公の頭上から、琥珀色の粒が砂のようにほどけて昇る。x,z は主人公の位置（マス座標） */
  sand(x, z) {
    if (!this.moteTex) { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'), gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32); this.moteTex = new THREE.CanvasTexture(c); this.motes = []; this.motePool = []; }
    let p = this.motePool.pop();
    if (!p) { p = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.moteTex, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending })); p.renderOrder = 6; this.scene.add(p); }
    p.visible = true; p.material.color.set(Math.random() < 0.3 ? '#fff1c4' : '#ffae3a');
    p.position.set(x + this.ox + (Math.random() - 0.5) * 0.22, 0.34 + Math.random() * 0.3, z + this.oz + (Math.random() - 0.5) * 0.22);
    p.userData = { age: 0, life: 2 + Math.random() * 1, vy: 0.16 + Math.random() * 0.12, size: 0.05 + Math.random() * 0.04, ph: Math.random() * 6.28 };
    this.motes.push(p);
  }
  #motes(dt) {
    const L = this.motes; if (!L || !L.length) return;
    for (let i = L.length - 1; i >= 0; i--) { const p = L[i], u = p.userData; u.age += dt;
      if (u.age >= u.life) { p.visible = false; L.splice(i, 1); this.motePool.push(p); continue; }
      const k = u.age / u.life; p.position.y += u.vy * dt; p.position.x += Math.sin(u.age * 2.2 + u.ph) * 0.05 * dt;
      p.scale.setScalar(u.size * (1 - k * 0.4)); p.material.opacity = Math.sin(Math.min(1, k * 1.1) * Math.PI) * 0.95; }
  }
  chimney(x, y) {
    const p = new THREE.Vector3(x + 0.5 + this.ox + (Math.random() - 0.5) * 0.12, 0.72 + Math.random() * 0.08, y + 0.42 + this.oz);
    this.#emit(p, '#ffffff', 0.34 + Math.random() * 0.16, 0.32 + Math.random() * 0.12, 2.6 + Math.random() * 0.8, 0.02);
    p.y += 0.12; this.#emit(p, '#f4f1ea', 0.26 + Math.random() * 0.12, 0.36, 2.2, 0.03);
  }
  burst(x, y, n = 12, color = '#cdbb98') {
    const p = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, r = 0.25 + Math.random() * 0.3;
      p.set(x + 0.5 + this.ox + Math.cos(a) * r, 0.08 + Math.random() * 0.25, y + 0.5 + this.oz + Math.sin(a) * r);
      this.#emit(p, color, 0.22 + Math.random() * 0.2, 0.25 + Math.random() * 0.5, 0.7 + Math.random() * 0.6, 0.3);
    }
  }
  /** 祭りの提灯：道のタイル（[x,y] の並び）に沿って sec 秒のあいだ灯す。道の向きに合わせて両脇に立てる */
  lanterns(tiles, sec = 60) {
    if (this.lant) { this.scene.remove(this.lant.g); this.lant.g.traverse((o) => o.isInstancedMesh && o.dispose()); this.lant = null; }
    if (!tiles?.length) return 0;
    const spots = [], at = roads(this.s).at;
    for (const [x, y] of tiles) {
      const p = at.get(y * this.s.w + x); if (!p) continue;   /* 曲がった道の両脇に立てる */
      for (const d of [-1, 1]) spots.push([p.x - p.dy * d * 0.37, p.y + p.dx * d * 0.37]);
    }
    if (!spots.length) return 0;
    const n = spots.length, g = new THREE.Group();
    this.lantGeo ||= { pole: new THREE.CylinderGeometry(0.008, 0.01, 0.26, 5), lamp: new THREE.SphereGeometry(0.038, 8, 6), halo: new THREE.SphereGeometry(0.085, 8, 6) };
    const pole = new THREE.InstancedMesh(this.lantGeo.pole, new THREE.MeshStandardMaterial({ color: '#4a3526', roughness: 0.9 }), n);
    const lamp = new THREE.InstancedMesh(this.lantGeo.lamp, new THREE.MeshBasicMaterial({ color: '#ffb347', transparent: true }), n);
    const halo = new THREE.InstancedMesh(this.lantGeo.halo, new THREE.MeshBasicMaterial({ color: '#ff9a3c', transparent: true, opacity: 0.25, depthWrite: false, blending: THREE.AdditiveBlending }), n);
    const m = new THREE.Matrix4();
    spots.forEach(([x, z], i) => {
      m.makeTranslation(x + this.ox, 0.13, z + this.oz); pole.setMatrixAt(i, m);
      m.makeScale(1, 1.25, 1).setPosition(x + this.ox, 0.27, z + this.oz); lamp.setMatrixAt(i, m);
      m.makeTranslation(x + this.ox, 0.27, z + this.oz); halo.setMatrixAt(i, m);
    });
    g.add(pole, lamp, halo); g.scale.y = 0.01;
    this.scene.add(g);
    this.lant = { g, lamp, halo, life: sec, age: 0, n };
    return n;
  }
  /** 屋根の上に舞う紙吹雪（小さく、色とりどり。煙に見えない大きさ） */
  cheer(x, y, n = 16) {
    const p = new THREE.Vector3(), cols = ['#ff5d73', '#ffd166', '#ffffff', '#7bdff2', '#ff9ecb', '#9be564'];
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.random() * 0.22;
      p.set(x + 0.5 + this.ox + Math.cos(a) * r, 0.38 + Math.random() * 0.18, y + 0.5 + this.oz + Math.sin(a) * r);
      this.#emit(p, cols[(Math.random() * cols.length) | 0], 0.05 + Math.random() * 0.03, 0.55 + Math.random() * 0.45, 1.4 + Math.random() * 0.8, 0.16);
      this.parts[this.parts.length - 1].userData.crisp = true;
    }
  }
  /** 花火を n 発、少しずつずらして上げる */
  fireworks(n = 6) {
    for (let i = 0; i < n; i++) this.fwQueue.push(this.time + i * 0.35 + Math.random() * 0.25);
  }
  shake(v = 0.5) { this.shakeV = Math.max(this.shakeV || 0, v); }
  setWeather(kind) {
    if (kind === this.weather) return;
    this.weather = kind;
    if (kind) this.wxKind = kind;
  }
  #firework() {
    const tg = this.controls.target, hue = Math.random();
    const dist = this.camera.position.distanceTo(tg), sc = Math.max(0.5, dist / 22);
    const c = new THREE.Vector3(tg.x + (Math.random() - 0.5) * 14 * sc, (2.5 + Math.random() * 3) * sc, tg.z + (Math.random() - 0.5) * 8 * sc - 2 * sc);
    const col = new THREE.Color();
    for (let i = 0; i < 46; i++) {
      const s = this.sparkPool.pop() || (() => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.smokeTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); this.scene.add(sp); return sp; })();
      const th = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1), v = (2.6 + Math.random() * 1.2) * sc;
      s.visible = true;
      s.position.copy(c);
      s.material.color.copy(col.setHSL((hue + (Math.random() - 0.5) * 0.08 + 1) % 1, 1, 0.6));
      s.userData = { vx: Math.sin(ph) * Math.cos(th) * v, vy: Math.cos(ph) * v, vz: Math.sin(ph) * Math.sin(th) * v, age: 0, life: 1.1 + Math.random() * 0.6, sc };
      this.sparks.push(s);
    }
    this.onFirework && this.onFirework();
  }
  /** 壁を隣の壁・塔とつなげて見せる */
  #linkWalls(s) {
    const solid = (x, y) => { const b = x >= 0 && y >= 0 && x < s.w && y < s.h && s.b[y * s.w + x]; return !!b && !!(B[b.id].wall || B[b.id].tw); };
    for (const [i, m] of this.models) {
      if (!B[m.id].wall) continue;
      const x = i % s.w, y = (i / s.w) | 0;
      if (B[m.id].gate) {
        // 門は壁の並びに合わせて向きを決める（通路は壁と直交）
        m.g.rotation.y = solid(x, y - 1) || solid(x, y + 1) ? Math.PI / 2 : 0;
        continue;
      }
      m.g.userData.link?.(solid(x, y - 1), solid(x + 1, y), solid(x, y + 1), solid(x - 1, y));
    }
  }
  /** 画面上の点が指す地面の位置（タイル座標、小数） */
  pickPoint(cx, cy) {
    const r = this.canvas.getBoundingClientRect();
    this.ray.setFromCamera(new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1), this.camera);
    const o = this.ray.ray.origin, d = this.ray.ray.direction;
    if (d.y >= -1e-4) return null;
    const k = (0.08 - o.y) / d.y;
    return { x: o.x + d.x * k - this.ox, y: o.z + d.z * k - this.oz };
  }
  /** 夜の灯り：建物ごとに光の粒を置く（時代で色が変わる） */
  #glow(s) {
    this.glowBase ||= new Float32Array(1800); this.glowTh ||= new Float32Array(600); this.glowN = -1;
    const n = Math.min(this.models.size, 600), pos = this.glow.geometry.attributes.aP, col = this.glow.geometry.attributes.color, c = new THREE.Color();
    let k = 0;
    for (const [i, m] of this.models) {
      if (k >= 600) break;
      const def = B[m.id], x = i % s.w, y = (i / s.w) | 0;
      if (def.bridge || def.wall || (s.b[i] && s.b[i].nowire) || (def.power < 0 && !(s.st.powerS > 0))) continue;   /* 電気の届かない建物は灯らない */
      pos.setXYZ(k, x + 0.5 + this.ox + (h2(x, y) - 0.5) * 0.3, 0.056, y + 0.5 + this.oz + (h2(y, x) - 0.5) * 0.3);
      c.set(def.era <= 3 ? '#ff9a3c' : def.era <= 5 ? '#ffd58a' : '#9fd8ff');
      /* 灯りは一斉にではなく、建物ごとにずれて灯る（家は早め、仕事場は遅め） */
      this.glowBase[k * 3] = c.r; this.glowBase[k * 3 + 1] = c.g; this.glowBase[k * 3 + 2] = c.b; this.glowTh[k] = 0.12 + h2(x * 3 + 1, y * 5 + 2) * 0.5 + (def.cat === 'house' ? 0 : 0.14);
      k++;
    }
    this.glow.geometry.instanceCount = k; col.needsUpdate = true; this.glowK = k;
    pos.needsUpdate = true;
  }
  /** 眺めるモード：カメラがゆっくり回りながら、主人公・祭り・街角を順に映す */
  /** 眺めるモード中、出来事の起きた場所へカメラを向ける。a は {x, z}（動くものでもよい）。pri が今より低ければ無視 */
  direct(a, dist = 6, sec = 8, pri = 1) {
    const c = this.cine;
    if (!c || !a || (c.pri > pri && c.next > 0)) return;
    c.focus = a; c.dist = dist; c.next = sec; c.pri = pri;
  }
  cinema(on) {
    this.setBadges(!on);   /* 眺めるモードでは印を消す */
    this.cine = on ? { next: 0, focus: null, dist: 9, pri: 0 } : null;
    this.controls.autoRotate = !!on;
    this.controls.autoRotateSpeed = 0.7;
  }
  /** 主人公が描き残した石板。list: [{x, y, st}]（x,y はタイル座標の小数、st は 0〜2 の手の入り具合） */
  mementos(list) {
    const M = this.memObjs ||= new Map(), keep = new Set();
    for (const m of list) {
      const k = m.x.toFixed(2) + ',' + m.y.toFixed(2); keep.add(k);
      let g = M.get(k);
      if (!g) { g = createMemento('slab'); g.userData.sc = 1.6; g.userData.st = -1; g.position.set(m.x + this.ox, 0.02, m.y + this.oz); g.rotation.y = Math.atan2(this.s.cx + 0.5 - m.x, this.s.cy + 0.5 - m.y) + ((m.x * 7.3 + m.y * 3.1) % 0.5) - 0.25; /* 絵の面を集落のほうへ */ g.traverse((o) => { if (o.isMesh) o.castShadow = true; }); this.scene.add(g); M.set(k, g); }
      if (g.userData.st !== m.st) { if (g.userData.st >= 0) g.userData.grow = 0.5; g.userData.st = m.st; g.userData.setStage?.(m.st); }
    }
    for (const [k, g] of M) if (!keep.has(k)) { this.scene.remove(g); M.delete(k); }
    return M.size;
  }
  /** カメラから注視点までの間に、視線より高い建物があるか（建物の高さはタイルごとに一度だけ測る） */
  #blocked(tg) {
    const s = this.s, from = this.camera.position, box = this.blkBox ||= new THREE.Box3();
    for (let q = 0.04; q < 0.96; q += 0.02) {
      const x = from.x + (tg.x - from.x) * q, y = from.y + (0.12 - from.y) * q, z = from.z + (tg.z - from.z) * q;
      if (Math.hypot(x - tg.x, z - tg.z) < 0.6) break;
      const gx = Math.floor(x - this.ox), gz = Math.floor(z - this.oz);
      if (gx < 0 || gz < 0 || gx >= s.w || gz >= s.h) continue;
      const m = this.models.get(gz * s.w + gx);
      if (!m || !m.g) continue;
      if (m.top == null) m.top = box.setFromObject(m.g).max.y;
      if (m.top > y + 0.02) return true;
    }
    return false;
  }
  /** 水の来ている水路に、上流から下流へ流れる光の筋を置く */
  #flow() {
    const s = this.s, f = this.flow, m4 = this.flowM ||= new THREE.Matrix4(), q = this.flowQ ||= new THREE.Quaternion(), e = this.flowE ||= new THREE.Euler(), p = this.flowP ||= new THREE.Vector3(), sc = this.flowS ||= new THREE.Vector3();
    let n = 0;
    for (const [i, m] of this.models) {
      if (n >= 298) break; const b = s.b[i]; if (!b || !b.wet || !m.wet || !m.pool) continue;
      if (m.fw !== b.wet) { m.fw = b.wet; const x = i % s.w, y = (i / s.w) | 0; let dx = 0, dz = 0;
        for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + ax, ny = y + ay; if (nx < 0 || ny < 0 || nx >= s.w || ny >= s.h) continue; const j = ny * s.w + nx, nb = s.b[j]; if (b.wet === 1 ? s.terrain[j] === 2 : nb && nb.wet === b.wet - 1) { dx = -ax; dz = -ay; break; } }
        m.fdx = dx; m.fdz = dz; if (!m.pool.geometry.boundingBox) m.pool.geometry.computeBoundingBox(); m.fy = m.pool.geometry.boundingBox.max.y * m.pool.parent.scale.y + 0.004; }   /* 建つ途中の伸び縮みに左右されないよう、形そのものの高さで測る */
      if (!m.fdx && !m.fdz) continue;
      const x = (i % s.w) + 0.5 + this.ox, z = ((i / s.w) | 0) + 0.5 + this.oz; e.set(0, Math.atan2(-m.fdz, m.fdx), 0); q.setFromEuler(e);
      for (let k = 0; k < 2; k++) { const ph = (this.time * 0.55 - b.wet * 0.5 + k * 0.5 + (i % 7) * 0.09) % 1, u = (ph + 1) % 1 - 0.5, side = (k ? 0.045 : -0.05) * (i % 2 ? 1 : -1), a = Math.sin(Math.PI * (u + 0.5));
        p.set(x + m.fdx * u * 0.9 - m.fdz * side, m.fy, z + m.fdz * u * 0.9 + m.fdx * side); sc.set(0.5 + a * 0.7, 1, a); m4.compose(p, q, sc); f.setMatrixAt(n++, m4); }
    }
    if (n || f.count) f.instanceMatrix.needsUpdate = true;   /* 流れる水路が無いあいだは、何も送らない */
    f.count = n;
  }
  #cinema(dt) {
    const c = this.cine, s = this.s;
    c.next -= dt;
    if (c.next <= 0 || !c.focus) {
      c.pri = 0;
      c.next = 11 + Math.random() * 5;
      const opts = [];
      // 主人公（動いても追えるよう、位置を都度読む）
      const hu = s.units?.find((u) => u.type === 'hero' && !u.down);
      if (hu) { const hf = { get x() { return hu.x; }, get z() { return hu.y; } }; opts.push({ a: hf, dist: 5.5 }, { a: hf, dist: 7 }); }
      // 情景と乗り物・舟は、集落の領域の中にいるものだけ（街から離れた海や森を映さない）
      const near = (a) => inTerr(s, a.x - 0.5, a.z - 0.5);
      for (const a of this.stage.list) if (!a.dead && a.key !== 'build' && near(a)) opts.push({ a, dist: 5 });
      for (const a of this.ambient.list) if ((a.slot === 'land' || a.slot === 'water') && !a.dead && near(a)) opts.push({ a, dist: 7 });
      /* 荷を運ぶ人・立ち話・手持ちぶさたの働き手・積み荷にも寄る */
      { const hl = this.haul.list.filter((a) => !a.dead && near(a)); for (let k = 0; k < 2 && hl.length; k++) opts.push({ a: hl[Math.floor(Math.random() * hl.length)], dist: 4.5 });
        const ch = this.ambient.list.find((a) => a.chat > this.ambient.t + 1.5 && !a.dead && near(a)); if (ch) opts.push({ a: ch, dist: 4 }, { a: ch, dist: 4 });
        const idl = [...this.haul.idle.values()]; if (idl.length) opts.push({ a: idl[Math.floor(Math.random() * idl.length)], dist: 4.5 });
        const pl = [...this.haul.piles.values()]; if (pl.length) opts.push({ a: pl[Math.floor(Math.random() * pl.length)], dist: 5 }); }
      const b = [...this.models.keys()];
      for (let k = 0; k < 3 && b.length; k++) { const i = b[Math.floor(Math.random() * b.length)]; opts.push({ a: { x: (i % s.w) + 0.5, z: ((i / s.w) | 0) + 0.5 }, dist: 9 + Math.random() * 5 }); }
      opts.push({ a: { x: s.cx + 0.5, z: s.cy + 0.5 }, dist: 16 });
      const o = opts[Math.floor(Math.random() * opts.length)];
      c.focus = o.a; c.dist = o.dist;
    }
    const tg = this.controls.target, f = c.focus, k = Math.min(1, dt * 0.9);
    tg.x += (f.x + this.ox - tg.x) * k; tg.z += (f.z + this.oz - tg.z) * k;
    const off = this.camera.position.clone().sub(tg), d = off.length();
    off.multiplyScalar((d + (c.dist - d) * Math.min(1, dt * 0.6)) / d);
    // 真上からでなく斜めに見下ろす（寄るほど低く。屋根ばかりでなく街並みと人が見える角度へゆっくり寄せる）
    const sph = this.cineSph ||= new THREE.Spherical(); sph.setFromVector3(off);
    // 対象との間に建物が入ったら、カメラを持ち上げて避ける（0.4 秒ごとに調べ、空いたらゆっくり戻す）
    c.chk = (c.chk || 0) - dt;
    if (c.chk <= 0) { c.chk = 0.4; c.lift = Math.max(0, Math.min(1, (c.lift || 0) + (this.#blocked(tg) ? 0.22 : -0.06))); }
    const want = (c.dist < 8 ? 1.02 : c.dist < 12 ? 0.9 : 0.78) - (c.lift || 0) * 0.62;
    sph.phi += (want - sph.phi) * Math.min(1, dt * (c.lift ? 1.1 : 0.5));
    off.setFromSpherical(sph);
    this.camera.position.copy(tg).add(off);
  }
  /** 橋の向き：東西に道か陸があれば 0、南北なら 90度。道（橋）を陸より優先する */
  #bridgeDir(s, x, y) {
    const sc = (nx, ny) => { if (nx < 0 || ny < 0 || nx >= s.w || ny >= s.h) return 0; const j = ny * s.w + nx, b = s.b[j]; return (b && B[b.id].bridge) || roads(s).step[j] > 1 ? 3 : s.terrain[j] !== T.WATER ? 1 : 0; };
    return sc(x, y - 1) + sc(x, y + 1) > sc(x - 1, y) + sc(x + 1, y) ? Math.PI / 2 : 0;
  }
  /** 住みやすさの色分け。list: [{x, y, v}]  v>0 緑（良い）/ v<0 赤（悪い）/ 0 は薄い白。null で消す */
  showHeat(list) {
    const m4 = new THREE.Matrix4(), col = new THREE.Color(), n = list ? Math.min(4096, list.length) : 0;
    this.heat.count = n;
    for (let k = 0; k < n; k++) {
      const t = list[k];
      m4.makeTranslation(t.x + 0.5 + this.ox, 0.045, t.y + 0.5 + this.oz);
      this.heat.setMatrixAt(k, m4);
      // 変化なしは暗い灰色、良いほど鮮やかな緑、悪いほど赤
      const a = Math.min(1, Math.abs(t.v) / 0.45), g = 0.22;
      if (t.v > 0.001) col.setRGB(g + (0.05 - g) * a, g + (1 - g) * a, g + (0.3 - g) * a);
      else if (t.v < -0.001) col.setRGB(g + (1 - g) * a, g + (0.12 - g) * a, g + (0.08 - g) * a);
      else col.setRGB(g, g, g + 0.04);
      this.heat.setColorAt(k, col);
    }
    this.heat.instanceMatrix.needsUpdate = true;
    if (this.heat.instanceColor) this.heat.instanceColor.needsUpdate = true;
  }
  /** 塔の射程の円（r=null で消す） */
  /** 行列の通り道を地面に示す（道・家・祭りの場を建てるとき）。tiles は [x,y] の並び、null で消す */
  /** 石板の効く範囲を地面の輪で示す。list: [{x, y}]、r: 半径（マス）。null で消す */
  showSlabRange(list, r = 2.5) {
    const G = this.slabRings ||= [];
    const n = list ? list.length : 0;
    while (G.length < n) { const geo = new THREE.RingGeometry(0.96, 1, 48); geo.rotateX(-Math.PI / 2); const ring = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#ffd9a0', transparent: true, opacity: 0.85, depthWrite: false })); ring.renderOrder = 3; this.scene.add(ring); G.push(ring); }
    G.forEach((ring, i) => { ring.visible = i < n; if (i < n) { ring.position.set(list[i].x + this.ox, 0.07, list[i].y + this.oz); ring.scale.setScalar(r); } });
    return n;
  }
  showRoute(tiles) {
    if (!this.routeMark) {
      const geo = new THREE.CircleGeometry(0.13, 12); geo.rotateX(-Math.PI / 2);
      this.routeMark = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: '#ffb347', transparent: true, opacity: 0.9, depthWrite: false }), 240);
      this.routeMark.renderOrder = 3; this.routeMark.frustumCulled = false; this.routeMark.count = 0;
      this.scene.add(this.routeMark);
    }
    const key = tiles ? tiles.length + ':' + tiles[0] + ':' + tiles[tiles.length - 1] : '';
    if (key === this.routeKey) return;
    this.routeKey = key;
    const m4 = new THREE.Matrix4(); let n = 0;
    for (const [x, y] of tiles || []) { if (n >= 240) break; const p = roads(this.s).at.get(y * this.s.w + x) || { x: x + 0.5, y: y + 0.5 }; m4.makeTranslation(p.x + this.ox, 0.075, p.y + this.oz); this.routeMark.setMatrixAt(n++, m4); }
    this.routeMark.count = n; this.routeMark.instanceMatrix.needsUpdate = true;
  }
  /** 開拓地を建てたら通る道の下見（線の点の並び。null で消す） */
  showNewRoad(pts) {
    if (!this.newMark) { this.newMark = new THREE.InstancedMesh(new THREE.CircleGeometry(0.1, 14).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffe2a0', transparent: true, opacity: 0.9, depthWrite: false }), 240); this.newMark.renderOrder = 4; this.newMark.frustumCulled = false; this.scene.add(this.newMark); }
    const m4 = new THREE.Matrix4(); let n = 0;
    if (pts) for (let k = 2; k < pts.length && n < 240; k += 3) { m4.makeTranslation(pts[k][0] + this.ox, 0.08, pts[k][1] + this.oz); this.newMark.setMatrixAt(n++, m4); }
    this.newMark.count = n; this.newMark.instanceMatrix.needsUpdate = true;
  }
  /** 敵の通り道を赤い点で示す。建物にぶつかるマスは大きく */
  showFoeRoute(tiles) {
    if (!this.foeMark) {
      const geo = new THREE.CircleGeometry(0.11, 12); geo.rotateX(-Math.PI / 2);
      this.foeMark = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: '#ff4040', transparent: true, opacity: 0.85, depthWrite: false, depthTest: false }), 360);
      this.foeMark.renderOrder = 3; this.foeMark.frustumCulled = false; this.foeMark.count = 0;
      this.scene.add(this.foeMark);
    }
    const key = tiles ? tiles.map((q) => q[0] + q[1] * 64 + (q[2] ? 5000 : 0)).join(',') : '';
    if (key === this.foeKey) return;
    this.foeKey = key;
    const m4 = new THREE.Matrix4(), sc = new THREE.Vector3(), qt = new THREE.Quaternion(), ps = new THREE.Vector3(); let n = 0;
    for (const [x, y, hit] of tiles || []) { if (n >= 360) break; ps.set(x + 0.5 + this.ox, hit ? 0.9 : 0.08, y + 0.5 + this.oz); sc.setScalar(hit ? 2.2 : 1); m4.compose(ps, qt, sc); this.foeMark.setMatrixAt(n++, m4); }
    this.foeMark.count = n; this.foeMark.instanceMatrix.needsUpdate = true;
  }
  /** 置く前の道すじ：職人が出る場所（from）から置く場所まで、地面に点線を引く。from が null で消す */
  showCrewLine(from, x, y) {
    if (!this.crewLine) {
      const N = 40, geo = new THREE.CircleGeometry(0.1, 10).rotateX(-Math.PI / 2);
      this.crewLine = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: '#ffb020', transparent: true, opacity: 0.95, depthWrite: false, depthTest: false }), N);
      this.crewLine.renderOrder = 30; this.crewLine.frustumCulled = false; this.crewLineM = new THREE.Matrix4(); this.scene.add(this.crewLine);
    }
    const L = this.crewLine; L.visible = !!from; if (!from) return;
    const ax = from[0] + 0.5 + this.ox, az = from[1] + 0.5 + this.oz, bx = x + 0.5 + this.ox, bz = y + 0.5 + this.oz, len = Math.hypot(bx - ax, bz - az);
    const n = Math.min(40, Math.max(0, Math.round(len / 0.32) - 1));
    for (let i = 0; i < n; i++) { const k = (i + 1) / (n + 1); L.setMatrixAt(i, this.crewLineM.makeTranslation(ax + (bx - ax) * k, 0.09, az + (bz - az) * k)); }
    L.count = n; L.instanceMatrix.needsUpdate = true;
  }
  showRange(x, y, r, good = true) {
    this.rangeRing.visible = r != null;
    if (r == null) return;
    this.rangeRing.scale.set(r, 1, r);
    this.rangeRing.position.set(x + 0.5 + this.ox, 0.07, y + 0.5 + this.oz);
    const c = good ? '#7dff9a' : '#ff8a5a';
    this.rangeRing.material.color.set(c); this.rangeRing.children[0].material.color.set(c);
  }
  showAura(list, box) {
    { const ex = (this.auraExtra || []).filter((e) => !list.some((q) => q.x === e.x && q.y === e.y)); if (ex.length) list = [...list, ...ex]; }
    const m4 = new THREE.Matrix4(), col = new THREE.Color();
    this.aura.count = Math.min(30, list.length);
    list.slice(0, 30).forEach((t, k) => {
      m4.makeTranslation(t.x + 0.5 + this.ox, 0, t.y + 0.5 + this.oz);
      this.aura.setMatrixAt(k, m4);
      this.aura.setColorAt(k, col.set(t.d > 0 ? '#7dff9a' : '#ff5a5a'));
    });
    this.aura.instanceMatrix.needsUpdate = true;
    if (this.aura.instanceColor) this.aura.instanceColor.needsUpdate = true;
    this.auraBox.visible = !!box;
    if (box) {
      const w = box.r * 2 + 1;
      this.auraBox.scale.set(w, 1, w);
      this.auraBox.position.set(box.x + 0.5 + this.ox, 0.06, box.y + 0.5 + this.oz);
      this.auraBox.material.color.set(box.good ? '#7dff9a' : '#ff8a5a');
      this.auraFill.material.color.set(box.good ? '#7dff9a' : '#ff8a5a');
    }
  }
  showRisk(list) {
    const m4 = new THREE.Matrix4();
    this.risk.count = Math.min(list.length, 600);
    list.slice(0, 600).forEach((t, k) => { m4.makeTranslation(t[0] + 0.5 + this.ox, 0, t[1] + 0.5 + this.oz); this.risk.setMatrixAt(k, m4); });
    this.risk.instanceMatrix.needsUpdate = true;
  }
  showSites(list) {
    const m4 = new THREE.Matrix4(), col = new THREE.Color();
    this.sites.count = Math.min(list.length, 1400);
    let max = 1;
    for (const t of list) max = Math.max(max, t.m);
    list.slice(0, 1400).forEach((t, k) => {
      if (t.lv != null) {   /* 段つき：良いほど大きく、色も変わる（赤 よくない / 灰 ふつう / 緑 よい / 金 とてもよい） */
        const z = SITE_SIZE[t.lv]; m4.makeScale(z, 1, z).setPosition(t.x + 0.5 + this.ox, 0, t.y + 0.5 + this.oz);
        this.sites.setMatrixAt(k, m4); this.sites.setColorAt(k, col.set(SITE_COL[t.lv])); return;
      }
      m4.makeTranslation(t.x + 0.5 + this.ox, 0, t.y + 0.5 + this.oz);
      this.sites.setMatrixAt(k, m4);
      const q = max > 1 ? (t.m - 1) / (max - 1) : 0.4;
      this.sites.setColorAt(k, col.setHSL(lerp(0.3, 0.14, q), 0.9, lerp(0.42, 0.62, q)));
    });
    this.sites.instanceMatrix.needsUpdate = true;
    if (this.sites.instanceColor) this.sites.instanceColor.needsUpdate = true;
  }

  /** 見えている建物を拾う。工事の足場はすき間だらけで、光線が抜けて後ろの地面に当たるので、手前のマスの建物が占める箱に入っていれば、その建物とする */
  pickB(cx, cy) {
    const p = this.pick(cx, cy), s = this.s; if (p && s.b[p.y * s.w + p.x]) return p;
    const { origin: o, direction: d } = this.ray.ray; if (d.y > -0.05) return p;
    for (let h = 0.7; h > 0.05; h -= 0.05) { const k = (h - o.y) / d.y, fx = o.x + d.x * k - this.ox, fy = o.z + d.z * k - this.oz, x = Math.floor(fx), y = Math.floor(fy); if (k > 0 && x >= 0 && y >= 0 && x < s.w && y < s.h && s.b[y * s.w + x] && Math.abs(fx - x - 0.5) < 0.42 && Math.abs(fy - y - 0.5) < 0.42) return { x, y }; }
    return p;
  }
  pick(cx, cy) {
    const r = this.canvas.getBoundingClientRect();
    this.ray.setFromCamera(new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1), this.camera);
    // 建物（背が高い）を先に判定
    const hb = this.ray.intersectObjects(this.bgroup.children, true).find((h) => !h.object.isSprite);   /* 頭の上の印（絵）は、押したことにしない */
    const ht = this.terrain ? this.ray.intersectObject(this.terrain)[0] : null;
    let p = null;
    if (hb && (!ht || hb.distance < ht.distance)) {
      let o = hb.object;
      while (o.parent && o.parent !== this.bgroup) o = o.parent;
      p = o.position;
    } else if (ht) p = ht.point;
    if (!p) return null;
    const x = Math.floor(p.x - this.ox), y = Math.floor(p.z - this.oz);
    if (x < 0 || y < 0 || x >= this.s.w || y >= this.s.h) return null;
    return { x, y };
  }
  /** タイルの画面座標 */
  project(x, y, h = 0.6) {
    const v = new THREE.Vector3(x + 0.5 + this.ox, h, y + 0.5 + this.oz).project(this.camera);
    const r = this.canvas.getBoundingClientRect();
    return { x: (v.x * 0.5 + 0.5) * r.width + r.left, y: (-v.y * 0.5 + 0.5) * r.height + r.top, z: v.z };
  }

  // ---------- パーティクル ----------
  #emit(pos, color, size, vy, life, spread = 0.03) {
    let p = this.partPool.pop();
    if (!p) {
      p = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.smokeTex, transparent: true, depthWrite: false }));
      this.scene.add(p);
    }
    p.visible = true;
    p.material.color.set(color);
    p.position.copy(pos);
    p.userData = { vx: (Math.random() - 0.5) * spread * 4, vz: (Math.random() - 0.5) * spread * 4, vy, life, age: 0, size, wind: 0 };
    this.parts.push(p);
  }
  #puff(pos, n, color) {
    const v = new THREE.Vector3();
    for (let i = 0; i < n; i++) this.#emit(v.set(pos.x + (Math.random() - 0.5) * 0.7, 0.1 + Math.random() * 0.2, pos.z + (Math.random() - 0.5) * 0.7), color, 0.35, 0.25, 0.9, 0.12);
  }

  /** 発射台で組み上がっていく移民船（frac: 0〜1） */
  setShip(frac) {
    let at = null;
    for (const m of this.models.values()) if (m.id === 'spacecenter') at = m.g;
    if (!frac || !at) { if (this.shipObj && !this.rocket) { this.scene.remove(this.shipObj); this.shipObj = null; } return; }
    if (!this.shipObj) { this.shipObj = createRocket(); this.scene.add(this.shipObj); }
    const pad = at.userData.pad || new THREE.Vector3();
    this.shipObj.position.copy(pad).applyAxisAngle(THREE.Object3D.DEFAULT_UP, at.rotation.y).add(at.position);
    this.shipObj.scale.set(1, Math.max(0.06, frac), 1);
  }
  launchRocket(done) {
    this.setShip(1);
    const g = this.shipObj || createRocket();
    if (!this.shipObj) { g.position.copy(this.controls.target); this.scene.add(g); }
    this.shipObj = null;
    this.rocket = { g, t: 0, done, y0: g.position.y };
  }

  // ---------- 毎フレーム ----------
  /** 画質：auto / hi / lite */
  setGfx(v) { this.gfx = v; this.prMax = 9; this.lite = false; this.shadowGap = 2; this.paceTry = null; this.paceUp = 0; this.paceT = this.paceN = 0; this.resize(); }
  /** 描画が追いつかないとき（2秒の平均で 40fps を割る）：影 → 光のにじみ → 細かさ の順に軽くする。細かさを下げても速くならなければ元へ戻し、余裕ができたら上げ直す */
  #pace(dt) {
    const now = performance.now(), real = (now - (this.paceAt || now)) / 1000; this.paceAt = now;
    if (this.sun) { const S = this.sun.shadow; this.shadowGap ||= 2; const gap = Math.max(this.shadowGap, (this.lod?.iL || 0) > 1 ? 3 : 2); if (S.autoUpdate) { S.autoUpdate = false; this.shadowN = -1; } if (++this.shadowN % gap === 0) S.needsUpdate = true; }   /* 影は2コマに1度（引いて見ているときは3コマに1度）。太陽と影の行列も同じときに変わるので、ずれて見えない */
    if (document.hidden || real >= 0.6 || this.time < 6) { this.paceT = 0; this.paceN = 0; return; }
    this.paceT = (this.paceT || 0) + real; this.paceN = (this.paceN || 0) + 1;
    if (this.paceT < 2) return;
    const ms = (this.paceT / this.paceN) * 1000; this.paceT = 0; this.paceN = 0;
    const pr = this.renderer.getPixelRatio();
    const T = this.paceTry; this.paceTry = null;
    if (T && ms > T.ms * 0.93) { this.prMax = T.pr; this.paceKeep = this.time + 60; this.resize(); return; }   /* 下げても速くならなかった：重さの原因は細かさではないので、元に戻して1分は触らない */
    if (ms > 25 && this.sun && this.shadowGap < 4) this.shadowGap = 4;   /* 影は4コマに1度だけ描き直す */
    else if (ms > 28 && pr > this.prFloor + 0.01 && this.time > (this.paceKeep || 0)) { this.paceTry = { ms, pr }; this.prMax = Math.max(this.prFloor, pr - 0.25); this.resize(); }
    else if (ms > 33 && this.post && !this.lite && this.gfx !== 'hi') this.lite = true;   /* それでも追いつかなければ、光のにじみをやめる */
    if (ms < 21 && (pr < this.prCap - 0.01 || this.lite)) { if ((this.paceOk = (this.paceOk || 0) + 1) >= 4) { this.paceOk = 0; if (this.lite) this.lite = false; else if ((this.paceUp || 0) < 3) { this.paceUp = (this.paceUp || 0) + 1; this.prMax = Math.min(this.prCap, pr + 0.25); this.resize(); } } } else this.paceOk = 0;
  }
  /** 遠くの物は、軽い形に差し替える（js/lod.js） */
  #lod() {
    if (!this.lod) { this.lod = new Lod(this.camera); this.lod.scene = this.scene; lightShadows(this.renderer, this.lod); } const L = this.lod, R = (this.lodR ||= []), I = (this.lodI ||= []);
    if ((this.lodN = (this.lodN || 0) + 1) % 20 === 1) { R.length = 0; I.length = 0; R.push(...this.bgroup.children, ...(this.ambient?.g?.children || []), ...(this.war?.g?.children || []), ...(this.ruinObjs || [])); for (const k of ['haul', 'stage', 'cachev', 'build']) for (const o of this[k]?.g?.children || []) { o.userData.lodAny = true; R.push(o); } this.decor?.traverse((o) => { if (o.isInstancedMesh) I.push(o); }); }
    L.update(R, I, this.controls.target);
  }
  /** 盤面を描く。post があれば、灯りのにじみ・色の調子・周辺の落ちを付ける（眺めるモードでは、映しているもの以外をぼかす） */
  #draw() {
    if (this.decor) (this.cull ||= new Cull()).update([this.decor], this.camera, this.sun);   /* 画面に映らない木や岩は描かない */
    if (!this.post) return this.renderer.render(this.scene, this.camera);
    const n = this.night || 0, c = !!this.cine;
    this.post.render(this.scene, this.camera, { bloom: this.lite ? 0 : 0.3 + 0.5 * n, bloomT: 1 - 0.1 * n, vignette: 0.2 + 0.14 * n + (c ? 0.12 : 0), grain: 0, saturation: 0.95 - 0.1 * n, contrast: 1.03, exposure: 1.22 - 0.2 * n, tint: [1.035 - 0.17 * n, 1 - 0.05 * n, 0.955 + 0.2 * n], aperture: c ? 0.4 : 0, focus: this.camera.position.distanceTo(this.controls.target) }, this.time);
  }
  update(dt, speed) {
    turn(); this.time += dt; this.#pace(dt); this.#lod();
    const t = this.time, s = this.s;
    if (this.cine && s) this.#cinema(dt);
    if (s) this.#flow(); this.#motes(dt);
    if (s && this.wire) { const W = this.wireTiles, m4 = this._wm || (this._wm = new THREE.Matrix4()); this.wire.count = W.length;
      for (let k = 0; k < W.length; k++) { const i = W[k], x = i % s.w, y = (i / s.w) | 0, ph = t * 1.6 + (x * 0.37 + y * 0.53), sc = 0.5 + 0.9 * Math.max(0, Math.sin(ph * 2)); m4.makeScale(sc, 1, sc).setPosition(x + 0.5 + this.ox + Math.sin(ph) * 0.3, 0, y + 0.5 + this.oz + Math.cos(ph * 0.9) * 0.3); this.wire.setMatrixAt(k, m4); }
      if (W.length) this.wire.instanceMatrix.needsUpdate = true; }
    /* 風のすじ：領土の上を、風下へ白いすじが流れる（風向きが目で分かる） */
    if (s && this.wind && this.parts.length < 220 && Math.random() < dt * 6) {
      const R = terrR(s) + 2, a0 = Math.random() * 6.283, rr = Math.sqrt(Math.random()) * R;
      this.#emit(new THREE.Vector3(s.cx + 0.5 + this.ox + Math.cos(a0) * rr - this.wind[0] * 2, 0.5 + Math.random() * 0.9, s.cy + 0.5 + this.oz + Math.sin(a0) * rr - this.wind[1] * 2), '#ffffff', 0.09, 0, 2.4, 0);
      const u = this.parts[this.parts.length - 1].userData; u.wind = 2.3; u.streak = 1;
    }
    this.controls.update();
    const tg = this.controls.target;
    if (s) { const nx = Math.max(this.ox, Math.min(-this.ox, tg.x)), nz = Math.max(this.oz, Math.min(-this.oz, tg.z)); this.camera.position.x += nx - tg.x; this.camera.position.z += nz - tg.z; tg.x = nx; tg.z = nz; tg.y = 0; }

    // 昼夜
    this.day = (this.day + (dt * Math.max(speed, 0.25)) / 300) % 1;
    const d = this.day;
    const night = d > 0.8 ? Math.min(1, (d - 0.8) / 0.05) * (d > 0.95 ? Math.max(0, 1 - (d - 0.95) / 0.05) : 1) : 0;
    const ang = (Math.min(d, 0.8) / 0.8) * Math.PI;
    const elev = night > 0 ? 0.5 : Math.max(0.18, Math.sin(ang) * 0.95);
    const az = night > 0 ? 2.2 : lerp(-1.1, 1.1, d / 0.8);
    const low = night > 0 ? 0 : 1 - Math.min(1, Math.sin(ang) * 1.8);
    this.sun.position.set(tg.x + Math.sin(az) * 30, elev * 38 + 6, tg.z + Math.cos(az) * 24 + 8);
    this.sun.target.position.copy(tg);
    this.sun.color.set('#fff3dc').lerp(C('#ffb070'), low * 0.8).lerp(C('#b4c8ff'), night);
    this.gloom = (this.gloom || 0) + ((this.gloomTo || 0) - (this.gloom || 0)) * Math.min(1, dt * 0.6);
    this.sun.intensity = lerp(2.7, 1.35, night) * (1 - low * 0.3) * (1 - (this.wetK || 0) * 0.35) * (1 - this.gloom);
    this.hemi.intensity = lerp(0.95, 0.75, night) * (1 - this.gloom * 0.5);
    // 雷：雨の強いあいだ、ときどき空が光り、少し遅れて雷鳴
    if (this.weather === 'rain' && this.wetK > 0.7 && s && speed > 0) {
      this.boltIn = (this.boltIn ?? 6 + Math.random() * 10) - dt;
      if (this.boltIn <= 0) { this.boltIn = 7 + Math.random() * 14; this.flash = 1; const far = Math.random(); setTimeout(() => this.onThunder?.(far), 250 + far * 1600); }
    }
    if (this.flash > 0) { this.flash = Math.max(0, this.flash - dt * 3.2); this.hemi.intensity += (this.flash > 0.55 || (this.flash > 0.2 && this.flash < 0.35) ? 2.6 : 0.5) * this.flash; }
    const sky = C('#9fc9ea').lerp(C('#f2b48a'), low * 0.7).lerp(C('#2a3a66'), night);
    this.night = night;
    this.glow.visible = night > 0.02;
    // 朝もや：夜明けから朝のうち、領域内の水辺に薄い霧が立ち、ゆっくり流れて消える
    if (s) {
      const mk = d > 0.94 ? (d - 0.94) / 0.06 : d < 0.11 ? 1 - d / 0.11 : 0;
      if (mk > 0.01) {
        if (!this.mist) {
          // 中心が濃く、縁へ向けて透ける円（輪郭を出さない）
          const geo = new THREE.CircleGeometry(0.5, 28); geo.rotateX(-Math.PI / 2);
          const n = geo.attributes.position.count, col = new Float32Array(n * 4);
          for (let i = 0; i < n; i++) col.set([1, 1, 1, i === 0 ? 1 : 0], i * 4);
          geo.setAttribute('color', new THREE.BufferAttribute(col, 4));
          this.mist = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: '#eef3f6', vertexColors: true, transparent: true, opacity: 0, depthWrite: false }), 48);
          this.mist.frustumCulled = false; this.mist.renderOrder = 2; this.mist.count = 0; this.scene.add(this.mist);
        }
        if (!this.mistOn) {
          // 朝ごとに、水のマスから場所を選び直す
          this.mistOn = true; this.mistAt = [];
          const R = terrR(s) + 1.5, W = [];
          for (let i = 0; i < s.terrain.length; i++) if (s.terrain[i] === T.WATER && Math.hypot((i % s.w) - s.cx, ((i / s.w) | 0) - s.cy) <= R) W.push(i);
          for (let k = 0, n = Math.min(48, Math.ceil(W.length * 0.7)); k < n; k++) {   /* 枚数は水の広さに合わせる */ const i = W[Math.floor(Math.random() * W.length)]; this.mistAt.push([(i % s.w) + Math.random(), ((i / s.w) | 0) + Math.random(), 0.9 + Math.random() * 1.1, Math.random() * 6.28]); }
          this.mist.count = this.mistAt.length;
        }
        const m4 = this.mistM ||= new THREE.Matrix4(), tt = this.t || performance.now() / 1000;
        this.mistAt.forEach(([x, z, sc, ph], i) => { const w = 1 + 0.12 * Math.sin(tt * 0.3 + ph); m4.makeScale(sc * w, sc * (0.8 + 0.2 * mk), sc * w).setPosition(x + this.ox + Math.sin(tt * 0.11 + ph) * 0.35, 0.1 + 0.05 * Math.sin(tt * 0.2 + ph), z + this.oz + Math.cos(tt * 0.09 + ph) * 0.35); this.mist.setMatrixAt(i, m4); });
        this.mist.instanceMatrix.needsUpdate = true;
        this.mist.material.opacity = 0.34 * mk * (1 - (this.wetK || 0) * 0.5);
        this.mist.visible = true;
      } else if (this.mist) { this.mist.visible = false; this.mistOn = false; }
    }
    this.glow.material.opacity = Math.min(1, night * 4) * (0.85 + Math.sin(t * 2.3) * 0.04);
    if (this.glowBase && Math.abs(night - this.glowN) > 0.008) { this.glowN = night; const col = this.glow.geometry.attributes.color, gb = this.glowBase;
      for (let k = 0; k < (this.glowK || 0); k++) { const v = Math.max(0, Math.min(1, (night - this.glowTh[k]) / 0.1)); col.setXYZ(k, gb[k * 3] * v, gb[k * 3 + 1] * v, gb[k * 3 + 2] * v); }
      col.needsUpdate = true; }
    if (this.marks) for (const m of this.marks.values()) { m.age += dt; m.g.userData.animate?.(t, Math.min(1, m.age / 0.9)); }
    sky.lerp(C('#7d8894'), (this.wetK || 0) * 0.55 * (1 - night * 0.6));
    this.scene.background.copy(sky);
    this.scene.fog.color.copy(sky);
    WINDOW_MAT.emissiveIntensity = lerp(0.04, 2.6, night);
    this.renderer.toneMappingExposure = lerp(1.05, 1.0, night);

    // 領土の拡大アニメ
    if (this.terrTarget != null) this.terrU.value.z += (this.terrTarget - this.terrU.value.z) * Math.min(1, dt * 2);
    /* 開拓地の領土は、建てると広がり、失うと縮む */
    if (this.claimR) this.claimU.value.forEach((v, k) => { const tg = this.claimR[k] ?? -99; if (v.z > -1) { v.z += ((tg < 0 ? 0 : tg) - v.z) * Math.min(1, dt * 2.5); if (tg < 0 && v.z < 0.05) v.z = -99; } });

    // 水面
    if (this.water) {
      const u = this.waterMat.userData.water; u.uWT.value = t % 3600; this.meadow?.update(t, this.camera); u.uSky.value.copy(this.scene.fog.color);   /* 波も色も GPU の側で描く（js/water.js） */
    }
    for (const c of this.clouds.children) { c.position.x += c.userData.v * dt; if (c.position.x > 50) c.position.x = -50; }

    // 建物
    const sp = Math.max(speed, 0);
    for (const m of this.models.values()) {
      const age = t - m.born;
      if (age < 1.1) {
        // 地面からせり上がり、最後に少し弾む
        const k = age / 1.1, up = Math.min(1, k / 0.75), e = 1 - Math.pow(1 - up, 3), b = k > 0.75 ? Math.sin(((k - 0.75) / 0.25) * Math.PI) * 0.06 : 0;
        m.g.scale.set(1 + b * 0.5, Math.max(0.02, e + b), 1 + b * 0.5);
        if (!m.old && Math.random() < dt * 14) this.burst(m.g.position.x - this.ox - 0.5, m.g.position.z - this.oz - 0.5, 1);
      } else if (m.g.scale.y !== 1) m.g.scale.set(1, 1, 1);
      const u = m.g.userData;
      if (u.spin && u.spin.length && m.active) for (const sp2 of u.spin) sp2.obj.rotation[sp2.axis] += sp2.speed * dt * Math.min(sp, 2);
      if (u.fire) { const f = 0.85 + Math.sin(t * 13 + m.g.position.x * 5) * 0.12 + Math.sin(t * 29) * 0.06; u.fire.scale.set(f, f * (1 + Math.sin(t * 17) * 0.1), f); }
      if (u.smoke && u.smoke.length && m.active && sp > 0 && Math.random() < dt * 5) {
        const sm = u.smoke[Math.floor(Math.random() * u.smoke.length)];
        const wp = sm.clone().applyAxisAngle(THREE.Object3D.DEFAULT_UP, m.g.rotation.y).add(m.g.position);
        const heavy = m.id === 'factory' || m.id === 'coalplant' || m.id === 'steelworks';
        this.#emit(wp, heavy ? '#5c5a58' : '#c9c4bb', heavy ? 0.36 : 0.2, heavy ? 0.5 : 0.35, heavy ? 4.2 : 1.9);
        this.parts[this.parts.length - 1].userData.wind = heavy ? 1 : 0.45;   /* 煙は風下へ流れる */
      }
      if (m.icon) m.icon.position.y = (m.iy || 1.2) + Math.sin(t * 3) * 0.05;
    }
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i], u = p.userData;
      u.age += dt;
      if (u.age >= u.life) { p.visible = false; this.parts.splice(i, 1); this.partPool.push(p); continue; }
      const k = u.age / u.life;
      { const w = u.wind ? this.wind || [1, 0] : null, wk = w ? u.wind * WIND_SPEED * Math.min(1, u.age * 1.5) : 0; p.position.x += (w ? u.vx + w[0] * wk : u.vx + 0.08) * dt; p.position.z += (u.vz + (w ? w[1] * wk : 0)) * dt; p.position.y += u.vy * (w ? Math.max(0.35, 1 - k * 0.8) : 1) * dt; }
      if (u.crisp) {
        // 紙吹雪：膨らまず、濃いまま舞い上がって落ち、ひらひら瞬く
        u.vy -= 0.75 * dt;
        p.scale.setScalar(u.size * (0.75 + 0.25 * Math.sin(t * 14 + i)));
        p.material.opacity = Math.min(1, (1 - k) * 3) * 0.95;
      } else if (u.streak) {
        p.scale.setScalar(u.size); p.material.opacity = Math.sin(k * Math.PI) * 0.3;
      } else {
        p.scale.setScalar(u.size * (0.6 + k * 1.8));
        p.material.opacity = (1 - k) * 0.55;
      }
    }
    // 花火
    while (this.fwQueue.length && this.fwQueue[0] <= t) { this.fwQueue.shift(); this.#firework(); }
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const p = this.sparks[i], u = p.userData;
      u.age += dt;
      if (u.age >= u.life) { p.visible = false; this.sparks.splice(i, 1); this.sparkPool.push(p); continue; }
      const drag = Math.exp(-1.6 * dt);
      u.vx *= drag; u.vz *= drag; u.vy = u.vy * drag - 1.6 * dt;
      p.position.x += u.vx * dt; p.position.y += u.vy * dt; p.position.z += u.vz * dt;
      const k = u.age / u.life;
      p.scale.setScalar(0.36 * u.sc * (1 - k * 0.5));
      p.material.opacity = (1 - k) * (0.75 + Math.sin(t * 40 + i) * 0.25);
    }
    // 季節：広葉樹の色がゆっくり移る。冬は雪
    if (s && this.treeMats?.leaf3) {
      const se = Math.floor(s.tick / SEASON_TICKS) % 4, tg = LEAF_TINT[se], c = this.treeMats.leaf2.color, k = Math.min(1, dt * 0.5);
      c.r += (tg[0] - c.r) * k; c.g += (tg[1] - c.g) * k; c.b += (tg[2] - c.b) * k;
      { const b = this.treeMats.leaf3.color, g = BLOOM_TINT[se]; b.r += (g[0] - b.r) * k; b.g += (g[1] - b.g) * k; b.b += (g[2] - b.b) * k; }
      this.winter = se === 3;
      // 冬と夜は、家の煙突から白い煙がのぼる（電気のある時代より前）
      this.chimIn = (this.chimIn ?? 0) - dt;
      if (this.chimIn <= 0 && speed > 0 && s.era < 5 && (this.winter || (this.night || 0) > 0.5)) {
        this.chimIn = 0.3;
        const hs = this.houseIdx ||= []; if (this.houseAt !== this.models.size) { this.houseAt = this.models.size; hs.length = 0; this.houseTop = new Map(); for (const [i, m] of this.models) if (B[m.id].cat === 'house' && !B[m.id].fixed) { hs.push(i); this.houseTop.set(i, new THREE.Box3().setFromObject(m.g).max.y); } }
        // 画面の中心に近い家だけ、濃く出す
        const cx = this.controls.target.x - this.ox, cz = this.controls.target.z - this.oz; let n = 0;
        for (let k = 0; k < hs.length && n < 10; k++) { const i = hs[(k + (this.chimK || 0)) % hs.length], x = (i % s.w) + 0.5, z = ((i / s.w) | 0) + 0.5; if (Math.abs(x - cx) > 8 || Math.abs(z - cz) > 8) continue; n++; this.#emit(new THREE.Vector3(x + this.ox + ((i * 7) % 5 - 2) * 0.06, (this.houseTop.get(i) || 1) + 0.05, z + this.oz + ((i * 3) % 5 - 2) * 0.06), '#5a554f', 0.4, 0.32, 2.6, 0.02); }
        this.chimK = ((this.chimK || 0) + 10) % Math.max(1, hs.length);
      }
      this.snowU.value += ((this.winter ? 1 : 0) - this.snowU.value) * Math.min(1, dt * 0.35);
    }
    // 天気（ときどき自然に雨。寒波の前は雪）
    if (s && sp > 0) {
      this.nextWx -= dt;
      if (this.nextWx <= 0) { this.autoWeather = this.autoWeather ? null : 'rain'; this.nextWx = this.autoWeather ? 25 + Math.random() * 25 : 90 + Math.random() * 120; }
    }
    this.wetK += ((this.weather ? 1 : 0) - this.wetK) * Math.min(1, dt * 0.8);
    const wxOn = this.wetK > 0.01, snow = this.wxKind === 'snow';
    this.rain.visible = wxOn && !snow; this.snow.visible = wxOn && snow;
    if (wxOn) {
      const a = this.snow.geometry.attributes.position, fall = (snow ? 1.6 : 15) * dt;
      for (let i = 0; i < a.count; i++) {
        a.array[i * 3 + 1] -= fall * (0.8 + (i % 5) * 0.1);
        if (snow) a.array[i * 3] += Math.sin(t * 1.5 + i) * dt * 0.4;
        if (a.array[i * 3 + 1] < 0) a.array[i * 3 + 1] += 16;
      }
      a.needsUpdate = true;
      if (!snow) {
        const l = this.rain.geometry.attributes.position;
        for (let i = 0; i < a.count; i++) { const x = a.array[i * 3], y = a.array[i * 3 + 1], z = a.array[i * 3 + 2]; l.array[i * 6] = x; l.array[i * 6 + 1] = y; l.array[i * 6 + 2] = z; l.array[i * 6 + 3] = x + 0.06; l.array[i * 6 + 4] = y + 0.38; l.array[i * 6 + 5] = z; }
        l.needsUpdate = true;
      }
      this.rain.position.set(tg.x, 0, tg.z); this.snow.position.set(tg.x, 0, tg.z);
      this.rain.material.opacity = this.wetK * 0.5; this.snow.material.opacity = this.wetK * (this.blizzard ? 0.85 : 0.6); this.snow.geometry.setDrawRange(0, this.blizzard ? Infinity : 900);   /* ふだんの冬は、まばらに降る */
    }
    if (this.memObjs) for (const g of this.memObjs.values()) {
      // 屋根のついた石板の灯り：夜ほど明るい光の輪
      if (g.userData.st === 2 && !g.userData.halo) { const h = g.userData.halo = new THREE.Mesh(this.memHaloGeo ||= new THREE.SphereGeometry(0.045, 24, 16), new THREE.MeshBasicMaterial({ color: '#ffa94d', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); h.position.set(0.009, 0.02, 0.051); const h2 = new THREE.Mesh(this.memHaloGeo, h.material); h2.scale.setScalar(0.55); h.add(h2); g.add(h); }
      if (g.userData.halo) { g.userData.halo.visible = g.userData.st === 2; g.userData.halo.material.opacity = (0.03 + 0.17 * (this.night || 0)) * (0.85 + 0.15 * Math.sin((this.time || 0) * 7 + g.position.x)); } g.userData.animate?.(this.t || performance.now() / 1000); const k = g.userData.grow = Math.min(1, (g.userData.grow || 0) + dt * 1.6); g.scale.setScalar(g.userData.sc * (0.3 + 0.7 * k * (2 - k))); }
    if (this.lant) {
      const L = this.lant; L.age += dt; L.life -= dt;
      // 立ち上がり、最後の3秒で縮んで片付く。夜ほど明るく、ゆらゆら瞬く
      L.g.scale.y = Math.max(0.01, Math.min(1, L.age / 0.8, L.life / 3));
      const nt = this.night || 0;
      L.lamp.material.color.setHSL(0.085, 1, 0.56 + 0.1 * nt + Math.sin(this.time * 5.3) * 0.03);
      L.halo.material.opacity = (0.12 + 0.4 * nt) * (0.85 + Math.sin(this.time * 3.1) * 0.15);
      if (L.life <= 0) { this.scene.remove(L.g); L.g.traverse((o) => o.isInstancedMesh && o.dispose()); this.lant = null; }
    }
    if (this.bolts) for (let i = this.bolts.length - 1; i >= 0; i--) { const q = this.bolts[i]; q.life -= dt; q.m.material.opacity = Math.min(1, Math.max(0, q.life / 0.25)) * (Math.random() < 0.25 ? 0.5 : 1); if (q.life <= 0) { this.scene.remove(q.m); q.m.geometry.dispose(); q.m.material.dispose(); this.bolts.splice(i, 1); } }
    // 虹：昼に雨が上がると、しばらく空にかかる
    {
      if (!this.bow) {
        this.bow = new THREE.Group(); this.bowK = 0; this.bowLeft = 0; this.wasRain = false;
        this.bow.add(new THREE.Mesh(new THREE.RingGeometry(3.3, 5.6, 96, 1, 0, Math.PI), bowMat()));
        this.bow.visible = false; this.scene.add(this.bow);
      }
      if (this.wxKind !== 'snow' && this.weather && this.wetK > 0.8) this.wasRain = true;
      if (this.wasRain && !this.weather && this.wetK < 0.5) { this.wasRain = false; if ((this.night || 0) < 0.2) { this.bowLeft = 28; this.onRainbow?.(); } }
      if (this.bowLeft > 0) this.bowLeft -= dt;
      this.bowK += ((this.bowLeft > 0 && (this.night || 0) < 0.4 ? 1 : 0) - this.bowK) * Math.min(1, dt * 0.5);
      this.bow.visible = this.bowK > 0.01;
      if (this.bow.visible) {
        // カメラの向こう側、地平の少し下を中心に立てる
        const dx = tg.x - this.camera.position.x, dz = tg.z - this.camera.position.z, d = Math.hypot(dx, dz) || 1;
        const bk = Math.min(1.6, Math.max(0.4, this.camera.position.distanceTo(tg) / 14.2));   // カメラの距離に合わせて、いつも画面に入る大きさにする
        this.bow.scale.setScalar(bk);
        this.bow.position.set(tg.x + (dx / d) * 3.5 * bk, -0.4 * bk, tg.z + (dz / d) * 3.5 * bk);
        this.bow.rotation.y = Math.atan2(dx, dz);
        for (const m of this.bow.children) m.material.uniforms.uK.value = this.bowK;
      }
    }
    // 季節の舞いもの：春の昼は花びら、秋の昼は落ち葉、夏の夜は蛍
    {
      if (!this.drift) {
        const n = 320, dp = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) { dp[i * 3] = (Math.random() - 0.5) * 18; dp[i * 3 + 1] = Math.random() * 3.5; dp[i * 3 + 2] = (Math.random() - 0.5) * 18; }
        const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3));
        this.drift = new THREE.Points(dg, driftMat());
        this.drift.frustumCulled = false; this.driftK = 0; this.driftMode = null;
        this.scene.add(this.drift);
      }
      const se = s ? Math.floor(s.tick / SEASON_TICKS) % 4 : -1, nt = this.night || 0;
      const want = !s || this.weather ? null : se === 0 && nt < 0.3 ? 'petal' : se === 2 && nt < 0.3 ? 'leaf' : se === 1 && nt > 0.6 ? 'fly' : null;
      if (want !== this.driftMode && this.driftK < 0.02) {
        this.driftMode = want;
        const m = this.drift.material;
        if (want) { const u = m.userData.u; u.uC.value.set(want === 'petal' ? '#ffc4dc' : want === 'leaf' ? '#d9541a' : '#d8ff6a'); u.uK.value = want === 'petal' ? 0 : want === 'leaf' ? 1 : 2; u.uS.value = want === 'fly' ? 0.22 : want === 'leaf' ? 0.075 : 0.05; m.blending = want === 'fly' ? THREE.AdditiveBlending : THREE.NormalBlending; m.needsUpdate = true; }
      }
      this.driftK += ((want && want === this.driftMode ? 1 : 0) - this.driftK) * Math.min(1, dt * 1.2);
      this.drift.visible = this.driftK > 0.01;
      if (this.drift.visible) {
        const a = this.drift.geometry.attributes.position, fly = this.driftMode === 'fly', fall = this.driftMode === 'leaf' ? 0.75 : 0.5;
        for (let i = 0; i < a.count; i++) {
          if (fly) { a.array[i * 3] += Math.sin(t * 0.7 + i * 1.7) * dt * 0.35; a.array[i * 3 + 2] += Math.cos(t * 0.6 + i * 2.3) * dt * 0.35; a.array[i * 3 + 1] = 0.25 + ((i * 37) % 10) * 0.09 + Math.sin(t * 1.1 + i) * 0.12; }
          else { a.array[i * 3 + 1] -= fall * dt * (0.7 + (i % 5) * 0.15); a.array[i * 3] += Math.sin(t * 1.3 + i) * dt * 0.5; a.array[i * 3 + 2] += Math.cos(t * 0.9 + i * 1.3) * dt * 0.3; if (a.array[i * 3 + 1] < 0) a.array[i * 3 + 1] += 3.5; }
        }
        a.needsUpdate = true;
        this.drift.position.set(tg.x, 0, tg.z);
        { const u = this.drift.material.userData.u; u.uA.value = this.driftK * (fly ? 0.7 + Math.sin(t * 3) * 0.3 : 1); u.uT.value = t % 3000; u.uH.value = this.renderer.domElement.height; }
      }
    }
    this.war.night = this.night || 0;
    this.ambient.update(dt, sp, this.s, this.ox, this.oz, this.night || 0, this.wxKind !== 'snow' ? this.wetK || 0 : 0);
    this.stage.update(dt, sp, this.s, this.ox, this.oz, this.night, this.wxKind !== 'snow' ? this.wetK || 0 : 0);
    this.road.update(dt);
    this.haul.update(dt, sp, this.s, this.ox, this.oz, this.night || 0, this.wxKind !== 'snow' ? this.wetK || 0 : 0);
    if (this.s) { this.fogT = (this.fogT || 0) - dt; if (this.fogT <= 0) { this.fogT = 0.15; Fog.update(this.s); } this.fogv.update(dt, this.s, this.ox, this.oz); }
    this.cachev.update(dt, this.s, this.ox, this.oz);
    this.war.update(dt, sp, this.s, this.ox, this.oz, this.selUnits);
    this.revive.update(sp > 0 ? dt : Math.min(dt, 0.0001), this.s, this.ox, this.oz, this.camera, (i) => { const m = this.models.get(i); if (!m) return 1; if (m.top == null) { const bx = new THREE.Box3().setFromObject(m.g); m.top = Math.min(m.id === 'center' ? 2.4 : 1.9, Math.max(0.5, bx.max.y)); } return m.top; });
    this.veins.update(dt, this.s, this.camera); this.sights?.update(dt, this.s, this.camera);
    this.dis.update(dt * (sp > 0 ? 1 : 0), this.s, this.ox, this.oz);
    { const dg = []; for (const d of (this.s && this.s.dis) || []) { if (d.k === 'tornado' && d.t > d.warn - 2) dg.push([d.x, d.y, 3.2]); else if (d.k === 'meteor' && !d.hit) dg.push([d.x + 0.5, d.y + 0.5, 3]); else if (d.k === 'quake' && d.t < 5) dg.push([d.x + 0.5, d.y + 0.5, d.r * 0.5]); } this.ambient.dangers = dg.length ? dg : null; if (dg.length) { const sh = []; this.s.b.forEach((b, i) => { if (b && B[b.id].shelter) sh.push([(i % this.s.w) + 0.5, ((i / this.s.w) | 0) + 0.5]); }); this.ambient.shelters = sh.length ? sh : null; } }
    this.alarm = (this.alarm || 0) + ((this.ambient.dangers ? 1 : 0) - (this.alarm || 0)) * Math.min(1, dt * 3);
    /* 職人小屋の動き：組がどれだけ出払っているか */
    if (this.s) { let w = 0; for (const b of this.s.b) if (b && b.id === 'site' && !b.wait) w++; this.busy = (this.busy || 0) + (Math.min(1, w / 2) - (this.busy || 0)) * Math.min(1, dt * 2); }
    for (const [i, m] of this.models) {
      if (m.id === 'site') { const b = this.s && this.s.b[i]; if (b && b.id === 'site') { m.p = (m.p || 0) + (Math.min(1, b.t / b.need) - (m.p || 0)) * Math.min(1, dt * 1.5); m.g.userData.animate(t, m.p); } }
      else if (B[m.id].canal) { const b = this.s && this.s.b[i], w = !!(b && b.wet); if (m.wet === undefined) m.wet = !!m.g.userData.wet0; if (m.wet !== w) { if (w && m.wetAt == null) m.wetAt = this.time + Math.min(4, (b.wet - 1) * 0.16); if (!w || this.time >= m.wetAt) { m.wet = w; m.wetAt = null; m.g.userData.setWet(w); if (w) this.burst(i % this.s.w, (i / this.s.w) | 0, 6, '#7fd0ff'); } } m.g.userData.animate(t, 1); /* 濁った水は茶色に（描く直前に色を掛ける。水面の明滅は模型の側が毎コマ戻す） */ if (m.pool === undefined) { m.pool = null; m.g.traverse((o) => { if (o.isMesh && o.material && o.material.toneMapped === false) m.pool = o; }); if (m.pool) { const pm = m.pool; pm.onBeforeRender = () => { if (pm.userData.mud && pm.material.color.r > 0.8) pm.material.color.multiply(MUD); }; } } if (m.pool) { const mud = !!(b && b.dirty && m.wet); if (m.pool.userData.mud !== mud) { m.pool.userData.mud = mud; /* 水面の青は頂点の色なので、濁りのあいだは外して一色で塗る */ m.pool.material.vertexColors = !mud; m.pool.material.needsUpdate = true; } } }
      else if (m.id === 'farm' && m.g.userData.setSeason) { const se = this.s ? Math.floor(this.s.tick / SEASON_TICKS) % 4 : 0; if (m.se === undefined) m.se = se; if (m.se !== se) { m.se = se; m.g.userData.setSeason(se); } m.g.userData.animate(t, 1); }
      else if (m.anim) { if (B[m.id].hut) { const b = this.s && this.s.b[i]; m.rdy = (m.rdy ?? 1) + ((b && b.rt > 0 ? 0 : 1) - (m.rdy ?? 1)) * Math.min(1, dt * 2); m.g.userData.animate(t, m.rdy); } else m.g.userData.animate(t, m.id === 'center' ? 1 : m.id === 'lodge' ? (this.busy || 0) : this.alarm); }
    }
    this.build.update(dt * (sp > 0 ? Math.min(sp, 3) : 0), this.s, this.ox, this.oz);
    for (let i = this.pops.length - 1; i >= 0; i--) {
      const p = this.pops[i];
      p.userData.age += dt;
      const k = p.userData.age / 1.3;
      if (k >= 1) { p.visible = false; this.pops.splice(i, 1); this.popPool.push(p); continue; }
      p.position.y = (p.userData.y0 ?? 0.7) + k * 0.7;
      p.scale.setScalar(0.3 * Math.min(1, k * 6));
      p.material.opacity = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4;
    }
    for (const g of this.ruinObjs || []) g.userData.beam.material.opacity = 0.22 + Math.sin(t * 2.5) * 0.12;
    if (this.sites.count) this.sites.material.opacity = 0.5 + Math.sin(t * 3) * 0.06;

    if (this.rocket) {
      const r = this.rocket;
      r.t += dt;
      const y = r.t < 1 ? 0 : Math.pow(r.t - 1, 2.2) * 0.9;
      r.g.position.y = (r.y0 || 0) + y;
      if (r.t > 0.4) for (let k = 0; k < 3; k++) this.#emit(new THREE.Vector3(r.g.position.x, Math.max(0.1, y - 0.1), r.g.position.z), r.t < 1.2 ? '#fff1c9' : '#f0f0f0', 0.5, -0.3, 2.2, 0.2);
      tg.lerp(new THREE.Vector3(r.g.position.x, 0, r.g.position.z), dt * 2);
      this.camera.lookAt(r.g.position.x, y * 0.6, r.g.position.z);
      if (r.t > 6.5) { this.scene.remove(r.g); this.rocket = null; r.done && r.done(); }
    }
    if (this.shakeV > 0.01) {
      const k = this.shakeV * 0.25;
      const jx = (Math.random() - 0.5) * k, jy = (Math.random() - 0.5) * k;
      this.camera.position.x += jx; this.camera.position.y += jy;
      this.shakeV *= Math.exp(-4 * dt);
      this.#draw();
      this.camera.position.x -= jx; this.camera.position.y -= jy;
      return;
    }
    this.#draw();
  }

  /** WASD/矢印キーでの移動 */
  /** カメラをタイル座標 (x,y) へ寄せる */
  focus(x, y) {
    const d = new THREE.Vector3(x + this.ox, 0, y + this.oz).sub(this.controls.target);
    this.controls.target.add(d); this.camera.position.add(d);
  }
  pan(dx, dz) {
    const f = new THREE.Vector3();
    this.camera.getWorldDirection(f);
    f.y = 0; f.normalize();
    const r = new THREE.Vector3(-f.z, 0, f.x);
    const k = this.camera.position.distanceTo(this.controls.target) * 0.02;
    const mv = f.multiplyScalar(-dz * k).add(r.multiplyScalar(dx * k));
    this.controls.target.add(mv);
    this.camera.position.add(mv);
  }
}


