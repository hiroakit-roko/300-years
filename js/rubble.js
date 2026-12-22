// Dimensions in thousandths of a tile. The open side faces +Z.
import * as THREE from 'three';
import { fineLoft, kindAttr } from './refine.js';
import { HI, organic, organicBands, crease, sole, crafted, detail, roundRings } from './detail.js';
import { bevelBox, rope as cord, shade } from './fine.js';
import { orb } from './season.js';
import { boulder } from './relics.js';
import { puff, softMaterial } from './storm.js';

export const RUBBLES = {
  rubble_wood_a:   {name:'焼け落ちた小屋'},
  rubble_wood_b:   {name:'倒壊した長屋'},
  rubble_stone_a:  {name:'崩れた石壁'},
  rubble_stone_b:  {name:'煙突の残る礎石'},
  rubble_modern_a: {name:'コンクリートの瓦礫'},
  rubble_modern_b: {name:'折れ曲がった鉄骨'},
};

const builders = {
  rubble_wood_a: hut, rubble_wood_b: longhouse, rubble_stone_a: corner,
  rubble_stone_b: foundation, rubble_modern_a: slabs, rubble_modern_b: frame,
};
const cache = new Map();
const {sin, cos, PI} = Math, signs = [-1,1];
const oak = 0x613823, bark = 0x865031, timber = 0xb4733d, pine = 0xe2a760;
const rope = 0xffd58b, iron = 0x414958, steel = 0x8698a9, silver = 0xc2d1db;
const char = 0x38261b, clay = 0xc85431, rust = 0xa43f24, straw = 0xf4bf56;
const stone = [0xb4a58f,0x92897e,0xdac9ac,0xa0968c,0xc7b99e];
const matte = crafted(new THREE.MeshStandardMaterial({vertexColors:true, roughness:.85}));
const smoke = new THREE.MeshBasicMaterial({vertexColors:true, transparent:true, depthWrite:false});
const glow = new THREE.MeshBasicMaterial({
  vertexColors:true, transparent:true, depthWrite:false, toneMapped:false,
  blending:THREE.AdditiveBlending,
});

function rect(x,y,z,w,d) {
  return [[x-w/2,y,z+d/2],[x+w/2,y,z+d/2],[x+w/2,y,z-d/2],[x-w/2,y,z-d/2]];
}

function ring(x,y,z,r,n,offset=.5) {
  return Array.from({length:n}, (_,i) => {
    const a = (i+offset)*2*PI/n;
    return [x+r*sin(a),y,z+r*cos(a)];
  });
}

class Part {
  positions = [];
  colors = [];
  color = new THREE.Color();

  face(color, points) {
    const rgb = this.color.setHex(color).toArray();
    for (let i=2; i<points.length; i++) {
      this.positions.push(...points[0], ...points[i-1], ...points[i]);
      this.colors.push(...rgb, ...rgb, ...rgb);
    }
  }

  // Wind each section counterclockwise as seen from the last section.
  loft(color, rings, cap=null, base=null) {
    if (fineLoft(this,color,rings,cap,base)) return;
    { const R=roundRings(rings,4); if(R) { rings=R; if(typeof color==='function') { const f=color; color=(k,i)=>f(k,Math.floor(i/4)); } } }
    if (base != null) this.face(base,rings[0].slice().reverse());
    for (let i=1; i<rings.length; i++) {
      const a = rings[i-1], b = rings[i];
      const c = Array.isArray(color) ? color[i-1] : color;
      for (let j=0; j<a.length; j++) {
        const k = (j+1)%a.length;
        this.face(c,[a[j],a[k],b[k],b[j]]);
      }
    }
    if (cap != null) this.face(cap,rings.at(-1));
  }

  box(color,x,y,z,w,h,d) {
    if(HI && bevelBox(this,color,x,y,z,w,h,d,0,0,0,(q,v)=>this.face(q,v))) return;
    this.loft(color,[rect(x,y-h/2,z,w,d),rect(x,y+h/2,z,w,d)],color,color);
  }

  geometry() {
    sole(this);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.positions,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(this.colors,3));
    kindAttr(this,g);
    crease(g,48);
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }
}

// A narrow, curling plume. Its ends taper to almost nothing.
function plume() {
  if(HI) {
    const q={positions:[],colors:[],target:[]};
    for(let i=0;i<13;i++) { const u=i/12; puff(q,0xeae3d8,0x827a77,13*sin(u*5),u*128,8*cos(u*4),12+17*u,13+12*u,12+17*u,.6*(1-u)**.6+.03,i,12,.6); }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(q.positions,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(q.colors,4));
    return crease(g,60);
  }
  const p = new Part();
  p.loft([0x827a77,0xd2c9bf,0xeae3d8],[
    ring(0,0,0,5,3),ring(-9,43,2,22,3),ring(13,91,9,29,3),ring(4,139,15,2,3),
  ]);
  // Dissolve the upper edge into the air as the smoke spreads out.
  const g = p.geometry(), {position,color} = g.attributes;
  const rgba = [];
  for (let i=0; i<position.count; i++) {
    rgba.push(color.getX(i),color.getY(i),color.getZ(i),Math.min(1,(139-position.getY(i))/70));
  }
  g.setAttribute('color',new THREE.Float32BufferAttribute(rgba,4));
  return g;
}

