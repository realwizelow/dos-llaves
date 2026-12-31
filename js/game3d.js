import {character, animate} from './characters.js';
/* DOS LLAVES 3D — motor de juego (three.js) + salas online (PeerJS) */
import * as THREE from '../vendor/three.module.js';

const $ = id => document.getElementById(id);
const T = C3.tile, MW = C3.map[0].length, MH = C3.map.length, WALL_H = 3.4, PS = 4.7;
const QS = new URLSearchParams(location.search);
const r2 = v => Math.round(v * 100) / 100;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

let me = 'B', other = 'A', isHost = true, online = false, running = false, S = null, mode = 'solo';
let guestIn = { mx: 0, mz: 0, sh: false, act: false };
function show(id) { document.querySelectorAll('.screen').forEach(s => s.classList.toggle('on', s.id === id)); }

/* =========================================================
   ESCENA
   ========================================================= */
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
renderer.setSize(innerWidth, innerHeight);
$('cv').appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x04060a);
scene.fog = new THREE.FogExp2(0x04060a, 0.0135);
const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.5, 140);
const camPos = new THREE.Vector3(10, 26, 32), camLook = new THREE.Vector3(10, 0, 16);
camera.position.copy(camPos);

addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
});

/* ---------- texturas procedurales ---------- */
function makeTex(w, h, fn) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); fn(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const loader = new THREE.TextureLoader();
function surface(name, u=1, v=1) {
  const tex=loader.load('assets/img/'+name+'.webp');
  tex.colorSpace=THREE.SRGBColorSpace;
  tex.wrapS=tex.wrapT=THREE.MirroredRepeatWrapping;
  tex.repeat.set(u,v);
  tex.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
  return tex;
}
const wallTex=surface('brick');
const glowTex = makeTex(64, 64, (g, w) => {
  const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
  gr.addColorStop(0, 'rgba(255,235,190,1)'); gr.addColorStop(.35, 'rgba(255,190,110,.55)'); gr.addColorStop(1, 'rgba(255,150,60,0)');
  g.fillStyle = gr; g.fillRect(0, 0, w, w);
});

/* ---------- luces ---------- */
scene.add(new THREE.HemisphereLight(0x98bfea, 0x533c39, 1.15));
function lamp(x, z, col, inten, dist) {
  const l = new THREE.PointLight(col, inten, dist, 1.7);
  l.position.set(x, 3.1, z); scene.add(l); return l;
}
const lamps = [
  lamp(10, 16, 0xffbd83, 16, 30), lamp(7, 6, 0xffb264, 32, 20),
  lamp(28, 16, 0x74cfff, 32, 30), lamp(31, 7, 0xffb264, 30, 20),
  lamp(46, 15, 0x75baff, 42, 30), lamp(52, 26, 0xffb264, 24, 18)
];
const laserLight = new THREE.PointLight(0xff2a1a, 20, 26, 1.7); laserLight.position.set(44, 2.2, 16); scene.add(laserLight);
const pLamp = { A: new THREE.PointLight(0xffeddb, 6, 21, 1.55), B: new THREE.PointLight(0xffeddb, 6, 21, 1.55) };
for (const r of ['A', 'B']) { pLamp[r].position.y = 2.35; scene.add(pLamp[r]); }

/* ---------- suelo ---------- */
function carpet(name,x,z,w,d,u,v,y=0,tint=0xffffff){
  const map=surface(name,u,v);
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,d),new THREE.MeshStandardMaterial({
    map,color:tint,roughness:.88,bumpMap:map,bumpScale:.07
  }));
  mesh.rotation.x=-Math.PI/2;
  mesh.position.set(x,y,z);
  scene.add(mesh);
}
carpet('stone',9.5,16,19,32,3,5);
carpet('parquet',28,16,18,32,3,5);
carpet('stone',46.5,16,19,32,4,7,0,0xadc4d7);
carpet('rug',10.6,16,8,12,1,1,.022,0xb5a798);
carpet('rug',28,15,7,16,1,1,.022,0x7295a1);
/* ---------- muros ---------- */
const wallMatBase = new THREE.MeshStandardMaterial({ map: wallTex, roughness: .95, metalness: .02 });
function buildWalls() {
  for (let r = 0; r < MH; r++) {
    let c = 0;
    while (c < MW) {
      if (C3.map[r][c] === '#') {
        let len = 1;
        while (c + len < MW && C3.map[r][c + len] === '#') len++;
        const geo = new THREE.BoxGeometry(len * T, WALL_H, T);
        const tex = wallTex;
        const uv=geo.attributes.uv;
        for(let i=0;i<uv.count;i++) uv.setXY(i,uv.getX(i)*(i<8?1:len)*.6,uv.getY(i));
        const m = new THREE.Mesh(geo, wallMatBase);
        m.position.set((c + len / 2) * T, WALL_H / 2, (r + 0.5) * T);
        scene.add(m);
        c += len;
      } else c++;
    }
  }
}
buildWalls();

/* ---------- props (colisionables algunos) ---------- */
const props = [];
function box(w, h, d, x, y, z, color, solid, emissive) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({
    color, roughness: .82, metalness: .08, emissive: emissive || 0x000000, emissiveIntensity: emissive ? .5 : 0
  }));
  m.position.set(x, y, z); scene.add(m);
  if (solid) props.push({ x, z, r: Math.max(w, d) * 0.42 });
  return m;
}
/* Recibidor */

box(1.5, 3.0, 1.0, 16.4, 1.5, 4.2, 0x2a1c14, true);
box(2.6, 1.05, 1.1, 10, .52, 5.6, 0x33241a, true);
box(.12, .5, .5, 18.2, 1.4, 16, 0x8d7a5e);
/* Biblioteca */
[22.5, 26.5, 30.5, 34.5].forEach(x => box(3.4, 3.1, .9, x, 1.55, 2.85, 0x3a2718, true));
box(2.8, 1.1, 1.3, 28, .55, 23, 0x2f2016, true);
box(1.9, .95, 1.9, 34.4, .47, 12.6, 0x4a1d24, true);
/* Cámara */
box(1.5, 3.2, 1.5, 40, 1.6, 5, 0x2b2622, true);
box(1.5, 3.2, 1.5, 40, 1.6, 28, 0x2b2622, true);
box(1.5, 3.2, 1.5, 53, 1.6, 5, 0x2b2622, true);
box(1.5, 3.2, 1.5, 53, 1.6, 28, 0x2b2622, true);

/* ---------- puertas ---------- */
box(1.5,.9,1.5,51.4,.45,15.2,0x3a2e22,true);
const doorMeshes = {};
for (const k of ['D', 'E']) {
  const d = C3.doors[k];
  const g = new THREE.Group();
  const slab = new THREE.Mesh(new THREE.BoxGeometry(0.55, 3.1, 3.9), new THREE.MeshStandardMaterial({ color: k === 'D' ? 0x4b3320 : 0x3d3a3a, roughness: .85, metalness: k === 'E' ? .35 : .05 }));
  slab.position.y = 1.55; g.add(slab);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.05, 8, 18), new THREE.MeshStandardMaterial({ color: 0xe9a43a, emissive: 0xe9a43a, emissiveIntensity: 1.1, roughness: .4 }));
  ring.rotation.y = Math.PI / 2; ring.position.set(-0.32, 1.6, 0); g.add(ring);
  g.position.set(d.x, 0, d.z);
  scene.add(g);
  doorMeshes[k] = { g, slab, ring, open: 0 };
}

/* ---------- salida ---------- */
const exitRing = new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.09, 8, 40), new THREE.MeshStandardMaterial({ color: 0x7fc48a, emissive: 0x7fc48a, emissiveIntensity: .25, roughness: .5 }));
exitRing.rotation.x = -Math.PI / 2; exitRing.position.set(C3.exitPad.x, .06, C3.exitPad.z); scene.add(exitRing);
const exitDoor = new THREE.Mesh(new THREE.BoxGeometry(0.3, 3.3, 3.6), new THREE.MeshStandardMaterial({ color: 0x3a2a1c, roughness: .9 }));
exitDoor.position.set(2.15, 1.65, 16); scene.add(exitDoor);

/* ---------- láseres ---------- */
const laserMeshes = C3.lasers.map(() => {
  const mat = new THREE.MeshBasicMaterial({ color: 0xff3322 });
  const a = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 1), mat);
  const b = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 1), mat);
  scene.add(a); scene.add(b);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xff3a22, transparent: true, opacity: .5, blending: THREE.AdditiveBlending, depthWrite: false }));
  halo.scale.set(3, 3, 1); scene.add(halo);
  return { a, b, halo };
});
function laserGap(def, t) { return 16 + def.amp * Math.sin(t * def.speed + def.phase); }
function renderLasers(t) {
  let lx = 0;
  C3.lasers.forEach((def, i) => {
    const gz = laserGap(def, t), gm = laserMeshes[i];
    const loLen = Math.max(0.1, gz - 1.05 - 2), hiLen = Math.max(0.1, 30 - (gz + 1.05));
    gm.a.scale.set(1, 1, loLen); gm.a.position.set(def.x, 1.05, 2 + loLen / 2);
    gm.b.scale.set(1, 1, hiLen); gm.b.position.set(def.x, 1.05, 30 - hiLen / 2);
    gm.halo.position.set(def.x, 1.05, gz);
    lx = def.x;
  });
  laserLight.position.set(lx, 2.2, 16);
}

