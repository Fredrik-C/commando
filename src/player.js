import * as THREE from 'three';

function buildCharacter({ body = 0x5a6e46, headColor = 0xd8c49a, gunColor = 0x22262c, accent = 0xffb02e }) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: body, roughness: 0.7, metalness: 0.15 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1b1f24, roughness: 0.5, metalness: 0.6 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: accent, emissiveIntensity: 2, roughness: 0.4 });

  const legs = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.36), new THREE.MeshStandardMaterial({ color: 0x323a42, roughness: 0.8 }));
  legs.position.y = 0.28;
  legs.castShadow = true;
  g.add(legs);

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 0.42, 4, 10), mat);
  torso.position.y = 0.85;
  torso.castShadow = true;
  g.add(torso);

  const vest = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.3, 0.4), dark);
  vest.position.y = 0.82;
  vest.castShadow = true;
  g.add(vest);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), new THREE.MeshStandardMaterial({ color: headColor, roughness: 0.6 }));
  head.position.y = 1.38;
  head.castShadow = true;
  g.add(head);

  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), new THREE.MeshStandardMaterial({ color: body, roughness: 0.55, metalness: 0.25 }));
  helmet.position.y = 1.42;
  helmet.castShadow = true;
  g.add(helmet);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.09, 0.1), accentMat);
  visor.position.set(0, 1.38, 0.18);
  g.add(visor);

  const gun = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.72), new THREE.MeshStandardMaterial({ color: gunColor, roughness: 0.35, metalness: 0.7 }));
  gun.position.set(0.3, 0.92, 0.32);
  gun.castShadow = true;
  g.add(gun);

  const muzzle = new THREE.Object3D();
  muzzle.position.set(0.3, 0.92, 0.72);
  g.add(muzzle);

  return { group: g, torso, head, gun, legs, muzzle };
}

export class Player {
  constructor(scene) {
    const { group, torso, head, gun, legs, muzzle } = buildCharacter({ body: 0x64784c, accent: 0xffb02e });
    this.group = group;
    this.torso = torso; this.head = head; this.gun = gun; this.legs = legs; this.muzzle = muzzle;
    this.pos = new THREE.Vector3(0, 0, 0); // x,z on floor
    this.vel = new THREE.Vector3();
    this.yaw = 0;
    this.health = 100;
    this.maxHealth = 100;
    this.mag = 12;
    this.magSize = 12;
    this.reserve = 96;
    this.reloadT = 0;
    this.reloadTime = 1.15;
    this.recoil = 0;
    this.fireCd = 0;
    this.fireRate = 0.16;
    this.walkPhase = 0;
    scene.add(group);
  }

  get isReloading() { return this.reloadT > 0; }

  update(dt, input, aim) {
    // movement input in camera-relative space (camera looks north-ish, +z is "down screen")
    const speed = input.sprint ? 8.4 : 5.6;
    const mx = input.x, mz = input.z;
    const len = Math.hypot(mx, mz) || 1;
    const tvx = (mx / len) * speed, tvz = (mz / len) * speed;
    this.vel.x += (tvx - this.vel.x) * Math.min(1, dt * 10);
    this.vel.z += (tvz - this.vel.z) * Math.min(1, dt * 10);
    this.pos.x += this.vel.x * dt;
    this.pos.z += this.vel.z * dt;

    // aim
    this.yaw = Math.atan2(aim.x - this.pos.x, aim.z - this.pos.z);

    this.group.position.set(this.pos.x, 0, this.pos.z);
    this.group.rotation.y = this.yaw;

    // walk animation
    const moving = Math.hypot(this.vel.x, this.vel.z) > 0.8;
    if (moving) {
      this.walkPhase += dt * (input.sprint ? 13 : 9);
      this.legs.position.y = 0.28 + Math.abs(Math.sin(this.walkPhase)) * 0.08;
      this.legs.rotation.x = Math.sin(this.walkPhase) * 0.35;
      this.torso.position.y = 0.85 + Math.abs(Math.sin(this.walkPhase * 0.5)) * 0.05;
    } else {
      this.legs.rotation.x *= 0.8;
      this.legs.position.y = 0.28;
      this.torso.position.y += (0.85 - this.torso.position.y) * Math.min(1, dt * 6);
    }

    // recoil + gun bob
    this.recoil = Math.max(0, this.recoil - dt * 9);
    this.gun.position.z = 0.32 - this.recoil * 0.3;
    this.gun.position.y = 0.92 + Math.sin(this.walkPhase) * 0.02;

    // timers
    this.fireCd = Math.max(0, this.fireCd - dt);
    if (this.reloadT > 0) {
      this.reloadT -= dt;
      if (this.reloadT <= 0) {
        const need = this.magSize - this.mag;
        const take = Math.min(need, this.reserve);
        this.mag += take;
        this.reserve -= take;
      }
    }
  }

  tryReload() {
    if (this.reloadT > 0 || this.mag >= this.magSize || this.reserve <= 0) return false;
    this.reloadT = this.reloadTime;
    return true;
  }

  tryFire() {
    if (this.fireCd > 0 || this.reloadT > 0) return false;
    if (this.mag <= 0) return false;
    this.mag -= 1;
    this.fireCd = this.fireRate;
    this.recoil = 1;
    return true;
  }

  muzzleWorld() {
    const v = new THREE.Vector3();
    this.muzzle.getWorldPosition(v);
    return v;
  }
}
