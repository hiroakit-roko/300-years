// Three visits to the square. +Z forward, 1000 units per tile as in life2.
import * as THREE from 'three';
import { HI as FULL, gather, organic, crease, detail, roundRings, flameify } from './detail.js';
import { bevelBox } from './fine.js';
import { torso, sash } from './revel.js';
import { GIFTS, flameOf, plinth, pocketWatch, portrait as groupPhoto } from './gift.js';
import { via, fan, rope as cord, orb as ball, blossom as bloom, shade as tone } from './relics.js';
import { figFace, figHead, figHair, figBeard, figHand, figShoe, figWrap, figCuff, figPleats, shifted } from './figure.js';
const HI=true;   // スマホも同じ作りから、小さすぎて見えない面を間引いて使う（gather）

const {sin,cos,PI} = Math, tau = 2*PI, sides = [-1,1];
const ink=0x191d29, navy=0x233d6c, leather=0x432e28, white=0xfff5dd, gold=0xf4b842;
const silver=0xe1e7ef, snow=0xfffdf6, oak=0x613627, honey=0xd69a55, teal=0x168f87;
const bronze=0xbb7639, brass=0xffcf63, iron=0x435065, sky=0x92d7e5, wine=0x902f48;
const cloth = detail(new THREE.MeshStandardMaterial({side:THREE.DoubleSide,vertexColors:true,roughness:.84,metalness:.03}),{scale:.004,type:13});
const crystal=new THREE.MeshPhysicalMaterial({color:0xe8f7ff,transparent:true,opacity:.2,roughness:.04,metalness:0,clearcoat:1,depthWrite:false});
const childScale=.72, spacing=94;
import { rest } from './replay.js';
const wips=new Map();
const pairs=new Map(), gifts=new Map(), bouquets=new Map();
const clampEra=era=>Math.max(0,Math.min(7,Math.trunc(era)||0));

// Flat-shaded section helpers from life2. Each section is local to its joint.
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

  loft(c,rings,caps=true) {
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
      for(let i=2;i<first.length;i++) this.face(tint(0,0),first[0],first[i],first[i-1]);
    if(caps && caps!=='start')
      for(let i=2;i<last.length;i++) this.face(tint(rings.length-2,0),last[0],last[i-1],last[i]);
  }

  // Y sections [height, half width, half depth, forward shift, lateral shift].
  profile(c,x,z,n,sections,caps=true) {
    if(HI && n<9) { const q=[,,,,.73,.84,.9,.93,.96][n] || 1; n=12; sections=sections.map(([y,w,d=w,...r])=>[y,w*q,d*q,...r]); }   /* 角柱の手足と胴を丸く */
    this.loft(c,sections.map(([y,w,d=w,dz=0,dx=0])=>w===0 ? [[x+dx,y,z+dz]] :
      Array.from({length:n},(_,i)=>{
        const a=tau*(i+.5)/n;
        return [x+dx+w*sin(a),y,z+dz+d*cos(a)];
      })),caps);
  }

  box(c,x,y,z,w,h,d) {
    if(HI && bevelBox(this,c,x,y,z,w,h,d)) return;
    this.hard=true;
    this.loft(c,sides.map(s => [[1,1],[1,-1],[-1,-1],[-1,1]].map(([i,j]) =>
      [x+i*w/2,y+s*h/2,z+j*d/2])));
    this.hard=false;
  }

  beam(c,a,b,r,end=r,n=4,caps=true) {
    const v = new THREE.Vector3(), dir = new THREE.Vector3().fromArray(b).sub(v.fromArray(a)).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),dir);
    const ring = ([x,y,z],radius) => Array.from({length:n},(_,i) => {
      const angle = (i+.5)*tau/n;
      v.set(radius*sin(angle),0,radius*cos(angle)).applyQuaternion(q);
      return [x+v.x,y+v.y,z+v.z];
    });
    this.loft(c,[ring(a,r),end ? ring(b,end) : [b]],caps);
  }

  diamond(c,x,y,z,w,h) {
    this.face(c,[x,y-h/2,z],[x+w/2,y,z],[x,y+h/2,z],[x-w/2,y,z]);
  }

  finish() {
    if(!FULL && this.ranges.length) { this.joints=this.ranges; gather(this,4); this.ranges.forEach((r,i)=>{ r.end=this.ranges[i+1]?.start ?? this.positions.length/3; }); } else if(!FULL) gather(this,3);
    const g=new THREE.BufferGeometry(), p=new THREE.Float32BufferAttribute(this.positions,3);
    g.setAttribute('position',p);
    crease(g,50);
    const norm=g.attributes.normal;
    const rigged=this.ranges.length>0;
    if(!rigged) this.ranges.push({start:0,end:p.count});
    const indices=rigged && new Uint8Array(4*p.count);
    const weights=rigged && new Uint8Array(4*p.count);
    // Keep life2's local colour gradient even when batching the limbs together.
    for(const {index,start,end} of this.ranges) {
      let min=Infinity,max=-Infinity;
      for(let i=start;i<end;i++) {
        min=Math.min(min,p.getY(i));
        max=Math.max(max,p.getY(i));
      }
      for(let i=start;i<end;i++) {
        if(rigged) {
          indices[4*i]=index;
          weights[4*i]=1;
        }
        const h=(p.getY(i)-min)/(max-min || 1);
        const shade=.81+.23*h+.11*norm.getY(i)+.035*norm.getX(i);
        for(let j=0;j<3;j++) this.colors[3*i+j]*=shade;
      }
    }
    g.setAttribute('color',new THREE.Float32BufferAttribute(this.colors,3));
    if(rigged) {
      g.setAttribute('skinIndex',new THREE.BufferAttribute(indices,4));
      g.setAttribute('skinWeight',new THREE.BufferAttribute(weights,4));
    } else g.computeBoundingBox();
    return g;
  }

  ranges=[]; n=0; done=0;
  draw(index,paint) {
    if(++this.n<=this.done) return;   // 作りかけ（replay.js）の続き：済んだ関節は飛ばす
    rest();
    const start=this.positions.length/3;
    paint(this);
    this.ranges.push({index,start,end:this.positions.length/3}); this.done=this.n;
  }
}

