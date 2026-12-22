// The pad is behind the flowers (-Z). As in elder.js, 1000 units = one tile.
import * as THREE from 'three';
import { organic, organicBands, crease, crafted, detail, roundRings } from './detail.js';
import { HI } from './detail.js';
import { via, rope, orb, blossom, shade, hash } from './relics.js';

const {sin,cos,PI} = Math, tau = 2*PI, cache = new Map();
const ivory = 0xfff5dd, brass = 0xffcf63, iron = 0x435065, teal = 0x168f87;
const rose = 0xff5060, gold = 0xffcf32, violet = 0x9b86ff, leaf = 0x43824b;
const matte = crafted(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.84,side:THREE.DoubleSide}));
const glow = new THREE.MeshStandardMaterial({vertexColors:true,roughness:.65,toneMapped:false});

function ring(x,y,z,r,n,d=r) {
  return Array.from({length:n},(_,i)=>{
    const a = (i+.5)*tau/n;
    return [x+r*sin(a),y,z+d*cos(a)];
  });
}

function sheet(y,w,d,x=0,z=0) {
  return [[x-w,y,z+d],[x+w,y,z+d],[x+w,y,z-d],[x-w,y,z-d]];
}

class Part {
  positions = [];
  colors = [];
  breeze = [];
  color = new THREE.Color();

  face(c,points) {
    const rgb = this.color.setHex(c).toArray();
    for (let i=2;i<points.length;i++) {
      this.positions.push(...points[0],...points[i-1],...points[i]);
      this.colors.push(...rgb,...rgb,...rgb);
    }
  }

  loft(colors,rings,top) {
    { const R=roundRings(rings,4); if(R) { rings=R; if(typeof colors==='function') { const f=colors; colors=(k,i)=>f(k,Math.floor(i/4)); } } }
    for (let k=1;k<rings.length;k++) {
      const a = rings[k-1], b = rings[k];
      for (let i=0;i<a.length;i++) {
        const j = (i+1)%a.length;
        this.face(colors[k-1],b.length===1?[a[i],a[j],b[0]]:[a[i],a[j],b[j],b[i]]);
      }
    }
    if (top!=null) this.face(top,rings.at(-1));
  }

  profile(n,sections,colors,top) {
    this.loft(colors,sections.map(([y,r,x=0])=>r?ring(x,y,0,r,n):[[x,y,0]]),top);
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    const pos = new THREE.Float32BufferAttribute(this.positions,3);
    g.setAttribute('position',pos);
    crease(g,48);
    const normal = g.attributes.normal;
    for (let i=0;i<pos.count;i++) {
      const shade = .82+.12*Math.abs(normal.getY(i))+.16*Math.min(1,pos.getY(i)/60);
      for (let j=0;j<3;j++) this.colors[3*i+j]*=shade;
    }
    g.setAttribute('color',new THREE.Float32BufferAttribute(this.colors,3));
    if (this.breeze.length) {
      const delta = new THREE.BufferAttribute(new Float32Array(this.positions.length),3);
      for (const [start,end,dx,dz] of this.breeze) {
        for (let i=start;i<end;i++) delta.setXYZ(i,dx,0,dz);
      }
      g.morphTargetsRelative = true;
      g.morphAttributes.position = [delta];
    }
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }
}

