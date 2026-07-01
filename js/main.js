// Boots the game: builds sprites/registries, generates or loads a world,
// wires up input, runs the update/render loop, and drives the HUD.
'use strict';

const RENDER_SCALE = 2;
const DAY_LENGTH = 260; // seconds for a full day/night cycle
const MAX_ENEMIES = 14;
const SAVE_KEY = 'terraria_web_clone_save_v1';

let canvas, ctx, world, player, inventory, invUI, craftUI;
let enemies = [], arrows = [], particles = [];
let camera = { x: 0, y: 0 };
let dayTime = 0.28; // 0..1, 0 = dawn
let spawnTimer = 2;
let lastFrame = 0;
let saveTimer = 0;

const input = { left: false, right: false, jump: false, leftMouse: false, rightMouse: false, mouseX: 0, mouseY: 0 };
let placeCooldown = 0;

function sampleColor(cnv) {
  const c = cnv.getContext('2d');
  const d = c.getImageData(Math.floor(cnv.width / 2), Math.floor(cnv.height / 2), 1, 1).data;
  return `rgb(${d[0]},${d[1]},${d[2]})`;
}

function screenPos(wx, wy) { return [(wx - camera.x) * RENDER_SCALE, (wy - camera.y) * RENDER_SCALE]; }

function ambientBrightness(t) {
  // t=0.25 -> noon (bright), t=0.75 -> midnight (dark), with a floor so
  // outdoor areas are never pitch black at night.
  const b = (Math.cos((t - 0.25) * Math.PI * 2) + 1) / 2;
  return Util.clamp(b, 0.12, 1);
}

function init() {
  buildSprites();
  buildBlocks();
  buildItems();
  for (const key in BLOCKS) BLOCKS[key].particleColor = sampleColor(BLOCKS[key].sprite);

  canvas = document.getElementById('game-canvas');
  ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  resize();
  window.addEventListener('resize', resize);

  const saved = loadGame();
  if (saved) {
    world = saved.world; inventory = saved.inventory;
    player = new Player(saved.player.x, saved.player.y);
    player.health = saved.player.health;
    dayTime = saved.time;
  } else {
    world = new World(260, 130);
    world.generate(Math.floor(Math.random() * 1e9));
    const sp = world.spawnPoint();
    player = new Player(sp.x, sp.y);
    inventory = new Inventory();
    inventory.addItem('woodPickaxe', 1);
    inventory.addItem('woodAxe', 1);
    inventory.addItem('woodSword', 1);
    inventory.addItem('torch', 10);
  }

  invUI = new InventoryUI(inventory);
  craftUI = new CraftingUI(inventory);
  invUI.render();

  setupInput();
  document.getElementById('respawn-btn').addEventListener('click', () => {
    player.respawn(world.spawnPoint());
    document.getElementById('death-screen').classList.add('hidden');
  });
  document.getElementById('dismiss-help').addEventListener('click', () => {
    document.getElementById('help-overlay').classList.add('hidden');
  });
  document.getElementById('reset-world-btn').addEventListener('click', () => {
    if (confirm('Delete this world and start a new one?')) { localStorage.removeItem(SAVE_KEY); location.reload(); }
  });

  requestAnimationFrame(loop);
}

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}

