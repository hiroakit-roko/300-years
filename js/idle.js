// Workers at a stopped workplace. As in porter.js, +Z faces out of the door
// and 1000 model units make one tile.
import * as THREE from 'three';
import { HI as FULL, gather, organic, crease, sole, detail, roundRings, roundSec } from './detail.js';
import { bevelBox, rope, shade } from './fine.js';
import { orb } from './season.js';
import { boulder } from './relics.js';
import { hat as fineHat, straw, helmet } from './garb.js';
import { torso, sash } from './revel.js';
import { figFace, figHead, figHair, figBeard, figHand, figLimb, figShoe, figCoat, figCuff, figStrip, figWrap, figFringe, shifted } from './figure.js';
const HI=true;   // スマホも同じ作りから、小さすぎて見えない面を間引いて使う（gather）

export const IDLE_KINDS = ['sit', 'lean', 'squat'];

const {sin,cos,PI} = Math, sides = [-1,1];
const ink=0x191d29, navy=0x233d6c, iron=0x48566a, steel=0x91a8b9, silver=0xd9e6e9;
const oak=0x603a29, wood=0xa76033, honey=0xd69a55, leather=0x432e28;
const bone=0xffdfad, white=0xfff5dd, gold=0xf4b842, orange=0xff7621, teal=0x168f87;
const cloth = detail(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.84,metalness:.03}),{scale:.004,type:13});
const cache=new Map();

// Draw in joint-local coordinates. Each vertex belongs to exactly one joint,
// including the stationary seat, tools and soles, so the town gets one draw.
class Figure {
  art=true;
  joints=[];
  positions=[];
  colors=[];
  color=new THREE.Color();

  joint(name,parent='root',x=0,y=0,z=0) {
    if(this.joints.length) sole(this,null,this.joints.at(-1).start);
    this.joints.push({name,parent,x,y,z,start:this.positions.length/3});
  }

  face(c,a,b,d,e) {
    const rgb=this.color.setHex(c).toArray();
    this.positions.push(...a,...b,...d);
    this.colors.push(...rgb,...rgb,...rgb);
    if(e) {
      this.positions.push(...a,...d,...e);
      this.colors.push(...rgb,...rgb,...rgb);
    }
  }

  loft(c,rings,caps=true) {
    if(!this.hard) [c,rings]=organic(c,rings,2,2,2,true);
    const tint=(k,i)=>typeof c==='function' ? c(k,i):Array.isArray(c) ? c[k]:c;
    const first=rings[0], last=rings.at(-1);
    for(let k=0;k<rings.length-1;k++) {
      const a=rings[k], b=rings[k+1];
      for(let i=0;i<a.length;i++) {
        const j=(i+1)%a.length;
        if(b.length===1) this.face(tint(k,i),a[i],a[j],b[0]);
        else this.face(tint(k,i),a[i],a[j],b[j],b[i]);
      }
    }
    if(caps && caps!=='end')
      for(let i=2;i<first.length;i++) this.face(tint(0,0),first[0],first[i],first[i-1]);
    if(caps && caps!=='start')
      for(let i=2;i<last.length;i++) this.face(tint(rings.length-2,0),last[0],last[i-1],last[i]);
  }

  // [height, half width, half depth, forward shift, lateral shift]
  profile(c,n,sections,caps=true) {
    if(!this.hard) [c,n,sections]=roundSec(c,n,sections);
    this.loft(c,sections.map(([y,w,d=w,z=0,x=0])=>Array.from({length:n},(_,i)=>{
      const a=2*PI*(i+.5)/n;
      return [x+w*sin(a),y,z+d*cos(a)];
    })),caps);
  }

  // A tapered shaft, optionally banded with a rolled cuff or tool grip.
  beam(c,a,b,r,end=r,bands=[0,1],caps=true) {
    const v=new THREE.Vector3(), axis=new THREE.Vector3().fromArray(b).sub(v.fromArray(a));
    // Keep a flat side down for tools lying on the ground.
    axis.normalize();
    const q=new THREE.Quaternion().setFromUnitVectors(up,axis);
    this.loft(c,bands.map(t=>{
      const radius=r+t*(end-r);
      const [x,y,z]=a.map((u,i)=>u+t*(b[i]-u));
      if(!radius) return [[x,y,z]];
      return [[1,1],[1,-1],[-1,-1],[-1,1]].map(([i,j])=>{
        if(axis.y===0) v.set(-axis.z*i*radius,j*radius,axis.x*i*radius);
        else v.set(i*radius,0,j*radius).applyQuaternion(q);
        return [x+v.x,y+v.y,z+v.z];
      });
    }),caps);
  }

