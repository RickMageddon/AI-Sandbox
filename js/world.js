// Tile-based world: generation, storage, and lighting bookkeeping.
'use strict';

const TILE = 16; // logical tile size in pixels (before camera scale)

class World {
  constructor(width = 260, height = 130) {
    this.width = width;
    this.height = height;
    this.tiles = new Uint8Array(width * height);
    this.topSolid = new Int16Array(width).fill(height);
    this.lightSources = [];
    this.surface = new Array(width).fill(Math.floor(height * 0.38));
  }

  idx(x, y) { return y * this.width + x; }
  inBounds(x, y) { return x >= 0 && y >= 0 && x < this.width && y < this.height; }

  getRaw(x, y) { return this.inBounds(x, y) ? this.tiles[this.idx(x, y)] : BLOCK.AIR; }
  setRaw(x, y, id) { if (this.inBounds(x, y)) this.tiles[this.idx(x, y)] = id; }

  getTile(x, y) {
    if (y < 0) return BLOCK.AIR;
    if (x < 0 || x >= this.width || y >= this.height) return BLOCK.BEDROCK;
    return this.tiles[this.idx(x, y)];
  }

  isSolid(x, y) { return isSolidBlock(this.getTile(x, y)); }

  recomputeColumn(x) {
    let top = this.height;
    for (let y = 0; y < this.height; y++) {
      if (isSolidBlock(this.tiles[this.idx(x, y)])) { top = y; break; }
    }
    this.topSolid[x] = top;
  }

  // Used by gameplay (mining/placing). Keeps lighting + skylight caches valid.
  setTile(x, y, id) {
    if (!this.inBounds(x, y)) return;
    const i = this.idx(x, y);
    const old = this.tiles[i];
    if (old === id) return;
    const oldDef = BLOCKS[old];
    if (oldDef && oldDef.light > 0) {
      const li = this.lightSources.findIndex(s => s.x === x && s.y === y);
      if (li >= 0) this.lightSources.splice(li, 1);
    }
    this.tiles[i] = id;
    const newDef = BLOCKS[id];
    if (newDef && newDef.light > 0) {
      this.lightSources.push({ x, y, radius: 5 + newDef.light * 4 });
    }
    this.recomputeColumn(x);
  }

  // The surface tile itself (y === topSolid[x]) faces the open sky directly,
  // so it counts as exposed too - only tiles strictly below it are shielded.
  isExposedToSky(x, y) { return y <= this.topSolid[x]; }

  getLight(x, y, ambient) {
    let base = this.isExposedToSky(x, y) ? ambient : 0.1;
    let torch = 0;
    for (const s of this.lightSources) {
      const dx = x - s.x, dy = y - s.y;
      const d2 = dx * dx + dy * dy;
      if (d2 > s.radius * s.radius) continue;
      const d = Math.sqrt(d2);
      const f = Math.max(0, 1 - d / s.radius);
      if (f > torch) torch = f;
    }
    return Util.clamp(Math.max(base, torch), 0, 1);
  }

