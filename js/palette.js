// Palette + procedural pixel-art sprite generation.
// Every sprite in this game is drawn onto an offscreen canvas from code -
// there are no external image assets.
'use strict';

const PALETTE = {
  '.': null,
  '0': '#000000',
  '1': '#1a1a1a',
  'w0': '#ffffff',

  // greens / grass
  'g': '#6abe30', 'G': '#4f8a1f', 'g2': '#7ed13a',
  // dirt
  'd': '#8b5a2b', 'D': '#6b4423', 'd2': '#a3703f',
  // stone
  's': '#8a8a8a', 'S': '#6d6d6d', 's2': '#9c9c9c',
  // sand
  'n': '#e0c068', 'N': '#c2a256',
  // wood log
  'w': '#8a5a34', 'W': '#684026', 'w2': '#a9754a',
  // leaves
  'l': '#3f8f3f', 'L': '#2d6b2d', 'l2': '#4fa84f',
  // planks
  'p': '#c98a44', 'P': '#9c6a2f',
  // brick
  'b': '#8a7a7a', 'B': '#6b5e5e',
  // ore spots
  'coal': '#2b2b2b', 'coalD': '#111111',
  'iron': '#d8b48a', 'ironD': '#a9835c',
  'gold': '#ffd23f', 'goldD': '#c9992a',
  'gem': '#4fd3e8', 'gemD': '#2aa0b8',
  // bedrock
  'bed': '#3a3a3a', 'bedD': '#242424',
  // torch
  'flameO': '#ff8c1a', 'flameY': '#ffd23f', 'stick': '#7a4b2a',
  // water
  'v': '#3a7bd5', 'V': '#2a5a9d', 'v2': '#5b9bf0',
  // creatures
  'skin': '#c9a882', 'skinD': '#a8825f',
  'hair': '#3a2718',
  'shirtBlue': '#3a6ea5', 'shirtBlueD': '#2a527d',
  'pants': '#3a3a5c',
  'zGreen': '#5a7a4a', 'zGreenD': '#3e5a33', 'zShirt': '#7a2e2e', 'zShirtD': '#5c1f1f',
  'bone': '#e8e0d0', 'boneD': '#b8ac96', 'cloth': '#55555f',
  'eyeWhite': '#f2f2f2', 'eyeRed': '#e03030', 'eyeVein': '#8a1f1f',
  'metal': '#c7c7d6', 'metalD': '#8f8f9e',
};

// Short aliases so hand-authored creature sprite grids stay compact.
Object.assign(PALETTE, {
  h: PALETTE.hair, k: PALETTE.skin, kd: PALETTE.skinD,
  u: PALETTE.shirtBlue, ud: PALETTE.shirtBlueD, pt: PALETTE.pants,
  z: PALETTE.zGreen, zd: PALETTE.zGreenD, r: PALETTE.zShirt, rd: PALETTE.zShirtD,
  x: PALETTE.bone, xd: PALETTE.boneD, f: PALETTE.cloth,
  mw: PALETTE.eyeWhite, mr: PALETTE.eyeRed, mv: PALETTE.eyeVein,
  me: PALETTE.metal, med: PALETTE.metalD, bt: PALETTE.boot || '#241a12',
});

function colorOf(ch) { return PALETTE[ch] || null; }

// Draw a sprite from an ASCII-row grid where each character (may be multi-char
// token separated by ',') maps to PALETTE. Returns a canvas.
function makeSpriteFromGrid(grid, scale) {
  const rows = grid.map(r => r.split(','));
  const h = rows.length, w = rows[0].length;
  const cnv = document.createElement('canvas');
  cnv.width = w * scale; cnv.height = h * scale;
  const ctx = cnv.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const c = colorOf(rows[y][x]);
      if (c) { ctx.fillStyle = c; ctx.fillRect(x * scale, y * scale, scale, scale); }
    }
  }
  return cnv;
}

// Generic textured block: base color + shading speckle + beveled border.
function makeBlockSprite(opts) {
  const { size = 16, scale = 2, base, shade, light, seed = 1, speckle = 0.18 } = opts;
  const rng = Util.mulberry32(seed);
  const cnv = document.createElement('canvas');
  cnv.width = size * scale; cnv.height = size * scale;
  const ctx = cnv.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let c = base;
      const r = rng();
      if (r < speckle) c = shade;
      else if (r > 1 - speckle * 0.6 && light) c = light;
      if (x === 0 || y === 0) c = light || base;
      if (x === size - 1 || y === size - 1) c = shade;
      ctx.fillStyle = c;
      ctx.fillRect(x * scale, y * scale, scale, scale);
    }
  }
  return cnv;
}

