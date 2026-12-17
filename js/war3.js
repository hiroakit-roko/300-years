// 300 years • defence miniatures. +Z faces the target. One tile = 1000 model units.
import * as THREE from 'three';

export const WAR3 = {
  hero:{name:'主人公'}, warrior:{name:'戦士'}, spearman:{name:'槍兵'}, knight:{name:'騎士'},
  musketeer:{name:'銃兵'}, rifleman:{name:'小銃兵'}, tank:{name:'戦車'}, mech:{name:'機動兵'},
  archer:{name:'弓兵'}, swordsman:{name:'剣士'}, crossbow:{name:'弩兵'}, cannon:{name:'野戦砲'},
  medic:{name:'衛生兵'}, artillery:{name:'榴弾砲'}, skydrone:{name:'戦闘ドローン'}, missile:{name:'ミサイル発射車'},
  wolf:{name:'狼'}, raider:{name:'蛮族'}, raider_spear:{name:'襲撃兵'}, horseman:{name:'騎馬賊'},
  ram:{name:'破城槌'}, brigand:{name:'山賊'}, rebel:{name:'武装兵'}, armored:{name:'装甲車'},
  drone:{name:'ドローン'}, warmech:{name:'機動兵器'},
  watchtower:{name:'見張り台'}, stonetower:{name:'石の塔'}, cannontower:{name:'砲台'},
  turret:{name:'機銃塔'}, lasertower:{name:'レーザー塔'}, palisade:{name:'柵'}, stonewall:{name:'城壁'},
  arrow:{name:'矢'}, bolt:{name:'弩矢'}, ball:{name:'砲弾'}, bullet:{name:'銃弾'},
  laser:{name:'レーザー'}, rocket:{name:'ロケット弾'}, rubble:{name:'瓦礫'},
  banner:{name:'旗'}, warn:{name:'予告の旗'}, camp:{name:'野営地'},
};

const {sin,cos,PI} = Math, tau = 2*PI, sides = [-1,1];
const ink=0x191d29, coal=0x383540, soot=0x605661, iron=0x48566a, steel=0x91a8b9, silver=0xd9e6e9;
const red=0xe23732, wine=0x892338, blue=0x2465cb, navy=0x233d6c, ice=0x97d8fb, cyan=0x52f6ff;
const oak=0x603a29, wood=0x9f5931, honey=0xd69a55, bone=0xffdfad, bronze=0xbb7639;
const white=0xfff5dd, gold=0xf4b842, tan=0xc68252, skin=0xefac79, orange=0xff6921;
const leather=0x432e28, teal=0x168f87, green=0x0ca366, khaki=0x687357;
const cloth = new THREE.MeshStandardMaterial({vertexColors:true,roughness:.84,metalness:.03});
const metal = new THREE.MeshStandardMaterial({vertexColors:true,roughness:.48,metalness:.38});
const light = new THREE.MeshBasicMaterial({vertexColors:true});
const cache = new Map();

// Bake the cross sections into a single buffer for each independently moving piece.
// Caps can be omitted where a cuff, joint or another section covers the opening.
class Part {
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

  // A clipped-corner plan with a sloping shoulder.
  plate(c,x,y,z,w,h,d,b=0.2) {
    this.loft(c,[[-.5,.94],[.22,1],[.5,.84]].map(([v,k])=>
      [[b-1,1],[1-b,1],[1,1-b],[1,b-1],[1-b,-1],[b-1,-1],[-1,b-1],[-1,1-b]]
        .map(([i,j])=>[x+i*w*.5*k,y+v*h,z+j*d*.5*k])));
  }

