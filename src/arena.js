import * as THREE from 'three';

export const ARENA_HALF = 40;
export const START = { x: 0, z: 34 };
export const EXIT = { x: 0, z: -34 };

function makeCanvas(size) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return [c, c.getContext('2d')];
}

// Desert (west) | dirt road (center) | jungle (east)
function groundTexture() {
  const [c, x] = makeCanvas(1024);
  const s = 1024 / (ARENA_HALF * 2); // px per world unit
  // desert sand (left of x=-4)
  x.fillStyle = '#b6935c';
  x.fillRect(0, 0, (ARENA_HALF - 4) * s + 512 - 512, 1024);
  // jungle base (right of x=+4)
  x.fillStyle = '#1c2a1c';
  x.fillRect(512 + 4 * s, 0, 1024 - (512 + 4 * s), 1024);
  // desert speckles
  for (let i = 0; i < 2600; i++) {
    const px = Math.random() * (512 - 4 * s);
    const py = Math.random() * 1024;
    x.fillStyle = Math.random() < 0.5 ? 'rgba(120,92,48,0.35)' : 'rgba(214,186,132,0.4)';
    x.fillRect(px, py, 2 + Math.random() * 3, 2 + Math.random() * 3);
  }
  // jungle leaf speckles
  for (let i = 0; i < 2600; i++) {
    const px = 512 + 4 * s + Math.random() * (512 - 4 * s);
    const py = Math.random() * 1024;
    x.fillStyle = Math.random() < 0.5 ? 'rgba(34,54,30,0.5)' : 'rgba(46,74,36,0.4)';
    x.fillRect(px, py, 3 + Math.random() * 4, 3 + Math.random() * 4);
  }
  // dirt road center strip x=-4..4
  x.fillStyle = '#6a583f';
  x.fillRect(512 - 4 * s, 0, 8 * s, 1024);
  x.fillStyle = 'rgba(60,50,34,0.6)';
  for (let y = 0; y < 1024; y += 14) {
    x.fillRect(512 - 4 * s, y, 3, 8);
    x.fillRect(512 + 4 * s - 3, y, 3, 8);
  }
  // dashed center line
  x.fillStyle = 'rgba(216,200,144,0.75)';
  for (let y = 0; y < 1024; y += 64) {
    x.fillRect(512 - 4, y, 8, 34);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function crateTexture() {
  const [c, x] = makeCanvas(128);
  x.fillStyle = '#6d5a33';
  x.fillRect(0, 0, 128, 128);
  x.strokeStyle = 'rgba(0,0,0,0.45)';
  x.lineWidth = 6;
  x.strokeRect(3, 3, 122, 122);
  x.strokeStyle = 'rgba(255,244,200,0.18)';
  x.lineWidth = 2;
  x.strokeRect(10, 10, 108, 108);
  x.beginPath(); x.moveTo(8, 8); x.lineTo(120, 120); x.stroke();
  x.beginPath(); x.moveTo(120, 8); x.lineTo(8, 120); x.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function padTexture(color) {
  const [c, x] = makeCanvas(128);
  x.fillStyle = 'rgba(0,0,0,0.0)';
  x.fillRect(0, 0, 128, 128);
  x.strokeStyle = color; x.lineWidth = 6;
  x.strokeRect(6, 6, 116, 116);
  x.strokeStyle = 'rgba(255,255,255,0.35)'; x.lineWidth = 2;
  x.strokeRect(16, 16, 96, 96);
  x.beginPath(); x.arc(64, 64, 30, 0, Math.PI * 2); x.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function textSprite(label, color, size = 256) {
  const [c, x] = makeCanvas(size, size / 2);
  x.font = `900 ${size / 3}px monospace`;
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.shadowColor = color; x.shadowBlur = 18;
  x.fillStyle = color;
  x.fillText(label, size / 2, size / 4);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(7, 3.5, 1);
  return sp;
}

function box(w, h, d, color, rough = 0.85, metal = 0.05) {
  return new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal })
  );
}

function addShadow(m) { m.castShadow = true; m.receiveShadow = true; return m; }

// triangular A-frame tent (extruded prism)
function makeTent(len = 4.6, halfW = 1.7, height = 2.0, color = 0x707a52) {
  const shape = new THREE.Shape();
  shape.moveTo(-halfW, 0); shape.lineTo(halfW, 0); shape.lineTo(0, height); shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: len, bevelEnabled: false });
  geo.translate(0, 0, -len / 2);
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.9, metalness: 0.02 }));
  mesh.castShadow = true; mesh.receiveShadow = true;
  return mesh;
}

