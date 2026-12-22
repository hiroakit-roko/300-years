// Street side +Z, dimensions in thousandths of a tile.
import { curve } from './curve.js';
import * as THREE from 'three';
import { fineLoft, kindAttr } from './refine.js';
import { crateTrim } from './relics.js';
import { stoneLayer, brickLayer, sack as flourSack, openBasket, fish as hangFish } from './farmbits.js';
import { HI, crafted, flameify, roundRings, crease, sole } from './detail.js';
import { sheet, hem, log } from './flag.js';
import { lathe } from './gift.js';
import { rope, shade } from './fine.js';
const fine = p => ({hard:true,face:(c,...v) => p.face(c,v)});

const {PI,sin,cos} = Math, sides = [-1,1], cache = new Map();
const kinds = ['wood','stone','food','goods'], duration = 1.5;
const oak = 0x633923, cedar = 0xad6033, pine = 0xe4a15a, straw = 0xffcf79;
const slate = 0x455569, steel = 0x8497ac, silver = 0xc4d3da, cream = 0xffefcd;
const leaf = 0x498833, lime = 0xa9ce45, gold = 0xf8b533, red = 0xe84923;
const plum = 0x512e69, violet = 0x8349af, lilac = 0xbb8bda;
const matte = crafted(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.85}));
const cloth = new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.94});
const glow = new THREE.MeshStandardMaterial({vertexColors:true,emissive:0xff850e,toneMapped:false});

function rect(x,y,z,w,d) {
  return [[x-w/2,y,z+d/2],[x+w/2,y,z+d/2],[x+w/2,y,z-d/2],[x-w/2,y,z-d/2]];
}

function ring(x,y,z,w,d,n) {
  return Array.from({length:n},(_,i)=>{
    const a = (i+.5)*2*PI/n;
    return [x+w*sin(a),y,z+d*cos(a)];
  });
}

class Part {
  positions = [];
  colors = [];
  color = new THREE.Color();

  face(c,points) {
    const rgb = this.color.setHex(c).toArray();
    for (let i=2;i<points.length;i++) {
      this.positions.push(...points[0],...points[i-1],...points[i]);
      this.colors.push(...rgb,...rgb,...rgb);
    }
  }

  // Omit undersides resting on the deck or another load.
  loft(c,rings,cap,base) {
    if (fineLoft(this,c,rings,cap,base)) return;
    { const R_ = roundRings(rings); if (R_) { rings = R_; if (typeof c === 'function') { const f_ = c; c = (k,i) => f_(k,Math.floor(i/4)); } } }
    if (base!=null) this.face(base,rings[0].slice().reverse());
    for (let k=1;k<rings.length;k++) {
      const a = rings[k-1], b = rings[k];
      for (let i=0;i<a.length;i++) {
        const j = (i+1)%a.length;
        this.face(Array.isArray(c)?c[k-1]:c,[a[i],a[j],b[j],b[i]]);
      }
    }
    if (cap!=null) this.face(cap,rings.at(-1));
  }

  box(c,x,y,z,w,h,d,top=c) {
    this.loft(c,[rect(x,y,z,w,d),rect(x,y+h,z,w,d)],top);
  }

  patch(c,x,y,z,w,h) {
    this.face(c,[[x-w/2,y,z],[x+w/2,y,z],[x+w/2,y+h,z],[x-w/2,y+h,z]]);
  }

  geometry() {
    sole(this);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.positions,3));
    crease(g);
    g.computeBoundingBox();
    g.computeBoundingSphere();
    const normal = g.attributes.normal;
    for (let i=0;i<normal.count;i++) {
      const shade = .91+.09*normal.getY(i)+.04*sin(Math.floor(i/3)*7.3);
      for (let j=0;j<3;j++) this.colors[3*i+j]*=shade;
    }
    g.setAttribute('color',new THREE.Float32BufferAttribute(this.colors,3));
    kindAttr(this,g);
    return HI ? curve(g,38) : g;
  }
}

