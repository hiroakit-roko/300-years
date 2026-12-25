// One tile = 1000 model units. The barn doors face the field (+Z).
import * as THREE from 'three';
import { fineLoft, kindAttr } from './refine.js';
import { bale, mounds, cropField, sheafPair, gourd, fruitBasket, strawman, crow, soil, baleStraw, ragSleeve } from './farmbits.js';
import { HI, crafted, flameify } from './detail.js';

const {sin, cos, PI} = Math, sides = [-1,1];
const oak = 0x623821, cedar = 0xa36135, pine = 0xe2ac69, rope = 0x96502a;
const snow = 0xd3deea, ice = 0xb7d5eb, straw = 0xe4a840, lapis = 0x2863a1;
const cache = new Map(), fields = new Map();
// The farm has its own snow line. Leave the dark furrow bottoms exposed
// even when render.js applies its general snow treatment to other buildings.
const matte = crafted(new THREE.MeshStandardMaterial({vertexColors:true, roughness:.9, userData:{snow:true}}));
const leaves = new THREE.MeshStandardMaterial({
  vertexColors:true, roughness:.88, flatShading:true, side:THREE.DoubleSide, userData:{snow:true},
});
const ground = HI ? crafted(leaves.clone()) : leaves;   // 畑の土・屋根・水路。色と種類から質感を付ける
const sparkle = new THREE.MeshBasicMaterial({vertexColors:true, toneMapped:false});

function rect(x,y,z,w,d) {
  return [[x-w/2,y,z+d/2],[x+w/2,y,z+d/2],[x+w/2,y,z-d/2],[x-w/2,y,z-d/2]];
}

function ring(x,y,z,r,n,angle=0) {
  return Array.from({length:n}, (_,i) => {
    const a = angle+(i+.5)*2*PI/n;
    return [x+r*sin(a),y,z+r*cos(a)];
  });
}

class Part {
  positions = [];
  colors = [];
  color = new THREE.Color();

  face(c,points) {
    const rgb = this.color.setHex(c).toArray();
    for (let i=2; i<points.length; i++) {
      this.positions.push(...points[0],...points[i-1],...points[i]);
      this.colors.push(...rgb,...rgb,...rgb);
    }
  }

  // Open underneath where a piece meets the ground or the next section.
  loft(c,a,b,cap=null) {
    if (fineLoft(this,c,[a,b],cap)) return;
    for (let i=0; i<a.length; i++) {
      const j = (i+1)%a.length;
      this.face(c,b.length===1 ? [a[i],a[j],b[0]] : [a[i],a[j],b[j],b[i]]);
    }
    if (cap!=null) this.face(cap,b);
  }

  box(c,x,y,z,w,h,d) {
    this.loft(c,rect(x,y-h/2,z,w,d),rect(x,y+h/2,z,w,d),c);
  }

  geometry(...targets) {
    const g = new THREE.BufferGeometry();
    const attr = a => new THREE.Float32BufferAttribute(a,3);
    g.setAttribute('position',attr(this.positions));
    g.setAttribute('color',attr(this.colors));
    kindAttr(this,g);
    if (targets.length) {
      g.morphAttributes.position = targets.map(p => attr(p.positions));
      if (targets[0].colors) {
        g.morphAttributes.color = targets.map(p => p.colors ? attr(p.colors) : g.attributes.color);
      }
    }
    g.computeVertexNormals();
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }
}