/* =========================================================
   AVATARES Y ZOMBIS
   ========================================================= */
function nameSprite(text, color) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 96;
  const g = c.getContext('2d');
  g.font = 'bold 39px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(28, 18, 200, 60);
  g.fillStyle = color; g.fillText(text.toUpperCase(), 128, 50);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false }));
  s.scale.set(1.84, .69, 1); s.position.y = 3.24;
  return s;
}
// Bloques agrupados por articulación para animar cada extremidad.
const cube = new THREE.BoxGeometry();
const enamel = new THREE.MeshStandardMaterial({roughness:.76});
function blocks(parent,rows,mat=enamel){
  const mesh=new THREE.InstancedMesh(cube,mat,rows.length);
  const m=new THREE.Matrix4();
  rows.forEach(([x,y,z,w,h,d,c,angle=0],i)=>{
    m.makeRotationZ(angle).scale(new THREE.Vector3(w,h,d)).setPosition(x,y,z);
    mesh.setMatrixAt(i,m); mesh.setColorAt(i,new THREE.Color(c));
  });
  parent.add(mesh);
  return mesh;
}
const shade=makeTex(128,128,(g,w)=>{
  const grad=g.createRadialGradient(64,64,5,64,64,64);
  grad.addColorStop(0,'#000e');grad.addColorStop(1,'#0000');
  g.fillStyle=grad;g.fillRect(0,0,w,w);
});
const shadowMat=new THREE.MeshBasicMaterial({map:shade,transparent:true,depthWrite:false});
const quad=new THREE.PlaneGeometry();
function shadow(parent,x,z,w,d){
  const m=new THREE.Mesh(quad,shadowMat);
  m.position.set(x,.045,z);m.rotation.x=-Math.PI/2;m.scale.set(w,d,1);parent.add(m);
}
function figure(role){
  const g=character(role);
  if(role){
    g.userData.label=nameSprite(C3.avatars[role].name,role==='A'?'#ffbfac':'#8deaff');
    g.add(g.userData.label);
  }
  shadow(g,0,-.16,1.46,1.72);
  shadow(g,0,.045,.95,.57);
  scene.add(g);
  return g;
}
const avatars={A:figure('A'),B:figure('B')};
function makeZombie(){return figure(null);}
// Carpintería, apliques y mobiliario de Villa Aldana.
const timber=0x472b22, brass=0xb47c39, slate=0x26323b;
const decor=[],lit=[];
function sconce(x,z){
  decor.push([x,1.93,z,.42,.9,.42,slate],[x,2.4,z,.54,.11,.54,brass]);
  lit.push([x,2,z,.44,.55,.44,0xffcf73]);
  const glow=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,transparent:true,opacity:.8,depthWrite:false,blending:THREE.AdditiveBlending}));
  glow.position.set(x,2.24,z+.15);glow.scale.set(3.2,3.2,1);scene.add(glow);
}
for(const x of [1,19,37,55]){
  for(const z of [8,24]){
    decor.push([x,3.42,z,2.08,.14,12,slate],[x,3.51,z,1.77,.06,12,0x151f29]);
    for(const side of [-1,1]){
      const edge=x+side;
      if(edge<2||edge>54)continue;
      for(const y of [.23,2.87,3.28])decor.push([edge,y,z,.22,.14,12,brass]);
      for(let j=-5;j<=5;j+=2){
        decor.push([edge,1.5,z+j,.22,3,.18,timber]);
        if(j===-3||j===3)sconce(edge+side*.21,z+j);
      }
    }
  }
}
for(const x of [10,28,46]){
  for(const z of [1,31])decor.push([x,3.44,z,18,.16,2,slate]);
  for(const side of [-1,1]){

    for(const f of [0,.16])decor.push([x+side*(7.35-f),.017,16,.045,.02,27,brass]);
  }
  for(const z of [2.4,29.7])shadow(scene,x,z,25,4);
  for(const dx of [-5,0,5]){
    const xx=x+dx;
    decor.push([xx,1.75,2.08,2.45,2.8,.14,timber]);
    for(let i=-1;i<=1;i++)for(let j=0;j<2;j++)lit.push([xx+i*.71,1.24+j*1.14,2.17,.61,1.02,.04,0x49859b]);
  }
}
for(const x of [22.5,26.5,30.5,34.5]){
  for(let j=0;j<5;j++){
    const y=.18+.595*j;
    decor.push([x,y,3.36,3.54,.095,.41,timber]);
    for(let i=0;i<16;i++){
      const h=.29+((i*3+j*5)%7)*.032,xx=x-1.49+i*.197;
      decor.push([xx,y+.05+h/2,3.4,.175,h,.23,[0x89332c,0x376365,0x985938,0x37314d,0x78724b][(i*7+j)%5]],
        [xx,y+.14,3.52,.166,.026,.025,brass]);
    }
  }
  decor.push([x,3.12,2.99,3.65,.18,1.28,timber]);
}
for(const [x,z] of [[10,5.6],[28,23]]){
  decor.push([x,1.11,z,3,.13,1.5,timber],[x,1.19,z,1.34,.04,.89,0x27483f]);
  for(let j=0;j<3;j++)decor.push([x-.36+j*.14,1.22+j*.018,z,.54,.015,.68,0xd1bb93]);
  sconce(x+1.05,z);
}
for(const x of [40,53])for(const z of [5,28]){
  for(const y of [.23,2.9,3.22])decor.push([x,y,z,1.77,.18,1.77,brass]);
  for(const side of [-1,1])lit.push([x+.53*side,1.6,z+.76,.07,2.4,.05,0xfa4931]);
}
for(const x of [41.4,46.8])for(const z of [2.25,29.75]){
  decor.push([x,.72,z,.78,1.42,.62,slate]);lit.push([x,1.05,z,.83,.15,.68,0xff291c]);
}
for(const prop of props)shadow(scene,prop.x,prop.z,prop.r*4.4,prop.r*3.1);
for(const {g} of Object.values(doorMeshes)){
  const rows=[];
  for(const z of [-1.76,0,1.76])rows.push([0,1.55,z,.63,3.14,.11,brass]);
  for(const y of [.2,1,2.8])rows.push([0,y,0,.62,.12,3.9,brass]);
  blocks(g,rows);
}
decor.push([16.4,3.06,4.2,1.77,.19,1.2,timber],[16.4,1.28,4.73,.09,1.48,.06,brass],[16.4,.66,4.78,.44,.44,.09,brass]);
const dial=makeTex(256,256,g=>{
  g.fillStyle='#ffdda0';g.fillRect(0,0,256,256);g.translate(128,128);
  g.fillStyle='#311808';
  for(let i=0;i<12;i++){g.rotate(Math.PI/6);g.fillRect(-5,-116,10,22);}
  g.rotate(Math.PI/6);g.fillRect(-4,-91,8,145);
});
const clockFace=new THREE.Mesh(new THREE.CircleGeometry(.51,32),new THREE.MeshBasicMaterial({map:dial}));
clockFace.position.set(16.4,2.36,4.75);scene.add(clockFace);
for(const z of [14.32,16,17.68])decor.push([2.35,1.62,z,.15,3.35,.105,brass]);
for(const y of [.23,1.16,2.74,3.28])decor.push([2.36,y,16,.16,.09,3.58,brass]);
for(const z of [13.9,18.1])sconce(2.42,z);
for(const y of [.14,.83])decor.push([51.4,y,15.2,1.65,.12,1.65,brass]);
for(const dx of [-.61,.61])for(const dz of [-.61,.61])decor.push([51.4+dx,.51,15.2+dz,.17,.84,.17,brass]);
blocks(scene,decor);blocks(scene,lit,new THREE.MeshBasicMaterial());
const motes=new THREE.BufferGeometry();
motes.setAttribute('position',new THREE.Float32BufferAttribute(Array.from({length:1050},(_,i)=>Math.random()*[56,3,32][i%3]),3));
const dust=new THREE.Points(motes,new THREE.PointsMaterial({color:0xffdb94,size:.045,transparent:true,opacity:.62,depthWrite:false}));
scene.add(dust);
const zMeshes = {};   // id -> {g, hp}

/* =========================================================
   OBJETOS DEL MUNDO
   ========================================================= */