  box(c,x,y,z,w,h,d,rx=0,ry=0,rz=0) {
    const rot = new THREE.Euler(rx,ry,rz), v = new THREE.Vector3();
    this.loft(c,sides.map(s => [[1,1],[1,-1],[-1,-1],[-1,1]].map(([i,j]) => {
      v.set(i*w/2,s*h/2,j*d/2).applyEuler(rot);
      return [x+v.x,y+v.y,z+v.z];
    })));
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

  // Small painted details on a forward-facing surface.
  patch(c,x,y,z,w,h) {
    this.face(c,[x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z]);
  }

  diamond(c,x,y,z,w,h) {
    this.face(c,[x,y-h/2,z],[x+w/2,y,z],[x,y+h/2,z],[x-w/2,y,z]);
  }

  finish() {
    if(!this.positions.length) return null;
    const g=new THREE.BufferGeometry(), p=new THREE.Float32BufferAttribute(this.positions,3);
    g.setAttribute('position',p);
    g.computeVertexNormals();
    g.computeBoundingBox();
    g.computeBoundingSphere();
    const {min,max}=g.boundingBox, norm=g.attributes.normal;
    for(let i=0;i<p.count;i++) {
      const h=(p.getY(i)-min.y)/(max.y-min.y || 1);
      const shade=.81+.23*h+.11*norm.getY(i)+.035*norm.getX(i);
      for(let j=0;j<3;j++) this.colors[3*i+j]*=shade;
    }
    g.setAttribute('color',new THREE.Float32BufferAttribute(this.colors,3));
    return g;
  }
}

// Rings normal to the axle (+X) and bore (+Z), respectively.
function axle(x,y,z,r,n) {
  return Array.from({length:n},(_,i) => {
    const a = tau*i/n;
    return [x,y+r*cos(a),z+r*sin(a)];
  });
}

function bore(x,y,z,r,n) {
  return Array.from({length:n},(_,i) => {
    const a = tau*(i+.5)/n;
    return [x+r*cos(a),y+r*sin(a),z];
  });
}

const builders = {
  wolf:beast,horseman:beast,ram,tank:vehicle,armored:vehicle,missile:vehicle,
  mech:walker,warmech:walker,drone,skydrone:drone,cannon:fieldGun,artillery:fieldGun,
  watchtower:tower,stonetower:tower,cannontower:tower,turret:tower,lasertower:tower,
  palisade:wall,stonewall:wall,arrow:shot,bolt:shot,ball:shot,bullet:shot,laser:shot,rocket:shot,
  banner:prop,warn:prop,camp:prop,rubble:prop
};

function build(id) {
  const joints=[];
  function part(name,x=0,y=0,z=0,parent='root',material=cloth) {
    const shape=new Part();
    joints.push({name,x,y,z,parent,material,shape});
    return shape;
  }
  const make=builders[id] || infantry;
  const bind=make(part,id);
  return {bind,shadow:make!==shot,joints:joints.map(({shape,...joint})=>({...joint,geo:shape.finish()}))};
}

export function createWar3(id) {
  if(typeof id!=='string' || !Object.hasOwn(WAR3,id)) return null;
  if(!cache.has(id)) cache.set(id,build(id));
  const {joints,bind,shadow}=cache.get(id);
  const group=new THREE.Group(), root=new THREE.Group(), rig={root};
  root.scale.setScalar(.001);
  group.add(root);
  for(const {name,x,y,z,parent,material,geo} of joints) {
    const node=geo ? new THREE.Mesh(geo,material) : new THREE.Group();
    node.name=name;
    node.position.set(x,y,z);
    node.castShadow=!!geo && shadow && material!==light;
    rig[parent].add(node);
    rig[name]=node;
  }
  bind?.(rig,group.userData);
  return group;
}

// A short delivery and a longer recovery over a 0.6 second cycle.
function strike(t) {
  const u=(t/.6)%1;
  return .5-.5*cos(tau*(u<.32 ? u/.64 : .5+(u-.32)/1.36));
}

// The feet stand on y=0. Hip, knee, ankle and shoulder heights are 78, 42, 10 and 126.
function legs(part,pants,boots,trim) {
  for(const s of sides) {
    const name=s<0?'left':'right';
    const thigh=part(name,s*12,78,-s*4);
    thigh.profile(pants,0,0,6,[[-40,7,8,2],[-14,11,12,1],[4,11,11]],'start');
    const shin=part(name+'Knee',0,-36,2,name,boots===steel?metal:cloth);
    shin.profile([boots,boots,trim,boots],0,0,5,
      [[-35,7,7,-2],[-17,9,10,-3],[-10,10,10,-2],[-6,10,11,-1],[3,8,9]],'end');
    shin.profile([ink,boots],0,0,6,[[-42,10,15,3],[-38,10,15,3],[-31,8,10,0]]);
  }
}

function gait(r,t,walk,rate=12) {
  const step=walk?sin(t*rate):0, lift=walk?cos(t*rate):0;
  const l=Math.max(0,lift), h=Math.max(0,-lift);
  r.left.rotation.x=-.46*step-.32*l;
  r.right.rotation.x=.46*step-.32*h;
  r.leftKnee.rotation.x=.73*l;
  r.rightKnee.rotation.x=.73*h;
  return step;
}

function cape(p,c,length,depth) {
  // Fold the hem back along the shoulders, with a central ridge and a gold clasp.
  const fold=(y,w,z)=>[[-w,y,z+9],[-w*.54,y,z-2],[0,y+3,z+3],[w*.54,y,z-2],[w,y,z+9]];
  const a=fold(49,25,-16), b=fold(49-length,35,-depth);
  for(let i=0;i<4;i++) {
    p.face(i%2?c:navy,a[i],a[i+1],b[i+1],b[i]);
    p.face(c,b[i],b[i+1],a[i+1],a[i]);
  }
  p.diamond(gold,-16,45,11,9,12);
}

function strap(p,c,s=1) {
  const path=[[-17,51,10],[-9,41,16],[10,19,14],[15,11,10]];
  for(let i=0;i<3;i++) {
    const [a,b,d]=path[i], [e,f,g]=path[i+1];
    p.face(c,aPoint(a,b,d,-4),aPoint(e,f,g,-4),aPoint(e,f,g,4),aPoint(a,b,d,4));
  }
  function aPoint(x,y,z,offset) {return [s*x+offset,y,z];}
}

function headwear(p,id,face,mark) {
  const hero=id==='hero', wild=id==='warrior'||id==='archer', knight=id==='knight';
  const bandit=id==='brigand', foe=id.startsWith('raider');
  const hair=hero?0x392b31:wild?leather:ink;
  p.profile(knight?iron:face,0,1,7,[[0,7,8,3],[6,11,11,2],[16,12,12],[23,9,9,-1]]);
  if(!knight) {
    for(const s of sides) {
      p.face(ink,[s*5-3,13,13],[s*5,10.5,13],[s*5+3,13,13]);
      p.face(oak,[s*5-4,14,13],[s*5+4,14,13],[s*5+s*4,16,12]);
    }
    p.beam(face,[0,10,11],[0,8,16],3,0);
  }
  if(hero||wild) {
    p.profile([hair,wild?blue:hair,hair],0,-1,7,[[14,14,14],[18,15,16],[22,14,15],[27,7,9,-3]]);
    p.profile(hair,0,-8,5,[[hero?6:-2,10,7],[19,14,9]],'start');
    if(hero) {
      for(const s of sides) {
        p.barrel([ink,ice],s*6,11,7,[[12,6.4,5.8],[15,6.5,6],[15.5,4.8,4]],'end');
        p.patch(ink,s*5,11,16,2,4);
        p.beam(hair,[s*2,25,6],[s*13,16,12],7,1);
      }
    } else {
      p.profile(leather,0,7,5,[[-6,0,0,3],[2,9,8],[7,10,7]],false);
      if(id==='archer') p.beam(white,[-11,18,-4],[-24,41,-19],6,0);
    }
  } else if(id==='musketeer') {
    tricorn(p,0,15,0);
    p.beam(white,[17,20,-2],[30,42,-15],6,1);
    p.diamond(gold,0,21,34,9,11);
  } else if(id==='medic'||bandit) {
    const c=bandit?ink:navy;
    p.profile([c,c,bandit?wine:blue,c],0,1,8,[[15,bandit?31:20,bandit?30:24],
      [18,bandit?31:20,bandit?30:24],[19,17],[23,17],[29,14]]);
    if(!bandit) p.diamond(gold,0,23,17,7,8);
    else p.profile(red,0,3,7,[[-4,14,14],[7,13,13]],false);
  } else if(knight) {
    p.profile([iron,steel,ink,steel,silver],0,1,8,
      [[-2,14],[4,17,18],[11,17,20],[14,17,19],[23,16],[29,9]],true);
    p.diamond(gold,0,10,20,5,24);
    for(const s of sides) for(let i=0;i<3;i++) p.patch(iron,s*(4+i*2),6,18-i,1,5);
  } else {
    const ancient=id==='spearman', modern=id==='rebel'||id==='rifleman';
    const c=foe||id==='rebel'?coal:ancient?bronze:modern?khaki:steel;
    const rim=id==='crossbow'?25:18;
    p.profile([foe?wine:ancient?gold:iron,c,c,c],0,0,7,[[14,rim],[18,rim],[19,16],[26,13],[30,5]]);
    for(const s of sides) p.beam(modern?mark:c,[s*13,17,0],[s*12,modern?9:1,4],6,4);
    if(foe) {
      for(const s of sides) p.beam(bone,[s*12,21,-3],[s*26,37,-9],7,0);
    } else if(!modern && id!=='crossbow') p.diamond(gold,0,12,16,5,19);
  }
  if(knight||id==='spearman'||id==='swordsman') {
    p.barrel(blue,0,31,5,[[-32,0,0,-14],[-16,6,10],[4,6,10,2],[15,3,6,-2]]);
  }
}

function tricorn(p,x,y,z) {
  p.profile(navy,x,z,7,[[y,17],[y+14,14]],'end');
  const ring=(h,r)=>[[0,1],[.89,.25],[1,-.65],[0,-.67],[-1,-.65],[-.89,.25]]
    .reverse().map(([a,b])=>[x+r*a,y+h,z+r*b]);
  p.loft([navy,gold,navy],[ring(0,20),ring(8,34),ring(10,34),ring(8,19)]);
}

function shield(p,wild,foe,kite) {
  const rim=wild?oak:foe?iron:gold, field=wild?honey:foe?coal:blue;
  const points=kite?[[0,-56],[35,-8],[36,31],[0,44],[-36,31],[-35,-8]]:null;
  const ring=(z,r)=>kite?points.map(([x,y])=>[x*r,y*r,z]):bore(0,0,z,39*r,10);
  p.loft([rim,rim,field],[ring(4,.94),ring(11,1),ring(14,.89),ring(18,.38)]);
  p.barrel([rim,silver],0,0,7,[[17,13],[21,10],[25,4]],'end');
  for(const s of sides) {
    const c=foe?red:wild?blue:white;
    p.face(c,[-8,s*12,19],[8,s*12,19],[0,s*34,16]);
    p.face(c,[0,s*34,16],[8,s*12,19],[-8,s*12,19]);
  }
}

function sword(p,length) {
  p.profile([gold,leather],0,0,5,[[-19,6],[-13,5],[13,4]]);
  p.beam(gold,[-20,10,0],[20,10,0],5,5);
  const edge=(y,w)=>[[w,y,0],[0,y,-4],[-w,y,0],[0,y,4]];
  p.loft((k,i)=>i%2?white:steel,[edge(12,9),edge(length-21,6),[[0,length,0]]],false);
}

function quiver(p) {
  p.beam(oak,[-16,-4,-21],[21,56,-33],11,15,6);
  p.beam(honey,[18,51,-32],[23,58,-34],16,16,6,false);
  for(let i=-1;i<=1;i++) {
    const x=45+i*7,y=81-i*5;
    p.beam(wood,[21+i*6,53,-33],[x,y,-43],2,2,3,false);
    p.beam(i?white:blue,[x-4,y-6,-41],[x+4,y+6,-45],4,3,3);
  }
}

function bows(part,p,hunter) {
  const string=part('string',0,0,-24,'grip');
  for(const s of sides) {
    const mid=hunter?[44*s,35*s,-6]:[53*s,0,-3];
    const end=hunter?[71*s,57*s,-24]:[82*s,0,-24];
    p.beam(hunter?oak:iron,[0,0,0],mid,6,5,5,false);
    p.beam(hunter?honey:steel,mid,end,5,2,5,'end');
    string.beam(bone,[end[0],end[1],0],[0,0,-40],1.1,1,3,false);
  }
  if(!hunter) {
    p.barrel([oak,wood,iron],0,-6,5,[[-96,9,11,-5],[-70,8,8],[-14,7,7],[11,6,5]]);
    p.beam(gold,[0,-10,-59],[0,4,-59],6);
  }
  const arrow=part('nock',0,4,0,'grip');
  const length=hunter?144:108;
  arrow.beam(honey,[0,0,0],[0,0,length-15],2.3,2.3,4,false);
  arrow.beam(silver,[0,0,length-15],[0,0,length],6,0);
}

function firearm(part,p,id) {
  const rocket=id==='rebel', long=id==='musketeer', length=rocket?98:long?135:97;
  p.beam(oak,[0,-10,1],[0,10,4],5);
  if(rocket) {
    p.barrel([red,iron,khaki,ink,red,wine,red],0,17,7,
      [[-81,17],[-68,14],[-36,14],[59,13],[63,14],[70,13],[80,17],[98,0]]);
    p.beam(iron,[-5,14,38],[-5,-4,38],5);
  } else {
    p.barrel(long?wood:ink,0,6,5,[[-38,7,11,-5],[-12,5,6],[4,7,8],[long?88:55,5,6]]);
    p.barrel([iron,steel,ink,long?gold:iron,ink],0,12,6,
      [[-8,5],[32,5],[length-14,4],[length-10,5],[length,5],[length,3]]);
    if(long) {
      p.beam(gold,[5,8,6],[9,17,2],3);
      p.beam(silver,[0,5,82],[0,14,82],6);
    } else {
      p.beam(coal,[0,5,19],[0,-17,24],8,6);
      p.barrel(iron,0,20,5,[[1,4],[24,4]]);
      p.beam(ink,[0,9,13],[0,20,13],4);
    }
  }
  const flash=part('flash',0,rocket?17:12,length,'grip',light);
  flash.barrel([white,gold],0,0,5,[[0,4],[7,14],[34,0]]);
}

function cross(p,x,y,z,w) {
  p.patch(green,x,y,z,w,w/3);
  p.patch(green,x,y,z,w/3,w);
}

function kit(p,bag) {
  p.beam(wood,[0,-50,0],[0,130,0],3.5);
  p.beam(gold,[0,128,0],[0,140,0],5,0);
  p.box(white,-34,103,0,68,48,4);
  cross(p,-34,103,2.2,38);
  p.box(green,-34,103,-2,38,12,2);
  p.box(green,-34,103,-2,12,38,2);
  bag.beam(oak,[0,0,0],[0,-12,0],6);
  bag.plate([wood,honey],0,-25,0,48,33,27);
  bag.patch(white,0,-26,14,26,23);
  cross(bag,0,-26,14.2,20);
}

// The hand is a target in shoulder space. Solve two equal bones with an outward
// elbow pole, so even a moving secondary grip stays registered to the stock.
const downAxis=new THREE.Vector3(0,-1,0);
function armSolver(upper,lower,hand,s) {
  const direction=new THREE.Vector3(), bend=new THREE.Vector3(), axis=new THREE.Vector3();
  function bone(node,from,to) {
    axis.subVectors(to,from);
    node.scale.y=axis.length()/33;
    node.quaternion.setFromUnitVectors(downAxis,axis.normalize());
  }
  return function solve() {
    direction.subVectors(hand.position,upper.position);
    const d=direction.length()*.5;
    direction.normalize();
    bend.set(.65*s,-1,-.68);
    bend.addScaledVector(direction,-bend.dot(direction)).normalize();
    lower.position.copy(upper.position).addScaledVector(direction,d)
      .addScaledVector(bend,Math.sqrt(Math.max(0,1089-d*d)));
    bone(upper,upper.position,lower.position);
    bone(lower,lower.position,hand.position);
  };
}

function infantry(part,id) {
  const hero=id==='hero', wild=id==='warrior'||id==='raider', foe=['raider','raider_spear','brigand','rebel'].includes(id);
  const knight=id==='knight', blade=id==='swordsman'||knight, spear=id.endsWith('spear')||id==='spearman';
  const hunter=id==='archer', bowman=id==='crossbow'||hunter, medic=id==='medic';
  const modern=id==='rifleman'||id==='rebel', melee=wild||blade||spear;
  const mark=foe?red:blue, face=foe||wild||hunter?tan:skin;
  const coat=hero||medic?white:knight?steel:wild||hunter?wood:foe?coal:modern?khaki:blue;
  const trim=foe?wine:hero?teal:medic?blue:gold;
  const sleeve=wild||hunter?face:blade?steel:coat;
  legs(part,wild||hunter?face:foe?coal:modern?khaki:navy,knight?steel:leather,knight?iron:oak);
  const p=part('body',0,78,0,'root',knight?metal:cloth);
  p.profile([coat,coat,leather,coat,coat,coat],0,0,7,
    [[hero||medic?-31:-12,24,18],[3,20,15],[9,18,14],[16,18,14],[40,24,16,1],[49,25,14],[54,12,10]]);
  p.patch(trim,0,12,14.2,10,6);
  p.profile(face,0,1,5,[[51,8],[61,8]],false);
  headwear(part('head',0,56,2,'body',knight?metal:cloth),id,face,mark);
  if(wild||hunter) {
    p.profile([oak,honey],0,0,7,[[35,26,18],[46,29,19],[53,15,13]],false);
    for(let i=-2;i<=2;i++) p.beam(i%2?honey:oak,[i*8,39,16-Math.abs(i)*2],[i*9,27+i%2*5,17-Math.abs(i)*2],5,0,4,false);
    p.profile(mark,0,0,6,[[8,20,16],[15,20,16]],false);
    if(hunter) quiver(p);
    else p.beam(bone,[-21,45,9],[17,23,12],4);
  } else if(blade||spear) {
    const armor=knight?steel:foe?iron:spear?bronze:iron;
    p.profile([armor,trim,armor],0,0,7,[[19,19,16],[25,21,17],[28,21,17],[46,25,18]],false);
    p.diamond(white,0,36,17,13,18);
    if(knight) cape(p,blue,80,40);
    else if(id==='swordsman') cape(p,blue,61,32);
  } else if(hero) {
    scientistGear(part,p);
  } else {
    strap(p,id==='musketeer'?white:oak);
    p.profile(mark,0,0,6,[[49,16,14],[56,13,12]],false);
    if(id==='brigand') cape(p,coal,73,44);
    if(id==='musketeer') {
      strap(p,white,-1);
      p.beam(white,[-9,50,-12],[10,50,-12],7);
    }
    if(modern) {
      p.plate(foe?oak:navy,0,31,-21,35,43,23);
      p.profile([iron,mark],0,0,6,[[20,22,18],[36,25,20],[42,25,19]],false);
      for(const s of sides) p.box(foe?leather:khaki,9*s,25,17,14,14,8);
    }
    if(id==='crossbow') {
      p.profile([gold,blue,gold],0,-32,6,[[-47,31,14],[-37,41,19],[48,41,19],[55,32,15]]);
      p.beam(gold,[0,-38,-49],[0,51,-49],4);
    }
  }
  for(const s of sides) {
    const left=s<0, name=left?'L':'R';
    const upper=part('arm'+name,24*s,46,0,'body',blade?metal:cloth);
    upper.profile([sleeve,blade?iron:sleeve,blade?silver:sleeve],0,0,5,
      [[-36,7],[-13,blade?12:10],[-3,blade?14:10],[6,7]],'end');
    const lower=part('wrist'+name,0,0,0,'body',blade?metal:cloth);
    lower.profile([trim,blade?steel:wild||hunter?oak:sleeve,sleeve],0,0,5,
      [[-29,6],[-24,7],[-11,8.5],[3,7]],'end');
    const hand=part(left?'off':'grip',0,0,0,'body',melee&&!left&&!wild?metal:cloth);
    hand.profile(blade?iron:modern?leather:face,0,0,5,[[-8,5],[-2,8,8],[7,6,6]]);
    if(left) {
      if(melee) shield(hand,wild,foe,blade);
      if(medic) kit(hand,part('bag',0,0,0,'grip'));
    } else if(wild) {
      hand.profile([oak,wood,mark,foe?iron:oak],0,0,6,
        [[-18,5],[25,6],[44,15,13,0,4],[52,16,14,0,5],[67,11,11,0,7]]);
      if(foe) for(const j of sides) hand.beam(steel,[6+j*10,58,0],[7+j*26,63,0],6,0);
    } else if(spear) {
      hand.barrel([oak,leather,wood,trim,silver,silver],0,0,5,
        [[-81,4],[-10,4],[11,4],[121,4],[131,6],[140,10,5],[170,0]]);
    } else if(blade) sword(hand,knight?94:109);
    else if(bowman) bows(part,hand,hunter);
    else if(!hero&&!medic) firearm(part,hand,id);
  }
  return (r,data)=>{
    const left=armSolver(r.armL,r.wristL,r.off,-1), right=armSolver(r.armR,r.wristR,r.grip,1);
    const hand=r.grip, off=r.off;
    if(hero) heroPoses(r,data);
    data.animate=(t,state)=>{
      const walk=gait(r,t,state==='walk'), breath=sin(3.8*t), attack=state==='attack';
      const hit=attack?strike(t):0, kick=hit**5;
      r.body.position.set(0,78+1.35*breath-3*walk*walk,spear?12*hit:0);
      r.body.rotation.set(.028*breath+(melee?.16*hit:-.09*kick),-.12*walk-(blade?.31*hit:0),.025*walk);
      r.head.rotation.set(-.018*breath,.1*walk+.08*sin(2*t),0);
      if(hero) scientistPose(r,t,state,walk,breath);
      else if(melee) {
        off.position.set(-42,18+2*breath,24+7*walk+4*hit);
        off.rotation.set(-.07,.08+.14*hit,-.08*walk);
        hand.position.set(spear?43:46,19+5*hit+breath,31-8*walk+(spear?29:15)*hit);
        hand.rotation.set((spear?-.63+.57*hit:-.12+1.51*hit)+.09*walk+.03*breath,0,
          spear?-.04:(knight?-.19:-.31)+.51*hit);
      } else if(medic) {
        off.position.set(-48,-5+breath,30+6*walk);
        off.rotation.z=.04*walk;
        hand.position.set(53,-8+41*hit,14+29*hit-14*walk);
        hand.rotation.x=.16*walk;
      } else if(bowman) {
        const draw=hunter && attack?1-strike(t+.192):0;
        hand.position.set(hunter?1:7,attack?46:36,58-10*kick-4*walk);
        hand.rotation.x=attack?-.05-.08*kick:.11+.06*walk;
        r.string.scale.z=hunter?.2+.8*draw:1-.88*kick;
        r.nock.position.z=-24-40*r.string.scale.z;
        r.nock.visible=hunter?(!attack||draw>.06):kick<.65;
        off.position.set(hunter?-5:0,hunter?1:-10,hunter?r.nock.position.z:0)
          .applyQuaternion(hand.quaternion).add(hand.position);
        r.body.rotation.y-=.18*draw;
      } else {
        hand.position.set(id==='rebel'?30:18,attack?38:29,21-9*kick-4*walk);
        hand.rotation.x=(attack?-.04-.22*kick:.4+.07*walk)+.025*breath;
        off.position.set(-6,0,id==='rebel'?36:39).applyQuaternion(hand.quaternion).add(hand.position);
        r.flash.visible=kick>.5;
      }
      left();
      right();
    };
    data.animate(0,'idle');
  };
}

// The scientist stays the same through the eight eras. WarView supplies the
// three era-specific escorts and owns the down rotation, selection and health.
function scientistGear(part,p) {
  p.profile([oak,teal,oak],0,-29,6,[[5,21,17],[32,23,18],[42,24,18],[47,20,15]]);
  p.beam(bone,[-26,50,-29],[26,50,-29],8,8,6);
  for(const s of sides) {
    p.beam(oak,[17*s,49,10],[15*s,18,9],3);
    p.face(ice,[13*s,50,12],[0,26,16],[3*s,52,15]);
    p.face(ice,[3*s,52,15],[0,26,16],[13*s,50,12]);
  }
  p.diamond(teal,0,41,17,9,26);
  // One side is a notebook, the reverse a little framed family photograph.
  const book=part('book',0,0,0,'off');
  book.box(teal,0,0,0,41,6,33);
  book.box(white,0,3,0,37,2,30);
  for(let i=-1;i<=1;i++) book.box(steel,0,4.2,6*i,23,1,1.5);
  book.box(ice,0,-3.5,0,34,1.5,27);
  for(const s of sides) {
    book.box(s<0?blue:red,s*7,-5,-4,10,2,12);
    book.beam(skin,[s*7,-4,5],[s*7,-6,5],5,5,5);
  }
  const mark=part('mark',0,.3,0,'root',light);
  mark.profile(gold,0,0,4,[[-.035,0],[0,.035],[.035,0]]);
}

function heroPoses(r,data) {
  // Pose handles keep the old animate(t,true) interface while driving the same
  // skeleton. Only the selected handle is called by WarView each frame.
  function pose(name) {
    const handle=new THREE.Group();
    handle.name=name;
    handle.visible=name==='idle';
    handle.userData.animate=t=>data.animate(t,name);
    return handle;
  }
  r.root.scale.setScalar(.00114);
  r.root.parent.add(r.mark);
  Object.assign(data,{walk:pose('walk'),pose:pose('idle'),mark:r.mark,
    keep:{photo:pose('photo'),sketch:pose('sketch'),wave:pose('wave')},
    still:0,dayPose:null,esc:[],escType:null});
}

function scientistPose(r,t,state,walk,breath) {
  const moving=state==='walk', wave=state==='wave', photo=state==='photo';
  const point=state==='attack', sketch=state==='sketch';
  r.mark.position.y=.3+.02*sin(t*3);
  r.mark.rotation.y=2*t;
  r.book.visible=!moving&&!wave&&!point;
  r.off.position.set(-26,moving||wave||point?-14:photo?32:17,moving?4+24*walk:wave||point?12:41);
  r.book.position.set(18,6,1);
  r.book.rotation.x=photo?PI+.97:sketch?.64:.36;
  if(moving) r.grip.position.set(30,-13,4-24*walk);
  else if(wave) {
    r.grip.position.set(10,68,23);
    r.head.rotation.set(-.18,.37*sin(1.7*t),0);
  } else if(point) r.grip.position.set(29,42+9*strike(t),62);
  else {
    r.head.rotation.x=photo?.26:.43+.05*breath;
    r.grip.position.set(photo?13:2+9*sin(9*t),photo?33:29+sin(16*t),photo?41:42+7*sin(3*t));
  }
}
