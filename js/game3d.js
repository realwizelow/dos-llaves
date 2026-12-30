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
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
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
const floorTex = makeTex(128, 128, (g, w, h) => {
  g.fillStyle = '#1d1c20'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) {
    const x = Math.random() * w, y = Math.random() * h, s = Math.random() * 3 + 1;
    g.fillStyle = 'rgba(' + (20 + Math.random() * 40 | 0) + ',' + (18 + Math.random() * 34 | 0) + ',' + (22 + Math.random() * 30 | 0) + ',.7)';
    g.fillRect(x, y, s, s);
  }
  g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 3;
  g.strokeRect(1.5, 1.5, w - 3, h - 3);
  g.strokeStyle = 'rgba(120,110,95,.07)'; g.lineWidth = 1;
  g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke();
});
floorTex.repeat.set(MW, MH);
const wallTex = makeTex(128, 128, (g, w, h) => {
  g.fillStyle = '#241f1c'; g.fillRect(0, 0, w, h);
  for (let row = 0; row < 6; row++) {
    for (let col = -1; col < 5; col++) {
      const bw = 34, bh = 21, x = col * bw + (row % 2 ? bw / 2 : 0), y = row * bh;
      g.fillStyle = 'rgba(' + (48 + Math.random() * 26 | 0) + ',' + (38 + Math.random() * 22 | 0) + ',' + (32 + Math.random() * 20 | 0) + ',1)';
      g.fillRect(x + 1, y + 1, bw - 2, bh - 2);
    }
  }
  g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, 0, w, h);
});
const glowTex = makeTex(64, 64, (g, w) => {
  const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
  gr.addColorStop(0, 'rgba(255,235,190,1)'); gr.addColorStop(.35, 'rgba(255,190,110,.55)'); gr.addColorStop(1, 'rgba(255,150,60,0)');
  g.fillStyle = gr; g.fillRect(0, 0, w, w);
});

/* ---------- luces ---------- */
scene.add(new THREE.HemisphereLight(0x7d92bd, 0x14100c, 1.5));
function lamp(x, z, col, inten, dist) {
  const l = new THREE.PointLight(col, inten, dist, 1.7);
  l.position.set(x, 3.1, z); scene.add(l); return l;
}
const lamps = [
  lamp(10, 16, 0xffb264, 70, 30), lamp(7, 6, 0xffb264, 32, 20),
  lamp(28, 16, 0xffb264, 66, 30), lamp(31, 7, 0xffb264, 30, 20),
  lamp(46, 15, 0xff9a5a, 60, 30), lamp(52, 26, 0xffb264, 24, 18)
];
const laserLight = new THREE.PointLight(0xff2a1a, 55, 26, 1.7); laserLight.position.set(44, 2.2, 16); scene.add(laserLight);
const pLamp = { A: new THREE.PointLight(0xffd9a0, 26, 21, 1.55), B: new THREE.PointLight(0xffd9a0, 26, 21, 1.55) };
for (const r of ['A', 'B']) { pLamp[r].position.y = 2.35; scene.add(pLamp[r]); }

