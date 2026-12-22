// Dimensions in thousandths of a tile. The sluices face +Z.
import * as THREE from 'three';
import { organic, organicBands, crease, crafted, detail, roundRings } from './detail.js';

export const CANALS = {
  canal_earth:    {name:'土の水路'},
  canal_stone:    {name:'石の水路'},
  canal_concrete: {name:'コンクリートの水路'},
};

const builders = { canal_earth: earth, canal_stone: stone, canal_concrete: concrete };
const cache = new Map();
const {sin, cos, PI} = Math, signs = [-1,1];
const oak = 0x613823, bark = 0x865031, timber = 0xb4733d, pine = 0xe2a760;
const rope = 0xffd58b, iron = 0x414958, steel = 0x8698a9, silver = 0xc2d1db;
const matte = crafted(new THREE.MeshStandardMaterial({vertexColors:true, roughness:.85}));
const blades = new THREE.MeshStandardMaterial({vertexColors:true, roughness:.85, side:THREE.DoubleSide});
const water = new THREE.MeshBasicMaterial({vertexColors:true, toneMapped:false});

function rect(x,y,z,w,d) {
  return [[x-w/2,y,z+d/2],[x+w/2,y,z+d/2],[x+w/2,y,z-d/2],[x-w/2,y,z-d/2]];
}

function ring(x,y,z,r,n,offset=.5) {
  return Array.from({length:n}, (_,i) => {
    const a = (i+offset)*2*PI/n;
    return [x+r*sin(a),y,z+r*cos(a)];
  });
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

  // Wind each section counterclockwise as seen from the last section.
  loft(color, rings, cap=null, base=null) {
    { const R=roundRings(rings,4); if(R) { rings=R; if(typeof color==='function') { const f=color; color=(k,i)=>f(k,Math.floor(i/4)); } } }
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
    this.loft(color,[rect(x,y-h/2,z,w,d),rect(x,y+h/2,z,w,d)],color,color);
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.positions,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(this.colors,3));
    crease(g,48);
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }
}

export function createCanal(id, wet = true) {
  const key = typeof id==='string' && Object.hasOwn(builders,id) ? id : 'canal_earth';
  if (!cache.has(key)) {
    const body = new Part(), grass = new Part();
    bed(body,key);
    builders[key](body,grass);
    cache.set(key,{
      body: body.geometry(),
      grass: grass.positions.length ? grass.geometry() : null,
    });
  }
  const {body,grass} = cache.get(key);
  const group = new THREE.Group(), root = new THREE.Group();
  root.scale.setScalar(.001);
  group.add(root);
  function add(g,material) {
    const mesh = new THREE.Mesh(g,material);
    mesh.castShadow = mesh.receiveShadow = material===matte;
    root.add(mesh);
    return mesh;
  }
  add(body,matte);
  const pool = add(surface,water.clone());
  const reeds = grass && add(grass,blades);
  if (reeds) reeds.matrixAutoUpdate = false;
  group.userData.height = .001*Math.max(body.boundingBox.max.y,grass?.boundingBox.max.y || 0);
  group.userData.setWet = value => { pool.visible = !!value; };
  group.userData.animate = (t,life) => {
    // Keep adjacent tiles from flashing in unison.
    const phase = 1.7*group.position.x+2.3*group.position.z;
    if (pool.visible) {
      pool.material.color.setScalar(.96+.06*sin(2.7*t+phase)+.03*sin(5.1*t-phase));
      pool.morphTargetInfluences[0] = .5+.5*sin(1.4*t+phase);
      pool.morphTargetInfluences[1] = .5+.5*cos(1.9*t-phase);
    }
    if (reeds) {
      const wind = .16*sin(2.8*t+phase)+.08*sin(5*t);
      reeds.matrix.elements[4] = wind;
      reeds.matrix.elements[12] = -72*wind;
      reeds.matrixWorldNeedsUpdate = true;
    }
  };
  group.userData.setWet(wet);
  group.userData.animate(0,0);
  return group;
}

function square(y,r) {
  return rect(0,y,0,2*r,2*r);
}