const wisp = plume(), rnd = (a,b=0) => { const v=sin(a*127.1+b*311.7)*43758.5453; return v-Math.floor(v); };
const flat = p => ({hard:true, face:(c,...v)=>p.face(c,v)});
/** この間に足した面の質感を決める（11=コンクリート、14=自然の岩） */
function as(p,kind,f) { const a=p.positions.length/3; f(); (p.kinds||=[]).push([a,p.positions.length/3,kind]); }
/** 折れ線の輪郭を、細かい欠けのある線にする */
const rough = (rim,m,k,seed) => rim.flatMap((a,i) => { const b=rim[(i+1)%rim.length], dx=b[0]-a[0], dz=b[2]-a[2], l=Math.hypot(dx,dz)||1; return Array.from({length:m},(_,j) => { const t=j/m, h=j?(rnd(i*9+j,seed)-.5)*k:0; return [a[0]+dx*t-dz/l*h,a[1]+(b[1]-a[1])*t,a[2]+dz*t+dx/l*h]; }); });

export function createRubble(id) {
  const key = typeof id==='string' && Object.hasOwn(builders,id) ? id : 'rubble_wood_a';
  if (!cache.has(key)) {
    const body = new Part(), embers = new Part();
    const vents = builders[key](body);
    for (const [x,y,z] of vents) {
      if (HI) {
        const B=flat(body), E=flat(embers);
        orb(B,(i,k)=>shade(0x4a4340,.7+.5*rnd(i,k)),x,y-6,z,50,11,44,22,8,(a,v)=>.86+.2*rnd(Math.round(a*3),2));
        for (let i=0; i<16; i++) { const a=i*2.4, r=40*Math.sqrt((i+.5)/16), u=x+r*cos(a), v=z+r*.85*sin(a), s=5+6*rnd(i,x); orb(B,shade(0x2a201b,.7+.5*rnd(i)),u,y+4,v,s*1.5,s,s,7,5,(e,w)=>.8+.35*rnd(Math.floor(e*2),i+Math.floor(w*3))); if (i%2) orb(E,i%4===1?0xff5514:0xffa030,u+3,y+5,v+2,s*1.1,s*.8,s*.8,7,5); }
        continue;
      }
      body.loft(char,[ring(x,y-7,z,46,6),ring(x,y,z,34,6)],char);
      for (let i=0; i<5; i++) {
        const u = x+21*cos(5*i), v = z+16*sin(5*i);
        embers.face(i%2 ? 0xff5514 : 0xffb332,[[u-14,y+2,v+9],[u+14,y+4,v],[u,y+7,v-14]]);
      }
    }
    cache.set(key,{body:body.geometry(),embers:embers.geometry(),vents});
  }
  const {body,embers,vents} = cache.get(key);
  const group = new THREE.Group(), root = new THREE.Group();
  root.scale.setScalar(.001);
  group.add(root);
  const debris = new THREE.Mesh(body,matte);
  debris.castShadow = debris.receiveShadow = true;
  const coals = new THREE.Mesh(embers,glow.clone());
  root.add(debris,coals);
  const wisps = vents.map(() => new THREE.Mesh(wisp,HI ? softMaterial() : smoke.clone()));
  root.add(...wisps);
  group.userData.height = body.boundingBox.max.y*.001;
  group.userData.animate = (t,k=1) => {
    coals.visible = k>0;
    coals.material.opacity = k*(.78+.14*sin(t*7)+.08*sin(t*19));
    for (let i=0; i<wisps.length; i++) {
      const m = wisps[i], at = vents[i];
      const a = t*(.37+.04*i)+i*.33+.18, f = a-Math.floor(a);
      m.visible = k>0;
      m.material.opacity = .62*k*sin(PI*f);
      m.position.set(at[0]+f*(39+15*sin(a*4)),at[1]+104*f,at[2]+f*21*cos(a*5));
      m.scale.setScalar(.63+.52*f);
      m.rotation.y = i*2+.6*sin(a*5);
    }
  };
  group.userData.animate(0,1);
  return group;
}

// Carry the cross-section along a bent beam without rolling at the bends.
function sections(path,profile) {
  const points = path.map(v => new THREE.Vector3(...v));
  let up = new THREE.Vector3(0,1,0);
  return points.map((v,i) => {
    const axis = new THREE.Vector3().subVectors(points[i+1] || v,points[i-1] || v).normalize();
    if (!i && Math.abs(axis.y)>.95) up.set(0,0,1);
    const side = new THREE.Vector3().crossVectors(up,axis).normalize();
    up = new THREE.Vector3().crossVectors(axis,side);
    return profile.map(([x,y]) => v.clone().addScaledVector(side,x).addScaledVector(up,y).toArray());
  });
}

