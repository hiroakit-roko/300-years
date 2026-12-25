// Dimensions in thousandths of a tile. The ladder faces +Z.
import * as THREE from 'three';
import { fineLoft, kindAttr, dress } from './refine.js';
import { HI as FULL, gather, organic, organicBands, crease, crafted, detail, roundRings } from './detail.js';
import { bevelBox, rope as cord } from './fine.js';
import { figFace, figHand, figCoat, figShoe, shifted } from './figure.js';
const HI=true;   // スマホも同じ作りから、小さすぎて見えない面を間引いて使う（gather）

export const SCAFFOLDS = {
  scaffold_wood:   {name:'丸太の足場'},
  scaffold_timber: {name:'木組みの足場'},
  scaffold_steel:  {name:'鋼管の足場'},
};

const cache = new Map();
const {sin, cos, PI} = Math, signs = [-1,1];
const oak = 0x613823, bark = 0x865031, timber = 0xb4733d, pine = 0xe2a760;
const rope = 0xffd58b, iron = 0x414958, steel = 0x8698a9, silver = 0xc2d1db;
const ink = 0x252635, navy = 0x233e64, gold = 0xffbc36, orange = 0xff6b19;
const matte = crafted(new THREE.MeshStandardMaterial({vertexColors:true, roughness:.85}));
const netting = new THREE.MeshStandardMaterial({
  vertexColors:true, side:THREE.DoubleSide, transparent:true, opacity:.48, depthWrite:false,
});
const glow = new THREE.MeshBasicMaterial({vertexColors:true, toneMapped:false});

function rect(x,y,z,w,d) {
  return [[x-w/2,y,z+d/2],[x+w/2,y,z+d/2],[x+w/2,y,z-d/2],[x-w/2,y,z-d/2]];
}

function ring(x,y,z,r,n,offset=.5) {
  return Array.from({length:n}, (_,i) => {
    const a = (i+offset)*2*PI/n;
    return [x+r*sin(a),y,z+r*cos(a)];
  });
}

function axle(x,y,z,r,n) {
  return ring(0,0,0,r,n).map(([u,,v]) => [x,y+v,z+u]);
}

