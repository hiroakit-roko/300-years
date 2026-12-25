// Hina's ribbon on a town child. Same +Z forward, hip and scale as life2.
import * as THREE from 'three';
import { HI as FULL, gather, organic, crease, detail, roundRings, roundSec } from './detail.js';
import { bevelBox, shade, rope } from './fine.js';
import { figFace, figHead, figHair, figBeard, figHand, figShoe, figWrap, figStrip, figPleats, figFringe, shifted, bz } from './figure.js';
import { figLoose, digits, flex } from './soft.js';
const HI=true;   // スマホも同じ作りから、小さすぎて見えない面を間引いて使う（gather）

const {sin,cos,PI} = Math, tau = 2*PI, sides = [-1,1];
const ink=0x191d29, navy=0x233d6c, leather=0x432e28, white=0xfff5dd, gold=0xf4b842;
const hair=0x352838, skin=0xffd19e, red=0xf22032;
const cloth = detail(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.84,metalness:.03}),{scale:.004,type:13});
const satin=new THREE.MeshStandardMaterial({
  vertexColors:true,roughness:.58,emissive:0xff1020,emissiveIntensity:.18,
});
import { rest } from './replay.js';
const wips=new Map();
const cache=new Map();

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
    if(!this.hard) [c,n,sections]=roundSec(c,n,sections);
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
    const indices=new Uint8Array(4*p.count), weights=new Uint8Array(4*p.count);
    // Keep life2's local colour gradient even when batching the limbs together.
    for(const {index,start,end} of this.ranges) {
      let min=Infinity,max=-Infinity;
      for(let i=start;i<end;i++) {
        min=Math.min(min,p.getY(i));
        max=Math.max(max,p.getY(i));
      }
      for(let i=start;i<end;i++) {
        indices[4*i]=index;
        weights[4*i]=1;
        const h=HI ? .56 : (p.getY(i)-min)/(max-min || 1);   // 部品ごとの濃淡は、関節に段差の輪を作る
        const shade=.81+.23*h+.11*norm.getY(i)+.035*norm.getX(i);
        for(let j=0;j<3;j++) this.colors[3*i+j]*=shade;
      }
    }
    g.setAttribute('color',new THREE.Float32BufferAttribute(this.colors,3));
    g.setAttribute('skinIndex',new THREE.BufferAttribute(indices,4));
    g.setAttribute('skinWeight',new THREE.BufferAttribute(weights,4));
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

function face(p) {
  if(HI) { const at0=p.positions.length/3; p.hard=true; figHead(p,skin,hair); p.hard=false; (p.fine||=[]).push([at0,p.positions.length/3]); } else {
  p.profile(skin,0,1,6,[[0,6,7,3],[6,10.5,11,2],[19,12,12]],'start');
  for(const s of sides) {
    p.diamond(ink,5*s,11,13,4,4);
    p.face(hair,[5*s-3,14,13],[5*s+3,14,13],[8*s,15.5,11]);
  }
  p.beam(skin,[0,11,11],[0,8,16],2.8,0,4,false);
  p.face(0xb45347,[-2,6,12.8],[0,4.5,12.6],[2,6,12.8]);

  }
  // Straight fringe, with the sides of the bob tucked in under the jaw.
  const ring=(y,w,d)=>Array.from({length:8},(_,i)=>{
    const a=tau*(i+.5)/8;
    return [w*sin(a),cos(a)>.5 ? Math.max(y,17):y,d*cos(a)-1];
  });
  if(HI) {   /* 毛束の流れるおかっぱ。前髪は眉の上でそろえ、毛先は少し内へ */
    const n=FULL ? 56:28, at0=p.positions.length/3, H=[-2.5,1,5,10,15,19,22.5,25.4,27.2], W=[12.4,14.2,15,15.3,15.1,14.2,12.2,8.6,3.2], D=[13.2,15,16,16.4,16.2,15.2,13,9.2,3.4];
    const rows=H.map((y,k)=>Array.from({length:n},(_,i)=>{
      const a=tau*(i+.5)/n, f=cos(a), front=Math.max(0,Math.min(1,(f-.42)/.16)), cut=16.6+.7*sin(i*2.1)+.5*sin(i*.9), tipY=k?0:1.1*sin(i*1.7);
      const Y=Math.max(y+tipY,front*cut-(1-front)*9), t=Math.max(0,(Y-H[0])/29.7), r=1+.022*sin(i*tau*14/n+k*.35)*(1-t*t)+.008*sin(i*3.1);
      let w=W[k], d=D[k]; if(Y>y+1.5) { const j=H.findIndex(v=>v>=Y), m=(Y-H[j-1])/(H[j]-H[j-1]); w=W[j-1]+(W[j]-W[j-1])*m; d=D[j-1]+(D[j]-D[j-1])*m; }
      return [w*r*sin(a),Y,d*r*f-1];
    }));
    const c=[hair,0x2a2032,0x443449,hair,0x3b2c3f,0x2e2335];
    p.hard=true; p.loft((k,i)=>c[(i*5)%6],rows,'end');
    // 髪の厚み。横から見ても、裏が抜けて細い線にならない
    const skinny=rows.slice(0,5).map(R=>R.map(([x,y,z])=>[x*.9,y+.2,(z+1)*.9-1]));
    for(let i=0;i<n;i++) { const j=(i+1)%n; p.face(0x241b2b,rows[0][j],rows[0][i],skinny[0][i],skinny[0][j]); for(let k=0;k<4;k++) p.face(0x241b2b,skinny[k][j],skinny[k][i],skinny[k+1][i],skinny[k+1][j]); }
    if(!FULL) (p.whole||=[]).push([at0,p.positions.length/3]);   // 色ちがいの毛束のあいだに穴をあけない
    p.hard=false; return;
  }
  p.loft(hair,[ring(-1,13,15),ring(9,15,16),ring(20,14,16),ring(26,8,9)],'end');
}