function face(p,skin,child) {
  const hair=child ? 0x422936:snow;
  if(HI) { const at0=p.positions.length/3; p.hard=true; figHead(p,skin,hair,{old:!child}); p.hard=false; (p.fine||=[]).push([at0,p.positions.length/3]); } else {
  p.profile(skin,0,1,6,[[0,6,7,3],[6,10.5,11,2],[19,12,12]],'start');
  for(const s of sides) {
    p.diamond(ink,5*s,11,13,4,4);
    p.face(hair,[5*s-3,14,13],[5*s+3,14,13],[8*s,15.5,11]);
  }
  p.beam(skin,[0,11,11],[0,8,16],2.8,0,4,false);
  p.face(0xb45347,[-2,6,12.8],[0,4.5,12.6],[2,6,12.8]);

  }
  // A high silver knot keeps the crown visible from the back, even in a bow.
  const ring=(y,w,d)=>Array.from({length:8},(_,i)=>{
    const a=tau*(i+.5)/8, f=cos(a);
    return [w*sin(a),y??(f>.5 ? child?16:18 : f>0?8:1),d*f-1];
  });
  if(HI) { p.hard=true; figHair(p,child ? hair:0xd8d3cb,{seed:child ? 3:5}); p.hard=false; }
  else p.loft((k,i)=>!child && !k && i!==7 ? silver:hair,
    [ring(null,14,16),ring(21,15,16),ring(27,9,10)],'end');
  if(HI && child) return;
  if(child) {
    p.beam(hair,[-3,24,3],[9,32,2],6,0,5,false);
    p.beam(hair,[-4,20,11],[6,13,14],5,0,5,false);
  } else {
    p.profile(HI ? [teal,0xcfcac2,0xd8d3cb]:[teal,silver,snow],0,-13,6,[[17,8],[21,9],[27,11],[33,7]],'end');
    if(HI) { ball(p,(i)=>i%2 ? 0xc9c4bc:0xdedad2,0,33,-13,7.2,4.6,7.2,22,8); for(let i=0;i<14;i++) { const a=i/14*tau; p.beam(i%2 ? 0xc2bdb5:0xe4e0d9,[8*sin(a),19,-13+8*cos(a)],[5*sin(a+.7),33,-13+5*cos(a+.7)],1.5,1,4,false); } return; }   /* まげの毛筋 */
    for(const s of sides) p.beam(silver,[s*12,15,4],[s*11,3,2],4,0,4,false);
  }
}

// Outer cloth, child's tunic, family trim, adult and child hem lengths.
const outfits=[
  [0x995232,0xd18442,0xffdc9b,-18,-13],
  [0x247c79,0xf6db9b,0xf2b751,-30,-19],
  [0x445c91,0xb44638,0xffd583,-25,-17],
  [0x693759,0x2f9080,0xf6bd68,-29,-22],
  [0x354b6a,0xc04849,white,-19,-16],
  [0x825044,0x2f76ae,0xffbb45,-13,-11],
  [0x266867,0xec8441,white,-12,-8],
  [0x414e74,0xd4e7f4,0x58ebe8,-14,-10],
];