// Stems run from the cut ends towards the pad. Only the heads stir, each
// slightly differently, so the knot and the resting ends stay on the ground.
function bouquet(colors) {
  const p = new Part(), single = colors.length===1;
  const heads = single ? [[0,22,-41,25]] : [
    [-39,43,-36,24],[0,55,-48,25],[39,39,-40,24],[-17,39,-9,23],[22,35,-11,21]
  ];
  for (let k=0;k<heads.length;k++) {
    const [x,y,z,r] = heads[k], dye = colors[k];
    const foot = -x*.23, end = 55+4*(k%3);
    if (HI) {
      const q = via(p), at = t => [foot+(x-foot)*t,1.5+(y-3)*t*t,end+(z-end)*t];
      rope(q,0x3f7f46,Array.from({length:9},(_,i)=>at(i/8)),1.7,7);
      for (let l=0;l<(single?5:4);l++) {
        const o = at(.42+.13*l), s = l%2?1:-1, w = 24-2*l;
        const m = (t,e)=>[o[0]+s*w*t,o[1]+w*(.55*t-.6*t*t)+1,o[2]-w*.7*t+e*5*sin(PI*(.1+.9*t))];
        for (let i=0;i<7;i++) for (const e of [-1,1]) q.face(shade(e<0?leaf:0x6aa046,.9+.2*hash(l,k)),m(i/7,0),m((i+1)/7,0),m((i+1)/7,e),m(i/7,e));
      }
      const from = p.positions.length/3, n = [.12*sin(k*2),.86,.5];
      orb(q,0x4a8a3c,x,y-2,z,4,4,4,12,7);
      blossom(q,dye,[x,y,z],n,r*.98,dye===gold?0x9d4920:brass);
      blossom(q,shade(dye,1.1),[x,y+2.4,z+1],n,r*.62,dye===gold?0x7d3518:brass);
      p.breeze.push([from,p.positions.length/3,k%2?1.8:.8,.6*cos(k)]);
      continue;
    }
    p.face(0x367545,[[foot-3,0,end],[foot+3,0,end],[x+2,y,z],[x-2,y,z]]);
    p.face(leaf,[[foot,0,end],[foot,6,end],[x,y+3,z],[x,y,z]]);
    // Two-tone folded leaves fan out below the petals.
    for (const s of [-1,1]) {
      const u = (x+foot)*.5, v = (z+end)*.5, h = y*.5+2;
      const a = [u,h,v], tip = [u+s*(single?24:43),h+12,v-36];
      p.face(leaf,[a,[u+s*6,h+1,v-25],tip]);
      p.face(0x7eac43,[a,tip,[u+s*22,h-3,v-8]]);
    }
    const start = p.positions.length/3;
    const rim = Array.from({length:15},(_,i)=>{
      const a = tau*i/15+k*1.7, w = i%3?r:r*.48;
      return [x+w*sin(a),y+(i%3?7:1)-.38*w*cos(a),z+w*cos(a)];
    });
    for (let i=0;i<15;i++) p.face(dye,[[x,y,z],rim[i],rim[(i+1)%15]]);
    const pollen = ring(x,y+1,z,r*.35,5);
    p.loft([dye===gold?0x9d4920:brass],[pollen,[[x,y+10,z]]]);
    p.breeze.push([start,p.positions.length/3,k%2?1.8:.8,.6*cos(k)]);
  }
  if (!single && HI) {   // 円すいに巻いた紙と、輪に結んだリボン
    const q=via(p), N=44, at=(u,t)=>{ const a=(t-.5)*3.1, w=8+32*u**1.2, ruf=u>.92?2.4*sin(t*46):u*1.3*sin(t*24), z=42-46*u; return [w*1.1*sin(a),Math.max(.6,12+15*u-(9+13*u)*cos(a)+ruf*.6),z+ruf-u*7*Math.abs(sin(a))]; };
    for (let i=0;i<9;i++) for (let j=0;j<N;j++) { const c=shade(ivory,(i>7?1:.95)-.05*(j%2)), a=at(i/9,j/N), b=at(i/9,(j+1)/N), d=at((i+1)/9,(j+1)/N), e=at((i+1)/9,j/N); q.face(c,a,b,d,e); q.face(shade(c,.78),e,d,b,a); }
    rope(q,teal,Array.from({length:25},(_,i)=>{ const a=i/24*tau; return [11.5*sin(a),13+11*cos(a),41]; }),2.4,8);
    const band=(P,w)=>{ for (let i=0;i<P.length-1;i++) { const A=P[i], B=P[i+1], k=shade(i%4<2?teal:0x23a596,.95), g=[[A[0],A[1],A[2]-w],[B[0],B[1],B[2]-w],[B[0],B[1],B[2]+w],[A[0],A[1],A[2]+w]]; q.face(k,...g); q.face(shade(k,.75),...g.slice().reverse()); } };
    for (const s of [-1,1]) { band(Array.from({length:15},(_,i)=>{ const u=i/14*tau*.92; return [s*(9.5-9.5*cos(u)),24+7*sin(u)*(1-.2*cos(u)),40+3*sin(u*.5)]; }),4.4); band(Array.from({length:12},(_,i)=>{ const u=i/11; return [s*(2+25*u),24-21*u+2.4*sin(u*9),42+20*u]; }),3.6); }
    orb(q,0x0f7a6c,0,24.5,41,4,3.6,5,12,8);
  } else if (!single) {
    // Folded kraft paper and a ribbon with two loose tails.
    const wrap = (z,w,h)=>[[-w,1,z],[w,1,z],[w,h,z],[-w,h,z]];
    p.loft([0xe1ae70,teal,0xffdf9f],[wrap(50,14,13),wrap(39,11,18),
      wrap(30,16,23),wrap(6,39,26)]);
    for (const s of [-1,1]) {
      p.face(teal,[[0,24,34],[s*11,22,35],[s*31,7,55],[s*15,11,51]]);
      p.face(0x53c3ac,[[0,23,34],[s*21,30,26],[s*19,24,39]]);
    }
  }
  return p.geometry();
}

