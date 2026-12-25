// Town miniatures. As in war3.js, +Z is forward and a tile is 1000 model units.
import * as THREE from 'three';
import { curve } from './curve.js';
import { HI as FULL, gather, organic, crease, detail, roundRings, roundSec } from './detail.js';
import { bevelBox } from './fine.js';
import { skirt, swayHem } from './soft.js';
import { tread, roll as rollWheel } from './pace.js';
import { figFace, figHead, figHair, figBeard, figHand, figCoat, figShoe, figCuff, figStrip, figWrap, figFringe, figPalm, shifted } from './figure.js';
import { hat as fineHat, garb } from './garb.js';
import { orb, basket as wicker } from './season.js';
import { boulder as rock, rope, shade, hash } from './relics.js';

const {sin,cos,PI} = Math, tau = 2*PI, sides = [-1,1];
export const PORTER_KINDS = ['wood', 'stone', 'food', 'goods'];

const ink=0x191d29, iron=0x48566a, steel=0x91a8b9, silver=0xd9e6e9;
const red=0xe23732, navy=0x233d6c, cyan=0x52f6ff, violet=0x7043a3, plum=0x462f69;
const oak=0x603a29, wood=0x9f5931, honey=0xd69a55, bone=0xffdfad, bronze=0xbb7639;
const white=0xfff5dd, gold=0xf4b842, skin=0xefac79, orange=0xff6921;
const leather=0x432e28, teal=0x168f87;
const cloth = detail(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.84,metalness:.03}),{scale:.004,type:13});
const metal = new THREE.MeshStandardMaterial({vertexColors:true,roughness:.48,metalness:.38});
// The wagon spokes are single quads, visible from either side of the axle.
const wheelMetal = new THREE.MeshStandardMaterial({vertexColors:true,roughness:.55,metalness:.28,side:THREE.DoubleSide});
import { rest } from './replay.js';
const HI=true;   // スマホも同じ作りから、小さすぎて見えない面を間引いて使う
const cache = new Map(), wips = new Map();

// Bake the cross sections into a single buffer for each independently moving piece.
// Caps can be omitted where a cuff, joint or another section covers the opening.
class Part {
  art = true;
  positions = [];
  colors = [];
  color = new THREE.Color();

  face(c,a,b,d,e) {
    const rgb = this.color.setHex(c).toArray();
    this.positions.push(...a,...b,...d);
    this.colors.push(...rgb,...rgb,...rgb);
    if (e) {
      this.positions.push(...a,...d,...e);
      this.colors.push(...rgb,...rgb,...rgb);
    }
  }

  loft(c,rings,caps=true,capColor) {
    if(!this.hard) [c,rings]=organic(c,rings,2,2,2,true);
    const first=rings[0], last=rings.at(-1);
    const tint=(k,i)=>typeof c==='function' ? c(k,i) : Array.isArray(c) ? c[k] : c;
    for(let k=0;k<rings.length-1;k++) {
      const a=rings[k], b=rings[k+1], n=Math.max(a.length,b.length);
      for(let i=0;i<n;i++) {
        const j=(i+1)%n, color=tint(k,i);
        if(a.length===1) this.face(color,a[0],b[j],b[i]);
        else if(b.length===1) this.face(color,a[i],a[j],b[0]);
        else this.face(color,a[i],a[j],b[j],b[i]);
      }
    }
    if(caps && caps!=='end')
      for(let i=2;i<first.length;i++) this.face(capColor??tint(0,0),first[0],first[i],first[i-1]);
    if(caps && caps!=='start')
      for(let i=2;i<last.length;i++) this.face(capColor??tint(rings.length-2,0),last[0],last[i-1],last[i]);
  }

  // Y sections [height, half width, half depth, forward shift, lateral shift].
  profile(c,x,z,n,sections,caps=true) {
    if(!this.hard) [c,n,sections]=roundSec(c,n,sections);
    this.loft(c,sections.map(([y,w,d=w,dz=0,dx=0])=>w===0 ? [[x+dx,y,z+dz]] :
      Array.from({length:n},(_,i)=>{
        const a=tau*(i+.5)/n;
        return [x+dx+w*sin(a),y,z+dz+d*cos(a)];
      })),caps);
  }

  // Z sections [depth, half width, half height, rise].
  barrel(c,x,y,n,sections,caps=true) {
    this.loft(c,sections.map(([z,w,h=w,dy=0])=>w===0 ? [[x,y+dy,z]] :
      bore(x,y+dy,z,1,n).map(([u,v])=>[x+(u-x)*w,y+dy+(v-y-dy)*h,z])),caps);
  }

  box(c,x,y,z,w,h,d,rx=0,ry=0,rz=0) {
    if(HI && bevelBox(this,c,x,y,z,w,h,d,rx,ry,rz)) return;
    this.hard=true;
    const rot = new THREE.Euler(rx,ry,rz), v = new THREE.Vector3();
    this.loft(c,sides.map(s => [[1,1],[1,-1],[-1,-1],[-1,1]].map(([i,j]) => {
      v.set(i*w/2,s*h/2,j*d/2).applyEuler(rot);
      return [x+v.x,y+v.y,z+v.z];
    })));
    this.hard=false;
  }

  beam(c,a,b,r,end=r,n=4,caps=true,capColor) {
    const v = new THREE.Vector3(), dir = new THREE.Vector3().fromArray(b).sub(v.fromArray(a)).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),dir);
    const ring = ([x,y,z],radius) => Array.from({length:n},(_,i) => {
      const angle = (i+.5)*tau/n;
      v.set(radius*sin(angle),0,radius*cos(angle)).applyQuaternion(q);
      return [x+v.x,y+v.y,z+v.z];
    });
    this.loft(c,[ring(a,r),end ? ring(b,end) : [b]],caps,capColor);
  }

  // Small painted details on a forward-facing surface.
  patch(c,x,y,z,w,h) {
    this.face(c,[x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z]);
  }

  diamond(c,x,y,z,w,h) {
    this.face(c,[x,y-h/2,z],[x+w/2,y,z],[x,y+h/2,z],[x-w/2,y,z]);
  }

  finish() {
    if(!FULL) gather(this,this.grid||3);
    if(!this.positions.length) return null;
    const g=new THREE.BufferGeometry(), p=new THREE.Float32BufferAttribute(this.positions,3);
    g.setAttribute('position',p);
    crease(g,50);
    g.computeBoundingBox();
    g.computeBoundingSphere();
    const {min,max}=g.boundingBox, norm=g.attributes.normal;
    for(let i=0;i<p.count;i++) {
      const h=HI ? .56 : (p.getY(i)-min.y)/(max.y-min.y || 1);   // 部品ごとの濃淡は、関節に段差の輪を作る
      const shade=.81+.23*h+.11*norm.getY(i)+.035*norm.getX(i);
      for(let j=0;j<3;j++) this.colors[3*i+j]*=shade;
    }
    g.setAttribute('color',new THREE.Float32BufferAttribute(this.colors,3));
    return g;
  }
}