const itemMeshes = {};
const glowSprite = () => new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffc070, transparent: true, opacity: .75, blending: THREE.AdditiveBlending, depthWrite: false }));
function buildItems() {
  for (const it of C3.items) {
    if (it.only && it.only !== me) continue;
    const g = new THREE.Group();
    g.position.set(it.x, 0, it.z);
    let spin = null;
    if (it.kind === 'coin') {
      spin = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.06, 16), new THREE.MeshStandardMaterial({ color: 0xffc94a, emissive: 0x996515, emissiveIntensity: .8, metalness: .9, roughness: .28 }));
      spin.rotation.x = Math.PI / 2; spin.position.y = 0.85; g.add(spin);
    } else if (it.kind === 'ammo') {
      spin = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.32, 0.36), new THREE.MeshStandardMaterial({ color: 0x7a6a3a, emissive: 0x554a1a, emissiveIntensity: .35, roughness: .7 }));
      spin.position.y = 0.5; g.add(spin);
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.57, 0.09, 0.38), new THREE.MeshStandardMaterial({ color: 0xffd070, emissive: 0xaa7722, emissiveIntensity: .5 }));
      band.position.y = 0.5; g.add(band);
    } else if (it.kind === 'part') {
      spin = new THREE.Mesh(it.id === 'tubo' ? new THREE.CylinderGeometry(0.09, 0.09, 0.95, 10) : new THREE.TorusGeometry(0.3, 0.07, 8, 18),
        new THREE.MeshStandardMaterial({ color: 0xb9c0c6, metalness: .85, roughness: .3, emissive: 0x334455, emissiveIntensity: .5 }));
      spin.position.y = 0.55; spin.rotation.z = it.id === 'tubo' ? 1.1 : 0; g.add(spin);
    } else if (it.kind === 'note') {
      spin = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.95), new THREE.MeshStandardMaterial({ color: 0xf2e3bd, emissive: 0x554422, emissiveIntensity: .55, side: THREE.DoubleSide, roughness: .9 }));
      spin.rotation.x = -Math.PI / 2; spin.rotation.z = 0.4; spin.position.y = 0.12; g.add(spin);
    } else if (it.kind === 'treasure') {

      spin = new THREE.Mesh(new THREE.OctahedronGeometry(.66), new THREE.MeshStandardMaterial({ color: 0xffc03a, emissive: 0x8a5c0a, emissiveIntensity: .9, metalness: .85, roughness: .25 }));
      spin.position.y = 1.68; g.add(spin);
    }
    if(it.kind==='note'){
      const lines=[];
      for(let n=0;n<4;n++)lines.push([0,.27-n*.12,.012,.48,.032,.01,0x4a2d15]);
      lines.push([.13,-.29,.015,.15,.15,.02,0xc53420]);
      blocks(spin,lines);
    }
    if(it.kind==='ammo')blocks(spin,[-1,0,1].map(i=>[i*.13,.18,0,.07,.17,.1,brass]));
    if(it.kind!=='coin'){
      const marker=new THREE.Mesh(new THREE.RingGeometry(.69,.73,32),new THREE.MeshBasicMaterial({color:it.kind==='part'?0x71ddff:0xffcc66,transparent:true,opacity:.83}));
      marker.rotation.x=-Math.PI/2;marker.position.y=.065;g.add(marker);
    }
    if (it.kind !== 'treasure') {
      const gl = glowSprite(); gl.position.y = 0.5; gl.scale.set(1.8, 1.8, 1); g.add(gl);
      it._glow = gl;
    }
    itemMeshes[it.id] = { g, spin, kind: it.kind, glow: it._glow || null };
    scene.add(g);
  }
}

/* =========================================================
   ESTADO
   ========================================================= */
function newPlayer(role) {
  return { x: C3.start[role].x, z: C3.start[role].z, ax: 0, az: 0, hp: 100, down: false, ammo: 12, inv: [], rot: 0, cool: 0, lastHit: 0, revT: 0 };
}
function newState() {
  const st = {
    t: 0, timeLeft: 900, score: 0, kills: 0, got: 0,
    players: { A: newPlayer('A'), B: newPlayer('B') },
    zoms: [], zid: 1, taken: {}, doors: { D: false, E: false },
    fl: { spawnedB: false, spawnedC: false, treasure: false, alarm: false, openedD: false, openedE: false },
    over: false, won: false
  };
  st.players.A.ax = st.players.A.x; st.players.A.az = st.players.A.z;
  st.players.B.ax = st.players.B.x; st.players.B.az = st.players.B.z;
  return st;
}

/* =========================================================
   COLISIONES
   ========================================================= */
function solidTile(c, r) {
  if (c < 0 || r < 0 || c >= MW || r >= MH) return true;
  const ch = C3.map[r][c];
  if (ch === '#') return true;
  if (ch === 'D') return !(S && S.doors.D);
  if (ch === 'E') return !(S && S.doors.E);
  return false;
}
function hits(x, z, rad) {
  const c0 = Math.floor((x - rad) / T), c1 = Math.floor((x + rad) / T);
  const r0 = Math.floor((z - rad) / T), r1 = Math.floor((z + rad) / T);
  for (let c = c0; c <= c1; c++) for (let r = r0; r <= r1; r++) if (solidTile(c, r)) return true;
  for (let i = 0; i < props.length; i++) {
    const p = props[i];
    if (Math.hypot(x - p.x, z - p.z) < pag(rad, p.r)) return true;
  }
  return false;
}
function pag(a, b) { return a + b; }
function moveEnt(p, dx, dz, rad) {
  if (dx) { const nx = p.x + dx; if (!hits(nx, p.z, rad)) p.x = nx; }
  if (dz) { const nz = p.z + dz; if (!hits(p.x, nz, rad)) p.z = nz; }
  p.x = clamp(p.x, 2.6, MW * T - 2.6); p.z = clamp(p.z, 2.6, MH * T - 2.6);
}
function roomOf(x) { return x < C3.rooms.A.xmax ? 'A' : (x < C3.rooms.B.xmax ? 'B' : 'C'); }

/* =========================================================
   HOST: simulación
   ========================================================= */
