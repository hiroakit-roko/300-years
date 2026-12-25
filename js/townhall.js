// Two-tile-square village centres. Dimensions in thousandths of a tile, plaza facing +Z.
import * as THREE from 'three';
import { glassy } from './pane.js';
import { trim as finish } from './models.js';
import { split, ripple } from './soft.js';
import { HI as FULL, thin } from './detail.js';
import { fineLoft, kindAttr, pool as wet } from './refine.js';
import { rope as cord } from './fine.js';
import { sweep, heights, DOME } from './curve.js';
import { figHead, figHair, figBeard, figHand, figPalm, figLimb, figShoe, shifted } from './figure.js';
import { crafted, flameify, roundRings, crease } from './detail.js';

export const TOWNHALLS = {
  townhall_primitive:  {name:'族長の大広間'},
  townhall_classical:  {name:'市民集会堂'},
  townhall_medieval:   {name:'時計塔の町役場'},
  townhall_industrial: {name:'煉瓦の市庁舎'},
  townhall_modern:     {name:'市民センター'},
  townhall_future:     {name:'天空の評議塔'},
};

const builders = {
  townhall_primitive:primitive, townhall_classical:classical, townhall_medieval:medieval,
  townhall_industrial:industrial, townhall_modern:modern, townhall_future:future,
};
/* 町役場は町に1つだけなので、スマホでも細かい作りを使う。スマホでは、小さすぎて見えない面を間引く */
const HI = true;
const cache = new Map();
const {sin, cos, PI} = Math, signs = [-1,1];
const oak = 0x613823, bark = 0x865031, timber = 0xb4733d, pine = 0xe2a760;
const rope = 0xffd58b, iron = 0x414958, steel = 0x8698a9, silver = 0xc2d1db;
const gold = 0xffbc36, blue = 0x1966e5, navy = 0x203d77, cream = 0xffedbd;
const bronze = 0xb67a37, stone = 0x988877, marble = 0xe3cead, ivory = 0xfff5d8;
const white = 0xf4fbfa, glass = 0x367c99, cyan = 0x55faff, sky = 0x70e1ff;
const slate = 0x38516c, shade = 0x283549, copper = 0x419988, tile = 0xc95c37;
const matte = crafted(new THREE.MeshStandardMaterial({vertexColors:true, roughness:.85})); if (HI) glassy(matte, [0x367c99, 0x307591, 0x428eac, 0x62b7ca, 0x336683, 0x5595b0, 0x1683b2, 0x146099], 1.5, 1);
const cloth = new THREE.MeshBasicMaterial({vertexColors:true, side:THREE.DoubleSide, toneMapped:false});
const glow = new THREE.MeshStandardMaterial({vertexColors:true, emissive:0xff9108, toneMapped:false});
const water = new THREE.MeshStandardMaterial({vertexColors:true, emissive:0x24bfff, roughness:.3});
const hologram = new THREE.MeshStandardMaterial({
  vertexColors:true, emissive:0x0ccfff, transparent:true, opacity:.77, depthWrite:false,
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

function disc(x,y,z,r,n) {
  return ring(0,0,0,r,n).map(([u,,v]) => [x+v,y+u,z]);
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

  loft(color, rings, cap=null, base=null) {
    if (fineLoft(this,color,rings,cap,base)) return;
    { const R_ = roundRings(rings); if (R_) { rings = R_; if (typeof color === 'function') { const f_ = color; color = (k,i) => f_(k,Math.floor(i/4)); } } }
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

  turn(colors,x,z,n,profile,cap=null,base=null) {
    this.loft(colors,profile.map(([y,r]) => ring(x,y,z,r,n)),cap,base);
  }

  box(c,x,y,z,w,h,d) {
    this.loft(c,[rect(x,y-h/2,z,w,d),rect(x,y+h/2,z,w,d)],c,c);
  }

  block(c,x,y,z,w,h,d,top=c) {
    this.loft(c,[rect(x,y,z,w,d),rect(x,y+h,z,w,d)],top);
  }

  front(c,x,y,z,w,h) {
    this.face(c,[[x-w/2,y,z],[x+w/2,y,z],[x+w/2,y+h,z],[x-w/2,y+h,z]]);
  }

  rod(c,a,b,r,n=4,cap=null) {
    const dir = new THREE.Vector3().fromArray(b).sub(new THREE.Vector3().fromArray(a)).normalize();
    const rot = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),dir);
    const v = new THREE.Vector3();
    this.loft(c,[a,b].map(([x,y,z]) => ring(0,0,0,r,n).map(([u,,w]) => {
      v.set(u,0,w).applyQuaternion(rot);
      return [x+v.x,y+v.y,z+v.z];
    })),cap,cap);
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.positions,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(this.colors,3));
    kindAttr(this,g);
    if (this.waves) {
      g.morphTargetsRelative = true;
      g.morphAttributes.position = this.waves.map(a => new THREE.Float32BufferAttribute(a,3));
      if (this.tints) g.morphAttributes.color = this.tints.map(a => new THREE.Float32BufferAttribute(a,3));
    }
    if (!FULL) thin(g,9);
    crease(g);
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }
}

export function createTownhall(id) {
  const key = typeof id==='string' && Object.hasOwn(builders,id) ? id : 'townhall_primitive';
  if (!cache.has(key)) {
    const parts = [];
    function part(name,x=0,y=0,z=0,material=matte) {
      const shape = new Part();
      parts.push({name,x,y,z,material,shape});
      return shape;
    }
    builders[key](part('body'),part('flags',0,0,0,cloth),part);
    cache.set(key,{parts:parts.map(({shape,...p}) => ({...p,geometry:shape.geometry()}))});
  }
  const model = cache.get(key);
  const group = new THREE.Group(), root = new THREE.Group(), rig = {};
  root.scale.setScalar(.001);
  group.add(root);
  for (const {name,x,y,z,material,geometry} of model.parts) {
    const mesh = new THREE.Mesh(geometry,material===matte || material===cloth ? material : material.clone());
    mesh.name = name;
    mesh.position.set(x,y,z);
    mesh.castShadow = mesh.receiveShadow = material===matte;
    root.add(mesh);
    rig[name] = mesh;
  }

  if (rig.fire) flameify(rig.fire);
  const {flags,fire,light,trim,pool,minute,hour,halo,globe} = rig;
  group.userData.animate = (t,life=0) => {
    const wind = 3.4*t+.38*sin(1.7*t);
    flags.morphTargetInfluences[0] = sin(wind);
    flags.morphTargetInfluences[1] = cos(wind);
    if (fire) {
      const flicker = .19*sin(t*15)+.12*cos(t*27);
      fire.scale.y = .7+.45*life+flicker;
      fire.rotation.y = .6*sin(6*t);
      fire.material.emissiveIntensity = .38+life*1.1+flicker;
    }
    if (light) light.material.emissiveIntensity = .16+life*(.92+.08*sin(2*t));
    if (pool) {
      pool.rotation.y = .23*t;
      pool.material.emissiveIntensity = .24+.24*life+.12*sin(4*t);
    }
    if (minute) {
      minute.rotation.z = -.78-t*.055;
      hour.rotation.z = 1.1-t*.055/12;
    }
    if (halo) {
      trim.material.emissiveIntensity = .22+.72*life;
      halo.rotation.y = .52*t;
      halo.material.emissiveIntensity = .35+.88*life+.12*sin(3*t);
      globe.position.y = 363+28*sin(1.85*t);
      globe.rotation.y = -.35*t;
      globe.material.emissiveIntensity = .3+.47*life+.12*cos(3*t);
    }
  };
  group.userData.animate(0,0);
  model.height ??= new THREE.Box3().setFromObject(group,true).max.y;
  group.userData.height = model.height;
  return finish(key,group);
}