const lane = i => (i-1.5)*138, deck = 16;
function yard(era) {
  const p = new Part(), light = new Part(), tarp = new Part();
  for (let i=0;i<4;i++) {
    const x = lane(i), mark = [pine,steel,leaf,violet][i];
    if (i===0 && era<6) {
      for (const s of sides) p.box(oak,x,0,s*99,128,deck,31,cedar);
    } else {
      p.box(era<2?0x895430:era<6?oak:slate,x,0,0,126,deck,314,
        era<2?0xc4955b:era<6?0xbb8152:steel);
      for (const s of sides) {
        if (era>=4) p.patch(0x302834,x+s*29,0,158,35,10);
        else p.face(oak,rect(x+s*48,deck+.5,0,5,312));
      }
    }
    p.face(mark,rect(x,1,162,66,12));
  }

  // A loose, striped corner hangs over the cut ends of the timber.
  if (HI) {
    const Z = (x,y) => 4+(-y)*.24+3.5*Math.sin(x*.16+y*.05)*Math.min(1,-y/22), g = (c,v) => tarp.face(c,v);
    for (let i=0; i<12; i++) { const a = -40+80*i/12, b = a+80/12, h = x => 1+.7*Math.sin(x*.3); tarp.face(i%4===1 ? cream : 0x197e80,[[a,h(a),-24],[a,h(a),Z(a,0)],[b,h(b),Z(b,0)],[b,h(b),-24]]); }
    sheet(g,0x259b91,[[18,-55],[25,-40],[40,0],[-40,0]],14,10,Z,.6); sheet(g,cream,[[-9,-24],[1,-32],[25,-40],[28,-33]],8,3,Z,1.1);
    hem(g,0x146064,[[-40,0],[18,-55],[40,0]],Z,1); return finish();
  }
  tarp.face(0x197e80,[[-40,0,-24],[-40,0,0],[40,0,0],[40,0,-24]]);
  tarp.face(0x259b91,[[-40,0,0],[-9,-24,5],[28,-33,9],[40,0,0]]);
  tarp.face(cream,[[-9,-24,5],[1,-32,7],[25,-40,11],[28,-33,9]]);
  tarp.face(0x186866,[[1,-32,7],[18,-55,14],[25,-40,11]]);

  return finish();
  function finish() {
  if (era>=4) {
    const x = 138, z = 157;
    p.box(slate,x,0,z,14,38,14);
    p.box(slate,x,38,z,30,5,30);
    light.box(0xffce58,x,43,z,23,24,23);
    p.loft(slate,[rect(x,67,z,34,34),rect(x,77,z,12,12)],gold);
  }
  return {base:p.geometry(),tarp:tarp.geometry(),lamp:era>=4?light.geometry():null};
  }
}

// Each entry is one delivery. Entries sharing a geometry share a single draw.
const tint = c => { const r=(c>>16&255)*.86|0, g=(c>>8&255)*.86|0, b=(c&255)*.86|0; return r<<16|g<<8|b; };
function crateBolt(p,x,y,z) { const s = Math.sign(x), n = 8, a = i => [x+s*.9,y+2.4*sin(i*PI/4),z+2.4*cos(i*PI/4)]; const q = Array.from({length:n},(_,i)=>a(i)); p.face(0xc2d1db,q); p.face(0xc2d1db,q.slice().reverse()); }
function row(geo,y,x=0,z=0,turn=0) {
  return {geo,x,y:y+deck,z,turn};
}