  patch(c,x,y,z,w,h) {
    this.face(c,[x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z]);
  }

  finish() {
    if(!FULL) gather(this,4);
    sole(this,null,this.joints.at(-1)?.start??0);
    const g=new THREE.BufferGeometry(), p=new THREE.Float32BufferAttribute(this.positions,3);
    g.setAttribute('position',p);
    crease(g,50);
    const normals=g.attributes.normal;
    const indices=new Uint8Array(p.count*4), weights=new Uint8Array(p.count*4);
    this.joints.forEach(({start},j)=>{
      const end=this.joints[j+1]?.start??p.count;
      let min=Infinity,max=-Infinity;
      for(let i=start;i<end;i++) {
        min=Math.min(min,p.getY(i));
        max=Math.max(max,p.getY(i));
      }
      for(let i=start;i<end;i++) {
        indices[i*4]=j;
        weights[i*4]=1;
        const h=HI ? .56 : (p.getY(i)-min)/(max-min||1);   // 部品ごとの濃淡は、関節に段差の輪を作る
        const shade=.81+.23*h+.11*normals.getY(i)+.035*normals.getX(i);
        for(let k=0;k<3;k++) this.colors[i*3+k]*=shade;
      }
    });
    g.setAttribute('color',new THREE.Float32BufferAttribute(this.colors,3));
    g.setAttribute('skinIndex',new THREE.BufferAttribute(indices,4));
    g.setAttribute('skinWeight',new THREE.BufferAttribute(weights,4));
    return {geo:g,joints:this.joints};
  }
}

const shirts=[0xad6339,0xe6b368,teal,0xb4483b,0x668bc0,0xe87b32,0x228e99,white];
const skins=[0xefac79,0x995737,0xc68154,0xf6c59b], hairs=[oak,ink,leather,0x87452b];

function head(p,era,skin,hair) {
  if(era===7) {
    if(HI) { fineHat(p,'astronaut',teal); return; }
    // An amber faceplate on the white pressure hood.
    p.profile([iron,white,white],8,[[-6,14],[-1,20],[18,21],[28,13]]);
    p.profile([0xa15b25,gold],6,[[0,14,9,12],[8,20,13,13],[20,16,10,12]]);
    p.patch(white,-5,14,24,8,2);
    return;
  }
  if(HI) { p.hard=true; figHead(p,skin,hair); figHair(p,hair,{hat:era>2,wild:!era}); p.hard=false; } else {
  p.profile((k,i)=>k && i>0 && i<4 ? hair:skin,6,[[0,7,8,4],[6,11,11,3],[19,12,13,1]],'start');
  for(const s of sides) {
    p.patch(ink,s*5,10,13,4.5,2.6);
    p.face(hair,[s*5-3,13,13],[s*5+3,13,13],[s*7,15,13]);
  }
  p.beam(skin,[0,10,12],[0,8,16],2,0,[0,1],false);
  p.patch(leather,0,5.5,12.6,5,1.5);

  }
  if(era<3 && !HI) {
    p.profile([era?gold:hair,hair],6,[[16,14,16],[20,15,16],[27,9,10]]);
    if(!era) {
      p.profile(hair,5,[[-4,11,8,-7],[19,15,13,-4]],'start');
      p.face(oak,[-9,7,13],[0,-5,14],[9,7,13]);
    }
  } else if(era<3) {
    if(!era) figBeard(p,hair);
  } else if(era===3) {
    if(HI) { straw(p); return; }
    p.profile([honey,bone,oak,honey],7,[[15,33],[18,34],[20,18],[24,18],[32,10]]);
  } else if(era===4) {
    if(HI) {   // ひさしの付いた作業帽：ふくらんだ天井、帯、留めボタン
      p.profile([navy,0x45669f,0x45669f,0x4d70ab,0x4d70ab],12,[[15,13.6,15.6],[18.6,14,16],[21.5,17.4,18.6,.6],[25,16.6,17.8,.4],[28,9.5,10.5],[29,1.5,1.5]]);
      p.profile(gold,8,[[28.6,2],[30,1.8],[30.6,.6]]);
      const V=(k,y)=>Array.from({length:13},(_,i)=>{ const a=-1.15+2.3*i/12; return [sin(a)*14.2*(1+.12*k),y-3.4*k-1.6*Math.abs(sin(a))*k,cos(a)*(15.6+11*k)-k]; });
      p.hard=true; for(const [A,B,f] of [[V(0,17),V(1,17),0],[V(0,16),V(1,16.2),1]]) for(let i=0;i<12;i++) f?p.face(ink,B[i+1],B[i],A[i],A[i+1]):p.face(navy,B[i],B[i+1],A[i+1],A[i]);
      p.hard=false; return;
    }
    p.profile([navy,0x45669f],7,[[15,15,17],[20,18,20,2],[27,11,12]]);
    p.profile(navy,6,[[15,15,8,17],[18,15,8,17]]);
  } else {
    const shell=era===5?gold:white;
    if(HI) { helmet(p,shell); return; }
    p.profile([era===5?orange:teal,shell,shell],8,[[15,22,27,3],[18,23,28,3],[20,18,21],[30,11,13]]);
    p.beam(shell,[0,29,-11],[0,29,12],3);
  }
}