// The two relative shapes are the sine and cosine components of a travelling
// wave. One mesh carries every standard, including the vertical wall hangings.
function banner(f,x,y,z,length,width,hanging=false) {
  const start = f.positions.length;
  const point = (u,v) => hanging ? [x+width*v,y-length*u,z] : [x+length*u,y+width*v,z+length*u*.24];
  // Weave the diamond into the blue field so the colours stay flush as it bends.
  const strip = (c,a,b,l,r,L,R) => {
    const points = [point(a,l),point(b,L)];
    if (L!==R) points.push(point(b,R));
    if (l!==r) points.push(point(a,r));
    f.face(c,points);
  };
  const folds=[0,.15,.375,.6,.75];
  for (let i=0; i<4; i++) {
    const a=folds[i], b=folds[i+1];
    for (const s of signs) {
      strip(gold,a,b,.42*s,.5*s,.42*s,.5*s);
      const h = i===2 ? .34 : 0, k = i===1 ? .34 : 0;
      strip(blue,a,b,h*s,.42*s,k*s,.42*s);
      if (h || k) {
        strip(white,a,b,h*s*.64,h*s,k*s*.64,k*s);
        strip(gold,a,b,0,h*s*.64,0,k*s*.64);
      }
    }
  }
  for (const s of signs) {
    strip(blue,.75,1,0,.42*s,.24*s,.42*s);
    strip(gold,.75,1,.42*s,.5*s,.42*s,.5*s);
  }
  if (HI) {
    const [P,C]=split(f.positions.slice(start),f.colors.slice(start),width*.085);
    f.positions.length=f.colors.length=start;
    for (let i=0; i<P.length; i+=3) { f.positions.push(P[i],P[i+1],P[i+2]); f.colors.push(C[i],C[i+1],C[i+2]); }
    const W=ripple(P,C,(px,py) => {
      const u=(hanging ? y-py : px-x)/length, v=hanging ? (px-x)/width : (py-y)/width;
      return [hanging ? u*.7:u,7.4*u+x*.005+v*.9,length*u*(hanging ? .06*(.4+.6*u) : .125)*(1+.35*v)];
    });
    f.waves ??= [[],[]];
    f.tints ??= [[],[]];
    for (const j of [0,1]) {
      for (const a of W.position[j]) f.waves[j].push(a);
      for (const a of W.color[j]) f.tints[j].push(a);
    }
    return;
  }
  f.waves ??= [[],[]];
  for (let i=start; i<f.positions.length; i+=3) {
    const u = (hanging ? y-f.positions[i+1] : f.positions[i]-x)/length;
    const a = 7*u+x*.005, r = length*u*(hanging ? .09 : .145);
    f.waves[0].push(0,0,r*cos(a));
    f.waves[1].push(0,0,-r*sin(a));
  }
}

function mast(p,f,x,z,base,top,length,width,c=steel) {
  const r = length*.043;
  if (length<200) {
    p.turn([c,gold],x,z,5,[[base,r*1.6],[top-27,r],[top,r*1.48]],gold);
  } else {
    p.turn([c,gold,c,gold,gold],x,z,6,[[base,r*1.5],[base+45,r*1.5],[base+66,r],
      [top-56,r*.69],[top-37,r*1.32],[top,2]],gold);
  }
  banner(f,x,top-67-width/2,z,length,width);
}

function yard(p,ground,edge) {
  const outline = [[-838,930],[838,930],[930,838],[930,-838],[838,-930],[-838,-930],[-930,-838],[-930,838]];
  p.loft(edge,[0,10].map(y => outline.map(([x,z]) => [x,y,z])),ground);
}

function paving(p,colors,cols=9,rows=5) {
  const w = 1730/cols, d = 950/rows;
  for (let j=0; j<rows; j++) {
    for (let i=0; i<cols; i++) {
      const x = (i+.5-cols/2)*w;
      p.face(colors[(i*7+j*3+i*j)%colors.length],rect(x,12,(j+.5)*d-80,w-6,d-6));
    }
  }
}

function flames(part,x,y,z) {
  const fire = part('fire',x,y,z,glow);
  for (const [u,v,h,r] of [[-49,-9,122,41],[10,-20,198,63],[43,28,94,38],[-17,42,132,42]]) {
    fire.loft([0xff7818,gold],[ring(u,0,v,r*.72,5),ring(u,h*.36,v,r,5),ring(u-23,h,v,3,5)],cream);
  }
}