function timber(era) {
  const p = new Part();
  if (era<4) {
    if (HI) {
      if (era>=2) p.box(pine,0,0,0,40,10,294);
      log(fine(p),0,era<2?21:10,-146,147,era<2?20.5:19.4,era<2?(era?0x884321:0x99512a):cedar,pine,era+1,era>=2);
    } else if (era<2) {
      const end = z => Array.from({length:6},(_,i)=>
        [21*cos(i*PI/3),23+26*sin(i*PI/3),z]);
      p.loft(era?0x884321:0x99512a,[end(-147),end(147)],straw,pine);
      p.face(cedar,[[-10,17,148],[6,15,148],[10,26,148],[-4,32,148]]);
    } else {
      // Two split lengths, flat side down on a plank.
      p.box(pine,0,0,0,40,10,294);
      for (const s of sides) {
        const x = s*10, end = z => [[x-10,10,z],[x+10,10,z],[x-3,47,z]];
        p.loft(s<0?cedar:0xca7838,[end(-142),end(147)],straw,pine);
      }
    }
    const g = p.geometry(), h = era<2?39:42;
    return [row(g,0),row(g,0,-42,-4),row(g,0,42,2),
      row(g,h,21,-1),row(g,h,-21,3),row(g,h*2)];
  }
  const modern = era>=6, n = modern?2:3, width = 120/n;
  for (let i=0;i<n;i++) {
    const x = (i-(n-1)/2)*width;
    p.box([cedar,0xd78c42,pine][i],x,0,0,width-2,28,292-i*3,i===1?straw:pine);
  }
  if (HI) {   // 製材した角材：流れる木目と、小口の年輪
    const q = fine(p);
    for (let i=0;i<n;i++) { const x=(i-(n-1)/2)*width, c=[cedar,0xd78c42,pine][i], W=width-2, L=146-i*1.5;
      for (let k=0;k<4;k++) { const u=(k-1.5)*W*.21; for (const y of [28]) rope(q,shade(i===1?straw:pine,.8),Array.from({length:17},(_,j) => { const z=(j/8-1)*(L-7); return [x+u+W*.05*sin(z*.03+k*2+i),y+.1,z]; }),t => .15+.45*sin(PI*t),4); }
      for (const f of sides) for (let k=0;k<4;k++) rope(q,shade(c,.62),Array.from({length:13},(_,j) => { const a=j/12*PI, r=(k+1)*W*.08, v=Math.min(1,17/(W*.32)); return [x+W*.04+r*cos(a),3+r*v*sin(a),f*(L+.15)]; }),.42,4); }
    p.kinds = [[0,p.positions.length/3,9],...(p.kinds||[])];
  }
  if (modern && HI) for (const s of sides) for (const f of sides) for (const dz of [-5,5]) crateBolt(p,f*61.5,14,s*93+dz);
  if (modern) {
    for (const s of sides) {
      const z = s*93;
      p.face(slate,rect(0,29,z,122,15));
      for (const f of sides) {
        const x = 61*f;
        p.face(slate,[[x,0,z-8*f],[x,29,z-8*f],[x,29,z+8*f],[x,0,z+8*f]]);
      }
    }
  }
  const g = p.geometry();
  return Array.from({length:6},(_,i)=>row(g,i*29,0,i%2?2:-2,i%2*PI));
}

function masonry(era) {
  const p = new Part();
  if (HI && era<2) stoneLayer(p);
  else if (era<2) {
    // Uneven fractures and an offset crown. Turn the stones as they go up.
    const waist = [[-55,34,39],[14,45,66],[59,32,16],[40,42,-61],[-48,34,-53]];
    p.loft([0x68778a,0x9fadc1],[waist.map(([x,,z])=>[x*.85,0,z*.85]),waist,
      [[-38,55,26],[10,55,47],[47,55,9],[24,55,-40],[-34,55,-36]]],silver);
    p.face(0xe1e8eb,[[-38,55.5,26],[10,55.5,47],[2,55.5,25]]);
  } else if (era<4) {
    for (const s of sides) {
      const z = s*68;
      p.loft([s<0?steel:0xa1adbc,0xbac8d1],
        [rect(0,0,z,116,133),rect(0,23,z,116,133),rect(0,28,z,106,123)],0xd6dce0);
    }
  } else if (HI && era<6) brickLayer(p);
  else if (era<6) {
    // Stagger the joints by reversing alternate courses.
    p.box(0xb14c35,-30,0,0,57,26,266,0xd46842);
    for (const s of sides) p.box(s<0?0xa84030:0xcd5735,30,0,s*67,57,26,131,0xe18458);
  } else {
    p.box(slate,0,0,0,119,30,132,steel);
    p.patch(silver,0,10,67,66,10);
    if (HI) { crateTrim(p,119,30,132,{metal:slate,rib:0x7d8b9c}); for (const s of sides) crateTrim(p,116,12,127,{y:40,metal:steel,handle:false,latch:null}); }
    p.loft([steel,0xaebaca],[rect(0,30,0,98,112),rect(0,45,0,116,127),
      rect(0,58,0,94,105)],silver);
    p.face(steel,rect(0,59,0,15,105));
    if (HI) p.kinds = [[0,p.positions.length/3,9]];
  }
  const g = p.geometry(), paired = era<2 || era>=6;
  return Array.from({length:6},(_,i)=>{
    const side = i%2?1:-1;
    if (paired) return row(g,Math.floor(i/2)*(era<2?55:59),0,side*70,era<2?i*PI/2:0);
    return row(g,i*(era<4?28:27),side*2,0,i%2*PI);
  });
}