function clothes(p,era,skin,pants,kind) {
  const shirt=shirts[era], belt=era===7?iron:leather;
  const low=HI && kind==='squat', hips=era<3?shirt:pants;   // しゃがむ人は、お尻まで丸くつなぐ
  p.profile([...(low?[hips,hips,hips,hips]:[]),hips,belt,shirt,shirt],6,
    [...(low?[[-21,3,3],[-19.6,11,9],[-15.6,18,14.4],[-9,21.2,17]]:[[-10,24,19]]).slice(0),...(low?[[0,21,16.8]]:[]),[9,20,16],[15,20,16],[47,27,17],[54,12,10]]);
  p.profile(era===7?iron:skin,4,[[50,10],[61,10,10,4]],false);
  if(!era && HI) {
    figFringe(p,0x8a5632,-9,24,19,8,38); figFringe(p,0x7d5634,41,25.5,18.5,8,34); figFringe(p,honey,50,23.5,16,10,36);
    for(let i=-2;i<=2;i++) p.beam(bone,[i*3.4,41+Math.abs(i)*1.6,21-i*i*.3],[i*3.8,35+Math.abs(i)*1.8,21.4-i*i*.3],1.5,.3);
  } else if(era===1 && HI) {
    figStrip(p,bone,[[-17,50],[-4,33],[11,17],[14,1]],10,2.6); figStrip(p,0xb4483b,[[-17,50],[-4,33],[11,17],[14,1]],2.2,3.3); p.hard=true; orb(p,gold,-11,43,20.6,5,5,2.4,16,8); p.hard=false;
  } else if(era>1 && era<7 && HI) {
    const bib=era<4?0x93502d:navy; figStrip(p,bib,[[0,36],[0,0]],[23,29],2.3); figStrip(p,shade(bib,1.25),[[0,14],[0,4]],15,3);
    for(const s of sides) { figStrip(p,bone,[[s*16,52],[s*13,42],[s*10,33]],4.2,2.9); shifted(p,s*10,34,20.8,q=>orb(q,gold,0,0,0,2,2,1.2,10,6)); }
    {   // 背中で交わる肩ひも。背中の丸みに沿わせ、交点に革の当て
      const S=torso(p,[p.joints.at(-1).start*3,p.positions.length]);
      for(const s of sides) sash(p,S,shade(bib,s>0?1:.9),[[s*15,51.5],[s*13,46],[0,29],[-s*9.5,14]],2.6,{back:true,lift:s>0?1.7:1.1,n:18});
      sash(p,S,shade(bib,.72),[[0,33],[0,25]],4,{back:true,lift:2.3,n:4});
    }
  } else if(!era) {
    for(let i=-2;i<=2;i++) {
      const x=i*9,z=16-Math.abs(i)*2;
      p.face(i%2?oak:honey,[x-6,49,z],[x,32+i%2*5,z+2],[x+6,49,z]);
    }
  } else if(era===1) {
    p.face(bone,[-18,48,14],[8,15,15],[18,15,15],[-6,51,15]);
    p.patch(gold,-10,45,16,7,7);
  } else if(era===7) {
    p.profile([steel,iron],4,[[8,24,14,-19],[42,24,14,-19],[48,19,10,-18]]);
    if(HI) {   // 丸いお尻と、背中の装置：蓋・排気口・配管・表示灯
      p.hard=true; orb(p,pants,0,-9,0,23.4,11,18.4,30,14);
      const slab=(c,x,y,z,w,h,d)=>bevelBox(p,c,x,y,z,w,h,d);
      slab(0xc4cfd6,0,25.5,-29.4,30,29,2.6); for(const s of sides) { slab(0x4c5b69,s*7,28.5,-30.8,11,19,1.2); for(let i=0;i<6;i++) slab(0x9fb0bb,s*7,20.6+i*3.2,-31.6,9.6,1.3,1.2);
        rope(p,teal,[[s*17.4,38,-26],[s*21,33,-22],[s*21,18,-22],[s*17.4,13,-26]],1.7,8); for(const y of [12.8,38.2]) orb(p,iron,s*13.2,y,-30.9,1.1,1.1,.7,8,5); }
      slab(teal,0,14.4,-31,13,4,1.4); for(let i=0;i<3;i++) orb(p,[0x63f0a0,0xffc34a,0x52f6ff][i],-3.6+i*3.6,14.4,-31.9,1,1,.6,8,5);
      p.hard=false;
    }
    p.patch(navy,0,32,15,25,15);
    p.patch(0x52f6ff,-3,35,15.5,12,4);
  } else {
    const bib=era<4?0x93502d:navy;
    p.face(bib,[-16,0,17],[16,0,17],[11,35,16],[-11,35,16]);
    for(const s of sides) {
      const x=s*10;
      p.face(bone,[x-2,32,16.5],[x+2,32,16.5],[x*1.6+2,49,13],[x*1.6-2,49,13]);
      p.patch(gold,x,34,17,3,3);
      const z=-15.5-s*.2;
      p.face(bib,[x*1.4-3,47,z],[x*1.4+3,47,z],[-x+3,14,z],[-x-3,14,z]);
    }
    p.patch(era<4?honey:steel,0,27,17,15,3);
  }
}