function clothes(p,era,child,skin) {
  const outfit=outfits[era], coat=outfit[+child], trim=outfit[2], hem=outfit[child?4:3];
  const belt=era<3 ? leather:era===7 ? navy:trim;
  const mantle=era===0 || era===2 || era===3 || era>=6;
  const band=[oak,coat,trim,wine,coat,coat,wine,navy][era];
  const collar=[honey,coat,navy,trim,coat,coat,trim,trim][era];
  const p0=p.positions.length;
  p.profile([trim,coat,belt,coat,band,collar],0,0,6,
    [[hem,30,25],[hem+4,29,24],[3,25,19],[10,23,18],
      [38,mantle?28:25,mantle?20:18,1],[47,mantle?31:27,mantle?21:16],[54,13,11]],'end');
  p.profile(skin,0,2,4,[[50,9],[61,9,9,3]],false);
  figPleats(p,coat,[2,25,19],[hem+4.5,29,24]);
  if(HI && era) {   // 前掛け・えり・たすきを、体の表面に沿わせる
    const S=torso(p,[p0,p.positions.length]), both=(...a)=>{ sash(p,S,...a); sash(p,S,a[0],a[1].map(([x,y])=>[-x,y]),a[2],a[3]); };
    if(era===1) { const c=child?teal:white; sash(p,S,c,[[-17,51],[-10,42],[2,28],[17,12]],4.2,{edge:gold,n:20}); sash(p,S,c,[[17,12],[2,28],[-10,42],[-17,51]],4.2,{edge:gold,back:true,n:26,lift:3.6}); ball(p,gold,-9,41,S.cast([-9,41,80],[0,0,-1]).p[2]+1.6,3.6,3.6,1.8,14,8); }
    else if(era<4) { ball(p,gold,0,39,S.cast([0,39,80],[0,0,-1]).p[2]+1.4,4.4,5.4,2,16,9); cord(p,gold,Array.from({length:21},(_,i)=>{ const a=-PI/2+i/20*PI, x=14*sin(a), y=53-14*cos(a); return [x,y,(S.cast([x,y,80],[0,0,-1])?.p[2] ?? 10)+.8]; }),1,6); }
    else if(era===4) { sash(p,S,white,[[0,50],[0,36],[0,15]],6,{n:18}); both(tone(coat,.72),[[13,52],[9,38],[5,16]],3.2,{lift:1.2,n:16}); ball(p,wine,0,45,S.cast([0,45,80],[0,0,-1]).p[2]+1.6,3.4,2.6,2,12,7); both(wine,[[2,45],[7,46]],2.6,{lift:1.8,n:4}); }
    else if(era===5) { sash(p,S,navy,[[0,33],[0,14]],12,{edge:tone(navy,1.5),n:14}); both(navy,[[10,32],[13,42],[15,52]],2.4,{edge:tone(navy,1.5)}); for(const s of sides) ball(p,trim,s*10,32,S.cast([s*10,32,80],[0,0,-1]).p[2]+1.4,1.8,1.8,1,10,6); sash(p,S,tone(navy,1.4),[[0,25],[0,17]],5.5,{lift:1.2}); }
    else { if(era===6) sash(p,S,wine,[[-12,51],[-14,34],[-17,12]],4,{edge:gold,n:16}); else sash(p,S,trim,[[0,50],[0,12]],1.4,{n:16}); ball(p,trim,10,34,S.cast([10,34,80],[0,0,-1]).p[2]+1,2.6,2.6,1.2,12,7); }
    const h0=p.hard; p.hard=true; cord(p,tone(collar,.9),Array.from({length:29},(_,i)=>[12.4*sin(i/28*tau),53.6-1.6*cos(i/28*tau),10.4*cos(i/28*tau)]),1.7,8); p.hard=h0;
  } else if(era===0) {
    for(let i=-2;i<=2;i++)
      p.beam(i%2 ? honey:oak,[i*9,40,17-2*Math.abs(i)],[i*10,28+i%2*4,18-2*Math.abs(i)],6,0,3,false);
  } else if(era===1) {
    p.beam(child?teal:white,[-16,49,12],[13,12,15],6,5,4,false);
    p.diamond(gold,-10,42,20,9,11);
  } else if(era<=3) {
    p.diamond(gold,0,39,20,9,13);
  } else if(era===4) {
    p.face(white,[-13,47,16],[0,24,18],[13,47,16]);
    for(const s of sides) p.beam(white,[s*8,23,16],[s*16,50,11],3,4,4,false);
    p.diamond(wine,0,40,18,7,14);
  } else if(era===5) {
    for(const s of sides) p.beam(navy,[s*10,15,15],[s*16,50,12],4,4,4,false);
    p.face(navy,[-11,14,15],[11,14,15],[12,32,17],[-12,32,17]);
    p.diamond(trim,0,26,18,6,7);
  } else {
    if(era===6) p.beam(wine,[-11,47,15],[-18,17,13],7,5);
    else p.beam(trim,[0,14,15],[0,44,18],2,2,4,false);
    p.diamond(trim,10,32,17,7,9);
  }
}

function cane(p,era) {
  const shaft=era<5 ? 0x8a4a26:iron;
  p.profile([ink,shaft,era===7?sky:gold,shaft],0,0,5,
    [[0,4],[7,4],[68,4.5],[74,5],[82,5]],'start');
  // Crooked handle, its high point cupped in the palm.
  if(HI) { const h0=p.hard; p.hard=true; cord(p,(i,j)=>tone(shaft,.86+.24*((i*3+j)%4)/3),[[0,70,0],[0,79,-3],[0,83,-9],[0,84,-1],[0,83.6,7],[0,80,14],[0,72,17.4],[0,67,15]].slice(2),u=>5.2-1.6*u,12); ball(p,shaft,0,83,-9,5.6,5.2,4.6,14,9); ball(p,gold,0,66.4,14.8,3.8,3.2,3.6,12,8); for(const y of [61,65]) cord(p,gold,Array.from({length:21},(_,i)=>[5*sin(i/20*tau),y,5*cos(i/20*tau)]),1.1,6); p.hard=h0; return; }
  p.beam(era<5?honey:leather,[0,81,-12],[0,82,11],7,7,4,'start');
  p.beam(shaft,[0,82,10],[0,72,16],7,5,4,'end');
}

