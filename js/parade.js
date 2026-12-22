// Festival miniatures, in thousandths of a tile. The procession faces +Z.
import * as THREE from 'three';
import { HI, organic, organicBands, crease, crafted, detail, roundRings } from './detail.js';
import { bevelBox } from './fine.js';

export const PARADES = {
  mikoshi:  { eraMin: 0, eraMax: 3 },
  dancers:  { eraMin: 0, eraMax: 7 },
  lanterns: { eraMin: 0, eraMax: 7 },
  band:     { eraMin: 4, eraMax: 7 },
  float:    { eraMin: 5, eraMax: 7 },
};

const { sin, cos, PI } = Math, sides = [-1, 1];
const ink = 0x242139, navy = 0x193565, wood = 0x864027, white = 0xfff8df;
const red = 0xed2838, gold = 0xffb820, lemon = 0xffe878, jade = 0x00ae89, pink = 0xff407d;
const skin = [0xffbf87, 0xc3794c, 0xffcd9d], hair = [ink, 0x4b2523, 0x633325];
const cloth = [0x1078db, 0xe72d54, 0x049e90];
const material = detail(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 }),{scale:.004,type:13});
const cache = new Map();

const rect = (x,y,z,w,d) => [[x+w/2,y,z+d/2],[x+w/2,y,z-d/2],
  [x-w/2,y,z-d/2],[x-w/2,y,z+d/2]];

// Emit flat, vertex-coloured faces into one buffer per moving part.
class Part {
  positions = [];
  colors = [];
  color = new THREE.Color();

  face(c,a,b,d,e) {
    const { r, g, b: blue } = this.color.setHex(c);
    this.positions.push(...a,...b,...d);
    this.colors.push(r,g,blue, r,g,blue, r,g,blue);
    if (e) {
      this.positions.push(...a,...d,...e);
      this.colors.push(r,g,blue, r,g,blue, r,g,blue);
    }
  }

  // One colour per interval, with the first ring facing down the axis.
  rings(colors, rows, closeTop=true) {
    if(!this.hard) [colors,rows]=organicBands(colors,rows);
    const base = rows[0], top = rows.at(-1), n = base.length;
    const tint = (k,i) => Array.isArray(colors[k]) ? colors[k][i] : colors[k];
    for (let k=0; k<rows.length-1; k++) {
      const a = rows[k], b = rows[k+1];
      for (let i=0; i<n; i++) {
        const j = (i+1)%n;
        this.face(tint(k,i),a[i],a[j],b[j],b[i]);
      }
    }
    for (let i=2; i<n; i++) {
      this.face(tint(0,0),base[0],base[i],base[i-1]);
      if (closeTop) this.face(tint(colors.length-1,0),top[0],top[i-1],top[i]);
    }
  }

  box(c,x,y,z,w,h,d) {
    if(HI && bevelBox(this,c,x,y,z,w,h,d)) return;
    this.hard=true;
    this.rings([c],[rect(x,y-h/2,z,w,d),rect(x,y+h/2,z,w,d)]);
    this.hard=false;
  }

  // Circular sections along local Y, optionally rotated onto an axle or bell.
  lathe(colors,x,y,z,n,sections,axis='y') {
    this.rings(colors,sections.map(([h,r]) => Array.from({length:n},(_,i) => {
      const a = (i+.5)*2*PI/n, u = sin(a)*r, v = cos(a)*r;
      if (axis === 'x') return [x+h,y-u,z+v];
      if (axis === 'z') return [x+u,y-v,z+h];
      return [x+u,y+h,z+v];
    })));
  }

  // Square beams, also used for sleeves ending in a hand or glove.
  rod(c,a,b,w,hand) {
    const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),
      end.clone().sub(start).normalize());
    const ring = (f,size) => rect(0,0,0,size,size).map(v => new THREE.Vector3(...v)
      .applyQuaternion(q).add(start.clone().lerp(end,f)).toArray());
    if (hand) this.rings([c,hand],[ring(0,w),ring(.72,w),ring(1,w*.78)]);
    else this.rings([c],[ring(0,w),ring(1,w)]);
  }

  finish() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.positions,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(this.colors,3));
    crease(g,48);
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }
}

