// Physics, player controller, enemies, projectiles and simple particles.
'use strict';

const GRAVITY = 900;
const MAX_FALL = 480;

function moveEntity(e, world, dt) {
  e.vy = Math.min(e.vy + (e.noGravity ? 0 : GRAVITY * dt), MAX_FALL);

  let newX = e.x + e.vx * dt;
  if (e.vx !== 0) {
    const dir = Math.sign(e.vx);
    const edgeX = dir > 0 ? newX + e.w : newX;
    const y0 = Math.floor((e.y + 1) / TILE), y1 = Math.floor((e.y + e.h - 2) / TILE);
    const tx = Math.floor(edgeX / TILE);
    let blocked = false;
    for (let ty = y0; ty <= y1; ty++) if (world.isSolid(tx, ty)) blocked = true;
    if (blocked) { newX = dir > 0 ? tx * TILE - e.w : (tx + 1) * TILE; e.vx = 0; }
  }
  e.x = newX;

  let newY = e.y + e.vy * dt;
  e.onGround = false;
  if (e.vy !== 0) {
    const dir = Math.sign(e.vy);
    const edgeY = dir > 0 ? newY + e.h : newY;
    const x0 = Math.floor((e.x + 1) / TILE), x1 = Math.floor((e.x + e.w - 2) / TILE);
    const ty = Math.floor(edgeY / TILE);
    let blocked = false;
    for (let tx = x0; tx <= x1; tx++) if (world.isSolid(tx, ty)) blocked = true;
    if (blocked) {
      newY = dir > 0 ? ty * TILE - e.h : (ty + 1) * TILE;
      if (dir > 0) e.onGround = true;
      e.vy = 0;
    }
  }
  e.y = newY;
}

function groundAhead(e, world, dir) {
  const footY = Math.floor((e.y + e.h + 1) / TILE);
  const tx = Math.floor((dir > 0 ? e.x + e.w + 2 : e.x - 2) / TILE);
  return world.isSolid(tx, footY);
}
function wallAhead(e, world, dir) {
  const tx = Math.floor((dir > 0 ? e.x + e.w + 2 : e.x - 2) / TILE);
  const ty = Math.floor((e.y + e.h - 4) / TILE);
  return world.isSolid(tx, ty);
}

// ---------------------------------------------------------------- Player --
class Player {
  constructor(x, y) {
    this.x = x; this.y = y; this.vx = 0; this.vy = 0;
    this.w = 16; this.h = 26;
    this.onGround = false; this.facing = 1;
    this.maxHealth = 100; this.health = 100;
    this.hurtTimer = 0; this.walkFrame = 0; this.walkTimer = 0;
    this.mining = null; this.miningProgress = 0;
    this.attackCooldown = 0;
    this.dead = false;
  }

  get cx() { return this.x + this.w / 2; }
  get cy() { return this.y + this.h / 2; }

  takeDamage(amount, fromX) {
    if (this.hurtTimer > 0 || this.dead) return;
    this.health -= amount;
    this.hurtTimer = 0.6;
    this.vx = (this.cx < fromX ? -1 : 1) * 90;
    this.vy = -140;
    if (this.health <= 0) { this.health = 0; this.dead = true; }
  }

  respawn(point) {
    this.x = point.x; this.y = point.y; this.vx = 0; this.vy = 0;
    this.health = this.maxHealth; this.dead = false; this.hurtTimer = 1;
  }

  update(dt, input, world) {
    if (this.dead) return;
    const speed = 110;
    this.vx = input.moveX * speed;
    if (input.moveX !== 0) this.facing = input.moveX > 0 ? 1 : -1;
    if (input.jump && this.onGround) this.vy = -270;
    moveEntity(this, world, dt);

    if (this.hurtTimer > 0) this.hurtTimer -= dt;
    if (this.attackCooldown > 0) this.attackCooldown -= dt;

    if (Math.abs(this.vx) > 5 && this.onGround) {
      this.walkTimer += dt;
      if (this.walkTimer > 0.14) { this.walkTimer = 0; this.walkFrame = this.walkFrame === 1 ? 2 : 1; }
    } else this.walkFrame = 0;
  }
}

// --------------------------------------------------------------- Arrow ----
class Arrow {
  constructor(x, y, vx, vy, damage) {
    this.x = x; this.y = y; this.vx = vx; this.vy = vy;
    this.w = 8; this.h = 4; this.damage = damage; this.dead = false; this.life = 4;
  }
  update(dt, world, player) {
    this.life -= dt;
    this.vy += 260 * dt;
    this.x += this.vx * dt; this.y += this.vy * dt;
    if (this.life <= 0) { this.dead = true; return; }
    const tx = Math.floor((this.x + this.w / 2) / TILE), ty = Math.floor((this.y + this.h / 2) / TILE);
    if (world.isSolid(tx, ty)) { this.dead = true; return; }
    if (Util.aabbOverlap(this.x, this.y, this.w, this.h, player.x, player.y, player.w, player.h)) {
      player.takeDamage(this.damage, this.x);
      this.dead = true;
    }
  }
}

// -------------------------------------------------------------- Enemies ---
class Enemy {
  constructor(x, y, w, h, health, damage, speed) {
    this.x = x; this.y = y; this.vx = 0; this.vy = 0;
    this.w = w; this.h = h; this.health = health; this.maxHealth = health;
    this.damage = damage; this.speed = speed; this.onGround = false;
    this.dir = Math.random() < 0.5 ? -1 : 1;
    this.hitCooldown = 0; this.hurtFlash = 0; this.dead = false;
    this.wanderTimer = Math.random() * 2;
    this.walkFrame = 0; this.walkTimer = 0;
    this.noGravity = false;
  }
  get cx() { return this.x + this.w / 2; }
  get cy() { return this.y + this.h / 2; }