function makePalm() {
  const g = new THREE.Group();
  const trunk = addShadow(new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.3, 3.4, 7),
    new THREE.MeshStandardMaterial({ color: 0x6e5335, roughness: 0.95 })
  ));
  trunk.position.y = 1.7;
  trunk.rotation.z = 0.08;
  g.add(trunk);
  const frondMat = new THREE.MeshStandardMaterial({ color: 0x2e5a2a, roughness: 0.85 });
  g.userData.largeBuilding = true; // 4.4m tall: grenades must not clear it
  for (let i = 0; i < 6; i++) {
    const frond = new THREE.Mesh(
      new THREE.ConeGeometry(0.5, 2.4, 4, 1, true),
      frondMat
    );
    frond.scale.set(1, 1, 0.28);
    const a = (i / 6) * Math.PI * 2;
    frond.position.set(Math.cos(a) * 0.9, 3.45, Math.sin(a) * 0.9);
    frond.rotation.set(Math.sin(a) * 1.15, 0, Math.cos(a) * 1.15);
    frond.castShadow = true;
    g.add(frond);
  }
  return g;
}

function makeBush() {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0x26401f, roughness: 0.95 });
  for (let i = 0; i < 3; i++) {
    const s = new THREE.Mesh(new THREE.IcosahedronGeometry(0.7 + Math.random() * 0.5, 1), mat);
    s.position.set((Math.random() - 0.5) * 1.1, 0.5 + Math.random() * 0.35, (Math.random() - 0.5) * 1.1);
    s.scale.y = 0.75;
    s.castShadow = true;
    g.add(s);
  }
  return g;
}

function makeCactus() {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0x3e6b37, roughness: 0.85 });
  const body = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.4, 1.9, 8), mat));
  body.position.y = 0.95; g.add(body);
  const armL = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.9, 7), mat));
  armL.position.set(-0.42, 1.25, 0); armL.rotation.z = 1.1; g.add(armL);
  const armR = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.7, 7), mat));
  armR.position.set(0.4, 1.0, 0); armR.rotation.z = -1.1; g.add(armR);
  return g;
}

function makeJeep() {
  const g = new THREE.Group();
  const olive = new THREE.MeshStandardMaterial({ color: 0x4d5a3e, roughness: 0.6, metalness: 0.35 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x23282c, roughness: 0.55, metalness: 0.5 });
  const hull = addShadow(new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.65, 4.2), olive));
  hull.position.y = 0.72; g.add(hull);
  const cab = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.72, 1.9), dark));
  cab.position.set(0, 1.32, -0.5); g.add(cab);
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.5, 0.08), new THREE.MeshStandardMaterial({ color: 0x9adfe8, roughness: 0.1, metalness: 0.6, emissive: 0x2a5a66, emissiveIntensity: 0.6 }));
  windshield.position.set(0, 1.32, 0.48); g.add(windshield);
  const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.32, 10);
  wheelGeo.rotateZ(Math.PI / 2);
  for (const [wx, wz] of [[-1.02, 1.35], [1.02, 1.35], [-1.02, -1.35], [1.02, -1.35]]) {
    const w = addShadow(new THREE.Mesh(wheelGeo, dark));
    w.position.set(wx, 0.42, wz); g.add(w);
  }
  return g;
}