function bore(x,y,z,r,n) {
  return Array.from({length:n},(_,i) => {
    const a = tau*(i+.5)/n;
    return [x+r*cos(a),y+r*sin(a),z];
  });
}

// Working clothes and cadence from life2. Use the same dye on the return trip.
const outfits = ['caveman','villager_ancient','villager_ancient','farmer','worker','worker','citizen','astronaut'];
const cadence = [9.36,10.14,10.14,9.1,11.44,11.44,10.92,8.06];
const dye=[teal,0xb4483b,0x45669f,0xd78a35];
const fur=[0xad6339,0x72432c,0xcf9358,0x584042];
const skins=[skin,0x955335,0xc68154,0xf6c59b], hairs=[oak,ink,leather,0xae6b32];

// Hip at 78, knee at 42, ankle at 10. A slight stagger also reads at rest.
// The boot and the hand are baked into their respective lower limbs in crowds.
function legs(part,pants,boots,trim,long=false,stagger=7) {
  for(const s of sides) {
    const name=s<0?'left':'right';
    const kneeZ=2-s*stagger;
    const thigh=part(name,s*10,78);
    thigh.profile(pants,0,0,5,HI?[[-40,4.6,5.2,kneeZ,s],[-34,6.2,7,kneeZ,s],[-29,7.3,8.2,kneeZ*.8,s*.8],[-14,8.4,9,kneeZ*.3],[4,8.4,9.4]]:[[-40,7,8,kneeZ,s],[-14,8.4,9,kneeZ*.3],[4,8.4,9.4]],'start');
    const shin=part(name+'Knee',s,-36,kneeZ,name);
    shin.profile([boots,boots,trim],0,0,5,
      [[-42,10,16,4],[-35,9,13,2],[-29,7,8,-2],[3,8,9]]);
    if(HI && !long) boots===iron ? (orb(shin,pants,0,2.4,0,7.7,6.6,8.4,20,11),rope(shin,steel,Array.from({length:25},(_,i)=>{ const a=i*tau/24; return [8.3*sin(a),1.6,9.1*cos(a)]; }),1.9,8)) : boots===oak ? orb(shin,pants,0,1,0,8.5,7,9.2,16,9) : orb(shin,pants,0,3,0,7.5,6,8.4,16,9);
    if(boots===leather) shifted(shin,0,-32,0,q=>figShoe(q,boots)); else if(boots===oak) shifted(shin,0,-32,0,q=>figWrap(q,boots)); else if(HI) { for(const y of [-37,-27,-13]) rope(shin,y<-30?cyan:steel,Array.from({length:21},(_,i)=>{ const a=i*tau/20, r=y<-30?9.5:y<-20?7.5:7.8; return [r*sin(a),y,(y<-30?13.6:8.1)*cos(a)+(y<-30?2.4:y<-20?-1.6:-.8)]; }),.95,6); }
  }
}

// A cut hairline: high at the brow, low at the nape, with locks over the ears.
function face(p,complexion,hair,wild=false,hat=false) {
  if(figFace(p,complexion,hair,wild,hat)) return;
  p.profile((k,i)=>hat && k && i>=1 && i<=3 ? hair : complexion,0,1,6,[[0,6,7,3],[6,10.5,11,2],[19,12,12]],'start');
  for(const s of sides) {
    p.diamond(ink,5*s,11,13,4,4);
    p.face(hair,[5*s-3,14,13],[5*s+3,14,13],[8*s,15.5,11]);
  }
  p.beam(complexion,[0,11,11],[0,8,16],2.8,0,4,false);
  if(hat) return;
  const ring=(y,w,d)=>Array.from({length:8},(_,i)=>{
    const a=tau*(i+.5)/8;
    return [w*sin(a),y??(cos(a)>.5?17:cos(a)>0?10:wild?-4:4),d*cos(a)-1];
  });
  p.loft(hair,[ring(null,13,15),ring(20,14,16),ring(26,8,9)],'end');
  if(wild) p.profile(hair,0,7,5,[[-6,0,0,4],[3,10,8],[7,10,7]],false);
}

function headwear(p,id,c,complexion,hair) {
  if(id==='astronaut') {
    if(HI && fineHat(p,id,c)) return;
    p.profile([iron,white,white,white],0,0,8,[[-10,17],[-5,22],[9,25],[21,20],[26,11]]);
    p.barrel([iron,bronze,gold],0,7,8,[[8,24,18],[18,23,17],[27,18,13],[31,10,8]],'end');
    p.patch(white,-6,12,31.2,7,2);
    return;
  }
  const wild=id==='caveman';
  const bare=wild||id==='villager_ancient'||id==='citizen';
  face(p,complexion,hair,wild,!bare);
  if(HI && fineHat(p,id,c)) return;

  switch(id) {
    case 'farmer':
      p.profile([honey,bone,oak,honey],0,0,8,[[14,44],[17,45],[20,21],[26,19],[33,12]]);
      break;
    case 'worker':
      p.profile([orange,gold,gold],0,3,8,[[14,24,32],[18,25,33],[20,19,22,-3],[30,11,13,-4]]);
      p.beam(gold,[0,30,-11],[0,29,15],4);
      break;
    case 'villager_ancient':
      p.profile(gold,0,-1,7,[[16,15,17],[19,15,17]],false);
      break;
  }
}

