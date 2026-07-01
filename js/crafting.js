// Crafting: recipe availability checks + the crafting panel UI.
'use strict';

function canAfford(inventory, recipe) {
  return recipe.needs.every(n => inventory.countItem(n.item) >= n.count);
}

function craft(inventory, recipe) {
  if (!canAfford(inventory, recipe)) return false;
  for (const n of recipe.needs) inventory.removeItem(n.item, n.count);
  inventory.addItem(recipe.result, recipe.count);
  return true;
}

function nearBlock(world, player, blockId, radiusTiles) {
  const px = Math.floor(player.cx / TILE), py = Math.floor(player.cy / TILE);
  for (let x = px - radiusTiles; x <= px + radiusTiles; x++) {
    for (let y = py - radiusTiles; y <= py + radiusTiles; y++) {
      if (world.getTile(x, y) === blockId) return true;
    }
  }
  return false;
}

class CraftingUI {
  constructor(inventory) {
    this.inv = inventory;
    this.listEl = document.getElementById('craft-list');
    this.statusEl = document.getElementById('craft-station-status');
  }

  iconUrl(item) {
    if (!item._url) item._url = item.icon.toDataURL();
    return item._url;
  }

  render(world, player) {
    const nearTable = nearBlock(world, player, BLOCK.TABLE, 4);
    const nearFurnace = nearBlock(world, player, BLOCK.FURNACE, 4);
    this.statusEl.textContent = `${nearTable ? 'Crafting Table nearby ✓' : 'No Crafting Table nearby'} · ${nearFurnace ? 'Furnace nearby ✓' : 'No Furnace nearby'}`;

    this.listEl.innerHTML = '';
    for (const recipe of RECIPES) {
      const stationOk = recipe.station === null || (recipe.station === 'table' && nearTable) || (recipe.station === 'furnace' && nearFurnace);
      if (!stationOk) continue;
      const afford = canAfford(this.inv, recipe);
      const row = document.createElement('div');
      row.className = 'recipe' + (afford ? '' : ' disabled');
      const resultDef = ITEMS[recipe.result];
      const icon = document.createElement('div'); icon.className = 'recipe-icon';
      icon.style.backgroundImage = `url(${this.iconUrl(resultDef)})`;
      const info = document.createElement('div'); info.className = 'recipe-info';
      const title = document.createElement('div'); title.className = 'recipe-title';
      title.textContent = `${resultDef.name} x${recipe.count}`;
      const needs = document.createElement('div'); needs.className = 'recipe-needs';
      needs.textContent = recipe.needs.map(n => `${ITEMS[n.item].name} ${this.inv.countItem(n.item)}/${n.count}`).join('  ');
      info.appendChild(title); info.appendChild(needs);
      row.appendChild(icon); row.appendChild(info);
      row.addEventListener('click', () => { if (craft(this.inv, recipe)) this.render(world, player); });
      this.listEl.appendChild(row);
    }
  }
}