function makeTank() {
  const g = new THREE.Group();
  const olive = new THREE.MeshStandardMaterial({ color: 0x3f4a34, roughness: 0.55, metalness: 0.45 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1e2320, roughness: 0.5, metalness: 0.5 });
  const hull = addShadow(new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.85, 4.6), olive));
  hull.position.y = 0.78; g.add(hull);
  const turret = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.92, 1.05, 0.62, 10), olive));
  turret.position.set(0, 1.42, 0.35); g.add(turret);
  const barrel = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 2.3), dark));
  barrel.position.set(0, 1.45, -1.55); g.add(barrel);
  const wheelGeo = new THREE.CylinderGeometry(0.52, 0.52, 0.4, 10);
  wheelGeo.rotateZ(Math.PI / 2);
  for (const wz of [-1.45, -0.5, 0.5, 1.45]) {
    for (const wx of [-1.25, 1.25]) {
      const w = addShadow(new THREE.Mesh(wheelGeo, dark));
      w.position.set(wx, 0.52, wz); g.add(w);
    }
  }
  return g;
}

function makeBarracks() {
  const g = new THREE.Group();
  const body = addShadow(new THREE.Mesh(new THREE.BoxGeometry(12.6, 3.0, 7.4), new THREE.MeshStandardMaterial({ color: 0x4e4c3e, roughness: 0.9, metalness: 0.1 })));
  body.position.y = 1.5; g.add(body);
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x5d6a72, roughness: 0.55, metalness: 0.4 });
  const roofL = addShadow(new THREE.Mesh(new THREE.BoxGeometry(12.9, 0.22, 4.15), roofMat));
  roofL.position.set(0, 3.55, -1.82); roofL.rotation.x = 0.42; g.add(roofL);
  const roofR = addShadow(new THREE.Mesh(new THREE.BoxGeometry(12.9, 0.22, 4.15), roofMat));
  roofR.position.set(0, 3.55, 1.82); roofR.rotation.x = -0.42; g.add(roofR);
  const door = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.1, 0.2), new THREE.MeshStandardMaterial({ color: 0x1c1f24, roughness: 0.7 }));
  door.position.set(0, 1.05, 3.72); g.add(door);
  const windowMat = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0xffc46a, emissiveIntensity: 1.7, roughness: 0.3 });
  for (const wx of [-4.2, -1.6, 3.2]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.8, 0.12), windowMat);
    win.position.set(wx, 1.9, 3.72); g.add(win);
  }
  return g;
}

function makeWatchtower() {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x5d4a30, roughness: 0.95 });
  for (const [lx, lz] of [[-0.85, -0.85], [0.85, -0.85], [-0.85, 0.85], [0.85, 0.85]]) {
    const leg = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.6, 0.28), wood));
    leg.position.set(lx, 1.8, lz); g.add(leg);
  }
  const deck = addShadow(new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.25, 2.2), wood));
  deck.position.y = 3.65; g.add(deck);
  const roof = addShadow(new THREE.Mesh(new THREE.ConeGeometry(1.8, 1.1, 4), new THREE.MeshStandardMaterial({ color: 0x39424a, roughness: 0.6, metalness: 0.35 })));
  roof.position.y = 4.75; roof.rotation.y = Math.PI / 4; g.add(roof);
  const rail = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.35, 0.12), wood);
  rail.position.set(0, 4.05, 1.1); g.add(rail);
  const rail2 = rail.clone(); rail2.position.z = -1.1; g.add(rail2);
  const rail3 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.35, 2.2), wood);
  rail3.position.set(1.1, 4.05, 0); g.add(rail3);
  const rail4 = rail3.clone(); rail4.position.x = -1.1; g.add(rail4);
  return g;
}

// ---- Additional decor ----
function makeBarrelCluster() {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0x5d6a3a, roughness: 0.6, metalness: 0.35 });
  const rim = new THREE.MeshStandardMaterial({ color: 0x2c3320, roughness: 0.55, metalness: 0.3 });
  for (const [bx, bz] of [[0, 0], [0.78, 0.32], [0.36, 0.86]]) {
    const body = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.05, 12), mat));
    body.position.set(bx, 0.52, bz); g.add(body);
    for (const ry of [0.16, 0.9]) {
      const r = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.045, 6, 16), rim);
      r.rotation.x = Math.PI / 2; r.position.set(bx, ry, bz); g.add(r);
    }
  }
  return g;
}