function clothes(p,id,c,shirt,c0=shirt) {
  if(HI && garb(p,id,c,shirt)) return;
  switch(id) {
    case 'caveman':
      if(HI) { figFringe(p,shade(c0,1.1),-12,27,26,9,40); figFringe(p,0x7d5634,40,25,18.5,8,34); figFringe(p,honey,49,24,16.5,10,36); rope(p,bone,Array.from({length:13},(_,i)=>{ const x=-12+i*2; return [x,47-9*Math.cos(x/12*1.5),19+x*x*-.03+1.5]; }),.6,5); for(let i=-2;i<=2;i++) p.beam(bone,[i*3.4,40.5+Math.abs(i)*1.6,20.6-i*i*.3],[i*3.8,34.5+Math.abs(i)*1.8,21-i*i*.3],1.5,.2,8); break; }
      p.profile([oak,honey],0,0,7,[[35,26,18],[46,30,20],[54,15,13]],false);
      for(let i=-2;i<=2;i++) p.beam(i%2?honey:oak,[i*8,39,16-Math.abs(i)*2],[i*9,28+i%2*5,17-Math.abs(i)*2],5,0,3,false);
      p.diamond(bone,0,41,19,7,13);
      break;
    case 'villager_ancient':
      if(HI) { figStrip(p,bone,[[-17,50],[-4,33],[11,18],[14,2],[13,-20]],10,2.6); figStrip(p,gold,[[-17,50],[-4,33],[11,18],[14,2],[13,-20]],2.4,3.3); orb(p,gold,-11,43,20.6,5,5,2.4,16,8); orb(p,0xb4483b,-11,43,22.4,2.4,2.4,1.4,10,6); break; }
      p.face(bone,[-16,48,14],[-5,34,17],[4,39,17],[-7,52,14]);
      p.face(bone,[-5,34,17],[10,16,15],[18,21,14],[4,39,17]);
      p.diamond(gold,-10,46,16,9,10);
      break;
    case 'worker': case 'farmer':
      if(HI) { for(const s of sides) { figStrip(p,bone,[[s*17,52],[s*13,38],[s*10,26]],4.4,2.7); p.box(steel,s*10,27,19.4,5,5,1.4); } figStrip(p,navy,[[0,31],[0,13]],25,2.2); figStrip(p,shade(navy,1.25),[[0,29],[0,20]],12,3); break; }
      for(const s of sides) p.beam(bone,[s*15,50,11],[s*9,23,14],3.3,3.3,4,false);
      p.patch(navy,0,22,15,24,18);
      p.patch(steel,0,25,15.4,14,2);
      break;
    case 'citizen':
      p.profile(white,0,0,6,[[27,23,17],[33,24,18]],false);
      p.profile(shirt,0,-12,6,[[35,14,9],[46,21,15],[54,17,11]]);
      break;
    case 'astronaut':
      p.box(steel,0,27,-25,39,52,22);
      p.box(c,0,33,17,27,16,6);
      p.patch(silver,-4,34,20.2,12,7);
      p.profile(c,0,0,7,[[48,21],[53,20]],false);
      break;
  }
}

// A single rigid skin keeps all ten life2 pivots at the cost of one draw.
// Bake each part in the neutral pose, retaining its own colour gradient.
function draft(id,v,palm=false) {
  const joints=[], offsets={root:new THREE.Vector3()};
  function part(name,x,y,z=0,parent='root') {
    offsets[name]=new THREE.Vector3(x,y,z).add(offsets[parent]);
    const shape=new Part();
    joints.push({name,x,y,z,parent,shape});
    return shape;
  }
  const wild=id==='caveman', long=id==='villager_ancient', suit=id==='astronaut';
  const c=dye[v], complexion=skins[v], shirt=wild?fur[v]:suit?white:c;
  const boots=wild?oak:suit?iron:leather;
  legs(part,wild?complexion:long||suit?shirt:navy,boots,wild?complexion:boots,long);
  const p=part('body',0,78), head=part('head',0,56,2,'body');
  p.profile([shirt,leather,shirt,shirt,shirt],0,0,6,
    [[long?-38:-13,long?35:27,long?37:26,long?6:0],[9,20,16],[15,19,15],[39,24,17,1],[48,26,15],[54,12,10]]);
  p.patch(gold,0,12,14.4,9,5);
  p.profile(complexion,0,1,5,[[51,8],[61,8]],false);
  headwear(head,id,c,complexion,hairs[v]);
  clothes(p,id,c,shirt);
  if(!wild) figCoat(p,shirt,{hem:long?-38:-13,w:long?35:27,d:long?37:26,z:long?6:0,seed:v,open:!long && !suit});
  for(const s of sides) {
    const side=s<0?'L':'R', sleeve=wild?complexion:shirt, hand=suit?ink:complexion;
    part('arm'+side,25*s,46,0,'body').profile([sleeve,sleeve,suit?c:sleeve,suit?c:sleeve,suit?c:sleeve],0,0,5,
      [[-34,6.1],[-22,6.9],[-8,8.4],[1,8.5],[6.5,6.7,7,0,-s*2],[9.8,3,3.4,0,-s*4]],'end');
    // Sibling pivots let the two-bone solver work entirely in torso space.
    const wrist=part('wrist'+side,25*s,15,0,'body');
    wrist.profile([hand,hand,wild?oak:sleeve,sleeve],0,0,4,
      [[-37,4,5],[-30,6,7.4],[-24,5.2],[-15,7.2],[3,5.9]]);
    shifted(wrist,0,-36,0,q=>{ if(!palm) return figHand(q,hand,s,.95);
      const c0=cos(.62), s0=-s*sin(.62), f=q.face;   /* 指を前腕の先へ、手のひらを上と内側へ向けて、石を下から抱える */
      figPalm({hard:true,face:(c,...v)=>f.call(q,c,...v.map(([a,b,d])=>[a*c0+b*s0,-d+4,b*c0-a*s0]))},hand,s,1.05); });
  }

  return {joints,offsets,suit,long,done:[]};
}

function figure({joints,offsets,suit,long,done}) {
  joints.forEach(({name,shape},i)=>{ if(done[i]) return; shape.grid=name==='head' ? 3.6 : 5; done[i]=shape.finish(); rest(); });
  const positions=[], normals=[], colors=[], indices=[], weights=[]; let bodice;
  const bones=joints.map(({shape,...joint},i)=>{
    const piece=done[i], {x,y,z}=offsets[joint.name];
    piece.translate(x,y,z);
    const {position,normal,color}=piece.attributes;
    if(joint.name==='body') bodice=[positions.length/3,position.count,x,y,z];
    positions.push(...position.array);
    normals.push(...normal.array);
    colors.push(...color.array);
    for(let j=0;j<position.count;j++) {
      indices.push(i,0,0,0);
      weights.push(1,0,0,0);
    }
    return joint;
  });
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geo.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(indices,4));
  geo.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weights,4));
  if(FULL && !suit) skirt(geo,long?-38:-13,bodice);
  return {geo,bones};
}

// The cut faces, fruit and coloured seals point up or out towards the town camera.
function log(p,a,b,r,bark) {
  if(HI) {   // 樹皮のうねと、年輪の見える切り口
    const A=new THREE.Vector3(...a), B=new THREE.Vector3(...b), q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),B.clone().sub(A).normalize()), L=A.distanceTo(B), v=new THREE.Vector3(), n=FULL?40:16, at0=p.positions.length/3;
    const at=(y,R,rough=1)=>Array.from({length:n},(_,i)=>{ const w=tau*i/n, k=R*(1+rough*(.02*sin(w*3+y*.03)+.016*sin(w*11+y*.05))); v.set(k*sin(w),y,k*cos(w)).applyQuaternion(q).add(A); return v.toArray(); });
    const tone=[shade(bark,.8),bark,shade(bark,1.18),shade(bark,.92)], h0=p.hard; p.hard=true;
    p.loft((k,i)=>shade(tone[Math.floor(4*hash(i,r+a[0]))%4],.96+.08*hash(i>>1,k)),(FULL?[0,.012,.15,.3,.45,.6,.75,.9,.988,1]:[0,.02,.35,.7,.98,1]).map(t=>at(t*L,r*(1-.08*t)*(t===0||t===1?.955:1))),false);
    const cut=[[1,0],[.92,.7],[.68,.7],[.61,.7],[.4,.7],[.33,.7],[.03,.7]], col=[shade(bark,.75),0xf2bc73,0xc98e4c,0xf2bc73,0xc98e4c,0xe6ab60];
    p.loft(col,cut.map(([k,o])=>at(L+o,r*.92*k)),false); p.loft(k=>col[5-k],cut.map(([k,o])=>at(-o,r*k)).reverse(),false);
    if(!FULL) (p.whole||=[]).push([at0,p.positions.length/3]);
    p.hard=h0; return;
  }
  p.beam(bark,a,b,r,r*.92,6,true,0xf2bc73);
}