function yard(p) {
  p.box(0x4a3023,0,10,0,920,20,920);

  // Saw-cut posts, two side rails and a break in the front fence.
  for (const s of sides) {
    for (const z of [-416,-126,157,428]) {
      p.loft(cedar,rect(s*435,20,z,25,25),rect(s*435,95+z%7,z,22,22),pine);
    }
    p.box(0x87522e,s*431,67,6,13,18,844);
    p.box(cedar,s*156,56,428,23,72,23);
    p.box(0xaf7241,s*294,62,425,280,18,14);
  }

  if (HI) for (const s of sides) for (let i=0; i<11; i++) p.box([0xa9603a,0x93502d,0xb46a40][i%3],-249+s*127.5,96,-391+i*18.2,3,146,16.4);   /* 横壁の縦板 */
  if (HI) {   /* 裏の壁の縦板・妻壁・窓・梁 */
    for (let i=0; i<14; i++) { const X=-249-117+i*18, top=172+91*(1-Math.abs(X+249)/126); p.box([0xa9603a,0x93502d,0xb46a40][(i*2)%3],X,(22+top-8)/2,-402,16.4,top-30,3); }
    p.box(0x7d4526,-249,170,-404.4,252,8,4); for (const s of sides) p.box(0xd79253,-249+s*121,95,-403.6,12,148,6);
    p.box(0x3a2a24,-249,112,-404.4,56,46,3); for (const s of sides) { p.box(pine,-249+s*30,112,-405.4,7,56,5); p.box(pine,-249,112+s*26,-405.4,67,7,5); } p.box(pine,-249,112,-405.8,4,46,3); p.box(pine,-249,112,-405.8,56,4,3);
  }
  // Board-and-batten gable with a braced door and a dark loft vent.
  const x = -249, z = -300;
  p.box(0x9c542e,x,96,z,252,148,202);
  p.face(0xb66c38,[[x-126,170,-199],[x+126,170,-199],[x,264,-199]]);
  p.face(cedar,[[x+126,170,-401],[x-126,170,-401],[x,264,-401]]);
  p.box(oak,x,91,-195,121,138,12);
  p.box(pine,x,161,-187,137,12,15);
  p.box(0x442a23,x,203,-196,38,31,8);
  for (const s of sides) {
    p.box(0xd79253,x+s*115,95,-194,17,150,14);
    p.box(0xca8845,x+s*56,90,-185,10,131,10);
    const brace = [[x-s*47,33,-179],[x-s*47,47,-179],[x+s*47,145,-179],[x+s*47,131,-179]];
    p.face(pine,s<0 ? brace : brace.reverse());
  }

  // Bound bales stacked two over one. Bands run over each bale and down its face.
  for (const [bx,by,c] of [[135,22,0xd79936],[275,22,0xe7b451],[202,94,0xf1bb53]]) {
    if (HI) { bale(p,bx,by,-326); baleStraw(p,bx,by,-326,0xd6b25c); continue; }
    p.box(c,bx,by+36,-326,136,72,128);
    for (const side of sides) {
      const u = bx+side*39;
      p.face(rope,rect(u,by+75,-326,9,132));
      for (const s of sides) {
        const a = u-4*s, b = u+4*s, v = -326+s*65;
        p.face(rope,[[a,by,v],[b,by,v],[b,by+75,v],[a,by+75,v]]);
      }
    }
  }

  // Hoe propped against the rail, blade resting on the headland.
  p.loft(pine,rect(-343,23,-152,12,12),rect(-440,152,-137,12,12),pine);
  p.box(0x62707a,-343,28,-152,22,13,54);
}

function scarecrow(p,x,z) {
  if (HI) return strawman(p,x,z);
  p.box(oak,x,127,z,14,214,14);
  p.box(pine,x,209,z,220,11,11);
  p.loft(lapis,rect(x,145,z,93,55),rect(x,226,z,65,46),0x4984bf);
  p.box(0xe63723,x,224,z,75,17,54);
  p.face(0xff552d,[[x-34,228,z+28],[x-24,185,z+31],[x+5,217,z+28]]);
  p.loft(0xffda94,ring(x,231,z+5,34,8),ring(x,278,z+5,39,8));
  for (const s of sides) {
    const u = x+s*13;
    p.face(oak,[[u-4,245,z+40],[u+4,245,z+40],[u+4,254,z+40],[u-4,254,z+40]]);
  }
  const brim = ring(x,269,z-5,63,9).map(([u,y,v]) => [u,y+.23*(v-z),v]);
  p.loft(0xc07d26,brim,ring(x,281,z,35,9));
  p.loft(0x82391e,ring(x,281,z,35,9),ring(x,288,z,33,9));
}