function makeRock() {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0x857a64, roughness: 0.96 });
  for (let i = 0; i < 3; i++) {
    const s = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55 + Math.random() * 0.45, 0), mat);
    s.position.set((Math.random() - 0.5) * 1.2, 0.34 + Math.random() * 0.26, (Math.random() - 0.5) * 1.2);
    s.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    s.scale.y = 0.55 + Math.random() * 0.3;
    addShadow(s);
    g.add(s);
  }
  return g;
}

function makeSandbags() {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0x8b7a4e, roughness: 0.95 });
  for (let i = 0; i < 5; i++) {
    const b = addShadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 0.55, 4, 8), mat));
    b.rotation.z = Math.PI / 2;
    b.position.set((i - 2) * 0.58, 0.25, i % 2 === 0 ? 0 : 0.34);
    g.add(b);
  }
  for (let i = 0; i < 4; i++) {
    const c = addShadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.5, 4, 8), mat));
    c.rotation.z = Math.PI / 2;
    c.position.set((i - 1.5) * 0.58, 0.72, 0.17);
    g.add(c);
  }
  for (let i = 0; i < 3; i++) {
    const d = addShadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.5, 4, 8), mat));
    d.rotation.z = Math.PI / 2;
    d.position.set((i - 1) * 0.62, 1.18, 0.1);
    g.add(d);
  }
  return g;
}

function makeWreck() {
  const g = new THREE.Group();
  const rust = new THREE.MeshStandardMaterial({ color: 0x6b4a2e, roughness: 0.85, metalness: 0.25 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1c1f22, roughness: 0.6, metalness: 0.4 });
  const hull = addShadow(new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.7, 4.0), rust));
  hull.position.y = 0.6; hull.rotation.z = 0.07; g.add(hull);
  const cab = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.62, 1.6), dark));
  cab.position.set(0, 1.05, -0.7); cab.rotation.z = 0.13; g.add(cab);
  const wheelGeo = new THREE.CylinderGeometry(0.4, 0.4, 0.3, 10); wheelGeo.rotateZ(Math.PI / 2);
  for (const [wx, wz] of [[-1.0, 1.3], [1.0, 1.3], [-1.0, -1.3]]) {
    const w = addShadow(new THREE.Mesh(wheelGeo, dark));
    w.position.set(wx, 0.4, wz);
    if (wz < 0) w.rotation.x = 0.55;
    g.add(w);
  }
  return g;
}

function makeTruck() {
  const g = new THREE.Group();
  const olive = new THREE.MeshStandardMaterial({ color: 0x49543c, roughness: 0.6, metalness: 0.35 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x22262a, roughness: 0.6, metalness: 0.4 });
  const cab = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.15, 1.5), olive));
  cab.position.set(0, 1.05, 2.0); g.add(cab);
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.55, 0.1), new THREE.MeshStandardMaterial({ color: 0x9adfe8, roughness: 0.15, metalness: 0.5, emissive: 0x2a5a66, emissiveIntensity: 0.5 }));
  windshield.position.set(0, 1.35, 2.62); g.add(windshield);
  const bed = addShadow(new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.22, 3.4), dark));
  bed.position.set(0, 0.95, -0.6); g.add(bed);
  const wheelGeo = new THREE.CylinderGeometry(0.44, 0.44, 0.3, 10); wheelGeo.rotateZ(Math.PI / 2);
  for (const [wx, wz] of [[-1.02, 1.85], [1.02, 1.85], [-1.02, -1.55], [1.02, -1.55], [-1.02, 0.45], [1.02, 0.45]]) {
    const w = addShadow(new THREE.Mesh(wheelGeo, dark));
    w.position.set(wx, 0.44, wz); g.add(w);
  }
  const load = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.9, 1.6), new THREE.MeshStandardMaterial({ color: 0x6d5a33, roughness: 0.9 })));
  load.position.set(0, 1.46, -0.6); g.add(load);
  return g;
}