// 果物に添える葉：中央の筋で折れ、先がしなる
function leaf(p,c,a,b,w) {
  const d=b.map((v,i)=>v-a[i]), l=Math.hypot(d[0],d[2])||1, u=[-d[2]/l,0,d[0]/l], h0=p.hard, n=9; p.hard=true;
  const at=(t,m)=>{ const e=w*sin(PI*Math.min(1,t*.96+.03))**.75; return [a[0]+d[0]*t+u[0]*m*e, a[1]+d[1]*sin(t*PI*.62)/sin(PI*.62)+Math.abs(m)*e*.35, a[2]+d[2]*t+u[2]*m*e]; };
  for(let i=0;i<n;i++) for(const m of sides) { const g=[at(i/n,0),at(i/n,m),at((i+1)/n,m),at((i+1)/n,0)], k=shade(c,(m>0?1.05:.9)-.05*(i%2)); p.face(k,...g); p.face(shade(k,.8),...g.slice().reverse()); }
  rope(p,shade(c,1.35),Array.from({length:7},(_,i)=>{ const q=at(i/6,0); q[1]+=.25; return q; }),.45,4); p.hard=h0;
}
function fruit(p,x,y,z,r,c) {
  if(HI) {   // くぼみと軸のある実
    orb(p,(i)=>shade(c,.86+.22*hash(i,x+z)),x,y,z,r*.92,r*.9,r*.92,14,9,(a,v)=>1-.22*Math.max(0,sin(v)-.8)*4*.5);
    rope(p,0x5b3a1c,[[x,y+r*.6,z],[x+1,y+r*1.05,z],[x+2.4,y+r*1.3,z+1]],.9,5); return;
  }
  p.profile(c,x,z,4,[[y-r,0],[y,r,r],[y+r*.86,0]],false);
}
function basket(p,x,y,z) {
  if(HI) shifted(p,0,y-33,0,q=>wicker(q,x,z,17,25,31));
  else p.profile([0xc98237,honey,oak],x,z,7,[[y-31,17],[y-13,23],[y-4,25],[y,25]]);
  fruit(p,x-10,y,z-8,13,red);
  fruit(p,x+9,y+1,z-7,13,0x7fbd38);
  fruit(p,x-9,y,z+10,12,gold);
  fruit(p,x+10,y,z+9,13,0xf14927);
  fruit(p,x,y+8,z,12,orange);
  if(HI) { leaf(p,0x519237,[x-2,y+17,z],[x-17,y+22,z+5],5); leaf(p,0x7da834,[x+2,y+17,z],[x+13,y+25,z-7],4.6); return; }
  p.beam(0x519237,[x,y+12,z],[x-14,y+25,z+4],6,0,4,false);
  p.beam(0xa6cb36,[x,y+10,z],[x+8,y+29,z-2],6,0,4,false);
}

function boulder(p,x,y,z,w,h,d,chips=4) {
  if(HI) {   // 割れ面のある石ひとつと、すき間の小石
    const o=p; p={ get positions() { return o.positions; }, face:(c,q)=>o.face(c,...q) };
    rock(p,0x8f98a6,x,y+h*.5,z,Math.max(w,d)*.98,h*.62,0xc7ced6,x*.7+z);
    for(let i=0;i<chips;i++) { const a=i*1.6+x; rock(p,[0x7a8392,0xa3acb8][i%2],x+w*.72*sin(a),y+5,z+d*.8*cos(a),7,6,0xb8c0ca,i+x); }
    return;
  }
  // Uneven shoulders, a chipped corner and a broad, pale fracture plane.
  p.profile([0x707988,0x929dac,0xb5bfca],x,z,7,
    [[y, w*.82,d*.84],[y+6,w,d],[y+h-9,w*.97,d,2,-2],[y+h,w*.73,d*.68,1,3]]);
  p.face(0xd9dee2,[x-6,y+h+.1,z+6],[x+6,y+h+.1,z+2],[x-9,y+h+.1,z-5]);
}

// Hand targets are in torso coordinates. A missing target leaves that arm free.
function carry(p,kind,era) {
  if(era<2) {
    if(kind==='wood') {
      log(p,[25,60,-59],[25,60,53],11,wood);
      log(p,[45,60,-51],[45,60,60],11,oak);
      log(p,[35,77,-54],[35,77,48],11,0xb56a35);
      if(HI) {   // 三本をぴたりと締める縄。二巻きして、上で結ぶ
        const C=[[25,60],[45,60],[35,77]], hull=(z,r)=>Array.from({length:49},(_,i)=>{ const a=i*tau/48, q=C.reduce((m,v)=>v[0]*cos(a)+v[1]*sin(a)>m[0]*cos(a)+m[1]*sin(a)+1e-6?v:m); return [q[0]+r*cos(a),q[1]+r*sin(a),z+.8*sin(a*2)]; });
        for(const z of [-31,29]) { for(const o of [-2.4,.1,2.6]) rope(p,o===.1?0xe3c48a:0xc9a56a,hull(z+o,12),1.35,6); orb(p,0xc9a56a,35,89.5,z,3.4,2.6,3.6,10,7); for(const s of sides) rope(p,0xd8b87c,[[35,90,z],[35+s*5,92,z+s*3],[35+s*9,87,z+s*6]],1.1,5); }
      } else for(const z of [-31,29])
        p.barrel(bone,35,66,7,[[z-2,23,22],[z+2,23,22]],false);
      return {lean:.12,roll:.085,right:[37,47,30]};
    }
    if(kind==='stone') {
      boulder(p,0,7,39,30,42,22,0);
      return HI ? {lean:-.21,left:[-16,10.5,31],right:[16,10.5,31]} : {lean:-.21,left:[-23,9,42],right:[23,9,42]};
    }
    if(kind==='food') {
      basket(p,29,23,33);
      return {lean:-.07,roll:.11,right:[34,-6,34],left:[8,15,40]};
    }
    // Rolled hides on a dyed cloth bundle.
    p.profile([plum,violet,plum],0,32,6,[[4,23,15],[11,32,20],[33,32,20],[38,25,15]]);
    for(const s of sides) {
      p.beam(s<0?0x995038:honey,[-31,43,32+s*9],[31,43,32+s*9],10,9,6);
      p.box(bone,s*16,28,32,5,51,38);
    }
    p.diamond(gold,0,23,50,13,17);
    return {lean:-.12,left:[-18,4,38],right:[18,4,38]};
  }
  if(kind==='wood') {
    p.box(oak,0,-10,-38,58,7,41);
    for(const s of sides) {
      p.box(wood,20*s,24,-20,7,73,7);
      p.beam(honey,[18*s,52,-20],[18*s,49,13],4);
      p.beam(bone,[18*s,49,13],[15*s,8,15],4);
    }
    for(let i=0;i<6;i++) {
      const x=(i%3-1)*18, z=i<3?-33:-50;
      // Leave clearance for the farmer's brim on the inner row.
      const top=era===3 && i<3 ? 51+3*i : 58+(i*11)%21;
      log(p,[x,-7,z],[x+2,top,z-5],10,[oak,wood,0xbe753c][i%3]);
    }
    for(const y of [8,43]) p.box(bone,0,y,-41,57,4,44);
    return {lean:.32,left:[-18,32,16],right:[18,32,16]};
  }
  const food=kind==='food';
  p.beam(wood,[-80,51,-9],[80,51,-9],5,5,5);
  for(const s of sides) {
    const x=s*70;
    if(food) basket(p,x,3,-9);
    else boulder(p,x,-30,-9,25,36,21);
    for(const f of sides)
      p.beam(bone,[x,51,-9],[x,food?-1:-31,-9+f*21],2.7,2.7,3,false);
    if(!food) p.box(oak,x,-31,-9,31,4,46);
  }
  return {lean:.1,left:[-70,24,2],right:[70,24,2]};
}