class Part {
  art = true;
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
    { const R=roundRings(rings,4,true); if(R) { rings=R; if(typeof color==='function') { const f=color; color=(k,i)=>f(k,Math.floor(i/4)); } } }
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
    if (!FULL) gather(this,5);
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

// Build each side facing +Z and bake the turn into the static mesh.
function place(p,part,x,y,z,angle) {
  const a = cos(angle), b = sin(angle), v = part.positions, at0 = p.positions.length/3;
  for (const [i,j] of part.whole||[]) (p.whole ||= []).push([at0+i,at0+j]);
  for (let i=0; i<v.length; i+=3) {
    p.positions.push(x+a*v[i]+b*v[i+2],y+v[i+1],z-b*v[i]+a*v[i+2]);
  }
  p.colors.push(...part.colors);
}

// End sections are buried in the posts. A dip in the middle gives the
// ancient handrails a little slack between their knots.
function rail(p,c,left,right,y,z,r,dip=0) {
  const ends = [axle(left,y,z,r,4),axle(right,y,z,r,4)];
  if (dip) ends.splice(1,0,axle((left+right)/2,y-dip,z,r,4));
  p.loft(c,ends);
}

// Mitred corners keep the four walks clear of the building footprint.
function deck(p,y,wood,metal) {
  const edge = metal ? iron : oak;
  const boards = metal ? [silver,steel] : wood ? [0xbb7838,pine,0xc68a49] : [pine,0xcb8847,0xe9b878];
  const bottom = y-(metal ? 15 : 23);
  for (const z of [344,438]) {
    const face = [[-z,bottom,z],[z,bottom,z],[z,y,z],[-z,y,z]];
    p.face(edge,z===438 ? face : face.reverse());
  }
  p.face(edge,[[-438,bottom,438],[-344,bottom,344],[344,bottom,344],[438,bottom,438]]);
  const width = 94/boards.length;
  for (let i=0; i<boards.length; i++) {
    const a = 344+i*width, b = a+width;
    if (wood) {
      const x = [210,-98,126][i];
      p.face(boards[i],[[-b,y,b],[x,y,b],[x+13,y,a],[-a,y,a]]);
      p.face(boards[(i+1)%3],[[x+6,y,b],[b,y,b],[a,y,a],[x+19,y,a]]);
    } else {
      p.face(boards[i],[[-b,y,b],[b,y,b],[a,y,a],[-a,y,a]]);
      if (!metal) {
        const x = i%2 ? -98 : 153;
        p.face(oak,[[x,y+1,b],[x+5,y+1,b],[x+8,y+1,a],[x+3,y+1,a]]);
      }
    }
  }
}

function frame(p,net,wood,metal) {
  for (let i=0; i<4; i++) {
    const side = new Part(), angle = i*PI/2;
    const top = i===0 ? 690 : wood ? 619+9*i : 614;
    if (wood) {
      const pole = (y,r) => ring(424,y,424,r,5);
      side.loft([bark,rope,bark,rope,bark],[
        pole(0,23),pole(469,23),pole(497,24),pole(573,19),pole(600,21),pole(top,16),
      ],pine);
      rail(side,bark,-424,424,154,424,19);
      side.loft(timber,[rect(-424,145,424,43,17),rect(424,482,424,43,17)]);
    } else {
      const post = y => metal ? ring(424,y,424,14,6) : rect(424,y,424,37,37);
      side.loft(metal ? steel : oak,[post(0),post(top)],metal ? silver : pine);
      for (const s of signs) {
        const z = 424+s*7, w = metal ? 29 : 46;
        side.loft(metal ? silver : timber,[
          rect(424*s,37,z,w,13),rect(-424*s,489,z,w,13),
        ]);
      }
      if (metal) {
        rail(side,steel,-424,424,42,424,14);
        rail(side,silver,-424,424,245,424,14);
      } else deck(side,248,false,false);
    }
    deck(side,510,wood,metal);
    const handrail = (a,b) => rail(side,wood ? rope : metal ? silver : bark,
      a,b,588,424,wood ? 8 : 13,wood ? 38 : 0);
    if (i===0) {
      handrail(-424,-226);
      handrail(-134,424);
    } else handrail(-424,424);
    if (metal && i<2) {
      const mesh = new Part();
      mesh.face(orange,rectPanel(-424,424,245,495));
      place(net,mesh,0,0,0,angle);
      for (const y of [245,482]) side.face(orange,rectPanel(-424,424,y,y+13,441));
      for (let x=-318; x<=318; x+=106) side.face(orange,rectPanel(x-3,x+3,258,482,441));
      for (const y of [330,404]) side.face(orange,rectPanel(-424,424,y,y+5,441));
    }
    place(p,side,0,0,0,angle);
  }

  // Ladder stiles extend above the deck to meet the split handrail.
  for (const x of [-226,-134]) {
    p.loft(metal ? steel : bark,[rect(x,0,488,15,17),rect(x,597,424,15,17)],
      metal ? silver : pine);
  }
  for (let i=1; i<=8; i++) {
    const y = 61*i, z = 488-64*y/597;
    p.loft(metal ? silver : pine,[-226,-134].map(x => axle(x,y,z,10,3)));
  }
}

function rectPanel(a,b,lo,hi,z=440) {
  return [[a,lo,z],[b,lo,z],[b,hi,z],[a,hi,z]];
}

// The pulley runs in front of the jib, clear of the outside of the deck.
function crane(p,lamp,wood,metal) {
  const c = metal ? iron : bark;
  p.loft(c,[rect(424,519,424,37,19),rect(283,648,440,37,19)]);
  p.loft(metal ? gold : timber,[axle(221,655,441,24,4),axle(442,655,424,24,4)],c,c);
  if (metal) {
    p.box(iron,394,670,430,94,52,51);
    lamp.loft(0xffaf14,[ring(394,696,430,18,6),ring(394,724,430,13,6)],0xffea78);
  }
  const wheel = (z,r,n) => ring(0,0,0,r,n).map(([u,,v]) => [252+v,648+u,z]);
  p.loft(wood ? oak : iron,[wheel(451,31,8),wheel(481,31,8)],metal ? gold : pine,c);
  p.face(c,wheel(482,12,4));
}

function hanging(wood,metal) {
  const p = new Part();
  if (wood) {
    p.loft(0x9d846f,[ring(0,0,0,29,5),ring(2,35,0,30,5),ring(-4,50,0,19,5)],
      0xd2b795,oak);
  } else {
    p.loft([metal ? gold : timber,iron,silver],[
      ring(0,0,0,25,6),ring(0,41,0,33,6),ring(0,49,0,33,6),ring(0,49,0,26,6),
    ],0x797369,iron);
  }
  for (const s of signs) {
    p.loft(wood ? rope : iron,[rect(s*29,wood ? 8 : 43,0,6,6),rect(0,78,0,6,6)]);
  }
  return p.geometry();
}

function supplies(p,wood,metal) {
  if (wood) {
    for (const [y,z] of [[15,451],[15,482],[43,467]]) {
      p.loft(bark,[axle(-493,y,z,15,5),axle(-294+y,y,z,15,5)],pine,pine);
    }
    for (const x of [-461,-288]) {
      const wrap = u => [[u,0,445],[u,17,433],[u,59,457],[u,59,477],[u,17,500],[u,0,488]];
      p.loft(rope,[wrap(x),wrap(x+12)]);
    }
    // Bound sheaf of thatch, fanned out at both ends.
    p.loft([0xd19a34,oak,0xefbc4b],[
      axle(-441,81,466,34,5),axle(-390,81,466,20,5),
      axle(-374,81,466,20,5),axle(-313,81,466,34,5),
    ],rope,rope);
  } else if (!metal) {
    for (const [x,y,c] of [[-454,0,0x96897c],[-370,0,0xc1b29a],[-412,43,0xaca18e]]) {
      p.loft(c,[rect(x,y,466,80,63),rect(x,y+43,466,78,60)],0xdbcab3);
    }
    p.loft([bark,iron,pine],[ring(-294,0,466,26,7),ring(-294,40,466,34,7),
      ring(-294,48,466,34,7),ring(-294,48,466,27,7)],0xcac6bb);
  } else {
    for (const [x,y,c] of [[-466,0,0xb5492d],[-404,0,0xcc5834],[-435,27,0xe87c52]]) {
      p.loft(c,[rect(x,y,468,59,59),rect(x,y+27,468,59,59)],0xf19a69);
    }
    // A small tilting mixer on a splayed trestle.
    for (const s of signs) {
      p.loft(iron,[rect(-310+s*42,0,466,16,42),rect(-310,67,466,16,42)]);
    }
    const drum = (d,r) => axle(0,0,466,r,6).map(([,y,z]) =>
      [-310+.8*d-.6*y,78+.6*d+.8*y,z]);
    p.loft([gold,iron,gold,silver],[drum(-48,19),drum(-26,34),drum(-13,34),
      drum(36,25),drum(36,19)],ink,iron);
  }
}

// Workers face local +Z. Only the arms and their tools need shoulder pivots.
const figHand0 = (a,s,c) => shifted(a,0,-61,3,v => figHand(v,c,s,.95));

function worker(p,arms,x,z,angle,second,wood,metal) {
  const body = new Part(), skin = second ? 0xd78456 : 0xffba81;
  const shirt = wood ? (second ? 0x75432a : 0xb96c38) : (second ? 0xc14743 : 0x288e8a);
  const coat = metal ? (second ? orange : 0xe5ff38) : shirt;
  if (HI) {
    const wrap = b => ({art:true,src:b,hard:false,face:(c,...v)=>b.face(c,v),box(...a){ bevelBox(this,...a); }}), q = wrap(body), pants = wood ? skin : navy, shoes = wood ? oak : 0x4a342a;
    const T = [[-13,27,26],[-4,24,20.5],[9,20,16],[15,19,15],[39,24,18],[48,26,15],[54,12,10]].map(([y,w,d]) => Array.from({length:22},(_,i) => { const a = i/22*2*PI; return [w*sin(a),78+y,d*cos(a)]; }));
    for (let i=1; i<T.length; i++) for (let j=0; j<22; j++) q.face(i===3 ? oak : coat,T[i-1][j],T[i-1][(j+1)%22],T[i][(j+1)%22],T[i][j]);
    for (const s of signs) {
      cord(q,pants,[[s*10,82,0],[s*11,60,2],[s*12,40,3],[s*12,10,0]],t => 10.5-3*t,14);
      cord(q,shoes,[[s*12,1,-9],[s*12,4,-3],[s*12,4.5,6],[s*12,1.5,17]],t => 8.6-3.6*t*t,12);
      if (!wood) shifted(q,s*12,10,0,v => figShoe(v,shoes));
      const arm = new Part(), a = wrap(arm), sleeve = wood ? skin : shirt;
      cord(a,sleeve,[[0,6,0],[0,-4,0],[0,-26,1],[0,-31,1]],t => 9-1.6*t,14);
      cord(a,wood ? skin : sleeve,[[0,-29,1],[0,-56,3]],t => 7.4-1.6*t,13);
      if (metal) figHand0(a,s,0xf0b030); else figHand0(a,s,skin);
      if (s===1) { cord(a,oak,[[0,-61,-12],[0,-61,34]],3.2,9); a.box(wood ? 0x81766d : iron,0,-59,36,12,24,12); }
      arms.push({geometry:arm.geometry(),angle,x:x+s*24*cos(angle),z:z-s*24*sin(angle)});
    }
    shifted(q,0,78,0,v => figCoat(v,coat,{seed:second ? 1 : 2,open:!metal && !wood}));
    cord(q,skin,[[0,128,0],[0,142,2]],8,12);
    shifted(q,0,134,2,v => figFace(v,skin,second ? ink : oak,wood,metal));
    if (metal) {
      for (const s of signs) cord(q,0xfff9e8,[[s*13,92,17],[s*14,110,18],[s*14,126,14],[s*14,131,0],[s*14,124,-14],[s*13,92,-17]],2.2,5);
      const H = [[17,16.5],[19,20.5],[20.5,20],[21,16.5],[27,14],[31,8],[32.5,.1]].map(([y,w]) => Array.from({length:22},(_,i) => { const a = i/22*2*PI; return [w*sin(a),134+y,2+w*1.04*cos(a)]; }));
      for (let i=1; i<H.length; i++) for (let j=0; j<22; j++) q.face(gold,H[i-1][j],H[i-1][(j+1)%22],H[i][(j+1)%22],H[i][j]);
      cord(q,gold,[[0,154,20],[0,165,12],[0,167.5,2],[0,165,-8],[0,154,-16]],1.8,6);
    }
    place(p,body,x,510,z,angle);
    return;
  }
  for (const s of signs) {
    const leg = y => rect(s*10,y,s*3,16,20);
    body.loft(wood ? skin : navy,[leg(0),leg(45)]);

    const arm = new Part();
    const sleeve = [rect(0,-40,1,15,17),rect(0,4,0,16,19)];
    if (!wood) sleeve.splice(1,0,rect(0,-27,1,15,17));
    const cuff = wood ? skin : metal ? navy : shirt;
    arm.loft([skin,cuff],sleeve,cuff,skin);
    if (s===1) {
      arm.loft(oak,[rectPanel(-5,5,-42,-32,0),rectPanel(-5,5,-42,-32,39)]);
      arm.box(wood ? 0x81766d : iron,0,-37,40,19,34,18);
    }
    arms.push({geometry:arm.geometry(),angle,x:x+s*28*cos(angle),z:z-s*28*sin(angle)});
  }
  body.loft(coat,[rect(0,wood ? 28 : 39,0,49,35),rect(0,89,0,40,29)]);
  const head = [rect(0,89,2,43,38),rect(0,120,2,45,41)];
  const hair = second ? ink : oak;
  if (!metal) head.push(rect(0,132,0,47,44));
  body.loft([skin,hair],head,metal ? null : hair);
  for (const s of signs) {
    const belt = rectPanel(-23,23,52,59,s*17.5);
    body.face(metal ? 0xfff9e8 : oak,s>0 ? belt : belt.reverse());
    body.face(ink,rectPanel(s*9-3,s*9+3,102,110,23));
  }
  if (metal) {
    for (const x of [-12,12]) {
      body.face(0xfff9e8,rectPanel(x-3,x+3,59,89,17));
      body.face(0xfff9e8,rectPanel(x-3,x+3,59,89,-17).reverse());
    }
    body.loft(gold,[rect(0,119,4,57,53),rect(0,126,4,57,53),rect(0,140,0,40,37)],gold);
  } else if (wood) {
    body.face(rope,[[-21,66,17],[21,79,16],[21,88,16],[-21,75,17]]);
  }
  place(p,body,x,510,z,angle);
}

function build(id) {
  const wood = id==='scaffold_wood', metal = id==='scaffold_steel';
  const body = new Part(), net = new Part(), lamp = new Part(), line = new Part(), arms = [];
  frame(body,net,wood,metal);
  if(metal) dress(body,9);
  crane(body,lamp,wood,metal);
  supplies(body,wood,metal);
  worker(body,arms,12,381,PI+.65,false,wood,metal);
  worker(body,arms,381,-105,-PI/2+.32,true,wood,metal);
  line.loft(metal ? iron : rope,[rect(0,-1,0,7,7),rect(0,0,0,7,7)]);
  return {
    body:body.geometry(), arms, load:hanging(wood,metal), line:line.geometry(),
    net:metal && net.geometry(), lamp:metal && lamp.geometry(),
  };
}

export function createScaffold(id) {
  const key = typeof id==='string' && Object.hasOwn(SCAFFOLDS,id) ? id : 'scaffold_wood';
  if (!cache.has(key)) cache.set(key,build(key));
  const {body,arms,load,line,net,lamp} = cache.get(key);
  const group = new THREE.Group(), root = new THREE.Group();
  root.scale.setScalar(.001);
  group.add(root);
  function add(g,material=matte) {
    const mesh = new THREE.Mesh(g,material);
    mesh.castShadow = mesh.receiveShadow = material===matte;
    root.add(mesh);
    return mesh;
  }
  add(body);
  if (net) add(net,netting);
  const light = lamp && add(lamp,glow.clone());
  const lift = add(load), cable = add(line);
  cable.position.set(225,648,469);
  lift.position.set(225,0,469);
  const joints = arms.map(({geometry,x,z,angle}) => {
    const arm = add(geometry);
    arm.position.set(x,HI ? 632 : 594,z);
    arm.rotation.set(0,angle,0,'YXZ');
    return arm;
  });
  group.userData.height = .001*Math.max(body.boundingBox.max.y,lamp ? lamp.boundingBox.max.y : 0);
  group.userData.animate = (t,k) => {
    for (let i=0; i<joints.length; i++) {
      const arm = joints[i], swing = sin(t*(i<2 ? 6 : 5.4)+(i<2 ? 0 : 2));
      arm.rotation.x = k>.9 ? -2.96 : i%2 ? -1.52+.91*swing : -.48-.16*swing;
      arm.rotation.z = (i%2 ? 1 : -1)*(k>.9 ? .52 : .12);
    }
    lift.position.y = 270+196*sin(t*1.15);
    cable.scale.y = 648-lift.position.y-78;
    if (light) light.material.color.setScalar(cos(5*t)>.3 ? 1 : .13);
  };
  group.userData.animate(0,0);
  return group;
}