function build(id,v) {
  const joints = [];
  function part(name,x=0,y=0,z=0,parent='root',scale=1) {
    const shape = new Part();
    joints.push({ name, x,y,z, parent, scale, shape });
    return shape;
  }
  const builder = { mikoshi, dancers, lanterns, band, float: festivalFloat }[id];
  if (!builder) part('box').box(gold,0,25,0,50,50,50);
  const animate = builder ? builder(part,v) : () => {};
  return { animate, joints: joints.map(({shape,...joint}) => ({...joint, geo:shape.finish()})) };
}

export function createParade(id) {
  const known = Object.hasOwn(PARADES,id);
  const v = known ? Math.floor(Math.random()*3) : 0;
  const key = known ? id+v : '?';
  if (!cache.has(key)) cache.set(key,build(known ? id : '',v));
  const { joints, animate } = cache.get(key);
  const group = new THREE.Group(), root = new THREE.Group(), rig = { root };
  root.scale.setScalar(.001);
  group.add(root);
  for (const { name, x,y,z, parent, scale, geo } of joints) {
    const mesh = new THREE.Mesh(geo,material);
    mesh.name = name;
    mesh.position.set(x,y,z);
    mesh.scale.setScalar(scale);
    mesh.castShadow = true;
    rig[parent].add(mesh);
    rig[name] = mesh;
  }
  group.userData.animate = (t,moving) => animate(rig,t,moving);
  return group;
}

// Boots and trousers share a hip pivot across a whole rank. Shearing only
// below the hip keeps the soles level even on a high step.
function legs(p,x,z,s) {
  const a = x+s*11;
  p.rings([ink,navy],[rect(a,0,z+4,18,27),rect(a,13,z+2,17,22),rect(a,53,z,17,18)],false);
}

function walkers(part,name,places,scale=1) {
  const body = part(name,0,0,0,'root',scale);
  for (const s of sides) {
    const row = part(name+'Leg'+s,0,0,0,'root',scale);
    for (const [x,z] of places) legs(row,x,z,s);
  }
  function march(p,phase,moving,bounce=7,stride=26) {
    const step = moving ? sin(phase) : 0, lift = moving ? cos(phase) : 0;
    const rise = moving ? bounce*(lift*lift-.27) : 1.2*sin(phase);
    const sway = moving ? 5*step : 1.4*cos(phase);
    p[name].position.set(scale*sway,scale*rise,0);
    for (const s of sides) {
      const row = p[name+'Leg'+s], m = row.matrix.elements;
      row.matrixAutoUpdate = false;
      const up = 16*Math.max(0,s*lift), reach = stride*s*step;
      m[0] = m[10] = scale;
      m[4] = scale*sway/53;
      m[5] = scale*(1+(rise-up)/53);
      m[6] = -scale*reach/53;
      m[13] = scale*up;
      m[14] = scale*reach;
      row.matrixWorldNeedsUpdate = true;
    }
  }
  return { body, march };
}