// Two sets of glints drift independently within a fixed waterline. Only
// the weights change per tile, so the surface shares one geometry across eras.
function waterSurface() {
  const p = new Part();
  p.loft([0x168bc3,0x1da5df],[square(54,435),square(54,418),square(54,380)],0x23b0ee);
  const targets = [p.positions.slice(),p.positions.slice()];
  for (const [x,z,w,i] of [[-216,-226,133,0],[96,-125,178,1],[259,-268,73,0],
    [-58,42,118,0],[-246,204,166,1],[205,137,142,1],[48,288,95,0]]) {
    const start = p.positions.length;
    for (const [u,v,l,c] of [[0,0,w,0x89edff],[w*.31,31,w*.5,0x52d4fe]]) {
      p.face(c,[[0,8],[l,8],[l-20,-8],[16,-8]].map(([a,b]) => [x+u+a-l/2,56,z+v+b]));
    }
    for (let j=start; j<p.positions.length; j+=3) {
      const u = p.positions[j], v = p.positions[j+2];
      targets[i].push(x+(u-x)*.68+(i ? -47 : 55),56,v+38);
      targets[1-i].push(u,56,v);
    }
  }
  const g = p.geometry();
  g.morphAttributes.position = targets.map(a => new THREE.Float32BufferAttribute(a,3));
  return g;
}
const surface = waterSurface();

function bed(p,key) {
  const earth = key==='canal_earth';
  p.loft(0x885232,[square(12,earth ? 403 : 435),square(12,399)],0xbf844f);
  const turn = ([x,z]) => earth ? [x,z] : key==='canal_stone' ? [z,-x] : [-z,x];
  // Branching, tapered fissures in the exposed silt.
  for (const path of [
    [[-399,-170],[-249,-103],[-204,24],[-65,77],[-1,222],[-55,362]],
    [[-249,-103],[-164,-244],[-201,-357]],
    [[-204,24],[-319,156],[-295,248]],
    [[-65,77],[74,-53],[210,-26],[287,65],[383,79]],
    [[74,-53],[31,-196],[125,-291],[239,-276]],
    [[287,65],[185,191],[221,296]],
    [[-1,222],[95,268]],
  ]) {
    for (let i=1; i<path.length; i++) {
      const [x,z] = turn(path[i-1]), [u,v] = turn(path[i]);
      const a = Math.atan2(v-z,u-x), dx = 8*sin(a), dz = -8*cos(a);
      const tip = i===path.length-1 ? [[u,14,v]] : [[u-dx,14,v-dz],[u+dx,14,v+dz]];
      p.face(0x73432d,[[x-dx,14,z-dz],...tip,[x+dx,14,z+dz]]);
    }
  }
  for (const [x,z,r] of [[-311,-235,27],[-282,-262,14],[-119,173,18],[204,-148,32],
    [254,-167,13],[112,111,23],[-79,-88,28],[-194,312,33],[333,245,20]]) {
    const [u,v] = turn([x,z]);
    p.face(r>25 ? 0xd3995c : 0xa36a42,ring(u,14,v,r,5));
  }
}

// Subdivide each side from corner to corner, keeping the mitres aligned.
function edge(row,i,t) {
  const a = row[i], b = row[(i+1)%4];
  return a.map((v,j) => v+(b[j]-v)*t);
}

function earth(p,grass) {
  const rows = [square(0,500),square(72,482),square(72,449),square(54,435),square(12,403)];
  const soil = [0xbd793e,0xd79550,0xa96335,0xc68a42,0xe2a85d];
  for (let i=0; i<4; i++) {
    let prev = rows.map(row => row[i]);
    for (let j=1; j<=5; j++) {
      const next = rows.map(row => edge(row,i,j/5));
      const n = i*5+j;
      if (j<5) {
        next[1][1] += 6*sin(4*n);
        next[2][1] += 5*cos(2*n);
      }
      const colors = [soil[(n*3)%5],soil[(i+j)%5],0xa56438,0x804626];
      for (let k=0; k<4; k++) p.face(colors[k],[prev[k],next[k],next[k+1],prev[k+1]]);
      prev = next;
    }
  }

  // Two boards lashed to split stakes.
  for (const s of signs) {
    const x = -178+s*101, h = 125+s*7;
    p.loft([oak,rope,bark],[12,h-29,h-18,h].map(y => rect(x,y,-394,32,35)),pine);
    p.box(s<0 ? bark : pine,-178,68+19*s,-422,255,36,26);
  }
  for (const [x,z,r] of [[-450,-128,35],[-460,-74,19],[104,454,30],
    [159,457,22],[450,249,37],[303,-458,27]]) {
    p.loft(r>28 ? 0x928477 : 0xada28e,
      [ring(x,59,z,r,5),ring(x-4,61+r,z+3,r*.59,5)],0xd1c2a8);
  }
  for (const [x,z] of [[-455,297],[-457,233],[206,456],[453,-186],[259,-455]]) {
    for (let i=-2; i<=2; i++) {
      const u = x+4*i, v = z+12*sin(4*i);
      const blade = [[u-8,66,v+4],[u+8,66,v-4],[u+8*i,126+19*cos(i+x),v+i*10]];
      grass.face([0x628324,0xc2da4c,0x81ae2e,0xe0e65e,0x54812c][i+2],blade);
    }
  }
}

