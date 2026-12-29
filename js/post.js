// 映画のような仕上げ：明るい所のにじみ・ピントのぼけ・色調・周辺減光・上下の黒帯・暗転。
// 盤面（render.js）とカットシーン（cinema.js）で同じものを使う。
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

// ピント：奥行きから錯乱円を求め、渦巻き状に集めてぼかす。
// 集めるのは縦横半分の細かさで行い（ぼけた所は細かさが要らない）、ピントの合った所と物の輪郭は、元の細かさのまま合わせる
const COC = `
    varying vec2 vUv; uniform sampler2D tColor, tDepth; uniform float near, far, focus, aperture, maxR; uniform vec2 texel;
    float dist(vec2 u){ float z = texture2D(tDepth, u).x * 2.0 - 1.0; return 2.0 * near * far / (far + near - z * (far - near)); }
    float coc(float d){ return clamp(aperture * abs(d - focus) / max(d, 0.001), 0.0, 1.0) * maxR; }`;
const LENS = () => ({ tColor: { value: null }, tDepth: { value: null }, near: { value: 0.1 }, far: { value: 100 }, focus: { value: 5 }, aperture: { value: 0 }, texel: { value: new THREE.Vector2() }, maxR: { value: 14 } });
/* 集める前に、半分の細かさの絵へ「色＋奥行き」をまとめておく。1点につき1回読むだけで済み、読む範囲もせまいので速い */
const PACK = { uniforms: LENS(), vertexShader: VERT, fragmentShader: COC + `
    void main(){ vec2 o = (floor(vUv / texel) + 0.5) * texel; gl_FragColor = vec4(min(texture2D(tColor, o).rgb, vec3(12.0)), dist(o)); }` };
const DOF = {   /* 出すのは、集めた色の合計（rgb）と重みの合計（a）。どちらも 1/8 にして渡す */
  uniforms: { ...LENS(), tPack: { value: null } }, vertexShader: VERT,
  fragmentShader: 'uniform sampler2D tPack;' + COC + `
    void main(){
      float dc = texture2D(tPack, vUv).a, rc = coc(dc); vec4 acc = vec4(0.0);
      for (int i = 1; i < 44; i++) {
        float k = float(i), r = sqrt(k / 44.0) * maxR, a = k * 2.399963;
        vec4 s = texture2D(tPack, vUv + vec2(cos(a), sin(a)) * r * texel); float c = coc(s.a);
        if (s.a > dc) c = min(c, rc * 2.0);            /* 奥のぼけが、手前のくっきりした物に乗らないように */
        acc += vec4(s.rgb, 1.0) * smoothstep(r - 1.5, r + 1.5, c);
      }
      gl_FragColor = acc / 8.0;
    }`,
};
const MEET = {   /* 半分の細かさのぼけを、奥行きの近い隣だけから読んで、元の絵に合わせる。輪郭の外へにじまない */
  uniforms: { ...LENS(), tPack: { value: null }, tSoft: { value: null }, half2: { value: new THREE.Vector2() } }, vertexShader: VERT,
  fragmentShader: `uniform sampler2D tSoft, tPack; uniform vec2 half2;` + COC + `
    void main(){
      float dc = dist(vUv), rc = coc(dc); vec2 p = vUv * half2 - 0.5, b = floor(p), f = p - b; vec4 s = vec4(0.0); float w = 0.0;
      for (int i = 0; i < 4; i++) {
        vec2 g = vec2(float(i - i / 2 * 2), float(i / 2)), h = (clamp(b + g, vec2(0.0), half2 - 1.0) + 0.5) / half2; float d = texture2D(tPack, h).a;
        float k = mix(1.0 - f.x, f.x, g.x) * mix(1.0 - f.y, f.y, g.y) + 0.001; k *= 1.0 / (1e-3 + abs(d - dc) / dc + 0.15 * abs(coc(d) - rc)); s += texture2D(tSoft, h) * k; w += k;
      }
      s *= 8.0 / w; gl_FragColor = vec4((texture2D(tColor, vUv).rgb + s.rgb) / (1.0 + s.a), 1.0);
    }`,
};