// The same short coats, wide heads and dot eyes at adult and child scale.
function person(p,x,z,v,coat,sash,hat='') {
  p.rings([coat,sash,coat],[rect(x,40,z,52,38),rect(x,57,z,46,34),
    rect(x,65,z,46,34),rect(x,97,z,43,32)],false);
  const face = [skin[v],hair[v],skin[v],skin[v]];
  const head = [rect(x,97,z+1,45,43),rect(x,132,z+1,50,46)];
  if (hat === 'band') {
    p.rings([face,ink,red],[...head,rect(x,143,z+4,54,55),rect(x,168,z,58,52)]);
    p.face(gold,[x-7,154,z+30],[x,146,z+32],[x+7,154,z+30],[x,162,z+29]);
  } else if (hat === 'wrap') {
    p.rings([face,white,hair[v]],[...head,rect(x,141,z,53,50),rect(x,150,z,49,46)]);
  } else {
    p.rings([face,hair[v]],[...head,rect(x,150,z,51,48)]);
  }
  for (const s of sides) {
    const l = x+10*s-3;
    p.face(ink,[l,110,z+25],[l+6,110,z+25],[l+6,119,z+25],[l,119,z+25]);
    const a = x+23*s, h = x+25.5*s;
    const lock = [[a,98,z-20],[h,132,z-22],[h,132,z-3],[a,98,z-10]];
    p.face(hair[v],...(s>0 ? lock : lock.reverse()));
  }
}

function mikoshi(part,v) {
  const crew = [[-78,144],[78,144],[-78,-144],[78,-144]];
  const {body:b,march} = walkers(part,'bearers',crew);
  const coat = [0x1550ba,0x8b38bf,0x00878a][v];
  crew.forEach(([x,z],i) => {
    const s = Math.sign(x), k = (v+i)%3;
    person(b,x,z,k,coat,white,'wrap');
    b.rod(coat,[x-s*22,88,z],[s*44,106,z+33],19,skin[k]);
    b.rod(coat,[x+s*24,89,z],[x+s*39,61,z+22],18,skin[k]);
    for (const d of sides) {
      const l = x+d*7, h = x+d*17;
      b.face(white,[l-4,65,z+18],[l+4,65,z+18],[h+4,97,z+17],[h-4,97,z+17]);
    }
  });
  for (const s of sides) {
    b.box(wood,s*43,104,0,16,16,434);
    for (const d of sides) b.box(gold,s*43,104,d*218,17,17,18);
  }
  b.rings([ink,gold,red],[rect(0,112,0,140,148),rect(0,124,0,140,148),
    rect(0,133,0,151,159),rect(0,146,0,132,140)]);
  b.box(red,0,180,0,96,75,100);
  for (const s of sides) for (const d of sides) b.box(gold,s*48,180,d*50,14,76,14);
  for (const s of sides) {
    const z = s*51;
    b.face(navy,[-28*s,146,z],[28*s,146,z],[28*s,205,z],[-28*s,205,z]);
    b.face(gold,[-3*s,146,z+s],[3*s,146,z+s],[3*s,205,z+s],[-3*s,205,z+s]);
    const x = s*49;
    b.face(gold,[x,153,0],[x,176,-s*24],[x,199,0],[x,176,s*24]);
  }
  // Swept corners and a double gold lip around the lacquered roof.
  function eaves(y,r) {
    return [[r,y+15,r],[r,y,0],[r,y+15,-r],[0,y,-r],
      [-r,y+15,-r],[-r,y,0],[-r,y+15,r],[0,y,r]];
  }
  b.rings([gold,ink,gold],[eaves(203,93),eaves(214,95),eaves(257,29),eaves(265,30)]);
  b.lathe([gold,lemon],0,265,0,6,[[0,11],[24,23],[44,5]]);
  for (const s of sides) {
    b.rod(gold,[0,285,0],[s*46,313,-12],13);
    b.rod(lemon,[0,284,0],[s*32,313,-22],9);
  }
  b.rod(gold,[0,297,3],[0,309,24],14);
  return (p,t,moving) => march(p,t*(moving ? 8.6 : 2.3),moving,26,25);
}

function straps(b,x,z,depth) {
  for (const s of sides) {
    const a = x+15*s;
    b.face(white,[a-4,96,z+16],[a-4,83,z+depth],[a+4,83,z+depth],[a+4,96,z+16]);
  }
}