function setupInput() {
  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyA' || e.code === 'ArrowLeft') input.left = true;
    if (e.code === 'KeyD' || e.code === 'ArrowRight') input.right = true;
    if (e.code === 'KeyW' || e.code === 'ArrowUp' || e.code === 'Space') input.jump = true;
    if (e.code === 'KeyE') invUI.toggle();
    if (e.code === 'Escape') invUI.toggle(false);
    const num = parseInt(e.key, 10);
    if (num >= 1 && num <= 9) inventory.selected = num - 1;
  });
  window.addEventListener('keyup', (e) => {
    if (e.code === 'KeyA' || e.code === 'ArrowLeft') input.left = false;
    if (e.code === 'KeyD' || e.code === 'ArrowRight') input.right = false;
    if (e.code === 'KeyW' || e.code === 'ArrowUp' || e.code === 'Space') input.jump = false;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('mousedown', (e) => {
    if (e.button === 0) input.leftMouse = true;
    if (e.button === 2) input.rightMouse = true;
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) input.leftMouse = false;
    if (e.button === 2) input.rightMouse = false;
  });
  window.addEventListener('mousemove', (e) => { input.mouseX = e.clientX; input.mouseY = e.clientY; });
  canvas.addEventListener('wheel', (e) => {
    const dir = Math.sign(e.deltaY);
    inventory.selected = (inventory.selected + dir + HOTBAR_SIZE) % HOTBAR_SIZE;
  });
}

// ------------------------------------------------------------- Mining -----
function mouseWorld() {
  return { x: input.mouseX / RENDER_SCALE + camera.x, y: input.mouseY / RENDER_SCALE + camera.y };
}

function toolStats(item) {
  if (!item) return { kind: 'hand', tier: 0, power: 1, damage: 3 };
  if (item.type === 'tool') return { kind: item.toolKind, tier: item.tier, power: item.power, damage: 2 };
  if (item.type === 'weapon') return { kind: 'sword', tier: item.tier, power: 1, damage: item.damage };
  return { kind: 'none', tier: 0, power: 0.6, damage: 2 };
}

function findEnemyNear(wx, wy, radius) {
  let best = null, bestD = radius;
  for (const en of enemies) {
    const d = Math.hypot(en.cx - wx, en.cy - wy);
    if (d < bestD) { bestD = d; best = en; }
  }
  return best;
}

function handleMiningAndPlacing(dt) {
  if (placeCooldown > 0) placeCooldown -= dt;
  if (invUI.open || player.dead) { player.mining = null; return; }
  const mw = mouseWorld();
  const reach = TILE * 5.5;
  const dist = Math.hypot(mw.x - player.cx, mw.y - player.cy);
  const tx = Math.floor(mw.x / TILE), ty = Math.floor(mw.y / TILE);
  const item = inventory.selectedItem();

  if (input.leftMouse && dist <= reach) {
    const stats = toolStats(item);
    const enemy = findEnemyNear(mw.x, mw.y, 26);
    if (enemy && player.attackCooldown <= 0) {
      enemy.takeDamage(stats.damage, player.cx);
      player.attackCooldown = stats.kind === 'sword' ? 0.35 : 0.5;
      player.mining = null;
      return;
    }
    const blockId = world.getTile(tx, ty);
    if (blockId !== BLOCK.AIR && blockId !== BLOCK.WATER) {
      const def = BLOCKS[blockId];
      const key = tx + ',' + ty;
      if (!player.mining || player.mining.key !== key) player.mining = { key, tx, ty, progress: 0 };
      const canMine = def.minToolTier === 0 || (stats.kind === def.toolKind && stats.tier >= def.minToolTier);
      if (canMine && def.hardness < Infinity) {
        const speed = (def.toolKind === stats.kind) ? stats.power : 0.6;
        player.mining.progress += dt * 1000 * speed;
        if (player.mining.progress >= def.hardness) {
          world.setTile(tx, ty, BLOCK.AIR);
          spawnBreakParticles(tx, ty, def.particleColor);
          if (def.item) inventory.addItem(def.item, 1);
          player.mining = null;
          invUI.render();
        }
      }
    } else player.mining = null;
  } else player.mining = null;

  if (input.rightMouse && dist <= reach && placeCooldown <= 0 && item && item.type === 'block') {
    const target = world.getTile(tx, ty);
    if (target === BLOCK.AIR) {
      const overlapsPlayer = Util.aabbOverlap(tx * TILE, ty * TILE, TILE, TILE, player.x, player.y, player.w, player.h);
      if (!overlapsPlayer) {
        world.setTile(tx, ty, item.blockId);
        inventory.removeItem(item.id, 1);
        placeCooldown = 0.18;
        invUI.render();
      }
    }
  }
}