function seat(p,era) {
  if(HI && era<2) {   // 切り株：うねる樹皮、広がる根元、年輪
    const n=30, c=(k,i)=>[oak,0x6b3d28,0x774630,0x56311f][(i*7)%4], row=(y,r,q)=>Array.from({length:n},(_,i)=>{ const a=2*PI*i/n, w=r*(1+q*(.05*sin(a*5+1)+.035*sin(a*11)))+(i%2?.9:-.6); return [w*sin(a),y,-12+w*.93*cos(a)]; });
    p.hard=true; p.loft(c,[row(0,31,2.4),row(4,27,1.6),row(14,24.5,1),row(26,24,1),row(35.4,24.4,1)],false);
    const top=(r,y)=>Array.from({length:n},(_,i)=>{ const a=2*PI*i/n, w=r*(1+.05*sin(a*5+1)+.02*sin(a*3)); return [w*sin(a),y,-12+w*.93*cos(a)]; });
    p.loft((k)=>[oak,honey,0xb97b40,honey,0xc58849,honey,0xb97b40,honey,0xa86c38][k],[top(24.4,35.4),top(22.6,37),top(19.2,37),top(18.4,37),top(13.6,37),top(12.8,37),top(8,37),top(7.2,37),top(2.6,37),top(.4,37)],false); p.hard=false;
  } else if(HI && era<5) {   // 板を打った木箱
    p.hard=true; const slab=(c,x,y,z,w,h,d)=>bevelBox(p,c,x,y,z,w,h,d), pl=[wood,0xb4673a,0x985230,0xae6236];
    slab(oak,0,18,-12,45,33,39);
    for(const s of sides) { for(let i=0;i<4;i++) { slab(pl[(i+(s>0?1:0))%4],0,5.4+i*8.6,-12+s*20.6,50,7.8,2.6); slab(pl[(i+2)%4],s*23.8,5.4+i*8.6,-12,2.6,7.8,40); }
      for(const e of sides) { slab(honey,e*23.6,18,-12+s*22.6,5.6,35,2.4); slab(honey,s*25.8,18,-12+e*19.4,2.4,35,5.6); for(const y of [6,30]) slab(iron,e*23.6,y,-12+s*24,1.6,1.6,1); } }
    for(let i=0;i<5;i++) slab([honey,0xcb8b4c,0xdfa762,0xc98848,honey][i],-21+i*10.5,36.2,-12,9.9,3,46);
    p.hard=false;
  } else if(era<2) {
    p.profile((k,i)=>k===2?honey:i%2?oak:wood,8,
      [[0,30,27,-12],[6,26,24,-12],[35,25,23,-12],[37,24,22,-12]],'end');
  } else if(era<5) {
    // Crate on end with a diagonal brace on either side.
    p.profile([honey,wood,honey],4,
      [[0,38,32,-12],[6,38,32,-12],[31,38,32,-12],[37,38,32,-12]],'end');
    for(const s of sides) p.beam(honey,[27*s,5,-31],[27*s,32,7],2.6);
  } else {
    p.profile([iron,steel,era===5?orange:teal,steel,iron],6,
      [[0,28,28,-12],[4,28,28,-12],[9,26,26,-12],[15,25,25,-12],[34,22,22,-12],[37,22,22,-12]],'end');
  }
}