function stone(p) {
  const mortar = 0x6b6155, cap = 0xe5d5b7;
  const blocks = [0xb3a693,0xd8c8ad,0xbdb6aa,0xc5b59e,0xe2d5bc];
  // Mortar joints run down the inner face of each coping stone.
  const rows = [square(0,500),square(79,500),square(79,435),square(12,435)];
  for (let i=0; i<4; i++) {
    let prev = rows.map(row => row[i]);
    for (let j=0; j<6; j++) {
      const c = blocks[(i+j*3)%5];
      for (const [end,color] of [[(j+.95)/6,c],[(j+1)/6,mortar]]) {
        const next = rows.map(row => edge(row,i,end));
        for (let k=0; k<3; k++) {
          p.face(color,[prev[k],next[k],next[k+1],prev[k+1]]);
        }
        prev = next;
      }
    }
  }

  // The paddle slides between two short piers.
  for (const s of signs) {
    const x = -162+s*122;
    p.loft(0xa59380,[rect(x,12,-420,62,84),rect(x,112,-420,54,78)],cap);
  }
  p.box(cap,-162,123,-420,325,22,83);
  p.box(timber,-162,64,-410,197,94,23);
  p.box(bark,-162,97,-389,34,100,22);
  p.box(pine,-162,144,-387,86,14,26);

  // A diagonal plank rests on both rims at the near corner.
  const plank = y => [[-198,36],[198,36],[198,-36],[-198,-36]]
    .map(([u,v]) => [328+(u+v)*Math.SQRT1_2,y,328+(v-u)*Math.SQRT1_2]);
  p.loft(bark,[plank(79),plank(99)],pine,oak);
  for (const s of signs) p.face(iron,ring(328+s*124,101,328-s*124,9,5));
}

function concrete(p) {
  const cement = 0xb5babb, chalk = 0xe1e3dd, dark = 0x242e39;
  p.loft([0x929ea7,cement,chalk,0x858f98],[square(0,500),square(71,500),
    square(78,491),square(78,435),square(12,435)]);
  for (const s of signs) {
    for (const side of signs) {
      p.face(steel,rect(464*s,79,248*side,55,6));
      p.face(steel,rect(248*side,79,464*s,6,55));
    }
  }

  // Sliding steel plate, runners and a horizontal handwheel.
  p.box(0x375575,-135,62,-416,225,98,32);
  for (const s of signs) {
    p.box(iron,-135+s*114,69,-413,24,114,63);
    p.box(steel,-135,65+s*22,-396,205,10,12);
  }
  p.box(silver,-135,119,-413,263,16,62);
  const rim = (y,r) => ring(-135,y,-413,r,10);
  p.loft([0xbf321c,0xff5a28,0xad2419],[rim(137,58),rim(150,58),rim(150,43),rim(137,43)]);
  p.box(0xe64121,-135,143,-413,96,9,11);
  p.box(0xe64121,-135,143,-413,11,9,96);
  p.loft(iron,[ring(-135,127,-413,12,6),ring(-135,154,-413,12,6)],silver);

  // Red high-water marks on a white enamel staff.
  p.box(0xf6fbff,42,74,-424,49,124,22);
  for (let i=0; i<7; i++) {
    const x = i%2 ? 39 : 57, y = 24+16*i;
    p.face(i<5 ? dark : 0xe53328,[[18,y,-412],[x,y,-412],[x,y+8,-412],[18,y+8,-412]]);
  }

  // Cast outlet with a raised collar and recessed bore.
  const pipe = (z,r) => ring(0,0,0,r,8).map(([u,,v]) => [297+v,84+u,z]);
  p.loft([steel,iron,steel,silver,iron],[pipe(-464,35),pipe(-377,35),
    pipe(-377,42),pipe(-354,42),pipe(-354,28),pipe(-389,28)],dark,steel);
}