function basket(open) {
  const p = new Part();
  if (HI) { openBasket(p,open); return p.geometry(); }
  p.loft([0xc28333,oak],[ring(0,0,0,47,43,6),ring(0,41,0,59,53,6),
    ring(0,48,0,59,53,6)],open?leaf:straw);
  if (open) {
    for (const [x,z,c] of [[-21,-19,red],[20,-17,lime],[-16,17,gold],[19,16,red]]) {
      const rim = ring(x,48,z,24,23,4);
      for (let i=0;i<4;i++) p.face(c,[rim[i],rim[(i+1)%4],[x,74,z]]);
    }
    p.face(leaf,[[0,57,9],[6,69,6],[-18,90,-8]]);
    p.face(lime,[[0,57,9],[25,86,2],[15,59,16]]);
  } else {
    p.face(leaf,rect(0,48.5,0,19,86));
  }
  return p.geometry();
}

function dryingRack() {
  const p = new Part();
  for (const s of sides) p.box(oak,53*s,0,0,9,193,10);
  p.box(cedar,0,185,0,127,11,13,pine);
  for (let i=-1;i<=1;i++) {
    const x = i*34, y = i===0?110:123;
    if (HI) { hangFish(p,x,126,y-74,3); continue; }
    const fish = [[x,186,2],[x-13,158,3],[x+3,y,3],[x+12,154,3]];
    p.face(i?0xd85a31:0xf49450,fish);
    p.face(straw,fish.reverse());
    p.face(red,[[x+3,y+8,3],[x-9,y-11,3],[x+15,y-8,3]]);
    p.patch(oak,x-3,165,4,5,5);
  }
  return p.geometry();
}

function pottery(jar) {
  const p = new Part(), h = jar?104:76;
  if (HI) {
    // ろくろ目と、肩の文様、ふた代わりの縛り布
    const C = jar?0xc55428:plum, L = jar?0xf89542:violet, S = Array.from({length:19},(_,i) => { const v = i/18, r = v<.55 ? 19+13*Math.sin(v/.55*PI/2) : v<.88 ? 32-20*Math.sin((v-.55)/.33*PI/2)**1.6 : 12+6*((v-.88)/.12); return [h*v,r*1.06,shade(v<.5?C:v<.6?cream:v<.86?L:gold,i%2?1.03:.95)]; });
    lathe(fine(p),0,0,S,36); lathe(fine(p),0,0,[[h,19,gold],[h-1,14,oak],[h-9,0,0x2a1a14]],36);
    for (let i=0; i<12; i++) { const a = i*PI/6, b = a+PI/12, q = (g,y,r) => [r*Math.sin(g),y*h,r*Math.cos(g)]; rope(fine(p),shade(C,.7),[q(a,.53,34),q(b,.6,33.4),q(a+PI/6,.53,34)],1.1,5); }
    if (jar) for (const s of sides) rope(fine(p),L,Array.from({length:11},(_,i) => { const a = i/10*PI; return [s*(16+17*Math.sin(a)),h-10-32*(i/10),0]; }),3.4,8);
    return p.geometry();
  }
  const section = (y,r)=>ring(0,y,0,r,r*1.18,6);
  p.loft([jar?0xc55428:plum,jar?0xf89542:violet,gold],
    [section(0,19),section(h*.55,31),section(h-9,12),section(h,18)],oak);
  if (jar) {
    for (const s of sides) {
      const ear = [[12,h-8],[33,h-11],[31,62],[25,65],[26,h-17],[14,h-15]];
      for (const ids of [[0,1,4,5],[1,2,3,4]]) {
        const face = ids.map(i=>[s*ear[i][0],ear[i][1],0]);
        p.face(straw,face);
        p.face(cedar,face.reverse());
      }
    }
  }
  return p.geometry();
}