function spawnBreakParticles(tx, ty, color) {
  for (let i = 0; i < 6; i++) particles.push(new Particle(tx * TILE + TILE / 2, ty * TILE + TILE / 2, color));
}

// ------------------------------------------------------------- Spawning ---
function trySpawnEnemy(isNight) {
  if (enemies.length >= MAX_ENEMIES) return;
  const side = Math.random() < 0.5 ? -1 : 1;
  const dx = 260 + Math.random() * 320;
  let tx = Math.floor((player.cx + side * dx) / TILE);
  tx = Util.clamp(tx, 5, world.width - 6);

  const roll = Math.random();
  const flyingChance = 0.35;
  const groundChance = isNight ? 0.9 : 0.15;

  if (roll < flyingChance) {
    const sy = world.surface[tx] * TILE;
    const y = sy - 40 - Math.random() * 140;
    enemies.push(new FlyingEye(tx * TILE, y));
  } else if (roll < flyingChance + groundChance) {
    const sy = (world.surface[tx] - 2) * TILE;
    enemies.push(Math.random() < 0.55 ? new Zombie(tx * TILE, sy) : new Skeleton(tx * TILE, sy));
  }
}

// ------------------------------------------------------------- Update -----
function update(dt) {
  dayTime += dt / DAY_LENGTH;
  if (dayTime >= 1) dayTime -= 1;
  const brightness = ambientBrightness(dayTime);
  const isNight = brightness < 0.35;

  if (!invUI.open) {
    input.moveX = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    player.update(dt, { moveX: input.moveX, jump: input.jump }, world);
  } else {
    player.update(dt, { moveX: 0, jump: false }, world);
  }
  handleMiningAndPlacing(dt);

  for (const en of enemies) {
    if (en.kind === 'skeleton') en.update(dt, world, player, arrows);
    else en.update(dt, world, player);
  }
  enemies = enemies.filter(en => {
    if (en.dead) { inventory.addItem(en.dropItem, 1 + Math.floor(Math.random() * 2)); invUI.render(); return false; }
    return true;
  });
  for (const a of arrows) a.update(dt, world, player);
  arrows = arrows.filter(a => !a.dead);
  particles = particles.filter(p => p.update(dt));

  spawnTimer -= dt;
  if (spawnTimer <= 0) { spawnTimer = 1.6 + Math.random() * 1.4; trySpawnEnemy(isNight); }

  const viewW = canvas.width / RENDER_SCALE, viewH = canvas.height / RENDER_SCALE;
  camera.x = Util.clamp(player.cx - viewW / 2, -viewW * 0.4, world.width * TILE - viewW * 0.6);
  camera.y = Util.clamp(player.cy - viewH / 2, -200, world.height * TILE - viewH * 0.4);

  if (player.dead) document.getElementById('death-screen').classList.remove('hidden');

  saveTimer -= dt;
  if (saveTimer <= 0) { saveTimer = 12; saveGame(); }

  updateHud(brightness, isNight, dt);
}

// ------------------------------------------------------------- Render -----
function lerpColor(a, b, t) {
  const pa = a.match(/\d+/g).map(Number), pb = b.match(/\d+/g).map(Number);
  return `rgb(${Math.round(Util.lerp(pa[0], pb[0], t))},${Math.round(Util.lerp(pa[1], pb[1], t))},${Math.round(Util.lerp(pa[2], pb[2], t))})`;
}