// Cart coordinates are relative to the middle of the deck, +Z ahead of the pusher.
const deckY=50, deckZ=106, radius=23, forkZ=52;
function axle(x,r,n=HI ? 28:8) {
  return Array.from({length:n},(_,i) => [x,r*cos(tau*i/n),r*sin(tau*i/n)]);
}

const round = p => { const g=p.finish(); return FULL && g ? curve(g,46) : g; };
function wheels(p,barrow,early) {
  if(barrow && HI) {   // 一輪車の車輪：溝のあるタイヤ、縁、輻、軸受け
    const R=radius, tire=early?wood:ink, rim=early?iron:steel, spoke=early?honey:silver; p.hard=true;
    p.loft([rim,tire,tire,tire,rim,rim,rim,rim],[axle(-5,R-6.5),axle(-7.5,R-4.5),axle(-6,R-.8),axle(6,R-.8),axle(7.5,R-4.5),axle(5,R-6.5),axle(4,R-7.6),axle(-4,R-7.6),axle(-5,R-6.5)],false);
    for(let i=0;i<24;i++) { const a=i*tau/24; p.box(early?iron:0x2a2c36,0,(R-.4)*cos(a),(R-.4)*sin(a),12,1.5,2.6,a); }
    for(const s of sides) for(let i=0;i<8;i++) { const a=(i+(s>0?.5:0))*tau/8; p.beam(spoke,[s*5,4*cos(a),4*sin(a)],[s*2.5,(R-7)*cos(a),(R-7)*sin(a)],1.2,1.1,8,false); }
    p.beam(rim,[-8,0,0],[8,0,0],5.2,5.2,20); p.beam(iron,[-16,0,0],[16,0,0],3,3,14); p.hard=false;
    return;
  }
  if(barrow) {
    p.hard=HI; p.loft([steel,ink,steel],[axle(-8,15),axle(-8,radius),axle(8,radius),axle(8,15)]); p.hard=false;
    p.beam(iron,[-16,0,0],[16,0,0],7);
    return;
  }
  p.beam(iron,[-48,0,0],[48,0,0],5,5,4,false);
  for(const s of sides) {
    const rim=(x,r)=>{
      const ring=axle(s*x,r);
      return s<0?ring.reverse():ring;
    };
    p.hard=HI; p.loft(HI ? [ink,ink,ink,early?honey:steel,early?wood:iron]:[ink,early?honey:steel],
      HI ? [rim(38,radius-1.5),rim(40,radius),rim(47,radius),rim(49,radius-1.5),rim(49.6,17),rim(44,16)]:[rim(38,radius),rim(49,radius),rim(49,17)],false); p.hard=false;
    if(HI) {   // 丸棒の輻と、踏み面の溝
      for(let i=0;i<10;i++) { const a=i*tau/10; p.beam(early?wood:silver,[s*45,4*cos(a),4*sin(a)],[s*45.5,17.5*cos(a),17.5*sin(a)],early?1.9:1.1,early?1.6:1.1,8,false); }
      for(let i=0;i<26;i++) { const a=i*tau/26; p.box(early?iron:0x2a2c36,s*43.5,(radius+.1)*cos(a),(radius+.1)*sin(a),9,1.3,2.2,a); }
      p.beam(bronze,[s*42,0,0],[s*52,0,0],6,4.4,14); p.beam(silver,[s*52,0,0],[s*53.4,0,0],2.2,1.6,8); continue;
    }
    for(let i=0;i<6;i++) {
      const a=i*PI/3;
      const spoke=(d,w)=>[s*47,d*cos(a)-s*w*sin(a),d*sin(a)+s*w*cos(a)];
      p.face(early?wood:iron,spoke(0,-3),spoke(18,-2),spoke(18,2),spoke(0,3));
    }
    p.beam(bronze,[s*44,0,0],[s*54,0,0],7,5,3,'end');
  }
}

function chassis(p,barrow,era) {
  const hover=era>=6, early=era<4;
  p.box(hover?iron:early?oak:steel,0,-5,0,74,10,84);
  for(const s of sides) {
    p.beam(early?wood:iron,[s*25,39,-67],[s*25,-6,-31],5,5,4,'start');
    if(hover) {
      if(HI) {   // 角の丸い浮き船体。帯の光と、上面の冷却口
        const n=56, at=(y,w,d)=>Array.from({length:n},(_,i)=>{ const a=tau*i/n, u=sin(a), v=cos(a); return [s*35+w*.8*Math.sign(u)*Math.abs(u)**.62,y,d*.8*Math.sign(v)*Math.abs(v)**.62]; });
        const h=p.hard; p.hard=true;
        p.loft([ink,shade(navy,.7),shade(navy,.9),navy,cyan,cyan,navy,shade(navy,1.25),shade(navy,1.1)],[at(-27,5,32),at(-26,10,40),at(-22,15,48),at(-15,18.8,53.4),at(-10.6,20,55),at(-8,20.6,55.8),at(-5.4,20,55),at(-3.2,17.6,52.4),at(-1.6,13.6,47.6),at(-1.4,11,45)]);
        for(let i=0;i<4;i++) p.box(ink,s*46,-3.1,-18+i*5,6,2.4,1.8);
        p.hard=h;
      } else p.profile([navy,cyan,navy],s*35,0,4,[[-26,10,40],[-11,20,55],[-5,20,55],[-2,13,47]]);
    } else if(barrow) {
      p.beam(iron,[s*11,-6,20],[s*11,radius-deckY,forkZ],5);
      p.box(steel,s*35,10,0,5,26,82,0,0,-s*.21);
    } else {
      p.beam(early?oak:iron,[s*30,-7,0],[s*30,radius-deckY,0],8,6,4,false);
    }
  }
  if(barrow) p.box(iron,0,10,40,70,26,5,.19);
}