// Vertical hand drum. The beaters pivot at the player's wrists.
function snare(part,b,name,x,z,c) {
  straps(b,x,z,39);
  b.lathe([gold,c,white],x,71,z+50,8,[[-17,28],[-12,28],[12,28],[17,28]]);
  for (const s of sides) {
    const stick = part(name+'Stick'+s,x+31*s,101,z+29,name);
    stick.rod(wood,[0,0,0],[-s*21,0,32],5);
  }
}

function beat(p,name,phase,moving) {
  for (const s of sides) p[name+'Stick'+s].rotation.x = -.15 + s*sin(phase)*(moving ? .56 : .035);
}

function dancers(part,v) {
  const places = [[0,142],[0,-5],[0,-154]];
  const {body:b,march} = walkers(part,'troupe',places);
  places.forEach(([x,z],i) => {
    const k = (v+i)%3, c = cloth[k];
    person(b,x,z,k,c,gold,'wrap');
    b.lathe([gold,c],x,149,z-9,6,[[0,12],[5,15],[17,10]]);
    for (const s of sides) {
      if (!i) {
        b.rod(c,[s*22,87,z],[s*31,101,z+30],17,skin[k]);
        continue;
      }
      const arm = part('arm'+i+s,s*20,88,z,'troupe');
      arm.rod(c,[0,0,0],[s*49,6,7],19,skin[k]);
      // A ribbon folds back over the hand. Draw both faces of each fold.
      const ribbon = [[47,7,7],[59,45,1],[56,68,-28],[68,60,-57],[58,37,-82]];
      const edge = (j,d) => {
        const [a,y,f] = ribbon[j];
        return [a*s+d*(12+j),y-d*5,f+d*9];
      };
      for (let j=0; j<4; j++) {
        const a = edge(j,-1), l = edge(j,1), r = edge(j+1,1), d = edge(j+1,-1);
        const tint = j === 2 ? lemon : [pink,0x00d9ea,0xff7921][(k+(s>0 ? 1 : 0))%3];
        arm.face(tint,a,l,r,d);
        arm.face(tint,a,d,r,l);
      }
    }
  });
  snare(part,b,'troupe',0,142,red);
  return (p,t,moving) => {
    const phase = t*(moving ? 7.8 : 2);
    march(p,phase,moving,13);
    beat(p,'troupe',phase*2,moving);
    for (let i=1; i<=2; i++) for (const s of sides) {
      p['arm'+i+s].rotation.z = s*.19 + sin(phase+i*2.4)*(moving ? .77 : .06);
    }
  };
}

function lanterns(part,v) {
  const adult = walkers(part,'adult',[[0,0]]);
  const kids = walkers(part,'kids',[[0,201],[0,-201]],.74);
  for (let i=0; i<3; i++) {
    const k = (i+v)%3, b = i ? kids.body : adult.body;
    const z = [0,201,-201][i], s = i ? 1 : -1;
    person(b,0,z,k,cloth[k],gold);
    b.box(red,0,138,z,53,6,50);
    b.rod(cloth[k],[s*21,86,z],[s*37,89,z+29],17,skin[k]);
    b.rod(cloth[k],[-s*23,87,z],[-s*33,55,z+6],17,skin[k]);
    b.rod(wood,[s*36,68,z+27],[s*40,207,z+32],6);
    b.rod(wood,[s*40,204,z+32],[s*88,204,z+32],6);
    const lamp = part('lamp'+i,s*85,204,z+32,i ? 'kids' : 'adult');
    lamp.box(ink,0,-9,0,4,18,4);
    lamp.lathe([ink,0xff6314,0xffa021,0xffc13e,0xff7314,ink],0,-53,0,8,
      [[-37,13],[-30,14],[-18,29],[0,35],[18,29],[30,14],[37,13]]);
    lamp.box(red,0,-99,0,8,20,8);
  }
  return (p,t,moving) => {
    const phase = t*(moving ? 7.2 : 1.9);
    adult.march(p,phase,moving);
    kids.march(p,phase*1.28,moving,11,30);
    for (let i=0; i<3; i++) {
      const a = (i ? 1.28 : 1)*phase+i*1.8;
      p['lamp'+i].rotation.set(sin(a)*(moving ? .51 : .055),0,cos(a)*(moving ? .13 : .025));
    }
  };
}