function primitive(p,f,part) {
  yard(p,0xc69c61,0x996942);
  p.face(0xad7849,ring(0,12,481,383,14));
  const hide = 0xe7b16a, sand = 0xf6d292, ochre = 0xc48848;
  // Sewn hide panels, a folded eave and an open, dark smoke vent.
  const rows = [[10,449],[321,427],[326,496],[409,442],[788,133],[825,107],[822,79],[742,81]]
    .map(([y,r]) => ring(0,y,-360,r,12));
  for (let i=0; i<12; i++) {
    const k=(i+1)%12, skin=[hide,sand,hide,ochre][i%4];
    const colors=[i%2 ? hide : ochre,oak,skin,skin,bark,pine,oak];
    for (let j=0; j<7; j++) {
      const a=rows[j], b=rows[j+1];
      p.face(colors[j],[a[i],a[k],b[k],b[i]]);
    }
    const [x,,z]=rows[0][i], [u,,v]=rows[2][i];
    p.rod(bark,[x,10,z],[u,363,v],22,5,pine);
    const [a,,b]=rows[4][i];
    p.rod(i%2 ? bark : timber,rows[3][i],[a*.66,892,-360+(b+360)*.66],14,4,pine);
    const [l,,m]=rows[3][k];
    p.face(i%2 ? navy : cream,[[rows[3][i][0],414,rows[3][i][2]],[l,414,m],
      [(u+rows[2][k][0])*.32,570,-360+(v+rows[2][k][2]+720)*.32]]);
  }
  p.face(0x382836,rows.at(-1));
  p.front(0x412b28,0,11,76,221,285);
  for (const s of signs) {
    p.rod(oak,[s*116,10,129],[s*128,365,79],23,5,pine);
    const flap=[[116*s,15,136],[202*s,35,86],[114*s,310,94]];
    p.face(sand,s>0 ? flap : flap.reverse());
    p.rod(rope,[s*105,305,110],[s*143,305,110],33,6);
  }
  p.rod(timber,[-179,309,113],[179,309,113],27,6,pine);
  p.block(bark,0,12,145,258,19,111,pine);

  for (const [x,z] of [[-639,-609],[639,-609],[643,-25]]) {
    p.turn([x<0 ? sand : hide,navy,cream,z===-25 ? sand : ochre],x,z,9,[[10,215],[142,158],[178,142],
      [195,135],[454,20]],oak);
    p.face(oak,[[x-76,11,z+208],[x+76,11,z+208],[x,226,z+130]]);
    for (const dx of signs) p.rod(bark,[x+dx*157,11,z+141],[x-dx*37,534,z-29],14,4,pine);
  }

  // Pegged hides on two freestanding drying racks.
  for (const s of signs) {
    const cx=s*673;
    for (const dx of signs) {
      const a=cx+dx*129;
      p.rod(bark,[a,10,522],[a,335,423],17,5,pine);
      p.rod(timber,[a,10,329],[a,318,449],15,4,pine);
    }
    p.rod(oak,[cx-158,302,439],[cx+158,302,439],17,5,pine);
    for (const dx of signs) {
      const a=cx+dx*55;
      p.loft(dx<0 ? sand : ochre,[rect(a,92+dx*24,485,69,10),rect(a,231,453,103,12),
        rect(a,318,440,84,26)],hide);
    }
  }
  // Eagle totem with a hooked beak, outstretched wings and painted collars.
  const x=-623, z=-36;
  p.turn([oak,timber,navy,gold,bark,pine,navy,timber,blue,gold,oak],x,z,8,
    [[10,112],[116,91],[292,80],[354,88],[380,82],[686,69],[754,85],
      [814,86],[1053,81],[1122,77],[1152,71],[1496,34]],pine);
  for (const s of signs) {
    const wing = (a,y,h) => rect(x+s*a,y,z,125,h);
    p.loft([navy,blue,gold],[wing(87,829,62),wing(148,928,74),wing(165,989,70),
      wing(174,1016,76)],pine,oak);
    p.face(cream,disc(x+s*35,991,z+80,24,7));
    p.face(navy,disc(x+s*35,991,z+81,12,6));
    p.rod(pine,[x+s*55,1016,z],[x+s*94,1129,z],24,4,oak);
    p.rod(timber,[x+s*73,477,z],[x+s*65,602,z+47],34,5,pine);
    p.face(gold,disc(x+s*33,620,z+75,24,7));
    p.face(oak,disc(x+s*33,620,z+76,11,5));
  }
  p.loft(pine,[rect(x,502,z+86,55,73),rect(x,612,z+62,31,41)],timber);
  p.front(oak,x,421,z+78,89,47);
  for (const u of [-31,0,31]) p.front(cream,x+u,429,z+79,18,32);
  p.loft(gold,[rect(x,856,z+151,9,17),rect(x,944,z+94,61,115)],pine);
  p.turn([gold,pine],x,z,6,[[1483,47],[1518,54],[1560,5]],gold);
  banner(f,x,1326,z,492,238);

  for (const [i,[u,,v]] of ring(0,0,481,155,11).entries()) {
    p.turn([i%2 ? stone : iron,0xb2a18b],u,v,5,[[12,47],[45,45],[69+sin(3*i)*11,31]],marble);
  }
  for (const s of signs) p.rod(oak,[-94,57,481+s*78],[94,57,481-s*78],33,6,pine);
  flames(part,0,66,481);
  for (const a of [-1.34,1.34,0]) {
    const log = u => [310*sin(a)+u*cos(a),59,481+310*cos(a)-u*sin(a)];
    p.rod(bark,log(-142),log(142),50,7,pine);
  }
}

function classical(p,f,part) {
  yard(p,0xb49c7e,stone);
  paving(p,[0xe6cfab,0xdac29c,0xf0dab3,0xe3c9a1]);
  for (let i=0; i<4; i++) p.block(i%2 ? marble : 0xc3ae92,0,12+i*42,-327,1680-78*i,42,1078-80*i,ivory);
  p.block(0xc6a980,0,180,-363,1084,514,505);
  for (const s of signs) {
    p.front(bronze,0,180,-363+s*254,s*295,381);
    p.front(oak,0,180,-363+s*256,s*13,381);
    p.box(cream,0,578,-363+s*267,354,34,38);
    for (const x of [-407,407]) p.front(navy,x,288,-363+s*255,s*103,235);
  }
  // Six columns across each portico. The outer rows continue down the sides.
  for (const z of [19,-675,-212,-444]) {
    for (const x of [-647,-392,-137,137,392,647]) {
      if (z!==19 && z!==-675 && Math.abs(x)<647) continue;
      p.block(marble,x,180,z,161,33,161);
      p.turn([marble,ivory,marble],x,z,6,[[213,76],[246,62],[625,52],[666,76]]);
      p.box(ivory,x,679,z,160,30,160);
    }
  }
  p.box(marble,0,716,-328,1508,46,859);
  p.box(navy,0,774,-328,1486,70,854);
  for (const s of signs) {
    for (let i=-7; i<=7; i++) p.front(gold,i*98,753,-328+s*428,s*34,44);
    for (let i=-3; i<=3; i++) p.box(cream,s*745,774,-328+i*120,16,68,44);
  }
  p.box(ivory,0,823,-328,1560,30,898);
  const pediment = z => [[-778,838,z],[778,838,z],[0,1146,z]];
  p.loft(marble,[pediment(-769),pediment(113)],ivory,ivory);
  for (const s of signs) {
    const z=-328+s*443;
    p.face(navy,[[-607*s,864,z],[607*s,864,z],[0,1103,z]]);
    p.face(gold,disc(0,954,z+s,79,12).map(([x,y,d]) => [s*x,y,d]));
    for (const side of signs) {
      p.front(gold,side*265,904,z+s,185*s,18);
      p.front(gold,side*212,942,z+s,104*s,13);
    }
    // Overlapping courses of clay tile with raised joints.
    for (let i=0; i<5; i++) {
      const x=161*i, y=1184-64*i;
      const row = z => [[x,y-34],[x+161,y-98],[x+161,y-64],[x,y]]
        .map(([a,b]) => [s*a,b,z]);
      const ends=[row(-796),row(140)];
      if (s<0) ends.reverse();
      p.loft(i%2 ? tile : 0xe07740,ends,tile,tile);
      for (let j=0; j<9; j++) {
        const d=-776+104*j+(i%2)*43;
        p.face(0xa6412b,[[s*x,y+2,d],[s*(x+161),y-62,d],[s*(x+161),y-62,d-10*s],[s*x,y+2,d-10*s]]);
      }
    }
  }
  p.box(0xaa482c,0,1184,-328,66,45,977);
  mast(p,f,0,-345,1190,1840,483,260,bronze);

  // Bronze orator with one arm raised and a scroll held against the robe.
  const x=-598, z=508;
  p.block(marble,x,12,z,262,42,251,ivory);
  p.block(0xc4aa85,x,54,z,193,187,182);
  p.box(ivory,x,261,z,235,42,224);
  p.front(bronze,x,105,z+92,131,76);
  if (HI) orator(p,x,282,z);
  else {
    p.turn([copper,0x28685d,copper],x,z,7,[[282,82],[410,51],[499,72],[527,32]],copper);
    p.turn([copper,0x6eb99d],x,z,6,[[517,26],[581,52],[615,34]],copper);
    p.rod(copper,[x-47,488,z],[x-134,626,z+19],23,5,copper);
    p.rod(copper,[x+48,491,z],[x+91,401,z+39],26,5,copper);
    p.rod(gold,[x+86,418,z+62],[x+39,499,z+91],14,5,cream);
  }

  p.block(marble,0,12,479,293,44,293,ivory);
  p.turn([bronze,marble,gold,bronze],0,479,8,[[56,119],[86,89],[220,69],[230,155],[286,170]],oak);
  flames(part,0,286,479);
  for (const [a,b] of [[523,406],[685,487],[485,593]]) {
    if (HI) p.turn([tile,tile,tile,0xe08b52,0xe08b52,navy,navy,tile,tile,tile,bronze,bronze],a,b,9,[[12,34],[44,52],[78,65],[100,71],[112,72],[122,71],[133,67],[146,57],[158,46],[173,35],[191,30],[203,35],[212,44]],oak);
    else p.turn([tile,0xe08b52,navy,tile,bronze],a,b,7,[[12,34],[106,71],[131,68],[154,49],
      [191,29],[212,44]],oak);
    for (const s of signs) {
      if (HI) { cord({face:(c,...q) => p.face(c,q)},tile,[[58,122],[72,138],[83,156],[88,174],[83,190],[69,199],[51,199],[34,193],[22,186]].map(([x,y]) => [a+s*x,y,b]),10,14); continue; }
      p.rod(tile,[a+s*53,130,b],[a+s*86,185,b],12,4,cream);
      p.rod(tile,[a+s*86,185,b],[a+s*28,185,b],12,4);
    }
  }
}