function beam(p,c,a,b,w,h=w,snapped=false) {
  const [base,end] = sections([a,b],[[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]]);
  if (snapped) {
    // Split grain leaves two pale splinters at the sheared end.
    for (const i of [0,2]) {
      const d = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)).setLength(i ? 8 : 24);
      end[i] = d.add(new THREE.Vector3(...end[i])).toArray();
    }
  }
  p.loft(c,[base,end],snapped ? pine : c,c);
}

// An irregular apron of dust around the darker footprint of the building.
function ground(p,edge,inside,seed) {
  const outline = [[-395,228],[-294,370],[-130,391],[25,370],[219,410],[392,309],
    [415,92],[380,-30],[407,-258],[263,-385],[30,-367],[-155,-403],[-365,-333],[-424,-72]];
  let rim = outline.map(([x,z],i) => [x+15*sin(i+seed),0,z+17*cos(i*2+seed)]);
  if (HI) {
    rim = rough(rim,6,26,seed); const n=rim.length, B=flat(p), M=9, at=(i,k) => { const q=rim[i%n], t=k/M; return [q[0]*(1-t),8*Math.min(1,t*4)+(k&&k<M?5*rnd(i%n,k+seed):0),q[2]*(1-t)]; };
    for (let k=0; k<M; k++) for (let i=0; i<n; i++) B.face(shade(k<2+rnd(i>>2,seed)*2?edge:inside,.88+.24*rnd(i>>1,k+seed)),at(i,k),at(i+1,k),at(i+1,k+1),at(i,k+1));
    as(p,14,() => { for (let i=0; i<46; i++) { const a=i*2.4+seed, r=.28+.68*Math.sqrt(rnd(i,seed)), q=rim[Math.floor(rnd(i,seed+3)*n)], s=5+12*rnd(i,seed+1)**2; void a; boulder(p,shade(edge,.75+.4*rnd(i,4)),q[0]*r,6+s*.3,q[2]*r,s,s*.7); } });
    return;
  }
  const floor = rim.map(([x,,z],i) => [x*(.79+.1*sin(i*7+seed)),8,z*.8]);
  p.loft(edge,[rim,floor]);
  for (let i=0; i<floor.length; i++) {
    p.face(inside,[[0,8,0],floor[i],floor[(i+1)%floor.length]]);
  }
}

// Skewed blocks, roof tiles and slag, with chipped, sloping tops.
function block(p,c,x,y,z,w,h,d,a=0,chip=.18) {
  const row = (v,k) => rect(0,v,0,w*k,d*k).map(([u,,t],i) =>
    [x+u*cos(a)+t*sin(a),v-(k<1 && i===2 ? h*chip : 0),z+t*cos(a)-u*sin(a)]);
  if (HI && stone.includes(c)) { as(p,14,() => p.loft(c,[row(y,1),row(y+h,.94)],c)); return; }
  if (HI && ((c>>16)&255)-(c&255)<16) { as(p,11,() => { p.loft(c,[row(y,1),row(y+h,.94)],c); for (let i=0; i<4; i++) boulder(p,shade(c,.8+.3*rnd(i,x)),x+w*(rnd(i,z)-.5)*1.3,6,z+d*(rnd(i,x)-.5)*1.5,9+9*rnd(i,h),9); }); return; }
  p.loft(c,[row(y,1),row(y+h,.94)],c);
}

// Torn bundles of reeds fan from a broken ridge down to an uneven fringe.
function thatch(p,a,b,c,d) {
  const mix = (v,w,t) => v.map((x,i) => x+(w[i]-x)*t);
  const reeds = [0xe5a540,0xc98832,0xeab34d,0xd3963c];
  if (HI) {
    const B=flat(p), U=30, V=8, at=(u,v,o=0) => { const f=mix(a,b,u), r=mix(c,d,u), q=mix(f,r,v); return [q[0],Math.max(11,q[1]+12*sin(PI*v)+5*sin(u*23+v*4)+o),q[2]]; };
    for (let i=0; i<U; i++) for (let k=0; k<V; k++) { const q=[at(i/U,k/V),at((i+1)/U,k/V),at((i+1)/U,(k+1)/V),at(i/U,(k+1)/V)], t=shade(reeds[(i+k)%4],.62+.2*rnd(i,k)); B.face(t,...q); B.face(shade(t,.7),...q.reverse()); }
    for (let i=0; i<230; i++) { const u=rnd(i,1), v=rnd(i,2)*.86-.07*(i%5===0), e=.16+.2*rnd(i,3), w=(rnd(i,4)-.5)*(i%9===0?.3:.06), o=3+9*rnd(i,5); cord(B,shade(reeds[i%4],.8+.45*rnd(i,6)),[at(u,v,o),at(u+w*.5,v+e*.5,o+3),at(u+w,v+e,o-1)],s=>3.1-1.5*s,4); }
    for (const v of [.3,.62]) cord(B,oak,Array.from({length:14},(_,i)=>at(i/13,v,11)),5,6);
    return;
  }
  let prev;
  for (let i=0; i<=9; i++) {
    const foot = mix(a,b,i/9), ridge = mix(c,d,i/9);
    const row = [i===4 ? .46 : .14*sin(i*5),.48,.55,1].map(t => mix(foot,ridge,t));
    row[0][1] = Math.max(12,row[0][1]);
    row[1][1] += 12+6*cos(i*3);
    row[2][1] += 12+6*cos(i*3);
    if (prev) {
      const shades = [reeds[i%4],oak,reeds[(i+1)%4]];
      for (let j=0; j<3; j++) p.face(shades[j],[prev[j],row[j],row[j+1],prev[j+1]]);
    }
    prev = row;
  }
}