// Morph the actual surfaces into soft white caps. Opaque throughout, so
// adjacent roofs and furrows never fight for depth during the thaw.
function surfaces(rows,x,z,winter,far=false) {
  const p = new Part(); p.plain = true;   // 雪の姿と、面の数をそろえるため
  const top = c => winter ? snow : c, edge = c => winter ? ice : c;
  const pitch = 492/rows;
  if (HI) mounds(p,rows,winter,top,far); else for (let i=0; i<rows; i++) {
    const v = -124+pitch*(i+.5);
    const shoulder = rect(-32,winter ? 39 : 36,v,737,pitch*.65);
    p.loft(i%2 ? 0x603a23 : 0x694129,rect(-32,20,v,747,pitch*.88),shoulder);
    p.loft(edge(0x71422b),shoulder,
      rect(-32,winter ? 54 : 42,v,720,pitch*(winter ? .49 : .42)),
      top(i%2 ? 0x825233 : 0x74452b));
  }
  if (!HI) p.face(top(0x986c45),rect(0,winter ? 31 : 23,-290,890,316));
  // Irrigation channel down the right side, frozen over in winter.
  const bank = rect(381,35,118,73,534);
  p.loft(0x66432b,rect(381,20,118,82,543),bank);
  p.loft(winter ? ice : 0x765033,bank,rect(381,winter ? 32 : 24,118,53,510),
    winter ? 0xc4e8f5 : 0x3295af);
  if (HI) {   /* 冬も同じ数の面を置く（雪景色へは頂点ごとに変形するため） */   /* 水路：流れる水と、岸の石と草 */
    const from=p.positions.length/3; const mix=(a,b,t)=>[16,8,0].reduce((v,q)=>v|(Math.round(((a>>q)&255)*(1-t)+((b>>q)&255)*t)<<q),0);
    for (let i=0; i<48; i++) for (let j=0; j<6; j++) { const w=.5+.5*Math.sin(i*.55+2.2*Math.sin(j*1.3+i*.13)), e=Math.abs(j-2.5)/2.5; p.face(winter ? mix(ice,0xe2f4fb,w) : mix(mix(0x1f7496,0x4aa6c2,.25+.5*w),0x7a7a5c,e>.9 ? .35 : 0),rect(381+(j-2.5)*58/6,winter ? 34 : 26,118+(i-23.5)*516/48,58/6,516/48)); }
    (p.kinds ||= []).push([from,p.positions.length/3,26]);
    for (let i=0; i<26; i++) { const s=i%2 ? 1 : -1, z=118-248+i*19.6, r=6+4*Math.abs(Math.sin(i*5.3)), X=381+s*(33+4*Math.sin(i*2.7)); p.loft([0x8f8a80,0xa39d90,0x7d786f][i%3],ring(X,26,z,r,7),ring(X,30+r*1.05,z,r*.55,7),winter ? snow : [0xa8a296,0xb8b1a3,0x938d82][i%3]); }
    for (let i=0; i<34; i++) { const s=i%2 ? 1 : -1, z=118-250+i*15, h=16+12*Math.abs(Math.sin(i*3.1)), X=381+s*(42+4*Math.sin(i*4.1)), l=7*Math.sin(i*1.7); for (const d of [-3,0,3]) { const q=[[X+d-1.8,32,z],[X+d+1.8,32,z],[X+d+l,34+h-2*Math.abs(d),z+d]]; p.face(winter ? 0xb9a878 : i%3 ? 0x5f9a3a : 0x7db34a,q); p.face(winter ? 0x9a8a5e : 0x4c8231,q.slice().reverse()); } }
  }
  for (const s of sides) {
    const slope = (y,w,d) => rect(-249+s*w/2,y,-300,w,d)
      .map(([u,h,v]) => [u,h-.74*Math.abs(u+249),v]);
    p.loft(edge(0x753027),slope(262,148,244),slope(winter ? 297 : 284,winter ? 155 : 152,252),
      top(s<0 ? 0xb8492c : 0xcf5434));
    {   /* 板ぶき：下の段から重ね、色と長さを一枚ずつ変える */
      const N=HI ? 8 : 5, M=HI ? 17 : 9, W=winter ? 155 : 152, up=(u,k) => [u,(winter ? 298 : 285)+k-.74*Math.abs(u+249)], rnd=(a,b) => { const v=Math.sin(a*127.1+b*311.7+s)*43758.5453; return v-Math.floor(v); };
      for (let k=0; k<N; k++) for (let j=0; j<M; j++) {
        const a=W*(1-k/N)+1+3*rnd(k,j), b=W*(1-(k+1.25)/N), z0=-300-126+(j+(k%2)*.5)*252/M, z1=Math.min(-174,z0+252/M-1.3), za=Math.max(-426,z0), u0=-249+s*a, u1=-249+s*Math.max(4,b);
        const A=[...up(u0,6.5),z1], B=[...up(u1,2.2),z1], C=[...up(u1,2.2),za], D=[...up(u0,6.5),za], lo=v=>[v[0],v[1]-6,v[2]], c=top([0xb8462a,0xc75333,0xa83d25,0xd2603c,0xbd4a2d][Math.floor(5*rnd(j,k+9))]), q=s>0 ? [A,B,C,D].reverse() : [A,B,C,D], q2=[D,A,lo(A),lo(D)];
        const nrm=([p0,p1,p2])=>(p1[2]-p0[2])*(p2[0]-p0[0])-(p1[0]-p0[0])*(p2[2]-p0[2]); p.face(c,nrm(q)>0 ? q : q.slice().reverse()); const e=s>0 ? q2 : q2.slice().reverse(); p.face(winter ? 0xcfe0ec : 0x6f2a1a,e); p.face(winter ? 0xcfe0ec : 0x6f2a1a,[B,A,lo(A),lo(B)]);
      }
    }
  }
  p.box(top(0x923526),-249,winter ? 296 : 284,-300,26,18,259);
  p.loft(edge(0xc1a04e),rect(202,winter ? 167 : 165,-326,winter ? 136 : 120,winter ? 128 : 112),
    rect(202,winter ? 188 : 166.4,-326,winter ? 129 : 118,winter ? 121 : 110),top(0xe8b359));
  if (HI) p.loft(winter ? snow : 0xd9a244,ring(x,316,z-4,winter ? 34 : 20,9),ring(x,winter ? 334 : 319,z-4,winter ? 22 : 12,9),winter ? snow : 0xe6b75a);
  else p.loft(top(straw),ring(x,288,z,33,9),ring(x,winter ? 313 : 300,z,25,9),top(0xffcd67));
  return p;
}