// Stone-like block with ore-colored blobs scattered on top.
function makeOreSprite(opts) {
  const { size = 16, scale = 2, base, shade, ore, oreShade, seed = 1, blobs = 4 } = opts;
  const cnv = makeBlockSprite({ size, scale, base, shade, seed, speckle: 0.12 });
  const ctx = cnv.getContext('2d');
  const rng = Util.mulberry32(seed * 7 + 3);
  for (let i = 0; i < blobs; i++) {
    const cx = 2 + Math.floor(rng() * (size - 4));
    const cy = 2 + Math.floor(rng() * (size - 4));
    const cells = [[cx, cy], [cx + 1, cy], [cx, cy + 1], [cx - 1, cy]];
    for (const [x, y] of cells) {
      if (x < 0 || y < 0 || x >= size || y >= size) continue;
      ctx.fillStyle = rng() < 0.5 ? ore : oreShade;
      ctx.fillRect(x * scale, y * scale, scale, scale);
    }
  }
  return cnv;
}

function makePlanksSprite(size = 16, scale = 2) {
  const cnv = document.createElement('canvas');
  cnv.width = size * scale; cnv.height = size * scale;
  const ctx = cnv.getContext('2d');
  for (let y = 0; y < size; y++) {
    const bandRow = Math.floor(y / 4) % 2;
    for (let x = 0; x < size; x++) {
      let c = PALETTE.p;
      if (y % 4 === 0) c = PALETTE.P;
      if ((x + bandRow * 3) % 8 === 0) c = PALETTE.P;
      ctx.fillStyle = c;
      ctx.fillRect(x * scale, y * scale, scale, scale);
    }
  }
  return cnv;
}

function makeBrickSprite(size = 16, scale = 2) {
  const cnv = document.createElement('canvas');
  cnv.width = size * scale; cnv.height = size * scale;
  const ctx = cnv.getContext('2d');
  ctx.fillStyle = PALETTE.b; ctx.fillRect(0, 0, cnv.width, cnv.height);
  ctx.fillStyle = PALETTE.B;
  for (let y = 0; y < size; y += 4) {
    for (let x = 0; x < size; x++) ctx.fillRect(x * scale, y * scale, scale, scale);
    const offset = (y / 4) % 2 === 0 ? 0 : size / 2;
    for (let x = offset; x < size; x += size / 2) ctx.fillRect(x * scale, y * scale, scale, scale * 3);
  }
  return cnv;
}

function makeLogSprite(size = 16, scale = 2) {
  const cnv = document.createElement('canvas');
  cnv.width = size * scale; cnv.height = size * scale;
  const ctx = cnv.getContext('2d');
  ctx.fillStyle = PALETTE.w; ctx.fillRect(0, 0, cnv.width, cnv.height);
  ctx.fillStyle = PALETTE.W;
  for (let x = 0; x < size; x++) if (x % 4 === 0 || x % 4 === 1) ctx.fillRect(x * scale, 0, scale, cnv.height);
  ctx.fillStyle = PALETTE.w2;
  for (let y = 0; y < size; y++) ctx.fillRect(0, y * scale, scale, scale);
  return cnv;
}

function makeLeavesSprite(size = 16, scale = 2, seed = 5) {
  return makeBlockSprite({ size, scale, base: PALETTE.l, shade: PALETTE.L, light: PALETTE.l2, seed, speckle: 0.3 });
}