function drawing() {
  const p = new Part();
  p.loft([0xd6ad79],[sheet(0,74,52),sheet(4,74,52)],ivory);
  // A red rocket climbing past a crayon sun, above the green hills of home.
  p.face(0x78ac44,[[-70,5,47],[-42,5,24],[11,5,47]]);
  p.face(leaf,[[-8,5.5,47],[39,5.5,28],[70,5.5,47]]);
  p.face(0xffb226,ring(-44,5,-24,14,8));
  for (let i=0;i<8;i++) {
    const a = i*tau/8;
    p.face(0xffb226,[-.12,.12,0].map((b,j)=>
      [-44+sin(a+b)*(j===2?22:16),5,-24+cos(a+b)*(j===2?22:16)]));
  }
  p.face(0xff7731,[[-14,6,10],[1,6,15],[-22,6,38]]);
  p.face(0xe23537,[[-12,6,8],[-7,6,-17],[14,6,-38],[18,6,-8],[3,6,16]]);
  p.face(0xd72944,[[-9,6,-10],[-26,6,8],[-12,6,5]]);
  p.face(0xd72944,[[13,6,0],[12,6,22],[3,6,13]]);
  p.face(0x80dbff,ring(4,7,-11,8,7));
  p.loft([0x645961,0x948882],[ring(51,4,-30,16,6,12),
    ring(51,13,-30,18,6,13),ring(48,22,-31,11,6,8)],0xb8ada0);
  return p.geometry();
}