function pot(p,x,z) {
  if (HI) {
    // 割れた口：外と内の面をつなぎ、欠けた縁に土の色を見せる
    const n=44, B=flat(p), P=[[6,37],[22,52],[44,64],[66,67],[84,60],[98,50],[106,46],[118,51]], jag=i=>{ const a=i%n/n; return 1-.52*Math.max(0,sin(a*6.28+.6))**2*(.8+.4*rnd(i%n>>1,x)); };
    const at=(i,k,o)=>{ const a=i/n*2*PI, h=Math.min(P[k][0],120*jag(i)), r=P[k][1]-o; return [x+r*sin(a),h,z+r*cos(a)]; };
    for (let k=0; k<7; k++) for (let i=0; i<n; i++) { const t=shade(k===3?(i%4<2?oak:pine):k===5?rust:clay,.88+.2*rnd(i>>2,k)); B.face(t,at(i,k,0),at(i+1,k,0),at(i+1,k+1,0),at(i,k+1,0)); B.face(oak,at(i+1,k,6),at(i,k,6),at(i,k+1,6),at(i+1,k+1,6)); }
    for (let i=0; i<n; i++) B.face(shade(clay,1.2),at(i,7,0),at(i+1,7,0),at(i+1,7,6),at(i,7,6));
    for (let i=0; i<6; i++) { const u=x+(i%2?1:-1)*(34+12*i), v=z+66+17*rnd(i,3), a=rnd(i,4)*6, s=15+14*rnd(i,5), q=[0,1,2,3].map(j=>{ const e=a+j*1.57+rnd(i,j)*.7; return [u+s*sin(e),9+(j%2)*7,v+s*cos(e)]; }); B.face(clay,...q.map(e=>[e[0],e[1]+4,e[2]])); for (let j=0; j<4; j++) { const e=q[j], g=q[(j+1)%4]; B.face(rust,e,g,[g[0],g[1]+4,g[2]],[e[0],e[1]+4,e[2]]); } }
    return;
  }
  // A missing piece of the lip exposes the dark inside of the jar.
  const base = ring(x,7,z,39,9), belly = ring(x,54,z,67,9);
  const lip = ring(x,114,z,48,9), inner = ring(x,114,z,37,9);
  const bottom = ring(x,47,z,43,9);
  p.loft(rust,[base,belly]);
  for (let i=0; i<9; i++) {
    lip[i][1] = inner[i][1] = [61,86,119,115,122,117,110,116,68][i];
  }
  p.loft([clay,pine,oak],[belly,lip,inner,bottom],char);
  for (const s of signs) {
    const u = x+s*52;
    p.loft(rust,[ring(u,6,z+79,31,3,s),ring(u,23,z+79,28,3,s)],clay);
  }
}

function litter(p,patches) {
  if (HI) { const B=flat(p); for (const [x,z] of patches) for (let i=0; i<26; i++) { const u=x+52*(rnd(i,x)-.5)*2, v=z+40*(rnd(i,z)-.5)*2, a=x+i*.65, l=20+30*rnd(i,5); cord(B,shade(i%3?straw:pine,.8+.35*rnd(i,7)),[[u-l*cos(a),12,v-l*sin(a)],[u,16+7*rnd(i,8),v],[u+l*cos(a),12,v+l*sin(a)]],s=>2.4*(1-.5*s),4); } return; }
  for (const [x,z] of patches) {
    for (let i=0; i<8; i++) {
      const u = x+47*cos(i*4), v = z+34*sin(i*3), a = x+i*.65;
      const dx = 48*cos(a), dz = 48*sin(a);
      p.face(i%3 ? straw : pine,[[u-dx,11,v-dz],[u+dx,13,v+dz],
        [u+dz*.21,15,v-dx*.21]]);
    }
  }
}

function hut(p) {
  ground(p,0x775038,0x402e29,1);
  // The ridge has slid to one side, leaving a gap in the front skirt.
  const peak = [-53,212,-52];
  const feet = [[-314,24,102],[-195,22,-235],[152,28,-284],[319,18,39],[172,24,248]];
  for (let i=0; i<4; i++) {
    const a = feet[i], b = feet[i+1];
    const shoulder = v => v.map((x,j) => x*.25+peak[j]*.75);
    thatch(p,b,a,shoulder(b),shoulder(a));
  }
  for (const [i,v] of feet.entries()) {
    beam(p,i%2 ? oak : bark,v,[peak[0]-.23*v[0],260+i*10,peak[2]-.24*v[2]],36,34,true);
  }
  beam(p,oak,[-229,31,292],[-46,261,-91],43,38,true);
  beam(p,timber,[275,28,215],[-214,156,37],42,37,true);
  beam(p,char,[-340,29,-78],[-123,126,201],48,44,true);
  beam(p,bark,[68,23,354],[252,40,289],36,31,true);
  p.loft(rope,[ring(-42,204,-39,61,8),ring(-46,229,-46,57,8)]);
  pot(p,-279,200);
  litter(p,[[-255,-243],[41,299],[321,-187],[207,184],[-325,28]]);
  return [[-55,15,177],[260,16,-205],[-279,14,-142]];
}