function makeTorchSprite(size = 16, scale = 2) {
  const cnv = document.createElement('canvas');
  cnv.width = size * scale; cnv.height = size * scale;
  const ctx = cnv.getContext('2d');
  ctx.fillStyle = PALETTE.stick;
  ctx.fillRect(7 * scale, 6 * scale, 2 * scale, 9 * scale);
  ctx.fillStyle = PALETTE.flameO;
  ctx.beginPath(); ctx.ellipse(8 * scale, 5 * scale, 3 * scale, 4 * scale, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.flameY;
  ctx.beginPath(); ctx.ellipse(8 * scale, 5 * scale, 1.6 * scale, 2.4 * scale, 0, 0, Math.PI * 2); ctx.fill();
  return cnv;
}

function makeTableSprite(size = 16, scale = 2) {
  const cnv = document.createElement('canvas');
  cnv.width = size * scale; cnv.height = size * scale;
  const ctx = cnv.getContext('2d');
  ctx.fillStyle = PALETTE.p;
  ctx.fillRect(0, 2 * scale, size * scale, 4 * scale);
  ctx.fillStyle = PALETTE.P;
  ctx.fillRect(0, 5 * scale, size * scale, 1 * scale);
  ctx.fillRect(1 * scale, 6 * scale, 2 * scale, 9 * scale);
  ctx.fillRect(13 * scale, 6 * scale, 2 * scale, 9 * scale);
  return cnv;
}

function makeFurnaceSprite(size = 16, scale = 2) {
  const cnv = makeBlockSprite({ size, scale, base: PALETTE.s, shade: PALETTE.S, light: PALETTE.s2, seed: 9, speckle: 0.15 });
  const ctx = cnv.getContext('2d');
  ctx.fillStyle = '#2a1a10';
  ctx.fillRect(5 * scale, 8 * scale, 6 * scale, 6 * scale);
  ctx.fillStyle = PALETTE.flameO;
  ctx.fillRect(6 * scale, 9 * scale, 4 * scale, 4 * scale);
  ctx.fillStyle = PALETTE.flameY;
  ctx.fillRect(7 * scale, 10 * scale, 2 * scale, 2 * scale);
  return cnv;
}

function makeWaterSprite(size = 16, scale = 2) {
  const cnv = document.createElement('canvas');
  cnv.width = size * scale; cnv.height = size * scale;
  const ctx = cnv.getContext('2d');
  ctx.fillStyle = PALETTE.v; ctx.globalAlpha = 0.75; ctx.fillRect(0, 0, cnv.width, cnv.height);
  ctx.globalAlpha = 1;
  ctx.fillStyle = PALETTE.v2;
  for (let x = 0; x < size; x += 2) ctx.fillRect(x * scale, 0, scale, scale);
  ctx.fillStyle = PALETTE.V;
  for (let x = 1; x < size; x += 3) ctx.fillRect(x * scale, (size - 1) * scale, scale, scale);
  return cnv;
}

function plot(ctx, gx, gy, scale, color) { ctx.fillStyle = color; ctx.fillRect(gx * scale, gy * scale, scale, scale); }

function diagLine(ctx, x0, y0, x1, y1, scale, color, thickness) {
  const dx = x1 - x0, dy = y1 - y0;
  const steps = Math.max(Math.abs(dx), Math.abs(dy), 1);
  for (let i = 0; i <= steps; i++) {
    const x = Math.round(x0 + (dx * i) / steps);
    const y = Math.round(y0 + (dy * i) / steps);
    for (let ox = 0; ox < thickness; ox++) for (let oy = 0; oy < thickness; oy++) plot(ctx, x + ox, y + oy, scale, color);
  }
}

// Parameterized humanoid used for the player, the zombie and the skeleton -
// only the colors/proportions differ between them.
function makeHumanoidSprite(opts) {
  const { scale = 2, skin, torso, torsoShade, legs, legsShade, eyeColor = '#140a06', step = 0, capColor = null } = opts;
  const w = 10, h = 16;
  const cnv = document.createElement('canvas'); cnv.width = w * scale; cnv.height = h * scale;
  const ctx = cnv.getContext('2d');
  const rect = (x, y, rw, rh, color) => { ctx.fillStyle = color; ctx.fillRect(x * scale, y * scale, rw * scale, rh * scale); };
  rect(2, 0, 6, 5, skin);
  if (capColor) rect(2, 0, 6, 2, capColor);
  rect(3, 2, 1, 1, eyeColor); rect(6, 2, 1, 1, eyeColor);
  rect(1, 5, 8, 6, torso);
  rect(1, 5, 8, 1, torsoShade);
  rect(2, 6, 1, 4, skin); rect(7, 6, 1, 4, skin);
  const leftY = 11 + Math.max(step, 0);
  const rightY = 11 + Math.max(-step, 0);
  rect(2, leftY, 3, 16 - leftY, legs);
  rect(5, rightY, 3, 16 - rightY, legs);
  rect(2, 15, 3, 1, legsShade); rect(5, 15, 3, 1, legsShade);
  return cnv;
}

function makeFlyingEyeSprite(size = 16, scale = 2) {
  const cnv = document.createElement('canvas'); cnv.width = size * scale; cnv.height = size * scale;
  const ctx = cnv.getContext('2d');
  const cx = size / 2, cy = size / 2, R = size / 2 - 2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x - cx + 0.5, dy = y - cy + 0.5, d = Math.sqrt(dx * dx + dy * dy);
      let c = null;
      if (d < R) c = PALETTE.eyeWhite;
      if (d < R * 0.6) c = PALETTE.eyeRed;
      if (d < R * 0.28) c = '#3a0a0a';
      if (d < R && d > R - 1.3) c = PALETTE.eyeVein;
      if (c) { ctx.fillStyle = c; ctx.fillRect(x * scale, y * scale, scale, scale); }
    }
  }
  ctx.fillStyle = PALETTE.eyeVein;
  ctx.fillRect(0, (size / 2 - 1) * scale, 3 * scale, 2 * scale);
  ctx.fillRect((size - 3) * scale, (size / 2 - 1) * scale, 3 * scale, 2 * scale);
  return cnv;
}