function cloth(dye) {
  const p = new Part();
  if (HI) {   // ふろしき：四すみをまとめて結んだ、しわの寄る包み
    const q=via(p), N=72, M=16, R=(a,w,d,e)=>[w*Math.sign(sin(a))*Math.abs(sin(a))**e,d*Math.sign(cos(a))*Math.abs(cos(a))**e];
    const at=(k,i)=>{ const v=k/M, a=i/N*tau, y=v<.3?v/.3*22:22+20*Math.sin((v-.3)/.7*PI/2), s=v<.3?1+.05*sin(v/.3*PI):Math.cos((v-.3)/.7*PI/2)**.62, fold=1+(.03+.13*Math.max(0,v-.4))*sin(a*4+PI/2+6*v)*.7+.02*sin(a*11+k), [x,z]=R(a,64*s*fold,44*s*fold,.55+.4*v); return [x,Math.max(.4,y+1.6*v*sin(a*8)),z]; };
    for (let k=0;k<M;k++) for (let i=0;i<N;i++) { const m=Math.abs(sin((i+.5)/N*tau*2)), stripe=k===4||k===6; q.face(stripe?ivory:shade(dye,.88+.16*sin((i+.5)/N*tau*4+k*.5)*.5+.1*m),at(k,i),at(k,i+1),at(k+1,i+1),at(k+1,i)); }
    // 結び目と、垂れた四つの角
    orb(q,shade(dye,1.12),0,45,0,11,8,10,20,12); for (const s of [-1,1]) rope(q,shade(dye,.92),[[s*3,39,-9],[s*7,48,-3],[s*7,49,4],[s*3,40,10]],4,10);
    for (const [s,f] of [[-1,1],[1,1],[-1,-1],[1,-1]]) { const pt=(u,m)=>{ const w=(5+20*sin(Math.min(1,u*1.25)*PI*.62))*(1-u**3); return [s*(6+40*u)+f*m*w*.45,46+13*sin(u*PI*.8)-15*u*u+3*sin(m*3+u*5)*u,f*(3+20*u)-s*m*w*.55]; };
      for (let i=0;i<10;i++) for (let j=-3;j<3;j++) { const g=[pt(i/10,j/3),pt(i/10,(j+1)/3),pt((i+1)/10,(j+1)/3),pt((i+1)/10,j/3)], c=j===-3||j===2?ivory:shade(dye,1.02+.12*sin(j+i*.6)); q.face(c,...g); q.face(shade(c,.72),...g.slice().reverse()); } }
    return p.geometry();
  }
  p.loft([dye,0x403858,dye],[sheet(0,62,41),sheet(14,67,45),
    sheet(17,62,43),sheet(32,64,41)],dye);
  for (const s of [-1,1]) {
    const x = s*47;
    p.face(ivory,sheet(33,4,41,x));
    p.face(ivory,[[x-4,17,44],[x+4,17,44],[x+4,32,42],[x-4,32,42]]);
    for (let i=-2;i<=2;i++) p.face(brass,sheet(3,3,7,x+i*7,48));
  }
  p.face(brass,[[0,33,29],[27,33,0],[0,33,-29],[-27,33,0]]);
  p.face(dye,[[0,34,17],[15,34,0],[0,34,-17],[-15,34,0]]);
  return p.geometry();
}

function crane() {
  const p = new Part(), tail = [-57,46,-9], neck = [39,79,7];
  const front = [23,19,0], back = [-24,20,0], peak = [0,43,0];
  for (const s of [-1,1]) {
    const fold = [0,24,s*21], tip = [-9,56,s*64], base = [0,0,s*9];
    p.face(0x9fbad8,[base,back,fold,front]);
    p.face(ivory,[back,peak,fold]);
    p.face(0xffdbb4,[front,fold,peak]);
    p.face(ivory,[back,fold,tip]);
    p.face(0xcce8f2,[fold,front,tip]);
    p.face(ivory,[back,tail,[-5,25,s*7]]);
    p.face(ivory,[front,[7,24,s*8],neck]);
    p.face(0xff9b47,[neck,[34,65,7+s*3],[60,56,8]]);
  }
  return p.geometry();
}