// 緑青の銅像：ひだの深い長衣に肩布、月桂冠、片手を挙げて巻物を抱える弁論家
function orator(p,x,y,z) {
  const S = 2.02, from = p.positions.length/3, lum = c => (((c>>16)&255)*.3+((c>>8)&255)*.59+(c&255)*.11)/255;
  const mix = (a,b,t) => [16,8,0].reduce((v,s) => v | (Math.round(((a>>s)&255)*(1-t)+((b>>s)&255)*t)<<s),0);
  const q = {hard:true,noDigits:true,face:(c,...v) => p.face(mix(0x1c5348,0x74c4ae,Math.min(1,Math.max(0,lum(c)))),v.map(([a,b,d]) => [x+a*S,y+b*S,z+d*S]))};
  const base = 0x9a9a9a, sm = (a,b,t) => { const u=Math.min(1,Math.max(0,(t-a)/(b-a))); return u*u*(3-2*u); };
  // 長衣。すそへ深くなるひだを、左右で流れを変えて刻む
  const body = [[1,27,21],[5,26,20],[30,23,17.5],[58,20.5,15.5],[74,18,13.6],[84,18.6,14],[100,22.5,15.4],[112,24,14.4],[120,21,12],[126,12,8.6],[131,7.4,7],[139,6.6,6.6]], n = 84;
  const rows = []; for (let i=0; i<body.length-1; i++) for (let k=0; k<3; k++) { const t=k/3, a=body[i], b=body[i+1]; rows.push(a.map((v,j) => v+(b[j]-v)*t)); } rows.push(body.at(-1));
  const fold = (a,h) => (1-sm(66,118,h))*(.62*sin(a*13+.9*sin(a*2+h*.02))+.38*sin(a*21+h*.03+1.3));
  const at = rows.map(([h,w,d]) => Array.from({length:n},(_,i) => { const a=i/n*2*PI, f=1+.085*fold(a,h), hip=2.2*sm(20,66,h)*(1-sm(84,120,h)); return [sin(a)*w*f+hip,h,cos(a)*d*f+2.4*sm(0,30,h)*(1-sm(50,80,h))*Math.max(0,sin(a+.5))]; }));
  for (let r=0; r<at.length-1; r++) for (let i=0; i<n; i++) { const j=(i+1)%n, g=.5+.4*fold((i+.5)/n*2*PI,rows[r][0]), v=Math.round(255*g); q.face(v<<16|v<<8|v,at[r][i],at[r][j],at[r+1][j],at[r+1][i]); }
  // 左肩から右腰へ回る肩布。何本もの折り目を重ねる
  const girth = h => { let i=0; while (i<body.length-2 && body[i+1][0]<h) i++; const a=body[i], b=body[i+1], t=(h-a[0])/(b[0]-a[0]); return [a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]; };
  for (let k=0; k<9; k++) {
    const P = Array.from({length:41},(_,i) => { const a=i/40*2*PI, h=88+30*sin(a+.35)-k*4.6*(1.05-.55*sin(a+.35))+1.1*sin(a*7+k), [w,d]=girth(Math.min(119,Math.max(4,h))); return [sin(a)*(w+1.7),h,cos(a)*(d+1.7)]; });
    cord(q,k%2 ? 0x707070 : 0xc2c2c2,P,t => 2.5+.5*sin(t*19+k),7);
  }
  for (let k=0; k<6; k++) cord(q,k%2 ? 0x6a6a6a : 0xb8b8b8,[[17+k*1.6,119-k,8-k*3],[23+k*1.2,96,11-k*3.4],[24+k*1.3,66,11-k*3.2],[23+k*1.7,40-k*2.4,10-k*3]],t => 1.9+1.2*t,7);
  // 挙げた右腕と、巻物を抱える左腕
  figLimb(q,0xa8a8a8,[-20,115,1],[-40,128,7],[[0,7.2],[.35,6.9],[1,5]]); figLimb(q,0xb0b0b0,[-40,128,7],[-45,155,14],[[0,5.1],[.3,5.4],[1,3.4]]);
  for (let k=0; k<4; k++) cord(q,k%2 ? 0x777777 : 0xc0c0c0,Array.from({length:13},(_,i) => { const a=i/12*2*PI; return [-27-k*2+1.5*cos(a)-3*sin(a)*.6,119.4+k*1.3+7.6*sin(a),3+k*.6+7.6*cos(a)]; }),1.3,6);
  shifted(q,-46,158,15,o => { const f=o.face; const k=.78; figPalm({hard:true,face:(c,...v) => f.call(o,c,...v.map(([a,b,d]) => [a*k,d*k,-b*k+2]))},0xb4b4b4,1,1); });
  figLimb(q,0x8c8c8c,[20,114,1],[29,90,7],[[0,7.6],[.4,7.2],[1,5.6]]); figLimb(q,0xb0b0b0,[29,90,7],[15,94,23],[[0,5.6],[.4,5.2],[1,3.5]]);
  shifted(q,13,95,24,o => figHand(o,0xb4b4b4,1,.8));
  figLimb(q,0xd8d8d8,[12,80,25],[14,112,23],[[0,3.4],[1,3.4]],16); for (const h of [84,108]) cord(q,0x555555,Array.from({length:17},(_,i) => { const a=i/16*2*PI; return [12+(h-80)/16+3.7*sin(a),h,25-(h-80)/16+3.7*cos(a)]; }),.6,5);
  // 頭・ひげ・月桂冠
  shifted(q,0,135,1.5,o => { figHead(o,0xb0b0b0,0x606060,{eye:0x8a8a8a,stern:true}); figHair(o,0x8a8a8a,{seed:3}); for (let i=0; i<26; i++) { const u=i/25*2-1, c=Math.cos(u*1.35), X=12*sin(u*1.35); for (let j=0; j<2; j++) cord(o,(i+j)%2 ? 0x6e6e6e : 0x9c9c9c,[[X*.95,3.6+5.4*u*u+j*-1.6,11.2*c+.4],[X*.9,-.5+4*u*u-j*2,12*c+.9],[X*.72+1.2*sin(i*2.1),-5.4+6*u*u-j*2.6,10.6*c+.8]],t => 1.5*(1-t)+.35,5); }
    for (const s of signs) cord(o,0x7c7c7c,[[0,7,13.2],[s*2.6,6.4,12.9],[s*4.6,4,11.6]],t => 1.05-.5*t,5);
    for (const s of signs) for (let i=0; i<9; i++) { const a=.35+i*.27, X=s*sin(a)*13.4, Z=cos(a)*14.2, T=[X*1.12-s*3.4*cos(a),21.5+(i%2)*2.4,Z*1.12+3.4*sin(a)]; for (const u of [-1,1]) { cord(o,u>0 ? 0xe2e2e2 : 0xbcbcbc,[[X,18.6,Z],[(X+T[0])/2,20+u*1.6,(Z+T[2])/2],[T[0],T[1]+u*1.6,T[2]]],t => 1.3*sin(PI*Math.min(1,t*.86+.14))+.08,5); } } });
  for (const s of signs) { figLimb(q,0xb4b4b4,[s*10,5,12],[s*10,3.4,27],[[0,6.6],[.6,5.6],[1,3.6]]); for (let i=0; i<5; i++) cord(q,0xc4c4c4,[[s*(5.6+i*2.2),3.6,26],[s*(5.4+i*2.3),2.2,31.5-Math.abs(i-(s>0 ? 1 : 3))*.9]],1.5,6); for (const d of [15,21]) cord(q,0x5c5c5c,[[s*10-6.6,2,d],[s*10-4,8.6,d],[s*10,10.6,d-.5],[s*10+4,8.6,d],[s*10+6.6,2,d]],.9,5); }
  (p.kinds ||= []).push([from,p.positions.length/3,9]);
}