function localInput() { return input; }
function playerInput(role) {
  if (role === me) return input;
  return guestIn;
}
function damage(role, amt) {
  const p = S.players[role];
  if (!p || p.down || S.over) return;
  p.hp = Math.max(0, p.hp - amt);
  p.lastHit = S.t;
  if (role === me) { evFlash(); Au.sfx('scare', .35); }
  else if(online)Net.send({k:'hurt'});
  if (p.hp <= 0) {
    p.down = true;
    hostEvent({ k: 'toast', txt: (C3.avatars[role].name) + ' ha caído. Su pareja puede reanimarle acercándose y manteniendo ACCIÓN.', bad: true });
    Au.sfx('heartbeat', .8);
  }
}
function spawnZoms(list) {
  for (const [x, z] of list) {
    S.zoms.push({ id: S.zid++, x, z, hp: 30, atk: 0.6, hurt: 0, rot: 0, dead: 0 });
  }
}
function shoot(role) {
  const p = S.players[role];
  if (p.down || p.cool > 0) return;
  if (p.ammo <= 0) { p.cool=1; if (role === me) { toast('Sin balas. Busca cajas de munición.'); Au.sfx('wrong', .5); } return; }
  let best = null, bd = 15;
  for (const z of S.zoms) {
    if (z.hp <= 0) continue;
    const d = Math.hypot(z.x - p.x, z.z - p.z);
    if (d < bd) {
      let clear=true;
      for(let step=.3;step<d;step+=.3){
        const x=p.x+(z.x-p.x)*step/d, y=p.z+(z.z-p.z)*step/d;
        if(solidTile(Math.floor(x/T),Math.floor(y/T))){clear=false;break;}
      }
      if(clear){bd=d;best=z;}
    }
  }
  if (!best) return;
  p.ammo--; p.cool = 0.4;
  best.hp -= 16; best.hurt = 0.25;
  p.rot = Math.atan2(best.x - p.x, best.z - p.z);
  hostEvent({ k: 'shot', r: role, x: best.x, z: best.z });
  if (best.hp <= 0) {
    S.kills++; S.score += 60;
    hostEvent({ k: 'kill', x: best.x, z: best.z });
  }
}
function autoPickup(p, role) {
  for (const it of C3.items) {
    if (S.taken[it.id]) continue;
    if (it.kind === 'note' || it.kind === 'treasure') continue;
    if (it.only && it.only !== role) continue;
    if (Math.hypot(it.x - p.x, it.z - p.z) > 1.15) continue;
    S.taken[it.id] = true; S.got++;
    if (it.kind === 'coin') { S.score += it.score || 100; hostEvent({ k: 'toast', txt: 'Moneda de oro +' + (it.score || 100), good: true, sfx: 'pickup' }); }
    else if (it.kind === 'ammo') { p.ammo += it.n || 6; hostEvent({ k: 'toast', txt: '+' + (it.n || 6) + ' balas', sfx: 'pickup' }); }
    else if (it.kind === 'part') {
      for(const hero of Object.values(S.players)) hero.inv.push(it.id); S.score += it.score || 50;
      hostEvent({ k: 'toast', txt: it.title + (it.id==='manivela'?' recogida':' recogido') + (p.inv.includes('tubo') && p.inv.includes('manivela') ? '. Ya podéis FABRICAR la palanca.' : ''), good: true, sfx: 'pickup' });
    }
  }
}
function openDoorKey(k) {
  if (k === 'D') S.doors.D = true; else S.doors.E = true;
}
function hostCheckCode(v, role) {
  if (S.doors.D) return;
  if (String(v) === C3.code) {
    S.doors.D = true; S.fl.openedD = true; S.score += 250;
    hostEvent({ k: 'ok', txt: 'Las tres ruedas caen. La puerta del recibidor se abre.', sfx: 'door' });
  } else {
    hostEvent({ k: 'wrong', txt: 'El candado no cede.', who: role });
  }
}
function hostCraft(role) {
  const p = S.players[role];
  if (p.down) return;
  if (p.inv.includes('palanca')) { hostEvent({ k: 'toast', txt: 'Ya tienes la palanca.', who: role }); return; }
  if (!(p.inv.includes('tubo') && p.inv.includes('manivela'))) { hostEvent({ k: 'toast', txt: 'Falta una pieza: tubo + manivela.', who: role }); return; }
  for(const hero of Object.values(S.players)) {
    hero.inv=hero.inv.filter(i=>i!=='tubo' && i!=='manivela');
    hero.inv.push('palanca');
  } S.score += 80;
  hostEvent({ k: 'ok', txt: 'PALANCA fabricada. Ya puedes abrir la puerta de la cámara.', sfx: 'success' });
}
function hostOpenE(role) {
  const p = S.players[role];
  if (S.doors.E || p.down) return;
  if (!p.inv.includes('palanca')) { hostEvent({ k: 'toast', txt: 'La puerta de la cámara tiene un engranaje: necesita una palanca.', who: role }); return; }
  S.doors.E = true; S.fl.openedE = true; S.score += 200;
  hostEvent({ k: 'ok', txt: 'La palanca gira. La puerta de la cámara se abre chirriando.', sfx: 'door' });
}
function hostTreasure(role) {
  const p = S.players[role];
  if (S.fl.treasure || p.down) return;
  S.taken['cofre'] = true; S.fl.treasure = true; S.fl.alarm = true; S.score += 1000; S.got++;
  spawnZoms(C3.spawns.alarm);
  hostEvent({ k: 'alarm', txt: '¡PIEZA DE ORO! La alarma aúlla y los pasillos se llenan de pasos. ¡Volved al recibidor y salid por la puerta principal los DOS!' });
}
function hostRevive(role,dt) {
  const p=S.players[role], q=S.players[role==='A'?'B':'A'];
  if(p.down || !q.down || Math.hypot(p.x-q.x,p.z-q.z)>1.9){p.revT=0;return;}
  p.revT+=dt;
  if(p.revT>=1){
    q.down=false; q.hp=55; p.revT=0;
    hostEvent({k:'ok',txt:evNames[role]+' ha reanimado a '+evNames[role==='A'?'B':'A']+'.',sfx:'success'});
  }
}
function hostTake(role, id) {
  const it = C3.items.find(x => x.id === id);
  if (!it || S.taken[id]) return;
  if (it.only && it.only !== role) return;
  S.taken[id] = true;
  S.score += it.score || 20; S.got++;
  hostEvent({ k: 'toast', txt: 'Pista anotada: ' + it.title + ' +' + (it.score || 20), good: true, sfx: 'pickup' });
}
function endGame(won, why) {
  if (S.over) return;
  S.over = true; S.won = won;
  if (won) S.score += Math.max(0, Math.round(S.timeLeft * 2));
  hostEvent({ k: 'end', won, score: S.score, time: 900 - S.timeLeft, kills: S.kills, got: S.got, why: why || '' });
}
function simulate(dt) {
  S.t += dt; S.n = (S.n || 0) + 1;
  if (S.over) return;
  S.timeLeft -= dt;
  if (S.timeLeft <= 0) { S.timeLeft = 0; endGame(false, 'Se acabó el tiempo. La casa os queda.'); return; }

  for (const role of ['A', 'B']) {
    const p = S.players[role], inp = playerInput(role);
    p.cool = Math.max(0, p.cool - dt);
    if (p.down) { p.revT=0; continue; }
    let mx = inp.mx || 0, mz = inp.mz || 0;
    const len = Math.hypot(mx, mz);
    if (len > 0.06) {
      const nx = mx / Math.max(1, len), nz = mz / Math.max(1, len);
      moveEnt(p, nx * PS * dt, nz * PS * dt, 0.42);
      p.rot = Math.atan2(nx, nz);
    }
    // láseres
    if (p.x > 37 && S.t - p.lastHit > 0.7) {
      for (const def of C3.lasers) {
        const gz = laserGap(def, S.t);
        if (Math.abs(p.x - def.x) < 0.36 && Math.abs(p.z - gz) > 1.08) {
          p.x += (p.x > def.x ? 1 : -1) * 0.9;
          p.hp = Math.max(0, p.hp - 18); p.lastHit = S.t;
          if (role === me) { evFlash(); Au.sfx('scare', .4); }
          hostEvent({ k: 'zap', r: role });
          if (p.hp <= 0) damage(role, 0.01);
          break;
        }
      }
    }
    autoPickup(p, role);
    if (inp.sh) shoot(role);
    if (inp.act) hostRevive(role,dt); else p.revT = 0;
    if (inp.pulse) { inp.pulse = false; }
  }

  // zombis
  for (const z of S.zoms) {
    if (z.hp <= 0) { z.dead += dt; continue; }
    z.hurt = Math.max(0, z.hurt - dt); z.atk -= dt;
    let tgt = null, bd = 1e9;
    for (const role of ['A', 'B']) {
      const p = S.players[role]; if (p.down) continue;
      const d = Math.hypot(p.x - z.x, p.z - z.z);
      if (d < bd) { bd = d; tgt = p; }
    }
    if (!tgt) continue;
    z.rot = Math.atan2(tgt.x - z.x, tgt.z - z.z);
    if (bd > 1.15 && bd < 30) {
      const sp = 2.35 * dt;
      moveEnt(z, (tgt.x - z.x) / bd * sp, (tgt.z - z.z) / bd * sp, 0.4);
    } else if (bd <= 1.25 && z.atk <= 0) {
      z.atk = 0.95;
      damage(tgt === S.players.A ? 'A' : 'B', 13);
      Au.sfx('rat', .4);
    }
  }
  S.zoms = S.zoms.filter(z => z.hp > 0 || z.dead < 1.1);

  if(S.players.A.down && S.players.B.down){endGame(false,'Los dos habéis caído en Villa Aldana.');return;}
  // aparición de zombis por sala
  for (const role of ['A', 'B']) {
    const p = S.players[role]; if (p.down) continue;
    const rm = roomOf(p.x);
    if (rm === 'B' && !S.fl.spawnedB) { S.fl.spawnedB = true; spawnZoms(C3.spawns.B); hostEvent({ k: 'toast', txt: 'Algo se mueve entre las estanterías.', bad: true, sfx: 'whisper' }); }
    if (rm === 'C' && !S.fl.spawnedC) { S.fl.spawnedC = true; spawnZoms(C3.spawns.C); hostEvent({ k: 'toast', txt: 'Los relojes de la pared se han parado a la vez.', bad: true, sfx: 'tick' }); }
  }

  // salida
  const a = S.players.A, b = S.players.B;
  if (S.fl.treasure && !a.down && !b.down &&
    Math.hypot(a.x - C3.exitPad.x, a.z - C3.exitPad.z) < C3.exitPad.r &&
    Math.hypot(b.x - C3.exitPad.x, b.z - C3.exitPad.z) < C3.exitPad.r) {
    endGame(true, 'Salisteis los dos con la pieza de oro.');
  }
}