function makeArrowSprite(scale = 2) {
  const w = 16, h = 6;
  const cnv = document.createElement('canvas'); cnv.width = w * scale; cnv.height = h * scale;
  const ctx = cnv.getContext('2d');
  ctx.fillStyle = PALETTE.stick; ctx.fillRect(2 * scale, 2 * scale, 10 * scale, 2 * scale);
  ctx.fillStyle = PALETTE.me; ctx.fillRect(12 * scale, 1 * scale, 3 * scale, 4 * scale);
  ctx.fillStyle = PALETTE.f; ctx.fillRect(0, 1 * scale, 2 * scale, 1 * scale); ctx.fillRect(0, 3 * scale, 2 * scale, 2 * scale);
  return cnv;
}

function makePickaxeIcon(headColor, scale = 2) {
  const cnv = document.createElement('canvas'); cnv.width = 16 * scale; cnv.height = 16 * scale;
  const ctx = cnv.getContext('2d');
  diagLine(ctx, 3, 13, 9, 7, scale, '#8b5a2b', 2);
  diagLine(ctx, 9, 7, 13, 3, scale, headColor, 2);
  diagLine(ctx, 9, 7, 5, 3, scale, headColor, 2);
  return cnv;
}

function makeAxeIcon(headColor, scale = 2) {
  const cnv = document.createElement('canvas'); cnv.width = 16 * scale; cnv.height = 16 * scale;
  const ctx = cnv.getContext('2d');
  diagLine(ctx, 3, 13, 10, 6, scale, '#8b5a2b', 2);
  ctx.fillStyle = headColor;
  ctx.fillRect(9 * scale, 3 * scale, 5 * scale, 2 * scale);
  ctx.fillRect(10 * scale, 5 * scale, 4 * scale, 2 * scale);
  ctx.fillRect(11 * scale, 7 * scale, 3 * scale, 2 * scale);
  return cnv;
}

function makeSwordIcon(headColor, scale = 2) {
  const cnv = document.createElement('canvas'); cnv.width = 16 * scale; cnv.height = 16 * scale;
  const ctx = cnv.getContext('2d');
  diagLine(ctx, 8, 13, 13, 2, scale, headColor, 2);
  ctx.fillStyle = PALETTE.me;
  ctx.fillRect(5 * scale, 11 * scale, 6 * scale, 2 * scale);
  diagLine(ctx, 5, 13, 4, 15, scale, '#5c3a1e', 2);
  return cnv;
}

function makeBarIcon(color, shade, scale = 2) {
  const cnv = document.createElement('canvas'); cnv.width = 16 * scale; cnv.height = 16 * scale;
  const ctx = cnv.getContext('2d');
  ctx.fillStyle = shade; ctx.fillRect(3 * scale, 6 * scale, 10 * scale, 6 * scale);
  ctx.fillStyle = color; ctx.fillRect(3 * scale, 6 * scale, 10 * scale, 3 * scale);
  ctx.fillRect(4 * scale, 5 * scale, 8 * scale, 1 * scale);
  return cnv;
}

function makeBoneIcon(scale = 2) {
  const cnv = document.createElement('canvas'); cnv.width = 16 * scale; cnv.height = 16 * scale;
  const ctx = cnv.getContext('2d');
  ctx.fillStyle = PALETTE.bone;
  ctx.fillRect(3 * scale, 7 * scale, 10 * scale, 2 * scale);
  ctx.fillRect(2 * scale, 5 * scale, 3 * scale, 3 * scale);
  ctx.fillRect(2 * scale, 9 * scale, 3 * scale, 3 * scale);
  ctx.fillRect(11 * scale, 5 * scale, 3 * scale, 3 * scale);
  ctx.fillRect(11 * scale, 9 * scale, 3 * scale, 3 * scale);
  ctx.fillStyle = PALETTE.boneD;
  ctx.fillRect(3 * scale, 7 * scale, 10 * scale, 1 * scale);
  return cnv;
}

const Sprites2D = {
  makeSpriteFromGrid, makeBlockSprite, makeOreSprite, makePlanksSprite,
  makeBrickSprite, makeLogSprite, makeLeavesSprite, makeTorchSprite,
  makeTableSprite, makeFurnaceSprite, makeWaterSprite,
  makeHumanoidSprite, makeFlyingEyeSprite, makeArrowSprite,
  makePickaxeIcon, makeAxeIcon, makeSwordIcon, makeBarIcon, makeBoneIcon,
};