// Clock and arched openings face out from the tower.
function clock(p,part,y,z,r) {
  const from = p.positions.length/3;
  p.loft(bronze,[disc(0,y,z,r,16),disc(0,y,z+21,r,16)],gold);
  p.face(ivory,disc(0,y,z+23,r*.88,16));
  for (let i=0; i<12; i++) {
    const a=i*PI/6;
    p.face(navy,[[.66,-.05],[.81,-.05],[.81,.05],[.66,.05]]
      .map(([u,v]) => [r*(u*cos(a)-v*sin(a)),y+r*(u*sin(a)+v*cos(a)),z+25]));
  }
  part('hour',0,y,z+27).front(shade,0,-12,0,19,r*.58);
  part('minute',0,y,z+30).front(navy,0,-14,0,12,r*.83);
  p.face(bronze,disc(0,y,z+33,15,7));
  if (HI) (p.kinds ||= []).push([from,p.positions.length/3,9]);   // 塗りの文字盤
}

function arch(x,y,z,r,h,n=6) {
  const path=[[x-r,y,z],[x+r,y,z]];
  for (let i=0; i<=n; i++) path.push([x+r*cos(i*PI/n),y+h+r*sin(i*PI/n),z]);
  return path;
}

function sideWindow(p,s,x,y,z,r,h) {
  const side = points => points.map(([u,v,d]) => [s*d,v,z-s*u]);
  p.face(HI ? glass : navy,side(arch(0,y,x,r,h,HI ? 12 : 4)));
  if (HI) {   // 石の縁・桟・窓台
    const strip=(a,b,w,c=cream,d=2.5) => { const [dx,dy]=[b[0]-a[0],b[1]-a[1]], l=Math.hypot(dx,dy) || 1, nx=-dy/l*w, ny=dx/l*w; p.face(c,side([[a[0]-nx,a[1]-ny,x+d],[b[0]-nx,b[1]-ny,x+d],[b[0]+nx,b[1]+ny,x+d],[a[0]+nx,a[1]+ny,x+d]])); };
    strip([0,y],[0,y+h+r],4.5); strip([-r,y+h*.5],[r,y+h*.5],4);
    const rim=[[-r,y,0],...arch(0,y,0,r,h,12).slice(2).reverse(),[r,y,0]]; for (let i=1; i<rim.length; i++) strip(rim[i-1],rim[i],7,marble,3.5);
  }
  for (const b of [y+8,y+h]) {
    p.face(marble,side([[-r-8,b-8,x+2],[r+8,b-8,x+2],[r+8,b+8,x+2],[-r-8,b+8,x+2]]));
  }
}

function fountain(p,part,kind) {
  const modern=kind==='modern', metal=kind==='industrial';
  const c=metal ? 0x31545c : modern ? white : marble;
  const z=518, r=modern ? 253 : 209;
  p.turn([stone,c,c,slate],0,z,12,[[12,r],[56,r],[91,r+10],[91,r-21],[59,r-21]]);
  const pool=part('pool',0,0,z,water);
  wet((c,q) => pool.face(c,q),0,65,0,r-20,{deep:0x1a78b0,light:0x55b8e0});
  if (!modern) {
    p.turn([c,c,c,c,metal ? bronze : ivory],0,z,8,
      [[61,77],[109,50],[215,28],[242,122],[268,133],[268,114]],glass);
    if (metal) p.turn([c,c,bronze],0,z,7,[[267,36],[351,19],[382,75],[396,73]],glass);
  }
  const y=modern ? 65 : metal ? 395 : 268;
  pool.turn([0x36bcf4,sky],0,0,6,[[y,19],[y+91,13],[y+128,27]],white);
  for (let i=0; i<6; i++) {
    const a=i*PI/3;
    pool.loft([sky,0x42bcf5,sky],[[y,14],[y+76,76],[y+44,124],[65,r-49]]
      .map(([h,d]) => ring(d*sin(a),h,d*cos(a),modern ? 13 : 8,4)));
  }
}

function stall(p,x,c) {
  const z=457;
  p.block(timber,x,12,z+63,279,105,100,pine);
  for (const s of signs) {
    p.block(oak,x+s*129,12,z-88,19,255,19);
    p.block(bark,x+s*129,12,z+95,18,214,18);
  }
  for (let i=-2; i<=2; i++) {
    const u=x+i*62, fabric=i%2 ? cream : c;
    p.face(fabric,[[u-31,211,z+134],[u+31,211,z+134],[u+31,278,z-124],[u-31,278,z-124]]);
    p.front(fabric,u,171,z+134,62,40);
    p.face(fabric,[[u-31,172,z+134],[u,154,z+134],[u+31,172,z+134]]);
    p.turn(i%2 ? gold : 0x80a938,u,z+62,4,[[117,31],[147,24]],i%2 ? rope : 0xb3ce55);
  }
}