// Identical topology in all three poses. Each tuft has a folded ear
// and three leaves which spread apart as the first shoots come up.
function field(rows,season,far=false) {
  const p = new Part(), spring = season===0, ripe = season===2;
  if (HI) { cropField(p,rows,season,far); return p; }
  const pitch = 492/rows;
  for (let i=0; i<rows; i++) {
    const cut = ripe && i>=Math.ceil(rows/2);
    for (let j=0; j<11; j++) {
      const a = i*31+j*17, x = -362+j*66+4*sin(a), z = -124+pitch*(i+.5)+5*cos(a*3);
      const h = (cut ? 28 : spring ? 45 : 140)*(1+.11*sin(a*5));
      const r = cut ? 11 : spring ? 9 : 28;
      const y = h*(cut ? .93 : .66);
      const tip = ripe ? (j%3 ? 0xffd44b : 0xffe580) :
        spring ? 0xbafa4a : (j%3 ? 0x7ebf37 : 0x96ce3f);
      const stem = ripe ? (cut ? 0xc08b3d : 0xd99420) : spring ? 0x529e23 : 0x247932;
      const head = ring(x+4*sin(a),y,z,r,3,a);
      p.loft(stem,head.slice().reverse(),[[x,-4,z]]);
      p.loft(tip,head,[[x+r*.31,h,z+5*cos(a)]]);
      for (let k=0; k<3; k++) {
        const angle = a+k*2*PI/3, u = sin(angle), v = cos(angle);
        const w = cut ? 8 : spring ? 13 : 27;
        p.face(k===0 ? tip : k===1 ? stem : ripe ? 0xf9b433 : 0x6fb02b,
          [[x,-3,z],[x+(u-v)*w,h*.53,z+(v+u)*w],
           [x+u*w*1.8,h*(.68+k*.1),z+v*w*1.8]]);
      }
    }
  }
  return p;
}

function crops(rows,far=false) {
  const summer = field(rows,1,far);
  // A travelling wave = two fixed bend profiles in quadrature. Root
  // vertices stay put and only two scalar weights change with the wind.
  function wave(phase) {
    const positions = summer.positions.slice();
    for (let i=0; i<positions.length; i+=3) {
      const bend = Math.max(0,positions[i+1]/140)**2;
      const a = phase+.009*positions[i]+.005*positions[i+2];
      positions[i] += bend*16*sin(a);
      positions[i+2] += bend*6*cos(a);
    }
    return {positions};
  }
  return summer.geometry(field(rows,0,far),field(rows,2,far),wave(0),wave(PI/2));
}