// The abandoned tool lies to the left, clear of both boots and the stick.
function tool(p,era) {
  if(HI) {
    p.hard=true; const R=(c,q,r,n=12)=>rope(p,c,q,r,n);
    if(era<2) {   // 石斧：割り込んだ柄に、磨いた石を革ひもで縛る
      R(wood,[[-48,4,-12],[-55,4.6,20],[-61,5,54]],t=>3.4+.7*t); orb(p,oak,-48,4,-12,3.4,3.4,2.2,12,7); boulder({ face:(c,q)=>p.face(c,...q), get positions() { return p.positions; } },0x7d8794,-60,8,46,17,8,0xa9b3bd,3);
      for(let k=0;k<4;k++) R(k%2?0xb98d56:0xd8b27a,Array.from({length:17},(_,i)=>{ const a=i*PI/8; return [-60+(k-1.5)*3+1.5*sin(a),8+9.4*sin(a),46+(k-1.5)*1.4+16.5*cos(a)*.72]; }),1,5);
    } else if(era<5) {   // つるはし：しなった刃先と、木の柄
      R(honey,[[-46,4,-22],[-55,4,15],[-64,5,51]],t=>3.1+.9*t); R(oak,[[-46,4,-22],[-49.5,4,-8]],3.6); orb(p,honey,-46,4,-22,4,4,4,12,8);
      R(steel,[[-96,3,28],[-84,7,39],[-64,9,47],[-46,7,48],[-30,3,42]],t=>.5+5.2*sin(PI*Math.min(1,Math.max(0,t)))**.7,10); bevelBox(p,iron,-64,8.6,47.2,13,11,10,0,-.23,0,(c,q)=>p.face(c,...q)); for(const s of sides) orb(p,silver,-64+s*4,14.4,47.2,1.2,.8,1.2,8,5);
    } else {   // 両口スパナ：太い柄、樹脂の握り、開いた口
      R(steel,[[-49,5,-15],[-63,5,41]],3.4); R(era===5?orange:teal,[[-50,5,-11],[-58,5,21]],t=>4.8+.35*sin(t*40)); for(const [t,r] of [[0,5.2],[1,5.2]]) R(ink,[[-50-8*t,5,-11+32*t],[-50.4-8*t,5,-9.6+32*t]],r);
      const jaw=(x,z,a,k)=>R(silver,Array.from({length:19},(_,i)=>{ const e=a+.62+(2*PI-1.24)*i/18; return [x+9*k*sin(e),5,z+9*k*cos(e)]; }),t=>k*(2.6+1.6*sin(PI*t)),10); jaw(-65.5,51,-.24,1); jaw(-47,-22,PI-.24,.72);
    }
    p.hard=false; return;
  }
  if(era<2) {
    p.beam(wood,[-48,4,-12],[-61,4,48],4);
    p.beam([iron,bone,iron],[-77,8,43],[-44,8,50],8,8,[0,.36,.62,1]);
  } else if(era<5) {
    p.beam([oak,honey],[-46,4,-22],[-64,4,51],4,4,[0,.26,1]);
    p.beam(iron,[-73,7,46],[-55,7,50],7);
    p.beam(steel,[-71,7,46],[-92,7,30],6,0);
    p.beam(steel,[-57,7,49],[-34,7,44],6,0);
  } else {
    p.beam([iron,era===5?orange:teal,steel],[-49,5,-15],[-63,5,41],5,5,[0,.12,.64,1]);
    p.beam(steel,[-75,5,37],[-54,5,42],5);
    for(const s of sides) p.beam(silver,[-64+s*10,5,39+s*2],[-69+s*11,5,56+s*3],5,4);
  }
}