/* ---------- eventos host -> todos ---------- */
let toastQ = [];
function hostEvent(ev) {
  if (online && isHost) Net.send(ev);
  handleEvent(ev);
}
function toast(txt, bad, good) {
  const d = document.createElement('div');
  d.className = 'toast' + (bad ? ' bad' : good ? ' good' : '');
  d.textContent = txt;
  $('toasts').appendChild(d);
  setTimeout(() => { d.style.opacity = '0'; d.style.transition = 'opacity .4s'; }, 2300);
  setTimeout(() => { try { d.remove(); } catch (e) {} }, 2700);
  while ($('toasts').children.length > 1) $('toasts').firstChild.remove();
}
function evFlash() {
  const f = document.createElement('div');
  f.style.cssText = 'position:fixed;inset:0;z-index:25;background:#8b1a12;opacity:.42;pointer-events:none;transition:opacity .35s';
  document.body.appendChild(f);
  setTimeout(() => { f.style.opacity = '0'; }, 60);
  setTimeout(() => { try { f.remove(); } catch (e) {} }, 450);
  document.body.classList.add('shake');
  setTimeout(() => document.body.classList.remove('shake'), 400);
}
function tracer(from, to) {
  const p = S.players[from];
  const a=Math.atan2(to.x-p.x,to.z-p.z);
  const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(p.x+Math.sin(a)*.96+Math.cos(a)*.41, 1.49, p.z+Math.cos(a)*.96-Math.sin(a)*.41), new THREE.Vector3(to.x, 1.2, to.z)]);
  const ln = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0xffd27a, transparent: true, opacity: .95 }));
  scene.add(ln);
  setTimeout(() => { scene.remove(ln); geo.dispose(); ln.material.dispose(); }, 110);
}
const evNames = { A: 'Lucía', B: 'Yousef' };
function handleEvent(ev) {
  if (!ev || !ev.k) return;
  if(ev.k==='hurt'){evFlash(); Au.sfx('scare',.35);return;}
  if (ev.k === 'toast') {
    if (ev.who && ev.who !== me) return;
    toast(ev.txt, ev.bad, ev.good);
    if (ev.sfx) Au.sfx(ev.sfx, .6);
  } else if (ev.k === 'ok') { toast(ev.txt, false, true); if (ev.sfx) Au.sfx(ev.sfx, .7); }
  else if (ev.k === 'wrong') { if (!ev.who || ev.who === me) { toast(ev.txt, true); Au.sfx('wrong', .7); shakeScreen(); } }
  else if (ev.k === 'shot') {
    const rig=avatars[ev.r].userData,hero=S.players[ev.r];
    rig.shot=.39;
    rig.aimAngle=Math.atan2(ev.x-hero.x,ev.z-hero.z);
     if (ev.r !== me) Au.sfx('tick', .5); tracer(ev.r, ev); }
  else if (ev.k === 'kill') { Au.sfx('thunder', .25); if (me === 'A' || me === 'B') toast('Zombi derribado +60', false, true); }
  else if (ev.k === 'zap') { if (ev.r === me) { toast('¡Láser! −18', true); shakeScreen(); } }
  else if (ev.k === 'alarm') { toast(ev.txt, true); Au.sfx('scare', .9); setTimeout(() => Au.music('bgm_tension'), 500); evFlash(); }
  else if (ev.k === 'end') { showEnd(ev); }
}
function shakeScreen() {
  document.body.classList.add('shake');
  setTimeout(() => document.body.classList.remove('shake'), 380);
}

/* =========================================================
   RED
   ========================================================= */
let snapAcc = 0, inAcc = 0;
function pack() {
  const p = S.players;
  return {
    t: 's', clock:r2(S.t), tm: Math.round(S.timeLeft), sc: S.score, kl: S.kills, gt: S.got,
    p: { A: [r2(p.A.x), r2(p.A.z), Math.round(p.A.hp), p.A.down ? 1 : 0, p.A.ammo, r2(p.A.rot), p.A.inv.join(',')],
         B: [r2(p.B.x), r2(p.B.z), Math.round(p.B.hp), p.B.down ? 1 : 0, p.B.ammo, r2(p.B.rot), p.B.inv.join(',')] },
    z: S.zoms.map(z => [z.id, r2(z.x), r2(z.z), Math.max(0, Math.round(z.hp)), z.hp <= 0 ? 1 : 0, r2(z.rot)]),
    tk: Object.keys(S.taken),
    dr: [S.doors.D ? 1 : 0, S.doors.E ? 1 : 0],
    fl: [S.fl.spawnedB, S.fl.spawnedC, S.fl.treasure, S.fl.alarm, S.fl.openedD, S.fl.openedE]
  };
}
function syncEnemies(rows){
  const seen = {};
  for (const z of rows) {
    seen[z[0]] = 1;
    let zm = zMeshes[z[0]];
    if (!zm) { zm = zMeshes[z[0]] = { g: makeZombie(), tx: z[1], tz: z[2], rot: z[5], dead: 0, hp: z[3] }; zm.g.position.set(z[1], 0, z[2]); }
    zm.tx = z[1]; zm.tz = z[2]; zm.rot = z[5]; zm.hp = z[3]; zm.dying = !!z[4];
    zm.dirty = true;
  }
  for (const id in zMeshes) {
    const zm = zMeshes[id];
    if (!seen[id]) {
      scene.remove(zm.g); delete zMeshes[id];
    }
  }
}
function applySnap(m) {
  if (!S) return;
  S.t=m.clock; S.timeLeft = m.tm; S.score = m.sc; S.kills = m.kl; S.got = m.gt;
  for (const r of ['A', 'B']) {
    const a = m.p[r], p = S.players[r];
    p.ax = a[0]; p.az = a[1]; p.hp = a[2]; p.down = !!a[3]; p.ammo = a[4]; p.rot = a[5];
    if (r !== me) p.inv = a[6] ? a[6].split(',') : [];
    else { const inv = a[6] ? a[6].split(',') : []; if (p.inv.length !== inv.length || inv.some(x => !p.inv.includes(x))) p.inv = inv; }
    if (r !== me) { if (!p._init) { p.x = a[0]; p.z = a[1]; p._init = true; } }
    else { if (!p._init) { p.x = a[0]; p.z = a[1]; p._init = true; } }
  }
  // zombis
  syncEnemies(m.z);
  S.taken = {}; for (const id of m.tk) S.taken[id] = true;
  S.doors.D = !!m.dr[0]; S.doors.E = !!m.dr[1];
  S.fl.spawnedB = !!m.fl[0]; S.fl.spawnedC = !!m.fl[1]; S.fl.treasure = !!m.fl[2]; S.fl.alarm = !!m.fl[3]; S.fl.openedD = !!m.fl[4]; S.fl.openedE = !!m.fl[5];
}
function onNet(kind, data) {
  if (kind === 'ready') { $('lobbyStatus').textContent = 'Sala lista. Esperando a que entre tu pareja…'; }
  else if (kind === 'guest') { $('lobbyStatus').textContent = '¡Ya está dentro! Empezando…'; readyStart(); }
  else if (kind === 'ok') { readyStart(); }
  else if (kind === 'guestgone') { if (running) showEnd({won:false,score:S.score,time:900-S.timeLeft,kills:S.kills,got:S.got,why:'Tu pareja se ha desconectado.'}); }
  else if (kind === 'hostgone') { if(running) onNet('guestgone'); }
  else if (kind.indexOf('err:') === 0) {
    const t = kind.slice(4);
    let msg = 'No se pudo conectar. Prueba otra vez.';
    if (t === 'peer-unavailable') msg = 'No hay ninguna sala con ese código.';
    if (t === 'unavailable-id') msg = 'Ese código está ocupado. Prueba de nuevo.';
    if (t === 'network' || t === 'server-error' || t === 'socket-error' || t === 'socket-closed') msg = 'Sin conexión con el servidor de salas. Revisa los datos.';
    $('joinErr').textContent = msg; $('lobbyStatus').textContent = msg;
  }
  else if (kind === 'data') handleMsg(data);
}
function handleMsg(m) {
  if(!m || !S || !running) return;
  if(!isHost && m.k){handleEvent(m);return;}
  if(isHost && m.t==='s') return;
  if (m.t === 's') { applySnap(m); return; }
  if (m.t === 'i' && isHost) { guestIn.mx = m.mx; guestIn.mz = m.mz; guestIn.sh = !!m.sh; guestIn.act = !!m.act; if (m.pu) guestIn.pulse = true; return; }
  if(!isHost || S.players.A.down) return;
  const guest=S.players.A;
  const near=(x,z,r)=>Math.hypot(guest.x-x,guest.z-z)<r;
  if(m.t==='code'&&!near(19,16,4))return;
  if(m.t==='openE'&&!near(37,16,4))return;
  if(m.t==='treasure'&&!near(51.4,15.2,3))return;
  if(m.t==='take'&&(m.id!=='notaA'||!near(13.4,5.2,2.7)))return;
  if (m.t === 'code' && isHost) { hostCheckCode(m.v, 'A'); return; }
  if (m.t === 'openE' && isHost) { hostOpenE('A'); return; }
  if (m.t === 'craft' && isHost) { hostCraft('A'); return; }
  if (m.t === 'treasure' && isHost) { hostTreasure('A'); return; }
  if (m.t === 'take' && isHost) { hostTake('A', m.id); return; }
}

/* =========================================================
   ARRANQUE / FLUJO
   ========================================================= */