function longhouse(p) {
  ground(p,0x805837,0x4b3327,3);
  for (const s of signs) {
    beam(p,oak,[-338,28,s*202],[327,32,s*202],46);
    beam(p,char,[s*306,32,-175],[s*306,32,178],43);
  }
  beam(p,bark,[-297,7,-194],[-262,316,-170],58,56,true);
  p.loft(rope,[rect(-268,246,-175,66,66),rect(-266,270,-173,66,66)]);
  beam(p,oak,[-322,220,-151],[174,35,-248],42,54,true);
  beam(p,char,[-255,29,235],[-204,198,-228],47,43,true);
  beam(p,timber,[90,33,-298],[246,59,163],44,41,true);
  beam(p,oak,[335,34,37],[309,127,-231],47,47,true);
  thatch(p,[-355,24,148],[-22,25,289],[-263,181,-149],[-31,99,-108]);
  thatch(p,[350,18,-66],[131,20,-288],[229,99,103],[67,108,-42]);
  beam(p,bark,[-332,32,303],[-56,130,-107],39,39,true);
  beam(p,timber,[157,36,292],[-277,211,-143],43,46,true);
  beam(p,char,[346,25,-287],[81,145,130],38,34,true);
  pot(p,275,249);
  litter(p,[[-271,314],[41,307],[287,-279],[-117,-297],[335,65]]);
  return [[18,15,-73],[166,16,138],[-177,14,-293]];
}

function barrel(p,x,z) {
  if (HI) {
    // 割れた樽：側板を一枚ずつ、上端は折れて長さが違う
    const B=flat(p), n=18, R=[[6,49],[30,58],[62,63],[96,63],[126,57],[143,51]];
    for (let i=0; i<n; i++) { const a0=i/n*2*PI+.012, a1=(i+1)/n*2*PI-.012, cut=i%7===2?.55:i%5===1?.8:1, t=shade([timber,bark,0x9a6034][i%3],.85+.3*rnd(i,x)), q=(k,a,o)=>{ const h=R[k][0]*(k>2?cut:1)+(k===5?6*rnd(i,3):0), r=R[k][1]-o; return [x+r*sin(a),h,z+r*cos(a)]; };
      for (let k=0; k<5; k++) { B.face(t,q(k,a0,0),q(k,a1,0),q(k+1,a1,0),q(k+1,a0,0)); B.face(shade(oak,.8),q(k,a1,6),q(k,a0,6),q(k+1,a0,6),q(k+1,a1,6)); } B.face(pine,q(5,a0,0),q(5,a1,0),q(5,a1,6),q(5,a0,6)); }
    for (const [h,r] of [[24,57.5],[104,63.2]]) for (const o of [-3,0,3]) cord(B,iron,Array.from({length:33},(_,i)=>[x+r*sin(i/32*2*PI),h+o,z+r*cos(i/32*2*PI)]),2.3,5);
    orb(B,shade(oak,.55),x,34,z,46,8,46,18,5);
    return;
  }
  // Two iron hoops still hold the split staves together.
  const profile = [[7,51],[35,61],[49,61],[102,61],[116,61],[143,51]];
  const rows = profile.map(([y,r]) => ring(x,y,z,r,8));
  const top = rows.at(-1);
  top[0][1] -= 25;
  top[6][1] -= 11;
  p.loft([bark,iron,timber,iron,bark],rows,oak);
  p.face(char,[[x-20,145,z-39],[x+7,145,z+4],[x+23,145,z+10]]);
  p.face(char,[[x+7,145,z+4],[x-9,145,z+35],[x+23,145,z+10]]);
  p.face(char,[[x-14,48,z+57],[x+1,48,z+57],[x+17,104,z+57],[x-5,104,z+57]]);
}

function roof(p,tiles,rocks) {
  for (const [i,[x,y,z,a]] of tiles.entries()) {
    block(p,[clay,0xe07843,rust][i%3],x,y,z,88,23,114,a);
  }
  for (const [i,[x,z,a]] of rocks.entries()) {
    block(p,stone[i%5],x,5,z,99-i*6,57+i%3*14,68,a);
  }
}

