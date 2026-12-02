import * as THREE from 'three';
import { buildMap, collideCircleRect, ARENA_HALF, START, EXIT } from './arena.js';
import { Player } from './player.js';
import { Enemy } from './enemy.js';
import { Particles, Tracers } from './particles.js';
import { HUD } from './hud.js';
import { AudioSys } from './audio.js';

function rayHitsObstacle(origin, dir, o) {
  const rx = slabPlane(origin.x, dir.x, o.minX, o.maxX); if (!rx) return null;
  const ry = slabPlane(origin.y, dir.y, 0, o.height !== undefined ? o.height : o.coverHeight); if (!ry) return null;
  const rz = slabPlane(origin.z, dir.z, o.minZ, o.maxZ); if (!rz) return null;
  const tMin = Math.max(rx[0], ry[0], rz[0]);
  const tMax = Math.min(rx[1], ry[1], rz[1]);
  if (tMax < 0 || tMax < tMin) return null;
  return Math.max(tMin, 0);
}
function slabPlane(origin, dir, min, max) {
  if (Math.abs(dir) < 1e-12) return (origin >= min && origin <= max) ? [-Infinity, Infinity] : null;
  let t0 = (min - origin) / dir, t1 = (max - origin) / dir;
  if (t0 > t1) [t0, t1] = [t1, t0];
  return [t0, t1];
}

export class Game {
  constructor(container) {
    window.game = this;
    this.container = container;

    // ---------- renderer ----------
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.2;
    this.renderer.domElement.style.cursor = 'none';
    container.appendChild(this.renderer.domElement);

    // ---------- scene / camera ----------
    this.scene = new THREE.Scene();
    this.scene.background = this.makeSkyTexture();
    this.scene.fog = new THREE.Fog(0x0b0f16, 60, 130);

    this.camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.1, 240);
    this.camQuat = new THREE.Quaternion();

