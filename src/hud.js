// DOM/HUD manager: health, ammo, score, banner, minimap, popups, overlays.
export class HUD {
  constructor() {
    this.el = id => document.getElementById(id);
    this.hud = this.el('hud');
    this.healthFill = this.el('health-fill');
    this.score = this.el('score-val');
    this.mag = this.el('ammo-mag');
    this.reserve = this.el('ammo-reserve');
    this.reloadHint = this.el('reload-hint');
    this.kills = this.el('kills-val');
    this.hostiles = this.el('hostiles-val');
    this.grenades = this.el('grenades-val');
    this.banner = this.el('banner');
    this.crosshair = this.el('crosshair');
    this.damageFlash = this.el('damage-flash');
    this.minimap = this.el('minimap');
    this.mm = this.minimap.getContext('2d');
    this.menu = this.el('menu');
    this.pause = this.el('pause');
    this.gameover = this.el('gameover');
    this.gameoverTitle = this.el('gameover-title');
    this.finalScore = this.el('final-score');
    this.finalKills = this.el('final-kills');

    this.bannerTimer = null;

    // restart button binding happens in game.js
    this.crosshairX = window.innerWidth / 2;
    this.crosshairY = window.innerHeight / 2;
  }

  show() { this.hud.classList.add('visible'); this.crosshair.classList.add('visible'); }
  hide() { this.hud.classList.remove('visible'); this.crosshair.classList.remove('visible'); }

  showMenu() { this.menu.classList.remove('hidden'); this.hide(); }
  hideMenu() { this.menu.classList.add('hidden'); }

  setPaused(p) { this.pause.classList.toggle('hidden', !p); this.crosshair.classList.toggle('visible', !p); }

  showGameOver(title, score, kills, won) {
    this.gameoverTitle.textContent = title;
    this.gameoverTitle.classList.toggle('won', !!won);
    this.finalScore.textContent = score;
    this.finalKills.textContent = kills;
    this.gameover.classList.remove('hidden');
    this.hide();
  }
  hideGameOver() { this.gameover.classList.add('hidden'); }

  update(player, score, kills, hostiles, grenades) {
    const pct = Math.max(0, player.health / player.maxHealth * 100);
    this.healthFill.style.width = pct + '%';
    this.healthFill.classList.toggle('low', pct < 35);
    this.score.textContent = score;
    this.mag.textContent = player.mag;
    this.reserve.textContent = '/ ' + player.reserve;
    this.reloadHint.textContent = player.isReloading ? 'RELOADING…' : (player.mag === 0 ? 'PRESS R' : '');
    this.kills.textContent = kills;
    this.hostiles.textContent = hostiles;
    this.grenades.textContent = grenades;
  }

  bannerText(text, cls = '') {
    this.banner.textContent = text;
    this.banner.className = cls;
    this.banner.style.opacity = 1;
    clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => { this.banner.style.opacity = 0; }, 1500);
  }

  damageFlashAt(strength) {
    this.damageFlash.style.opacity = Math.min(1, strength);
    clearTimeout(this._dfTimer);
    this._dfTimer = setTimeout(() => { this.damageFlash.style.opacity = 0; }, 140);
  }

  setCrosshair(x, y) {
    this.crosshairX = x; this.crosshairY = y;
    this.crosshair.style.left = x + 'px';
    this.crosshair.style.top = y + 'px';
  }

  popupAtScreen(sx, sy, text, color = null) {
    const d = document.createElement('div');
    d.className = 'popup';
    d.textContent = text;
    if (color) d.style.color = color;
    d.style.left = sx + 'px';
    d.style.top = sy + 'px';
    document.body.appendChild(d);
    setTimeout(() => d.remove(), 950);
  }

  drawMinimap(player, enemies, pickups, obstacles, half, start, exit) {
    const c = this.mm, S = this.minimap.width;
    c.clearRect(0, 0, S, S);
    c.fillStyle = 'rgba(10,16,24,0.55)';
    c.fillRect(0, 0, S, S);
    const s = S / (half * 2);
    const tx = x => (x + half) * s;
    const tz = z => (z + half) * s;
    // border
    c.strokeStyle = 'rgba(55,224,200,0.55)';
    c.lineWidth = 3;
    c.strokeRect(4, 4, S - 8, S - 8);
    // obstacles
    c.fillStyle = 'rgba(150,125,70,0.8)';
    for (const k of obstacles) {
      c.fillRect(tx(k.minX), tz(k.minZ), (k.maxX - k.minX) * s, (k.maxZ - k.minZ) * s);
    }
    // start pad
    c.strokeStyle = '#37e0c8';
    c.lineWidth = 2;
    c.strokeRect(tx(start.x) - 5, tz(start.z) - 5, 10, 10);
    // exit marker
    c.fillStyle = '#ffb02e';
    c.beginPath();
    c.moveTo(tx(exit.x), tz(exit.z) - 9);
    c.lineTo(tx(exit.x) + 9, tz(exit.z));
    c.lineTo(tx(exit.x), tz(exit.z) + 9);
    c.lineTo(tx(exit.x) - 9, tz(exit.z));
    c.closePath(); c.fill();
        // pickups
    for (const p of pickups) {
      c.fillStyle = p.type === 'ammo' ? '#ffd277' : (p.type === 'health' ? '#5aff7a' : '#9fe07b');
      c.beginPath(); c.arc(tx(p.pos.x), tz(p.pos.z), 7, 0, Math.PI * 2); c.fill();
    }
    // enemies
    for (const e of enemies) {
      c.fillStyle = '#ff5252';
      c.beginPath(); c.arc(tx(e.pos.x), tz(e.pos.z), 6, 0, Math.PI * 2); c.fill();
    }
    // player
    c.fillStyle = '#37e0c8';
    c.beginPath(); c.arc(tx(player.pos.x), tz(player.pos.z), 9, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#fff';
    c.lineWidth = 2;
    c.beginPath(); c.arc(tx(player.pos.x), tz(player.pos.z), 13, 0, Math.PI * 2); c.stroke();
  }
}