function startHost() {
  mode = 'host'; isHost = true; online = true; me = 'B'; other = 'A';
  const code = Net.newCode();
  $('lobbyCode').textContent = code;
  const url = location.origin + location.pathname + '?sala=' + code;
  $('shareLink').value = url;
  $('lobbyRole').textContent = 'Tú eres Yousef';
  $('lobbyStatus').textContent = 'Conectando…';
  history.replaceState(null, '', '?sala=' + code);
  show('scr-lobby');
  Au.music('bgm_title');
  Net.host(code, (k, d) => {
    if (k === 'err:unavailable-id') { Net.close(); startHost(); return; }
    if (k === 'data' && d && d.t === 'hello') { $('lobbyStatus').textContent = '¡Ya está dentro! Empezando…'; readyStart(); return; }
    onNet(k, d);
  });
}
function startJoin(code) {
  code = code.toUpperCase().replace(/[^A-Z]/g, '');
  if (code.length !== 4) { $('joinErr').textContent = 'El código son 4 letras.'; return; }
  mode = 'join'; isHost = false; online = true; me = 'A'; other = 'B';
  $('joinErr').textContent = 'Conectando…';
  Net.join(code, (k, d) => {
    if (k === 'ok') { Net.send({ t: 'hello' }); readyStart(); return; }
    if (k !== 'data') $('joinErr').textContent = '';
    onNet(k, d);
  });
}
function readyStart() {
  if (!running && online) startGame();
}
function startGame() {
  $('joinErr').textContent=''; $('toasts').replaceChildren(); holdShoot=false; input.act=false;
  lastObj=-1; lastRoom=''; curHint=''; $('hint').classList.remove('on');
  guestIn={mx:0,mz:0,sh:false,act:false};
  closeOv();
  S = newState();
  S.players.A.x = C3.start.A.x; S.players.A.z = C3.start.A.z; S.players.A.ax = S.players.A.x; S.players.A.az = S.players.A.z;
  S.players.B.x = C3.start.B.x; S.players.B.z = C3.start.B.z; S.players.B.ax = S.players.B.x; S.players.B.az = S.players.B.z;
  for (const id in itemMeshes) { scene.remove(itemMeshes[id].g); delete itemMeshes[id]; }
  for (const id in zMeshes) { scene.remove(zMeshes[id].g); delete zMeshes[id]; }
  buildItems();
  for (const k in doorMeshes) { doorMeshes[k].open = 0; doorMeshes[k].g.visible = true; doorMeshes[k].g.position.y = 0; }
  camPos.set(S.players[me].x, 26, S.players[me].z + 16);
  camLook.set(S.players[me].x, 0, S.players[me].z);
  show('scr-game');
  running = true;
  Au.music('bgm_ambient');
  Au.sfx('thunder', .5);
  $('obj').textContent = C3.objectives[0];
  if (QS.get('nohow') !== '1' && !sessionStorage.getItem('dl_tut')) { sessionStorage.setItem('dl_tut', '1'); openHow(true); }
  if (!online && QS.get('test') === '1') startTest();
}

/* ---------- fin ---------- */
function showEnd(ev) {
  closeOv();
  running = false;
  Au.music(null);
  Au.sfx(ev.won ? 'success' : 'scare', .8);
  $('endKick').textContent = ev.won ? 'Escapasteis' : 'La casa gana';
  $('endTitle').textContent = ev.won ? 'Habéis salido' : 'Se acabó';
  $('endScore').textContent = ev.score;
  $('endTime').textContent = fmtTime(ev.time);
  $('endKills').textContent = ev.kills;
  $('endItems').textContent = ev.got;
  $('endText').textContent = ev.won
    ? (ev.why || '') + ' Lucía alza el farol y Yousef gira la llave. La verja de Villa Aldana se abre por primera vez en setenta años.'
    : (ev.why || 'La puerta no se abre desde dentro.') + ' Los relojes vuelven a latir cuando ya no queda nadie para oírlos.';
  show('scr-end');
  online=false;
  if(isHost) setTimeout(()=>{if(!online) Net.close();},500); else Net.close();
}

/* =========================================================
   INTERFAZ / ENTRADA
   ========================================================= */
const input = { mx: 0, mz: 0, sh: false, act: false, pulse: false };
const keys = {};
addEventListener('keydown', e => { keys[e.key.toLowerCase()] = true; if (running && e.key === ' ') e.preventDefault(); if($('kpPad') && /^[0-9]$/.test(e.key)) $('kpPad').querySelector('[data-k="'+e.key+'"]').click(); if(e.key==='Escape')closeOv(); });
addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

function readKeys() {
  let x = 0, z = 0;
  if (keys['a'] || keys['arrowleft']) x -= 1;
  if (keys['d'] || keys['arrowright']) x += 1;
  if (keys['w'] || keys['arrowup']) z -= 1;
  if (keys['s'] || keys['arrowdown']) z += 1;
  if (x || z) { input.mx = x; input.mz = z; return true; }
  return false;
}
/* joystick táctil */
const stick = $('stick'), stickNub = stick.querySelector('i');
let sid = null, sx0 = 0, sy0 = 0;
function stickStart(e) {
  const t = e.changedTouches ? e.changedTouches[0] : e;
  sid = t.identifier === undefined ? 'm' : t.identifier;
  sx0 = t.clientX; sy0 = t.clientY;
  stick.style.setProperty('--x',sx0+'px');stick.style.setProperty('--y',sy0+'px');stick.classList.add('on');
  stickNub.style.left = sx0 + 'px'; stickNub.style.top = sy0 + 'px';
  e.preventDefault();
}
function stickMove(e) {
  if (sid === null) return;
  const list = e.changedTouches || [e];
  for (const t of list) {
    if ((t.identifier === undefined ? 'm' : t.identifier) !== sid) continue;
    let dx = t.clientX - sx0, dy = t.clientY - sy0;
    const d = Math.hypot(dx, dy), max = 54;
    if (d > max) { dx *= max / d; dy *= max / d; }
    stickNub.style.left = (sx0 + dx) + 'px'; stickNub.style.top = (sy0 + dy) + 'px';
    input.mx = dx / max; input.mz = dy / max;
    e.preventDefault();
  }
}
function stickEnd(e) {
  if (sid === null) return;
  const list = e.changedTouches || [e];
  for (const t of list) {
    if ((t.identifier === undefined ? 'm' : t.identifier) !== sid) continue;
    sid = null; input.mx = 0; input.mz = 0;
    stickNub.style.left = '-100px'; stick.classList.remove('on');
  }
}
$('scr-game').addEventListener('touchstart', e => {
  if (sid === null && e.target.closest('#cv') || (sid === null && e.target.closest('#stick'))) stickStart(e);
}, { passive: false });
addEventListener('touchmove', stickMove, { passive: false });
addEventListener('touchend', stickEnd, { passive: false });
addEventListener('touchcancel', stickEnd, { passive: false });

function bindHold(el, on, off) {
  el.addEventListener('pointerdown', e => { e.preventDefault(); on(); });
  el.addEventListener('pointerup', e => { e.preventDefault(); off && off(); });
  el.addEventListener('pointercancel', () => off && off());
  el.addEventListener('pointerleave', () => off && off());
}
let holdShoot = false;
bindHold($('btnShoot'), () => { holdShoot = true; }, () => { holdShoot = false; });
bindHold($('btnAct'), () => { input.act = true; input.pulse = true; }, () => { input.act = false; });

/* ---------- overlay ---------- */
function openOv(html) { $('sheet').scrollTop=0; $('sheet').innerHTML = html; $('ov').classList.add('on'); }
function closeOv() { $('ov').classList.remove('on'); $('sheet').innerHTML = ''; }
$('ov').addEventListener('click', e => { if (e.target.id === 'ov') closeOv(); });

function openHow(first) {
  let h = '<p class="k">' + (first ? 'Antes de empezar' : 'Cómo se juega') + '</p><h3>Cómo escapar de Villa Aldana</h3><div class="steps">';
  C3.howto.forEach((s, i) => { h += '<div class="step"><b class="num">' + (i + 1) + '</b><div><b>' + s[0] + '</b><span>' + s[1] + '</span></div></div>'; });
  h += '</div><button class="btn primary" id="howClose">' + (first ? 'Entendido, empezar' : 'Cerrar') + '</button>';
  openOv(h);
  $('howClose').onclick = closeOv;
}
function openNote(it) {
  openOv('<img class="diaryFace" alt="" src="assets/img/'+(me==='A'?'lucia.webp?v=4':'yousef.webp')+'"><p class="k">' + evNames[it.only] + ' ve esto</p><h3>' + it.title + '</h3><p>' + it.text + '</p><div class="row"><button class="btn primary" id="ntClose">Guardar pista</button></div>');
  $('ntClose').onclick = () => { closeOv(); };
}
let kpDigits = [];
function openKeypad() {
  kpDigits = [];
  openOv('<p class="k">Candado de latón</p><h3>3 cifras</h3><div class="digits" id="kpD"><i class="dig">·</i><i class="dig">·</i><i class="dig">·</i></div>' +
    '<div class="pad" id="kpPad">' + [1,2,3,4,5,6,7,8,9].map(n => '<button data-k="' + n + '">' + n + '</button>').join('') +
    '<button data-k="C" class="wide">Borrar</button><button data-k="0">0</button><button data-k="X" class="wide">Salir</button></div>');
  drawKp();
  $('kpPad').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    const k = b.dataset.k;
    if (k === 'X') { closeOv(); return; }
    if (k === 'C') { kpDigits = []; drawKp(); Au.sfx('tick', .3); return; }
    if (kpDigits.length < 3) { kpDigits.push(k); Au.sfx('tick', .5); drawKp(); }
    if (kpDigits.length === 3) setTimeout(submitKp, 260);
  };
}
function drawKp() {
  const el = $('kpD'); if (!el) return;
  el.innerHTML = [0, 1, 2].map(i => '<i class="dig">' + (kpDigits[i] || '·') + '</i>').join('');
}
function submitKp() {
  const v = kpDigits.join(''); kpDigits = [];
  closeOv();
  if (isHost) hostCheckCode(v, me);
  else Net.send({ t: 'code', v });
}