function band(part,v) {
  const ranks = [[-58,98],[58,98],[-58,-98],[58,-98]];
  const {body:b,march} = walkers(part,'band',ranks);
  const trim = [gold,white,0x63eafa][v];
  ranks.forEach(([x,z],i) => {
    person(b,x,z,(i+v)%3,red,white,'band');
    const horn = i === 1 || i === 2;
    for (const s of sides) {
      if (!horn) {
        const wrist = i ? [x+s*31,101,z+30] : [x+s*43,79,z+64];
        b.rod(red,[x+s*23,89,z],wrist,17,white);
      }
    }
    if (horn) {
      const brass = part('horn'+i,x,106,z+24,'band');
      for (const s of sides) brass.rod(red,[s*22,-17,-19],[s*10,0,28],17,white);
      brass.lathe([gold,lemon],0,0,0,7,[[0,5],[50,8],[82,27]],'z');
      // Dark opening inside the flared bell.
      const edge = j => [21*sin(j*2*PI/7),21*cos(j*2*PI/7),83];
      for (let j=2; j<7; j++) brass.face(wood,edge(0),edge(j),edge(j-1));
    }
    // A two-tone plume on each shako.
    const rim = rect(x,182,z-4,15,15);
    for (let j=0; j<4; j++) {
      const a = rim[j], d = rim[(j+1)%4];
      b.face(trim,a,d,[x,203,z-19]);
      b.face(gold,d,a,[x,163,z+7]);
    }
    for (const s of sides) {
      b.face(trim,[x-16,77+s*6,z+18],[x+16,77+s*6,z+18],
        [x+16,81+s*6,z+18],[x-16,81+s*6,z+18]);
    }
  });
  straps(b,-58,98,36);
  b.lathe([trim,navy,white],-58,73,156,9,[[-27,43],[-20,43],[20,43],[27,43]],'z');
  for (let i=0; i<5; i++) {
    const a = i*2*PI/5;
    const star = (angle,r) => [-58+r*sin(angle),73+r*cos(angle),184];
    b.face(red,star(a,0),star(a+.63,11),star(a,28),star(a-.63,11));
  }
  const mallet = part('mallet',-101,79,162,'band');
  mallet.rod(gold,[0,0,0],[43,0,31],6);
  mallet.box(trim,43,0,31,16,16,16);
  snare(part,b,'band',58,-98,navy);
  return (p,t,moving) => {
    const phase = t*(moving ? 9 : 2.1);
    march(p,phase,moving,9,31);
    beat(p,'band',phase*2,moving);
    p.mallet.rotation.y = -.32 + cos(phase)*(moving ? .32 : .025);
    for (const i of [1,2]) p['horn'+i].rotation.x = -.14+sin(phase)*(moving ? .22 : .025);
  };
}

// Five folded petals and a raised centre, facing out from the car or upwards.
function flower(b,x,y,z,side,r,c) {
  const point = (a,radius,h) => {
    const u = sin(a)*radius, v = cos(a)*radius;
    if (side === 'up') return [x+u,y+h,z-v];
    return side ? [x+side*h,y+v,z-side*u] : [x+u,y+v,z+h];
  };
  for (let i=0; i<5; i++) {
    const a = i*2*PI/5;
    b.face(c,point(a,0,-1),point(a+.63,r*.49,2),point(a+.28,r,9),point(a-.28,r,9));
    b.face(c,point(a,0,-1),point(a-.28,r,9),point(a-.63,r*.49,2));
    b.face(gold,point(a,0,13),point(a+.63,r*.38,7),point(a-.63,r*.38,7));
  }
}