/* ---------- suelo ---------- */
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(MW * T, MH * T),
  new THREE.MeshStandardMaterial({ map: floorTex, roughness: .96, metalness: .02 })
);
floor.rotation.x = -Math.PI / 2;
floor.position.set(MW * T / 2, 0, MH * T / 2);
scene.add(floor);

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
        const tex = wallTex.clone(); tex.needsUpdate = true;
        tex.repeat.set(len * T / 2.6, WALL_H / 2.6);
        const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: .95, metalness: .02 }));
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
box(8.5, .05, 5.5, 11.5, .03, 17.5, 0x4a161c);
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
  g.font = 'bold 46px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(28, 18, 200, 60);
  g.fillStyle = color; g.fillText(text.toUpperCase(), 128, 50);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false }));
  s.scale.set(2.2, .82, 1); s.position.y = 2.55;
  return s;
}
function makeAvatar(role) {
  const p = C3.avatars[role];
  const g = new THREE.Group();
  const mat = c => new THREE.MeshStandardMaterial({ color: c, roughness: .78, metalness: .04 });
  const legG = new THREE.CapsuleGeometry(0.115, 0.42, 4, 10), topG = new THREE.CapsuleGeometry(0.245, 0.5, 4, 12);
  const legL = new THREE.Mesh(legG, mat(p.legs)); legL.position.set(-0.14, 0.36, 0);
  const legR = new THREE.Mesh(legG, mat(p.legs)); legR.position.set(0.14, 0.36, 0);
  const torso = new THREE.Mesh(topG, mat(p.top)); torso.position.set(0, 0.98, 0);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.235, 18, 14), mat(p.skin)); head.position.set(0, 1.62, 0);
  const hairMat = mat(p.hair);
  g.add(legL, legR, torso, head);
  if (p.style === 'long') {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.262, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.62), hairMat);
    cap.position.set(0, 1.64, -0.01); g.add(cap);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.78, 0.16), hairMat);
    back.position.set(0, 1.26, -0.19); g.add(back);
    const s1 = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.62, 0.3), hairMat); s1.position.set(-0.22, 1.32, -0.03); g.add(s1);
    const s2 = s1.clone(); s2.position.x = 0.22; g.add(s2);
  } else {
    for (let i = 0; i < 16; i++) {
      const a = i * 2.399, rr = 0.13 + (i % 3) * 0.025;
      const c = new THREE.Mesh(new THREE.SphereGeometry(0.105, 8, 6), hairMat);
      c.position.set(Math.cos(a) * rr, 1.79 + Math.sin(a * 1.7) * 0.055, Math.sin(a) * rr);
      g.add(c);
    }
    const fadeMat = mat(0x3b2c23);
    const f1 = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), fadeMat); f1.scale.set(.5, .9, 1); f1.position.set(-0.2, 1.6, 0); g.add(f1);
    const f2 = f1.clone(); f2.position.x = 0.2; g.add(f2);
  }
  const eyeMat = new THREE.MeshStandardMaterial({ color: p.eye, emissive: p.eye, emissiveIntensity: .35, roughness: .3 });
  const e1 = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 6), eyeMat); e1.position.set(-0.085, 1.64, 0.205);
  const e2 = e1.clone(); e2.position.x = 0.085; g.add(e1, e2);
  const browMat = mat(0x1a1210);
  const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.022, 0.03), browMat); b1.position.set(-0.085, 1.71, 0.205);
  const b2 = b1.clone(); b2.position.x = 0.085; g.add(b1, b2);
  g.add(nameSprite(p.name, role === me ? '#ffd489' : '#bcd6f0'));
  g.userData = { legL, legR, torso };
  scene.add(g);
  return g;
}
const avatars = { A: makeAvatar('A'), B: makeAvatar('B') };