/** にじみだけを作る（元の絵へは書き戻さない。FINAL で同じ量を足す）。書き戻すと、輪郭処理（MSAA）の面をもう一度まとめ直すことになって重い */
class Glow extends UnrealBloomPass {
  /** cap=にじみに入れる明るさの上限。灯りのすぐ後ろの壁のような極端に明るい所が、手前の人まで白く消すのを防ぐ */
  limit(cap) {
    const m = this.materialHighPassFilter;
    if (!m.uniforms.cap) { const src = m.fragmentShader, cut = src.replace(/(vec4 texel\s*=\s*texture2D\(\s*tDiffuse,\s*vUv\s*\);)/, '$1 texel.rgb *= min(1.0, cap / max(1e-4, max(texel.r, max(texel.g, texel.b))));'); m.uniforms.cap = { value: cap }; if (cut !== src) { m.fragmentShader = 'uniform float cap;\n' + cut; m.needsUpdate = true; } else console.warn('bloomMax: 差し込む所が見つからない'); }
    m.uniforms.cap.value = cap;
  }
  make(r, texture) {
    const q = this._fsQuad, clear = r.autoClear, a = r.getClearAlpha(); r.getClearColor(this._oldClearColor); r.autoClear = false; r.setClearColor(this.clearColor, 0);
    const pass = (m, to) => { q.material = m; r.setRenderTarget(to); r.clear(); q.render(r); };
    this.highPassUniforms.tDiffuse.value = texture; this.highPassUniforms.luminosityThreshold.value = this.threshold; pass(this.materialHighPassFilter, this.renderTargetBright);
    let from = this.renderTargetBright;
    for (let i = 0; i < this.nMips; i++) {
      const m = this.separableBlurMaterials[i], u = m.uniforms, H = this.renderTargetsHorizontal[i], V = this.renderTargetsVertical[i];
      u.colorTexture.value = from.texture; u.direction.value = UnrealBloomPass.BlurDirectionX; pass(m, H);
      u.colorTexture.value = H.texture; u.direction.value = UnrealBloomPass.BlurDirectionY; pass(m, V); from = V;
    }
    const c = this.compositeMaterial.uniforms; c.bloomStrength.value = this.strength; c.bloomRadius.value = this.radius; c.bloomTintColors.value = this.bloomTintColors; pass(this.compositeMaterial, this.renderTargetsHorizontal[0]);
    r.setClearColor(this._oldClearColor, a); r.autoClear = clear; return this.renderTargetsHorizontal[0].texture;
  }
}
const FINAL = {
  uniforms: {
    tColor: { value: null }, tGlow: { value: null }, glow: { value: 0 }, time: { value: 0 }, exposure: { value: 1 }, vignette: { value: 0.3 }, grain: { value: 0.03 }, aberration: { value: 0 },
    saturation: { value: 1 }, contrast: { value: 1 }, lift: { value: new THREE.Color(0, 0, 0) }, tint: { value: new THREE.Color(1, 1, 1) },
    fade: { value: 0 }, fadeColor: { value: new THREE.Color(0, 0, 0) }, bars: { value: 0 }, aspect: { value: 1.78 }, radial: { value: 0 }, texel: { value: new THREE.Vector2() }, sharp: { value: 0 }, tPrev: { value: null }, mixK: { value: 0 },
  },
  vertexShader: VERT,
  fragmentShader: `
    varying vec2 vUv; uniform sampler2D tColor, tGlow, tPrev; uniform float mixK, glow, time, exposure, vignette, grain, aberration, saturation, contrast, fade, bars, aspect, radial, sharp; uniform vec2 texel; uniform vec3 lift, tint, fadeColor;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    vec3 aces(vec3 v){   /* three.js の ACESFilmicToneMapping と同じ式 */
      const mat3 A = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777);
      const mat3 B = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602);
      v = A * (v / 0.6); v = (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.4329510) + 0.238081); return clamp(B * v, 0.0, 1.0); }
    vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
    vec4 px(vec2 u){ vec4 k = texture2D(tColor, u); if (glow > 0.5) k.rgb += texture2D(tGlow, u).rgb; return k; }
    void main(){
      vec2 q = vUv - 0.5; vec3 c;
      if (radial > 0.001) { c = vec3(0.0); /* 画素ごとに始まりをずらす。等間隔のままだと、像が段々に並んで見える */ float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); for (int i = 0; i < 14; i++) c += px(0.5 + q * (1.0 - radial * (float(i) + j) / 14.0)).rgb; c /= 14.0; }
      else c = px(vUv).rgb;
      if (sharp > 0.001 && radial <= 0.001) {   /* 画面より粗く描いたとき、引き伸ばしで眠くなるぶんだけ輪郭を立てる。隣より明るく・暗くはしすぎない */
        vec3 a = px(vUv + vec2(texel.x, 0.0)).rgb, b = px(vUv - vec2(texel.x, 0.0)).rgb, d = px(vUv + vec2(0.0, texel.y)).rgb, e = px(vUv - vec2(0.0, texel.y)).rgb;
        a /= 1.0 + a; b /= 1.0 + b; d /= 1.0 + d; e /= 1.0 + e; vec3 m = c / (1.0 + c), lo = min(m, min(min(a, b), min(d, e))), hi = max(m, max(max(a, b), max(d, e)));
        m = clamp(m + (m - (a + b + d + e) * 0.25) * sharp, lo * 0.94, min(hi * 1.05, vec3(0.985))); c = m / (1.0 - m); }
      if (aberration > 0.0001) { c.r = px(0.5 + q * (1.0 - aberration)).r; c.b = px(0.5 + q * (1.0 + aberration)).b; }
      c = srgb(aces(c * exposure * tint));
      c = (c - 0.5) * contrast + 0.5;
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(l), c, saturation) + lift * (1.0 - l);
      c *= 1.0 - vignette * smoothstep(0.25, 0.95, length(q * vec2(min(aspect, 1.9) / 1.35, 1.1)) * 1.25);
      c += (hash(vUv * 917.0 + fract(time) * 13.0) - 0.5) * grain;
      c = mix(c, fadeColor, fade);
      if (mixK > 0.001) c = mix(c, texture2D(tPrev, vUv).rgb, mixK);   /* 前の場面の最後の絵から、溶けるように移る */
      if (bars > 0.0005) c *= step(bars, vUv.y) * step(bars, 1.0 - vUv.y);
      gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
    }`,
};