function festivalFloat(part,v) {
  const b = part('float'), c = [pink,0x9751ef,0x008edd][v];
  for (const s of sides) {
    const wheels = part('axle'+s,0,38,126*s);
    for (const d of sides) {
      const x = 107*d;
      // Keep the circular tyre silhouette fixed. Only the wheel face needs
      // to turn, so its rotated bounding box stays above the road.
      b.lathe([ink],x,38,126*s,10,[[-11,38],[11,38]],'x');
      const rim = i => [x+d*11.5,28*cos((i+.5)*PI/4),d*28*sin((i+.5)*PI/4)];
      for (let i=2; i<8; i++) wheels.face(navy,rim(0),rim(i-1),rim(i));
      for (const a of [0,PI/2]) {
        const corner = (h,w) => [x+d*12,h*cos(a)-w*sin(a),d*(h*sin(a)+w*cos(a))];
        wheels.face(gold,corner(-26,-5),corner(26,-5),corner(26,5),corner(-26,5));
      }
      wheels.box(red,x+d*14,0,0,5,16,16);
    }
  }
  b.rings([navy,gold,c,gold],[rect(0,51,0,180,360),rect(0,75,0,198,378),
    rect(0,86,0,222,407),rect(0,112,0,222,407),rect(0,119,0,227,410)]);
  b.rings([jade,white,gold],[rect(0,119,0,174,305),rect(0,135,0,174,305),
    rect(0,155,0,174,305),rect(0,161,0,182,312)]);
  b.rings([c,gold],[rect(0,161,0,120,140),rect(0,184,0,120,140),rect(0,191,0,134,155)]);
  const petals = [white,pink,lemon,0xff6229,white];
  for (const s of sides) {
    for (const d of sides) flower(b,s*43,161,d*114,'up',36,s*d>0 ? pink : white);
    for (let i=-2; i<=2; i++) flower(b,s*113,107,i*74,s,35,petals[(i+2+v)%5]);
    for (let i=-1; i<=1; i++) {
      const z = i*87;
      b.face(c,[s*88,154,z-s*36],[s*88,154,z+s*36],[s*88,122,z]);
    }
    b.box(wood,s*82,218,-131,7,203,7);
    b.box(gold,s*82,320,-131,13,13,13);
    const flag = part('flag'+s,s*82,309,-131,'float');
    for (let i=0; i<3; i++) {
      const edge = (j,h) => [s*13*sin(j*1.9),h*(1-j*.25),-j*32];
      const a = edge(i,0), l = edge(i,-65), r = edge(i+1,-65), d = edge(i+1,0);
      const tint = i===1 ? lemon : s>0 ? red : c;
      flag.face(tint,a,l,r,d);
      flag.face(tint,a,d,r,l);
    }
  }
  flower(b,0,107,205,0,44,white);
  const rider = part('rider',0,191,0,'float');
  for (const s of sides) legs(rider,0,0,s);
  person(rider,0,0,v,c,white);
  rider.rod(c,[-21,87,0],[-54,71,21],18,skin[v]);
  const hand = part('wave',21,89,0,'rider');
  hand.rod(c,[0,0,0],[36,39,9],19,skin[v]);
  hand.box(skin[v],36,41,9,18,19,15);
  rider.lathe([gold],0,141,0,8,[[0,29],[11,33]]);
  flower(rider,-13,149,27,0,15,pink);
  return (p,t,moving) => {
    const phase = t*(moving ? 6.5 : 2);
    for (const s of sides) {
      const axle = p['axle'+s];
      if (moving) axle.rotation.x = t*4.2;
      p['flag'+s].rotation.y = s*(.49+sin(phase*1.6+s)*(moving ? .36 : .06));
    }
    p.wave.rotation.z = .22+sin(phase)*(moving ? .74 : .06);
    p.rider.rotation.z = sin(phase*.5)*(moving ? .065 : .017);
  };
}