// Broad binding strips span the top and both sides of a stack.
function strap(p,c,z,w,h) {
  const strip=x=>[[x,0,z-3],[x,h,z-3],[x,h,z+3],[x,0,z+3]];
  const [a,b,d,e]=strip(w), [f,g,i,j]=strip(-w);
  p.face(c,a,b,d,e);
  p.face(c,j,i,g,f);
  p.face(c,g,i,d,b);
}
function freight(p,kind,era) {
  const hover=era>=6;
  if(era<4) {
    // Brass-bound travelling chest.
    p.box(plum,0,18,0,64,36,68);
    if(HI) {   // かまぼこ形のふた。胴の面と重ならないよう、胴の上にだけのせる
      const n=18, arc=(z,w,h)=>[...Array.from({length:n+1},(_,i)=>{ const a=PI*i/n; return [w*cos(a),36.4+h*sin(a),z]; })], c=(k,i)=>i>=n?plum:shade(violet,i%3===2?.8:1+.05*(i%2)), o=p.hard; p.hard=true;
      p.loft(c,[arc(34.6,31.5,12.6),arc(34.6,33.4,14.6),arc(-34.6,33.4,14.6),arc(-34.6,31.5,12.6)].reverse());
      p.box(shade(plum,.72),0,36,0,65.6,1.8,69.6);
      for(const f of sides) for(let i=0;i<3;i++) p.box(shade(plum,.8),0,8+i*10,f*33.9,53,.9,.7);
      for(const e of sides) for(let i=0;i<3;i++) p.box(shade(plum,.8),e*31.9,8+i*10,0,.7,.9,56);
      p.hard=o;
    } else p.barrel(violet,0,36,8,[[-34,35,15],[34,35,15]]);
    for(const s of sides) p.box(gold,s*21,25,0,5,51,70);
    p.box(bronze,0,33,35,13,16,3);
    p.patch(ink,0,33,37,4,8);
    if(HI) for(const e of sides) { for(const f of sides) { p.box(bronze,e*30,5,f*33,7,8,5); for(let i=0;i<3;i++) p.box(gold,e*21,8+i*11,f*35.4,2.4,2.4,1.4); } rope(p,bronze,[[e*32,24,-9],[e*37,19,-6],[e*37.6,17,0],[e*37,19,6],[e*32,24,9]],1.6,6); }
  } else if(kind==='wood') {
    if(hover) {
      for(const z of [-33,33]) p.box(oak,0,4,z,74,8,10);
      p.box(honey,0,10,0,74,5,86);
    }
    const base=hover?12:0, h=hover?19:12;
    for(let i=0;i<6;i++) {
      const x=(i%3-1)*22, z=i%2?2:-2;
      p.box([0xbd713a,honey,wood,0xdc9853,0xb66b33,0xf0b66c][i],x,base+(i<3 ? .5 : 1.5)*h,z,21,h,hover?97:116);
    }
    for(const z of [-30,30]) strap(p,hover?iron:leather,z,33,base+2*h+.6);
  } else if(kind==='stone') {
    if(hover) {
      p.box(iron,0,15,0,66,30,74);
      p.box(steel,0,30,0,71,7,79);
      for(let i=0;i<6;i++)
        p.box([0xbac1c6,0x94a1af,0xd4d9de][i%3],
          21*(i%3-1),41,i<3?-18:18,19,16,34);
    } else {
      for(const s of sides) {
        p.box(0x838f9d,0,11,18*s,61,22,35);
        p.box(s<0?0xadb6c2:0xc7cdd5,15*s,33,0,29,22,65);
      }
    }
  } else if(kind==='food') {
    if(hover) {
      p.box(0x448038,0,16,0,68,32,76);
      if(HI) {   // 積み重ねできる収穫箱：風を通す縦穴、持ち手の口、角の当て
        const o=p.hard; p.hard=true;
        for(const f of sides) {
          for(const y of [8,17]) for(let i=0;i<6;i++) { p.box(0x1f3d1b,(i-2.5)*9.4,y,f*38.1,6.2,4.6,.8); p.box(0x1f3d1b,f*34.1,y,(i-2.5)*10.6,.8,4.6,7); }
          p.box(0x2c5a26,0,25.6,f*38.2,22,5.4,1); p.box(0x142a12,0,25.4,f*38.5,17,3.2,1);
          p.box(0x2c5a26,f*34.2,25.6,0,1,5.4,24); p.box(0x142a12,f*34.5,25.4,0,1,3.2,19);
          for(const e of sides) p.box(0x5e9c4a,e*33,15,f*37,5,28,5);
        }
        p.hard=o;
      }
      for(const s of sides) p.box(0x95bf3e,0,32,s*37,70,7,5);
      for(let i=0;i<9;i++)
        fruit(p,21*(i%3-1),34+i%2*5,23*(Math.floor(i/3)-1),14,
          [red,gold,0x86c334,orange][i%4]);
      if(HI) for(let i=0;i<6;i++) { const a=i*tau/6+.4; leaf(p,i%2?0x5f9a34:0x78b934,[3*sin(a),46,3*cos(a)],[21*sin(a),54+3*(i%3),21*cos(a)],5.4); }
      else for(const s of sides) p.beam(0x78b934,[0,40,0],[s*16,61,s*9],9,0,4,false);
    } else {
      for(const s of sides) {
        const x=s*16,z=s*13,h=s<0?49:59;
        if(HI) {   // 口をしぼった麻袋：ふくらみ、縫い目、ひだ、結び縄
          const c=s<0?0xc99a55:0xe2cd9e, n=FULL?60:22, at0=p.positions.length/3, at=(y,w,d,f=0)=>Array.from({length:n},(_,i)=>{ const a=tau*i/n, k=1+f*(.03+.13*cos(a*(FULL?15:11)))+.02*sin(a*3+y*.2+s); return [x+w*k*sin(a),y+(f>1?1.5*sin(a*7+s):0),z+d*k*cos(a)]; });
          p.hard=true; p.loft((k,i)=>shade(c,k>10?.42-.1*(k-11):.92+.1*hash(FULL?i>>2:i,k+s)),[at(0,14,18),at(3,19,24),at(12,22.5,28),at(24,22,27),at(h-16,16.5,20),at(h-8,9.5,11,.5),at(h-4,6,6.8,1),at(h,8.6,9.6,1.2),at(h+5,11.5,12.5,1.5),at(h+4.4,9.6,10.6,1.5),at(h-1,4,4.6,.8),at(h-5,2.6,3,.4),at(h-6,.1,.1)],false); p.hard=false; if(!FULL) (p.whole||=[]).push([at0,p.positions.length/3]);
          for(let k=0;k<3;k++) rope(p,k%2?0x7a5228:0x9a6a38,Array.from({length:21},(_,i)=>{ const a=tau*i/20; return [x+6.9*sin(a),h-6.2+k*1.9+.5*sin(a*2),z+7.7*cos(a)]; }),1.15,5);
          for(const e of sides) rope(p,0x9a6a38,[[x+e*1.5,h-4,z+8],[x+e*5,h-9,z+11.5],[x+e*6.5,h-17,z+15]],.9,5);
          for(let i=0;i<9;i++) rope(p,shade(c,.62),[[x+20.6*s,6+i*3.2,z-2],[x+21.8*s,7.5+i*3.2,z+2.4]],.6,4);
          p.diamond(0x548634,x,20,z+28.6,13,17); p.diamond(0xb9d27a,x,20,z+29,5,9);
          continue;
        }
        p.profile([s<0?0xe1b053:bone,s<0?honey:0xecd094,0x51832b,gold],x,z,5,
          [[0,17,22],[22,21,29],[h-6,7,9],[h,6],[h+7,12]],'end');
        p.diamond(0x548634,x,23,z+24,15,19);
      }
    }
  } else if(hover) {
    for(const s of sides) {
      const x=17*s;
      p.box(s<0?plum:violet,x,26,0,32,52,70);
      p.box(0x9875ce,x,52,0,33,7,72);
      p.box(gold,x,54,0,10,5,74);
      p.patch(white,x,36,35.5,13,10);
      if(HI) {   // 角の金具、留め金、表示灯、側面の溝
        for(const e of sides) for(const f of sides) for(const g of sides) p.box(silver,x+e*14.6,g<0?3.5:47,f*33.6,5,6,5);
        for(let i=0;i<4;i++) p.box(shade(s<0?plum:violet,.7),x+s*16.4,14+i*8,0,1.2,2.6,50);
        p.box(iron,x,47,36,11,6,2.6); p.box(cyan,x,47,37.4,6,1.6,1); for(let i=0;i<4;i++) p.box(ink,x-4.4+i*2.9,36,35.9,1.3,6.6,.7);
        p.box(shade(s<0?plum:violet,.7),x,17,35.4,24,14,1.2); for(let i=0;i<3;i++) p.box([cyan,gold,red][i],x-6+i*6,17,36.2,2.6,2.6,.9);
        p.beam(iron,[x-6,57,-12],[x-6,57,12],1.6,1.6,8);
      }
    }
  } else {
    p.box(violet,0,22,-19,63,44,38);
    p.box(gold,0,23,-19,7,45,40);
    if(HI) { for(const e of sides) for(const g of sides) p.box(bronze,e*29.6,g<0?4:40,-1,6,7,4); {   // 旅行箱：ふたの合わせ目、当て板、持ち手、留め金
        const d=shade(violet,.72); p.box(d,0,34.4,-19,63.8,1.4,38.8); for(const e of sides) { p.box(d,e*31.4,18,-19,1.4,26,27); p.box(shade(violet,1.12),e*31.9,18,-19,1,21,22); p.box(bronze,e*17,34,.3,5,7,1.6); rope(p,leather,[[e*32,23,-26],[e*35.4,20.5,-24],[e*35.8,20,-19],[e*35.4,20.5,-14],[e*32,23,-12]],1.3,7); }
        for(let i=0;i<9;i++) for(const e of sides) orb(p,gold,e*2.6,3.4+i*4.7,1.4,.7,.7,.5,7,4); rope(p,leather,[[-8,44.6,-19],[-7,49,-19],[0,50.4,-19],[7,49,-19],[8,44.6,-19]],1.6,7); }
      p.box(white,-17,20,.6,15,10,1); for(let i=0;i<3;i++) p.box(ink,-17,23-i*3,1.2,10,1,.5); p.hard=true;
      const N=FULL?72:24, at0=p.positions.length/3, at=(y,r,g=.4)=>Array.from({length:N},(_,i)=>{ const a=tau*i/N, q=r-(i%6||!g||!FULL?0:g); return [q*sin(a),y,20+q*cos(a)]; });   // 樽：ふくらんだ板と、鉄のたが
      p.loft((k,i)=>shade([wood,0xb06a3a,0x8c4c2a,0xa35c32][Math.floor(i/(N/12))%4],.94+.1*hash(Math.floor(i/(N/12)))),[at(0,17.4),at(8,20),at(16,21.6),at(25,22.2),at(34,21.6),at(42,20),at(49.6,17.6,.25),at(49.6,15.6,0)],false); p.loft(shade(honey,.8),[at(49.6,15.6,0),at(46.6,15.4,0),at(46.6,.1,0)],false);
      for(const [y,r] of [[6,19.8],[15,21.7],[35,21.8],[44,19.8]]) p.loft(iron,[at(y-1.7,r+.4,0),at(y-1.6,r+1.3,0),at(y+1.6,r+1.3,0),at(y+1.7,r+.4,0)],false);
      for(let i=-2;i<=2;i++) p.beam(shade(honey,i%2?.7:.9),[i*6.2,46.8,20-Math.sqrt(230-i*i*38)],[i*6.2,46.8,20+Math.sqrt(230-i*i*38)],.35,.35,4,false); p.hard=false; if(!FULL) (p.whole||=[]).push([at0,p.positions.length/3]); }
    else p.profile([wood,iron,honey,iron,wood],0,20,6,
      [[0,17],[9,21],[14,21],[37,21],[42,21],[49,17]],'end');
  }
}