const mat = (d) => new THREE.ShaderMaterial({ uniforms: THREE.UniformsUtils.clone(d.uniforms), vertexShader: d.vertexShader, fragmentShader: d.fragmentShader, depthTest: false, depthWrite: false, toneMapped: false });

/** 仕上げの既定値。シーンごとに必要な所だけ上書きする */
export const LOOK = { bloom: 0.35, bloomR: 0.6, bloomT: 1.0, bloomMax: 1e4, aperture: 0, focus: 6, exposure: 1, vignette: 0.3, grain: 0.025, aberration: 0, saturation: 1.05, contrast: 1.03, lift: [0, 0, 0], tint: [1, 1, 1], fade: 0, fadeColor: [0, 0, 0], bars: 0, radial: 0, mix: 0 };

export class Post {
  constructor(renderer, samples = 4, fine = 2) {   /* fine：画素の細かい画面での、輪郭の処理の倍数 */
    this.r = renderer; this.samples = samples; this.fine = fine;
    this.pack = mat(PACK); this.dof = mat(DOF); this.meet = mat(MEET); this.lens = [this.pack, this.dof, this.meet]; this.fin = mat(FINAL);
    this.qPack = new FullScreenQuad(this.pack); this.qDof = new FullScreenQuad(this.dof); this.qMeet = new FullScreenQuad(this.meet); this.qFin = new FullScreenQuad(this.fin);
    this.size = new THREE.Vector2();
  }
  #fit() {
    const s = this.r.getDrawingBufferSize(new THREE.Vector2());
    if (this.a && s.equals(this.size) && this.was === this.samples) return;
    this.size.copy(s); this.was = this.samples;
    this.a?.depthTexture.dispose(); this.a?.dispose(); this.b?.dispose(); this.c?.dispose(); this.e?.dispose();
    const w = Math.max(2, s.x), h = Math.max(2, s.y), o = { type: THREE.HalfFloatType, depthBuffer: false };
    /* 画素の細かい画面では、輪郭の処理は2倍で足りる */
    this.a = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: this.r.getPixelRatio() >= 1.4 ? Math.min(this.fine, this.samples) : this.samples, depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) });
    this.b = new THREE.WebGLRenderTarget(w, h, o); const w2 = Math.ceil(w / 2), h2 = Math.ceil(h / 2); const oh = { ...o, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }; this.e = new THREE.WebGLRenderTarget(w2, h2, oh); this.c = new THREE.WebGLRenderTarget(w2, h2, oh);   /* 半分の細かさ。e：色と奥行き、c：ぼけ */
    if (!this.bloom) this.bloom = new Glow(new THREE.Vector2(w, h), 0.4, 0.6, 1);
    this.bloom.setSize(w >> 1, h >> 1);   /* にじみは半分の細かさで足りる */
    for (const { uniforms: u } of this.lens) { u.texel.value.set(1 / w, 1 / h); u.maxR.value = Math.max(6, h / 64); } this.meet.uniforms.half2.value.set(w2, h2);
    this.fin.uniforms.aspect.value = w / h; this.fin.uniforms.texel.value.set(1 / w, 1 / h); this.fin.uniforms.sharp.value = Math.min(0.9, 0.12 + 1.1 * Math.max(0, 1 - this.r.getPixelRatio() / Math.min(2, devicePixelRatio)));
  }
  /** 描く先を用意して返す。まだ一度も描いていなくても、材質の準備（描く先ごとに違う）を先に済ませられる */
  ready() { this.#fit(); return this.a; }
  /** いま映っている絵を取っておく（場面が溶けて替わるときの、前の絵）。最後に描いた色とにじみが残っているので、仕上げだけをもう一度かければ済む */
  hold() {
    if (!this.a) return false; const r = this.r, f = this.fin.uniforms, { x: w, y: h } = this.size, t = r.getRenderTarget(), g = f.grain.value; if (!f.tColor.value) return false;
    if (!this.p || this.p.width !== w || this.p.height !== h) { this.p?.dispose(); this.p = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false }); }
    f.tPrev.value = null; f.mixK.value = 0; f.grain.value = 0; r.setRenderTarget(this.p); this.qFin.render(r); r.setRenderTarget(t); f.grain.value = g; f.tPrev.value = this.p.texture; return true;
  }
  /** 取っておいた絵を手放す */
  letGo() { this.fin.uniforms.tPrev.value = null; this.fin.uniforms.mixK.value = 0; this.p?.dispose(); this.p = null; }
  render(scene, camera, look = LOOK, time = 0) {
    this.#fit();
    const r = this.r, L = { ...LOOK, ...look };
    this.a.resolveDepthBuffer = L.aperture > 0.001;   /* 奥行きは、ピントをぼかす時だけ使う */
    r.setRenderTarget(this.a); if (!r.autoClear) r.clear(); r.render(scene, camera);   /* 消すのは render の中の1度だけ */
    let src = this.a, glow = null;
    if (L.aperture > 0.001) {
      for (const { uniforms: u } of this.lens) { u.tColor.value = this.a.texture; u.tDepth.value = this.a.depthTexture; u.near.value = camera.near; u.far.value = camera.far; u.focus.value = L.focus; u.aperture.value = L.aperture; }
      r.setRenderTarget(this.e); this.qPack.render(r); this.dof.uniforms.tPack.value = this.meet.uniforms.tPack.value = this.e.texture; r.setRenderTarget(this.c); this.qDof.render(r); this.meet.uniforms.tSoft.value = this.c.texture; r.setRenderTarget(this.b); this.qMeet.render(r); src = this.b;
    }
    if (L.bloom > 0.001) { this.bloom.strength = L.bloom * 0.5; this.bloom.radius = L.bloomR; this.bloom.threshold = L.bloomT; this.bloom.limit(L.bloomMax ?? 1e4);
      glow = this.bloom.make(r, src.texture); }
    const f = this.fin.uniforms; f.tColor.value = src.texture; f.tGlow.value = glow; f.glow.value = glow ? 1 : 0; f.time.value = time;
    for (const k of ['exposure', 'vignette', 'grain', 'aberration', 'saturation', 'contrast', 'fade', 'bars', 'radial']) f[k].value = L[k];
    f.mixK.value = f.tPrev.value ? L.mix : 0; f.lift.value.fromArray(L.lift); f.tint.value.fromArray(L.tint); f.fadeColor.value.fromArray(L.fadeColor);
    r.setRenderTarget(null); this.qFin.render(r);
  }
}