function makeBunker() {
  const g = new THREE.Group();
  const conc = new THREE.MeshStandardMaterial({ color: 0x6a6d68, roughness: 0.9, metalness: 0.05 });
  const dome = addShadow(new THREE.Mesh(new THREE.SphereGeometry(2.0, 14, 9, 0, Math.PI * 2, 0, Math.PI / 2), conc));
  dome.position.y = 0.05; g.add(dome);
  const slit = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.5, 0.26), new THREE.MeshStandardMaterial({ color: 0x0c0e11, roughness: 0.7 }));
  slit.position.set(0, 0.85, 1.82); g.add(slit);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(2.02, 0.1, 6, 18), new THREE.MeshStandardMaterial({ color: 0x4a4d48, roughness: 0.9 }));
  rim.rotation.x = Math.PI / 2; rim.position.y = 0.12; g.add(rim);
  return g;
}

function makePillar() {
  const g = new THREE.Group();
  const pole = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.68, 4.4, 10), new THREE.MeshStandardMaterial({ color: 0x55524a, roughness: 0.85 })));
  pole.position.y = 2.2; g.add(pole);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.4, 10), new THREE.MeshStandardMaterial({ color: 0xffb02e, emissive: 0xffb02e, emissiveIntensity: 0.55, roughness: 0.5 }));
  band.position.y = 3.7; g.add(band);
  g.userData.largeBuilding = true; // 4.4m tall: grenades must not clear it
  return g;
}

function obstacleRect(minX, maxX, minZ, maxZ, mesh) {
  return { minX, maxX, minZ, maxZ, mesh };
}