/** w：作りかけ（replay.js）。作り終えた段は飛ばす */
function build(kind,era,w) {
  if(!w.draft) { w.draft=draft(outfits[era],(PORTER_KINDS.indexOf(kind)+era)%4,HI && kind==='stone' && era<2); rest(); }
  const person=w.person ||= figure(w.draft); rest();
  const load=new Part();
  if(era<2 || (era<4 && kind!=='goods')) {
    const pose=carry(load,kind,era);
    return {person,pose,load:round(load)};
  }
  const barrow=kind==='stone' && era<6;
  const once=(key,draw)=>{ if(!(key in w)) { const p=new Part(); draw(p); w[key]=round(p); rest(); } return w[key]; };
  return {person,pose:{lean:era>=6 ? .14 : .24},load:once('load',p=>freight(p,kind,era)),
    cart:once('cart',p=>chassis(p,barrow,era)),wheels:once('axle',p=>{ if(era<6) wheels(p,barrow,era<4); }),wheelZ:barrow?forkZ:0};
}

// The same outward elbow pole as life2's hand solver. The centre of the palm
// is 30 below the elbow. Free arms use the original shoulder and wrist swings.
const downAxis=new THREE.Vector3(0,-1,0);
function armSolver(upper,lower,s,grip) {
  const hand=new THREE.Vector3(), direction=new THREE.Vector3(), bend=new THREE.Vector3();
  const axis=new THREE.Vector3(), inverse=new THREE.Quaternion();
  function bone(node,from,to,length) {
    axis.subVectors(to,from);
    node.scale.y=axis.length()/length;
    node.quaternion.setFromUnitVectors(downAxis,axis.normalize());
  }
  return function solve(loaded,swing,body,cart) {
    if(cart) {
      // Move the grip from the sprung deck back into the leaning torso's space.
      hand.set(25*s,35,-64).applyQuaternion(cart.quaternion).add(cart.position)
        .sub(body.position).applyQuaternion(inverse.copy(body.quaternion).invert());
    } else if(loaded && grip) {
      hand.fromArray(grip);
    } else {
      upper.scale.y=lower.scale.y=1;
      upper.rotation.set(.06-s*swing,0,s*.1);
      lower.position.set(0,-31,0).applyQuaternion(upper.quaternion).add(upper.position);
      lower.quaternion.copy(upper.quaternion);
      lower.rotateX(-.33+s*.13*swing);
      return;
    }
    direction.subVectors(hand,upper.position);
    const d=direction.length()*.5;
    direction.normalize();
    bend.set(s*.75,-1,-.68);
    bend.addScaledVector(direction,-bend.dot(direction)).normalize();
    lower.position.copy(upper.position).addScaledVector(direction,d)
      .addScaledVector(bend,Math.sqrt(Math.max(0,31*31-d*d)));
    bone(upper,upper.position,lower.position,31);
    bone(lower,lower.position,hand,30);
  };
}

