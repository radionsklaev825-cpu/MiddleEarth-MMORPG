(() => {
  const tg = window.Telegram?.WebApp;
  if (tg) {
    tg.ready();
    tg.expand();
  }

  // Временный шанс для создания первого персонажа. После утверждения баланса
  // генерация будет перенесена на сервер.
  const NUMENOREAN_CHANCE = 0.05;

  const realmsByRace = {
    "Люди": ["Гондор", "Рохан", "Дейл", "Бри"],
    "Эльфы": ["Ривенделл", "Лихолесье", "Лориэн", "Серые Гавани"],
    "Гномы": ["Эребор", "Железные Холмы", "Синие горы"],
    "Хоббиты": ["Шир"],
    "Орки": ["Мордор", "Изенгард", "Мглистые горы"]
  };

  /*
   * Правило родословной, утверждённое для игры:
   * если хотя бы один родитель нуменорец, ребёнок тоже нуменорец.
   * Степень проявления нуменорской крови у ребёнка определяется случайно.
   * Распределение степеней пока не задаём — сначала согласуем баланс.
   */
  function inheritNumenoreanLineage(parentA, parentB) {
    const hasNumenoreanParent = Boolean(parentA?.isNumenorean || parentB?.isNumenorean);

    if (!hasNumenoreanParent) {
      return {
        isNumenorean: false,
        lineageExpression: "Нет нуменорского наследия"
      };
    }

    return {
      isNumenorean: true,
      lineageExpression: "Степень проявления определяется случайно"
    };
  }

  // Оставляем функцию доступной для будущей системы семьи и потомков.
  window.MiddleEarthLineage = { inheritNumenoreanLineage };

  const $ = id => document.getElementById(id);
  const home = $("homeScreen"), creation = $("creationScreen"), result = $("resultScreen");
  let race = "", weapon = "";

  const show = screen => [home, creation, result].forEach(s => s.classList.toggle("hidden", s !== screen));
  $("startButton").addEventListener("click", () => show(creation));
  $("backButton").addEventListener("click", () => show(home));
  $("returnButton").addEventListener("click", () => { reset(); show(home); });

  document.querySelectorAll(".race-card").forEach(card => card.addEventListener("click", () => {
    document.querySelectorAll(".race-card").forEach(x => x.classList.remove("selected"));
    card.classList.add("selected");
    race = card.dataset.race;
    update();
  }));

  document.querySelectorAll(".weapon-card").forEach(card => card.addEventListener("click", () => {
    document.querySelectorAll(".weapon-card").forEach(x => x.classList.remove("selected"));
    card.classList.add("selected");
    weapon = card.dataset.weapon;
    update();
  }));

  $("characterName").addEventListener("input", update);

  function update() {
    const name = $("characterName").value.trim();
    $("selectionSummary").textContent =
      `Народ: ${race || "не выбран"} · Оружие: ${weapon || "не выбрано"} · Имя: ${name || "не указано"}`;
    $("confirmButton").disabled = !(race && weapon && name.length >= 2);
  }

  function chooseRandom(items) {
    return items[Math.floor(Math.random() * items.length)];
  }

  function createCharacter() {
    const name = $("characterName").value.trim();
    const realm = chooseRandom(realmsByRace[race]);
    const isNumenorean = race === "Люди" && Math.random() < NUMENOREAN_CHANCE;
    const heritage = isNumenorean
      ? "Великий нуменорский род"
      : race === "Люди" ? "Обычный человеческий род" : "Наследие народа " + race.toLowerCase();

    const character = {
      name, race, weapon, realm, heritage,
      isNumenorean,
      lineageExpression: isNumenorean ? "Сильное нуменорское наследие" : "Обычное наследие",
      createdAt: new Date().toISOString(),
      prototype: true
    };

    // Только локальная тестовая запись. Настоящую запись сделает сервер.
    try { localStorage.setItem("middleEarthPrototypeCharacter", JSON.stringify(character)); }
    catch (error) { console.warn("Локальное сохранение недоступно", error); }

    $("resultTitle").textContent = `Путь ${name} начинается`;
    $("resultRace").textContent = race;
    $("resultRealm").textContent = realm;
    $("resultHeritage").textContent = heritage;
    $("resultWeapon").textContent = weapon;
    $("resultText").textContent = isNumenorean
      ? "Редкое наследие древнего Нуменора проявилось в твоём роду. В дальнейшем эта особенность сможет влиять на долголетие и другие родовые характеристики."
      : "Твоё происхождение определено. Впереди — земли Средиземья, испытания и решения, которые определят твою историю.";

    show(result);
    if (tg?.HapticFeedback) tg.HapticFeedback.notificationOccurred("success");
  }

  $("confirmButton").addEventListener("click", createCharacter);

  function reset() {
    race = "";
    weapon = "";
    $("characterName").value = "";
    document.querySelectorAll(".selected").forEach(x => x.classList.remove("selected"));
    update();
  }
  update();
})();