function lamp(era) {
  const base = new Part(), light = new Part();
  if (HI && era<6) { const q = via(base), l = via(light), S = (p,pts,c,n=30)=>{ for (let k=1;k<pts.length;k++) for (let i=0;i<n;i++) { const at=([y,r,w=0],j)=>{ const a=j/n*tau, e=r+w*sin(a*3+y*.3); return [e*sin(a),y+(w?1.6*w*sin(a*2+1):0),e*cos(a)]; }; p.face(typeof c==='function'?c(k-1,i):c,at(pts[k-1],i),at(pts[k-1],i+1),at(pts[k],i+1),at(pts[k],i)); } };
    if (era<3) {   // 素焼きの皿に立つ、蝋のたれた灯
      S(q,[[0,.1],[0,22],[3,27],[9,37],[12,39.5],[14,39],[13,36],[8,30],[6.5,20],[6.5,.1]],(k,i)=>shade(k>4?0x8a3f28:0xa9512f,.9+.16*hash(i>>1,k)));
      rope(q,0xe9c79a,Array.from({length:49},(_,i)=>{ const a=i/48*tau; return [33.6*sin(a),7+1.6*(i%2),33.6*cos(a)]; }),.8,5);
      S(q,[[6.6,25],[9,23.5],[14,21.6],[30,20.8],[52,20.2],[59,20.4,.5],[62,18.6,.6],[61,15.5,.4],[57.5,9],[56.5,.1]],(k)=>k>6?0xffd486:k>4?0xfff2d8:ivory);
      for (let i=0;i<9;i++) { const a=i*2.4+.4, L=12+26*hash(i,4), r=20.8, u=[sin(a),cos(a)]; rope(q,i%2?0xfffaea:ivory,[[r*.93*u[0],61,r*.93*u[1]],[(r+.6)*u[0],56,(r+.6)*u[1]],[(r+.5)*u[0],60-L*.6,(r+.5)*u[1]],[(r+.7)*u[0],60-L,(r+.7)*u[1]]],t=>1.7+.9*t,7); orb(q,ivory,(r+.7)*u[0],59-L,(r+.7)*u[1],2.6,3.2,2.6,8,6); }
      rope(q,0x2a1c18,[[0,56,0],[.6,62,0],[1.6,67,.6]],1.3,6);
      for (const [h,r,c] of [[40,9.6,0xff8a24],[30,6.6,0xffc044],[17,4,0xfff3b8]]) S(l,Array.from({length:13},(_,k)=>{ const u=k/12; return [64+h*u,Math.max(.05,r*(u<.28?Math.sqrt(u/.28):Math.pow(1-(u-.28)/.72,.85)))]; }),c,18);
    } else {   // 屋根と障子格子のある灯籠
      const plate=(y0,y1,r0,r1,c)=>{ const P=(y,r)=>[[r,y,r],[r,y,-r],[-r,y,-r],[-r,y,r]], a=P(y0,r0), b=P(y1,r1); for(let i=0;i<4;i++) q.face(c,a[i],a[(i+1)%4],b[(i+1)%4],b[i]); q.face(c,...b); };
      plate(0,5,37,37,iron); plate(5,8,35,33,shade(iron,1.2)); plate(8,12,33,33,brass); plate(12,15.5,30,28,iron);
      for (const x of [-1,1]) for (const z of [-1,1]) { rope(q,iron,[[x*27,14,z*27],[x*27,76,z*27]],2.5,8); for (const y of [18,72]) orb(q,brass,x*27,y,z*27,3.4,2.4,3.4,10,6); rope(q,brass,[[x*42,79,z*42],[x*46,82,z*46],[x*48,87,z*48]],t=>2*(1-t)+.7,6); rope(q,shade(iron,.8),[[x*42,79.6,z*42],[x*24,89,z*24],[x*10,101,z*10]],1.9,7); }
      for (let e=0;e<4;e++) { const c=cos(e*PI/2), s=sin(e*PI/2), R=(x,y,z)=>[x*c+z*s,y,z*c-x*s]; for (const y of [16,30,45,60,75]) rope(q,shade(iron,.85),[R(-27,y,27),R(27,y,27)],y===16||y===75?2:1,6); for (const x of [-13.5,0,13.5]) rope(q,shade(iron,.85),[R(x,16,27),R(x,75,27)],1,6);
        const prof=u=>[42-32*u,78+23*u+5*u*u-9*sin(u*PI)*.55]; for (let i=0;i<9;i++) { const [w,y]=prof(i/9), [w2,y2]=prof((i+1)/9); q.face(shade(0xac4a38,.86+.2*(i%2)),R(-w,y,w),R(w,y,w),R(w2,y2,w2),R(-w2,y2,w2)); q.face(0x6e2c22,R(-w2,y2-1.5,w2),R(w2,y2-1.5,w2),R(w,y-1.5,w),R(-w,y-1.5,w)); rope(q,0x7c3024,[R(-w,y+.3,w),R(w,y+.3,w)],.9,5); }
        rope(q,brass,[R(-42,78,42),R(42,78,42)],1.7,6); }
      S(q,[[103,11],[106,12],[108,8],[111,6],[114,7.5],[118,6],[121,.1]],brass,18); rope(q,brass,Array.from({length:21},(_,i)=>[7*sin(i/20*tau),127+7*cos(i/20*tau),0]),1.4,6);
      S(l,[[14,.1],[14,24],[17,25.5],[46,25.8],[73,25.5],[76,23]],(k)=>[0xe97124,0xff9a3c,0xffc870,0xffc05c,0xff9327][k],32);
    }
    return {base:base.geometry(),light:light.geometry()};
  }
  if (era<3) {
    // Beeswax in a shallow clay dish.
    base.profile(6,[[0,24],[10,37],[15,36]],[0x9d4931,brass],0x653632);
    base.profile(6,[[14,21],[58,20],[62,16]],[ivory,0xffce72],0xffb54b);
    light.profile(5,[[60,4],[74,14],[105,0,-6]],[0xff8420,0xffea85]);
  } else if (era<6) {
    base.profile(4,[[0,48],[12,50],[17,42]],[iron,brass],iron);
    base.profile(4,[[74,52],[80,53],[99,12],[105,10]],[iron,0xac4a38,brass],brass);
    // Only the two outward faces of each corner rail are exposed.
    for (const x of [-31,31]) for (const z of [-31,31]) {
      base.face(iron,[[x,16,z],[x*.8,16,z],[x*.8,75,z],[x,75,z]]);
      base.face(iron,[[x,16,z],[x,16,z*.8],[x,75,z*.8],[x,75,z]]);
    }
    light.profile(6,[[16,28],[32,34],[61,34],[75,28]],[0xe97124,0xffd577,0xff9327]);
  } else {
    // Frosted globes nestled in a metallic cup.
    base.profile(8,[[0,29],[11,36],[18,38],[25,34]],[iron,era===6?brass:0x86dce1,iron]);
    if (HI) orb(via(light),(i,k)=>shade([0xb77561,0xd79a78,0xf0bc90,0xffcf9d,0xffdab0,0xffe4c4,0xffecd4,ivory][Math.min(7,Math.floor((typeof k==='number'?k:7)/2))],1),0,50,0,38,36,38,36,16);
    else light.profile(8,[[24,31],[47,39],[69,32],[82,17],[85,0]],
      [0xb77561,0xffcf9d,0xffecd4,ivory]);
    if (HI) { const q=via(base), m=era===6?brass:0x86dce1; for (const [y,r,w] of [[1.5,30,2],[12,37.4,1.6],[24,35.6,2.2]]) rope(q,m,Array.from({length:49},(_,i)=>[r*sin(i/48*tau),y,r*cos(i/48*tau)]),w,7); for (let i=0;i<10;i++) { const a=i/10*tau; orb(q,m,36.6*sin(a),17,36.6*cos(a),1.7,1.7,1.7,8,5); } }
  }
  return {base:base.geometry(),light:light.geometry()};
}