function corner(p) {
  ground(p,0xb49b79,0x8d7964,5);
  // Stepped courses at the surviving corner. The doorway opens to the right.
  for (let j=0; j<4; j++) {
    const y = 79*j;
    for (let i=0; i<4-j; i++) {
      block(p,stone[(i+2*j)%5],-303+133*i,y,-258,132,81,111,0,i===3-j ? .26 : 0);
    }
    for (let i=0; i<4-j; i++) {
      block(p,stone[(i*3+j+1)%5],-303,y,-138+130*i,110,81,129,0,i===3-j ? .2 : 0);
    }
  }
  for (let i=0; i<3; i++) {
    block(p,stone[(3+i)%5],336,i*73,-258,109,75,129,0,0);
  }
  block(p,stone[2],213,2,-258,141,28,126);
  beam(p,oak,[326,235,-251],[225,215,-237],58,49,true);
  beam(p,bark,[90,64,-256],[104,160,-252],47,47,true);
  beam(p,bark,[-326,239,-34],[226,38,166],57,58,true);
  beam(p,oak,[-81,174,-277],[-197,32,304],45,48,true);
  beam(p,timber,[382,30,36],[32,121,-141],51,42,true);
  roof(p,[[-137,7,215,.4],[-43,7,257,.21],[-96,32,208,.15],[271,6,-96,-.8],[152,7,301,1.1]],
    [[-328,321,.4],[43,249,-.4],[159,-157,.5],[337,112,-.9],[-59,11,.45]]);
  barrel(p,284,268);
  return [[-35,16,-103],[95,15,166],[215,16,33]];
}

function chimney(p) {
  const row = (y,w) => rect(219,y,-192,w,w);
  if (HI) {
    // 煉瓦を一つずつ、半分ずらして積む。上の段ほど欠けている
    const h=19.4, X=219, Z=-192, F=(c,v)=>p.face(c,v), brick=(c,x,y,z,w,d,t=0)=>bevelBox(p,c,x,y,z,w,h-2.4,d,0,t,0,F);
    p.loft(0x9a8b7a,[row(0,139),row(256,137),row(256,90),row(60,90)],char);
    for (let j=0; j<13; j++) for (let f=0; f<4; f++) for (let i=0; i<4; i++) { const s=j*31+f*7+i; if (j>9&&rnd(s,8)>.86) continue; const u=-57+i*38+(j%2?6:-6), o=70+2.5*rnd(s,2), c=shade([rust,0xb66c50,clay,0x8f3d26][Math.floor(rnd(s)*4)],.78+.35*rnd(s,1)*(1-j/26)); const [dx,dz]=[[u,o],[o,-u],[-u,-o],[-o,u]][f]; brick(c,X+dx,10+j*h,Z+dz,f%2?14:36,f%2?36:14); }
    as(p,14,() => { for (let f=0; f<4; f++) for (let i=0; i<3; i++) { const u=-58+i*58, o=66, [dx,dz]=[[u+14.5,o],[o,-u-14.5],[-u-14.5,-o],[-o,u+14.5]][f]; if (f===0&&i===2) continue; bevelBox(p,shade(0xcdb891,.85+.25*rnd(i,f)),X+dx,275,Z+dz,f%2?44:55,28+5*rnd(f,i),f%2?55:44,0,.03*(rnd(i,f)-.5),0,F); } });
    return;
  }
  p.loft([rust,0xb66c50,rust,clay,rust,0xb66c50,oak,clay,pine,char],
    [row(0,155),row(47,155),row(89,156),row(130,151),row(173,152),row(216,147),
      row(258,145),row(260,172),row(303,174),row(303,94),row(248,94)],char);
}

function foundation(p) {
  ground(p,0xc8b18b,0x97846e,7);
  for (const s of signs) {
    for (let i=-2; i<=2; i++) {
      if (s>0 && i===0) continue;
      block(p,stone[(i+3+s)%5],139*i,0,s*267,135,60+11*sin(i+s),93);
    }
    for (let i=0; i<3; i++) {
      block(p,stone[(3*i+1+s)%5],s*305,0,143*(i-1),91,71+13*cos(i+s),140);
    }
  }
  block(p,stone[2],0,0,267,145,19,93);
  block(p,stone[0],-140,51,267,122,74,92);
  chimney(p);
  beam(p,char,[-335,87,-232],[192,36,159],56,56,true);
  beam(p,timber,[-192,82,285],[111,153,-231],42,49,true);
  beam(p,oak,[216,106,-121],[354,39,199],43,42,true);
  roof(p,[[-202,7,-118,-.5],[-105,6,-53,-.54],[-160,32,-101,-.26],
    [17,8,-141,-.34],[-91,7,-178,-.65],[301,7,354,.8]],
    [[221,139,.2],[117,47,-.4],[-147,97,1],[-54,-353,.3],[-341,357,-.2]]);
  barrel(p,-215,119);
  return [[-9,16,128],[180,16,-40],[-201,16,-2]];
}