function provisions(era) {
  if (era<2) {
    const covered = basket(false), fruit = basket(true);
    return [row(covered,0,0,-47),row(covered,0,0,59),row(dryingRack(),0,0,-133),
      row(covered,48,0,-47),row(fruit,48,0,59),row(fruit,96,0,-47)];
  }
  if (era<4) {
    const p = new Part(), jar = pottery(true);
    if (HI) { flourSack(p,leaf); p.kinds = [[0,p.positions.length/3,13]]; } else {
    p.loft([0xd5a342,0xf5c86c],[rect(0,0,0,93,153),rect(0,23,0,119,190),
      rect(0,45,0,94,154)],straw);
    p.face(leaf,rect(0,46,0,25,153));
    p.face(leaf,[[-24,22,96],[0,8,85],[24,22,96],[0,38,85]]);
    p.loft(0xe8b353,[ring(0,19,92,8,9,4),ring(0,38,105,19,17,4)],cream);
    }
    const sack = p.geometry();
    return [row(sack,0,0,-50),row(jar,0,-31,88),row(sack,45,0,-50),
      row(jar,0,31,117),row(sack,90,0,-50),row(sack,135,0,-50)];
  }
  if (era<6) return cargo(true);
  const p = new Part();
  p.loft([leaf,0xe3f4de,lime],[rect(0,0,0,98,117),rect(0,9,0,113,129),
    rect(0,47,0,113,129),rect(0,56,0,120,136)],0xf5ffec);
  p.patch(leaf,0,19,65.4,44,15);
  if (HI) crateTrim(p,113,46,129,{metal:0x8fb89a,rib:0xcfe3cd,latch:leaf});
  // A sprout printed on the insulated lid.
  p.face(leaf,rect(0,57,26,11,37));
  p.face(leaf,[[4,57,17],[33,57,3],[42,57,-43],[6,57,-21]]);
  p.face(0x76ab2b,[[-4,57,22],[-7,57,-10],[-42,57,-24],[-35,57,8]]);
  if (HI) p.kinds = [[0,p.positions.length/3,9]];
  const g = p.geometry();
  return Array.from({length:6},(_,i)=>row(g,Math.floor(i/2)*58,0,i%2?70:-70));
}

// One cask at each end. Taller grain barrels, smaller dyed trade kegs.
function cargo(food) {
  const p = new Part(), b = new Part(), h = food?35:46, top = food?149:98;
  p.box(food?leaf:violet,0,0,0,116,h-1,113,food?lime:0x985dbc);
  for (const s of sides) p.face(food?straw:gold,rect(s*43,h,0,12,113));
  p.face(food?pine:gold,[[-54,3,57],[-36,3,57],[54,h-4,57],[36,h-4,57]]);
  if (HI) crateTrim(p,116,h-1,113,{metal:0x465062,rib:tint(food?leaf:violet),latch:gold});
  if (!food) {
    p.face(cream,rect(0,h,11,17,44));
    p.face(cream,[[-29,h,-8],[29,h,-8],[0,h,-42]]);
  }
  if (HI) {   // 胴のふくらんだ樽：一枚ずつの板、鉄のたが、へこんだふた、栓
    const N = 18, m = 10, R = v => 37+11.5*Math.sin(Math.PI*v), wood = food?0xb87a3a:0x7a4a86, q = fine(b);
    const at = (i,k,o) => { const a = (i+o)/N*2*PI, r = R(k/m)-(o<.1||o>.9 ? 1.1 : 0); return [r*sin(a),top*k/m,r*Math.cos(a)]; }, O = [0,.07,.35,.65,.93,1];
    for (let i=0;i<N;i++) for (let k=0;k<m;k++) for (let o=0;o<5;o++) q.face(shade(wood,(o===0||o===4 ? .55 : 1)*(.86+.2*Math.abs(sin(i*2.7)))),at(i,k,O[o]),at(i,k,O[o+1]),at(i,k+1,O[o+1]),at(i,k+1,O[o]));
    b.kinds = [[0,b.positions.length/3,1]]; const from = b.positions.length/3;
    const disc = (r,y) => Array.from({length:36},(_,i) => [r*sin(i/36*2*PI),y,r*Math.cos(i/36*2*PI)]), lip = [disc(37,top),disc(33.5,top+.6),disc(33,top-4)];
    for (let k=0;k<2;k++) for (let i=0;i<36;i++) { const j=(i+1)%36; q.face(shade(wood,k ? .6 : 1.15),lip[k][i],lip[k][j],lip[k+1][j],lip[k+1][i]); }
    b.face(food?straw:pine,disc(33.5,top-4)); for (let i=-2;i<=2;i++) { const w=Math.sqrt(33*33-i*i*169); rope(q,shade(wood,.55),[[i*13+6,top-3.6,-w*.9],[i*13+6,top-3.6,w*.9]],.5,4); }
    for (const v of [.07,.24,.76,.93]) { const y=top*v, r=R(v)+.9, h=top*.027, L=[[r-1,y-h],[r+.9,y-h],[r+.9,y+h],[r-1,y+h]].map(([a,e]) => disc(a+(v<.5 ? e-y : y-e)*.12,e)); for (let k=0;k<3;k++) for (let i=0;i<36;i++) { const j=(i+1)%36; q.face(k===1 ? 0x59657a : 0x343c4c,L[k][i],L[k][j],L[k+1][j],L[k+1][i]); } for (const g of [.2,.36]) rope(q,0xaebaca,[[(r+.4)*sin(g),y,(r+.4)*Math.cos(g)],[(r+2.2)*sin(g),y,(r+2.2)*Math.cos(g)]],1.3,8); }
    rope(q,0x5a3218,[[0,top*.5,47],[0,top*.5,53]],4.2,12);
    b.kinds.push([from,b.positions.length/3,9]); p.kinds = [[0,p.positions.length/3,9],...(p.kinds||[])];
  } else b.loft([cedar,slate,food?0xc3843e:plum,slate,oak],
    [[0,37],[17,46],[28,48],[top-14,48],[top,44],[top,37]]
      .map(([y,r])=>ring(0,y,0,r,r,6)),food?straw:pine);
  const lid = HI ? top-2.6 : top+1;
  if (!food) {
    b.face(cream,rect(0,lid,6,13,31));
    b.face(cream,[[-21,lid,-7],[21,lid,-7],[0,lid,-29]]);
  } else {
    b.face(leaf,[[0,lid,29],[20,lid,-6],[0,lid,-30],[-20,lid,2]]);
  }
  const crate = p.geometry(), barrel = b.geometry();
  return [row(crate,0),row(barrel,0,0,-104),row(crate,h),row(barrel,0,0,104),
    row(crate,2*h),row(crate,3*h)];
}