/* ---------- interacción ---------- */
let hintAcc = 0, curHint = '';
function nearGuess() {
  const p = S.players[me]; if (!p || p.down) return null;
  const partner=S.players[other];
  if(partner.down && Math.hypot(p.x-partner.x,p.z-partner.z)<1.9) return {k:'revive'};
  // notas
  for (const it of C3.items) {
    if (it.kind !== 'note' || S.taken[it.id]) continue;
    if (it.only && it.only !== me) continue;
    if (Math.hypot(it.x - p.x, it.z - p.z) < 1.9) return { k: 'note', it };
  }
  // puerta recibidor
  const dD = C3.doors.D, dE = C3.doors.E;
  if (!S.doors.D && Math.abs(p.x - dD.x) < 2.4 && Math.abs(p.z - dD.z) < 2.6) return { k: 'doorD' };
  if (!S.doors.E && Math.abs(p.x - dE.x) < 2.4 && Math.abs(p.z - dE.z) < 2.6) return { k: 'doorE' };
  // tesoro
  if (!S.fl.treasure && Math.hypot(p.x - 51.4, p.z - 15.2) < 2.3) return { k: 'treasure' };
  return null;
}
function hintText(g) {
  if (!g) return '';
  if(g.k==='revive') return 'Mantén ACCIÓN para reanimar a '+evNames[other];
  if (g.k === 'note') return 'ACCIÓN · leer ' + g.it.title;
  if (g.k === 'doorD') return 'ACCIÓN · abrir el candado';
  if (g.k === 'doorE') return S.players[me].inv.includes('palanca') ? 'ACCIÓN · abrir con la palanca' : 'Cerrada: falta una palanca';
  if (g.k === 'treasure') return 'ACCIÓN · coger la pieza';
  return '';
}
function interact() {
  if (!S || S.over) return;
  const p = S.players[me]; if (p.down) return;
  const g = nearGuess(); if (!g) return;
  if (g.k === 'note') {
    openNote(g.it);
    Au.sfx('pickup', .6);
    if (isHost) hostTake(me, g.it.id); else { S.taken[g.it.id] = true; Net.send({ t: 'take', id: g.it.id }); }
  } else if (g.k === 'doorD') openKeypad();
  else if (g.k === 'doorE') {
    if (!p.inv.includes('palanca')) { toast('La puerta de la cámara tiene un engranaje: necesita una palanca.', true); Au.sfx('locked', .6); return; }
    if (isHost) hostOpenE(me); else Net.send({ t: 'openE' });
  } else if (g.k === 'treasure') {
    if (isHost) hostTreasure(me); else Net.send({ t: 'treasure' });
  }
}
$('btnAct').addEventListener('click', () => { interact(); });
$('craft').addEventListener('click', () => {
  if (!S) return;
  if (isHost) hostCraft(me); else Net.send({ t: 'craft' });
  $('craft').classList.add('hidden');
});

/* ---------- HUD ---------- */
function fmtTime(s) { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
function setBar(el, hp) { el.querySelector('u').style.width = clamp(hp, 0, 100) + '%'; }
let lastObj = -1, lastRoom = '';
function updateHUD() {
  const a = S.players.A, b = S.players.B;
  setBar($('hudA'), a.hp); setBar($('hudB'), b.hp);
  $('hudA').classList.toggle('down', a.down); $('hudB').classList.toggle('down', b.down);
  $('hudA').classList.toggle('me', me === 'A'); $('hudB').classList.toggle('me', me === 'B');
  $('scoreTxt').textContent = S.score;
  $('timeTxt').textContent = fmtTime(S.timeLeft);
  $('ammo').textContent = S.players[me].ammo;
  const rm = roomOf(S.players[me].x);
  if (rm !== lastRoom) {
    lastRoom = rm; $('roomName').textContent = C3.rooms[rm].name;
    if (running) Au.music(C3.rooms[rm].music);
  }
  let oi = 0;
  if (S.fl.openedD) oi = 1;
  if (S.fl.openedE) oi = 2;
  if (S.fl.treasure) oi = 3;
  const shared=S.players[me].inv;
  let objective=C3.objectives[oi];
  if(oi===0 && S.taken['nota'+me]) objective='Comparte tu pista con '+evNames[other]+' y abrid el candado del este.';
  if(oi===1){
    if(shared.includes('palanca')) objective='Usad la palanca en la puerta este de la biblioteca.';
    else if(shared.length===2) objective='Ya tenéis las dos piezas. Fabricad la palanca.';
    else if(shared.length) objective=shared.includes('tubo')?'Buscad la manivela al sureste de la biblioteca.':'Buscad el tubo al noroeste de la biblioteca.';
  }
  if(S.players[other].down) objective='Acércate a '+evNames[other]+' y mantén ACCIÓN para reanimar.';
  if(S.players[me].down) objective='Has caído. '+evNames[other]+' puede reanimarte.';
  if(objective!==lastObj){lastObj=objective;$('obj').textContent=objective;}
  const p = S.players[me];
  $('craft').classList.toggle('hidden', !(p.inv.includes('tubo') && p.inv.includes('manivela')));
}

/* =========================================================
   BUCLE
   ========================================================= */
let lastT = performance.now(), predAcc = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
  if (!running || !S) return;

  // entrada local
  if (!document.querySelector('#ov.on')) {
    if (!readKeys() && sid === null && !touchActive()) { input.mx=input.mz=0; }
  } else { input.mx = 0; input.mz = 0; }
  input.sh = !$('ov').classList.contains('on') && (holdShoot || !!keys[' ']);
  if (keys['e'] && !eHeld && !$('ov').classList.contains('on')) { eHeld = true; input.act = true; input.pulse = true; interact(); }
  if (!keys['e'] && eHeld) { eHeld=false; input.act=false; }

  if (isHost) {
    simulate(dt);
    syncEnemies(S.zoms.map(z=>[z.id,z.x,z.z,z.hp,z.hp<=0,z.rot]));
    snapAcc += dt;
    if (online && snapAcc > 0.06) { snapAcc = 0; Net.send(pack()); }
  } else {
    S.t+=dt;
    // invitado: predicción local + envío de entrada
    const p = S.players[me];
    if (!p.down) {
      const len = Math.hypot(input.mx, input.mz);
      if (len > 0.06) {
        const nx = input.mx / Math.max(1, len), nz = input.mz / Math.max(1, len);
        moveEnt(p, nx * PS * dt, nz * PS * dt, 0.42);
        p.rot = Math.atan2(nx, nz);
      }
    }
    for (const r of ['A', 'B']) {
      const q = S.players[r];
      const k = r === me ? 0.10 : 0.28;
      q.x += (q.ax - q.x) * k; q.z += (q.az - q.z) * k;
    }
    inAcc += dt;
    if (inAcc > 0.05) { inAcc = 0; Net.send({ t: 'i', mx: r2(input.mx), mz: r2(input.mz), sh: input.sh, act: input.act, pu: input.pulse ? 1 : 0 }); input.pulse = false; }
  }

  // pistas e interacción
  hintAcc += dt;
  if (hintAcc > 0.12) {
    hintAcc = 0;
    const t = hintText(nearGuess());
    if (t !== curHint) {
      curHint = t;
      const h = $('hint');
      if (t) { h.textContent = t; h.classList.add('on'); } else h.classList.remove('on');
    }
  }

  renderWorld(dt, now);
  updateHUD();
  renderer.render(scene, camera);
}
let eHeld = false;
function touchActive() { return sid !== null; }