// Each vertex is local to one joint. Cache the layout and buffer, never a pose.
function buildPair(era) {
  if(!wips.has(era)) wips.set(era,new Part());
  const model=wips.get(era), joints=[]; model.n=0;
  function person(child) {
    function joint(name,paint,parent='root') {
      const index=joints.length;
      joints.push({child,name,parent});
      if(paint) model.draw(index,paint);
      return index;
    }
    const skin=child ? 0xffcf9b:0xe6a378, outfit=outfits[era];
    const sleeve=era===0 ? skin:outfit[+child], cuff=era===0 ? oak:outfit[2];
    const pants=era<2 ? skin:era<4 ? 0x5e423b:navy;
    const body=joint('body',p=>clothes(p,era,child,skin));
    const waist=joint('waist'), hem=joint('hem');
    joint('head',p=>face(p,skin,child),'body');
    if(!child) joint('stick',p=>cane(p,era));
    for(const side of ['L','R']) {
      joint('thigh'+side,p=>p.profile(pants,0,0,4,[[-37,10,10],[2,12,12]],'start'));
      joint('shin'+side,p=>{ p.profile(pants,0,0,4,HI?[[-35,8,9],[-22,9.8,10.6,-.8],[0,11,11]]:[[-35,8,9],[3,11,11]],'end'); if(HI) { const h=p.hard; p.hard=true; ball(p,pants,0,.2,0,8.15,8.6,8.3,20,12); p.hard=h; } });
      joint('boot'+side,p=>{
        p.profile([leather,era===7?cuff:leather],0,0,5,HI?[[-10,10,16,4],[-3,9,13,2],[4,7,8,-2]]:[[-10,10,16,4],[-3,10,15,3],[5,8,9,-1]]);
        if(era) figShoe(p,leather); else if(HI) { figShoe(p,leather); figWrap(p,leather,12); }
      });
      joint('arm'+side,p=>p.profile(sleeve,0,0,4,HI?[[-36,8.4],[-22,10],[-8,11.8],[1,11.6],[6.5,9.4,10,0,side==='L'?1.5:-1.5],[10,5.6,6.4,0,side==='L'?3:-3],[11.4,1.8,2.2,0,side==='L'?3.6:-3.6]]:[[-34,9],[-8,13],[6,10]],'end'));
      joint('wrist'+side,p=>{
        const wave=child && side==='R';
        p.profile([skin,skin,cuff,sleeve],0,0,4,
          [[wave?-43:-37,5,5],[-31,8,9],[-25,7],[-19,10],[4,9]],'start');
        if(!wave) shifted(p,0,-36,0,q=>figHand(q,skin,side==='L'?-1:1,.95));
        if(HI) { const h=p.hard; p.hard=true; ball(p,sleeve,0,.4,0,8.5,8.5,8.5,20,12); p.hard=h; }   /* ひじの丸み */
        if(era) figCuff(p,cuff,-25,7.2,1,1,3,sleeve);
        if(wave) p.beam(skin,[-3,-31,1],[-10,-36,3],4,2,3);
      });
    }
    return {body,waist,hem};
  }
  const elder=person(false), child=person(true);
  // Keep the lower edge of the coat at the hips as the back folds.
  rest(); wips.delete(era);
  const geo=model.finish(), {position,skinIndex}=geo.attributes;
  for(const {body,waist,hem} of [elder,child]) {
    for(let i=0;i<position.count;i++) {
      if(skinIndex.getX(i)!==body) continue;
      const y=position.getY(i);
      if(y<=10) skinIndex.setX(i,y<0?hem:waist);
    }
  }
  return {geo,joints};
}

const down=new THREE.Vector3(0,-1,0);

// Solve in each person's unscaled frame. The end targets are the ankle, the
// clasped hands, the cane grip and (when giving) the spot on the ground.
function limb(upper,lower,unit,length,poleX,poleY,poleZ) {
  const axis=new THREE.Vector3(), bend=new THREE.Vector3();
  function aim(node,end) {
    axis.subVectors(end,node.position);
    node.scale.y=axis.length()/unit;
    node.quaternion.setFromUnitVectors(down,axis.normalize());
  }
  return end=>{
    axis.subVectors(end,upper.position);
    const half=axis.length()*.5;
    axis.normalize();
    bend.set(poleX,poleY,poleZ);
    bend.addScaledVector(axis,-bend.dot(axis)).normalize();
    lower.position.copy(upper.position).addScaledVector(axis,half)
      .addScaledVector(bend,Math.sqrt(Math.max(0,length*length-half*half)));
    aim(upper,lower.position);
    aim(lower,end);
  };
}