function build(era) {
  const {base,light} = lamp(era);
  const dye = [0xa84e32,teal,0x445c91,0x843765,0x354b6a,0x2f76ae,0x266867,0x414e74][era];
  const cool = era>=6;
  const items = [];
  function place(name,geo,x,z,turn=0,size=1,emission=0) {
    items.push({name,geo,x,z,turn,size,emission});
  }
  // Begin in the middle, spread towards both ends, then fill the foreground.
  place('roses',bouquet([rose,0xff8091,rose,rose,ivory]),-60,-53,.21);
  place('light',light,42,-51,.17,1,0xff811e);
  place('drawing',drawing(),85,75,-.14);
  place('marigolds',bouquet([gold,0xff8b26,gold,ivory,gold]),160,-52,-.48);
  place('stem',bouquet([violet]),-138,79,.88);
  place('light',light,-171,-34,-.19,.86,cool?0x53dfff:0xff8516);
  place('crane',crane(),229,66,.52);
  place('stem',bouquet([rose]),311,65,-.18);
  place('cloth',cloth(dye),-271,78,.15);
  place('asters',bouquet([violet,0xc8a0ff,violet,ivory,violet]),-264,-52,.34,.94);
  place('light',light,282,-73,.05,.94,cool?0xffad46:0xff7816);
  place('posy',bouquet([ivory,rose,0xffad85,0xff8598,ivory]),-52,76,-.33,.91);

  let height = base.boundingBox.max.y;
  for (const item of items) height = Math.max(height,item.size*item.geo.boundingBox.max.y);
  return {base,items,height:height*.001};
}