function medieval(p,f,part) {
  yard(p,stone,oak);
  paving(p,[0xb8ab95,0xd2c3a8,0xc6b49d,0xada394],13,8);
  p.block(stone,0,10,-421,1450,348,731);
  p.box(cream,0,542,-370,1462,364,845);
  p.box(oak,0,359,-370,1510,52,865);
  for (let i=-2; i<=2; i++) {
    p.face(shade,arch(i*260,94,-789,66,131).reverse());
    p.front(marble,i*260,81,-790,-161,21);
  }
  for (const s of signs) {
    const z=-370+s*424;
    for (let i=-3; i<=3; i++) {
      const x=i*203;
      p.front(oak,x,409,z,s*119,237);
      p.front(glass,x,431,z+s,s*86,189);
      p.front(pine,x,433,z+2*s,s*11,188);
      p.front(pine,x,546,z+2*s,s*86,13);
      p.box(bark,x-101,539,z,33,312,28);
    }
    p.box(oak,0,685,z,1490,41,46);
    for (const d of [-648,-418,-188]) sideWindow(p,s,728,88,d,62,138);
    sideWindow(p,s,737,756,-370,78,114);
    p.box(bark,708,539,z,33,312,28);
    p.box(oak,734*s,684,-370,41,43,815);
    for (const u of signs) {
      p.rod(bark,[734*s,394,-366],[734*s,684,-370+u*376],29);
      p.box(oak,734*s,546,-370+u*397,42,359,47);
    }
    p.face(cream,[[734*s,704,-370+413*s],[734*s,704,-370-413*s],[734*s,1155,-370]]);
    p.box(oak,734*s,1021,-370,35,164,33);
  }

  // A shaded walk behind five open stone arches.
  p.front(oak,0,12,-54,277,314);
  for (let i=0; i<=5; i++) {
    const x=-680+i*272;
    p.block(marble,x,12,56,79,194,104);
    p.box(ivory,x,195,56,103,30,119);
    if (i===5) break;
    const curve=arch(x+136,0,112,97,199).slice(2);
    for (let j=0; j<6; j++) {
      const a=curve[j], b=curve[j+1];
      p.face(j%2 ? marble : 0xc5b295,[b,a,[a[0],336,112],[b[0],336,112]]);
      p.face(stone,[a,b,[b[0],b[1],4],[a[0],a[1],4]]);
    }
    p.front(marble,x,201,112,78,135);
  }
  p.front(marble,680,201,112,78,135);
  for (const s of signs) {
    const roof = x => [[x,665,-370+s*485],[x,716,-370+s*485],[x,1214,-370],[x,1160,-370]];
    const ends = [roof(-798),roof(798)];
    if (s>0) ends.reverse();
    p.loft(0x315685,ends,navy,navy);
    for (let j=1; j<5; j++) {
      p.box(0x47719a,0,716+j*100,-370+s*(485-97*j),1594,14,21);
    }
    for (const x of [-538,538]) {
      const gable = z => [[x-104,791,z],[x+104,791,z],[x,988,z]];
      const d=-370+s*313;
      p.loft(HI ? navy : bark,[gable(d-120),gable(d+120)],cream,cream);
      p.front(HI ? glass : navy,x,804,-370+s*434,s*74,105);
    }
    p.rod(bronze,[s*310,674,151],[s*503,674,151],14,4,gold);
    p.box(bronze,s*406,674,105,20,22,99);
    banner(f,s*406,674,151,395,141,true);
  }
  p.box(bronze,0,1208,-370,1637,43,51);
  // Projecting clock bay, open belfry and a flared slate spire.
  const z=-175;
  p.block(0xc4ad89,0,680,z,376,630,376);
  for (const s of signs) {
    for (const u of signs) p.block(oak,s*174,680,z+u*175,39,619,39);
    p.box(pine,0,927+s*50,z,398,25,400);
  }
  clock(p,part,1140,14,142);
  p.box(oak,0,1309,z,441,54,441);
  for (const s of signs) for (const u of signs) p.block(bark,153*s,1336,z+153*u,46,207,46);
  p.turn([bronze,gold,bronze],0,z,8,[[1367,105],[1402,78],[1481,63],[1522,29]],gold,oak);
  p.turn(gold,0,z,5,[[1346,19],[1371,29]],gold,gold);
  p.box(timber,0,1552,z,393,49,393);
  p.loft([navy,0x285083,slate],[rect(0,1569,z,497,497),rect(0,1641,z,335,335),
    rect(0,1892,z,67,67),rect(0,1931,z,27,27)],gold,navy);
  mast(p,f,0,z,1918,2210,396,178,bronze);
  fountain(p,part,'medieval');
  stall(p,-642,0x299979);
  stall(p,642,0xe18a24);
}

function lamps(p,light,x,z,gas) {
  for (const s of signs) {
    const a=s*x;
    p.turn([iron,gas ? bronze : steel,iron],a,z,5,[[12,43],[71,29],[92,15],[378,11]],iron);
    if (gas) {
      p.turn(iron,a,z,4,[[369,19],[395,47]],iron);
      light.turn(cream,a,z,4,[[395,41],[485,55]],cream);
      p.turn([iron,bronze],a,z,4,[[484,73],[524,23],[552,4]],gold,iron);
    } else {
      p.box(steel,a-s*41,379,z,116,20,42);
      light.box(white,a-s*71,358,z,69,23,39);
    }
  }
}