function leg(thigh,shin,boot,s,child) {
  const solve=limb(thigh,shin,34,child?29:34,0,0,1);
  return (hip,step,lift,hop)=>{
    thigh.position.set(11*s,hip.y,hip.z);
    boot.position.set(11*s,10+hop+lift*(child?12:6),-s*(4-step*(child?15:13)));
    solve(boot.position);
  };
}

function arm(body,upper,lower,s) {
  const solve=limb(upper,lower,31,31,s,-1,-.58);
  return target=>{
    upper.position.set(s*25,46,0).applyQuaternion(body.quaternion).add(body.position);
    solve(target);
  };
}

function walker(r,child) {
  const left=leg(r.thighL,r.shinL,r.bootL,-1,child);
  const right=leg(r.thighR,r.shinR,r.bootR,1,child);
  return (t,pace,give,bow,turn)=>{
    const phase=t*(child?10.6:5.3), step=pace*sin(phase), lift=pace*cos(phase);
    const hop=child ? step*step*(4+3*step):0, breath=sin(2.4*t);
    const hip=r.body.position;
    hip.set(0,(child?67:76)+hop+.7*breath-2*step*step-(child?0:23*give)-2*bow,
      child ? -4*bow:-14*give-6*bow);
    left(hip,step,Math.max(0,-lift),hop);
    right(hip,step,Math.max(0,lift),hop);
    r.hem.position.copy(hip);
    r.hem.rotation.y=child ? .54*turn-.15*give:0;
    r.hem.position.z+=child ? 2:4+22*give;
    r.hem.scale.set(1+.1*turn,1,1+.2*pace+(child ? .14*turn:.83*give));
    const lean=(child ? .045+.07*give+.72*bow:.34+.82*give+.55*bow)+.018*breath;
    r.body.rotation.set(lean,(child ? .91*turn-.22*give:0)-.075*step,
      (child ? 0:.075)+.027*step,'YXZ');
    r.waist.position.copy(hip);
    r.waist.position.z+=child ? 0:6*give+3*bow;
    r.waist.rotation.set(.32*lean,r.body.rotation.y,0,'YXZ');
    r.waist.scale.set(1+.13*give+.08*turn,1,1+(child ? .18*turn:.48*give));
    r.head.rotation.set((child ? -.15+.71*give+.42*bow-.2*turn:-.25+.27*give+.38*bow)+.022*cos(3*t),
      child ? 1.39*turn-.53*give-.16*(1-turn-bow):.1*sin(t)+.14*give,
      child ? -.12*turn:.025,'YXZ');
    return step;
  };
}

function smooth(x) {
  x=Math.min(1,Math.max(0,x));
  return x*x*(3-2*x);
}

function animatePair(e,c,data) {
  const elder=walker(e,false), child=walker(c,true);
  const grip=arm(e.body,e.armL,e.wristL,-1), offer=arm(e.body,e.armR,e.wristR,1);
  const hold=arm(c.body,c.armL,c.wristL,-1);
  const hand=new THREE.Vector3(), target=new THREE.Vector3();
  let pose='walk', start=null, give=0, bow=0, fromGive=0, fromBow=0;
  data.setPose=value=>{
    if(value===pose) return;
    pose=value;
    start=null;
    fromGive=give;
    fromBow=bow;
  };
  return (t,moving)=>{
    start??=t;
    const elapsed=t-start, leave=pose==='leave';
    const blend=smooth(elapsed/(pose==='give' ? .88:.62));
    give=fromGive*(1-blend)+(pose==='give'?blend:0);
    bow=fromBow*(1-blend)+(pose==='bow'?blend:0);
    const pace=moving && (leave || pose==='walk') ? 1-give-bow:0;
    // A single backward glance and one sweep of the hand, even if the
    // caller repeats setPose('leave') every frame or uses a global clock.
    const turn=leave ? smooth((elapsed-.28)/.55)*smooth((2.42-elapsed)/.58):0;
    const wave=leave ? smooth((elapsed-.48)/.48)*smooth((2.02-elapsed)/.47):0;
    const step=elder(t,pace,give,bow,0), skip=child(t,pace,give,bow,turn);

    const stick=e.stick, tilt=-.12*step-.14*give;
    const contact=4*sin(tilt)*(tilt>0?cos(PI/5):-1);
    stick.rotation.x=tilt;
    stick.position.set(-46,contact+9*pace*Math.max(0,cos(5.3*t)),51+19*step);
    grip(target.set(0,82,0).applyQuaternion(stick.quaternion).add(stick.position));

    // Grandma keeps her weight on the cane. Let go only to set down the gift.
    hand.set(55,73+2*skip+sin(3*t)-8*bow,18+4*step+16*bow);
    offer(target.set(29,10,58).lerp(hand,1-give));
    hand.x-=spacing;
    hand.z-=6;
    hand.divideScalar(childScale);
    hold(hand.lerp(target.set(-32,64,31),give));

    // The outer arm swings free. Lift the elbow, then wave from the wrist.
    c.armR.position.set(25,46,0).applyQuaternion(c.body.quaternion).add(c.body.position);
    c.armR.rotation.set((.1+.38*skip)*(1-wave),.74*turn,.15+1.83*wave,'YXZ');
    c.wristR.position.set(0,-31,0).applyQuaternion(c.armR.quaternion).add(c.armR.position);
    c.wristR.rotation.set(-.46*(1-wave),.74*turn,
      .16+wave*(2.62+.47*sin(tau*(elapsed-.9)/.93)),'YXZ');
  };
}

