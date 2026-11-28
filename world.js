(() => {
  "use strict";

  const CHARACTER_KEY = "middleEarthPrototypeCharacter";
  const WORLD_KEY = "middleEarthWorldState";

  const locations = [
    { id: "shire", name: "Шир", region: "Эриадор", x: 18, y: 27, desc: "Зелёные холмы и тихие поселения хоббитов." },
    { id: "bree", name: "Бри", region: "Эриадор", x: 34, y: 34, desc: "Перекрёсток дорог и место встреч путников." },
    { id: "rivendell", name: "Ривенделл", region: "Эриадор", x: 49, y: 19, desc: "Укрытая долина эльфов среди гор." },
    { id: "misty", name: "Мглистые горы", region: "Горные земли", x: 61, y: 35, desc: "Высокие перевалы и опасные тропы." },
    { id: "erebor", name: "Эребор", region: "Рованион", x: 83, y: 20, desc: "Одинокая гора — древний дом гномов." },
    { id: "mirkwood", name: "Лихолесье", region: "Рованион", x: 78, y: 45, desc: "Дремучий лес на востоке Средиземья." },
    { id: "lorien", name: "Лориэн", region: "Рованион", x: 58, y: 57, desc: "Золотой лес, укрытый от посторонних глаз." },
    { id: "rohan", name: "Рохан", region: "Южные земли", x: 43, y: 69, desc: "Широкие равнины и земли коневодов." },
    { id: "gondor", name: "Гондор", region: "Южные земли", x: 32, y: 86, desc: "Южное королевство людей." },
    { id: "mordor", name: "Мордор", region: "Восток", x: 69, y: 85, desc: "Тёмная земля за Чёрными вратами." },
    { id: "ironhills", name: "Железные Холмы", region: "Рованион", x: 94, y: 34, desc: "Восточные владения гномов." },
    { id: "greyhavens", name: "Серые Гавани", region: "Запад", x: 5, y: 54, desc: "Эльфийские гавани на западном побережье." }
  ];

  const links = [
    ["shire", "bree"], ["bree", "rivendell"], ["rivendell", "misty"],
    ["misty", "erebor"], ["misty", "mirkwood"], ["mirkwood", "erebor"],
    ["misty", "lorien"], ["lorien", "rohan"], ["rohan", "gondor"],
    ["rohan", "mordor"], ["mirkwood", "ironhills"], ["shire", "greyhavens"],
    ["bree", "greyhavens"]
  ];

  const realmStart = {
    "Гондор": "gondor", "Рохан": "rohan", "Дейл": "erebor", "Бри": "bree",
    "Ривенделл": "rivendell", "Лихолесье": "mirkwood", "Лориэн": "lorien",
    "Серые Гавани": "greyhavens", "Эребор": "erebor",
    "Железные Холмы": "ironhills", "Синие горы": "erebor",
    "Шир": "shire", "Мордор": "mordor", "Изенгард": "rohan",
    "Мглистые горы": "misty"
  };

  const byId = Object.fromEntries(locations.map(location => [location.id, location]));
  const readJSON = (key) => {
    try { return JSON.parse(localStorage.getItem(key) || "null"); }
    catch (_) { return null; }
  };

  function currentCharacter() {
    const character = readJSON(CHARACTER_KEY);
    return character && character.name ? character : null;
  }

  function getState(character) {
    const saved = readJSON(WORLD_KEY);
    if (saved && saved.characterName === character.name && byId[saved.locationId]) {
      return saved;
    }
    const state = {
      characterName: character.name,
      locationId: realmStart[character.realm] || "bree",
      visited: [realmStart[character.realm] || "bree"]
    };
    saveState(state);
    return state;
  }

  function saveState(state) {
    try { localStorage.setItem(WORLD_KEY, JSON.stringify(state)); }
    catch (error) { console.warn("Не удалось сохранить положение на карте", error); }
  }

  function ensureInterface() {
    const tabs = document.querySelector(".tabs");
    const game = document.getElementById("gameScreen");
    if (!tabs || !game || document.querySelector('[data-tab="world"]')) return false;

    const tab = document.createElement("button");
    tab.className = "tab";
    tab.dataset.tab = "world";
    tab.textContent = "Мир";
    tabs.appendChild(tab);

    const panel = document.createElement("section");
    panel.className = "tab-panel hidden";
    panel.id = "worldPanel";
    panel.innerHTML = `
      <div class="panel-heading"><h3>Карта Средиземья</h3><span class="muted" id="worldRegion">—</span></div>
      <p class="hint">Выбирай только те места, к которым ведёт дорога из твоего текущего местоположения.</p>
      <div class="me-map-wrap">
        <div class="me-map" id="meMap" role="group" aria-label="Схематичная карта Средиземья">
          <svg class="me-map-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"></svg>
          <div class="me-map-label north">СЕВЕР</div>
          <div class="me-map-label south">ЮГ</div>
        </div>
      </div>
      <div class="me-location-card" id="meLocationCard" aria-live="polite"></div>
      <div class="me-destinations" id="meDestinations"></div>
      <p class="prototype-note">Карта схематичная. Расстояния, время пути, опасности и события в дороге добавим на следующих этапах.</p>
    `;
    game.insertBefore(panel, game.querySelector(".secondary"));
    return true;
  }

  function openTab(name) {
    document.querySelectorAll(".tabs .tab").forEach(button => {
      button.classList.toggle("active", button.dataset.tab === name);
    });
    ["character", "equipment", "inventory", "world"].forEach(id => {
      const panel = document.getElementById(id + "Panel");
      if (panel) panel.classList.toggle("hidden", id !== name);
    });
  }

  function renderMap(character, state) {
    const map = document.getElementById("meMap");
    if (!map) return;
    const current = byId[state.locationId];
    document.getElementById("worldRegion").textContent = current.region;

    const svg = map.querySelector("svg");
    svg.innerHTML = links.map(([a, b]) => {
      const p1 = byId[a], p2 = byId[b];
      return `<line x1="${p1.x}" y1="${p1.y}" x2="${p2.x}" y2="${p2.y}" />`;
    }).join("");

    map.querySelectorAll(".me-map-node").forEach(node => node.remove());
    locations.forEach(location => {
      const node = document.createElement("button");
      node.type = "button";
      node.className = "me-map-node";
      node.style.left = location.x + "%";
      node.style.top = location.y + "%";
      node.textContent = location.name;
      node.title = location.desc;
      node.disabled = location.id !== state.locationId &&
        !links.some(([a, b]) => (a === state.locationId && b === location.id) || (b === state.locationId && a === location.id));
      if (location.id === state.locationId) {
        node.classList.add("current");
        node.setAttribute("aria-current", "location");
      } else if (state.visited.includes(location.id)) {
        node.classList.add("visited");
      }
      node.addEventListener("click", () => travel(location.id, character, state));
      map.appendChild(node);
    });

    document.getElementById("meLocationCard").innerHTML = `
      <div class="me-current-label">ТЕКУЩЕЕ МЕСТОПОЛОЖЕНИЕ</div>
      <strong>${current.name}</strong>
      <p>${current.desc}</p>
    `;

    const destinations = locations.filter(location =>
      links.some(([a, b]) => (a === state.locationId && b === location.id) || (b === state.locationId && a === location.id))
    );
    const list = document.getElementById("meDestinations");
    list.innerHTML = destinations.length
      ? `<div class="me-dest-title">Куда можно отправиться</div>` +
        destinations.map(location => `<button class="me-destination" data-destination="${location.id}"><span>${location.name}</span><small>${location.region}</small><b>→</b></button>`).join("")
      : `<p class="hint">Поблизости пока нет известных дорог.</p>`;
    list.querySelectorAll("[data-destination]").forEach(button => {
      button.addEventListener("click", () => travel(button.dataset.destination, character, state));
    });
  }

  function travel(destinationId, character, state) {
    const connected = links.some(([a, b]) =>
      (a === state.locationId && b === destinationId) ||
      (b === state.locationId && a === destinationId)
    );
    if (!connected || !byId[destinationId]) return;
    state.locationId = destinationId;
    if (!state.visited.includes(destinationId)) state.visited.push(destinationId);
    saveState(state);
    renderMap(character, state);
  }

  function init() {
    if (!ensureInterface()) return;
    const character = currentCharacter();
    if (!character) return;
    const state = getState(character);

    document.querySelector('[data-tab="world"]').addEventListener("click", () => {
      openTab("world");
      renderMap(character, state);
    });

    // Если игра уже открыта, мир не переключает вкладку автоматически.
    renderMap(character, state);

    const observer = new MutationObserver(() => {
      const active = document.getElementById("gameScreen");
      if (active && !active.classList.contains("hidden")) {
        const savedCharacter = currentCharacter();
        if (savedCharacter && savedCharacter.name !== state.characterName) {
          const freshState = getState(savedCharacter);
          renderMap(savedCharacter, freshState);
        }
      }
    });
    const gameScreen = document.getElementById("gameScreen");
    if (gameScreen) observer.observe(gameScreen, { attributes: true, attributeFilter: ["class"] });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();