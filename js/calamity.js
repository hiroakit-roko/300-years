// Tile units, +Y up. The caller owns the transform of the ground anchor.
import * as THREE from 'three';
import { HI, organic, organicBands, crease, crafted, detail, roundRings } from './detail.js';
import { bevelBox } from './fine.js';
import { refineCalamity, softMaterial, softParts, dryParts, wetParts, fireParts } from './storm.js';

export const CALAMITIES = {
  tornado: { name:'竜巻' }, meteor: { name:'隕石' }, crater: { name:'クレーター' },
  fissure: { name:'地割れ' }, miasma: { name:'疫病' }, flood: { name:'洪水' },
  drought: { name:'干ばつ' }, blizzard: { name:'吹雪' },
};

/* スマホでも細かい形（分割は半分）で作るもの。何十マスも並ぶ洪水・干ばつは軽い形のまま */
const LITE = new Set(['tornado','meteor','crater','fissure','miasma','blizzard']);
const builders = { tornado, meteor, crater, fissure, miasma, flood, drought, blizzard };
// Upper bounds across the animation, rounded up to the next hundredth.
const heights = { tornado:4.5, meteor:5.3, crater:.84, fissure:.5, miasma:1.34,
  flood:.36, drought:.23, blizzard:3.89 };

export function calamityHeight(id) {
  return Object.hasOwn(heights,id) ? heights[id] : 0;
}

const cache = new Map();
const {sin,cos,PI} = Math, tau = 2*PI, sides = [-1,1];
const oak = 0x643623, wood = 0xb76b36, straw = 0xffcf68, iron = 0x383342;
const solid = detail(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.89,side:THREE.DoubleSide}),{scale:.004,type:13});
const mist = new THREE.MeshBasicMaterial({
  vertexColors:true, transparent:true, depthWrite:false, side:THREE.DoubleSide,
  forceSinglePass:true,
});
const glow = mist.clone();
glow.blending = THREE.AdditiveBlending;
// 細かい形に使う材質。土・水は光を受け、煙・炎はふちが溶ける。
const soft = softMaterial(false,1.5,.14), softFire = softMaterial(true,1);
const dry = new THREE.MeshStandardMaterial({vertexColors:true,roughness:.95,side:THREE.DoubleSide,transparent:true});
const wet = new THREE.MeshStandardMaterial({vertexColors:true,roughness:.22,metalness:.05,side:THREE.DoubleSide,transparent:true});
const plain = new THREE.MeshStandardMaterial({vertexColors:true,roughness:.88,side:THREE.DoubleSide});
function fineMaterial(id,name,material) {
  if (id==='flood' && name==='water') return edgeWet;
  if (id==='drought' && name==='earth') return edgeDry;
  const has = list => list[id]?.includes(name);
  return has(softParts) ? soft : has(fireParts) ? softFire : has(dryParts) ? dry : has(wetParts) ? wet : material===solid ? plain : material;
}

/* 洪水と干ばつの縁。マスごとの濃さを1枚の小さな絵（1マス = 1点）に持ち、縁を地形らしく崩す。
   水は縁で地面へ下がり、土の色は広い範囲でゆるやかに変わる（同じ模様の繰り返しを目立たなくする） */
