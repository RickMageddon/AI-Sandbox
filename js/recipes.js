// Crafting recipes. `station` is null (craftable by hand), 'table', or 'furnace'.
'use strict';

const RECIPES = [
  { result: 'planks', count: 4, needs: [{ item: 'wood', count: 1 }], station: null },
  { result: 'table', count: 1, needs: [{ item: 'planks', count: 4 }], station: null },
  { result: 'torch', count: 2, needs: [{ item: 'wood', count: 1 }, { item: 'coalOre', count: 1 }], station: null },

  { result: 'woodPickaxe', count: 1, needs: [{ item: 'planks', count: 3 }, { item: 'wood', count: 2 }], station: 'table' },
  { result: 'woodAxe', count: 1, needs: [{ item: 'planks', count: 3 }, { item: 'wood', count: 2 }], station: 'table' },
  { result: 'woodSword', count: 1, needs: [{ item: 'planks', count: 3 }], station: 'table' },
  { result: 'furnace', count: 1, needs: [{ item: 'stone', count: 10 }], station: 'table' },

  { result: 'stonePickaxe', count: 1, needs: [{ item: 'planks', count: 2 }, { item: 'stone', count: 3 }], station: 'table' },
  { result: 'stoneAxe', count: 1, needs: [{ item: 'planks', count: 2 }, { item: 'stone', count: 3 }], station: 'table' },
  { result: 'stoneSword', count: 1, needs: [{ item: 'planks', count: 1 }, { item: 'stone', count: 2 }], station: 'table' },

  { result: 'brick', count: 4, needs: [{ item: 'stone', count: 4 }], station: 'furnace' },
  { result: 'ironBar', count: 1, needs: [{ item: 'ironOre', count: 2 }], station: 'furnace' },
  { result: 'goldBar', count: 1, needs: [{ item: 'goldOre', count: 2 }], station: 'furnace' },

  { result: 'ironPickaxe', count: 1, needs: [{ item: 'ironBar', count: 3 }, { item: 'planks', count: 2 }], station: 'table' },
  { result: 'ironSword', count: 1, needs: [{ item: 'ironBar', count: 2 }, { item: 'planks', count: 1 }], station: 'table' },
  { result: 'goldPickaxe', count: 1, needs: [{ item: 'goldBar', count: 3 }, { item: 'planks', count: 2 }], station: 'table' },
  { result: 'boneSword', count: 1, needs: [{ item: 'bone', count: 4 }, { item: 'planks', count: 2 }], station: 'table' },
  { result: 'gemSword', count: 1, needs: [{ item: 'diamondOre', count: 3 }, { item: 'goldBar', count: 2 }], station: 'table' },
];