export function createElderPair(era) {
  era=clampEra(era);
  if(!pairs.has(era)) pairs.set(era,buildPair(era));
  const {geo,joints}=pairs.get(era), group=new THREE.Group();
  // As in ribbon.js, detached bones keep the caller's world transform out
  // of the skin matrices. Both figures and the stick draw in a single pass.
  const e={root:new THREE.Bone()}, c={root:new THREE.Bone()};
  e.root.position.x=-42;
  c.root.position.set(spacing-42,0,6);
  c.root.scale.setScalar(childScale);
  const bones=joints.map(({child,name,parent})=>{
    const rig=child?c:e, bone=new THREE.Bone();
    bone.name=(child?'child.':'elder.')+name;
    rig[name]=bone;
    rig[parent].add(bone);
    return bone;
  });
  e.head.position.set(0,55,7);
  e.head.scale.setScalar(1.1);
  c.head.position.set(0,51,2);
  c.head.scale.setScalar(1.26);
  const skeleton=new THREE.Skeleton(bones,bones.map(()=>new THREE.Matrix4()));
  const mesh=new THREE.SkinnedMesh(geo,cloth);
  mesh.name='elderPair';
  mesh.scale.setScalar(.001);
  mesh.bindMode=THREE.DetachedBindMode;
  mesh.bind(skeleton,new THREE.Matrix4());
  mesh.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,80,15),162);
  mesh.castShadow=true;
  group.add(mesh);
  group.addEventListener('removed',()=>skeleton.dispose());
  const pose=animatePair(e,c,group.userData);
  group.userData.animate=(t,moving)=>{
    pose(t,moving);
    e.root.updateMatrixWorld(true);
    c.root.updateMatrixWorld(true);
    mesh.boundingBox=null;
  };
  group.userData.animate(0,false);
  mesh.computeBoundingBox();
  group.userData.height=mesh.boundingBox.max.y*.001;
  return group;
}

// The offerings share a low, bevelled base and a spray of three flowers.
// Keep the flowers separate so all eight eras can reuse each anniversary dye.
const petals=[0xff5060,0xffcf32,0x9b86ff];
const glaze=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.55,metalness:.19});
const fire=new THREE.MeshStandardMaterial({vertexColors:true,emissive:0xff8b20,roughness:1});

function flowers(index) {
  const p=new Part();
  for(const [x,y,z] of [[-28,23,53],[1,16,64],[29,29,51]]) {
    if(HI) {
      const q=via(fan(p)), at=t=>[x*(.62+.38*t),-3+(y+1)*t,z-13+11*t-4*sin(t*PI)];
      cord(q,0x3f7f46,Array.from({length:8},(_,i)=>at(i/7)),1.3,7);
      for(let l=0;l<4;l++) { const o=at(.2+.17*l), s=l%2?1:-1, w=19-2*l, m=(t,e)=>[o[0]+s*w*t,o[1]+w*(.7*t-.5*t*t),o[2]+w*.35*t+e*3.6*sin(PI*(.1+.9*t))];
        for(let i=0;i<7;i++) for(const e of sides) { const f=[m(i/7,0),m((i+1)/7,0),m((i+1)/7,e),m(i/7,e)]; q.face(e<0?0x6f9e3e:0x5a8f42,...f); q.face(0x43824b,...f.reverse()); } }
      ball(q,0x4a8a3c,x,y-2,z-1,2.8,2.6,2.8,12,7);
      bloom(q,petals[index],[x,y,z],[0,.8,.6],16,index===1?0x923e1e:brass); bloom(q,tone(petals[index],1.1),[x,y+1.6,z+1.2],[0,.8,.6],10,index===1?0x923e1e:brass);
      continue;
    }
    p.beam(0x367545,[x*.62,-3,z-13],[x,y,z],3,2,3,false);
    for(const s of sides)
      p.face(s<0?0x6f9e3e:0x43824b,[x-5,3,z-8],[x+s*23,13,z+6],[x+5,5,z-15]);
    // Five folded petals, cupped around a raised pollen centre.
    const rim=Array.from({length:10},(_,i)=>{
      const a=tau*i/10, r=i%2 ? 9:17;
      return [x+r*sin(a),y+(i%2?1:6)-.32*r*cos(a),z+r*cos(a)];
    });
    for(let i=0;i<10;i++) p.face(petals[index],[x,y,z],rim[i],rim[(i+1)%10]);
    p.profile(index===1 ? 0x923e1e:brass,x,z,5,[[y+1,6],[y+7,0]],false);
  }
  return p.finish();
}