    // ---------- lights ----------
    const hemi = new THREE.HemisphereLight(0x9fc2e0, 0x33291f, 1.25);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff0d8, 2.9);
    sun.position.set(18, 30, 14);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -40; sun.shadow.camera.right = 40;
    sun.shadow.camera.top = 40; sun.shadow.camera.bottom = -40;
    sun.shadow.camera.far = 90;
    sun.shadow.bias = -0.0008;
    this.scene.add(sun);

    const rim = new THREE.DirectionalLight(0x37e0c8, 0.5);
    rim.position.set(-20, 12, -18);
    this.scene.add(rim);

    this.muzzleLight = new THREE.PointLight(0xffa040, 0, 18, 2);
    this.scene.add(this.muzzleLight);

    // ---------- world ----------
    this.arena = buildMap(this.scene);
    this.particles = new Particles(this.scene);
    this.tracers = new Tracers(this.scene);
    this.hud = new HUD();
    this.audio = new AudioSys();

    this.obstacles = this.arena.obstacles;

    // ---------- state ----------
    this.state = 'menu';
    this.score = 0;
    this.kills = 0;
    this.enemies = [];
    this.pickups = [];
    this.keys = new Set();
    this.mouse = { x: window.innerWidth / 2, y: window.innerHeight / 2, nx: 0, ny: 0, down: false };
    this.aim = new THREE.Vector3(0, 0, 10);
    this.shake = 0;
    this.pickupPhase = 0;
    this.grenades = 2;
    this.grenadeEntities = [];
    this.sniper = false;
    this.sniperLocked = false;
    this.sniperLockAim = new THREE.Vector3();
    this.sniperYaw = 0;
    this.sniperPitch = 0;
    this.sniperLastX = 0;
    this.sniperLastY = 0;
    this.sniperEye = new THREE.Vector3();
    this.sniperDir = new THREE.Vector3(0, 0, 1);
    this.explosions = [];
    this.player = new Player(this.scene);

    this.raycaster = new THREE.Raycaster();
    this.aimPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

    this._bind();
    this.hud.showMenu();
    this.clock = new THREE.Clock();
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }

  // ---------------- events ----------------
  _bind() {
    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });

    window.addEventListener('keydown', e => {
      this.keys.add(e.code);
      if (e.code === 'Escape') {
        if (this.state === 'playing') this.setPaused(true);
        else if (this.state === 'paused') this.setPaused(false);
      }
      if (e.code === 'KeyR') {
        if (this.state === 'playing') {
          if (this.player.tryReload()) this.audio.reload();
        } else if (this.state === 'gameover' || this.state === 'won') {
          this.restart();
        }
      }
      if (e.code === 'Enter' && (this.state === 'gameover' || this.state === 'won')) this.restart();
      if ((e.code === 'Space' || e.code === 'Enter') && this.state === 'menu') this.startGame();
      if (e.code === 'Space' && this.state === 'paused') this.setPaused(false);
      if (e.code === 'KeyM') this.audio.toggleMusic();
      if (e.code === 'KeyG') this.throwGrenade();
    });
    window.addEventListener('keyup', e => this.keys.delete(e.code));
    window.addEventListener('blur', () => { this.keys.clear(); this.mouse.down = false; this.exitSniper(); });

    window.addEventListener('mousemove', e => {
      this.mouse.x = e.clientX; this.mouse.y = e.clientY;
      this.mouse.nx = (e.clientX / window.innerWidth) * 2 - 1;
      this.mouse.ny = -(e.clientY / window.innerHeight) * 2 + 1;
      this.hud.setCrosshair(e.clientX, e.clientY);
      if (this.sniperLocked) this.sniperLocked = false;
      if (this.sniper) {
        const dx = e.clientX - this.sniperLastX;
        const dy = e.clientY - this.sniperLastY;
        this.sniperLastX = e.clientX; this.sniperLastY = e.clientY;
        this.sniperYaw -= dx * 0.0025;
        this.sniperPitch -= dy * 0.0025;
        this.sniperPitch = Math.max(-1.15, Math.min(1.15, this.sniperPitch));
      }
    });
    this.renderer.domElement.addEventListener('mousedown', e => {
      if (e.button === 2) {
        if (this.state === 'playing') this.enterSniper();
        return;
      }
      if (e.button !== 0) return;
      if (this.state === 'playing') { this.mouse.down = true; this.audio.unlock(); }
    });
    window.addEventListener('mouseup', e => {
      if (e.button === 2) this.exitSniper();
      if (e.button === 0) this.mouse.down = false;
    });
    window.addEventListener('contextmenu', e => e.preventDefault());

    document.getElementById('start-btn').addEventListener('click', () => this.startGame());
    document.getElementById('resume-btn').addEventListener('click', () => this.setPaused(false));
    document.getElementById('restart-btn').addEventListener('click', () => this.restart());
  }

  // ---------------- flow ----------------
  startGame() {
    this.exitSniper();
    this.audio.unlock();
    this.audio.startMusic();
    this.audio.setMusicVolume(0.2);
    this.resetRun();
    this.state = 'playing';
    this.hud.hideMenu();
    this.hud.hideGameOver();
    this.hud.setPaused(false);
    this.hud.show();
    this.hud.bannerText('REACH THE EXIT');
  }

  restart() {
    this.startGame();
  }

  setPaused(p) {
    if (p) this.exitSniper();
    if (p && this.state !== 'playing') return;
    if (!p && this.state !== 'paused') return;
    this.state = p ? 'paused' : 'playing';
    this.audio.setMusicVolume(p ? 0.05 : 0.2);
    this.hud.setPaused(p);
    this.mouse.down = false;
    this.clock.getDelta(); // discard pause-time delta
  }

  resetRun() {
    for (const e of this.enemies) e.dispose(this.scene);
    this.enemies = [];
    for (const p of this.pickups) this.scene.remove(p.group);
    this.pickups = [];
    this.scene.remove(this.player.group);
    this.player = new Player(this.scene);

    this.score = 0; this.kills = 0;
    this.shake = 0;
    this.dustTimer = 0;
    this.grenades = 2;
    for (const g of this.grenadeEntities) { this.scene.remove(g.mesh); disposeGroup(g.mesh); }
    this.grenadeEntities = [];
    for (const x of this.explosions) { this.scene.remove(x.light); this.scene.remove(x.ring); x.ring.geometry.dispose(); x.ring.material.dispose(); }
    this.explosions = [];
    this.player.pos.set(START.x, 0, START.z);
    this.player.group.position.set(START.x, 0, START.z);
    this.spawnEnemies();
    this.hud.update(this.player, this.score, this.kills, this.enemies.length, this.grenades);
  }

  spawnEnemies() {
    // Scatter enemies behind cover: one behind each obstacle, placed on the
    // far side away from the START pad, so they hold position until alerted.
    const candidates = this.obstacles
      .map(o => ({ o, cx: (o.minX + o.maxX) / 2, cz: (o.minZ + o.maxZ) / 2 }))
      .filter(({ cx, cz }) => Math.hypot(cx - START.x, cz - START.z) > 20);
    for (let i = candidates.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
    }
    const TARGET = 16;
    let placed = 0;
    for (const { o, cx, cz } of candidates) {
      if (placed >= TARGET) break;
      const dx = cx - START.x, dz = cz - START.z;
      const dd = Math.hypot(dx, dz) || 1;
      const halfDepth = Math.max(o.maxZ - o.minZ, o.maxX - o.minX) / 2;
      const ex = cx + (dx / dd) * (halfDepth + 1.35);
      const ez = cz + (dz / dd) * (halfDepth + 1.35);
      if (Math.hypot(ex - START.x, ez - START.z) < 26) continue;
      if (ex < -ARENA_HALF + 1 || ex > ARENA_HALF - 1 || ez < -ARENA_HALF + 1 || ez > ARENA_HALF - 1) continue;
      let blocked = false;
      for (const c of this.obstacles) {
        if (ex > c.minX - 0.6 && ex < c.maxX + 0.6 && ez > c.minZ - 0.6 && ez < c.maxZ + 0.6) { blocked = true; break; }
      }
      if (blocked) continue;
      const e = new Enemy(this.scene, ex, ez, 1);
      this.enemies.push(e);
      placed++;
      this.particles.burst(new THREE.Vector3(ex, 0.6, ez), { count: 8, color: 0xff5a3d, speed: 3.5, life: 0.5, size: 0.8, gravity: 4 });
    }
    this.audio.spawn();
  }

  // ---------------- loop ----------------
  loop() {
    requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, this.clock.getDelta());
    if (this.state === 'playing') this.update(dt);
    this.renderer.render(this.scene, this.camera);
  }

  update(dt) {
    this.pickupPhase += dt;

    // aim from mouse (locked for the first frames after entering sniper mode)
    if (this.sniperLocked) {
      this.aim.copy(this.sniperLockAim);
    } else if (this.sniper) {
      // first-person sniper: aim is the ray through the center of the scope
      const cp = Math.cos(this.sniperPitch);
      this.sniperDir.set(Math.sin(this.sniperYaw) * cp, Math.sin(this.sniperPitch), Math.cos(this.sniperYaw) * cp);
      this.sniperEye.set(this.player.pos.x, 1.72, this.player.pos.z);
      this.aim.copy(this.sniperEye).addScaledVector(this.sniperDir, 60);
    } else {
      this.raycaster.setFromCamera({ x: this.mouse.nx, y: this.mouse.ny }, this.camera);
      const hit = new THREE.Vector3();
      if (this.raycaster.ray.intersectPlane(this.aimPlane, hit)) {
        this.aim.copy(hit);
      }
    }

    // input vector (screen-relative; camera is fixed behind player looking north)
    const ix = (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) - (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0);
    const iz = (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0) - (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0);
    const sprint = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');

    this.player.update(dt, { x: ix, z: iz, sprint }, this.aim);

    // clamp player
    const H = ARENA_HALF - 0.7;
    this.player.pos.x = Math.max(-H, Math.min(H, this.player.pos.x));
    this.player.pos.z = Math.max(-H, Math.min(H, this.player.pos.z));
    for (const c of this.obstacles) {
      const res = collideCircleRect(this.player.pos.x, this.player.pos.z, 0.55, c);
      if (res) { this.player.pos.x = res.x; this.player.pos.z = res.z; }
    }
    this.player.group.position.set(this.player.pos.x, 0, this.player.pos.z);

    // firing
    if (this.mouse.down) this.tryShoot();

    // enemies
    this.camera.updateMatrixWorld();
    this.camQuat.copy(this.camera.quaternion);
    for (const e of this.enemies) {
      if (!e.dead) e.update(dt, this.player.pos, this.obstacles, this.camQuat);
    }
    this.enemySeparation();
    // alert check: enemies snap to combat when close or with line of sight
    for (const e of this.enemies) {
      if (e.dead || e.alerted) continue;
      const d = Math.hypot(this.player.pos.x - e.pos.x, this.player.pos.z - e.pos.z);
      if (d < 10 || (d < 26 && this.hasLineOfFire(e))) this.alertEnemy(e);
    }
    for (const e of this.enemies) {
      if (!e.dead && e.alerted && e.fireCd <= 0 && e.dist < 26 && this.hasLineOfFire(e)) {
        this.enemyFire(e);
      }
    }

    // dust ambience
    this.dustTimer -= dt;
    if (this.dustTimer <= 0) {
      this.dustTimer = 0.24;
      this.particles.burst(new THREE.Vector3(this.player.pos.x + (Math.random() - 0.5) * 16, 0.4, this.player.pos.z + (Math.random() - 0.5) * 16), { count: 2, color: 0xa98f68, speed: 0.5, life: 1.6, size: 1.3, gravity: -0.35 });
    }

    // pickups
    this.updatePickups(dt);

    // beacon pulse
    const t = this.pickupPhase;
    this.arena.beacon.mesh.material.opacity = 0.13 + 0.06 * Math.sin(t * 3.2);
    const ring = this.arena.beacon.ring;
    ring.scale.setScalar(1 + 0.12 * Math.sin(t * 3.2));
    ring.material.opacity = 0.55 + 0.3 * Math.sin(t * 3.2);

    // exit check
    const dExit = Math.hypot(this.player.pos.x - EXIT.x, this.player.pos.z - EXIT.z);
    if (dExit < 2.6) this.winGame();

    // muzzle flash decay
    this.muzzleLight.intensity = Math.max(0, this.muzzleLight.intensity - dt * 160);

    // particles & tracers
    this.particles.update(dt);
    this.tracers.update(dt);

    // camera
    this.updateCamera(dt);

    // grenades & explosions
    this.updateGrenades(dt);
    this.updateExplosions(dt);

    // HUD
    this.hud.update(this.player, this.score, this.kills, this.enemies.length, this.grenades);
    this.hud.drawMinimap(this.player, this.enemies, this.pickups, this.obstacles, ARENA_HALF, this.arena.start, this.arena.exit);
  }

  alertEnemy(e) {
    e.alerted = true;
    this.audio.alert();
    this.particles.burst(new THREE.Vector3(e.pos.x, 2.1, e.pos.z), { count: 8, color: 0xff2222, speed: 2.6, life: 0.45, size: 0.7, gravity: 5 });
  }

  hasLineOfFire(e) {
    const from = e.muzzleWorld();
    const to = new THREE.Vector3(this.player.pos.x, 1.0, this.player.pos.z);
    const dir = new THREE.Vector3().subVectors(to, from);
    const len = dir.length();
    if (len < 0.01) return false;
    dir.divideScalar(len);
    for (const o of this.obstacles) {
      const t = rayHitsObstacle(from, dir, { minX: o.minX, maxX: o.maxX, minZ: o.minZ, maxZ: o.maxZ, height: o.coverHeight });
      if (t !== null && t < len) return false;
    }
    return true;
  }

  enemyFire(e) {
    e.fireCd = e.fireRate * (0.8 + Math.random() * 0.5);
    const from = e.muzzleWorld();
    const to = new THREE.Vector3(this.player.pos.x + (Math.random() - 0.5) * 1.4, 0.95, this.player.pos.z + (Math.random() - 0.5) * 1.4);
    this.tracers.fire(from, to, 0xff6a4d, 0.12);
    this.audio.enemyShoot();
    if (Math.random() > 0.27) this.damagePlayer(e.damage);
  }

  damagePlayer(amount) {
    this.player.health -= amount;
    this.hud.damageFlashAt(0.55);
    this.audio.hurt();
    this.shake = Math.max(this.shake, 0.5);
    this.particles.burst(new THREE.Vector3(this.player.pos.x, 1.1, this.player.pos.z), { count: 8, color: 0xff4d4d, speed: 4, life: 0.45, size: 0.8, gravity: 7 });
    if (this.player.health <= 0) this.gameOver();
  }

  tryShoot() {
    if (!this.player.tryFire()) return;
    this.audio.shoot();
    const muzzle = this.player.muzzleWorld();
    // shots travel from the muzzle toward the reticle; the tracer/muzzle flash stay honest.
    // in sniper mode the shot line is the scope ray: camera -> aim (center crosshair)
    const origin = this.sniper ? this.camera.position.clone() : muzzle.clone();
    const dir = new THREE.Vector3().subVectors(this.aim, origin).normalize();

    let best = null; // { t, kind, enemy }
    for (const e of this.enemies) {
      if (e.dead) continue;
      const t = rayHitsObstacle(origin, dir, { minX: e.pos.x - 0.62, maxX: e.pos.x + 0.62, minZ: e.pos.z - 0.62, maxZ: e.pos.z + 0.62, height: 2.0 });
      if (t !== null && t < 80 && (!best || t < best.t)) best = { t, kind: 'enemy', enemy: e };
    }
    let objT = null;
    for (const o of this.obstacles) {
      const t = rayHitsObstacle(origin, dir, { minX: o.minX, maxX: o.maxX, minZ: o.minZ, maxZ: o.maxZ, height: o.coverHeight });
      if (t !== null && t < 80 && (objT === null || t < objT)) objT = t;
    }
    let wallT = Infinity;
    if (Math.abs(dir.x) > 1e-9) {
      const tx = dir.x > 0 ? (ARENA_HALF - origin.x) / dir.x : (-ARENA_HALF - origin.x) / dir.x;
      if (tx > 0 && tx < wallT) { const y = origin.y + dir.y * tx; if (y > 0 && y < 3.3) wallT = tx; }
    }
    if (Math.abs(dir.z) > 1e-9) {
      const tz = dir.z > 0 ? (ARENA_HALF - origin.z) / dir.z : (-ARENA_HALF - origin.z) / dir.z;
      if (tz > 0 && tz < wallT) { const y = origin.y + dir.y * tz; if (y > 0 && y < 3.3) wallT = tz; }
    }
    let floorT = Infinity;
    if (dir.y < -1e-9) floorT = (0 - origin.y) / dir.y;

    let endPoint, hitEnemy = null;
    const stop = Math.min(best ? best.t : Infinity, objT === null ? Infinity : objT, wallT, floorT);
    if (best && best.t === stop) {
      hitEnemy = best.enemy;
      endPoint = origin.clone().addScaledVector(dir, best.t);
    } else if (objT !== null && objT === stop) {
      endPoint = origin.clone().addScaledVector(dir, objT);
      this.particles.burst(endPoint, { count: 7, color: 0xffb066, speed: 3.4, life: 0.4, size: 0.8, gravity: 10 });
    } else if (wallT === stop) {
      endPoint = origin.clone().addScaledVector(dir, wallT);
      this.particles.burst(endPoint, { count: 6, color: 0xc9d4df, speed: 3, life: 0.35, size: 0.7, gravity: 12 });
    } else if (floorT === stop) {
      endPoint = origin.clone().addScaledVector(dir, floorT);
      this.particles.burst(endPoint, { count: 5, color: 0xb99f76, speed: 2.6, life: 0.35, size: 0.6, gravity: 11 });
    } else {
      endPoint = muzzle.clone().addScaledVector(dir, 50);
    }

    this.tracers.fire(muzzle, endPoint, 0xffd27a, 0.09);
    this.muzzleLight.position.copy(muzzle);
    this.muzzleLight.intensity = 30;
    this.shake = Math.max(this.shake, 0.16);
    this.particles.burst(muzzle, { count: 3, color: 0xffd27a, speed: 2, life: 0.18, size: 0.7, gravity: 2 });
    // gunshot noise alerts enemies within earshot
    for (const e of this.enemies) {
      if (e.dead || e.alerted) continue;
      const d = Math.hypot(this.player.pos.x - e.pos.x, this.player.pos.z - e.pos.z);
      if (d < 14) this.alertEnemy(e);
    }

    if (hitEnemy) {
      const dead = hitEnemy.takeDamage(34);
      this.particles.burst(endPoint, { count: 10, color: 0xff5030, speed: 4.5, life: 0.5, size: 0.85, gravity: 10 });
      this.audio.hit();
      if (dead) this.killEnemy(hitEnemy, endPoint);
    }
  }

  killEnemy(e, endPoint) {
    e.dead = true;
    this.enemies = this.enemies.filter(x => x !== e);
    this.kills += 1;
    const pts = 100;
    this.score += pts;
    this.shake = Math.max(this.shake, 0.35);
    this.audio.die();
    this.particles.burst(new THREE.Vector3(e.pos.x, 0.9, e.pos.z), { count: 26, color: 0xff6a3d, speed: 6.5, life: 0.85, size: 1.15, gravity: 9 });
    this.particles.burst(new THREE.Vector3(e.pos.x, 1.3, e.pos.z), { count: 12, color: 0x2a2f36, speed: 4, life: 1.1, size: 0.9, gravity: 6 });
    e.dispose(this.scene);
    // popup
    const screen = this.worldToScreen(new THREE.Vector3(e.pos.x, 1.8, e.pos.z));
    this.hud.popupAtScreen(screen.x, screen.y, '+' + pts);
    // drop
    if (Math.random() < 0.24) this.dropPickup(e.pos);
  }

  dropPickup(pos) {
    const type = Math.random() < 0.08 ? 'grenade' : (Math.random() < 0.71 ? 'ammo' : 'health');
    const group = new THREE.Group();
    const color = type === 'ammo' ? 0xffb02e : (type === 'health' ? 0x5aff7a : 0x9fe07b);
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x20262e, emissive: color, emissiveIntensity: 0.9, roughness: 0.35, metalness: 0.5 });
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.4, 0.62), bodyMat);
    box.position.y = 0.45;
    box.castShadow = true;
    group.add(box);
    const core = new THREE.Mesh(
      new THREE.BoxGeometry(0.3, 0.14, 0.3),
      new THREE.MeshStandardMaterial({ color: 0x111111, emissive: color, emissiveIntensity: 3.2 })
    );
    core.position.y = 0.74;
    group.add(core);
    group.position.set(pos.x, 0, pos.z);
    this.scene.add(group);
    this.pickups.push({ group, type, pos: new THREE.Vector3(pos.x, 0, pos.z), phase: Math.random() * 6.28, life: 20 });
  }

  updatePickups(dt) {
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      p.life -= dt;
      const g = p.group;
      g.rotation.y += dt * 2.2;
      g.position.y = Math.abs(Math.sin(this.pickupPhase * 2.6 + p.phase)) * 0.22;
      g.visible = p.life > 0 ? (p.life > 4 || Math.floor(this.pickupPhase * 10) % 2 === 0) : false;
      if (p.life <= 0) { this.scene.remove(g); this.pickups.splice(i, 1); continue; }
      const d = Math.hypot(p.pos.x - this.player.pos.x, p.pos.z - this.player.pos.z);
      if (d < 1.5) {
        if (p.type === 'ammo') this.player.reserve = Math.min(220, this.player.reserve + 30);
        else if (p.type === 'health') this.player.health = Math.min(this.player.maxHealth, this.player.health + 25);
        else this.grenades = Math.min(3, this.grenades + 1);
        this.audio.pickup();
        const pickColor = p.type === 'ammo' ? 0xffd277 : (p.type === 'health' ? 0x5aff7a : 0x9fe07b);
        this.particles.burst(new THREE.Vector3(p.pos.x, 0.6, p.pos.z), { count: 12, color: pickColor, speed: 4, life: 0.5 });
        const screen = this.worldToScreen(new THREE.Vector3(p.pos.x, 1.2, p.pos.z));
        this.hud.popupAtScreen(screen.x, screen.y, p.type === 'ammo' ? '+30 AMMO' : (p.type === 'health' ? '+25 HP' : '+1 GRENADE'), p.type === 'ammo' ? '#ffd277' : (p.type === 'health' ? '#5aff7a' : '#9fe07b'));
        this.scene.remove(g);
        this.pickups.splice(i, 1);
      }
    }
  }

  enemySeparation() {
    const list = this.enemies;
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i], b = list[j];
        const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z;
        const d2 = dx * dx + dz * dz;
        const min = 1.3;
        if (d2 < min * min && d2 > 1e-6) {
          const d = Math.sqrt(d2);
          const push = (min - d) / 2;
          const ux = dx / d, uz = dz / d;
          a.pos.x -= ux * push; a.pos.z -= uz * push;
          b.pos.x += ux * push; b.pos.z += uz * push;
        }
      }
    }
  }

  throwGrenade() {
    if (this.state !== 'playing') return;
    if (this.grenades <= 0 || this.grenadeEntities.length >= 2) return;
    const from = new THREE.Vector3(
      this.player.pos.x + Math.sin(this.player.yaw) * 0.7, 1.35,
      this.player.pos.z + Math.cos(this.player.yaw) * 0.7
    );
    const aim = this.aim.clone(); aim.y = 0;
    const d = Math.hypot(aim.x - from.x, aim.z - from.z);
    const MAX_R = 22;
    if (d > MAX_R) {
      const s = MAX_R / d;
      aim.x = from.x + (aim.x - from.x) * s;
      aim.z = from.z + (aim.z - from.z) * s;
    }
    aim.x = Math.max(-ARENA_HALF + 1, Math.min(ARENA_HALF - 1, aim.x));
    aim.z = Math.max(-ARENA_HALF + 1, Math.min(ARENA_HALF - 1, aim.z));
    const dist = Math.max(2, Math.hypot(aim.x - from.x, aim.z - from.z));
    const G = 26;
    const apex = 3.5; // clears every non-large obstacle (max cover 2.6) at any range
    const vy = Math.sqrt(2 * G * (apex - from.y));
    const T = (vy + Math.sqrt(vy * vy + 2 * G * from.y)) / G;
    const vx = (aim.x - from.x) / T;
    const vz = (aim.z - from.z) / T;
    const mesh = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.SphereGeometry(0.17, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0x3a442a, roughness: 0.5, metalness: 0.35 })
    );
    body.castShadow = true;
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.07, 0.12, 8),
      new THREE.MeshStandardMaterial({ color: 0x9aa06a, roughness: 0.35, metalness: 0.7 })
    );
    cap.position.y = 0.21;
    mesh.add(body); mesh.add(cap);
    mesh.position.copy(from);
    this.scene.add(mesh);
    this.grenadeEntities.push({ mesh, pos: from.clone(), vel: new THREE.Vector3(vx, vy, vz), state: 'flying', timer: 0, trail: 0 });
    this.grenades -= 1;
    this.audio.grenade();
    this.shake = Math.max(this.shake, 0.1);
  }

  updateGrenades(dt) {
    for (let i = this.grenadeEntities.length - 1; i >= 0; i--) {
      const g = this.grenadeEntities[i];
      if (g.state === 'flying') {
        g.vel.y -= 26 * dt;
        g.pos.addScaledVector(g.vel, dt);
        g.mesh.rotation.x += dt * 9;
        g.mesh.rotation.z += dt * 7;
        g.mesh.position.set(g.pos.x, Math.max(0.14, g.pos.y), g.pos.z);
        g.trail -= dt;
        if (g.trail <= 0) {
          g.trail = 0.07;
          this.particles.burst(new THREE.Vector3(g.pos.x, Math.max(0.12, g.pos.y), g.pos.z), { count: 1, color: 0xc9d4c2, speed: 0.35, life: 0.35, size: 0.5, gravity: 0 });
        }
        let busted = false;
        for (const o of this.obstacles) {
          if (!o.large) continue;
          if (g.pos.x >= o.minX && g.pos.x <= o.maxX && g.pos.z >= o.minZ && g.pos.z <= o.maxZ) { busted = true; break; }
        }
        if (busted || Math.abs(g.pos.x) > ARENA_HALF || Math.abs(g.pos.z) > ARENA_HALF) {
          this.explodeGrenade(g.pos.clone());
          this.scene.remove(g.mesh); disposeGroup(g.mesh);
          this.grenadeEntities.splice(i, 1);
          continue;
        }
        if (g.pos.y <= 0) {
          g.state = 'fuse';
          g.timer = 0.45;
          g.pos.y = 0.14;
          g.mesh.position.set(g.pos.x, 0.14, g.pos.z);
          this.particles.burst(new THREE.Vector3(g.pos.x, 0.15, g.pos.z), { count: 6, color: 0xa98f68, speed: 2.2, life: 0.4, size: 0.7, gravity: 6 });
        }
      } else {
        g.timer -= dt;
        if (g.timer <= 0) {
          this.explodeGrenade(new THREE.Vector3(g.pos.x, 0, g.pos.z));
          this.scene.remove(g.mesh); disposeGroup(g.mesh);
          this.grenadeEntities.splice(i, 1);
        }
      }
    }
  }

  updateExplosions(dt) {
    for (let i = this.explosions.length - 1; i >= 0; i--) {
      const x = this.explosions[i];
      x.age += dt;
      const k = x.age / 0.55;
      x.light.intensity = Math.max(0, 60 * (1 - k));
      x.ring.scale.setScalar(1 + k * 9);
      x.ring.material.opacity = 0.9 * (1 - k);
      if (k >= 1) {
        this.scene.remove(x.light);
        this.scene.remove(x.ring);
        x.ring.geometry.dispose(); x.ring.material.dispose();
        this.explosions.splice(i, 1);
      }
    }
  }

  explodeGrenade(pos) {
    const radius = 4.6;
    this.audio.explosion();
    this.shake = Math.max(this.shake, 0.85);
    const light = new THREE.PointLight(0xffa040, 60, 30, 2);
    light.position.set(pos.x, 1.7, pos.z);
    this.scene.add(light);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.8, 1.15, 48),
      new THREE.MeshBasicMaterial({ color: 0xffcf7a, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(pos.x, 0.08, pos.z);
    this.scene.add(ring);
    this.explosions.push({ light, ring, age: 0 });
    this.particles.burst(new THREE.Vector3(pos.x, 0.85, pos.z), { count: 30, color: 0xffa53d, speed: 8, life: 0.7, size: 1.3, gravity: 8 });
    this.particles.burst(new THREE.Vector3(pos.x, 0.9, pos.z), { count: 16, color: 0x3a3f45, speed: 4.5, life: 1.25, size: 1.6, gravity: 2.5 });
    this.particles.burst(new THREE.Vector3(pos.x, 0.6, pos.z), { count: 12, color: 0xeeeeee, speed: 3, life: 0.45, size: 0.8, gravity: 6 });
    for (const e of [...this.enemies]) {
      const d = Math.hypot(e.pos.x - pos.x, e.pos.z - pos.z);
      if (d < radius) {
        const dmg = d < 2.2 ? 75 : Math.round(30 + 20 * (1 - (d - 2.2) / (radius - 2.2)));
        const dead = e.takeDamage(dmg);
        this.particles.burst(new THREE.Vector3(e.pos.x, 1, e.pos.z), { count: 8, color: 0xffffff, speed: 4, life: 0.4 });
        if (dead) this.killEnemy(e, pos);
      }
      if (!e.dead && d < 18 && !e.alerted) this.alertEnemy(e);
    }
    const pd = Math.hypot(this.player.pos.x - pos.x, this.player.pos.z - pos.z);
    if (pd < radius) {
      const dmg = Math.round(55 * (1 - pd / radius));
      if (dmg > 0) this.damagePlayer(dmg);
    }
  }

  makeSkyTexture() {
    const c = document.createElement('canvas');
    c.width = 4; c.height = 512;
    const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, '#0e1626');
    g.addColorStop(0.55, '#0b0f16');
    g.addColorStop(1, '#06090c');
    x.fillStyle = g; x.fillRect(0, 0, 4, 512);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  enterSniper() {
    if (this.sniper || this.state !== 'playing') return;
    this.sniper = true;
    this.sniperLocked = true;
    this.sniperLockAim.copy(this.aim);
    const eye = new THREE.Vector3(this.player.pos.x, 1.72, this.player.pos.z);
    const d = new THREE.Vector3().subVectors(this.aim, eye);
    this.sniperYaw = Math.atan2(d.x, d.z);
    this.sniperPitch = Math.atan2(d.y, Math.hypot(d.x, d.z));
    this.sniperLastX = this.mouse.x; this.sniperLastY = this.mouse.y;
    this.camera.fov = 34;
    this.camera.updateProjectionMatrix();
    this.player.group.visible = false;
    document.body.classList.add('sniper');
    for (const l of this.arena.labels) l.visible = false;
    this.updateCamera(0);
  }

  exitSniper() {
    if (!this.sniper) return;
    this.sniper = false;
    this.sniperLocked = false;
    this.camera.fov = 58;
    this.camera.updateProjectionMatrix();
    this.player.group.visible = true;
    document.body.classList.remove('sniper');
    for (const l of this.arena.labels) l.visible = true;
  }


  updateCamera(dt) {
    const p = this.player.pos;
    this.shake = Math.max(0, this.shake - dt * 2.2);
    const shx = (Math.random() - 0.5) * this.shake * 1.6;
    const shz = (Math.random() - 0.5) * this.shake * 1.6;
    const shY = (Math.random() - 0.5) * this.shake * 1.2;

    if (this.sniper) {
      this.camera.position.set(p.x + shx * 0.35, 1.72 + shY * 0.35, p.z + shz * 0.35);
      this.camera.lookAt(this.aim.x, this.aim.y, this.aim.z);
      return;
    }

    const lim = ARENA_HALF - 1.8;
    const camX = Math.max(-lim, Math.min(lim, p.x + shx));
    const camZ = Math.max(-lim, Math.min(lim, p.z + 12.6 + shz));
    this.camera.position.set(camX, 13.6 + shY, camZ);
    this.camera.lookAt(camX, 0.4, camZ - 12.6);
  }

  worldToScreen(v) {
    const p = v.clone().project(this.camera);
    return { x: (p.x * 0.5 + 0.5) * window.innerWidth, y: (-p.y * 0.5 + 0.5) * window.innerHeight };
  }

  gameOver() {
    if (this.state !== 'playing') return;
    this.exitSniper();
    this.state = 'gameover';
    this.mouse.down = false;
    this.audio.gameOver();
    this.audio.stopMusic();
    this.shake = 1.2;
    this.particles.burst(new THREE.Vector3(this.player.pos.x, 1, this.player.pos.z), { count: 60, color: 0xffa040, speed: 9, life: 1.3, size: 1.4, gravity: 10 });
    this.particles.burst(new THREE.Vector3(this.player.pos.x, 1.6, this.player.pos.z), { count: 30, color: 0xff4d4d, speed: 6, life: 1.0, size: 1.1, gravity: 8 });
    this.player.group.visible = false;
    this.hud.showGameOver('MISSION FAILED', this.score, this.kills, false);
  }

  winGame() {
    if (this.state !== 'playing') return;
    this.exitSniper();
    this.state = 'won';
    this.mouse.down = false;
    this.audio.win();
    this.audio.stopMusic();
    this.score += 500;
    this.hud.bannerText('MISSION COMPLETE');
    this.hud.showGameOver('MISSION COMPLETE', this.score, this.kills, true);
  }
}

function disposeGroup(group) {
  group.traverse(o => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.dispose());
  });
}