function makeZombie() {
  const g = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color: 0x6d7a55, roughness: .9 });
  const cloth = new THREE.MeshStandardMaterial({ color: 0x3a3f33, roughness: .95 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 0.62, 4, 10), cloth); body.position.y = 1.0; g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.25, 14, 10), skin); head.position.set(0, 1.66, 0.02); g.add(head);
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.09, 0.2), skin); jaw.position.set(0, 1.54, 0.16); g.add(jaw);
  const eyeM = new THREE.MeshBasicMaterial({ color: 0xff2a1a });
  const e1 = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 5), eyeM); e1.position.set(-0.09, 1.7, 0.22);
  const e2 = e1.clone(); e2.position.x = 0.09; g.add(e1, e2);
  const armG = new THREE.CapsuleGeometry(0.075, 0.55, 4, 8);
  const a1 = new THREE.Mesh(armG, skin); a1.position.set(-0.3, 1.2, 0.3); a1.rotation.x = 1.15;
  const a2 = new THREE.Mesh(armG, skin); a2.position.set(0.3, 1.2, 0.3); a2.rotation.x = 1.15; g.add(a1, a2);
  g.userData = { body, head, armL: a1, armR: a2, arms: [a1, a2] };
  scene.add(g);
  return g;
}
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
      box(1.5, 0.9, 1.5, it.x, 0.45, it.z, 0x3a2e22, true);
      spin = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.62, 1.05), new THREE.MeshStandardMaterial({ color: 0xffc03a, emissive: 0x8a5c0a, emissiveIntensity: .9, metalness: .85, roughness: .25 }));
      spin.position.y = 1.22; g.add(spin);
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
  if (role === (isHost ? 'B' : 'A')) return input;
  return guestIn;
}
function damage(role, amt) {
  const p = S.players[role];
  if (!p || p.down || S.over) return;
  p.hp = Math.max(0, p.hp - amt);
  p.lastHit = S.t;
  if (role === me) { evFlash(); Au.sfx('scare', .35); }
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
  if (p.ammo <= 0) { if (role === me) { toast('Sin balas. Busca cajas de munición.'); Au.sfx('wrong', .5); } return; }
  let best = null, bd = 15;
  for (const z of S.zoms) {
    if (z.hp <= 0) continue;
    const d = Math.hypot(z.x - p.x, z.z - p.z);
    if (d < bd) { bd = d; best = z; }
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
      p.inv.push(it.id); S.score += it.score || 50;
      hostEvent({ k: 'toast', txt: C3.items.find(x => x.id === it.id).title + ' recogido' + (p.inv.includes('tubo') && p.inv.includes('manivela') ? '. Ya podéis FABRICAR la palanca.' : ''), good: true, sfx: 'pickup' });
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
  p.inv = p.inv.filter(i => i !== 'tubo' && i !== 'manivela');
  p.inv.push('palanca'); S.score += 80;
  hostEvent({ k: 'ok', txt: 'PALANCA fabricada. Ya puedes abrir la puerta del taller.', sfx: 'success' });
}
function hostOpenE(role) {
  const p = S.players[role];
  if (S.doors.E || p.down) return;
  if (!p.inv.includes('palanca')) { hostEvent({ k: 'toast', txt: 'La puerta del taller tiene un engranaje: necesita una palanca.', who: role }); return; }
  S.doors.E = true; S.fl.openedE = true; S.score += 200;
  hostEvent({ k: 'ok', txt: 'La palanca gira. La puerta del taller se abre chirriando.', sfx: 'door' });
}
function hostTreasure(role) {
  const p = S.players[role];
  if (S.fl.treasure || p.down) return;
  S.taken['cofre'] = true; S.fl.treasure = true; S.fl.alarm = true; S.score += 1000; S.got++;
  spawnZoms(C3.spawns.alarm);
  hostEvent({ k: 'alarm', txt: '¡PIEZA DE ORO! La alarma aúlla y los pasillos se llenan de pasos. ¡Volved al recibidor y salid por la puerta principal los DOS!' });
}
function hostRevive(role) {
  const p = S.players[role], q = S.players[role === 'A' ? 'B' : 'A'];
  if (!p.down) { p.revT = 0; return; }
  if (q.down) { p.revT = 0; return; }
  if (Math.hypot(p.x - q.x, p.z - q.z) > 1.9) { p.revT = 0; return; }
  p.revT += 0.016 * 4;
  if (p.revT >= 1) {
    p.down = false; p.hp = 55; p.revT = 0;
    hostEvent({ k: 'ok', txt: C3.avatars[role].name + ' vuelve a moverse. ' + C3.avatars[p === S.players.A ? 'B' : 'A'].name + ' le ha reanimado.', sfx: 'success' });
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
    if (p.down) { p.revT = p.revT; continue; }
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
    if (inp.act) hostRevive(role); else p.revT = 0;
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
  handleEvent(ev);
  if (online && isHost) Net.send(ev);
}
function toast(txt, bad, good) {
  const d = document.createElement('div');
  d.className = 'toast' + (bad ? ' bad' : good ? ' good' : '');
  d.textContent = txt;
  $('toasts').appendChild(d);
  setTimeout(() => { d.style.opacity = '0'; d.style.transition = 'opacity .4s'; }, 4200);
  setTimeout(() => { try { d.remove(); } catch (e) {} }, 4800);
  while ($('toasts').children.length > 4) $('toasts').firstChild.remove();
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
  const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(p.x, 1.25, p.z), new THREE.Vector3(to.x, 1.2, to.z)]);
  const ln = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0xffd27a, transparent: true, opacity: .95 }));
  scene.add(ln);
  setTimeout(() => { scene.remove(ln); geo.dispose(); }, 110);
}
const evNames = { A: 'Luz', B: 'Sombra' };
function handleEvent(ev) {
  if (!ev || !ev.k) return;
  if (ev.k === 'toast') {
    if (ev.who && ev.who !== me) return;
    toast(ev.txt, ev.bad, ev.good);
    if (ev.sfx) Au.sfx(ev.sfx, .6);
  } else if (ev.k === 'ok') { toast(ev.txt, false, true); if (ev.sfx) Au.sfx(ev.sfx, .7); }
  else if (ev.k === 'wrong') { if (!ev.who || ev.who === me) { toast(ev.txt, true); Au.sfx('wrong', .7); shakeScreen(); } }
  else if (ev.k === 'shot') { if (ev.r !== me) Au.sfx('tick', .5); tracer(ev.r, ev); }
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
    t: 's', tm: Math.round(S.timeLeft), sc: S.score, kl: S.kills, gt: S.got,
    p: { A: [r2(p.A.x), r2(p.A.z), Math.round(p.A.hp), p.A.down ? 1 : 0, p.A.ammo, r2(p.A.rot), p.A.inv.join(',')],
         B: [r2(p.B.x), r2(p.B.z), Math.round(p.B.hp), p.B.down ? 1 : 0, p.B.ammo, r2(p.B.rot), p.B.inv.join(',')] },
    z: S.zoms.map(z => [z.id, r2(z.x), r2(z.z), Math.max(0, Math.round(z.hp)), z.hp <= 0 ? 1 : 0, r2(z.rot)]),
    tk: Object.keys(S.taken),
    dr: [S.doors.D ? 1 : 0, S.doors.E ? 1 : 0],
    fl: [S.fl.spawnedB, S.fl.spawnedC, S.fl.treasure, S.fl.alarm, S.fl.openedD, S.fl.openedE]
  };
}
function applySnap(m) {
  if (!S) return;
  S.timeLeft = m.tm; S.score = m.sc; S.kills = m.kl; S.got = m.gt;
  for (const r of ['A', 'B']) {
    const a = m.p[r], p = S.players[r];
    p.ax = a[0]; p.az = a[1]; p.hp = a[2]; p.down = !!a[3]; p.ammo = a[4]; p.rot = a[5];
    if (r !== me) p.inv = a[6] ? a[6].split(',') : [];
    else { const inv = a[6] ? a[6].split(',') : []; if (p.inv.length !== inv.length || inv.some(x => !p.inv.includes(x))) p.inv = inv; }
    if (r !== me) { if (!p._init) { p.x = a[0]; p.z = a[1]; p._init = true; } }
    else { if (!p._init) { p.x = a[0]; p.z = a[1]; p._init = true; } }
  }
  // zombis
  const seen = {};
  for (const z of m.z) {
    seen[z[0]] = 1;
    let zm = zMeshes[z[0]];
    if (!zm) { zm = zMeshes[z[0]] = { g: makeZombie(), tx: z[1], tz: z[2], rot: z[5], dead: 0, hp: z[3] }; zm.g.position.set(z[1], 0, z[2]); }
    zm.tx = z[1]; zm.tz = z[2]; zm.rot = z[5]; zm.hp = z[3]; zm.dying = !!z[4];
    zm.dirty = true;
  }
  for (const id in zMeshes) {
    const zm = zMeshes[id];
    if (!seen[id]) {
      if (zm.dying) { zm.g.position.y -= 0.12; zm.g.rotation.x = Math.min(1.5, zm.g.rotation.x + 0.2); }
      else { scene.remove(zm.g); delete zMeshes[id]; }
    }
  }
  S.taken = {}; for (const id of m.tk) S.taken[id] = true;
  S.doors.D = !!m.dr[0]; S.doors.E = !!m.dr[1];
  S.fl.spawnedB = !!m.fl[0]; S.fl.spawnedC = !!m.fl[1]; S.fl.treasure = !!m.fl[2]; S.fl.alarm = !!m.fl[3]; S.fl.openedD = !!m.fl[4]; S.fl.openedE = !!m.fl[5];
}
function onNet(kind, data) {
  if (kind === 'ready') { $('lobbyStatus').textContent = 'Sala lista. Esperando a que entre tu pareja…'; }
  else if (kind === 'guest') { $('lobbyStatus').textContent = '¡Ya está dentro! Empezando…'; readyStart(); }
  else if (kind === 'ok') { readyStart(); }
  else if (kind === 'guestgone') { if (running) toast('Tu pareja se ha desconectado.', true); }
  else if (kind === 'hostgone') { if (running) toast('Se perdió la conexión con la sala.', true); }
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
  if (!m || !m.t) return;
  if (m.t === 's') { applySnap(m); return; }
  if (m.t === 'i' && isHost) { guestIn.mx = m.mx; guestIn.mz = m.mz; guestIn.sh = !!m.sh; guestIn.act = !!m.act; if (m.pu) guestIn.pulse = true; return; }
  if (m.t === 'code' && isHost) { hostCheckCode(m.v, 'A'); return; }
  if (m.t === 'openE' && isHost) { hostOpenE('A'); return; }
  if (m.t === 'craft' && isHost) { hostCraft('A'); return; }
  if (m.t === 'treasure' && isHost) { hostTreasure('A'); return; }
  if (m.t === 'take' && isHost) { hostTake('A', m.id); return; }
  if (Array.isArray(m)) { /* reservado */ }
  if (m.k) handleEvent(m);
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
  $('lobbyRole').textContent = 'Eres Sombra · tu pareja será Luz';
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
  if (running) return;
  setTimeout(() => startGame(), 600);
}
function startGame() {
  S = newState();
  S.players.A.x = C3.start.A.x; S.players.A.z = C3.start.A.z; S.players.A.ax = S.players.A.x; S.players.A.az = S.players.A.z;
  S.players.B.x = C3.start.B.x; S.players.B.z = C3.start.B.z; S.players.B.ax = S.players.B.x; S.players.B.az = S.players.B.z;
  for (const id in itemMeshes) { if (itemMeshes[id].g.parent) scene.remove(itemMeshes[id].g); }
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
  if (QS.get('test') === '1') startTest();
}

