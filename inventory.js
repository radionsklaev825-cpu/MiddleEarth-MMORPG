(() => {
  "use strict";

  const STORAGE_KEY = "middleEarthInventoryState";
  const ARMOR_SLOTS = ["helmet", "chest", "bracers", "greaves", "boots"];
  const ACCESSORY_SLOTS = ["accessory1", "accessory2", "accessory3", "accessory4", "accessory5"];
  const SLOT_LABELS = {
    helmet: "Шлем", chest: "Нагрудник", bracers: "Наручи", greaves: "Поножи", boots: "Сапоги",
    accessory1: "Аксессуар 1", accessory2: "Аксессуар 2", accessory3: "Аксессуар 3",
    accessory4: "Аксессуар 4", accessory5: "Аксессуар 5"
  };
  const RARITY_LABELS = { common: "Обычный", uncommon: "Необычный", rare: "Редкий", epic: "Эпический", legendary: "Легендарный" };
  let state = loadState();

  function emptyState() { return { items: [], equipped: {} }; }
  function loadState() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (!saved || !Array.isArray(saved.items) || !saved.equipped) return emptyState();
      return { items: saved.items, equipped: saved.equipped };
    } catch (_) { return emptyState(); }
  }
  function saveState() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); return true; }
    catch (_) { return false; }
  }
  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
  }
  function getItem(id) { return state.items.find(item => item.id === id) || null; }
  function isEquipped(id) { return Object.values(state.equipped).includes(id); }
  function itemSlot(item) {
    if (item.type === "armor" && ARMOR_SLOTS.includes(item.slot)) return item.slot;
    if (item.type === "accessory") return ACCESSORY_SLOTS.find(slot => !state.equipped[slot]) || null;
    return null;
  }
  function renderEquipment() {
    const armorGrid = document.querySelector("#equipmentPanel .equipment-grid");
    const accessoryGrid = document.querySelector("#equipmentPanel .accessory-grid");
    if (armorGrid) {
      ARMOR_SLOTS.forEach((slot, index) => {
        const node = armorGrid.children[index];
        if (!node) return;
        const item = getItem(state.equipped[slot]);
        const value = node.querySelector("b");
        if (value) value.textContent = item ? item.name : "Пусто";
        let durability = node.querySelector("[data-durability]");
        if (item && item.maxDurability) {
          if (!durability) { durability = document.createElement("small"); durability.dataset.durability = "1"; node.appendChild(durability); }
          durability.textContent = `Прочность: ${item.durability}/${item.maxDurability}`;
        } else if (durability) durability.remove();
      });
    }
    if (accessoryGrid) {
      ACCESSORY_SLOTS.forEach((slot, index) => {
        const node = accessoryGrid.children[index];
        if (!node) return;
        const item = getItem(state.equipped[slot]);
        const value = node.querySelector("b");
        if (value) value.textContent = item ? item.name : "Пусто";
      });
    }
  }
  function renderInventory() {
    const panel = document.getElementById("inventoryPanel");
    if (!panel) return;
    let list = document.getElementById("inventoryRuntimeList");
    if (!list) {
      list = document.createElement("div");
      list.id = "inventoryRuntimeList";
      list.className = "inventory-runtime-list";
      const heading = panel.querySelector(".panel-heading");
      if (heading) heading.insertAdjacentElement("afterend", list);
      else panel.prepend(list);
    }
    const empty = panel.querySelector(".empty-state");
    const items = state.items;
    if (empty) empty.classList.toggle("hidden", items.length > 0);
    if (!items.length) {
      list.innerHTML = `<p class="inventory-runtime-note">Инвентарь пуст. Предметы будут поступать за задания, находки и другие игровые события.</p>`;
    } else {
      list.innerHTML = items.map(item => {
        const equipped = isEquipped(item.id);
        const durability = item.maxDurability ? `<small>Прочность: ${item.durability}/${item.maxDurability}</small>` : "";
        const amount = item.type === "material" ? `<small>Количество: ${item.quantity}</small>` : durability;
        const action = item.type === "material" ? "" : equipped
          ? `<button type="button" data-inventory-action="unequip" data-item-id="${escapeHtml(item.id)}">Снять</button>`
          : `<button type="button" data-inventory-action="equip" data-item-id="${escapeHtml(item.id)}">Надеть</button>`;
        const repair = item.maxDurability && item.durability > 0 && item.durability < item.maxDurability
          ? `<button type="button" data-inventory-action="repair" data-item-id="${escapeHtml(item.id)}">Починить</button>` : "";
        return `<article class="inventory-item">
          <div class="inventory-item-copy"><strong>${escapeHtml(item.name)}</strong>
          <span>${escapeHtml(item.description || RARITY_LABELS[item.rarity] || "Предмет")}</span>${amount}</div>
          <div class="inventory-item-actions">${action}${repair}</div>
        </article>`;
      }).join("");
    }
    renderEquipment();
  }
  function addItem(input) {
    if (!input || typeof input !== "object") return { success: false, reason: "Передай данные предмета." };
    const type = String(input.type || "");
    if (!["armor", "accessory", "material"].includes(type)) return { success: false, reason: "Допустимые типы: armor, accessory, material." };
    const name = String(input.name || "").trim().slice(0, 60);
    if (!name) return { success: false, reason: "У предмета должно быть название." };
    if (type === "armor" && !ARMOR_SLOTS.includes(input.slot)) return { success: false, reason: "Укажи корректный слот брони." };
    const existing = type === "material" ? state.items.find(item => item.type === "material" && item.name === name) : null;
    if (existing) existing.quantity += Math.max(1, Math.floor(Number(input.quantity) || 1));
    else {
      const maxDurability = type === "material" ? 0 : Math.max(1, Math.floor(Number(input.maxDurability) || 100));
      state.items.push({
        id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        name, type, slot: input.slot || null, rarity: RARITY_LABELS[input.rarity] ? input.rarity : "common",
        description: String(input.description || "").slice(0, 180),
        quantity: type === "material" ? Math.max(1, Math.floor(Number(input.quantity) || 1)) : 1,
        maxDurability, durability: maxDurability
      });
    }
    if (!saveState()) return { success: false, reason: "Не удалось сохранить инвентарь." };
    renderInventory();
    return { success: true, inventory: getState() };
  }
  function equipItem(id) {
    const item = getItem(id);
    if (!item || item.type === "material") return { success: false, reason: "Этот предмет нельзя надеть." };
    if (item.maxDurability && item.durability <= 0) return { success: false, reason: "Предмет полностью сломан." };
    const slot = itemSlot(item);
    if (!slot) return { success: false, reason: "Нет свободного подходящего слота." };
    state.equipped[slot] = item.id;
    if (!saveState()) return { success: false, reason: "Не удалось сохранить экипировку." };
    renderInventory();
    return { success: true, slot, item: item.name };
  }
  function unequipItem(id) {
    const slot = Object.keys(state.equipped).find(key => state.equipped[key] === id);
    if (!slot) return { success: false, reason: "Предмет не надет." };
    delete state.equipped[slot];
    saveState(); renderInventory();
    return { success: true, slot };
  }
  function repairItem(id) {
    const item = getItem(id);
    if (!item || !item.maxDurability) return { success: false, reason: "Этот предмет не требует ремонта." };
    if (item.durability <= 0) return { success: false, reason: "Полностью сломанный предмет можно будет восстановить у особого кузнеца." };
    const missing = item.maxDurability - item.durability;
    if (!missing) return { success: false, reason: "Предмет уже полностью исправен." };
    if (!window.MiddleEarthEconomy) return { success: false, reason: "Сначала подключи economy.js." };
    const cost = Math.max(1, Math.ceil(missing / 5));
    const payment = window.MiddleEarthEconomy.spendCrowns(cost);
    if (!payment.success) return payment;
    item.durability = item.maxDurability;
    saveState(); renderInventory();
    return { success: true, cost, durability: item.durability };
  }
  function damageItem(id, amount) {
    const item = getItem(id);
    if (!item || !item.maxDurability) return { success: false, reason: "Предмет не имеет прочности." };
    const damage = Math.max(0, Math.floor(Number(amount) || 0));
    if (!damage) return { success: false, reason: "Укажи износ больше нуля." };
    item.durability = Math.max(0, item.durability - damage);
    saveState(); renderInventory();
    return { success: true, durability: item.durability, broken: item.durability === 0 };
  }
  function getState() { return JSON.parse(JSON.stringify(state)); }

  document.addEventListener("click", event => {
    const button = event.target.closest("[data-inventory-action]");
    if (!button) return;
    const { inventoryAction, itemId } = button.dataset;
    let result;
    if (inventoryAction === "equip") result = equipItem(itemId);
    if (inventoryAction === "unequip") result = unequipItem(itemId);
    if (inventoryAction === "repair") result = repairItem(itemId);
    if (result && !result.success) window.alert(result.reason);
  });

  window.MiddleEarthInventory = { addItem, equipItem, unequipItem, repairItem, damageItem, getState };
  renderInventory();
})();