function renderWorld(dt, now) {
  const t = S.t;
  // láseres
  renderLasers(t);
  // puertas
  for (const k of ['D', 'E']) {
    const dm = doorMeshes[k], want = S.doors[k] ? 1 : 0;
    dm.open += (want - dm.open) * Math.min(1, dt * 2.4);
    dm.g.position.y = -dm.open * 3.1;
    dm.g.visible = dm.open < 0.99;
    dm.ring.material.emissiveIntensity = 0.8 + Math.sin(now / 300) * 0.4;
  }
  // salida
  const ex = S.fl.treasure ? 1 : 0;
  exitRing.material.emissiveIntensity += (0.2 + ex * 1.4 - exitRing.material.emissiveIntensity) * Math.min(1, dt * 3);
  exitRing.rotation.z += dt * (ex ? 1.2 : 0.2);
  // avatares
  for (const r of ['A', 'B']) {
    const p = S.players[r], g = avatars[r];
    const rig=g.userData;
    const facing=rig.shot>.16?rig.aimAngle:p.rot;
    animate(g,p.x,p.z,facing,p.down,dt,now*.001);
    rig.label.visible=!p.down;
    pLamp[r].position.set(p.x-.65,3.55,p.z+1.65);
  }
  for(const zm of Object.values(zMeshes)){
    const pos=zm.g.position, k=1-Math.exp(-dt*(isHost?16:9));
    animate(zm.g,pos.x+(zm.tx-pos.x)*k,pos.z+(zm.tz-pos.z)*k,zm.rot,zm.dying,dt,now*.001);
  }
  // objetos
  for (const it of C3.items) {
    const im = itemMeshes[it.id]; if (!im) continue;
    const gone = !!S.taken[it.id];
    im.g.visible = !gone;
    if (gone) continue;
    if (im.spin) { if(im.kind==='note') im.spin.rotation.z=.38+.07*Math.sin(now/600); else im.spin.rotation.y += dt * (im.kind === 'coin' ? 2.2 : 0.6); }
    if (im.glow) { im.glow.material.opacity = 0.5 + Math.sin(now / 420 + it.x) * 0.22; }
  }
  // cámara
  const p = S.players[me];
  const tx = p.x, tz = p.z + .45;
  camLook.x += (tx - camLook.x) * Math.min(1, dt * 5);
  camLook.z += (tz - camLook.z) * Math.min(1, dt * 5);
  camPos.x = camLook.x; const zoom=clamp(.94 / camera.aspect,.86,1.34);
  camPos.z = camLook.z + 10*zoom; camPos.y = 11.7*zoom;
  camera.position.copy(camPos);
  camera.lookAt(camLook.x, 0.6, camLook.z);
  // luces parpadeo
  lamps.forEach((l,i)=>{
    l.userData.base ??= l.intensity;
    l.intensity=l.userData.base*(.96+.04*Math.sin(now/(420+i*93)));
  });
  dust.position.y=.35*Math.sin(now/2200);
}

/* =========================================================
   TEST AUTOMÁTICO (?test=1)
   ========================================================= */
function startTest() {
  const log = [];
  const out = () => {
    let d = document.getElementById('tlog');
    if (!d) { d = document.createElement('div'); d.id = 'tlog'; d.style.cssText = 'position:fixed;left:0;top:0;z-index:9999;font:10px monospace;color:#0f0;background:#000;padding:4px;max-width:100%'; document.body.appendChild(d); }
    d.textContent = log.join(' | '); document.title = 'TEST ' + log.join(' | ');
  };
  const L = s => { log.push(s + ' @' + (S ? S.n : 0)); out(); };
  const steps = [
    [15, () => { L('run=' + running + ' host=' + isHost + ' room=' + roomOf(S.players.B.x)); }],
    [30, () => { const p = S.players.B; p.x = 5.4; p.z = 6.6; L('notaB visible=' + (itemMeshes['notaB'] ? 1 : 0) + ' notaA=' + (itemMeshes['notaA'] ? 0 : 1)); interact(); L('ov=' + ($('ov').classList.contains('on') ? 1 : 0) + ' taken=' + (S.taken.notaB ? 1 : 0) + ' score=' + S.score); closeOv(); }],
    [45, () => { const p = S.players.B; p.x = 17.2; p.z = 16; L('near=' + (nearGuess() ? nearGuess().k : 'none')); hostCheckCode(C3.code, 'B'); L('doorD=' + S.doors.D + ' score=' + S.score); }],
    [60, () => { const p = S.players.B; p.x = 23.4; p.z = 5.4; S.players.A.x = 26; S.players.A.z = 20; }],
    [80, () => { L('spawnB=' + S.fl.spawnedB + ' zoms=' + S.zoms.length + ' inv=' + S.players.B.inv.join('+')); const p = S.players.B; p.hp = 100; p.down = false; const z = S.zoms[0]; if (z) { p.x = z.x + 3; p.z = z.z; } holdShoot = true; L('ammo0=' + p.ammo); }],
    [160, () => { holdShoot = false; L('kills=' + S.kills + ' ammo=' + S.players.B.ammo + ' score=' + S.score); S.zoms = []; for (const id in zMeshes) { scene.remove(zMeshes[id].g); delete zMeshes[id]; } S.players.B.hp = 100; S.players.B.down = false; S.players.A.hp = 100; S.players.A.down = false; S.players.B.x = 33.4; S.players.B.z = 27.4; }],
    [190, () => { L('inv2=' + S.players.B.inv.join('+')); hostCraft('B'); L('craft=' + (S.players.B.inv.includes('palanca') ? 1 : 0) + ' craftBtn=' + ($('craft').classList.contains('hidden') ? 'hid' : 'vis')); }],
    [205, () => { S.players.B.x = 35.6; S.players.B.z = 16; hostOpenE('B'); L('doorE=' + S.doors.E); }],
    [220, () => { S.players.B.x = 50; S.players.B.z = 15.2; hostTreasure('B'); L('treasure=' + S.fl.treasure + ' zoms=' + S.zoms.length + ' score=' + S.score); }],
    [235, () => { S.players.A.x = C3.exitPad.x; S.players.A.z = C3.exitPad.z; S.players.B.x = C3.exitPad.x; S.players.B.z = C3.exitPad.z; }],
    [255, () => { L('over=' + S.over + ' won=' + S.won + ' score=' + S.score + ' endScreen=' + ($('scr-end').classList.contains('on') ? 1 : 0) + ' endTitle=' + $('endTitle').textContent); }]
  ];
  let i = 0, lastN = -99;
  function tick() {
    if (i < steps.length && S && (S.n >= steps[i][0] || S.over) && (S.n >= lastN + 5 || S.over)) {
      try { steps[i][1](); } catch (e) { L('ERR ' + e.message); }
      lastN = S.n; i++;
    }
    if (i < steps.length) setTimeout(tick, 15);
    else L('TESTDONE');
  }
  setTimeout(tick, 100);
}

$('audio').onclick=()=>{$('audio').textContent=Au.toggle()?'Sonido ×':'Sonido ✓';};
$('journal').onclick=()=>{
  const note=C3.items.find(it=>it.only===me && it.kind==='note');
  const inv=S.players[me].inv;
  const list=['tubo','manivela','palanca'].filter(id=>inv.includes(id)).join(' · ');
  openOv('<img class="diaryFace" alt="" src="assets/img/'+(me==='A'?'lucia.webp?v=4':'yousef.webp')+'"><p class="k">Diario de '+evNames[me]+'</p><h3>'+note.title+'</h3><p>'+
    (S.taken[note.id]?note.text:'Busca tu pista en el norte del recibidor.')+
    '</p><p class="k">Inventario compartido</p><p>'+(list||'Sin piezas')+
    (S.fl.treasure?' · Reliquia de oro':'')+'</p><button class="btn primary" id="resume">Continuar</button><button class="btn ghost" id="quit">Salir de la partida</button>');
  $('resume').onclick=closeOv;
  $('quit').onclick=()=>{
    openOv('<h3>¿Abandonar la partida?</h3><p>La sala se cerrará para los dos.</p><button id="stay" class="btn primary">Seguir jugando</button><button id="leaveNow" class="btn ghost">Salir</button>');
    $('stay').onclick=closeOv;
    $('leaveNow').onclick=()=>{running=false;online=false;Net.close();closeOv();Au.music(null);history.replaceState(null,'',location.pathname);show('scr-title');};
  };
};
/* ---------- eventos de menú ---------- */
$('btnCreate').onclick = () => { Au.sfx('success', .4); startHost(); };
$('btnJoin').onclick = () => startJoin($('inCode').value);
$('inCode').addEventListener('keydown', e => { if (e.key === 'Enter') startJoin($('inCode').value); });
$('btnHow').onclick = () => openHow(false);
$('btnCopy').onclick = async () => {
  const v = $('shareLink').value;
  try { await navigator.clipboard.writeText(v); $('btnCopy').textContent = '¡Copiado!'; }
  catch (e) { $('shareLink').select(); document.execCommand('copy'); $('btnCopy').textContent = '¡Copiado!'; }
  setTimeout(() => { $('btnCopy').textContent = 'Copiar'; }, 1600);
};
$('btnShare').onclick = async () => {
  const v = $('shareLink').value;
  if (navigator.share) { try { await navigator.share({ title: 'La aventura de Lucía y Yousef', text: 'Entra a mi escape room: código ' + Net.code, url: v }); } catch (e) {} }
  else $('btnCopy').click();
};
$('btnLeave').onclick = () => { Net.close(); online = false; history.replaceState(null, '', location.pathname); show('scr-title'); };
$('btnAgain').onclick = () => { Net.close(); online = false; running = false; S = null; history.replaceState(null, '', location.pathname); show('scr-title'); };

/* ---------- URL con sala ---------- */
const pre = QS.get('sala');
if (pre) { $('inCode').value = pre.toUpperCase().slice(0, 4); $('joinErr').textContent = 'Pulsa UNIRSE para entrar en la sala ' + pre.toUpperCase(); }

requestAnimationFrame(frame);
if (QS.get('solo') === '1' || QS.get('test') === '1') {
  mode = 'solo'; isHost = true; online = false; me = 'B'; other = 'A';
  startGame();
} else {
  $('scr-title').classList.add('on');
}