export function buildMap(scene) {
  const walls = [];
  const obstacles = [];

  // Floor
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(ARENA_HALF * 2, ARENA_HALF * 2),
    new THREE.MeshStandardMaterial({ map: groundTexture(), roughness: 0.96, metalness: 0.02 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // Backdrop apron
  const apron = new THREE.Mesh(
    new THREE.PlaneGeometry(600, 600),
    new THREE.MeshStandardMaterial({ color: 0x141a12, roughness: 1 })
  );
  apron.rotation.x = -Math.PI / 2;
  apron.position.y = -0.05;
  scene.add(apron);

  // Perimeter walls with amber trim
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x3d382c, roughness: 0.9, metalness: 0.1 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0xffb02e, emissiveIntensity: 0.9, roughness: 0.4 });
  for (const [wx, wz, w, d, rot] of [
    [0, -ARENA_HALF - 0.6, ARENA_HALF * 2 + 2.4, 1.2, 0],
    [0, ARENA_HALF + 0.6, ARENA_HALF * 2 + 2.4, 1.2, 0],
    [-ARENA_HALF - 0.6, 0, 1.2, ARENA_HALF * 2 + 2.4, 0],
    [ARENA_HALF + 0.6, 0, 1.2, ARENA_HALF * 2 + 2.4, 0],
  ]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(w, 3.2, d), wallMat);
    wall.position.set(wx, 1.6, wz);
    addShadow(wall);
    scene.add(wall);
    walls.push(wall);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(w === 1.2 ? 1.3 : w, 0.22, d === 1.2 ? 1.3 : d), trimMat);
    trim.position.set(wx, 3.3, wz);
    scene.add(trim);
  }

  // START pad (south center)
  const startPad = new THREE.Mesh(
    new THREE.PlaneGeometry(5, 5),
    new THREE.MeshBasicMaterial({ map: padTexture('#37e0c8'), transparent: true, depthWrite: false })
  );
  startPad.rotation.x = -Math.PI / 2;
  startPad.position.set(START.x, 0.03, START.z);
  scene.add(startPad);
  const startLabel = textSprite('START', '#37e0c8');
  startLabel.position.set(START.x, 1.1, START.z - 2.6);
  scene.add(startLabel);

  // EXIT pad (north center) with beacon
  const exitPad = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 5.6),
    new THREE.MeshBasicMaterial({ map: padTexture('#ffb02e'), transparent: true, depthWrite: false })
  );
  exitPad.rotation.x = -Math.PI / 2;
  exitPad.position.set(EXIT.x, 0.03, EXIT.z);
  scene.add(exitPad);
  const exitLabel = textSprite('EXIT', '#ffb02e');
  exitLabel.position.set(EXIT.x, 2.9, EXIT.z - 1.2);
  scene.add(exitLabel);
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xffb02e, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 26, 20, 1, true), beaconMat);
  beacon.position.set(EXIT.x, 13, EXIT.z);
  scene.add(beacon);
  const exitRing = new THREE.Mesh(
    new THREE.RingGeometry(2.9, 3.35, 40),
    new THREE.MeshBasicMaterial({ color: 0xffb02e, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })
  );
  exitRing.rotation.x = -Math.PI / 2;
  exitRing.position.set(EXIT.x, 0.05, EXIT.z);
  scene.add(exitRing);

  const addObstacle = (mesh, minX, maxX, minZ, maxZ) => {
    mesh.position.y = 0;
    scene.add(mesh);
    obstacles.push(obstacleRect(minX, maxX, minZ, maxZ, mesh));
  };

  // ---- Desert (west) ----
  // Barracks compound, north-west
  const barracks = makeBarracks();
  barracks.userData.largeBuilding = true;
  barracks.position.set(-24, 0, -16);
  scene.add(barracks);
  obstacles.push(obstacleRect(-24 - 6.4, -24 + 6.4, -16 - 3.8, -16 + 3.8, barracks));

  // Watchtower, west wall corner
  const tower = makeWatchtower();
  tower.userData.largeBuilding = true;
  tower.position.set(-33, 0, -27);
  scene.add(tower);
  obstacles.push(obstacleRect(-33 - 1.2, -33 + 1.2, -27 - 1.2, -27 + 1.2, tower));

  // Tents
  const tentSpots = [
    [-22, 14, 0.35],
    [-31, 2, -0.5],
    [-14, -26, 0.9],
  ];
  for (const [tx, tz, rot] of tentSpots) {
    const tent = makeTent();
    tent.position.set(tx, 0, tz);
    tent.rotation.y = rot;
    scene.add(tent);
    obstacles.push(obstacleRect(tx - 1.9, tx + 1.9, tz - 2.4, tz + 2.4, tent));
  }

  // Jeep (desert, near road)
  const jeep = makeJeep();
  jeep.position.set(-7.5, 0, 9);
  jeep.rotation.y = 0.5;
  scene.add(jeep);
  obstacles.push(obstacleRect(-7.5 - 1.15, -7.5 + 1.15, 9 - 2.3, 9 + 2.3, jeep));

  // Cacti
  for (const [cx, cz] of [[-33, 12], [-11, -22], [-29, 20]]) {
    const cactus = makeCactus();
    cactus.position.set(cx, 0, cz);
    scene.add(cactus);
    obstacles.push(obstacleRect(cx - 0.55, cx + 0.55, cz - 0.55, cz + 0.55, cactus));
  }

  // ---- Jungle (east) ----
  // Palm stands
  for (const [px, pz] of [[13, 24], [25, 12], [19, -4], [31, -19], [9, -26]]) {
    const palm = makePalm();
    palm.position.set(px, 0, pz);
    palm.rotation.y = Math.random() * Math.PI * 2;
    scene.add(palm);
    obstacles.push(obstacleRect(px - 0.5, px + 0.5, pz - 0.5, pz + 0.5, palm));
  }

  // Bushes
  for (const [bx, bz] of [[16, 2], [27, -2], [12, -18], [28, 26]]) {
    const bush = makeBush();
    bush.position.set(bx, 0, bz);
    scene.add(bush);
    obstacles.push(obstacleRect(bx - 1.1, bx + 1.1, bz - 1.1, bz + 1.1, bush));
  }

  // Tank, jungle north
  const tank = makeTank();
  tank.position.set(25, 0, -15);
  tank.rotation.y = -0.35;
  scene.add(tank);
  obstacles.push(obstacleRect(25 - 1.35, 25 + 1.35, -15 - 2.5, -15 + 2.5, tank));

  // Tent in jungle edge
  const jungleTent = makeTent(4.2, 1.5, 1.8, 0x5d6a44);
  jungleTent.position.set(20, 0, 30);
  jungleTent.rotation.y = -0.7;
  scene.add(jungleTent);
  obstacles.push(obstacleRect(20 - 1.8, 20 + 1.8, 30 - 2.2, 30 + 2.2, jungleTent));

  // ---- New props: desert ----
  const barrel1 = makeBarrelCluster();
  barrel1.position.set(-17, 0, 24);
  scene.add(barrel1);
  obstacles.push(obstacleRect(-17 - 1.1, -17 + 1.1, 24 - 1.1, 24 + 1.1, barrel1));

  const barrel2 = makeBarrelCluster();
  barrel2.position.set(-28, 0, -23);
  barrel2.rotation.y = 0.4;
  scene.add(barrel2);
  obstacles.push(obstacleRect(-28 - 1.1, -28 + 1.1, -23 - 1.1, -23 + 1.1, barrel2));

  const rock1 = makeRock();
  rock1.position.set(-27, 0, 6);
  scene.add(rock1);
  obstacles.push(obstacleRect(-27 - 1.1, -27 + 1.1, 6 - 1.1, 6 + 1.1, rock1));

  const rock2 = makeRock();
  rock2.position.set(-5, 0, -18);
  scene.add(rock2);
  obstacles.push(obstacleRect(-5 - 1.1, -5 + 1.1, -18 - 1.1, -18 + 1.1, rock2));

  const sand1 = makeSandbags();
  sand1.position.set(-7, 0, 26);
  sand1.rotation.y = 0.25;
  scene.add(sand1);
  obstacles.push(obstacleRect(-7 - 2.0, -7 + 2.0, 26 - 0.6, 26 + 0.6, sand1));

  const sand2 = makeSandbags();
  sand2.position.set(-16, 0, -30);
  sand2.rotation.y = -0.15;
  scene.add(sand2);
  obstacles.push(obstacleRect(-16 - 2.0, -16 + 2.0, -30 - 0.6, -30 + 0.6, sand2));

  const wreck = makeWreck();
  wreck.position.set(-9, 0, -12);
  wreck.rotation.y = 0.4;
  scene.add(wreck);
  obstacles.push(obstacleRect(-9 - 1.2, -9 + 1.2, -12 - 2.1, -12 + 2.1, wreck));

  const cactusExtra = makeCactus();
  cactusExtra.position.set(-30, 0, -8);
  scene.add(cactusExtra);
  obstacles.push(obstacleRect(-30 - 0.55, -30 + 0.55, -8 - 0.55, -8 + 0.55, cactusExtra));

  const tentNorth = makeTent(4.4, 1.65, 1.9);
  tentNorth.position.set(-18, 0, -32);
  tentNorth.rotation.y = 0.2;
  scene.add(tentNorth);
  obstacles.push(obstacleRect(-18 - 1.9, -18 + 1.9, -32 - 2.4, -32 + 2.4, tentNorth));

  // ---- New props: jungle ----
  const truck = makeTruck();
  truck.position.set(11, 0, 30);
  truck.rotation.y = 0.15;
  scene.add(truck);
  obstacles.push(obstacleRect(11 - 1.1, 11 + 1.1, 30 - 2.7, 30 + 2.7, truck));

  const bunker = makeBunker();
  bunker.userData.largeBuilding = true;
  bunker.position.set(28, 0, -26);
  scene.add(bunker);
  obstacles.push(obstacleRect(28 - 2.05, 28 + 2.05, -26 - 2.05, -26 + 2.05, bunker));

  const rockJungle = makeRock();
  rockJungle.position.set(30, 0, 8);
  scene.add(rockJungle);
  obstacles.push(obstacleRect(30 - 1.1, 30 + 1.1, 8 - 1.1, 8 + 1.1, rockJungle));

  const bushExtra = makeBush();
  bushExtra.position.set(10, 0, -32);
  scene.add(bushExtra);
  obstacles.push(obstacleRect(10 - 1.1, 10 + 1.1, -32 - 1.1, -32 + 1.1, bushExtra));

  const palmExtra = makePalm();
  palmExtra.position.set(8, 0, 18);
  palmExtra.rotation.y = 0.3;
  scene.add(palmExtra);
  obstacles.push(obstacleRect(8 - 0.5, 8 + 0.5, 18 - 0.5, 18 + 0.5, palmExtra));

  const tank2 = makeTank();
  tank2.position.set(33, 0, 12);
  tank2.rotation.y = 2.4;
  scene.add(tank2);
  obstacles.push(obstacleRect(33 - 1.35, 33 + 1.35, 12 - 2.5, 12 + 2.5, tank2));

  const barrel3 = makeBarrelCluster();
  barrel3.position.set(12, 0, -28);
  barrel3.rotation.y = 1.1;
  scene.add(barrel3);
  obstacles.push(obstacleRect(12 - 1.1, 12 + 1.1, -28 - 1.1, -28 + 1.1, barrel3));

  // Road pillars guarding the corridor
  for (const [px, pz] of [[-6, -20], [6, -20]]) {
    const pillar = makePillar();
    pillar.position.set(px, 0, pz);
    scene.add(pillar);
    obstacles.push(obstacleRect(px - 0.7, px + 0.7, pz - 0.7, pz + 0.7, pillar));
  }

  // ---- Crates (mixed zones) ----
  const crateTex = crateTexture();
  for (const [kx, kz, rot] of [[-5, 24, 0.2], [5, -9, 0.7], [15, 8, 0.1], [-13, 4, 1.1]]) {
    const crate = addShadow(new THREE.Mesh(
      new THREE.BoxGeometry(1.7, 1.7, 1.7),
      new THREE.MeshStandardMaterial({ map: crateTex, roughness: 0.85, metalness: 0.05 })
    ));
    crate.position.set(kx, 0.85, kz);
    crate.rotation.y = rot;
    scene.add(crate);
    obstacles.push(obstacleRect(kx - 1.0, kx + 1.0, kz - 1.0, kz + 1.0, crate));
  }

  scene.updateMatrixWorld(true);
  const _box = new THREE.Box3();
  for (const o of obstacles) {
    _box.setFromObject(o.mesh, true);
    o.height = Math.max(0.5, _box.max.y - _box.min.y);
    o.large = !!o.mesh.userData.largeBuilding;
    o.coverHeight = o.large ? o.height : Math.max(o.height, 1.05);
  }

  return {
    floor, walls, obstacles, start: { x: START.x, z: START.z }, exit: { x: EXIT.x, z: EXIT.z },
    beacon: { mesh: beacon, ring: exitRing }, labels: [startLabel, exitLabel],
  };
}

// Circle vs AABB push-out; returns corrected x,z (or null if no overlap).
export function collideCircleRect(px, pz, r, rect) {
  if (px < rect.minX - r || px > rect.maxX + r || pz < rect.minZ - r || pz > rect.maxZ + r) return null;
  const cx = Math.max(rect.minX, Math.min(px, rect.maxX));
  const cz = Math.max(rect.minZ, Math.min(pz, rect.maxZ));
  const dx = px - cx, dz = pz - cz;
  const d2 = dx * dx + dz * dz;
  if (d2 >= r * r) return null;
  if (d2 > 1e-9) {
    const d = Math.sqrt(d2);
    return { x: cx + (dx / d) * r, z: cz + (dz / d) * r };
  }
  const pushL = px - rect.minX + r, pushR = rect.maxX - px + r;
  const pushT = pz - rect.minZ + r, pushB = rect.maxZ - pz + r;
  const m = Math.min(pushL, pushR, pushT, pushB);
  if (m === pushL) return { x: rect.minX - r, z: pz };
  if (m === pushR) return { x: rect.maxX + r, z: pz };
  if (m === pushT) return { x: px, z: rect.minZ - r };
  return { x: px, z: rect.maxZ + r };
}