// Fold the knees under weight while retaining the stagger and foot roll.
// Project both segments separately to keep the supporting sole at ground level.
function strideLeg(leg,knee,angle,lift,moving,flex) {
  const swing=angle+(moving?Math.atan2(knee.position.z-2,36):0);
  const thigh=swing-.34*lift-flex*.55, shin=thigh+.82*lift+flex;
  leg.rotation.x=thigh;
  knee.rotation.x=shin-thigh;
  const sole=shin>0?4+16*cos(PI/5):-12;
  const contact=36*cos(thigh)+knee.position.z*sin(thigh)+42*cos(shin)+sole*sin(shin);
  leg.position.y=contact+(flex?7:5)*lift;
}

function bind(r,data,model,era) {
  const {pose,wheelZ}=model;
  const left=armSolver(r.armL,r.wristL,-1,pose.left);
  const right=armSolver(r.armR,r.wristR,1,pose.right);
  const robe=HI && outfits[era]==='villager_ancient', stride=outfits[era]==='villager_ancient' ? (robe?.33:.34) : .44;   /* 長衣は小またで、膝も深く折らない */
  let loaded=true, time=0, walking=false, phase=0;
  let rate=null; const full=()=>stride*(loaded ? (robe ? .57 : .67) : 1);
  data.pace={set(v) { rate=Math.min(20,Math.max(3,PI*v/(2*.078*full()))); }};   // 進む速さに合わせた歩調
  data.animate=(t,moving)=>{
    // Accumulate, so that dropping the load changes the pace but not the pose.
    const dt=Math.max(0,Math.min(.1,t-time));
    time=t;
    walking=moving;
    phase+=dt*(rate??cadence[era]*(loaded ? .86 : 1));
    const step=moving?sin(phase):0, lift=moving?cos(phase):0;
    const reach=moving?full():0, flex=loaded ? (robe?.16:.43) : 0;
    strideLeg(r.left,r.leftKnee,-reach*tread(phase),Math.max(0,lift),moving,flex);
    strideLeg(r.right,r.rightKnee,-reach*tread(phase+PI),Math.max(0,-lift),moving,flex);
    const dip=4*step*step, breath=sin(3*t);
    r.body.position.y=(loaded?(robe?77.4:74):78)-dip+1.1*breath;
    const lean=loaded ? pose.lean+.006*dip : moving ? .085 : 0;
    const roll=loaded ? pose.roll??0 : 0;
    r.body.rotation.set(lean+.018*sin(2*t),(loaded?-.06:-.13)*step,
      roll+.026*step+.016*sin(1.9*t));
    r.head.rotation.set(.035*cos(2*t)-r.body.rotation.x,
      .11*step+(moving||loaded ? .08 : .48)*sin(1.47*t)*cos(.58*t),0);

    if(r.cart) {
      const pitch=moving ? .018*sin(2*phase) : 0;
      r.cart.rotation.x=pitch;
      r.cart.position.set(0,deckY+(r.wheels?wheelZ*sin(pitch):3*sin(3.7*t)),deckZ);
      r.load.position.y=moving ? .85*step*step : 0;
      if(r.wheels) rollWheel(r.wheels,t,(loaded?290:380)/radius,moving);
    }
    swayHem(r.root,r.left.rotation.x-r.body.rotation.x,r.right.rotation.x-r.body.rotation.x,t,step,moving,robe?.8:.62);
    const swing=moving?step*(loaded ? .24 : .42):.045*sin(2.2*t);
    left(loaded,swing,r.body,r.cart);
    right(loaded,swing,r.body,r.cart);
  };
  data.setLoaded=value=>{
    loaded=!!value;
    r.load.visible=loaded;
    data.animate(time,walking);
  };
  data.animate(0,false);
}

export function createPorter(kind,era) {
  if(!PORTER_KINDS.includes(kind)) return null;
  era=Math.min(7,Math.max(0,Math.floor(era)||0));
  const key=kind+era;
  if(!cache.has(key)) { if(!wips.has(key)) wips.set(key,{}); cache.set(key,build(kind,era,wips.get(key))); wips.delete(key); }
  const model=cache.get(key);
  const group=new THREE.Group(), root=new THREE.Group(), r={};
  const person=new THREE.SkinnedMesh(model.person.geo,cloth);
  person.name='porter';
  person.castShadow=true;
  r.root=person;
  const bones=model.person.bones.map(({name,x,y,z,parent})=>{
    const joint=new THREE.Bone();
    joint.name=name;
    joint.position.set(x,y,z);
    r[parent].add(joint);
    r[name]=joint;
    return joint;
  });
  person.bind(new THREE.Skeleton(bones));
  root.add(person);
  root.scale.setScalar(.001);
  group.add(root);
  function mesh(name,parent,material) {
    const node=new THREE.Mesh(model[name],material);
    node.name=name;
    node.castShadow=true;
    parent.add(node);
    r[name]=node;
  }
  if(model.cart) mesh('cart',root,era>=4?metal:cloth);
  if(model.wheels) {
    mesh('wheels',root,wheelMetal);
    r.wheels.position.set(0,radius,deckZ+model.wheelZ);
  }
  mesh('load',r.cart||r.body,cloth);
  bind(r,group.userData,model,era);
  group.updateMatrixWorld(true);
  return group;
}