// Folded loops and notched ends from the keepsake, in the knot's local axes.
// 蝶結び：左右の輪は前から後ろへ返る1枚の帯、たれは先を切り込んだ波打つ帯
function band(p,n,m,at,front,back) {
  const h0=p.hard; p.hard=true;
  for(let i=0;i<n;i++) for(let j=0;j<m;j++) {
    const q=[at(i/n,j/m),at((i+1)/n,j/m),at((i+1)/n,(j+1)/m),at(i/n,(j+1)/m)];
    p.face(front(i/n),...q);
    p.face(back(i/n),...q.reverse());
  }
  p.hard=h0;
}
function fineLoops(p) {
  for(const s of sides) band(p,22,5,(t,v) => {
    const a=PI*t, o=sin(a), w=2.6+7.4*o**1.3, e=v*2-1, x=1+18*o**.75;
    return [s*x,3.6*o+e*w+.9*o*sin(5*e),(t<.5 ? 1:-1)*(6.4*sin(2*a)**2*.7+1)*(1-.18*e*e)+1.2*o*cos(4*e)+1.5];
  },t=>s>0===t<.5 ? 0xff4a4e:0xd21632,t=>s>0===t<.5 ? 0xb8122c:0xf22032);
  const h0=p.hard; p.hard=true;
  for(let i=0;i<8;i++) for(let j=0;j<14;j++) {
    const at=(u,v)=>{ const a=PI*(u/8-.5), b=tau*v/14; return [4.6*cos(a)*sin(b),4.9*sin(a),1.4+5.8*cos(a)*cos(b)+.5*cos(3*b)*cos(a)]; };
    p.face(0xff5055,at(i,j),at(i,j+1),at(i+1,j+1),at(i+1,j));
  }
  p.hard=h0;
}
function fineTail(p,s) {
  band(p,12,4,(t,v) => {
    const e=v*2-1, w=2.2+2.7*t, cut=4.2*(1-Math.abs(e))*Math.max(0,t-.6)/.4;
    return [s*(1+9*t**.8)+e*w*.92,-19*t+cut+e*w*.36*s,1+3.4*sin(PI*1.5*t)-.6*e*sin(4*t)];
  },()=>red,()=>0xc3182f);
}

function loops(p) {
  if(HI) return fineLoops(p);
  for(const s of sides) {
    const rim=[[s,2,1],[16*s,12,2],[19*s,-5,1],[2*s,-3,1]];
    if(s>0) rim.reverse();
    for(let i=0;i<4;i++) {
      const a=rim[i], b=rim[(i+1)%4];
      p.face(a[1]+b[1]>6 ? 0xff6860:red,a,b,[13*s,2,8]);
      p.face(0xd21632,b,a,[13*s,3,-4]);
    }
  }
  p.box(0xff5055,0,0,0,8,8,12);
}