function industrial(p,f,part) {
  const brick=0xad5840, zinc=0x3a5062, z=-397;
  yard(p,0x8b8580,iron);
  paving(p,[0xc3b7a7,0xb5b1a9,0xc9bfae,0xb3a69a]);
  p.block(stone,0,10,z,1536,122,811);
  p.block(brick,0,132,z,1498,712,770);
  for (const y of [139,477,825]) p.box(marble,0,y,z,1547,39,815);
  for (const s of signs) {
    for (const u of signs) {
      p.block(marble,s*730,135,z+367*u,65,698,65);
      p.block(0x894737,s*566,941,z+189*u,87,309,99);
      p.box(marble,s*566,1247,z+189*u,110,41,121);
    }
    for (let i=-2; i<=2; i++) {
      for (const y of [193,531]) {
        sideWindow(p,s,752,y,z+i*134,47,163);
      }
    }
    for (let i=-3; i<=3; i++) {
      if (i===0 && s>0) continue;
      for (const y of [191,529]) {
        const x=i*203;
        const opening=(r,d) => arch(x,y,z+s*d,r,172);
        const trim=opening(83,387), pane=opening(64,390);
        p.face(marble,s>0 ? trim : trim.reverse());
        p.face(glass,s>0 ? pane : pane.reverse());
        p.front(cream,x,y,z+s*392,12*s,235);
        p.front(cream,x,y+163,z+s*392,130*s,14);
        p.front(ivory,x,y-14,z+s*392,s*174,24);
      }
    }
  }
  p.box(ivory,0,864,z,1596,44,897);
  p.loft([zinc,slate],[rect(0,886,z,1590,889),rect(0,1137,z,1373,682),
    rect(0,1193,z,1050,385)],copper);
  for (const s of signs) {
    for (const x of [-504,-302,302,504]) {
      const d=z+s*402;
      p.block(marble,x,949,d,124,121,92);
      p.front(HI ? glass : navy,x,955,d+47*s,87*s,92);
      if (HI) { p.front(cream,x,955,d+49*s,7*s,92); p.front(cream,x,998,d+49*s,87*s,7); for (const e of signs) p.front(marble,x+e*46,949,d+50*s,11*s,106); p.front(marble,x,1044,d+50*s,103*s,11); p.front(marble,x,945,d+52*s,112*s,12); }
      const gable = a => [[x-82,1070,a],[x+82,1070,a],[x,1135,a]];
      p.loft(copper,[gable(d-59),gable(d+59)],copper,copper);
    }
  }
  // Central entrance and clock tower rise through the broken mansard.
  for (let i=0; i<4; i++) p.block(stone,0,12+29*i,158-i*27,493-19*i,29,258-54*i,marble);
  p.block(brick,0,128,-127,413,1276,431);
  p.face(oak,arch(0,128,91,121,172));
  p.front(gold,0,128,93,12,252);
  p.face(glass,arch(0,532,91,106,161));
  for (const s of signs) {
    p.block(marble,s*170,128,103,64,736,83);
    p.block(ivory,s*173,890,76,56,533,53);
    p.front(cream,s*37,533,93,16,242);
    sideWindow(p,s,209,1190,-127,73,107);
  }
  p.face(HI ? glass : navy,arch(0,1190,-345,73,107).reverse());
  if (HI) { p.front(cream,0,1190,-347,-7,178); for (const y of [1236,1290]) p.front(cream,0,y,-347,-144,7); for (const x of [-37,37]) p.front(cream,x,1190,-347,-5,168); for (const x of [-79,79]) p.front(marble,x,1184,-348,-14,114); p.front(marble,0,1182,-349,-178,13); }
  p.front(ivory,0,1181,-347,-169,19);
  for (const y of [464,866,1014,1422]) p.box(ivory,0,y,-127,472,52,485);
  clock(p,part,1224,90,163);
  p.turn([slate,marble,bronze],0,-127,10,[[1448,231],[1479,204],[1616,204],[1645,247]],copper);
  for (let i=0; i<10; i++) {
    const a=i*PI/5;
    if (HI) {   // 丸い壁に沿わせ、縁と桟を付ける
      const DR=206;
      const bend=(P,R) => P.map(([u,y]) => { const t=a+u/R; return [R*sin(t),y,-127+R*cos(t)]; }), W=arch(0,1490,0,33,73,12), bar=(x0,y0,x1,y1) => p.face(cream,bend([[x0,y0],[x1,y0],[x1,y1],[x0,y1]],DR+3));
      const loop=[W[1],...W.slice(2),W[0]];   // 右下から上を回って左下まで
      for (let i=1; i<loop.length; i++) { const f=(q,k) => [q[0]*k,q[1]<1500 ? q[1] : 1563+(q[1]-1563)*k]; p.face(marble,bend([f(loop[i-1],1),f(loop[i-1],1.24),f(loop[i],1.24),f(loop[i],1)],DR+2)); }
      for (let i=0; i<6; i++) { const x0=-33+i*11, x1=x0+11, t=(x) => 1563+Math.sqrt(Math.max(0,33*33-x*x)); p.face(glass,bend([[x0,1490],[x1,1490],[x1,t(x1)],[x0,t(x0)]],DR)); }
      bar(-2.5,1490,2.5,1594); bar(-33,1538,33,1543); bar(-42,1481,42,1491);
    } else p.face(navy,arch(0,1490,196,36,73).map(([u,y,v]) => [u*cos(a)+v*sin(a),y,-127+v*cos(a)-u*sin(a)]));
  }
  if (HI) {   // 緑青の丸屋根：なめらかな曲面で、てっぺんほど明るく
    const mix=(t) => [16,8,0].reduce((o,s) => o | Math.round(((0x3a917f>>s)&255)*(1-t)+((0x73baa0>>s)&255)*t)<<s,0), D=DOME.map(([r,y]) => [y,r]);
    p.turn([0x277769,bronze,0x277769],0,-127,48,[[1645,251],[1700,247],[1709,249],[1711,245]]);
    p.turn(D.slice(1).map((_,i) => mix(i/(D.length-2))),0,-127,48,D);
    for (let i=0; i<20; i++) {   // 縦の骨：継ぎ目なしの1本
      const a=i*PI/10, S=sin(a), C=cos(a);
      p.loft(0x2f7a6c,DOME.map(([r,y]) => { const w=6.5-2*(y-1711)/236, h=5; return [[-w*.7,r+h],[w*.7,r+h],[w,r-4],[-w,r-4]].map(([u,v]) => [u*C+v*S,y,-127+v*C-u*S]); }));
    }
    p.turn([bronze,gold,bronze],0,-127,24,[[1945,70],[1956,72],[1966,58],[1982,54]],gold);
  } else p.turn([0x277769,copper,0x54a892,0x73baa0,bronze],0,-127,12,[[1645,251],[1711,245],
    [1813,218],[1891,160],[1947,63],[1982,54]],gold);
  mast(p,f,0,-127,1971,2370,424,217,bronze);
  fountain(p,part,'industrial');
  const light=part('light',0,0,0,glow);
  lamps(p,light,654,622,true);
  lamps(p,light,779,139,true);
}

// Recess the curtain walls between projecting floor slabs.
function offices(p,x,z,w,d,base,floors,h) {
  const panes=[0x307591,0x428eac,0x62b7ca,0x336683,0x5595b0];
  p.block(slate,x,base,z,w,floors*h-16,d);
  for (let j=0; j<floors; j++) {
    const y=base+j*h;
    p.box(white,x,y+h-16,z,w+42,32,d+42);
    for (const s of signs) {
      for (let i=0; i<5; i++) {
        p.front(panes[(i*3+j+s+5)%5],x+w*((i+.5)/5-.5),y+9,z+s*(d/2+2),s*(w/5-9),h-49);
      }
      for (let i=0; i<3; i++) {
        const a=x+s*(w/2+2), b=z+(i-1)*d/3, v=s*(d/6-5);
        p.face(panes[(i+j+2)%5],[[a,y+9,b+v],[a,y+9,b-v],[a,y+h-40,b-v],[a,y+h-40,b+v]]);
      }
    }
  }
  p.block(silver,x,base+floors*h,z,w-53,9,d-48,slate);
}

function modern(p,f,part) {
  yard(p,steel,slate);
  paving(p,[0xc1cbd1,0xd2d9d8,0xc9d0d5,0xd8dfdf],8,5);
  const light=part('light',0,0,0,glow);
  offices(p,-223,-527,902,574,10,10,178);
  offices(p,471,-512,435,478,10,6,178);
  offices(p,54,-122,1324,306,10,2,169);
  for (const s of signs) {
    p.block(white,-223+s*412,10,-527,77,1834,644);
    p.block(white,471+s*188,10,-512,53,1101,542);
    p.block(silver,s*582,10,-122,77,356,382);
    for (const x of [-495,-223,49]) p.block(silver,x,10,-527+s*298,26,1778,32);
  }
  // A vertical blue spine continues past the roof garden to the antenna.
  p.block(navy,-355,348,-225,161,1560,86);
  for (const x of [-428,-282]) p.block(gold,x,348,-179,13,1558,16);
  for (let i=0; i<3; i++) {
    const y=1645-i*113;
    p.face(gold,[[-416,y,-177],[-355,y-61,-177],[-294,y,-177],[-355,y+61,-177]]);
  }
  p.block(white,-355,1799,-477,326,156,262);
  p.block(slate,-355,1955,-477,340,27,280);
  for (const z of [-691,-523,-355]) {
    p.block(steel,25,1799,z,183,77,119);
    for (const x of [-11,61]) p.face(shade,ring(x,1878,z,32,8));
  }
  // A planted terrace on the lower office wing.
  p.block(white,407,1087,-516,153,56,407,0x749236);
  for (const d of [-642,-516,-390]) {
    p.turn([0x439149,0x84bc4e],407,d,5,[[1143,51],[1196,72],[1246,41]],0xafd362);
  }
  for (const d of [-614,-418]) p.block(pine,547,1087,d,47,49,143);
  p.turn([steel,white,steel],-410,-489,6,[[1982,84],[2029,45],[2171,23],[2544,9]],silver);
  for (const s of signs) {
    p.box(silver,-410+53*s,2221,-489,121,18,18);
    p.box(white,-410+104*s,2236,-489,28,149,47);
  }
  light.turn(gold,-410,-489,6,[[2544,19],[2582,16]],gold);
  mast(p,f,-265,-390,1979,2520,451,244);
  // Broad cantilever over the glazed lobby doors.
  p.block(navy,0,12,39,369,225,38);
  for (const s of signs) {
    p.front(sky,s*75,16,60,132,177);
    p.block(steel,s*267,12,189,29,235,31);
    p.front(white,s*13,61,62,6,89);
  }
  p.box(white,0,253,135,737,43,282);
  p.box(blue,0,233,268,738,28,26);
  light.front(cream,0,226,283,702,9);
  fountain(p,part,'modern');
  for (const s of signs) {
    for (const z of [194,690]) {
      const a=717*s;
      p.block(white,a,12,z,205,91,193,0x76903b);
      p.turn(bark,a,z,5,[[103,26],[289,21]]);
      if (HI) p.turn([0x24602f,0x24602f,0x2c6f38,0x2c6f38,0x358044,0x358044,0x3f8d49],a,z,9,[[232,40],[246,78],[274,108],[312,122],[352,118],[392,100],[424,70],[446,30]],0x3f8d49,0x1e5229);
      else p.turn([0x368346,0x64ad46,0x9dcf57],a,z,7,[[219,71],[295,139],[391,110],[451,56]],0xbada67,0x297246);
    }
    const x=435*s;
    for (const u of signs) p.block(iron,x+u*91,12,710,24,66,87);
    p.box(timber,x,81,710,258,22,89);
    p.box(pine,x,135,749,257,68,18);
  }
  lamps(p,light,795,449,false);
  for (let i=0; i<3; i++) mast(p,f,303+168*i,322,12,i===1 ? 715 : 627,152,102);
}

