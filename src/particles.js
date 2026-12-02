import * as THREE from 'three';

// Pooled particle bursts (tiny emissive boxes).
export class Particles {
  constructor(scene, max = 320) {
    this.scene = scene;
    this.max = max;
    this.geo = new THREE.BoxGeometry(0.16, 0.16, 0.16);
    this.pool = [];
    for (let i = 0; i < max; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1 });
      const m = new THREE.Mesh(this.geo, mat);
      m.visible = false;
      m.castShadow = false;
      scene.add(m);
      this.pool.push({ mesh: m, vel: new THREE.Vector3(), life: 0, maxLife: 1, spin: new THREE.Vector3(), gravity: 9 });
    }
    this.cursor = 0;
  }

  burst(pos, { count = 14, color = 0xffffff, speed = 5, life = 0.7, size = 1, gravity = 9, spread = 1 } = {}) {
    for (let i = 0; i < count; i++) {
      const p = this.pool[this.cursor];
      this.cursor = (this.cursor + 1) % this.max;
      p.mesh.visible = true;
      p.mesh.position.copy(pos);
      p.mesh.scale.setScalar(size * (0.6 + Math.random() * 0.9));
      p.mesh.material.color.setHex(color);
      p.mesh.material.opacity = 1;
      p.life = p.maxLife = life * (0.6 + Math.random() * 0.7);
      p.gravity = gravity;
      const a = Math.random() * Math.PI * 2;
      const up = (Math.random() - 0.2) * speed * 0.8;
      const h = Math.random() * speed * spread;
      p.vel.set(Math.cos(a) * h, up, Math.sin(a) * h);
      p.spin.set(Math.random() * 12, Math.random() * 12, Math.random() * 12);
    }
  }

  update(dt) {
    for (const p of this.pool) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) { p.mesh.visible = false; continue; }
      p.vel.y -= p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      if (p.mesh.position.y < 0.08) { p.mesh.position.y = 0.08; p.vel.y *= -0.35; p.vel.x *= 0.7; p.vel.z *= 0.7; }
      p.mesh.rotation.x += p.spin.x * dt; p.mesh.rotation.y += p.spin.y * dt; p.mesh.rotation.z += p.spin.z * dt;
      p.mesh.material.opacity = Math.min(1, p.life / (p.maxLife * 0.6));
    }
  }
}

// Pool of stretched-cylinder tracer beams that fade quickly.
export class Tracers {
  constructor(scene, max = 24) {
    this.scene = scene;
    this.pool = [];
    const geo = new THREE.CylinderGeometry(0.028, 0.028, 1, 5, 1, true);
    geo.translate(0, 0.5, 0); // pivot at base
    for (let i = 0; i < max; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
      const m = new THREE.Mesh(geo, mat);
      m.visible = false;
      scene.add(m);
      this.pool.push({ mesh: m, life: 0, maxLife: 1 });
    }
    this.cursor = 0;
    this._dir = new THREE.Vector3();
    this._up = new THREE.Vector3(0, 1, 0);
  }

  fire(from, to, color = 0xffd27a, life = 0.08) {
    const use = this.pool[this.cursor];
    this.cursor = (this.cursor + 1) % this.pool.length;
    use.mesh.visible = true;
    use.mesh.position.copy(from);
    this._dir.subVectors(to, from);
    const len = this._dir.length();
    if (len < 0.01) return;
    this._dir.normalize();
    use.mesh.quaternion.setFromUnitVectors(this._up, this._dir);
    use.mesh.scale.set(1, len, 1);
    use.mesh.material.color.setHex(color);
    use.mesh.material.opacity = 0.95;
    use.life = use.maxLife = life;
  }

  update(dt) {
    for (const t of this.pool) {
      if (t.life <= 0) continue;
      t.life -= dt;
      if (t.life <= 0) { t.mesh.visible = false; continue; }
      t.mesh.material.opacity = (t.life / t.maxLife) * 0.95;
    }
  }
}