// Hides and dyed cloth laid across the lane, with pale cut ends.
function roll(p,c,y,z,r,end,bound=false) {
  if (HI) {
    // 巻いた布・毛皮。小口に渦、へりに段
    const q = fine(p), n = 26, S = (x,k) => Array.from({length:n},(_,i) => { const a = i/n*2*PI, o = r*k*(1+.02*Math.sin(a*2+z)); return [x,y+o*Math.cos(a),z+o*Math.sin(a)]; });
    for (let k=0; k<8; k++) { const a = S(-55+110*k/8,1+.02*Math.sin(k*2)), b = S(-55+110*(k+1)/8,1+.02*Math.sin(k*2+2)); for (let i=0; i<n; i++) q.face(shade(c,.94+.1*Math.sin(i*2.1)),a[i],a[(i+1)%n],b[(i+1)%n],b[i]); }
    for (const f of sides) { const a = S(f*55,1); p.face(end,f>0 ? a : a.slice().reverse()); rope(q,shade(c,.8),Array.from({length:44},(_,i) => { const g = i*.42, o = r*(.12+.84*i/43); return [f*55.6,y+o*Math.cos(g),z+o*Math.sin(g)]; }),1.1,4); }
    rope(q,shade(c,.72),[[-55,y+r*1.02,z+3],[0,y+r*1.04,z+3],[55,y+r*1.02,z+3]],1.2,5);
    for (const x of [-31,31]) rope(q,bound?gold:0xc9a066,Array.from({length:23},(_,i) => { const a = i/22*2*PI; return [x,y+(r+1)*Math.cos(a),z+(r+1)*Math.sin(a)]; }),bound?2.6:1.8,6);
    return;
  }
  const n = bound?6:5;
  const section = (x,radius) => Array.from({length:n},(_,i)=>{
    const a = 2*PI*(i+.5)/n;
    return [x,y+radius*cos(a),z+radius*sin(a)];
  });
  p.loft(c,[section(-55,r),section(55,r)],end,end);
  // Only the upper half of each binding is exposed between the bolts.
  if (bound) {
    for (const x of [-31,31]) {
      const a = section(x-5,r+1), b = section(x+5,r+1);
      for (const i of [4,5,0]) {
        const j = (i+1)%n;
        p.face(gold,[a[i],a[j],b[j],b[i]]);
      }
    }
  }
}