function future(p,f,part) {
  const z=-386, pearl=0xd3ebfa, deep=0x146099;
  yard(p,slate,navy);
  const light=part('light',0,0,0,water);
  const trim=part('trim',0,0,0,glow);
  // Tapering glass core with a lantern just below the crown.
  p.turn([navy,deep,glass,deep,0x1683b2,glass,navy,white,blue,gold],0,z,12,
    [[10,481],[156,465],[512,385],[1270,276],[1750,204],[2020,137],
      [2235,174],[2380,124],[2516,72],[2690,33],[2790,12]],gold);
  for (const [y,r,w] of [[142,479,27],[503,399,31],[774,363,16],[1010,328,16],
    [1261,292,32],[1502,250,18],[1740,221,26],[1998,158,34],[2228,189,32],[2372,139,18]]) {
    if (w>20) p.turn(white,0,z,12,[[y-28,r-6],[y,r+4]]);
    light.turn(cyan,0,z,12,[[y,r+4],[y+w,r-9]],cyan);
  }
  // Four swept porcelain ribs curve inward from the low side wings.
  for (const s of signs) for (const u of signs) {
    const blade=(x,y,d,w,h) => rect(s*x,y,z+u*d,w,h);
    if (HI) {
      const rows=[[541,10,213,485,342],[570,285,225,429,307],[379,726,199,242,241],[254,1379,156,133,154],[148,2017,99,71,107],[93,2478,65,13,29]];
      const at=sweep(rows), ys=heights(rows,8), gold2=ys.filter(y => y>71 && y<=2017);
      p.loft(ys.slice(1).map((_,i) => i<8 || i>=32 ? pearl : white),ys.map(y => blade(...at(y))),white);
      trim.loft(gold,[71,...gold2].map(y => { const [x,,d,w]=at(y), t=(y-71)/1946, g=28-15*t;
        return blade(x+w/2+10-g/2,y,d,g,48-20*t); }),gold);
      continue;
    }
    p.loft([pearl,white,white,white,pearl],[blade(541,10,213,485,342),
      blade(570,285,225,429,307),blade(379,726,199,242,241),
      blade(254,1379,156,133,154),blade(148,2017,99,71,107),blade(93,2478,65,13,29)],white);
    trim.loft(gold,[blade(778,71,224,28,48),blade(789,288,225,23,48),
      blade(502,726,199,21,42),blade(322,1379,156,17,35),blade(184,2017,99,13,28)],gold);
  }
  for (const s of signs) {
    if (HI) { const rows=[[276,10,398,116,191],[157,440,358,99,163],[87,952,310,33,68]], at=sweep(rows);
      p.loft(white,heights(rows,8).map(at).map(([x,y,d,w,h]) => rect(s*x,y,z+d,w,h)),pearl); continue; }
    p.loft(white,[rect(s*276,10,z+398,116,191),rect(s*157,440,z+358,99,163),
      rect(s*87,952,z+310,33,68)],pearl);
  }
  p.loft(navy,[rect(0,10,74,494,90),rect(0,331,26,294,86)],blue);
  p.loft(white,[rect(0,319,100,665,295),rect(0,381,71,532,218)],white,pearl);
  light.front(cyan,0,69,124,14,172);

  // Canted orbital crown with three golden satellites.
  const halo=part('halo',0,2310,z,water);
  const orbit = (r,h) => ring(0,h,0,r,18).map(([x,y,d]) => [x,y+x*.29,d]);
  halo.loft([cyan,white,blue,sky],[orbit(417,-23),orbit(417,23),orbit(361,23),
    orbit(361,-23),orbit(417,-23)]);
  for (const [x,,d] of ring(0,0,0,391,3)) {
    halo.turn(gold,x,d,5,[[x*.29-58,22],[x*.29,69],[x*.29+58,21]],cream,gold);
  }
  mast(p,f,0,z,2754,3090,436,205,blue);

  const plaza=447;
  p.turn([pearl,white,navy,pearl,white,deep],0,plaza,18,[[10,422],[44,406],[44,352],
    [46,319],[46,264],[89,246],[89,207]],glass);
  light.turn(cyan,0,plaza,18,[[46,390],[46,366]]);
  light.turn(cyan,0,plaza,16,[[90,234],[90,213]]);
  const pool=part('pool',0,91,plaza,water);
  wet((c,q) => pool.face(c,q),0,1,0,208,{deep:0x1a68b8,light:0x58c4ee});
  // Glass globe. The luminous meridians and continents share its local frame.
  const globe=part('globe',0,363,plaza,hologram);
  const latitude=(i,r) => ring(0,r*sin(i*PI/8),0,r*cos(i*PI/8),16);
  const land=[0x0000,0x0184,0x31ce,0x70c3,0xf38e,0x3f9c,0x1b0c,0x0000];
  for (let j=0; j<8; j++) {
    const a=latitude(j-4,165), b=latitude(j-3,165);
    for (let i=0; i<16; i++) {
      const k=(i+1)%16, c=land[j] & (1<<i) ? cyan : 0x165ceb;
      if (j!==0) globe.face(c,[a[i],a[k],b[k]]);
      if (j!==7) globe.face(c,[a[i],b[k],b[i]]);
    }
  }
  for (const i of [-2,0,2]) globe.loft(white,[latitude(i-.055,167),latitude(i+.055,167)]);
  for (const i of [0,4,8,12]) {
    for (let j=-4; j<4; j++) {
      const a=latitude(j,168)[i], b=latitude(j+1,168)[i];
      const shift=([x,y,d]) => [x+d*.043,y,d-x*.043];
      if (j!==-4) globe.face(sky,[a,shift(a),shift(b)]);
      if (j!==3) globe.face(sky,[a,shift(b),b]);
    }
  }
  for (const s of signs) for (const [x,d,h] of [[703,197,415],[529,648,271]]) {
    p.turn([pearl,white,blue],s*x,d,6,[[10,98],[80,71],[h-89,42],[h,61]],white);
    light.turn(cyan,s*x,d,6,[[h-83,46],[h-24,60]],cyan);
    trim.turn(gold,s*x,d,6,[[h,38],[h+39,7]],cream);
  }
}