function owl(p) {
  const stone=0xb5a79c, chalk=0xf4dec3;
  p.profile([iron,stone,stone,chalk,stone],0,-10,6,
    [[15,28,24],[31,35,30],[63,42,33],[81,37,31],[105,43,37],[118,31,26]],'end');
  for(const s of sides) {
    p.beam(stone,[25*s,108,-10],[41*s,133,-14],18,0,5,false);
    p.beam(0x827670,[s*33,77,-6],[s*36,33,-14],17,0,5,'start');
    for(const [r,z,c] of [[15,23,chalk],[9,24,ink],[3,25,brass]]) {
      const rim=circle(17*s,96,z,r,8);
      for(let i=2;i<8;i++) p.face(c,rim[0],rim[i-1],rim[i]);
    }
  }
  p.beam(honey,[0,91,20],[0,74,33],10,0,4,false);
  for(const s of sides) p.diamond(chalk,s*10,55,19,12,18);
}

function necklace(p) {
  // Turquoise and bone on a flat river stone. The ribbed shell fans out
  // towards the viewer, with the hinge held under the two end beads.
  p.profile([0x625667,0x423e56],0,-11,8,[[16,70,58],[29,75,62],[38,65,54]],'end');
  for(let i=0;i<10;i++) {
    const a=tau*(i+.5)/10;
    p.profile(i%2 ? 0x30c7b6:white,47*sin(a),-14+36*cos(a),4,
      [[36,0],[45,17],[56,0]],false);
  }
  const hinge=[0,48,26];
  for(let i=0;i<10;i++) {
    const edge=j=>[34*cos(PI*j/10),51+(j%2)*8,22-36*sin(PI*j/10)];
    const a=edge(i), b=edge(i+1);
    p.face(i%2 ? 0xf5b383:white,hinge,a,b);
    p.face(honey,b,a,[0,38,2]);
  }
}

function lamp(p,flame) {
  p.profile([oak,0xd56838,0xffaa60,bronze,0x632f2b],-13,-9,8,
    [[15,26,23],[27,33,29],[51,59,47,0,6],[61,56,43,0,10],[63,42,32,0,9],[55,39,30,0,9]],'end');
  p.beam(bronze,[-49,43,-9],[-79,65,-9],8,8,4,false);
  p.beam(honey,[-79,65,-9],[-47,81,-9],8,8,4,false);
  p.beam(bronze,[-47,81,-9],[-39,57,-9],8,8,4,false);
  p.beam(ink,[23,56,-9],[44,72,-9],5);
  flame.profile([0xff7432,0xffe880],0,0,5,[[0,0],[18,15],[56,0,0,0,-9]],false);
}

function bell(p) {
  p.profile([bronze,brass,0xd18b36,0xcb8535,brass,bronze],0,-8,8,
    [[16,55],[24,58],[31,56],[44,41],[78,34],[85,35],[99,17]],'end');
  for(const s of sides) p.beam(brass,[s*11,96,-8],[s*17,122,-8],7,7,4,false);
  p.beam(brass,[-21,121,-8],[21,121,-8],7);
  p.diamond(teal,0,59,29,17,24);
}

function lantern(p,flame) {
  p.profile([iron,brass],0,-8,4,[[16,66],[30,65],[35,56]],'end');
  p.profile([iron,0x994334,bronze],0,-8,4,[[100,76],[107,76],[138,18],[147,12]]);
  for(const x of sides) for(const z of sides)
    p.beam(iron,[39*x,33,39*z-8],[39*x,102,39*z-8],7,7,4,false);
  flame.profile([0xe87a23,0xffda72,0xffa12e],0,0,6,
    [[0,24],[17,33],[50,33],[68,24]],false);
}

function hourglass(p) {
  for(const y of [16,125])
    p.profile([oak,brass],0,-9,6,[[y,52],[y+10,55],[y+15,50]]);
  for(const s of sides) p.beam(bronze,[45*s,29,-9],[45*s,127,-9],6,6,4,false);
  p.profile([gold,sky,0xdaf6ff,brass,0xb1e2ee],0,-9,6,
    [[31,35],[46,32],[74,6],[82,6],[111,32],[125,35]],false);
}

// Tilt the watch and the print back on their stands so the town camera can
// see the face. Draw all the inlay in the same local XY plane.
function circle(x,y,z,r,n) {
  return Array.from({length:n},(_,i)=>[x+r*cos(tau*i/n),y+r*sin(tau*i/n),z]);
}

function display(p,photo,glass) {
  const y=photo?68:78;
  p.box(iron,0,23,-12,96,14,57);
  p.beam(bronze,[0,27,-31],[0,y,-23],13,10,4,false);
  const start=p.positions.length;
  if(HI) photo?groupPhoto(p):pocketWatch(p,glass);
  else if(photo) portrait(p);
  else watch(p);
  const a=p.positions;
  if(glass) { const g=glass.positions; for(let i=0;i<g.length;i+=3) { const u=g[i+1], v=g[i+2]; g[i+1]=y+u*cos(.57)+v*sin(.57); g[i+2]=-12-u*sin(.57)+v*cos(.57); } }
  for(let i=start;i<a.length;i+=3) {
    const u=a[i+1], v=a[i+2];
    a[i+1]=y+u*cos(.57)+v*sin(.57);
    a[i+2]=-12-u*sin(.57)+v*cos(.57);
  }
}