function drawSky(brightness) {
  const day = 'rgb(120,190,235)', night = 'rgb(8,10,28)';
  const top = lerpColor(night, day, brightness);
  const bottomDay = 'rgb(200,225,240)', bottomNight = 'rgb(20,22,45)';
  const bottom = lerpColor(bottomNight, bottomDay, brightness);
  const g = ctx.createLinearGradient(0, 0, 0, canvas.height);
  g.addColorStop(0, top); g.addColorStop(1, bottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const arcX = (dayTime * 1.6 - 0.3) * canvas.width;
  const arcY = canvas.height * 0.22 + Math.pow(Math.abs(dayTime - 0.5) * 2, 2) * canvas.height * 0.25;
  ctx.beginPath();
  ctx.fillStyle = brightness > 0.35 ? '#fff6c9' : '#cfd8ef';
  ctx.arc(arcX, arcY, 22, 0, Math.PI * 2);
  ctx.fill();
}

// Centers the sprite horizontally over the entity's hitbox and aligns its
// feet with the hitbox bottom, since sprite pixel size doesn't exactly match
// physics hitbox size.
function drawEntitySprite(cnv, entity, facing) {
  const spriteW = cnv.width / RENDER_SCALE, spriteH = cnv.height / RENDER_SCALE;
  const wx = entity.x + entity.w / 2 - spriteW / 2;
  const wy = entity.y + entity.h - spriteH;
  const [sx, sy] = screenPos(wx, wy);
  ctx.save();
  if (facing < 0) { ctx.translate(sx + cnv.width, sy); ctx.scale(-1, 1); ctx.drawImage(cnv, 0, 0); }
  else ctx.drawImage(cnv, sx, sy);
  ctx.restore();
}

function render(brightness) {
  drawSky(brightness);

  const viewW = canvas.width / RENDER_SCALE, viewH = canvas.height / RENDER_SCALE;
  const x0 = Math.max(0, Math.floor(camera.x / TILE) - 1);
  const x1 = Math.min(world.width - 1, Math.ceil((camera.x + viewW) / TILE) + 1);
  const y0 = Math.max(0, Math.floor(camera.y / TILE) - 1);
  const y1 = Math.min(world.height - 1, Math.ceil((camera.y + viewH) / TILE) + 1);

  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      const id = world.getTile(tx, ty);
      if (id === BLOCK.AIR) continue;
      const def = BLOCKS[id];
      const [sx, sy] = screenPos(tx * TILE, ty * TILE);
      ctx.drawImage(def.sprite, sx, sy, TILE * RENDER_SCALE, TILE * RENDER_SCALE);
    }
  }

  if (player.mining) {
    const def = BLOCKS[world.getTile(player.mining.tx, player.mining.ty)];
    if (def) {
      const pct = Util.clamp(player.mining.progress / def.hardness, 0, 1);
      const [sx, sy] = screenPos(player.mining.tx * TILE, player.mining.ty * TILE);
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.lineWidth = 2;
      ctx.strokeRect(sx + 1, sy + 1, TILE * RENDER_SCALE - 2, TILE * RENDER_SCALE - 2);
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(sx, sy + TILE * RENDER_SCALE + 2, TILE * RENDER_SCALE, 4);
      ctx.fillStyle = '#ffd23f';
      ctx.fillRect(sx, sy + TILE * RENDER_SCALE + 2, TILE * RENDER_SCALE * pct, 4);
    }
  } else {
    const mw = mouseWorld();
    const dist = Math.hypot(mw.x - player.cx, mw.y - player.cy);
    if (dist <= TILE * 5.5 && !invUI.open) {
      const tx = Math.floor(mw.x / TILE), ty = Math.floor(mw.y / TILE);
      const [sx, sy] = screenPos(tx * TILE, ty * TILE);
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1;
      ctx.strokeRect(sx + 1, sy + 1, TILE * RENDER_SCALE - 2, TILE * RENDER_SCALE - 2);
    }
  }

  for (const en of enemies) {
    if (en.kind === 'flyingEye') {
      const cnv = SPRITES.entities.flyingEye;
      const [sx, sy] = screenPos(en.cx - cnv.width / 2, en.cy - cnv.height / 2);
      ctx.save();
      if (en.hurtFlash > 0) ctx.globalAlpha = 0.5;
      ctx.drawImage(cnv, sx, sy);
      ctx.restore();
    } else {
      const frames = SPRITES.entities[en.kind];
      const cnv = frames[en.walkFrame] || frames[0];
      ctx.save();
      if (en.hurtFlash > 0) ctx.globalAlpha = 0.5;
      drawEntitySprite(cnv, en, en.dir);
      ctx.restore();
    }
    const [hx, hy] = screenPos(en.x, en.y - 8);
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(hx, hy, en.w * RENDER_SCALE, 4);
    ctx.fillStyle = '#e34c4c'; ctx.fillRect(hx, hy, en.w * RENDER_SCALE * (en.health / en.maxHealth), 4);
  }

  for (const a of arrows) {
    const cnv = SPRITES.entities.arrow;
    const [sx, sy] = screenPos(a.x, a.y);
    ctx.save();
    if (a.vx < 0) { ctx.translate(sx + cnv.width, sy); ctx.scale(-1, 1); ctx.drawImage(cnv, 0, 0); }
    else ctx.drawImage(cnv, sx, sy);
    ctx.restore();
  }

  if (!player.dead) {
    const frames = SPRITES.entities.player;
    const cnv = frames[player.walkFrame] || frames[0];
    ctx.save();
    if (player.hurtTimer > 0 && Math.floor(player.hurtTimer * 12) % 2 === 0) ctx.globalAlpha = 0.4;
    drawEntitySprite(cnv, player, player.facing);
    ctx.restore();
  }

  for (const p of particles) {
    const [sx, sy] = screenPos(p.x, p.y);
    ctx.fillStyle = p.color;
    ctx.globalAlpha = Util.clamp(1 - p.age / p.life, 0, 1);
    ctx.fillRect(sx, sy, 4, 4);
    ctx.globalAlpha = 1;
  }

  // lighting overlay (also darkens entities drawn above)
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      const light = world.getLight(tx, ty, brightness);
      const alpha = 1 - light;
      if (alpha <= 0.02) continue;
      const [sx, sy] = screenPos(tx * TILE, ty * TILE);
      ctx.fillStyle = `rgba(4,6,16,${Math.min(0.88, alpha)})`;
      ctx.fillRect(sx, sy, TILE * RENDER_SCALE + 1, TILE * RENDER_SCALE + 1);
    }
  }
}