function tail(p,s) {
  if(HI) return fineTail(p,s);
  const tip=[[8*s,-2,0],[13*s,-15,4],[9*s,-12,3],[5*s,-19,4]];
  if(s>0) tip.reverse();
  for(let i=0;i<3;i++) {
    p.face(red,[0,0,0],tip[i],tip[i+1]);
    p.face(0xd21632,[0,0,0],tip[i+1],tip[i]);
  }
}

// Hide, linen, smock, laced bodice, pinafore, two school dresses and a jacket.
const outfits=[
  {dress:0xad6339, trim:0xd69a55, sleeve:skin, boots:0x603a29},
  {dress:0xf3d797, trim:0x168f87, sleeve:0xf3d797, boots:0x915234},
  {dress:0x397f76, trim:0xffdfa9, sleeve:0x397f76, boots:leather},
  {dress:0x764878, trim:0xf6c26e, sleeve:white, boots:leather},
  {dress:0x45669f, trim:white, sleeve:0x45669f, boots:leather},
  {dress:0xf86d87, trim:white, sleeve:0xf86d87, boots:0x843934},
  {dress:0x2795a7, trim:0xffd05e, sleeve:white, boots:navy},
  {dress:0xe5f5ff, trim:0x4ee5ec, sleeve:0xd1e4f6, boots:navy},
];

// すそのひだと、裏地
function seams(p,c,hem) {
  if(!HI) return;
  figPleats(p,c,[7,20.2,16.2],[hem+6,27.6,22.8]);
  const h0=p.hard, at=(y,w,d)=>Array.from({length:28},(_,i)=>[w*sin(tau*i/28),y,d*cos(tau*i/28)]);
  p.hard=true;
  const a=at(hem+.6,28.6,23.8), b=at(4,20,16.4), dark=shade(c,.38);
  for(let i=0;i<28;i++) { const j=(i+1)%28; p.face(dark,a[j],a[i],b[i],b[j]); }
  p.hard=h0;
}
// 背中で結んだ前掛けのひも
function figBow(p,c) {
  for(const s of sides) band(p,12,3,(t,v)=>{ const o=sin(PI*t), e=v*2-1; return [s*(1+12*o**.8),12+1.5*o+e*(1.6+3.4*o),-17-(t<.5 ? 3.4:1)*o]; },()=>c,()=>shade(c,.8));
  for(const s of sides) band(p,8,2,(t,v)=>[s*(1.5+5*t)+(v*2-1)*2.4,11-17*t,-17.5-5*t-1.2*sin(4*t)],()=>c,()=>shade(c,.8));
}

