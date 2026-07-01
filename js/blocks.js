// Block type registry. World tiles are stored as small integer ids into this
// table (see world.js). There are 16 distinct placeable/minable block types
// plus air and water.
'use strict';

const BLOCK = {
  AIR: 0, GRASS: 1, DIRT: 2, STONE: 3, SAND: 4, WOOD: 5, LEAVES: 6,
  PLANKS: 7, BRICK: 8, COAL_ORE: 9, IRON_ORE: 10, GOLD_ORE: 11,
  DIAMOND_ORE: 12, TORCH: 13, TABLE: 14, FURNACE: 15, WATER: 16, BEDROCK: 17,
};

let BLOCKS = null; // populated by buildBlocks() once sprites exist

function buildBlocks() {
  const b = (id, name, opts) => {
    BLOCKS[id] = Object.assign({
      id, name, solid: true, transparent: false, hardness: 400,
      minToolTier: 0, toolKind: 'pickaxe', light: 0,
    }, opts);
    if (BLOCKS[id].item === undefined) BLOCKS[id].item = name; // item id defaults to block key
  };
  BLOCKS = {};
  b(BLOCK.GRASS, 'grass', { sprite: SPRITES.blocks.grass, hardness: 300, toolKind: 'shovel' });
  b(BLOCK.DIRT, 'dirt', { sprite: SPRITES.blocks.dirt, hardness: 300, toolKind: 'shovel' });
  b(BLOCK.STONE, 'stone', { sprite: SPRITES.blocks.stone, hardness: 650, minToolTier: 1, toolKind: 'pickaxe' });
  b(BLOCK.SAND, 'sand', { sprite: SPRITES.blocks.sand, hardness: 250, toolKind: 'shovel' });
  b(BLOCK.WOOD, 'wood', { sprite: SPRITES.blocks.wood, hardness: 500, toolKind: 'axe' });
  b(BLOCK.LEAVES, 'leaves', { sprite: SPRITES.blocks.leaves, hardness: 120, toolKind: 'axe', transparent: true });
  b(BLOCK.PLANKS, 'planks', { sprite: SPRITES.blocks.planks, hardness: 400, toolKind: 'axe' });
  b(BLOCK.BRICK, 'brick', { sprite: SPRITES.blocks.brick, hardness: 700, minToolTier: 1, toolKind: 'pickaxe' });
  b(BLOCK.COAL_ORE, 'coalOre', { sprite: SPRITES.blocks.coalOre, hardness: 650, minToolTier: 1, toolKind: 'pickaxe' });
  b(BLOCK.IRON_ORE, 'ironOre', { sprite: SPRITES.blocks.ironOre, hardness: 800, minToolTier: 1, toolKind: 'pickaxe' });
  b(BLOCK.GOLD_ORE, 'goldOre', { sprite: SPRITES.blocks.goldOre, hardness: 900, minToolTier: 2, toolKind: 'pickaxe' });
  b(BLOCK.DIAMOND_ORE, 'diamondOre', { sprite: SPRITES.blocks.diamondOre, hardness: 1300, minToolTier: 3, toolKind: 'pickaxe' });
  b(BLOCK.TORCH, 'torch', { sprite: SPRITES.blocks.torch, hardness: 80, solid: false, transparent: true, light: 1, toolKind: 'any' });
  b(BLOCK.TABLE, 'table', { sprite: SPRITES.blocks.table, hardness: 450, toolKind: 'any' });
  b(BLOCK.FURNACE, 'furnace', { sprite: SPRITES.blocks.furnace, hardness: 800, minToolTier: 1, toolKind: 'pickaxe', light: 0.5 });
  b(BLOCK.WATER, 'water', { sprite: SPRITES.blocks.water, hardness: Infinity, solid: false, transparent: true, item: null });
  b(BLOCK.BEDROCK, 'bedrock', { sprite: SPRITES.blocks.bedrock, hardness: Infinity, minToolTier: 99, item: null });
}

function isSolidBlock(id) { return id !== BLOCK.AIR && BLOCKS[id] && BLOCKS[id].solid; }
