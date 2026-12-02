import * as THREE from 'three';
import { ARENA_HALF } from './arena.js';

let uid = 1;

export class Enemy {
  constructor(scene, x, z, wave) {
    this.id = uid++;
    this.maxHealth = this.health = 26 + wave * 9;
    this.speed = Math.min(5.4, 2.2 + wave * 0.14);
    this.fireCd = 1.6 + Math.random() * 1.6;
    this.fireRate = Math.max(1.5, 2.9 - wave * 0.1);
    this.damage = 3.5 + Math.min(7, wave * 0.6);
    this.pos = new THREE.Vector3(x, 0, z);
    this.yaw = 0;
    this.walkPhase = Math.random() * 10;
    this.flash = 0;
    this.dead = false;
    this.alerted = false;

    const g = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x8c3232, roughness: 0.66, metalness: 0.2, emissive: 0x330000 });
    this.bodyMat = bodyMat;

    const legs = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.36), new THREE.MeshStandardMaterial({ color: 0x241f22, roughness: 0.8 }));
    legs.position.y = 0.28; legs.castShadow = true; g.add(legs);

    this.torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 0.42, 4, 10), bodyMat);
    this.torso.position.y = 0.85; this.torso.castShadow = true; g.add(this.torso);

    const vest = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.3, 0.4), new THREE.MeshStandardMaterial({ color: 0x1b1f24, roughness: 0.5, metalness: 0.6 }));
    vest.position.y = 0.82; vest.castShadow = true; g.add(vest);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), new THREE.MeshStandardMaterial({ color: 0xc9a189, roughness: 0.6 }));
    head.position.y = 1.38; head.castShadow = true; g.add(head);

    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), new THREE.MeshStandardMaterial({ color: 0x6e2626, roughness: 0.5, metalness: 0.3 }));
    helmet.position.y = 1.42; helmet.castShadow = true; g.add(helmet);

    const visorMat = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0xff4d4d, emissiveIntensity: 1.2, roughness: 0.4 });
    this.visorMat = visorMat;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.09, 0.1), visorMat);
    visor.position.set(0, 1.38, 0.18); g.add(visor);

    const gun = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.72), new THREE.MeshStandardMaterial({ color: 0x22262c, roughness: 0.35, metalness: 0.7 }));
    gun.position.set(-0.3, 0.92, 0.32); gun.castShadow = true; g.add(gun);
    this.gun = gun;

    this.muzzle = new THREE.Object3D();
    this.muzzle.position.set(-0.3, 0.92, 0.72); g.add(this.muzzle);

    // health bar above head (bg + fill)
    const barBg = new THREE.Mesh(
      new THREE.PlaneGeometry(1.45, 0.22),
      new THREE.MeshBasicMaterial({ color: 0x101418, transparent: true, opacity: 0.82, depthWrite: false, toneMapped: false })
    );
    barBg.position.y = 2.0;
    barBg.renderOrder = 10;
    g.add(barBg);
    this.barFill = new THREE.Mesh(
      new THREE.PlaneGeometry(1.36, 0.15),
      new THREE.MeshBasicMaterial({ color: 0x5aff7a, transparent: true, opacity: 1, depthWrite: false, toneMapped: false })
    );
    this.barFill.position.y = 2.0;
    this.barFill.renderOrder = 11;
    this._fwd = new THREE.Vector3();
    g.add(this.barFill);
    this.barBg = barBg;

    this.group = g;
    this.legs = legs;
    this._gq = new THREE.Quaternion();
    this._gi = new THREE.Quaternion();
    scene.add(g);
    this.group.position.set(x, 0, z);
  }

  update(dt, playerPos, colliders, camQuat) {
    if (this.dead) return;
    const dx = playerPos.x - this.pos.x, dz = playerPos.z - this.pos.z;
    const dist = Math.hypot(dx, dz);

    if (!this.alerted) {
      // idle: hold position, slowly turn toward the player
      const target = Math.atan2(dx, dz);
      let dy = target - this.yaw;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      this.yaw += dy * Math.min(1, dt * 1.6);
      this.group.position.set(this.pos.x, 0, this.pos.z);
      this.group.rotation.y = this.yaw;
      this.torso.position.y = 0.85 + Math.sin(performance.now() * 0.0016 + this.id * 1.7) * 0.03;
      this.barFill.scale.x = 1;
      this.barBg.material.opacity = 0;
      this.barFill.material.opacity = 0;
      this.fireCd -= dt;
      this.dist = dist;
      return;
    }

    this.barBg.material.opacity = 0.82;
    this.barFill.material.opacity = 1;

    this.yaw = Math.atan2(dx, dz);

    if (dist > 5.5) {
      const step = this.speed * dt;
      this.pos.x += (dx / dist) * step;
      this.pos.z += (dz / dist) * step;
    } else {
      this.pos.x += Math.cos(this.yaw + Math.PI / 2) * Math.sin(performance.now() * 0.0012 + this.id) * this.speed * 0.35 * dt;
      this.pos.z += Math.sin(this.yaw + Math.PI / 2) * Math.sin(performance.now() * 0.0012 + this.id) * this.speed * 0.35 * dt;
    }

    // clamp to arena and crates
    const H = ARENA_HALF - 0.6;
    this.pos.x = Math.max(-H, Math.min(H, this.pos.x));
    this.pos.z = Math.max(-H, Math.min(H, this.pos.z));
    for (const c of colliders) {
      const res = this._collide(c);
      if (res) { this.pos.x = res.x; this.pos.z = res.z; }
    }

    this.walkPhase += dt * this.speed * 1.9;
    this.legs.rotation.x = Math.sin(this.walkPhase) * 0.4;
    this.legs.position.y = 0.28 + Math.abs(Math.sin(this.walkPhase)) * 0.07;
    this.torso.position.y = 0.85 + Math.abs(Math.sin(this.walkPhase * 0.5)) * 0.06;

    this.group.position.set(this.pos.x, 0, this.pos.z);
    this.group.rotation.y = this.yaw;

    // health bar billboards toward camera
    this.group.getWorldQuaternion(this._gq);
    this._gi.copy(this._gq).invert();
    this.barBg.quaternion.copy(this._gi).multiply(camQuat);
    this.barFill.quaternion.copy(this.barBg.quaternion);
    this._fwd.set(0, 0, 0.02).applyQuaternion(this.barBg.quaternion);
    this.barFill.position.set(this.barFill.position.x, 2.0, 0);
    this.barFill.position.add(this._fwd);

    const pct = Math.max(0, this.health / this.maxHealth);
    this.barFill.scale.x = Math.max(0.001, pct);
    this.barFill.position.x = -(1.36 * (1 - pct)) / 2;
    const hue = pct * 120;
    this.barFill.material.color.setHSL(hue / 360, 1, 0.65);

    if (this.flash > 0) {
      this.flash -= dt;
      this.bodyMat.emissive.setHex(0xff2222);
      this.bodyMat.emissiveIntensity = 1.4;
    } else {
      this.bodyMat.emissive.setHex(0x330000);
      this.bodyMat.emissiveIntensity = 1;
    }

    this.visorMat.emissiveIntensity = this.alerted ? 1.8 + 1.3 * Math.sin(performance.now() * 0.009 + this.id * 2.1) : 1.2;

    this.fireCd -= dt;
    this.dist = dist;
  }

  _collide(rect) {
    const r = 0.62;
    const cx = Math.max(rect.minX, Math.min(this.pos.x, rect.maxX));
    const cz = Math.max(rect.minZ, Math.min(this.pos.z, rect.maxZ));
    const dx = this.pos.x - cx, dz = this.pos.z - cz;
    const d2 = dx * dx + dz * dz;
    if (d2 >= r * r) return null;
    if (d2 > 1e-9) {
      const d = Math.sqrt(d2);
      return { x: cx + (dx / d) * r, z: cz + (dz / d) * r };
    }
    const pushL = this.pos.x - rect.minX + r, pushR = rect.maxX - this.pos.x + r;
    const pushT = this.pos.z - rect.minZ + r, pushB = rect.maxZ - this.pos.z + r;
    const m = Math.min(pushL, pushR, pushT, pushB);
    if (m === pushL) return { x: rect.minX - r, z: this.pos.z };
    if (m === pushR) return { x: rect.maxX + r, z: this.pos.z };
    if (m === pushT) return { x: this.pos.x, z: rect.minZ - r };
    return { x: this.pos.x, z: rect.maxZ + r };
  }

  takeDamage(amount) {
    this.health -= amount;
    this.flash = 0.12;
    return this.health <= 0;
  }

  muzzleWorld() {
    const v = new THREE.Vector3();
    this.muzzle.getWorldPosition(v);
    return v;
  }

  dispose(scene) {
    scene.remove(this.group);
    this.group.traverse(o => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.dispose());
    });
  }
}