function clothes(p,era,{dress,trim}) {
  const hem=[-16,-23,-26,-26,-24,-20,-18,-11][era];
  const belt=era<3 ? leather:era===7 ? navy:trim;
  p.profile([trim,dress,belt,dress,dress,era===0 ? trim:dress],0,0,6,
    [[hem,30,25],[hem+4,29,24],[9,20,16],[15,19,15],[39,24,17,1],[48,26,15],[54,12,10]]);
  p.profile(skin,0,1,5,[[51,8],[61,8]],false);
  if(era && era!==4) seams(p,dress,hem);
  if(era===0) {
    if(HI) {   // 肩に掛けた毛皮：丸い肩にそって落ち、縁に房が下がる
      p.profile([0x73432c,shade(trim,.86),trim,trim,shade(trim,1.08)],0,0,8,[[36,25.6,18],[40,28,20],[46,28.6,20],[50.5,23.5,17],[54,16,13],[56,11.5,11]],false);
      figFringe(p,shade(trim,.8),39,27.6,19.6,8,44);
    } else p.profile([0x73432c,trim],0,0,7,[[36,26,18],[46,30,20],[54,15,13]],false);
    for(let i=-2;i<=2;i++)
      p.beam(i%2 ? trim:dress,[i*8,39,16-Math.abs(i)*2],[i*9,27+i%2*5,18-Math.abs(i)*2],5,0,3,false);
  } else if(era===1) {
    if(HI) figStrip(p,trim,[[-15,50],[-2,34],[13,15]],8,2.5); else p.beam(trim,[-15,50,12],[14,14,14],5,4,4,false);
    p.diamond(gold,-11,45,17,8,9);
  } else if(era===2 || era===3) {
    p.profile(trim,0,0,6,[[40,25,18,1],[49,26,16],[54,13,11]],false);
    if(!HI) p.face(white,[-10,49,15],[0,32,16],[10,49,15]);
    if(era===2) p.diamond(gold,0,37,HI ? 19:17,7,10);
    else if(HI) {   // 胸当ての編み上げ：鳩目と、互いちがいに渡したひも
      const h0=p.hard, at=(s,j,o)=>{ const y=36-j*5; return [s*(6.4-j*.5),y,bz(6,y)+o]; };
      p.hard=true;
      for(let j=0;j<5;j++) for(const s of sides) {
        const a=at(s,j,2.4), b=at(-s,j+1,2.4);
        if(j<4) rope(p,trim,[a,[0,(a[1]+b[1])/2,bz(0,(a[1]+b[1])/2)+(s>0?3.6:2.9)],b],.75,6);
        rope(p,gold,Array.from({length:9},(_,i)=>[a[0]+1.3*cos(i*PI/4),a[1]+1.3*sin(i*PI/4),a[2]]),.45,5);
      }
      for(const s of sides) { rope(p,trim,Array.from({length:9},(_,i)=>{ const t=i/8; return [s*(1+6*sin(PI*t)),37+3*sin(2*PI*t),bz(3,37)+3.4]; }),.7,6); rope(p,trim,[[s*.6,37,bz(0,37)+3.4],[s*3,33,bz(3,33)+3.8],[s*2.4,28,bz(3,28)+4]],.65,6); }
      p.hard=h0;
    }
    else for(const s of sides) p.beam(trim,[s*7,32,16],[-s*6,17,15],2,2,4,false);
  } else if(era===4) {
    if(HI) {   // 前掛け・胸当て・肩ひもを、体の丸みに沿わせる
      seams(p,dress,hem);
      band(p,9,12,(t,v) => {
        const y=9.5+(hem+4.6-9.5)*t, k=(9-y)/(5-hem), a=(v*2-1)*(.5+.16*t), g=1.075+.2*sin(PI*t**.42)+.03*cos(a*22)*t;
        return [(20+9*k)*g*sin(a),y,(16+8*k)*g*cos(a)];
      },()=>white,()=>shade(white,.75));
      figStrip(p,white,[[0,38],[0,13.5]],18,2.6);
      for(const s of sides) figStrip(p,white,[[s*15,51],[s*12,45],[s*8,36]],4,2.8);
      figBow(p,white);
      return;
    }
    p.face(white,[-13,hem+4,21.5],[13,hem+4,21.5],[8,10,14.5],[-8,10,14.5]);
    p.face(white,[-8,14,14],[8,14,14],[10,39,16.5],[-10,39,16.5]);
    for(const s of sides) p.beam(white,[s*8,37,15],[s*16,51,10],4,4,4,false);
    p.box(white,0,12,-16,23,6,5);
  } else if(era<7) {
    const pack=era===5 ? 0x995334:0xe4a133;
    p.profile([pack,pack,trim],0,-17,6,[[11,14,8],[16,19,12],[40,19,12],[45,15,9]]);
    p.box(leather,0,34,-28,6,9,3);
    for(const s of sides) {
      if(HI) figStrip(p,pack,[[s*16,51],[s*15,34],[s*13,15]],5,2.4); else p.beam(pack,[s*14,16,11],[s*16,48,12],3,3,4,false);
      p.beam(pack,[s*16,48,12],[s*14,43,-20],3,3,4,false);
    }
    if(HI) for(const s of sides) figStrip(p,white,[[s*14,52],[s*8,45],[s*1.5,39]],[5,7],2.8);
    else {
      p.face(white,[-6,38,17],[0,48,15],[-15,49,14]);
      p.face(white,[15,49,14],[0,48,15],[6,38,17]);
    }
  } else {
    p.profile([navy,trim],0,0,6,[[41,25,19,1],[47,28,18],[53,18,15]],false);
    if(HI) figStrip(p,navy,[[0,41],[0,14]],3,2.3); else p.beam(navy,[0,14,14],[0,45,17],2,2,4,false);
    p.diamond(trim,9,32,16,8,10);
  }
}