export const edgeMask = { uMask: { value: null }, uMaskAt: { value: new THREE.Vector4(0,0,1,1) }, uMaskOn: { value: 0 }, uFlow: { value: 0 } };
const NOISE = `
uniform sampler2D uMask; uniform vec4 uMaskAt; uniform float uMaskOn, uFlow;
float eH(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
float eN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(eH(i),eH(i+vec2(1,0)),f.x), mix(eH(i+vec2(0,1)),eH(i+vec2(1,1)),f.x), f.y); }
float eT(vec2 w){ vec4 t = texture2D(uMask, (w-uMaskAt.xy)/uMaskAt.zw); return CH; }
float eM(vec2 w, float n){ float a = eT(w); vec2 b = w+(vec2(eN(w*.8+3.),eN(w*.8+31.))-.5)*1.5;
  return mix(1., smoothstep(.5,.6,a)*smoothstep(.5,.72,min(eT(b),mix(a,1.,.35))+n*.5*(1.-a)), uMaskOn); }
`;
function masked(base,water) {
  const m = base.clone(), noise = NOISE.replaceAll('CH',water ? 't.r' : 't.g');
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms,edgeMask);
    sh.vertexShader = 'varying vec2 vEw;\n'+noise+sh.vertexShader.replace('#include <project_vertex>',
      `vEw = (modelMatrix*vec4(transformed,1.)).xz;\n${water ? 'transformed.y -= .2*(1.-eM(vEw,0.));\n' : ''}#include <project_vertex>`);
    sh.fragmentShader = 'varying vec2 vEw;\n'+noise+sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float eR = eN(vEw*2.3)*.6+eN(vEw*6.1)*.28+eN(vEw*15.)*.12, eA = eM(vEw,(eR-.5)*.9);
      diffuseColor.rgb *= .86+.28*(eN(vEw*.9+7.)*.6+eN(vEw*2.1)*.4);
      ${water ? `{ vec2 q = vec2(vEw.x*.8+vEw.y*.6, vEw.y*.8-vEw.x*.6); q += .55*(vec2(eN(vEw*1.3+uFlow*.12),eN(vEw*1.3+19.-uFlow*.1))-.5);
        vec2 f = vec2(q.x*1.1-uFlow*.32, q.y*3.); float a = eN(f)*.55+eN(f*2.3+5.)*.3+eN(f*5.1-uFlow*.2)*.15, b = eN(vEw*.55+3.)*.6+eN(vEw*1.7-uFlow*.05)*.4;
        vec3 c = mix(vec3(.055,.125,.135), vec3(.21,.165,.095), smoothstep(.3,.75,b)); c *= .72+.62*a;   /* 青緑の深みと、土で濁った筋 */
        float foam = (1.-smoothstep(.0,.035,abs(a-.56)))*smoothstep(.42,.7,eN(vEw*1.9+uFlow*.08))*(.35+.65*eN(q*17.));
        diffuseColor.rgb = mix(c, vec3(.72,.76,.68), foam*.75); }
      ` : ''}${water ? 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.82,.86,.76), .6*eA*(1.-smoothstep(.45,1.,eA)));' : 'diffuseColor.rgb *= mix(.72,1.,eA);'}
      diffuseColor.a *= eA;`);
  };
  m.customProgramCacheKey = () => 'edge'+(water ? 'w' : 'd');
  return m;
}
const edgeWet = masked(HI ? wet : mist,true), edgeDry = masked(HI ? dry : mist,false);

// Only materials whose opacity changes need a private copy.
function fade(node) {
  const old = node.material, m = old.clone();
  m.onBeforeCompile = old.onBeforeCompile;
  m.customProgramCacheKey = old.customProgramCacheKey;
  return node.material = m;
}

function ring(x,y,z,r,n,d=r,angle=0) {
  return Array.from({length:n},(_,i) => {
    const a = angle+tau*i/n;
    return [x+r*sin(a),y,z+d*cos(a)];
  });
}

function polar(a,y,r) {
  return [r*sin(a),y,r*cos(a)];
}

// One flat-shaded buffer per moving part. A point can include a second XYZ
// for a morph target, so even the deforming tiles share immutable geometry.
class Part {
  positions = [];
  target = [];
  colors = [];
  color = new THREE.Color();

  face(c,points,alpha=1) {
    const {r,g,b} = this.color.setHex(c);
    for (let i=2; i<points.length; i++) {
      for (const j of [0,i-1,i]) {
        const v = points[j];
        this.positions.push(v[0],v[1],v[2]);
        if (v.length===6) this.target.push(v[3],v[4],v[5]);
        this.colors.push(r,g,b,Array.isArray(alpha) ? alpha[j] : alpha);
      }
    }
  }

  join(c,a,b,lo=1,hi=lo) {
    for (let i=0; i<a.length; i++) {
      const j = (i+1)%a.length, tint = typeof c==='function' ? c(i) : c;
      if (b.length===1) this.face(tint,[a[i],a[j],b[0]],[lo,lo,hi]);
      else this.face(tint,[a[i],a[j],b[j],b[i]],[lo,lo,hi,hi]);
    }
  }

  box(c,x,y,z,w,h,d,rx=0,ry=0,rz=0) {
    if(HI && bevelBox(this,c,x,y,z,w,h,d,rx,ry,rz,(q,v)=>this.face(q,v))) return;
    const rot = new THREE.Euler(rx,ry,rz), v = new THREE.Vector3();
    const [a,b] = sides.map(s => [[1,1],[1,-1],[-1,-1],[-1,1]].map(([u,t]) => {
      v.set(u*w/2,s*h/2,t*d/2).applyEuler(rot);
      return [x+v.x,y+v.y,z+v.z];
    }));
    this.join(c,a,b);
    this.face(c,a.reverse());
    this.face(c,b);
  }

  puff(c,x,y,z,w,h,d,alpha=1,n=6) {
    const mid = ring(x,y,z,w,n,d,x+z);
    this.join(c,mid,[[x+w*.13,y+h,z]],alpha,alpha*.35);
    this.join(c,mid.reverse(),[[x,y-h,z]],alpha,alpha*.25);
  }

  finish(round = true) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.positions,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(this.colors,4));
    // crease は 0.1 単位で頂点をまとめるので、1マス=1 のままでは粗すぎる
    g.scale(1000,1000,1000);
    crease(g,48,round && !this.target.length);   // 煙や雲は輪郭がぼけるので割らない
    g.scale(.001,.001,.001);
    if (this.target.length) g.morphAttributes.position = [new THREE.Float32BufferAttribute(this.target,3)];
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }
}

// Object3D.copy drops functions in userData. Rebind against the new meshes
// on every clone, including tiles cloned by the renderer.
class Calamity extends THREE.Group {
  copy(source,recursive=true) {
    super.copy(source,recursive);
    this.bind = source.bind;
    if (recursive && this.bind) {
      const rig = {};
      for (const node of this.children) rig[node.name] = node;
      this.userData.animate = this.bind(rig);
    }
    return this;
  }
}

export function createCalamity(id) {
  if (!Object.hasOwn(builders,id)) return new THREE.Group();
  if (!cache.has(id)) {
    const model = new Calamity(), parts = [];
    function part(name,material=solid) {
      const shape = new Part();
      parts.push({name,material,shape});
      return shape;
    }
    model.bind = builders[id](part);
    if (HI || LITE.has(id)) {
      refineCalamity(id,name => parts.find(p => p.name===name).shape,clayCell);
      for (const p of parts) p.material = fineMaterial(id,p.name,p.material);
    } else for (const p of parts) if (p.name==='water' || p.name==='earth') p.material = fineMaterial(id,p.name,p.material);
    for (const {name,material,shape} of parts) {
      const mesh = new THREE.Mesh(shape.finish(!/coil|dust|tail|smoke|fog|vapour|cloud|drift|snow|water/.test(name)),material);
      mesh.name = name;
      model.add(mesh);
    }
    cache.set(id,model);
  }
  const group = cache.get(id).clone();
  group.userData.animate(0,1);
  return group;
}

// Tapered wind streaks curling up from the ground.
function swirl(p,c,r,y,h,alpha,count) {
  for (let i=0; i<count; i++) {
    const a = i*2.4, b = r*(.57+.4*sin(i*4.1)**2);
    let prev;
    for (let j=0; j<=6; j++) {
      const u = j/6, angle = a+u*1.75, radius = b*(1-.18*u);
      const lift = y+h*(.2+.54*u+.14*sin(i));
      const next = [polar(angle,lift,radius),polar(angle,lift+h*.26*sin(PI*u)+.002,radius*.94)];
      if (j) p.face(c,[...prev,next[1],next[0]],alpha);
      prev = next;
    }
  }
}

function tornado(part) {
  const radii = [.175,.23,.305,.4,.52,.67,.86,1.1];
  const shades = [0x6e5d55,0x877566,0xafa094,0x978f86,0x797574,0x58555a];
  for (let k=0; k<7; k++) {
    const p = part('coil'+k,mist), r = radii[k], R = radii[k+1];
    const row = (y,w,turn) => ring(0,y,0,w,16,w,turn).map(([x,h,z],i) => {
      const f = 1+.045*sin(i*PI/2+k);
      return [x*f,h+(k || y ? .055*sin(i*PI/4+k) : 0),z*f];
    });
    const foot = row(k ? -.1 : 0,r*.94,0);
    const lip = row(.49,R*1.04,.63), top = row(.7,R*.96,.94);
    p.join(i => shades[(i+2*k)%6],foot,lip,k ? .15 : .68,.92);
    p.join(0xb4aba3,lip,top,.78,.24);
    // Long, inclined highlights make the spin visible even from above.
    for (let i=0; i<4; i++) {
      const a = i*PI/2;
      for (let j=0; j<6; j++) {
        const edge = u => {
          const w = (r+(R-r)*u)*1.08, h = .08+.44*u+.05*sin(i*3);
          return [polar(a+u*2,h,w),polar(a+u*2,h+.075*sin(PI*u)+.005,w+.02)];
        };
        const a0 = edge(j/6), a1 = edge((j+1)/6);
        p.face(i%2 ? 0xe0d6c6 : 0x413e45,[...a0,a1[1],a1[0]],.68);
      }
    }
    if (k===6) {
      const eye = ring(0,.53,0,.49,16);
      p.join(0xbcb6ae,top,eye,.55,.85);
      p.join(0x463f42,eye,[[0,-.15,0]],.82,.95);
    }
  }

  const dust = part('dust',mist);
  swirl(dust,0xe2c69e,1.22,.01,.36,.7,11);
  for (let i=0; i<15; i++) {
    const a = 2.4*i, r = .4+.31*sin(3*i)**2;
    dust.puff(i%2 ? 0xccad87 : 0x937661,r*sin(a),.17,r*cos(a),.34,.16,.29,.35);
  }

  const debris = part('debris');
  for (let i=0; i<35; i++) {
    const y = .39+3.45*((i*17)%35)/35, a = 2.4*i, r = .48+.22*y+.32*sin(i*7)**2;
    const x = r*sin(a), z = r*cos(a);
    if (i%3===0) debris.box(i%2 ? wood : oak,x,y,z,.34,.048,.09,i,a,.46*sin(i+1));
    if (i%3===1) debris.puff(iron,x,y,z,.085,.067,.072,1,5);
    if (i%3===2) {
      for (let j=-1; j<=1; j++)
        debris.box(j ? straw : wood,x+.034*j,y,z,.036,.17,.035,a,.4,j*.23);
    }
  }
  // A broken cart wheel, tilted so its spokes show in a high camera.
  const wheel = (r,d) => ring(0,0,0,r,12).map(([x,,z]) => [1.04+x,1.65-z*.8+d*.6,z*.6+d*.8]);
  const outside = wheel(.18,.025), inside = wheel(.143,.025);
  debris.join(oak,wheel(.18,-.025),outside);
  debris.join(wood,outside,inside);
  for (let i=0; i<3; i++) {
    const a = PI*i/3;
    debris.box(wood,1.04,1.65,0,.31,.029,.035,-.64,0,a);
  }
  debris.box(iron,1.04,1.65,0,.068,.068,.09,-.64);

  return r => {
    const coils = Array.from({length:7},(_,i) => r['coil'+i]);
    const haze = fade(r.dust);
    for (const coil of coils) coil.material = haze;
    return (t,power=1) => {
      haze.opacity = power;
      const w = .34+.66*power, h = .6+.4*power;
      for (let i=0; i<7; i++) {
        const node = coils[i], a = 2*t-i*.68;
        node.rotation.y = t*(4.4-i*.41)+i;
        node.position.set(.043*i*sin(a)*w,.624*i*h,.031*i*cos(a)*w);
        node.scale.set(w,h,w);
      }
      r.dust.rotation.y = 2.8*t;
      r.dust.scale.setScalar(w);
      r.debris.rotation.y = 2.33*t;
      r.debris.position.y = .14*sin(t*3.6)*power;
      r.debris.scale.setScalar(power);
      r.debris.visible = power>0;
    };
  };
}

function meteor(part) {
  const rock = part('rock'), flame = part('flame',glow), tail = part('tail',mist);
  const sparks = part('sparks',glow);
  const stone = (y,w) => ring(0,y,0,w,9,w,y*2).map(([x,h,z],i) =>
    [x*(1+.14*sin(7*i)),h+.027*sin(4*i),z*(1+.12*cos(i*5))]);
  const low = stone(.11,.156), mid = stone(.245,.223), high = stone(.4,.15);
  rock.join(iron,low.slice().reverse(),[[0,.038,0]]);
  rock.join(i => i%3 ? 0x2c2022 : 0x59322c,low,mid);
  rock.join(i => i%4 ? 0x45232a : 0xd34713,mid,high);
  rock.join(0x2c2022,high,[[.04,.46,0]]);

  const belly = ring(0,.26,0,.31,12), neck = ring(0,.63,0,.27,12);
  // Keep the dark facets visible through the leading edge of the fire.
  flame.join(0xff9828,belly.slice().reverse(),[[0,0,0]],.14,.46);
  flame.join(0xff8c13,belly,neck,.09,.48);
  flame.join(0xffef77,neck,[[.05,2.34,0]],1,0);
  for (let i=0; i<12; i++) {
    const a = tau*i/12, y = .33+.11*sin(7*i);
    flame.face(i%2 ? 0xff6310 : 0xffd52a,[polar(a,y,.31),polar(a-.4,.67,.36),
      polar(a+.34,1.1+.95*sin(i)**2,.24),polar(a+.42,.55,.34)],[.04,.95,.04,.6]);
    if (i%2) flame.face(0xffb01d,[polar(a,.07,.17),polar(a+.37,.37,.3),
      polar(a+.15,.47,.3)],[.08,.87,.25]);
  }
  const rows = [[.42,.18],[.9,.33],[1.65,.26],[2.6,.19],[3.6,.135],[4.58,.086],[5.3,0]];
  const colors = [0xffcc39,0xff7615,0xc3431e,0x633f3b,0x47404a,0x625965];
  const alpha = [.27,.98,.92,.8,.62,.4,0];
  let prev;
  for (let i=0; i<rows.length; i++) {
    const [y,w] = rows[i], row = w ? ring(.045*sin(i*3),y,.04*cos(i*5),w,9,w,.3*i) : [[0,y,0]];
    if (i) tail.join(colors[i-1],prev,row,alpha[i-1],alpha[i]);
    prev = row;
  }
  for (let i=0; i<13; i++) {
    const y = 1.5+i*.27, w = .24-.012*i;
    tail.puff(i<4 ? 0xe55a17 : 0x504857,.13*sin(i*4),y,.11*cos(i*4),w,.41,w,.46-.028*i);
  }
  for (let i=0; i<39; i++) {
    const a = i*2.4, y = .3+(i*1.73)%3.5, w = .32+.21*sin(i)**2;
    sparks.face(i%3 ? 0xff9b29 : 0xfff699,[polar(a-.052,y,w),polar(a+.052,y,w),
      polar(a+.16,y+.1+.3*cos(i)**2,w+.037)],[1,1,0]);
  }
  return r => t => {
    r.rock.rotation.y = 4*t;
    r.flame.rotation.y = 6*t;
    r.flame.scale.y = 1+.09*sin(t*22);
    r.tail.rotation.y = -1.7*t;
    r.sparks.rotation.y = 2.3*t;
    r.sparks.scale.y = 1+.18*sin(t*9);
  };
}

function crater(part) {
  const pit = part('pit'), embers = part('embers',glow), smoke = part('smoke',mist);
  const rim = (y,w,rough) => ring(0,y,0,w,24).map(([x,h,z],i) => {
    const k = 1+.09*sin(i*4.2);
    return [x*k,h+rough*sin(i*2.4),z*k];
  });
  const edge = rim(.009,.79,0), crest = rim(.146,.61,.052), inner = rim(.027,.423,0);
  pit.join(i => i%3 ? 0x41343a : 0x594449,edge,crest);
  pit.join(i => i%3 ? 0x271f28 : 0x36252b,crest,inner);
  pit.join(0x201820,inner,[[0,.019,0]]);
  for (let i=0; i<37; i++) {
    const a = i*2.4, big = i<17, w = big ? .091+.04*sin(i) : .035+.018*cos(i);
    const r = big ? .608 : .78+.14*sin(i*7);
    pit.puff(i%3 ? 0x493940 : 0x706064,r*sin(a),big ? .134 : w,r*cos(a),w*1.19,w,w,1,5);
  }
  // Each spoke forks between two black plates of the impact floor.
  embers.join(0xff3609,ring(0,.033,0,.52,16),[[0,.034,0]],0,.85);
  for (let i=0; i<8; i++) {
    const a = i*tau/8, bend = a+.28*sin(i*5);
    const b = polar(bend,.039,.19), c = polar(a-.17,.04,.32);
    embers.face(0xffcf4b,[[0,.039,0],polar(bend-.17,.039,.2),b]);
    embers.face(0xff7519,[b,polar(bend-.17,.039,.2),polar(a-.24,.04,.32),c]);
    embers.face(0xff590a,[c,polar(a-.24,.04,.32),polar(a+.03,.041,.44)]);
    if (i%2) embers.face(0xff9019,[b,polar(bend-.14,.039,.18),polar(a+.45,.04,.39)]);
  }
  for (let i=0; i<3; i++) {
    for (let j=0; j<5; j++) {
      const a = i*2.1, w = .05+j*.018;
      smoke.puff(0x867880,.23*sin(a)+.04*sin(j*2)+.037*j,.12+.14*j-.018*i,
        .23*cos(a)+.042*cos(j*2),w,j ? .12 : .08,w,.52-j*.09);
    }
  }
  return r => {
    const fire = fade(r.embers), ash = fade(r.smoke);
    return (t,heat=1) => {
      fire.opacity = heat*(.86+.1*sin(t*6)+.04*cos(t*17));
      ash.opacity = heat;
      r.smoke.rotation.y = .46*t;
      r.smoke.scale.y = .95+.1*sin(t*3);
    };
  };
}

function fissure(part) {
  const crack = part('crack',mist), dust = part('dust',mist);
  // Each bank collapses to the same crooked centre line. Third value is
  // half the width, measured across the local X or Z axis.
  function split(path,alongX) {
    const point = (i,d,h) => {
      const [u,v] = path[i];
      return alongX ? [u,h,v+d,u,.009,v] : [v+d,h,u,v,.009,u];
    };
    for (let i=1; i<path.length; i++) {
      const a = path[i-1][2], b = path[i][2];
      const gap = [point(i-1,-a,.012),point(i,-b,.012)];
      if (b) gap.push(point(i,b,.012));
      if (a) gap.push(point(i-1,a,.012));
      crack.face(0x100e16,gap);
      for (const s of sides) {
        const w = Math.max(a,b), h = w*(.9+.36*sin(5*i+s));
        const p = point(i-1,s*a,.012), q = point(i,s*b,.012);
        const l = point(i-1,s*(a+.015),h), m = point(i,s*(b+.016),h*1.47);
        crack.face(s>0 ? 0x54332a : 0x37252a,[p,q,m,l]);
        crack.face((i+s*2)%3 ? 0xa57448 : 0xcf9960,
          [l,m,point(i,s*(b+1.35*w),.011),point(i-1,s*(a+2.1*w),.011)]);
        crack.face(0x795036,[m,q,point(i,s*(b+1.35*w),.011)]);
      }
    }
  }
  split([[-1.5,.06,0],[-1.23,-.09,.027],[-1.07,-.04,.041],[-.83,-.135,.066],
    [-.64,.024,.074],[-.36,-.036,.069],[-.24,.12,.09],[.08,-.04,.083],
    [.31,.038,.08],[.48,-.104,.058],[.77,.031,.066],[1.03,-.018,.037],
    [1.22,.112,.03],[1.5,.014,0]],true);
  split([[-.12,-.83,.041],[-.31,-.74,.036],[-.42,-.82,.019],[-.61,-.65,0]],false);
  split([[.11,-.24,.05],[.29,-.11,.038],[.38,-.18,.027],[.6,.12,0]],false);
  split([[-.09,.48,.046],[-.27,.43,.034],[-.43,.67,.022],[-.59,.69,0]],false);
  split([[.03,.77,.03],[.2,.86,.021],[.29,.81,.015],[.47,1.06,0]],false);
  for (let i=0; i<20; i++) {
    const h = .08+.075*sin(i*2.2)**2;
    dust.puff(i%2 ? 0xeac294 : 0xa9896b,(i-9.5)*.14,h,.16*sin(i*4),.14,h,.14,.61,5);
  }
  return r => {
    const cloud = fade(r.dust);
    let last = 1, burst = -Infinity;
    return (t,open=1) => {
      if (open>last) burst = t;
      last = open;
      const age = THREE.MathUtils.clamp((t-burst)*2,0,1);
      r.crack.visible = open>0;
      r.crack.morphTargetInfluences[0] = 1-open;
      r.dust.visible = age<1 && open>0;
      cloud.opacity = (1-age)*Math.min(1,open*5);
      r.dust.position.y = .19*age;
      r.dust.scale.z = 1+age;
    };
  };
}

function miasma(part) {
  const fog = part('fog',mist), vapour = part('vapour',mist);
  const stake = part('stake'), crows = part('crows');
  const low = ring(0,.025,0,.68,13), high = ring(0,.41,0,.58,13);
  fog.join(i => i%2 ? 0x819527 : 0x96b529,low,high,.24,.54);
  fog.join(0xc3da32,high,[[0,.88,0]],.54,.14);
  for (let i=0; i<11; i++) {
    const a = i*tau/11, h = .18+.12*cos(i*7)**2;
    vapour.puff(i%2 ? 0xd8eb48 : 0xa1cc28,.46*sin(a),h,.46*cos(a),.25,h,.22,.46);
  }
  swirl(vapour,0xe1f752,.72,.04,.55,.66,6);
  // Split timber with a red binding and two uneven arms.
  stake.box(oak,.425,.318,.435,.069,.63,.061,.02,0,-.09);
  stake.box(wood,.439,.45,.47,.336,.079,.04,0,-.1,.13);
  stake.box(0xbc2721,.44,.45,.47,.072,.105,.06,0,-.1,-.06);
  stake.box(straw,.44,.45,.504,.044,.013,.013,0,0,-.35);

  // One orbit for the flock. Local +X is the direction of flight.
  for (let i=0; i<3; i++) {
    const a = 2.12*i, radius = .52+.067*i, y = 1.13+.058*i;
    const at = (x,h,z) => [cos(a)*x+sin(a)*(radius+z),y+h,cos(a)*(radius+z)-sin(a)*x];
    const black = 0x11101b;
    const [x,h,z] = at(0,0,0);
    crows.box(black,x,h,z,.121,.055,.057,0,a,0);
    crows.face(black,[at(-.04,0,0),at(-.136,.017,.05),at(-.136,.017,-.05)]);
    crows.face(iron,[at(.05,.027,-.022),at(.112,.009,0),at(.05,.027,.022)]);
    for (const s of sides) {
      const lift = .065*cos(2*i)+.025*s;
      const elbow = at(.03,.044,s*.097), back = at(-.065,.035,s*.091);
      crows.face(black,[at(.045,.01,0),elbow,back,at(-.047,0,0)]);
      crows.face(0x201d30,[elbow,at(-.064,lift,s*.205),back]);
      crows.face(black,[elbow,at(-.096,lift-.014,s*.172),back]);
    }
  }
  return r => {
    const haze = fade(r.fog);
    r.vapour.material = haze;
    return (t,k=1) => {
      haze.opacity = (HI ? .3 : .42)*k;   /* 中の家が透けて見える濃さ */
      r.fog.rotation.y = .45*t;
      r.fog.scale.y = .92+.08*sin(t*2);
      r.vapour.rotation.y = -.68*t;
      r.vapour.scale.y = 1+.14*cos(t*2.5);
      r.crows.rotation.y = t*1.72;
      r.crows.position.y = .047*sin(t*4);
      r.crows.scale.setScalar(k);
      r.stake.scale.setScalar(k);
      r.stake.visible = r.crows.visible = k>0;
    };
  };
}

function flood(part) {
  const water = part('water',mist), flotsam = part('flotsam');
  // Pin all four edges to the mean level to meet neighbouring tiles.
  const vertex = (i,j) => {
    const x = i/4-.5, z = j/4-.5;
    const y = i*j*(4-i)*(4-j) ? .014*sin(4*i+2*j) : 0;
    return [x,y,z,x,-y,z];
  };
  for (let i=0; i<4; i++) for (let j=0; j<4; j++) {
    const a = vertex(i,j), b = vertex(i+1,j), c = vertex(i+1,j+1), d = vertex(i,j+1);
    water.face((i+j)%3 ? 0x537985 : 0x776e59,[a,d,c],.79);
    water.face((i+2*j)%3 ? 0x659097 : 0x6e817c,[a,c,b],.79);
  }
  for (let i=0; i<4; i++) {
    const a = i*PI/2;
    const edge = (u,v) => {
      const x = u*cos(a)+v*sin(a), z = v*cos(a)-u*sin(a);
      return [x,.006,z,x,.012,z];
    };
    for (const u of [-.38,.09]) {
      water.face(0xe9ebcb,[edge(u,.489),edge(u+.21,.498),edge(u+.27,.483),edge(u+.06,.46)],.87);
    }
  }
  const hoops = [[0,.079],[.026,.086],[.043,.087],[.092,.083],[.11,.08],[.125,.076]];
  const rings = hoops.map(([y,w]) => ring(-.22,y,.17,w,6));
  for (let i=1; i<rings.length; i++) flotsam.join(i%2 ? wood : iron,rings[i-1],rings[i]);
  flotsam.face(0xe4a968,rings.at(-1));
  flotsam.box(oak,.163,.018,-.154,.43,.034,.092,0,-.63,0);
  for (let i=0; i<5; i++) {
    const x = .22+i*.023;
    flotsam.face(i%2 ? straw : 0xd79342,[[x,.018,.27],[x+.02,.019,.28],[x+.08+i*.014,.016,.15]]);
  }
  return r => (t,level=1) => {
    const wave = sin(t*2.7);
    r.water.visible = r.flotsam.visible = level>0;
    r.water.position.y = .22*level;
    r.water.scale.y = level;
    r.water.morphTargetInfluences[0] = .5+.5*wave;
    r.flotsam.scale.setScalar(level);
    r.flotsam.position.y = level*(.22+.008*wave);
    r.flotsam.rotation.y = .061*sin(1.7*t);
  };
}

// The seeds together with their copies on the eight neighbouring tiles.
function around(seeds) {
  const out = [...seeds];
  for (const i of [-1,0,1]) for (const j of [-1,0,1]) if (i || j) for (const [x,z] of seeds) out.push([x+i,z+j]);
  return out;
}

// Clip a tile to the perpendicular bisectors of the other seed points.
function clayCell(tile,seed,seeds) {
  const [x,z] = seed;
  let cell = tile;
  for (const other of seeds) {
    if (seed===other) continue;
    const [u,v] = other, next = [];
    const distance = ([a,b]) => (a-(x+u)/2)*(u-x)+(b-(z+v)/2)*(v-z);
    for (let i=0; i<cell.length; i++) {
      const a = cell[i], b = cell[(i+1)%cell.length], da = distance(a), db = distance(b);
      if (da<=0) next.push(a);
      if ((da<=0)!==(db<=0)) {
        const t = da/(da-db);
        next.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])]);
      }
    }
    cell = next;
  }
  return cell.map(([u,v]) => [u*.92+x*.08,.014,v*.92+z*.08]);
}

function drought(part) {
  const p = part('earth',mist);
  if (HI) part('bones',mist);   // 頭骨と枯れ木。置くマスを選べるように分ける
  const tile = [[-.5,.5],[.5,.5],[.5,-.5],[-.5,-.5]], wide = tile.map(q => q.map(v => v*2.4));
  const clay = [0xe6b578,0xedc48b,0xdca967,0xf4cf92,0xe1b77e];
  p.face(0x72462f,tile.map(([x,z]) => [x,.01,z]));
  const seeds = Array.from({length:17},(_,i) =>
    [((i*.618+.09+.07*sin(i*5.3)+1)%1)-.5,((i*.277+.13+.07*sin(i*8.7+2)+1)%1)-.5]);
  const all = around(seeds);   // 隣のマスの種まで見て、ひびをマスの境でつなげる
  seeds.forEach((seed,i) => p.face(clay[i%5],clayCell(wide,seed,all)));

  for (const s of sides) {
    const x = .32*s, z = -.18+.126*s;
    const base = [x,.015,z], knee = [x-.033,.14,z+.018], tip = [x+s*.027,.23,z];
    const strip = (a,b,w) => p.face(0x864a22,[a,[a[0]+w,a[1],a[2]+.009],
      [b[0]+w*.72,b[1],b[2]+.006],b]);
    strip(base,knee,.023);
    strip(knee,tip,.018);
    for (const j of sides) {
      const elbow = [x+.074*j,.173,z+.041*j];
      strip(knee,elbow,.014);
      p.face(0xa96728,[elbow,[elbow[0]+.023,elbow[1],elbow[2]],[x+.108*j,.092,z+.095*j]]);
    }
  }

  // A cow skull with hooked horns, deep sockets and a long nasal bone.
  const bone = 0xfff3c9, shade = 0xc39969, hole = 0x452c28;
  const front = [0,.088,.12], nose = [0,.051,.34];
  for (const s of sides) {
    const a = [s*.083,.078,.116], b = [s*.091,.073,.203], c = [s*.036,.044,.343];
    p.face(shade,[a,b,[s*.093,.018,.206],[s*.085,.018,.117]]);
    p.face(shade,[b,c,[s*.036,.018,.343],[s*.093,.018,.206]]);
    p.face(bone,[front,a,b]);
    p.face(bone,[front,b,c,nose]);
    p.face(hole,[[s*.028,.091,.164],[s*.068,.087,.143],[s*.075,.084,.194],[s*.046,.082,.219]]);
    p.face(hole,[[s*.016,.065,.286],[s*.029,.057,.329],[s*.009,.058,.33]]);
    const horn = [s*.17,.075,.116];
    p.face(shade,[a,[s*.074,.063,.166],horn]);
    p.face(bone,[a,horn,[s*.164,.105,.083],[s*.052,.092,.104]]);
    p.face(bone,[horn,[s*.164,.105,.083],[s*.192,.135,.009]]);
  }
  return r => {
    const surface = fade(r.earth), dead = r.bones && fade(r.bones);
    return (t,k=1) => {
      surface.opacity = k; if (dead) dead.opacity = k;
      r.earth.visible = k>0;
      if (r.bones) r.bones.visible = k>0;
    };
  };
}

function blizzard(part) {
  const cloud = part('cloud',mist), drift = part('drift',mist);
  // A continuous dark underside, with a scalloped, snow-lit crown.
  const rim = ring(0,3.13,0,2.15,15,1.97);
  cloud.join(0x293449,rim.slice().reverse(),[[0,2.76,0]],.9,1);
  cloud.join(0x637993,rim,[[0,3.84,0]],.92,1);
  for (let i=0; i<14; i++) {
    const a = tau*i/14, d = 1.71+.13*sin(i*7), y = 3.15+.12*cos(i*4);
    const x = d*sin(a), z = d*cos(a), w = .75+.11*cos(i*5);
    const waist = ring(x,y,z,w,8,w*.94,a);
    const top = ring(x,y+.31,z,w*.68,8,w*.65,a+.26);
    cloud.join(0x34425d,waist.slice().reverse(),[[x,y-.42,z]],.9,.64);
    cloud.join(i%2 ? 0x596983 : 0x485b78,waist,top,.93,.95);
    cloud.join(0x879aae,top,[[x,y+.48+.08*sin(i*2),z]],.95,.9);
  }
  for (let i=0; i<5; i++) {
    const a = tau*i/5, x = .69*sin(a), z = .69*cos(a);
    const base = ring(x,3.38,z,.93,9), cap = ring(x,3.66,z,.63,9);
    cloud.join(i%2 ? 0x647895 : 0x758ca8,base,cap,.83,.96);
    cloud.join(0x9dafbe,cap,[[x,3.84,z]],.96,.96);
  }
  swirl(drift,0xecfcff,2.57,.02,.38,.81,15);
  for (let i=0; i<17; i++) {
    const a = i*2.4, d = .7+1.02*sin(i)**2;
    drift.puff(0xb4dafa,d*sin(a),.158,d*cos(a),.69,.15,.46,.34);
  }

  // Each band wraps under the cloud while fully transparent. The fall
  // vector is parallel to the long axis of every streak.
  const bands = 5;
  for (let i=0; i<bands; i++) {
    const snow = part('snow'+i,mist);
    for (let j=0; j<118; j++) {
      const k = j+118*i, a = k*2.4, d = 2.09*Math.sqrt((j+.5)/118);
      const x = d*sin(a), z = d*cos(a), y = .45*sin(k*19.4)**2;
      const h = .08+.19*cos(k*7)**2, w = .009+.013*sin(k*9)**2;
      const dx = w*cos(a), dz = w*sin(a);
      snow.face(j%3 ? 0xffffff : 0xb9e5ff,[[x-dx,y,z-dz],[x+dx,y,z+dz],
        [x+dx-.53*h,y+h,z+dz],[x-dx-.53*h,y+h,z-dz]],[1,1,.37,.37]);
    }
  }
  return r => {
    const sky = fade(r.cloud), ice = fade(r.drift);
    r.cloud.renderOrder = 1;
    const snow = Array.from({length:bands},(_,i) => r['snow'+i]);
    for (const band of snow) fade(band);
    return (t,power=1) => {
      ice.opacity = power; sky.opacity = power*.1;   // the town stays readable beneath the cloud
      r.cloud.rotation.y = -.12*t;
      r.cloud.position.y = .047*sin(t*1.6);
      r.drift.rotation.y = 1.74*t;
      for (let i=0; i<bands; i++) {
        const band = snow[i], phase = t*1.29+i/bands, u = phase-Math.floor(phase);
        band.position.set(1.325*(u-.5),2.5*(1-u),0);
        band.material.opacity = power*Math.min(1,12*u,12*(1-u));
      }
    };
  };
}