function harvest() {
  const p = new Part(), tucked = {positions:[]};
  // Each prop shrinks to its own footprint so it never slides across a row.
  function anchor(x,y,z) {
    while (tucked.positions.length<p.positions.length) tucked.positions.push(x,y,z);
  }
  // Paired sheaves lean into one another above a dark twine binding.
  for (const [x,z] of [[-165,234],[25,306],[242,267]]) {
    if (HI) { sheafPair(p,x,z); anchor(x,34,z); continue; }
    for (const s of sides) {
      const section = (y,r,dx) => ring(x+dx*s,y,z+s*11,r,5,s*.35);
      const waist = section(111,20,19), tie = section(125,19,17);
      p.loft(s<0 ? 0xdb9028 : 0xf2b835,section(30,42,43),waist);
      p.loft(oak,waist,tie);
      p.loft(0xffc04a,tie,section(s<0 ? 157 : 167,26,14),0xffe390);
    }
    anchor(x,34,z);
  }
  // Pumpkins on the headland, with short, bent green stalks.
  for (const [x,z,r,c] of [[-355,322,47,0xe86012],[-291,363,36,0xff9416],[-262,310,29,0xf97911]]) {
    if (HI) { gourd(p,x,z,r,x); anchor(x,32,z); continue; }
    const belly = ring(x,36+r*.64,z,r,6);
    p.loft(c,ring(x,28,z,r*.55,6),belly);
    p.loft(c,belly,ring(x,36+r*1.38,z,r*.53,6),0xe16413);
    p.loft(0x66712b,rect(x,35+r*1.38,z,10,10),rect(x+6,51+r*1.38,z,8,8),0x969040);
    anchor(x,32,z);
  }
  for (const [x,z] of [[-44,-238],[4,-341]]) {
    if (HI) { fruitBasket(p,x,z,x); anchor(x,23,z); continue; }
    const rim = ring(x,78,z,52,6);
    p.loft(0xb86c2b,ring(x,22,z,38,6),rim);
    p.loft(pine,rim,ring(x,89,z,54,6),oak);
    for (const s of sides) {
      p.loft(s>0 ? 0xd73617 : 0xffae1d,ring(x+s*19,88,z,25,5),[[x+s*17,119,z+6]]);
    }
    anchor(x,23,z);
  }
  return p.geometry(tucked);
}

function bird() {
  const p = new Part();
  if (HI) { crow(p); return p.geometry(); }
  const body = ring(0,13,0,15,5);
  p.loft(0x363343,body.slice().reverse(),[[0,0,0]]);
  p.loft(0x615059,body,[[0,27,3]]);
  p.loft(0x292630,ring(0,17,12,11,5),[[0,35,15]]);
  p.face(0xf4ab37,[[-6,24,17],[0,19,32],[6,24,17]]);
  p.face(0x272534,[[-8,16,-7],[9,16,-7],[0,25,-32]]);
  return p.geometry();
}

function sleeve() {
  const p = new Part();
  if (HI) { ragSleeve(p); return p.geometry(); }
  p.loft(0x397fc3,rect(32,-22,0,66,40),rect(32,13,0,66,32),0x4c96d6);
  p.face(0x285597,[[48,-20,21],[68,-39,23],[65,1,20]]);
  return p.geometry();
}

function glints() {
  const p = new Part();
  for (const z of [-80,27,62,180,295]) {
    const x = 9*sin(z);
    p.face(0xc2ffff,[[x-5,0,z],[x,0,z+28],[x+5,0,z],[x,0,z-37]]);
  }
  return p.geometry();
}

const birds = bird(), cuff = sleeve(), light = glints(), produce = harvest();
const layouts = [
  {rows:6, x:208, z:112}, {rows:5, x:128, z:87},
  {rows:7, x:262, z:61},  {rows:6, x:156, z:163},
];

// 季節で形が変わる面は自動では軽くできないので、離れて見るときの形を添える（js/lod.js が差し替える）
function distant(near,far) { near.userData.far = far; far.userData.lodOf = near; return near; }

function model(variant) {
  const {rows,x,z} = layouts[variant];
  if (!fields.has(rows)) fields.set(rows,HI ? distant(crops(rows),crops(rows,true)) : crops(rows));
  const body = new Part();
  yard(body);
  scarecrow(body,x,z);
  if (HI) soil(body,rows);
  return {
    body:body.geometry(), surface:HI ? distant(...[false,true].map(far => surfaces(rows,x,z,false,far).geometry(surfaces(rows,x,z,true,far))))
      : surfaces(rows,x,z,false).geometry(surfaces(rows,x,z,true)),
    field:fields.get(rows),
  };
}