let craftRenderTimer = 0;
function updateHud(brightness, isNight, dt) {
  document.getElementById('health-fill').style.width = `${(player.health / player.maxHealth) * 100}%`;
  document.getElementById('health-text').textContent = `${Math.max(0, Math.round(player.health))} / ${player.maxHealth}`;
  document.getElementById('daynight-label').textContent = isNight ? 'Night' : 'Day';
  document.getElementById('daynight-icon').textContent = isNight ? '\u{1F319}' : '☀️';
  invUI.render();
  if (invUI.open) {
    // Rebuilding the recipe list is relatively expensive DOM churn, so only
    // do it a few times a second instead of every animation frame.
    craftRenderTimer -= dt;
    if (craftRenderTimer <= 0) { craftRenderTimer = 0.25; craftUI.render(world, player); }
  } else {
    craftRenderTimer = 0;
  }
}

// --------------------------------------------------------------- Save -----
function saveGame() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      world: world.serialize(),
      inventory: inventory.serialize(),
      player: { x: player.x, y: player.y, health: player.health },
      time: dayTime,
    }));
  } catch (e) { /* storage full or unavailable - ignore */ }
}

function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    return { world: World.deserialize(data.world), inventory: Inventory.deserialize(data.inventory), player: data.player, time: data.time };
  } catch (e) { return null; }
}

window.addEventListener('beforeunload', () => saveGame());

// --------------------------------------------------------------- Loop -----
function loop(ts) {
  const dt = Math.min(0.033, (ts - lastFrame) / 1000 || 0);
  lastFrame = ts;
  const brightness = ambientBrightness(dayTime);
  update(dt);
  render(brightness);
  requestAnimationFrame(loop);
}

window.addEventListener('load', init);
