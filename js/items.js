// Item registry: everything that can live in an inventory slot.
// Block items reuse their block's sprite as an icon and reference blockId so
// they can be placed back into the world. Tools/weapons are non-stackable.
'use strict';

let ITEMS = null;

function buildItems() {
  ITEMS = {};

  for (const key in BLOCKS) {
    const blk = BLOCKS[key];
    if (!blk.item) continue;
    ITEMS[blk.item] = {
      id: blk.item, name: prettyName(blk.item), icon: blk.sprite,
      stack: 99, type: 'block', blockId: blk.id,
    };
  }

  const material = (id, name, icon) => {
    ITEMS[id] = { id, name, icon, stack: 99, type: 'material' };
  };
  material('ironBar', 'Iron Bar', SPRITES.items.ironBar);
  material('goldBar', 'Gold Bar', SPRITES.items.goldBar);
  material('bone', 'Bone', SPRITES.items.bone);
  material('rottenFlesh', 'Rotten Flesh', SPRITES.items.rottenFlesh);

  const tool = (id, name, icon, toolKind, tier, power, damage) => {
    ITEMS[id] = { id, name, icon, stack: 1, type: toolKind === 'sword' ? 'weapon' : 'tool', toolKind, tier, power, damage };
  };
  tool('woodPickaxe', 'Wood Pickaxe', SPRITES.items.woodPickaxe, 'pickaxe', 1, 1.4, 6);
  tool('woodAxe', 'Wood Axe', SPRITES.items.woodAxe, 'axe', 1, 1.4, 5);
  tool('woodSword', 'Wood Sword', SPRITES.items.woodSword, 'sword', 1, 1, 8);
  tool('stonePickaxe', 'Stone Pickaxe', SPRITES.items.stonePickaxe, 'pickaxe', 2, 1.9, 8);
  tool('stoneAxe', 'Stone Axe', SPRITES.items.stoneAxe, 'axe', 2, 1.9, 7);
  tool('stoneSword', 'Stone Sword', SPRITES.items.stoneSword, 'sword', 2, 1, 12);
  tool('ironPickaxe', 'Iron Pickaxe', SPRITES.items.ironPickaxe, 'pickaxe', 3, 2.5, 11);
  tool('ironSword', 'Iron Sword', SPRITES.items.ironSword, 'sword', 3, 1, 17);
  tool('goldPickaxe', 'Gold Pickaxe', SPRITES.items.goldPickaxe, 'pickaxe', 3, 2.8, 12);
  tool('boneSword', 'Bone Sword', SPRITES.items.boneSword, 'sword', 2, 1, 15);
  tool('gemSword', 'Gem Sword', SPRITES.items.gemSword, 'sword', 4, 1, 26);
}

function prettyName(id) {
  const map = {
    grass: 'Grass Block', dirt: 'Dirt', stone: 'Stone', sand: 'Sand',
    wood: 'Wood', leaves: 'Leaves', planks: 'Wood Planks', brick: 'Stone Bricks',
    coalOre: 'Coal Ore', ironOre: 'Iron Ore', goldOre: 'Gold Ore', diamondOre: 'Diamond Ore',
    torch: 'Torch', table: 'Crafting Table', furnace: 'Furnace',
  };
  return map[id] || id;
}
