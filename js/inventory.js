// Inventory data model + DOM-based UI (hotbar + backpack grid).
'use strict';

const HOTBAR_SIZE = 9;
const BACKPACK_SIZE = 18;

class Inventory {
  constructor() {
    this.slots = new Array(HOTBAR_SIZE + BACKPACK_SIZE).fill(null);
    this.selected = 0;
  }

  get hotbar() { return this.slots.slice(0, HOTBAR_SIZE); }

  selectedItem() {
    const s = this.slots[this.selected];
    return s ? ITEMS[s.item] : null;
  }

  addItem(itemId, count) {
    const def = ITEMS[itemId];
    const max = def.stack;
    for (let i = 0; i < this.slots.length && count > 0; i++) {
      const s = this.slots[i];
      if (s && s.item === itemId && s.count < max) {
        const add = Math.min(max - s.count, count);
        s.count += add; count -= add;
      }
    }
    for (let i = 0; i < this.slots.length && count > 0; i++) {
      if (!this.slots[i]) {
        const add = Math.min(max, count);
        this.slots[i] = { item: itemId, count: add }; count -= add;
      }
    }
    return count; // leftover that didn't fit
  }

  countItem(itemId) {
    let n = 0;
    for (const s of this.slots) if (s && s.item === itemId) n += s.count;
    return n;
  }

  removeItem(itemId, count) {
    for (let i = 0; i < this.slots.length && count > 0; i++) {
      const s = this.slots[i];
      if (s && s.item === itemId) {
        const take = Math.min(s.count, count);
        s.count -= take; count -= take;
        if (s.count <= 0) this.slots[i] = null;
      }
    }
  }

  removeFromSlot(index, count) {
    const s = this.slots[index];
    if (!s) return;
    s.count -= count;
    if (s.count <= 0) this.slots[index] = null;
  }

  serialize() { return { slots: this.slots, selected: this.selected }; }
  static deserialize(data) {
    const inv = new Inventory();
    inv.slots = data.slots.map(s => (s ? { item: s.item, count: s.count } : null));
    inv.selected = data.selected || 0;
    return inv;
  }
}

class InventoryUI {
  constructor(inventory) {
    this.inv = inventory;
    this.held = null; // { item, count } picked up while backpack is open
    this.open = false;
    this.hotbarEl = document.getElementById('hotbar');
    this.backpackEl = document.getElementById('backpack-grid');
    this.panelEl = document.getElementById('inventory-panel');
    this.heldEl = document.getElementById('held-item');
    this.tooltipEl = document.getElementById('tooltip');
    document.addEventListener('mousemove', (e) => {
      this.heldEl.style.left = e.clientX + 'px';
      this.heldEl.style.top = e.clientY + 'px';
    });
  }

  toggle(force) {
    this.open = force !== undefined ? force : !this.open;
    this.panelEl.classList.toggle('hidden', !this.open);
    if (!this.open && this.held) {
      this.inv.addItem(this.held.item, this.held.count);
      this.held = null;
      this.renderHeld();
    }
  }

  iconUrl(item) {
    if (!item._url) item._url = item.icon.toDataURL();
    return item._url;
  }

  renderHeld() {
    if (this.held) {
      const def = ITEMS[this.held.item];
      this.heldEl.style.display = 'block';
      this.heldEl.style.backgroundImage = `url(${this.iconUrl(def)})`;
      this.heldEl.querySelector('.count').textContent = this.held.count > 1 ? this.held.count : '';
    } else {
      this.heldEl.style.display = 'none';
    }
  }

  makeSlotEl(index, isHotbar) {
    const el = document.createElement('div');
    el.className = 'slot';
    el.dataset.index = index;
    const icon = document.createElement('div'); icon.className = 'icon';
    const count = document.createElement('div'); count.className = 'count';
    el.appendChild(icon); el.appendChild(count);
    el.addEventListener('click', () => this.onSlotClick(index));
    el.addEventListener('mouseenter', () => this.showTooltip(el, index));
    el.addEventListener('mouseleave', () => { this.tooltipEl.style.display = 'none'; });
    return el;
  }

  showTooltip(el, index) {
    const s = this.inv.slots[index];
    if (!s) { this.tooltipEl.style.display = 'none'; return; }
    const def = ITEMS[s.item];
    this.tooltipEl.textContent = def.name;
    this.tooltipEl.style.display = 'block';
    const r = el.getBoundingClientRect();
    this.tooltipEl.style.left = r.left + 'px';
    this.tooltipEl.style.top = (r.top - 28) + 'px';
  }

  onSlotClick(index) {
    if (!this.open) { this.inv.selected = index; return; }
    const s = this.inv.slots[index];
    if (this.held) {
      this.inv.slots[index] = this.held;
      this.held = s;
    } else if (s) {
      this.held = s;
      this.inv.slots[index] = null;
    }
    this.renderHeld();
  }

  render() {
    if (!this.hotbarEl.children.length) {
      for (let i = 0; i < HOTBAR_SIZE; i++) this.hotbarEl.appendChild(this.makeSlotEl(i, true));
      for (let i = HOTBAR_SIZE; i < HOTBAR_SIZE + BACKPACK_SIZE; i++) this.backpackEl.appendChild(this.makeSlotEl(i, false));
    }
    for (let i = 0; i < this.inv.slots.length; i++) {
      const el = (i < HOTBAR_SIZE ? this.hotbarEl : this.backpackEl).children[i < HOTBAR_SIZE ? i : i - HOTBAR_SIZE];
      const s = this.inv.slots[i];
      const icon = el.querySelector('.icon'), count = el.querySelector('.count');
      if (s) {
        const def = ITEMS[s.item];
        icon.style.backgroundImage = `url(${this.iconUrl(def)})`;
        count.textContent = s.count > 1 ? s.count : '';
      } else {
        icon.style.backgroundImage = '';
        count.textContent = '';
      }
      el.classList.toggle('selected', i === this.inv.selected && i < HOTBAR_SIZE);
    }
  }
}