const up=new THREE.Vector3(0,1,0);
function build(kind,era) {
  const p=new Figure(), sit=kind==='sit', lean=kind==='lean';
  const v=(era+IDLE_KINDS.indexOf(kind))%4, skin=skins[v];
  const pants=!era?skin:era<3?shirts[era]:era===7?white:navy;
  const boots=!era?oak:era===7?iron:leather;
  const sleeve=era?shirts[era]:skin, hand=era===7?ink:skin;
  const cuff=era===7?teal:era?bone:leather;
  const hip=sit?47:lean?76:24, back=sit?-8:lean?0:-12;
  p.joint('ground');
  if(sit) seat(p,era);
  if(!sit && !lean) tool(p,era);
  for(const s of sides) {
    const x=s*(sit?22:lean?14:27), y=sit?42:lean?41:40, z=sit?26:lean?5-s*6:16;
    const foot=s*(sit?25:lean?18:29), heel=sit?32+s*8:lean?-s*9:6;
    p.profile(HI?[boots,boots,pants,pants,pants]:[boots,boots,pants],5,
      [[0,11,17,heel+5,foot+s*3],[7,10,14,heel+3,foot+s*2],[13,8,9,heel,foot],...(HI?[[y-3,9,10,z,x],[y+4,7.6,8.4,z,x],[y+8.6,2.6,3,z-1,x]]:[[y+5,9,10,z,x]])]);
    if(HI && (!era || boots===leather)) {   // 足の甲と、傾いたすねに沿わせて、ひも・底・房を付ける
      const own=Object.prototype.hasOwnProperty.call(p,'face'), old=p.face;
      const fit=([a,b,c])=>{ const Y=10+b, w=Math.max(0,Math.min(1,(13-Y)/11)), v=Math.max(0,Math.min(1,(Y-13)/(y-16)));
        const cz=c-3.6, toe=b>-5&&b<3&&c>6 ? 1.9:0; return [foot+(x-foot)*v+s*3*w+a*(1+.18*w),Y,heel+(z-heel)*v+3.6+1.4*w+cz*(1+(cz<0?.33:.08)*w)+toe]; };
      p.face=(c,...q)=>old.call(p,c,...q.map(fit)); era ? figShoe(p,boots) : figWrap(p,boots,8); if(own) p.face=old; else delete p.face;
    } else if(HI) for(const [y,r] of [[3,10]]) rope(p,y<9?teal:steel,Array.from({length:21},(_,i)=>{ const a=i*PI/10; return [foot+s*2.4+r*sin(a),y,heel+4.6+15*cos(a)]; }),1.1,6);
    if(!lean) HI ? figLimb(p,pants,[s*10.5,hip+1,back],[x,y+1,z],[[0,11.5],[.35,10.6],[1,8.6]],16) : p.beam(pants,[s*10,hip,back],[x,y,z],9,7);
  }
  if(lean) for(const s of sides) {
    p.joint(s<0?'thighL':'thighR','root',14*s,41,5-s*6);
    p.profile(pants,5,[[-4,9],[35,12]],'start');
  }

  p.joint('body','root',0,hip,back);
  clothes(p,era,skin,pants,kind);
  if(era && era<7) figCoat(p,shirts[era],{sit:true,lap:sit,seed:era,open:era>=3,hem:-10.6,w:23.4,d:18.4});
  p.joint('head','body',0,56,lean?3:6);
  head(p,era,skin,hairs[v]);

  function forearm(a,b) {
    const arm=era>=4?sleeve:skin;
    if(HI) figLimb(p,t=>t<.62?arm:t<.76?cuff:hand,a,b,[[0,era?6.8:6.4],[.22,7.4],[.62,5.6],[.63,6.1],[.75,5.9],[.76,5],[.92,4.6]]); else p.beam([arm,cuff,hand],a,b,6.7,5.2,[0,.52,.68,1]);
    if(HI) shifted(p,...b,q=>figHand(q,hand,a[0]<b[0]?-1:1,.95));
  }
  if(lean) {
    p.joint('fold','body');
    for(const s of sides) {
      // Stack the elbows in depth so both diagonals read from above.
      const y=s<0?16:21, z=s<0?18:25;
      p.profile(sleeve,5,[...(HI?[[y-8.5,2.6,3,z,s*23],[y-6,6,6.8,z,s*23]]:[]),[y-3,8,9,z,s*23],[43,9.4,10.4,3,s*24],...(HI?[[50,9,10,1,s*22],[55,4.5,6,0,s*18]]:[[51,7,8,0,s*22]])]);
      forearm([s*23,y,z],[-s*19,s<0?26:era===7?30:38,s<0?17:era===7?25:22]);
    }
  } else {
    // 半そでは、ひじの上でまくった袖口にして、中から腕を出す
    const upper=()=>{
      if(!HI) return p.profile(sleeve,5,[[-4,8],[30,11],[35,7]]);
      if(!era) return p.profile(sleeve,5,[[-4.6,.1],[-4,2.6],[-1.8,5.2],[0,6.6],[5,6.65],[17,7.8],[25,7.9],[32,8.5],[37,6.4],[39.5,3]]);
      if(era>=4) return p.profile(sleeve,5,[[-7,2.6],[-5,5.4],[0,7],[14,7.8],[28,9],[35,7.4],[39.5,3.2]]);
      p.hard=true; const T=(c,q)=>p.profile(c,28,q,false);
      T(skin,[[-7,.1],[-6.4,3],[-4,5.6],[0,6.9],[6,7.1],[14,7]]);
      T([shade(sleeve,.45),shade(sleeve,.8),shade(sleeve,1.1),shade(sleeve,1.1),shade(sleeve,.7),sleeve,sleeve,sleeve,sleeve,sleeve],[[12,7],[8.6,7.6],[8,8.4],[8.6,9.2],[12.4,9.2],[13,8.5],[20,8.6],[28,9],[34,7.8],[38,5],[39.5,.1]]); p.hard=false;
    };
    // Fixed elbow pivots. The upper arms follow the breathing shoulders.
    p.joint('armL','root',...(sit?[-23,55,29]:[-37,39,6]));
    upper();
    p.joint('armR','root',...(sit?[21,55,29]:[40,36,31]));
    upper();
    p.joint('rest');
    if(sit) {
      forearm([-23,55,29],[-8,35,52]);
      forearm([21,55,29],era===7?[9,72,50]:[6,88,39]);
    } else {
      forearm([-37,39,6],[-17,49,31]);
      // The point sweeps a circular furrow about the elbow's vertical axis.
      const edge=(a,r)=>[40+r*sin(a),.65,31+r*cos(a)];
      for(let i=0;i<8;i++) {
        const a=-.84+i*.12;
        p.face(oak,edge(a,46),edge(a,49),edge(a+.12,49),edge(a+.12,46));
      }
      p.joint('draw','root',40,36,31);
      forearm([0,0,0],[-10,-18,26]);
      p.beam(wood,[-5,-6,10],[-15,-31,38],2.7,2.1,[0,1],'start');
      p.beam(honey,[-15,-31,38],[-17,-36,44],2.1,0,[0,1],false);
    }
  }
  return p.finish();
}