// Fracture lines follow the slope of the slab, right up to the broken edge.
function slab(p,c,x,y,z,w,d,a,slope) {
  const point = (u,v,h=0) => [x+w*u*cos(a)+d*v*sin(a),y+slope*u+h,z+d*v*cos(a)-w*u*sin(a)];
  const rim = [[-.5,.5],[.34,.5],[.5,.24],[.5,-.5],[-.31,-.5],[-.5,-.33]];
  if (HI) as(p,11,() => {
    // 割れ口は骨材の見えるざらついた面。鉄筋が不ぞろいに飛び出す
    const m=11, B=flat(p), L=rim.flatMap((e,i) => { const g=rim[(i+1)%rim.length]; return Array.from({length:m},(_,j) => [e[0]+(g[0]-e[0])*j/m,e[1]+(g[1]-e[1])*j/m]); }), n=L.length;
    const at=(i,k) => { const [u,v]=L[i%n], e=1-(k===0||k===6?.018:0)-(i%m?.055*rnd(i%n,k+x):0); return point(u*e,v*e,-49+49*k/6); };
    for (let k=0; k<6; k++) for (let i=0; i<n; i++) B.face(shade(0x8f918f,.72+.5*rnd(i,k+z)),at(i,k),at(i+1,k),at(i+1,k+1),at(i,k+1));
    const T=(i,t)=>{ const q=at(i,6), o=point(0,0); return q.map((e,j)=>e+(o[j]-e)*t); };
    for (let k=0; k<5; k++) for (let i=0; i<n; i++) B.face(shade(c,.92+.12*rnd(i>>2,k+x)),T(i,k/5),T(i+1,k/5),T(i+1,(k+1)/5),T(i,(k+1)/5));
    p.face(iron,Array.from({length:n},(_,i)=>at(i,0)).reverse());
  }); else p.loft(0x757981,[-49,0].map(h => rim.map(([u,v]) => point(u,v,h))),c,iron);
  if (HI) for (let i=0; i<7; i++) { const s=i%2?1:-1, v=-.4+i*.13, l=.06+.1*rnd(i,x); cord(flat(p),0x7a4630,[point(s*.42,v,-22),point(s*.52,v,-22),point(s*(.52+l*.6),v+.02,-26+20*rnd(i,3)),point(s*(.52+l),v+.05*rnd(i,4),-40+70*rnd(i,5))],3.6,7); }
  const cracks = [[[-.12,.5],[.05,.21],[-.09,.09],[.21,-.35]],
    [[-.09,.09],[-.33,.01],[-.45,-.19]]];
  for (const crack of cracks) {
    let prev;
    for (const [i,[u,v]] of crack.entries()) {
      const k = (crack.length-1-i)*.011;
      const left = point(u-k,v,2), right = point(u+k,v,2);
      if (prev) p.face(iron,k ? [...prev,right,left] : [...prev,left]);
      prev = [left,right];
    }
  }
}

// 折れ線をなめらかな曲線に割り直す（両端はそのまま）
function bend(path,m) {
  const out = [];
  for (let i=0; i<path.length-1; i++) {
    const a = path[Math.max(0,i-1)], b = path[i], c = path[i+1], d = path[Math.min(path.length-1,i+2)];
    for (let q=0; q<m; q++) {
      const t = q/m, t2 = t*t, t3 = t2*t;
      out.push(b.map((_,k) => (2*t3-3*t2+1)*b[k]+(t3-2*t2+t)*(c[k]-a[k])*.42+(3*t2-2*t3)*c[k]+(t3-t2)*(d[k]-b[k])*.42));
    }
  }
  return [...out,path.at(-1)];
}

// Flanges and recessed web of a buckled steel I-beam.
function girder(p,path) {
  const profile = [[-28,-34],[28,-34],[28,-22],[6,-22],[6,22],[28,22],
    [28,34],[-28,34],[-28,22],[-6,22],[-6,-22],[-28,-22]];
  if (HI && path.length>2) path = bend(path,5);
  const rows = sections(path,profile);
  if (path[0][1]===0) {
    for (const v of rows[0]) v[1] = 0;
  }
  for (let i=1; i<rows.length; i++) {
    const a = rows[i-1], b = rows[i];
    for (let j=0; j<12; j++) {
      const k = (j+1)%12;
      p.face(j%6===3 ? 0x783735 : j%6 ? 0xd96640 : rust,[a[j],a[k],b[k],b[j]]);
    }
  }
  for (const face of [[0,1,2,11],[3,4,9,10],[5,6,7,8]]) {
    p.face(iron,face.map(i => rows.at(-1)[i]));
    p.face(iron,face.map(i => rows[0][i]).reverse());
  }
}

function rod(p,path,r=9) {
  const pipe = r>10;
  if (HI) {
    // 曲がりをなめらかにして、管には継ぎ手とつぶれた口、鉄筋には節を付ける
    const V=path.map(v=>new THREE.Vector3(...v)), P=new THREE.CatmullRomCurve3(V,false,'centripetal').getPoints(path.length*9).map(v=>v.toArray()), B=flat(p), N=P.length;
    as(p,9,() => cord(B,pipe?steel:0x6d4636,P,pipe?r:t=>r*(.8+.13*(Math.round(t*(N-1))%2)),pipe?18:8));
    if (pipe) for (const e of [0,N-1]) { const d=e?P[N-2]:P[1], q=P[e], g=q.map((w,j)=>w+(d[j]-w)*.02), f=q.map((w,j)=>w+(w-d[j])*.16); as(p,9,() => cord(B,silver,[g,f],r*1.16,18)); orb(B,0x17191e,...f,r*.98,r*.98,r*.98,12,8); }
    return;
  }
  const profile = ring(0,0,0,r,pipe ? 6 : 4).map(([u,,v]) => [v,u]);
  const rows = sections(path,profile);
  if (pipe) {
    const end = path.at(-1);
    rows.push(rows.at(-1).map(v => v.map((x,i) => .66*x+.34*end[i])));
  }
  p.loft(pipe ? steel : iron,rows,char,iron);
}

