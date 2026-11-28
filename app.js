(() => {
  "use strict";
  const tg = window.Telegram?.WebApp;
  if (tg) { tg.ready(); tg.expand(); }

  const CHARACTER_KEY = "middleEarthPrototypeCharacter";
  const realmsByRace = {
    "Люди": ["Гондор", "Рохан", "Дейл", "Бри"],
    "Эльфы": ["Ривенделл", "Лихолесье", "Лориэн", "Серые Гавани"],
    "Гномы": ["Эребор", "Железные Холмы", "Синие горы"],
    "Хоббиты": ["Шир"],
    "Орки": ["Мордор", "Изенгард", "Мглистые горы"]
  };
  const STAT_INFO = {
    strength: ["Сила", "Физическая мощь и будущий урон ближнего боя."],
    agility: ["Ловкость", "Точность, уклонение и обращение с оружием."],
    endurance: ["Выносливость", "Увеличивает здоровье и запас выносливости."],
    intellect: ["Интеллект", "Увеличивает запас маны и потенциал магии."],
    wisdom: ["Мудрость", "Увеличивает рассудок и устойчивость к влиянию Колец Власти."]
  };
  const $ = id => document.getElementById(id);
  const screens = ["homeScreen", "creationScreen", "gameScreen"];
  let race = "", weapon = "", character = null;

  function show(id) {
    screens.forEach(screenId => $(screenId).classList.toggle("hidden", screenId !== id));
  }
  function chooseRandom(items) { return items[Math.floor(Math.random() * items.length)]; }
  function calculateMax(stats) {
    return {
      health: 100 + stats.endurance * 10,
      stamina: 100 + stats.endurance * 5,
      mana: stats.intellect * 10 + stats.wisdom * 5,
      sanity: 100 + stats.wisdom * 10
    };
  }
  function createProgression() {
    const stats = { strength: 5, agility: 5, endurance: 5, intellect: 5, wisdom: 5 };
    const max = calculateMax(stats);
    return {
      level: 1, experience: 0, experienceToNext: 100, unspentPoints: 0,
      stats, resources: { health: max.health, stamina: max.stamina, mana: max.mana, sanity: max.sanity }
    };
  }
  function normalizeCharacter(saved) {
    if (!saved || !saved.name || !realmsByRace[saved.race]) return null;
    const base = createProgression();
    const old = saved.progression || {};
    const stats = { ...base.stats, ...(old.stats || {}) };
    Object.keys(stats).forEach(key => {
      stats[key] = Math.max(1, Math.floor(Number(stats[key]) || 5));
    });
    const max = calculateMax(stats);
    const oldResources = old.resources || {};
    const level = Math.max(1, Math.floor(Number(old.level || saved.level) || 1));
    const resources = {};
    Object.keys(max).forEach(key => {
      const current = Number(oldResources[key]);
      resources[key] = Number.isFinite(current) ? Math.max(0, Math.min(max[key], current)) : max[key];
    });
    const normalized = {
      ...saved,
      progression: {
        level,
        experience: Math.max(0, Math.floor(Number(old.experience) || 0)),
        experienceToNext: level >= 100 ? 0 : 100 * level,
        unspentPoints: Math.max(0, Math.floor(Number(old.unspentPoints) || 0)),
        stats, resources
      }
    };
    if (!normalized.inventory || !Array.isArray(normalized.inventory)) {
      normalized.inventory = [];
    }
    if (!normalized.equipment || typeof normalized.equipment !== "object") {
      normalized.equipment = {};
    }
    if (!normalized._equipmentInitialized) initializeStarterEquipment(normalized);
    return normalized;
  }
  function saveCharacter() {
    if (!character) return;
    try { localStorage.setItem(CHARACTER_KEY, JSON.stringify(character)); }
    catch (error) { console.warn("Локальное сохранение недоступно", error); }
  }
  function updateSummary() {
    const name = $("characterName").value.trim();
    $("selectionSummary").textContent =
      `Народ: ${race || "не выбран"} · Оружие: ${weapon || "не выбрано"} · Имя: ${name || "не указано"}`;
    $("confirmButton").disabled = !(race && weapon && name.length >= 2);
  }

  const EQUIPMENT_SLOTS = [
    ["mainHand", "Основное оружие"], ["offHand", "Вторая рука"],
    ["helm", "Шлем"], ["chest", "Нагрудник"], ["gloves", "Наручи"],
    ["legs", "Поножи"], ["boots", "Сапоги"],
    ["accessory1", "Аксессуар 1"], ["accessory2", "Аксессуар 2"],
    ["accessory3", "Аксессуар 3"], ["accessory4", "Аксессуар 4"],
    ["accessory5", "Аксессуар 5"]
  ];
  function makeItem(name, type, slot, id) {
    return { id, name, type, slot, rarity: "Обычный", durability: 100, maxDurability: 100, artifact: false, levelRequirement: 1 };
  }
  function initializeStarterEquipment(target) {
    target.inventory = Array.isArray(target.inventory) ? target.inventory : [];
    target.equipment = target.equipment && typeof target.equipment === "object" ? target.equipment : {};
    if (!target.inventory.length) {
      const sword = makeItem("Стальной меч", "weapon", "mainHand", "starter-sword");
      const second = target.weapon === "Меч и щит"
        ? makeItem("Стальной щит", "shield", "offHand", "starter-shield")
        : makeItem("Обычный лук", "weapon", "offHand", "starter-bow");
      target.inventory.push(sword, second);
      target.equipment.mainHand = sword.id;
      target.equipment.offHand = second.id;
    }
    target._equipmentInitialized = true;
  }
  function getItem(id) {
    return character?.inventory?.find(item => item.id === id) || null;
  }
  function isEquipped(id) {
    return !!character && Object.values(character.equipment || {}).includes(id);
  }
  function addItem(raw) {
    if (!character || !raw || typeof raw !== "object" || !raw.name || !raw.slot) return { success: false, reason: "Нужны персонаж, название и слот предмета." };
    const allowed = ["mainHand", "offHand", "helm", "chest", "gloves", "legs", "boots", "accessory1", "accessory2", "accessory3", "accessory4", "accessory5"];
    if (!allowed.includes(raw.slot)) return { success: false, reason: "Неизвестный слот экипировки." };
    if (raw.type === "power_ring" && !raw.slot.startsWith("accessory")) return { success: false, reason: "Кольцо Власти можно поместить только в слот аксессуара." };
    const item = {
      id: raw.id || `item-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      name: String(raw.name).slice(0, 60), type: raw.type || "equipment", slot: raw.slot,
      rarity: raw.rarity || "Обычный", artifact: raw.artifact === true,
      durability: raw.artifact === true ? null : Math.max(0, Math.min(100, Number(raw.durability ?? 100))),
      maxDurability: raw.artifact === true ? null : Math.max(1, Number(raw.maxDurability || 100)),
      levelRequirement: Math.max(1, Math.floor(Number(raw.levelRequirement) || 1)),
      description: String(raw.description || "").slice(0, 180)
    };
    if (character.inventory.some(existing => existing.id === item.id)) return { success: false, reason: "Предмет с таким ID уже существует." };
    character.inventory.push(item); saveCharacter(); renderInventory(); return { success: true, item: JSON.parse(JSON.stringify(item)) };
  }
  function equipItem(id) {
    if (!character) return { success: false, reason: "Персонаж не создан." };
    const item = getItem(id);
    if (!item) return { success: false, reason: "Предмет не найден в инвентаре." };
    if (item.levelRequirement > character.progression.level) return { success: false, reason: `Нужен уровень ${item.levelRequirement}.` };
    if (!item.artifact && Number(item.durability) <= 0) return { success: false, reason: "Предмет полностью сломан." };
    if (item.type === "power_ring" && Object.entries(character.equipment).some(([slot, itemId]) => slot.startsWith("accessory") && itemId !== item.id && getItem(itemId)?.type === "power_ring")) {
      return { success: false, reason: "Можно носить только одно Кольцо Власти." };
    }
    const previous = character.equipment[item.slot];
    character.equipment[item.slot] = item.id;
    saveCharacter(); renderEquipment(); renderInventory();
    return { success: true, replaced: previous || null };
  }
  function unequipItem(slot) {
    if (!character || !character.equipment[slot]) return { success: false, reason: "В этом слоте ничего нет." };
    const id = character.equipment[slot]; delete character.equipment[slot];
    saveCharacter(); renderEquipment(); renderInventory(); return { success: true, itemId: id };
  }
  function damageItem(id, amount) {
    const item = getItem(id);
    if (!item) return { success: false, reason: "Предмет не найден." };
    if (item.artifact) return { success: true, durability: null, message: "Артефакты не ломаются." };
    item.durability = Math.max(0, Number(item.durability) - Math.max(0, Number(amount) || 0));
    saveCharacter(); renderEquipment(); renderInventory();
    return { success: true, durability: item.durability, broken: item.durability <= 0 };
  }
  function repairItem(id, amount = 100) {
    const item = getItem(id);
    if (!item) return { success: false, reason: "Предмет не найден." };
    if (item.artifact) return { success: true, durability: null, message: "Артефакты не нуждаются в ремонте." };
    if (Number(item.durability) <= 0) return { success: false, reason: "Полностью сломанное снаряжение сможет восстановить только особый кузнец в крупном городе." };
    item.durability = Math.min(item.maxDurability, Number(item.durability) + Math.max(0, Number(amount) || 0));
    saveCharacter(); renderEquipment(); renderInventory();
    return { success: true, durability: item.durability };
  }
  function safeText(value) {
    return String(value ?? "").replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  }
  function ensureEquipmentUI() {
    const panel = $("equipmentPanel"); if (!panel || $("dynamicEquipment")) return;
    panel.innerHTML = `<div class="panel-heading"><h3>Экипировка</h3><span class="muted">Слоты персонажа</span></div>
      <div id="dynamicEquipment" class="dynamic-equipment"></div>
      <div class="note-card"><strong>Прочность и ремонт</strong><p>Обычные предметы изнашиваются. Обычный кузнец ремонтирует их, пока они не сломаны полностью. Особый кузнец в крупном городе сможет восстановить сломанный предмет до 100% за валюту и редкие материалы. Артефакты не ломаются.</p></div>`;
  }
  function renderEquipment() {
    if (!character) return; ensureEquipmentUI();
    const root = $("dynamicEquipment"); if (!root) return;
    const slots = EQUIPMENT_SLOTS.map(([slot, label]) => {
      const item = getItem(character.equipment[slot]);
      const durability = item && !item.artifact ? `<small>Прочность: ${item.durability}/${item.maxDurability}</small>` : item ? `<small>Артефакт · не ломается</small>` : "";
      const name = item ? safeText(item.name) : "Пусто";
      const action = item ? `<button class="small-action" data-unequip="${slot}">Снять</button>` : "";
      return `<div class="equip-slot"><span>${label}</span><b>${name}</b>${item ? `<small>${safeText(item.rarity || "Обычный")}</small>${durability}${action}` : ""}</div>`;
    }).join("");
    root.innerHTML = `<div class="equipment-grid">${slots}</div>`;
  }
  function renderInventory() {
    if (!character) return;
    const panel = $("inventoryPanel"); if (!panel) return;
    const items = character.inventory || [];
    const count = panel.querySelector("#inventoryCount");
    if (!panel.querySelector("#inventoryItems")) {
      panel.innerHTML = `<div class="panel-heading"><h3>Инвентарь</h3><span class="muted" id="inventoryCount">0 предметов</span></div>
        <div id="inventoryItems"></div>
        <div class="note-card"><strong>Кольца Власти</strong><p>Можно носить только одно Кольцо Власти. Оно расходует рассудок, а после снятия рассудок постепенно восстанавливается. Механика влияния будет подключена вместе с системой колец.</p></div>`;
    }
    const list = panel.querySelector("#inventoryItems");
    panel.querySelector("#inventoryCount").textContent = `${items.length} предмет(а)`;
    list.innerHTML = items.length ? items.map(item => {
      const equipped = isEquipped(item.id);
      const condition = item.artifact ? "Артефакт · не ломается" : `Прочность ${item.durability}/${item.maxDurability}`;
      const button = equipped ? `<span class="item-equipped">Надето</span>` : `<button class="small-action" data-equip="${safeText(item.id)}">Надеть</button>`;
      return `<article class="inventory-item"><div><strong>${safeText(item.name)}</strong><small>${safeText(item.rarity || "Обычный")} · ${safeText(condition)}</small>${item.description ? `<p>${safeText(item.description)}</p>` : ""}</div>${button}</article>`;
    }).join("") : `<div class="empty-state"><span>◇</span><strong>Инвентарь пуст</strong><p>Предметы, найденные в Средиземье, будут появляться здесь.</p></div>`;
  }

  function createCharacter() {
    const name = $("characterName").value.trim();
    const realm = chooseRandom(realmsByRace[race]);
    const isNumenorean = race === "Люди" && Math.random() < 0.05;
    character = normalizeCharacter({
      name, race, weapon, realm,
      heritage: isNumenorean ? "Великий нуменорский род" :
        race === "Люди" ? "Обычный человеческий род" : `Наследие народа ${race.toLowerCase()}`,
      isNumenorean, level: 1, createdAt: new Date().toISOString(), prototype: true
    });
    initializeStarterEquipment(character);
    saveCharacter();
    renderCharacter(); renderEquipment(); renderInventory();
    show("gameScreen");
    if (tg?.HapticFeedback) tg.HapticFeedback.notificationOccurred("success");
  }

  function ensureProgressionUI() {
    const panel = $("characterPanel");
    if (!panel || $("progressionCard")) return;
    const statList = panel.querySelector(".stat-list");
    if (!statList) return;
    const card = document.createElement("div");
    card.id = "progressionCard";
    card.className = "progression-card";
    card.innerHTML = `
      <div class="progression-top"><span>ОПЫТ ДО СЛЕДУЮЩЕГО УРОВНЯ</span><b id="xpValue">0 / 100</b></div>
      <div class="xp-track"><i id="xpFill"></i></div>
      <div class="points-row"><span>Свободные очки характеристик</span><strong id="pointsValue">0</strong></div>
      <p id="pointsHint" class="progression-hint">Очки выдаются при повышении уровня.</p>
    `;
    statList.parentNode.insertBefore(card, statList);
    panel.querySelector(".hint").textContent =
      "Каждая характеристика влияет на развитие персонажа. Распределяй очки самостоятельно.";
    statList.classList.add("stat-allocation");
    statList.innerHTML = Object.entries(STAT_INFO).map(([key, info]) => `
      <div class="stat-card">
        <div class="stat-card-copy"><strong>${info[0]}</strong><small>${info[1]}</small></div>
        <div class="stat-card-control"><b id="stat-${key}">5</b><button type="button" data-add-stat="${key}" id="add-${key}" aria-label="Увеличить ${info[0]}">+</button></div>
      </div>
    `).join("");
    const levelMark = document.querySelector(".level-mark strong");
    if (levelMark) levelMark.id = "characterLevelMark";
  }

  function renderCharacter() {
    if (!character) return;
    ensureProgressionUI();
    const p = character.progression;
    const max = calculateMax(p.stats);
    $("gameName").textContent = character.name;
    $("gameOrigin").textContent = `${character.race} · ${character.realm} · ${character.heritage}`;
    $("equippedWeapon").textContent = character.weapon + " · обычная сталь";
    $("levelValue") && ($("levelValue").textContent = p.level);
    $("levelCaption") && ($("levelCaption").textContent = `Уровень ${p.level}`);
    $("xpValue").textContent = p.level >= 100 ? "Максимальный уровень" : `${p.experience} / ${p.experienceToNext}`;
    $("xpFill").style.width = `${p.experienceToNext ? Math.min(100, p.experience / p.experienceToNext * 100) : 100}%`;
    $("pointsValue").textContent = p.unspentPoints;
    $("pointsHint").textContent = p.unspentPoints
      ? "Распредели свободные очки между характеристиками."
      : "За каждый новый уровень выдаётся 5 очков характеристик.";
    Object.keys(STAT_INFO).forEach(key => {
      $(`stat-${key}`).textContent = p.stats[key];
      $(`add-${key}`).disabled = p.unspentPoints <= 0;
    });
    const labels = { health: "Здоровье", stamina: "Выносливость", mana: "Мана", sanity: "Рассудок" };
    const resources = Array.from(document.querySelectorAll("#characterPanel .resource"));
    Object.keys(labels).forEach((key, index) => {
      const resource = resources[index];
      if (!resource) return;
      resource.querySelector("div:first-child span").textContent = labels[key];
      resource.querySelector("b").textContent = `${p.resources[key]} / ${max[key]}`;
      const fill = resource.querySelector(".bar i");
      fill.style.width = `${max[key] ? p.resources[key] / max[key] * 100 : 0}%`;
    });
    const levelMark = $("characterLevelMark");
    if (levelMark) levelMark.textContent = p.level;
    renderEquipment(); renderInventory();
  }

  function allocatePoint(statKey) {
    if (!character || !Object.prototype.hasOwnProperty.call(STAT_INFO, statKey)) return;
    const p = character.progression;
    if (p.unspentPoints < 1) return;
    const before = calculateMax(p.stats);
    p.stats[statKey] += 1;
    p.unspentPoints -= 1;
    const after = calculateMax(p.stats);
    Object.keys(after).forEach(key => {
      p.resources[key] = Math.min(after[key], p.resources[key] + after[key] - before[key]);
    });
    saveCharacter();
    renderCharacter();
  }

  function addExperience(amount) {
    if (!character) return { success: false, reason: "Персонаж не создан." };
    const gain = Math.max(0, Math.floor(Number(amount) || 0));
    if (!gain) return { success: false, reason: "Количество опыта должно быть больше нуля." };
    const p = character.progression;
    if (p.level >= 100) return { success: false, reason: "Достигнут максимальный уровень." };
    p.experience += gain;
    let levelsGained = 0;
    while (p.experience >= p.experienceToNext && p.level < 100) {
      p.experience -= p.experienceToNext;
      p.level += 1;
      p.unspentPoints += 5;
      p.experienceToNext = p.level >= 100 ? 0 : 100 * p.level;
      levelsGained += 1;
    }
    if (p.level >= 100) { p.experience = 0; p.experienceToNext = 0; }
    saveCharacter();
    renderCharacter();
    return { success: true, gained: gain, levelsGained, level: p.level };
  }

  $("startButton").addEventListener("click", () => show("creationScreen"));
  $("backButton").addEventListener("click", () => show("homeScreen"));
  document.querySelectorAll(".race-card").forEach(card => card.addEventListener("click", () => {
    document.querySelectorAll(".race-card").forEach(x => x.classList.remove("selected"));
    card.classList.add("selected"); race = card.dataset.race; updateSummary();
  }));
  document.querySelectorAll(".weapon-card").forEach(card => card.addEventListener("click", () => {
    document.querySelectorAll(".weapon-card").forEach(x => x.classList.remove("selected"));
    card.classList.add("selected"); weapon = card.dataset.weapon; updateSummary();
  }));
  $("characterName").addEventListener("input", updateSummary);
  $("confirmButton").addEventListener("click", createCharacter);
  $("characterPanel").addEventListener("click", event => {
    const button = event.target.closest("[data-add-stat]");
    if (button) allocatePoint(button.dataset.addStat);
  });
  $("equipmentPanel").addEventListener("click", event => {
    const button = event.target.closest("[data-unequip]");
    if (button) unequipItem(button.dataset.unequip);
  });
  $("inventoryPanel").addEventListener("click", event => {
    const button = event.target.closest("[data-equip]");
    if (button) equipItem(button.dataset.equip);
  });
  document.querySelectorAll(".tab").forEach(tab => tab.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach(x => x.classList.toggle("active", x === tab));
    ["character", "equipment", "inventory", "world"].forEach(name => {
      const panel = $(`${name}Panel`);
      if (panel) panel.classList.toggle("hidden", tab.dataset.tab !== name);
    });
  }));
  $("resetButton").addEventListener("click", () => {
    try {
      localStorage.removeItem(CHARACTER_KEY);
      localStorage.removeItem("middleEarthWorldState");
    } catch (_) {}
    character = null; race = ""; weapon = "";
    $("characterName").value = "";
    document.querySelectorAll(".selected").forEach(x => x.classList.remove("selected"));
    document.querySelectorAll(".tab").forEach(x => x.classList.toggle("active", x.dataset.tab === "character"));
    ["character", "equipment", "inventory", "world"].forEach(name => {
      const panel = $(`${name}Panel`);
      if (panel) panel.classList.toggle("hidden", name !== "character");
    });
    updateSummary(); show("homeScreen");
  });

  try {
    const saved = localStorage.getItem(CHARACTER_KEY);
    if (saved) {
      character = normalizeCharacter(JSON.parse(saved));
      if (character) { initializeStarterEquipment(character); saveCharacter(); renderCharacter(); renderEquipment(); renderInventory(); show("gameScreen"); }
    }
  } catch (error) { console.warn("Не удалось прочитать локального персонажа", error); }

  // Будущий источник опыта: задания, победы и испытания смогут вызывать этот метод.
  window.MiddleEarthProgression = {
    addExperience,
    getCharacter: () => character ? JSON.parse(JSON.stringify(character)) : null,
    addItem, equipItem, unequipItem, damageItem, repairItem
  };
  updateSummary();
})();