// Brief gestures between long rests. Use the caller's clock directly so
// adding a phase or resuming after a pause needs no state or catch-up.
function pulse(t,start,end,ramp) {
  const u=Math.max(0,Math.min(1,(t-start)/ramp,(end-t)/ramp));
  return u*u*(3-2*u);
}

function pose(r,kind,era) {
  const axis=new THREE.Vector3();
  function reach(joint,length) {
    axis.sub(joint.position);
    joint.scale.y=axis.length()/length;
    joint.quaternion.setFromUnitVectors(up,axis.normalize());
  }
  function shoulder(joint,x) {
    axis.set(x,46,0).applyQuaternion(r.body.quaternion).add(r.body.position);
    reach(joint,30);
  }
  const {body,head}=r;
  if(kind==='lean') return t=>{
    const shift=Math.tanh(2.2*sin(.76*t)), shrug=pulse(t%9.6,3.2,4.7,.58);
    const breath=sin(1.9*t);
    body.position.set(7*shift,75+1.5*shift*shift,0);
    body.rotation.set(.15+.02*breath,-.17*shift,-.095*shift);
    body.scale.y=1+.015*breath+.08*shrug;
    axis.set(body.position.x-10,body.position.y,0);
    reach(r.thighL,35);
    axis.set(body.position.x+10,body.position.y,0);
    reach(r.thighR,35);
    r.fold.position.y=3*shrug;
    r.fold.rotation.z=-.09*shrug;
    head.position.y=56-5*shrug;
    head.rotation.set(.13+.06*breath+.14*shrug,.38*sin(.83*t)-.32*shrug,.12*shift+.24*shrug);
  };
  if(kind==='sit') return t=>{
    const look=pulse(t%11,4.2,7.6,1.15), breath=sin(1.85*t);
    body.rotation.set(.62+.015*breath-.14*look,0,-.065);
    shoulder(r.armL,-24);
    shoulder(r.armR,24);
    head.rotation.set(-.31+.035*breath-(era===7?.3:.84)*look,   // ヘルメットは、首の輪から外れない角度まで
      .09*sin(t)+.37*look,-.17+.22*look);
  };
  return t=>{
    const pause=pulse(t%8.8,5.2,8,.8);
    const sweep=(.39*sin(2.25*t)+.08*sin(4.5*t))*(1-pause);
    body.rotation.set(.7+.025*sin(2*t)-.09*pause,.08*sweep,-.08);
    shoulder(r.armL,-24);
    shoulder(r.armR,24);
    r.draw.rotation.y=sweep;
    head.rotation.set(.13+.05*sin(2.25*t)-.31*pause,.33+.69*sweep-.6*pause,-.1);
  };
}