/* ---------- fin ---------- */
function showEnd(ev) {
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
    ? (ev.why || '') + ' Con la pieza de oro en la mano y las dos mitades de la llave, la verja de Villa Aldana se abre por primera vez en setenta años.'
    : (ev.why || 'La puerta no se abre desde dentro.') + ' Los relojes vuelven a latir cuando ya no queda nadie para oírlos.';
  show('scr-end');
  Net.close(); online = false;
}

/* =========================================================
   INTERFAZ / ENTRADA
   ========================================================= */
const input = { mx: 0, mz: 0, sh: false, act: false, pulse: false };
const keys = {};
addEventListener('keydown', e => { keys[e.key.toLowerCase()] = true; if (e.key === ' ') e.preventDefault(); });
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
  stick.classList.add('on');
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
function openOv(html) { $('sheet').innerHTML = html; $('ov').classList.add('on'); }
function closeOv() { $('ov').classList.remove('on'); $('sheet').innerHTML = ''; }
$('ov').addEventListener('click', e => { if (e.target.id === 'ov') closeOv(); });

function openHow(first) {
  let h = '<p class="k">' + (first ? 'Antes de empezar' : 'Cómo se juega') + '</p><h3>Dos Llaves en 30 segundos</h3><div class="steps">';
  C3.howto.forEach((s, i) => { h += '<div class="step"><b class="num">' + (i + 1) + '</b><div><b>' + s[0] + '</b><span>' + s[1] + '</span></div></div>'; });
  h += '</div><button class="btn primary" id="howClose">' + (first ? 'Entendido, empezar' : 'Cerrar') + '</button>';
  openOv(h);
  $('howClose').onclick = closeOv;
}
function openNote(it) {
  openOv('<p class="k">' + evNames[it.only] + ' ve esto</p><h3>' + it.title + '</h3><p>' + it.text + '</p><div class="row"><button class="btn primary" id="ntClose">Guardar pista</button></div>');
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
    if (!p.inv.includes('palanca')) { toast('La puerta del taller tiene un engranaje: necesita una palanca.', true); Au.sfx('locked', .6); return; }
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
  if (oi !== lastObj) { lastObj = oi; $('obj').textContent = C3.objectives[oi]; }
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
  if (!running || !S) { renderer.render(scene, camera); return; }

  // entrada local
  if (!document.querySelector('#ov.on')) {
    if (!readKeys() && sid === null && !touchActive()) { /* deja input.mx/mz como esté del joystick */ }
  } else { input.mx = 0; input.mz = 0; }
  input.sh = holdShoot || !!keys[' '];
  if (keys['e'] && !eHeld) { eHeld = true; input.act = true; input.pulse = true; interact(); }
  if (!keys['e']) eHeld = false;

  if (isHost) {
    simulate(dt);
    snapAcc += dt;
    if (online && snapAcc > 0.06) { snapAcc = 0; Net.send(pack()); }
  } else {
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
  const t = S.t || now / 1000;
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
    g.position.set(p.x, 0, p.z);
    pLamp[r].position.x = p.x; pLamp[r].position.z = p.z;
    g.rotation.y += (p.rot - g.rotation.y) * Math.min(1, dt * 9);
    const moving = isHost ? (Math.hypot(p.ax - p.x, p.az - p.z) >= 0) : false;
    const moving2 = Math.abs(input.mx) + Math.abs(input.mz) > 0.1 && r === me;
    const bob = (moving2 || moving) ? Math.sin(now / 130) * 0.06 : 0;
    g.position.y = p.down ? -0.55 : bob;
    g.rotation.x = p.down ? -1.35 : 0;
    g.visible = true;
    g.userData.legL.rotation.x = moving2 || moving ? Math.sin(now / 130) * 0.5 : 0;
    g.userData.legR.rotation.x = -g.userData.legL.rotation.x;
    if (r === other && online && !isHost) {
      // suavizado ya aplicado arriba
    }
  }
  // zombis
  for (const id in zMeshes) {
    const zm = zMeshes[id];
    zm.g.position.x += (zm.tx - zm.g.position.x) * Math.min(1, dt * (isHost ? 16 : 8));
    zm.g.position.z += (zm.tz - zm.g.position.z) * Math.min(1, dt * (isHost ? 16 : 8));
    zm.g.rotation.y += (zm.rot - zm.g.rotation.y) * Math.min(1, dt * 8);
    const sw = Math.sin(now / 170 + (+id)) * 0.35;
    zm.g.userData.armL.rotation.x = 1.15 + sw; zm.g.userData.armR.rotation.x = 1.15 - sw;
    zm.g.rotation.z = Math.sin(now / 220 + (+id)) * 0.06;
    const flash = zm.hurt > 0;
    if (zm.dying) { zm.g.rotation.x = Math.min(1.45, zm.g.rotation.x + dt * 3.2); zm.g.position.y -= dt * 0.5; }
  }
  // recoger hurt de la simulación al render
  for (const z of S.zoms) { if (zMeshes[z.id]) zMeshes[z.id].hurt = z.hurt > 0 ? 1 : 0; }

  // objetos
  for (const it of C3.items) {
    const im = itemMeshes[it.id]; if (!im) continue;
    const gone = !!S.taken[it.id];
    im.g.visible = !gone;
    if (gone) continue;
    if (im.spin) { im.spin.rotation.y += dt * (im.kind === 'coin' ? 2.2 : 0.6); }
    if (im.glow) { im.glow.material.opacity = 0.5 + Math.sin(now / 420 + it.x) * 0.22; }
  }
  // cámara
  const p = S.players[me];
  const tx = p.x, tz = p.z + 2;
  camLook.x += (tx - camLook.x) * Math.min(1, dt * 5);
  camLook.z += (tz - camLook.z) * Math.min(1, dt * 5);
  camPos.x = camLook.x; camPos.z = camLook.z + 15.5; camPos.y = 23.5;
  camera.position.copy(camPos);
  camera.lookAt(camLook.x, 0.6, camLook.z);
  // luces parpadeo
  lamps.forEach((l, i) => { l.intensity = l.userData.base = (l.userData.base || l.intensity) * 0 + ((l.userData.base || (l.userData.base = l.intensity)) ) * (0.92 + Math.sin(now / (600 + i * 170)) * 0.08); });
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
    if (i < steps.length && S && S.n >= steps[i][0] && (S.n >= lastN + 5 || S.over)) {
      try { steps[i][1](); } catch (e) { L('ERR ' + e.message); }
      lastN = S.n; i++;
    }
    if (i < steps.length) setTimeout(tick, 15);
    else L('TESTDONE');
  }
  setTimeout(tick, 100);
}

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
  if (navigator.share) { try { await navigator.share({ title: 'Dos Llaves', text: 'Entra a mi escape room: código ' + Net.code, url: v }); } catch (e) {} }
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