  takeDamage(amount, fromX) {
    this.health -= amount;
    this.hurtFlash = 0.2;
    this.vx = (this.cx < fromX ? -1 : 1) * 120;
    this.vy = -120;
    if (this.health <= 0) this.dead = true;
  }

  touchPlayer(player, dt) {
    if (this.hitCooldown > 0) { this.hitCooldown -= dt; return; }
    if (Util.aabbOverlap(this.x, this.y, this.w, this.h, player.x, player.y, player.w, player.h)) {
      player.takeDamage(this.damage, this.cx);
      this.hitCooldown = 0.8;
    }
  }
}

class Zombie extends Enemy {
  constructor(x, y) { super(x, y, 16, 26, 35, 9, 55); this.kind = 'zombie'; this.dropItem = 'rottenFlesh'; }
  update(dt, world, player) {
    const distX = player.cx - this.cx, distY = player.cy - this.cy;
    const seesPlayer = Math.abs(distX) < 260 && Math.abs(distY) < 90;
    if (seesPlayer) {
      this.dir = distX > 0 ? 1 : -1;
      this.vx = this.dir * this.speed;
      if (this.onGround && wallAhead(this, world, this.dir)) this.vy = -260;
    } else {
      this.wanderTimer -= dt;
      if (this.wanderTimer <= 0) { this.dir = Math.random() < 0.5 ? -1 : 1; this.wanderTimer = 2 + Math.random() * 3; }
      if (this.onGround && !groundAhead(this, world, this.dir)) this.dir *= -1;
      if (this.onGround && wallAhead(this, world, this.dir)) this.vy = -260;
      this.vx = this.dir * this.speed * 0.6;
    }
    moveEntity(this, world, dt);
    if (this.hurtFlash > 0) this.hurtFlash -= dt;
    this.touchPlayer(player, dt);
    if (Math.abs(this.vx) > 5) { this.walkTimer += dt; if (this.walkTimer > 0.16) { this.walkTimer = 0; this.walkFrame = this.walkFrame === 1 ? 2 : 1; } }
  }
}

class Skeleton extends Enemy {
  constructor(x, y) {
    super(x, y, 16, 26, 28, 7, 40);
    this.kind = 'skeleton'; this.dropItem = 'bone';
    this.shootCooldown = 1.2;
  }
  update(dt, world, player, arrows) {
    const distX = player.cx - this.cx, distY = player.cy - this.cy;
    const dist = Math.abs(distX);
    const seesPlayer = dist < 320 && Math.abs(distY) < 90;
    this.shootCooldown -= dt;
    if (seesPlayer) {
      this.dir = distX > 0 ? 1 : -1;
      if (dist < 90) this.vx = -this.dir * this.speed;
      else if (dist > 220) this.vx = this.dir * this.speed;
      else this.vx = 0;
      if (this.onGround && wallAhead(this, world, this.dir) && this.vx !== 0) this.vy = -260;
      if (this.shootCooldown <= 0) {
        this.shootCooldown = 1.6 + Math.random() * 0.6;
        const spd = 210;
        const ang = Math.atan2(distY - 6, distX);
        arrows.push(new Arrow(this.cx, this.cy, Math.cos(ang) * spd, Math.sin(ang) * spd, 8));
      }
    } else {
      this.wanderTimer -= dt;
      if (this.wanderTimer <= 0) { this.dir = Math.random() < 0.5 ? -1 : 1; this.wanderTimer = 2 + Math.random() * 3; }
      if (this.onGround && !groundAhead(this, world, this.dir)) this.dir *= -1;
      this.vx = this.dir * this.speed * 0.5;
    }
    moveEntity(this, world, dt);
    if (this.hurtFlash > 0) this.hurtFlash -= dt;
    this.touchPlayer(player, dt);
    if (Math.abs(this.vx) > 5) { this.walkTimer += dt; if (this.walkTimer > 0.16) { this.walkTimer = 0; this.walkFrame = this.walkFrame === 1 ? 2 : 1; } }
  }
}

class FlyingEye extends Enemy {
  constructor(x, y) {
    super(x, y, 16, 16, 22, 8, 70);
    this.kind = 'flyingEye'; this.dropItem = 'bone';
    this.noGravity = true;
    this.bob = Math.random() * Math.PI * 2;
  }
  update(dt, world, player) {
    const dx = player.cx - this.cx, dy = player.cy - this.cy;
    const dist = Math.max(1, Math.hypot(dx, dy));
    this.bob += dt * 6;
    if (dist < 400) {
      this.vx = (dx / dist) * this.speed + Math.cos(this.bob) * 30;
      this.vy = (dy / dist) * this.speed + Math.sin(this.bob) * 30;
      this.dir = dx > 0 ? 1 : -1;
    } else {
      this.vx = Math.cos(this.bob * 0.3) * 30;
      this.vy = Math.sin(this.bob * 0.5) * 20;
    }
    this.x += this.vx * dt; this.y += this.vy * dt;
    if (this.hurtFlash > 0) this.hurtFlash -= dt;
    this.touchPlayer(player, dt);
  }
}

// -------------------------------------------------------------- Particle --
class Particle {
  constructor(x, y, color) {
    this.x = x; this.y = y; this.color = color;
    this.vx = (Math.random() - 0.5) * 90;
    this.vy = -Math.random() * 90 - 20;
    this.life = 0.5 + Math.random() * 0.3;
    this.age = 0;
  }
  update(dt) {
    this.age += dt;
    this.vy += 400 * dt;
    this.x += this.vx * dt; this.y += this.vy * dt;
    return this.age < this.life;
  }
}