function merchandise(era) {
  const p = new Part();
  if (era<2) {
    p.box(plum,0,0,0,104,24,163,violet);
    for (const s of sides) roll(p,s<0?0x855336:0xac643a,34,s*57,17,straw);
    p.face(cream,rect(0,25,0,15,83));
    p.patch(gold,0,4,82,17,17);
    const hide = p.geometry(), pot = pottery(false);
    return [row(hide,0,0,-47),row(pot,0,-30,96),row(hide,48,0,-47),
      row(pot,0,30,110),row(hide,96,0,-47),row(hide,144,0,-47)];
  }
  if (era<4) {
    p.loft([plum,violet],[rect(0,0,0,114,150),rect(0,40,0,114,150),
      rect(0,58,0,102,119)],0x9856ae);
    for (const s of sides) {
      p.face(gold,rect(37*s,59,0,10,120));
      p.patch(gold,37*s,0,76,10,41);
    }
    p.patch(gold,0,27,76,21,14);
    if (HI) {   // 背と横：帯金・蝶番・板の継ぎ目・角の当て金・取っ手
      const q = fine(p), dark = shade(plum,.6);
      for (const s of sides) {
        const X = 37*s; rope(q,gold,[[X,58,-59],[X,41,-76],[X,2,-76]],4,8); rope(q,shade(gold,.8),[[X-9,41,-77],[X+9,41,-77]],3.4,12);
        for (const y of [10,25]) rope(q,shade(gold,1.15),[[X,y,-79],[X,y,-81]],2.2,8);
        for (const z of [-75,75]) rope(q,shade(gold,.85),[[57*s,1,z],[57*s,40,z]],3,8);
        rope(q,shade(gold,.9),[[57*s,25,-20],[63*s,24,-19],[65*s,15,-11],[65*s,15,11],[63*s,24,19],[57*s,25,20]],2.4,8);
        for (const y of [13,27]) rope(q,dark,[[57.3*s,y,-73],[57.3*s,y,73]],.8,5);
      }
      for (const y of [13,27]) rope(q,dark,[[-55,y,-75.3],[55,y,-75.3]],.8,5);
      rope(q,shade(violet,1.2),[[57,40,-75],[57,40,75],[-57,40,75],[-57,40,-75],[57,40,-75]],1.8,6);
    }
    const b = new Part();
    roll(b,0xb53664,27,0,30,cream,true);
    const chest = p.geometry(), bolt = b.geometry();
    return [row(chest,0,0,-66),row(bolt,0,0,93),row(chest,58,0,-66),
      row(bolt,54,0,93),row(chest,116,0,-66),row(bolt,108,0,93)];
  }
  if (era<6) return cargo(false);
  p.box(era===6?plum:0x403969,0,0,0,113,29,278,violet);
  for (const s of sides) {
    p.face(lilac,rect(48*s,30,0,11,277));
    p.patch(lilac,48*s,0,140,11,29);
    p.face(gold,rect(0,30,s*89,86,14));
  }
  p.patch(cream,-18,7,140,30,14);
  if (HI) { crateTrim(p,113,29,278,{metal:0x55407a,rib:0x5b3d86,latch:null,handle:false}); for (let i=0;i<9;i++) p.patch(0x221a33,-28+i*3.4,23,140.4,2,3); for (let i=0;i<3;i++) p.patch([0x52f0a0,0xffc94a,0x5ac8ff][i],-49+i*4,23,140.6,2.4,2.4); }
  const g = p.geometry();
  return Array.from({length:6},(_,i)=>row(g,31*i));
}

function build(era) {
  const model = yard(era);
  model.stacks = [timber(era),masonry(era),provisions(era),merchandise(era)];
  if (era>=6) {
    const p = new Part();
    p.patch(0x75ffff,23,8,141,21,13);
    model.status = p.geometry();
  }
  let height = 0;
  for (const stack of model.stacks) {
    for (const {geo,y} of stack) height = Math.max(height,y+geo.boundingBox.max.y);
  }
  model.height = height*.001;
  return model;
}