// Rigid skinning keeps all the life2 pivots in two draws. Only the buffers
// and joint layout are cached. Each child owns her pose and skeleton.
function build(era) {
  if(!wips.has(era)) wips.set(era,[new Part(),new Part()]);
  const [figure,ribbon]=wips.get(era), joints=[]; figure.n=ribbon.n=0;
  function joint(name,parent,x,y,z,draw,part=figure) {
    const index=joints.length;
    joints.push({name,parent,x,y,z});
    if(draw) part.draw(index,draw);
    return index;
  }
  const outfit=outfits[era], {sleeve,boots,trim}=outfit;
  const pants=era<2 ? skin:era===7 ? navy:era>=4 ? white:0x654439;
  const body=joint('body','root',0,68,0,p=>clothes(p,era,outfit));
  const hem=joint('hem','body',0,0,0);
  joint('head','body',0,51,2,face);
  joint('bow','head',7,26,5,loops,ribbon);
  joint('hips','root',0,0,0);
  for(const s of sides) {
    const leg=s<0 ? 'left':'right', knee=leg+'Knee', kneeZ=2-s*10;
    joint(leg,'hips',s*10,78,0,p=>{
      p.profile(pants,0,0,5,[[-40,7,8,kneeZ,s],[-14,8,8,kneeZ*.3],[4,6,6]],'start');
    });
    joint(knee,leg,s,-36,kneeZ,p=>{
      p.profile(pants,0,0,5,HI ? [[-34,5.3,5.8,-1],[-22,6.5,7.3,-2],[-10,7.1,8,-1.6],[0,7.2,8],[5,5.6,6.2],[8,2.4,2.8]]:[[-34,5.5,6,-1],[3,8,9]]);
    });
    joint(leg+'Foot',knee,0,-32,0,p=>{
      p.profile([boots,boots,era===7 ? trim:boots],0,0,5,
        [[-10,10,16,4],[-3,9,13,2],[3,7,8,-2],[7,8,9,-1]]);
      if(era) figShoe(p,boots); else if(HI) { figShoe(p,boots); figWrap(p,boots,12); }
    });
    const arm=s<0 ? 'armL':'armR', wrist=s<0 ? 'wristL':'wristR';
    joint(arm,'body',25*s,46,0,p=>{
      const puff=era===3 ? white:sleeve;
      p.profile(HI ? [sleeve,sleeve,sleeve,sleeve,puff,puff,puff,puff]:[sleeve,puff,puff,puff,puff],0,0,5,
        HI ? [[-37,2],[-35.6,4.4],[-34,5.75],[-30,5.85],[-22,era===3 ? 9:6.4],[-9,era===3 ? 11:7.4],[1,era===3 ? 9:7.2],[6,5.8,6.4,0,-s*2],[9.4,2.8,3.2,0,-s*4]]:[[-34,6.1],[-9,era===3 ? 12:8.5],[6,7,7.4,0,-s*2]]);
    });
    joint(wrist,arm,0,-31,0,p=>{
      const long=era===2 || era===4 || era===7;
      if(HI) { const c=long ? sleeve:skin; p.profile([skin,skin,long ? trim:skin,c,c,c,c],0,0,5,
        [[-36,3.5,3.9],[-30,4.2,4.4],[-24,4.7],[-15,long ? 7.2:6.3],[-6,5.8],[0,5.75],[1.6,4.2],[2.8,1.8]]); }
      else p.profile([skin,skin,long ? trim:skin,long ? sleeve:skin],0,0,4,
        [[-37,4,5],[-30,6,7.4],[-24,5.2],[-15,long ? 8:7],[3,6.4]]);
      shifted(p,0,-36,0,q=>figLoose(q,skin,s,.92,s>0?2:0) || figHand(q,skin,s,.92));
    });
    joint(s<0 ? 'tailL':'tailR','bow',0,-1,3,p=>tail(p,s),ribbon);
  }
  // Let the bottom rings and apron swing clear of the knees, keeping the
  // waist fixed. The hem and body share an origin.
  rest(); wips.delete(era);
  const geo=digits(figure.finish(),figure), {position,skinIndex}=geo.attributes;
  for(let i=0;i<position.count;i++) {
    if(skinIndex.getX(i)===body && position.getY(i)<0) skinIndex.setX(i,hem);
  }
  return {joints,figure:geo,ribbon:ribbon.finish()};
}

const legScale=68/78, toe=4+16*cos(PI/5);

// Find the low edge of the pentagonal sole, including when just the toes
// touch. The top of the thigh slides inside the skirt as the knee folds.
function stride(leg,knee,foot,swing,lift,hop,tip) {
  const a=swing-.25*lift, b=a+.94*lift, c=b+tip;
  leg.rotation.x=a;
  knee.rotation.x=b-a;
  foot.rotation.x=tip;
  const reach=36*cos(a)+knee.position.z*sin(a)+32*cos(b)+10*cos(c)+(c>0 ? toe:-12)*sin(c);
  leg.position.y=reach+(hop+5*lift)/legScale;
}