function watch(p) {
  p.loft([bronze,brass,white],[circle(0,0,-11,56,10),circle(0,0,9,58,10),
    circle(0,0,13,48,10),circle(0,0,14,46,10)]);
  p.box(bronze,0,61,0,19,13,16);
  for(let i=0;i<12;i++) p.diamond(iron,39*sin(tau*i/12),39*cos(tau*i/12),15,5,7);
  p.face(ink,[-4,-3,16],[4,2,16],[-23,16,16]);
  p.face(ink,[-3,3,16],[4,-3,16],[30,19,16]);
  p.diamond(wine,0,0,17,12,12);
}

function portrait(p) {
  p.box(0x394767,0,0,0,151,105,15);
  const rect=(c,w,h,z)=>p.face(c,[-w,-h,z],[w,-h,z],[w,h,z],[-w,h,z]);
  rect(brass,71,48,8);
  rect(white,68,45,9);
  rect(0x83c6d7,62,39,10);
  // Two rows of neighbours, a white coat in the middle and a child in front.
  function sitter(x,y,z,coat,hair,skin) {
    p.face(coat,[x-15,y-30,z],[x+15,y-30,z],[x+10,y-8,z],[x-10,y-8,z]);
    const rim=circle(x,y,z+1,12,6);
    for(let i=2;i<6;i++) p.face(hair,rim[0],rim[i-1],rim[i]);
    p.face(skin,[x-6,y-9,z+2],[x+7,y-9,z+2],[x+8,y+4,z+2],[x-9,y+2,z+2]);
  }
  sitter(-45,16,11,teal,white,0xc0764b);
  sitter(-22,21,11,wine,oak,0xffd399);
  sitter(0,24,11,white,ink,0xefac79);
  sitter(23,18,11,navy,honey,0xffd399);
  sitter(46,19,11,0xd55943,ink,0xa45636);
  sitter(-31,-6,15,navy,ink,0xffcc91);
  sitter(-3,-9,15,0xff7853,oak,0xffd399);
  sitter(28,-4,15,gold,leather,0xdb895f);
}

function buildGift(era) {
  const p=new Part(), flame=new Part(), glass=new Part();
  if(HI) {
    plinth(p,era); p.hard=glass.hard=true;
    if(era<6) GIFTS[era](p,glass); else { p.hard=false; display(p,era===7,glass); }
    if(era===2||era===4) flameOf(flame,era);
    return {base:p.finish(),light:flame.positions.length ? flame.finish():null,glass:glass.positions.length ? glass.finish():null};
  }
  const rim=era<2?0x807068:era<6?oak:iron;
  const top=era<2?0xc8b599:era<6?0x954437:0x427685;
  p.profile([rim,top],0,0,8,[[0,99,89],[10,99,89],[16,92,83]],'end');
  if(era<6) [owl,necklace,lamp,bell,lantern,hourglass][era](p,flame);
  else display(p,era===7);
  return {base:p.finish(),light:flame.positions.length ? flame.finish():null};
}

export function createElderGift(index,era) {
  era=clampEra(era);
  index=Math.min(2,clampEra(index));
  if(!gifts.has(era)) gifts.set(era,buildGift(era));
  if(!bouquets.has(index)) bouquets.set(index,flowers(index));
  const {base,light,glass}=gifts.get(era), group=new THREE.Group(), root=new THREE.Group();
  root.scale.setScalar(.001);
  group.add(root);
  function mesh(name,geometry,material) {
    const m=new THREE.Mesh(geometry,material);
    m.name=name;
    m.castShadow=material===glaze;
    root.add(m);
    return m;
  }
  mesh('keepsake',base,glaze);
  const spray=mesh('flowers',bouquets.get(index),cloth);
  spray.position.y=16;
  if(glass) mesh('glass',glass,crystal);
  const flame=light && mesh('flame',light,fire.clone());
  if(flame) {
    flame.position.set(era===2?43:0,era===2?68:34,era===2?-9:-8);
    if(HI && era===2) flameify(flame);
    group.addEventListener('removed',()=>flame.material.dispose());
  }
  group.userData.height=.001*Math.max(base.boundingBox.max.y,
    16+spray.geometry.boundingBox.max.y,flame ? flame.position.y+light.boundingBox.max.y:0);
  group.userData.animate=t=>{
    const time=t+index*2.1;
    spray.rotation.z=.029*sin(time*1.7)+.012*sin(time*3.1);
    if(flame) {
      const flicker=.65*sin(9*time)+.35*sin(17.3*time);
      flame.material.emissiveIntensity=.73+.14*flicker;
      if(era===2) {
        flame.scale.y=1+.064*flicker;
        flame.rotation.z=.07*sin(6.1*time);
      }
    }
  };
  group.userData.animate(0);
  return group;
}