export function createStockpile(era) {
  era = Math.min(7,Math.max(0,Math.floor(era)||0));
  if (!cache.has(era)) cache.set(era,build(era));
  const model = cache.get(era);
  const group = new THREE.Group(), root = new THREE.Group();
  group.name = 'stockpile';
  root.scale.setScalar(.001);
  group.add(root);
  group.userData.height = model.height;

  function add(name,geo,material=matte,count=0) {
    const mesh = count ? new THREE.InstancedMesh(geo,material,count) : new THREE.Mesh(geo,material);
    mesh.name = name;
    mesh.castShadow = mesh.receiveShadow = material===matte;
    if (count) mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    root.add(mesh);
    return mesh;
  }
  add('yard',model.base);
  const tarp = add('tarp',model.tarp,cloth);
  const lamp = model.lamp && add('lantern',model.lamp,glow.clone());
  const status = model.status && add('status',model.status,glow.clone(),6);
  if (status) status.material.emissive.setHex(0x22ffbc);

  const tint = new THREE.Color(), matrix = new THREE.Matrix4(), size = new THREE.Vector3();
  const stacks = model.stacks.map((rows,k)=>{
    const batches = [];
    for (const geo of new Set(rows.map(r=>r.geo))) {
      const indices = [];
      for (let i=0;i<rows.length;i++) if (rows[i].geo===geo) indices.push(i);
      const mesh = add(kinds[k],geo,matte,indices.length);
      for (let j=0;j<indices.length;j++) {
        mesh.setColorAt(j,tint.setScalar(.83+.04*indices[j]));
      }
      batches.push({mesh,indices});
    }
    if (k===3 && status) batches.push({mesh:status,indices:batches[0].indices});
    return {rows,batches,level:0,from:0,target:0,elapsed:duration};
  });

  // Sorted slots in each batch let count hide the tail. Only the leading
  // partial row changes size, about its own point of contact with the pile.
  function pose(k) {
    const {rows,batches,level} = stacks[k];
    let height = deck;
    for (let b=0;b<batches.length;b++) {
      const {mesh,indices} = batches[b];
      let count = 0;
      while (count<indices.length && indices[count]<level) {
        const i = indices[count], r = rows[i];
        const scale = THREE.MathUtils.smoothstep(level-i,0,1);
        const lift = 8*sin(PI*scale);
        matrix.makeRotationY(r.turn).scale(size.setScalar(scale));
        matrix.setPosition(lane(k)+r.x,r.y+lift,r.z);
        mesh.setMatrixAt(count++,matrix);
        if (k===0) height = Math.max(height,r.y+lift+scale*r.geo.boundingBox.max.y);
      }
      mesh.count = count;
      mesh.visible = count>0;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingBox();
      mesh.computeBoundingSphere();
    }
    if (k===0) {
      const s = Math.min(1,(height-deck)/56);
      tarp.visible = s>0;
      tarp.scale.setScalar(s);
      tarp.position.set(lane(0),height+s,152*THREE.MathUtils.smoothstep(level,0,1));
    }
  }

  group.userData.setLevels = (levels,instant=false)=>{
    for (let k=0;k<stacks.length;k++) {
      const stack = stacks[k];
      const target = Math.round(6*Math.min(1,Math.max(0,levels[kinds[k]]||0)));
      if (!instant && target===stack.target) continue;
      stack.from = stack.level;
      stack.target = target;
      stack.elapsed = instant?duration:0;
      if (instant) {
        stack.level = target;
        pose(k);
      }
    }
  };

  let last = null;
  group.userData.animate = (t,life=1)=>{
    const dt = Math.max(0,t-(last??t));
    last = t;
    for (let k=0;k<stacks.length;k++) {
      const stack = stacks[k];
      if (stack.elapsed>=duration) continue;
      stack.elapsed = Math.min(duration,stack.elapsed+dt);
      stack.level = stack.elapsed===duration ? stack.target :
        stack.from+(stack.target-stack.from)*(stack.elapsed/duration);
      pose(k);
    }
    const phase = t+group.position.x*1.7+group.position.z*2.3;
    tarp.rotation.x = .09+life*(.08*sin(3*phase)+.045*sin(7*phase));
    if (lamp) lamp.material.emissiveIntensity = .84+life*(.16*sin(13*phase)+.09*sin(23*phase));
    if (status) status.material.emissiveIntensity = .8+.3*life*sin(4*phase);
  };
  group.userData.setLevels({},true);
  return group;
}