function poseChild(r,pose,t,moving) {
  const wave=pose==='wave', look=pose==='look', run=!wave && !look && moving;
  const phase=18*t, step=run ? sin(phase):0, lift=run ? cos(phase):0;
  // A higher hop on alternate strides gives the run a skipping rhythm.
  const hop=step*step*(4.5+2.5*step);
  const tip=wave ? .52+.045*sin(8*t):0;
  const swing=run ? .46*step-Math.atan2(10,60):0;
  stride(r.left,r.leftKnee,r.leftFoot,-swing,Math.max(0,lift),hop,tip);
  stride(r.right,r.rightKnee,r.rightFoot,swing,Math.max(0,-lift),hop,tip);
  r.body.position.y=wave ? r.left.position.y*legScale:68+hop+1.1*sin(3*t);
  r.hem.scale.z=run ? 1.38+.14*step*step:1;
  r.hem.position.z=run ? 5:0;
  r.body.rotation.set(run ? .085:look ? .06:.018*sin(2*t),-.13*step,
    wave ? .045+.035*sin(11*t):.026*step+.016*sin(1.9*t));
  if(wave) {
    r.head.rotation.set(-.33+.02*cos(5*t),0,-.09);
    r.armL.rotation.set(.18,0,-2.4+.06*sin(11*t));
    r.wristL.rotation.set(.12,0,-.78+.48*sin(11*t+.4));
    r.armR.rotation.set(.12,0,.24+.05*cos(8*t));
    r.wristR.rotation.set(-.34,0,0);
  } else if(look) {
    r.head.rotation.set(-.49+.018*cos(2*t),.045*sin(1.5*t),.12);
    r.armL.rotation.set(.94,0,-.06);
    r.armR.rotation.set(.94,0,.06);
    r.wristL.rotation.set(-.68,0,.84);
    r.wristR.rotation.set(-.68,0,-.84);
  } else {
    const pump=run ? step*.69:.045*sin(2.2*t);
    r.head.rotation.set(.035*cos(2*t)-r.body.rotation.x,.11*step+(run ? .08:.48)*sin(1.47*t)*cos(.58*t),0);
    r.armL.rotation.set(.06+pump,0,-.1);
    r.armR.rotation.set(.06-pump,0,.1);
    r.wristL.rotation.set(-.33-.13*pump,0,0);
    r.wristR.rotation.set(-.33+.13*pump,0,0);
  }
  const flutter=run ? .34:.045, beat=run ? 2*phase:4*t;
  r.tailL.rotation.set(-.38+flutter*sin(beat-.9),0,-.08+flutter*.45*sin(beat));
  r.tailR.rotation.set(-.19+flutter*sin(beat-1.6),0,.08-flutter*.45*sin(beat-.6));
}

export function createRibbonChild(era) {
  era=Math.max(0,Math.min(7,Math.trunc(era)||0));
  if(!cache.has(era)) cache.set(era,build(era));
  const {joints,figure,ribbon}=cache.get(era);
  const group=new THREE.Group(), root=new THREE.Group();
  root.scale.setScalar(.00072);
  group.add(root);

  // Detached bones stay in model space even when the town turns the group.
  const r={root:new THREE.Bone()};
  const bones=joints.map(({name,parent,x,y,z})=>{
    const bone=new THREE.Bone();
    bone.name=name;
    bone.position.set(x,y,z);
    r[parent].add(bone);
    r[name]=bone;
    return bone;
  });
  r.head.scale.setScalar(1.26);
  r.hips.scale.y=legScale;
  r.bow.scale.setScalar(.32);
  r.bow.rotation.set(-.69,.18,-.22);
  const skeleton=new THREE.Skeleton(bones,bones.map(()=>new THREE.Matrix4()));
  function mesh(name,geo,material) {
    const m=new THREE.SkinnedMesh(geo,material);
    m.name=name;
    m.bindMode=THREE.DetachedBindMode;
    m.bind(skeleton,new THREE.Matrix4());
    m.castShadow=true;
    m.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,90,0),135);
    root.add(m);
    return m;
  }
  const child=mesh('child',figure,cloth), bow=mesh('ribbon',ribbon,satin);
  group.addEventListener('removed',()=>skeleton.dispose());
  let pose='run';
  group.userData.setPose=value=>{ pose=value; };
  group.userData.animate=(t,moving)=>{
    poseChild(r,pose,t,moving);
    flex(child,t,0,pose==='wave' ? .16:moving ? .55:.32);
    r.root.updateMatrixWorld(true);
    child.boundingBox=bow.boundingBox=null;
  };
  group.userData.animate(0,false);
  return group;
}
