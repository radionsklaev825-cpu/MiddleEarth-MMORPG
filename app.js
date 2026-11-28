(() => {
  const tg = window.Telegram?.WebApp;
  if (tg) { tg.ready(); tg.expand(); }

  const realmsByRace = {
    "Люди": ["Гондор", "Рохан", "Дейл", "Бри"],
    "Эльфы": ["Ривенделл", "Лихолесье", "Лориэн", "Серые Гавани"],
    "Гномы": ["Эребор", "Железные Холмы", "Синие горы"],
    "Хоббиты": ["Шир"],
    "Орки": ["Мордор", "Изенгард", "Мглистые горы"]
  };

  const $ = id => document.getElementById(id);
  const screens = ["homeScreen", "creationScreen", "gameScreen"];
  let race = "", weapon = "";

  function show(id) {
    screens.forEach(screenId => $(screenId).classList.toggle("hidden", screenId !== id));
  }

  $("startButton").addEventListener("click", () => show("creationScreen"));
  $("backButton").addEventListener("click", () => show("homeScreen"));

  document.querySelectorAll(".race-card").forEach(card => card.addEventListener("click", () => {
    document.querySelectorAll(".race-card").forEach(x => x.classList.remove("selected"));
    card.classList.add("selected");
    race = card.dataset.race;
    updateSummary();
  }));

  document.querySelectorAll(".weapon-card").forEach(card => card.addEventListener("click", () => {
    document.querySelectorAll(".weapon-card").forEach(x => x.classList.remove("selected"));
    card.classList.add("selected");
    weapon = card.dataset.weapon;
    updateSummary();
  }));

  $("characterName").addEventListener("input", updateSummary);

  function updateSummary() {
    const name = $("characterName").value.trim();
    $("selectionSummary").textContent =
      `Народ: ${race || "не выбран"} · Оружие: ${weapon || "не выбрано"} · Имя: ${name || "не указано"}`;
    $("confirmButton").disabled = !(race && weapon && name.length >= 2);
  }

  const chooseRandom = items => items[Math.floor(Math.random() * items.length)];

  function createCharacter() {
    const name = $("characterName").value.trim();
    const realm = chooseRandom(realmsByRace[race]);
    const isNumenorean = race === "Люди" && Math.random() < 0.05;
    const character = {
      name, race, weapon, realm,
      heritage: isNumenorean ? "Великий нуменорский род" :
        race === "Люди" ? "Обычный человеческий род" : `Наследие народа ${race.toLowerCase()}`,
      isNumenorean,
      level: 1,
      createdAt: new Date().toISOString(),
      prototype: true
    };

    try { localStorage.setItem("middleEarthPrototypeCharacter", JSON.stringify(character)); }
    catch (error) { console.warn("Локальное сохранение недоступно", error); }

    renderCharacter(character);
    show("gameScreen");
    if (tg?.HapticFeedback) tg.HapticFeedback.notificationOccurred("success");
  }

  function renderCharacter(character) {
    $("gameName").textContent = character.name;
    $("gameOrigin").textContent = `${character.race} · ${character.realm} · ${character.heritage}`;
    $("equippedWeapon").textContent = character.weapon + " · обычная сталь";
  }

  $("confirmButton").addEventListener("click", createCharacter);

  document.querySelectorAll(".tab").forEach(tab => tab.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach(x => x.classList.toggle("active", x === tab));
    ["character", "equipment", "inventory"].forEach(name => {
      $(`${name}Panel`).classList.toggle("hidden", tab.dataset.tab !== name);
    });
  }));

  $("resetButton").addEventListener("click", () => {
    try { localStorage.removeItem("middleEarthPrototypeCharacter"); } catch (_) {}
    race = ""; weapon = "";
    $("characterName").value = "";
    document.querySelectorAll(".selected").forEach(x => x.classList.remove("selected"));
    document.querySelectorAll(".tab").forEach(x => x.classList.toggle("active", x.dataset.tab === "character"));
    ["character", "equipment", "inventory"].forEach(name =>
      $(`${name}Panel`).classList.toggle("hidden", name !== "character"));
    updateSummary();
    show("homeScreen");
  });

  // Восстановление локального тестового персонажа при повторном открытии.
  try {
    const saved = localStorage.getItem("middleEarthPrototypeCharacter");
    if (saved) {
      const character = JSON.parse(saved);
      if (character?.name && realmsByRace[character.race]) {
        renderCharacter(character);
        show("gameScreen");
      }
    }
  } catch (error) { console.warn("Не удалось прочитать локального персонажа", error); }

  updateSummary();
})();