export function createFarm2(variant = 0) {
  variant &= 3;
  if (!cache.has(variant)) cache.set(variant,model(variant));
  const {body,surface,field} = cache.get(variant), {x,z} = layouts[variant];
  const group = new THREE.Group(), root = new THREE.Group();
  group.name = 'farm';
  root.scale.set(variant%2 ? -.001 : .001,.001,.001);
  group.add(root);
  function add(geo,mat=matte) {
    const mesh = new THREE.Mesh(geo,mat);
    mesh.castShadow = mesh.receiveShadow = mat!==sparkle;
    root.add(mesh);
    return mesh;
  }
  add(body);
  const caps = add(surface,ground), grain = add(field,leaves), stooks = add(produce);
  const sleeves = sides.map(s => {
    const mesh = add(cuff);
    mesh.position.set(x+28*s,209,z);
    mesh.scale.x = s;
    return mesh;
  });
  const flock = [[-63,381,.8],[97,398,-1.5],[185,-176,2.6]].map(([x,z,angle]) => {
    const mesh = add(birds,leaves);
    mesh.position.set(x,24,z);
    mesh.rotation.set(0,angle,0,'YXZ');
    return mesh;
  });
  const shine = add(light,sparkle);
  shine.position.set(381,26,0);

  // Retarget from the displayed mix, including during an unfinished thaw.
  const mix = [1,0,0,0], from = mix.slice();
  let target = 0, elapsed = 3, last = null;
  function pose() {
    const spring = mix[0], summer = mix[1], autumn = mix[2], winter = mix[3];
    caps.morphTargetInfluences[0] = winter;
    group.userData.height = .3+.013*winter;
    // Keep the current crop colour as it sinks under the snow.
    const growth = spring+summer+autumn;
    grain.morphTargetInfluences[0] = growth ? spring/growth : 0;
    grain.morphTargetInfluences[1] = growth ? autumn/growth : 0;
    grain.scale.y = growth;
    grain.position.y = 40-12*winter;
    grain.visible = winter<1;
    stooks.visible = autumn>0;
    stooks.morphTargetInfluences[0] = 1-autumn;
    shine.visible = summer>0;
    shine.position.y = 26+8*winter;
    if (!shine.visible) {
      shine.position.z = 0;
      shine.scale.x = 0;
    }
    for (let i=0; i<flock.length; i++) {
      flock[i].visible = spring>0;
      flock[i].scale.setScalar(spring);
      if (!spring) flock[i].rotation.x = 0;
    }
  }
  group.userData.setSeason = (season,instant=false) => {
    if (!instant && target===season) return;
    target = season;
    elapsed = instant ? 3 : 0;
    for (let i=0; i<4; i++) {
      from[i] = mix[i];
      if (instant) mix[i] = i===target ? 1 : 0;
    }
    if (instant) {
      pose();
      motion(last ?? 0,0);
    }
  };
  function motion(t,life) {
    const phase = 1.7*group.position.x+2.3*group.position.z+variant;
    const wind = t*2.7+phase, gust = .73+.2*sin(1.3*t+phase)+.07*life;
    const sway = gust*(mix[0]*.16+mix[1]+mix[2]*.6);
    grain.morphTargetInfluences[2] = sway*sin(wind);
    grain.morphTargetInfluences[3] = sway*cos(wind);
    sleeves[0].rotation.z = .1+.12*gust*sin(wind*2);
    sleeves[1].rotation.z = -.1+.13*gust*cos(wind*2+.6);
    if (shine.visible) {
      shine.position.z = 21*sin(wind*.6);
      shine.scale.x = mix[1]*(.69+.31*sin(wind*1.6));
    }
    if (mix[0]>0) for (let i=0; i<flock.length; i++) {
      const a = t*(5+i)+phase+i*3;
      flock[i].rotation.x = .67*Math.max(0,sin(a))**3;
    }
  }
  group.userData.animate = (t,life=0) => {
    if (elapsed<3) {
      elapsed = Math.min(3,elapsed+Math.max(0,t-(last ?? t)));
      const u = elapsed/3, k = u*u*(3-2*u);
      for (let i=0; i<4; i++) mix[i] = (1-k)*from[i]+(i===target ? k : 0);
      pose();
    }
    last = t;
    motion(t,life);
  };
  pose();
  return group;
}