function glass(p,x,z) {
  if (HI) { const B=flat(p); for (let i=0; i<22; i++) { const a=i*2.4, r=82*Math.sqrt((i+.5)/22), u=x+r*cos(a), v=z+r*.75*sin(a), s=9+22*rnd(i,x)**2, up=.15+.5*rnd(i,z), b=rnd(i,9)*6, n=3+i%3, q=Array.from({length:n},(_,j)=>{ const e=b+j*2*PI/n+rnd(i,j)*.7, k=s*(.6+.7*rnd(j,i)); return [u+k*sin(e),11+k*up*(1+sin(e-b)),v+k*cos(e)]; }), t=q.map(e=>[e[0],e[1]+2.6,e[2]]); B.face(0xb8dce2,t[0],t[1],t[2],...(n>3?[t[3]]:[])); if (n>4) B.face(0xb8dce2,t[0],t[3],t[4]); for (let j=0; j<n; j++) { const g=(j+1)%n; B.face(0x4f9c98,q[j],q[g],t[g],t[j]); } } return; }
  for (let i=0; i<7; i++) {
    const a = i*2.4, u = x+67*cos(a), v = z+49*sin(a);
    const point = (w,d,h) => [u+w*cos(a)+d*sin(a),h,v+d*cos(a)-w*sin(a)];
    const l = point(-26,14,11), r = point(23,19,11), tip = point(-11,-58,15+i%3*12);
    const ridge = point(10,3,23);
    p.face(i%2 ? 0x67dafa : 0xa6edff,[l,ridge,tip]);
    p.face(0xe0fcff,[ridge,r,tip]);
    p.face(0x4a9fc9,[l,r,ridge]);
  }
}

function sign(p) {
  rod(p,[[-318,22,330],[-223,40,238],[45,40,288]],17);
  const diamond = (r,h) => ring(75,h,290,r,4,0);
  p.loft(iron,[diamond(110,43),diamond(110,63),diamond(94,64)],0xffba21);
  p.face(iron,[[64,66,303],[86,66,303],[94,66,238],[56,66,238]]);
  p.face(iron,rect(75,66,329,25,23));
}

function slabs(p) {
  ground(p,0x98928a,0x55545a,9);
  slab(p,0xb7b8b3,-178,85,-140,389,279,.35,-57);
  slab(p,0xdbd6c8,151,116,7,391,290,-.36,-127);
  slab(p,0xc4cacb,-79,174,50,411,225,.54,140);
  girder(p,[[-350,49,159],[-210,138,-54],[121,74,-345]]);
  rod(p,[[-46,206,-21],[52,290,-102],[154,274,-151]]);
  rod(p,[[-9,209,28],[115,263,-48],[186,228,-97]]);
  rod(p,[[-296,81,-239],[-306,179,-323],[-373,194,-325]]);
  rod(p,[[257,41,-89],[329,133,-142],[293,192,-240],[367,217,-287]],26);
  for (const [x,z,a] of [[241,-300,.31],[-313,54,-.3],[369,95,.7],[-90,-333,-.54]]) {
    block(p,0xb7b7b0,x,6,z,102,59,73,a);
  }
  block(p,0x868385,-184,4,185,116,68,91,-.28);
  block(p,0x949699,-16,6,66,148,131,123,.23);
  glass(p,289,281);
  glass(p,-208,236);
  sign(p);
  return [[-283,16,149],[181,15,-206],[52,16,150]];
}

function frame(p) {
  ground(p,0x888587,0x4d5159,11);
  slab(p,0xc5c6be,-167,69,67,320,334,-.19,31);
  slab(p,0xa7adb2,148,85,-107,335,281,.28,-64);
  girder(p,[[-298,0,-212],[-285,188,-205],[-226,303,-161]]);
  girder(p,[[-241,302,-167],[57,284,-157],[345,88,-64]]);
  girder(p,[[279,0,-234],[251,143,-113]]);
  girder(p,[[-303,86,201],[42,129,36]]);
  rod(p,[[-252,64,-50],[-37,247,-153],[166,176,-68]]);
  rod(p,[[31,99,-131],[90,188,-75],[192,87,159]]);
  rod(p,[[-273,72,109],[-334,115,87],[-377,141,-72],[-329,177,-112]],24);
  block(p,silver,301,5,77,129,93,83,-.55);
  block(p,0x919da4,84,7,317,93,59,68,.32);
  glass(p,-119,-258);
  glass(p,268,251);

  // A toppled street light, still attached to its bent arm.
  rod(p,[[-362,21,342],[-291,56,307],[5,62,229],[100,70,126]],17);
  p.loft([iron,steel],[rect(116,33,124,108,79),rect(116,81,124,140,99),
    rect(116,105,124,129,88)],0xffedaa);
  return [[-174,16,333],[23,15,143],[125,16,-308]];
}