export function createIdler(kind,era) {
  if(!IDLE_KINDS.includes(kind)) return null;
  era=Math.min(7,Math.max(0,Math.floor(era)||0));
  const key=kind+era;
  if(!cache.has(key)) cache.set(key,build(kind,era));
  const {geo,joints}=cache.get(key);
  const group=new THREE.Group(), r={root:new THREE.Bone()};
  const bones=joints.map(({name,parent,x,y,z})=>{
    const joint=new THREE.Bone();
    joint.name=name;
    joint.position.set(x,y,z);
    r[parent].add(joint);
    r[name]=joint;
    return joint;
  });

  // Detached as in ribbon.js. The caller can freely place and scale the group.
  const skeleton=new THREE.Skeleton(bones,bones.map(()=>new THREE.Matrix4()));
  const mesh=new THREE.SkinnedMesh(geo,cloth);
  mesh.name=kind;
  mesh.scale.setScalar(.001);
  mesh.castShadow=true;
  mesh.bindMode=THREE.DetachedBindMode;
  mesh.bind(skeleton,new THREE.Matrix4());
  mesh.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,75,0),130);
  group.add(mesh);
  group.addEventListener('removed',()=>skeleton.dispose());
  const animate=pose(r,kind,era);
  group.userData.animate=t=>{
    animate(t);
    r.root.updateMatrixWorld(true);
    mesh.boundingBox=null;
  };
  group.userData.animate(0);
  mesh.computeBoundingBox();
  group.userData.height=.001*mesh.boundingBox.max.y;
  group.updateMatrixWorld(true);
  return group;
}