export function createOffering(era) {
  era = Math.min(7,Math.max(0,Math.trunc(era)||0));
  if (!cache.has(era)) cache.set(era,build(era));
  const {base,items,height} = cache.get(era);
  const group = new THREE.Group(), root = new THREE.Group();
  group.name = 'offering';
  group.userData.height = height;
  root.scale.setScalar(.001);
  group.add(root);

  const holders = new THREE.InstancedMesh(base,matte,items.filter(i=>i.emission).length);
  holders.name = 'holders';
  holders.castShadow = true;
  holders.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  root.add(holders);
  const meshes = items.map(({name,geo,turn,emission})=>{
    const mesh = new THREE.Mesh(geo,emission?glow.clone():matte);
    mesh.name = name;
    mesh.rotation.y = turn;
    mesh.castShadow = !emission;
    if (emission) mesh.material.emissive.setHex(emission);
    root.add(mesh);
    return mesh;
  });
  group.addEventListener('removed',()=>{
    holders.dispose();
    for (const mesh of meshes) if (mesh.material!==matte) mesh.material.dispose();
  });

  const progress = new Float64Array(items.length);
  let target = 0, last = null;
  function pose() {
    let lights = 0;
    for (let i=0;i<items.length;i++) {
      const mesh = meshes[i], item = items[i], p = progress[i];
      mesh.visible = p>0;
      if (!mesh.visible) {
        mesh.scale.setScalar(0);
        mesh.position.set(0,0,0);
        continue;
      }
      const s = THREE.MathUtils.smoothstep(p,0,.8);
      const lift = p<.8 ? 42*(1-s) : 2*sin(PI*5*(1-p))**2;
      mesh.position.set(item.x,lift,item.z);
      mesh.scale.setScalar(item.size*s);
      if (item.emission) {
        mesh.updateMatrix();
        holders.setMatrixAt(lights++,mesh.matrix);
      }
    }
    holders.count = lights;
    holders.visible = lights>0;
    holders.instanceMatrix.needsUpdate = true;
    holders.computeBoundingBox();
    holders.computeBoundingSphere();
  }

  group.userData.setCount = (n,instant=false)=>{
    target = Math.min(items.length,Math.max(0,Math.round(n)||0));
    if (instant) {
      for (let i=0;i<items.length;i++) progress[i] = i<target?1:0;
      pose();
    }
  };

  group.userData.animate = t=>{
    const step = Math.max(0,t-(last??t))/.6;
    last = t;
    let changed = false;
    for (let i=0;i<items.length;i++) {
      const p = progress[i], goal = i<target?1:0;
      if (p===goal) continue;
      // Snap the last fraction of a frame so a removed item is fully hidden.
      progress[i] = Math.abs(goal-p)<=step+1e-9 ? goal : p+(goal?step:-step);
      if (progress[i]!==p) changed = true;
    }
    if (changed) pose();
    for (let i=0;i<items.length;i++) {
      const mesh = meshes[i];
      if (!mesh.visible) continue;
      const phase = t+i*1.73;
      if (items[i].emission) {
        mesh.material.emissiveIntensity = era>=6 ?
          .76+.09*sin(2.4*phase)+.035*sin(5.7*phase) :
          .81+.12*sin(9*phase)+.07*sin(17.3*phase);
      } else if (mesh.morphTargetInfluences) {
        mesh.morphTargetInfluences[0] = .5+.34*sin(1.9*phase)+.16*sin(3.7*phase);
      }
    }
  };
  group.userData.setCount(0,true);
  return group;
}