  generate(seed) {
    const rng = Util.mulberry32(seed);
    const w = this.width, h = this.height;
    const base = Math.floor(h * 0.38);

    const heights = [];
    let cur = base;
    for (let x = 0; x < w; x++) {
      cur += Math.round((rng() - 0.5) * 2.4);
      cur = Util.clamp(cur, base - 14, base + 14);
      heights.push(cur);
    }
    const smooth = heights.slice();
    for (let pass = 0; pass < 2; pass++) {
      for (let x = 1; x < w - 1; x++) smooth[x] = Math.round((heights[x - 1] + heights[x] * 2 + heights[x + 1]) / 4);
      for (let x = 1; x < w - 1; x++) heights[x] = smooth[x];
    }
    this.surface = smooth;

    for (let x = 0; x < w; x++) {
      const sH = smooth[x];
      for (let y = 0; y < h; y++) {
        let id = BLOCK.AIR;
        if (y === sH) id = BLOCK.GRASS;
        else if (y > sH && y <= sH + 4) id = BLOCK.DIRT;
        else if (y > sH + 4 && y < h - 3) id = BLOCK.STONE;
        else if (y >= h - 3) id = BLOCK.BEDROCK;
        this.tiles[this.idx(x, y)] = id;
      }
    }

    // Cave carving via random-walk worms.
    const caveCount = Math.floor(w / 10);
    for (let c = 0; c < caveCount; c++) {
      let cx = Util.randInt(rng, 5, w - 6);
      let cy = Util.randInt(rng, smooth[cx] + 10, h - 8);
      let dir = rng() * Math.PI * 2;
      const len = Util.randInt(rng, 40, 110);
      for (let i = 0; i < len; i++) {
        dir += (rng() - 0.5) * 0.9;
        cx += Math.cos(dir);
        cy += Math.sin(dir) * 0.6;
        const ix = Math.round(cx), iy = Math.round(cy);
        const r = 1 + Math.floor(rng() * 2);
        for (let ox = -r; ox <= r; ox++) {
          for (let oy = -r; oy <= r; oy++) {
            const tx = ix + ox, ty = iy + oy;
            if (tx < 1 || ty < 1 || tx >= w - 1 || ty >= h - 4) continue;
            if (ox * ox + oy * oy <= r * r + 1 && ty > smooth[tx] + 3) this.tiles[this.idx(tx, ty)] = BLOCK.AIR;
          }
        }
        if (cx < 3 || cx > w - 4 || cy > h - 6) break;
      }
    }

    const placeOres = (blockId, minDepth, veins, size) => {
      for (let i = 0; i < veins; i++) {
        const x = Util.randInt(rng, 3, w - 4);
        const y = Util.randInt(rng, smooth[x] + minDepth, h - 5);
        if (y <= smooth[x]) continue;
        let px = x, py = y;
        for (let s = 0; s < size; s++) {
          if (this.inBounds(px, py) && this.tiles[this.idx(px, py)] === BLOCK.STONE) this.tiles[this.idx(px, py)] = blockId;
          px += Util.randInt(rng, -1, 1);
          py += Util.randInt(rng, -1, 1);
        }
      }
    };
    placeOres(BLOCK.COAL_ORE, 5, Math.floor(w / 6), 6);
    placeOres(BLOCK.IRON_ORE, 10, Math.floor(w / 8), 5);
    placeOres(BLOCK.GOLD_ORE, 28, Math.floor(w / 12), 4);
    placeOres(BLOCK.DIAMOND_ORE, 50, Math.floor(w / 18), 3);

    // Trees on grass. Keep the player's spawn column clear so a trunk can't
    // spawn the player already colliding with a solid block.
    const spawnX = Math.floor(w / 2);
    for (let x = 4; x < w - 4; x++) {
      if (Math.abs(x - spawnX) <= 3) continue;
      if (rng() < 0.12) {
        const sH = smooth[x];
        if (this.tiles[this.idx(x, sH)] !== BLOCK.GRASS) continue;
        const trunk = Util.randInt(rng, 3, 5);
        for (let t = 1; t <= trunk; t++) this.setRaw(x, sH - t, BLOCK.WOOD);
        for (let ox = -2; ox <= 2; ox++) {
          for (let oy = -3; oy <= 0; oy++) {
            if (Math.abs(ox) + Math.abs(oy) > 3) continue;
            const tx = x + ox, ty = sH - trunk + oy;
            if (this.getRaw(tx, ty) === BLOCK.AIR) this.setRaw(tx, ty, BLOCK.LEAVES);
          }
        }
        x += Util.randInt(rng, 2, 5);
      }
    }

    for (let x = 0; x < w; x++) this.recomputeColumn(x);
    this.lightSources = [];
  }

  spawnPoint() {
    const x = Math.floor(this.width / 2);
    return { x: x * TILE + TILE / 2, y: (this.surface[x] - 2) * TILE };
  }

  serialize() {
    let bin = '';
    for (let i = 0; i < this.tiles.length; i++) bin += String.fromCharCode(this.tiles[i]);
    return { w: this.width, h: this.height, tiles: btoa(bin) };
  }

  static deserialize(data) {
    const wd = new World(data.w, data.h);
    const bin = atob(data.tiles);
    for (let i = 0; i < bin.length; i++) wd.tiles[i] = bin.charCodeAt(i);
    for (let x = 0; x < wd.width; x++) {
      wd.recomputeColumn(x);
      wd.surface[x] = wd.topSolid[x]; // topmost solid tile stands in for "ground level" even if grass was mined away
    }
    for (let x = 0; x < wd.width; x++) for (let y = 0; y < wd.height; y++) {
      const def = BLOCKS[wd.tiles[wd.idx(x, y)]];
      if (def && def.light > 0) wd.lightSources.push({ x, y, radius: 5 + def.light * 4 });
    }
    return wd;
  }
}
