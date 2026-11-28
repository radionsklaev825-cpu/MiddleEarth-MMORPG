(() => {
  "use strict";

  const CHARACTER_KEY = "middleEarthPrototypeCharacter";
  const WORLD_KEY = "middleEarthWorldState";
  const CURRENCY_NAME = "Кроны";
  const EXPLORATION_REWARD_ID = "exploration-first-steps-v1";
  const EXPLORATION_REWARD = 10;
  const EXPLORATION_TARGET = 3;
  const originalSetItem = Storage.prototype.setItem;

  function readJSON(key) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function readCharacter() {
    const character = readJSON(CHARACTER_KEY);
    return character && character.name ? character : null;
  }

  function saveCharacter(data) {
    try {
      originalSetItem.call(localStorage, CHARACTER_KEY, JSON.stringify(data));
      return true;
    } catch (_) {
      return false;
    }
  }

  // Сохраняем кошелёк и историю полученных наград при обычном сохранении app.js.
  Storage.prototype.setItem = function(key, value) {
    if (key === CHARACTER_KEY) {
      try {
        const next = JSON.parse(value);
        const current = readCharacter();
        if (next && current && next.name === current.name && next.race === current.race) {
          next.currency = Math.max(0, Math.floor(Number(current.currency) || 0));
          next.claimedRewards = Array.isArray(current.claimedRewards)
            ? [...current.claimedRewards]
            : [];
          value = JSON.stringify(next);
        }
      } catch (_) {}
    }

    const result = originalSetItem.call(this, key, value);
    if (key === WORLD_KEY) {
      // Срабатывает после сохранения нового посещённого места.
      window.setTimeout(syncExplorationReward, 0);
    }
    return result;
  };

  function getBalance() {
    const character = readCharacter();
    return character ? Math.max(0, Math.floor(Number(character.currency) || 0)) : 0;
  }

  function renderWallet() {
    const panel = document.getElementById("characterPanel");
    if (!panel) return;

    let wallet = document.getElementById("currencyWallet");
    if (!wallet) {
      wallet = document.createElement("div");
      wallet.id = "currencyWallet";
      wallet.className = "currency-wallet";
      wallet.innerHTML = `
        <div class="currency-wallet-mark" aria-hidden="true">♛</div>
        <div class="currency-wallet-copy">
          <span>КОШЕЛЁК</span>
          <strong id="currencyBalance">0 крон</strong>
        </div>
      `;
      panel.insertBefore(wallet, panel.firstChild);
    }

    const balance = document.getElementById("currencyBalance");
    if (balance) {
      const amount = getBalance();
      balance.textContent = `${amount} ${amount === 1 ? "крона" : "крон"}`;
    }
  }

  function changeBalance(amount) {
    const character = readCharacter();
    if (!character) return { success: false, reason: "Сначала создай персонажа." };

    const value = Math.floor(Number(amount));
    if (!Number.isFinite(value) || value <= 0) {
      return { success: false, reason: "Укажи количество больше нуля." };
    }

    const current = Math.max(0, Math.floor(Number(character.currency) || 0));
    if (current + value > Number.MAX_SAFE_INTEGER) {
      return { success: false, reason: "Слишком большое количество крон." };
    }

    character.currency = current + value;
    if (!saveCharacter(character)) {
      return { success: false, reason: "Не удалось сохранить кошелёк." };
    }
    renderWallet();
    return { success: true, balance: character.currency };
  }

  function spendCrowns(amount) {
    const character = readCharacter();
    if (!character) return { success: false, reason: "Сначала создай персонажа." };

    const value = Math.floor(Number(amount));
    if (!Number.isFinite(value) || value <= 0) {
      return { success: false, reason: "Укажи количество больше нуля." };
    }

    const current = Math.max(0, Math.floor(Number(character.currency) || 0));
    if (value > current) return { success: false, reason: "Недостаточно крон." };

    character.currency = current - value;
    if (!saveCharacter(character)) {
      return { success: false, reason: "Не удалось сохранить кошелёк." };
    }
    renderWallet();
    return { success: true, balance: character.currency };
  }

  // Одноразовая награда: повторный вызов с тем же ID не начислит валюту снова.
  function claimReward(rewardId, amount) {
    const character = readCharacter();
    if (!character) return { success: false, reason: "Сначала создай персонажа." };

    const id = String(rewardId || "").trim();
    const value = Math.floor(Number(amount));
    if (!id || id.length > 100 || !Number.isSafeInteger(value) || value <= 0) {
      return { success: false, reason: "Некорректная награда." };
    }

    const claimed = Array.isArray(character.claimedRewards) ? character.claimedRewards : [];
    if (claimed.includes(id)) {
      return { success: true, alreadyClaimed: true, balance: getBalance() };
    }

    const current = Math.max(0, Math.floor(Number(character.currency) || 0));
    if (current + value > Number.MAX_SAFE_INTEGER) {
      return { success: false, reason: "Слишком большое количество крон." };
    }

    character.currency = current + value;
    character.claimedRewards = [...claimed, id];
    if (!saveCharacter(character)) {
      return { success: false, reason: "Не удалось сохранить награду." };
    }

    renderWallet();
    return { success: true, claimed: true, amount: value, balance: character.currency };
  }

  function getExplorationProgress() {
    const state = readJSON(WORLD_KEY);
    const visited = Array.isArray(state?.visited) ? [...new Set(state.visited)] : [];
    return Math.min(EXPLORATION_TARGET, visited.length);
  }

  function ensureExplorationCard() {
    const panel = document.getElementById("worldPanel");
    if (!panel) return null;

    let card = document.getElementById("explorationRewardCard");
    if (!card) {
      card = document.createElement("div");
      card.id = "explorationRewardCard";
      card.className = "exploration-reward-card";
      card.innerHTML = `
        <div class="exploration-reward-kicker">ЗАДАНИЕ ПУТЕШЕСТВЕННИКА</div>
        <strong>Первые шаги</strong>
        <p>Посети три разных места Средиземья, чтобы получить награду.</p>
        <div class="exploration-reward-progress" id="explorationRewardProgress">Посещено мест: 0 / 3</div>
        <div class="exploration-reward-status" id="explorationRewardStatus">Награда: 10 крон</div>
      `;
      const destinations = panel.querySelector("#meDestinations");
      if (destinations) destinations.insertAdjacentElement("afterend", card);
      else panel.appendChild(card);
    }
    return card;
  }

  function syncExplorationReward() {
    const progress = getExplorationProgress();
    const card = ensureExplorationCard();
    const progressLabel = document.getElementById("explorationRewardProgress");
    const statusLabel = document.getElementById("explorationRewardStatus");

    if (progressLabel) {
      progressLabel.textContent = `Посещено мест: ${progress} / ${EXPLORATION_TARGET}`;
    }

    if (progress >= EXPLORATION_TARGET) {
      const result = claimReward(EXPLORATION_REWARD_ID, EXPLORATION_REWARD);
      if (statusLabel) {
        statusLabel.textContent = result.success
          ? (result.alreadyClaimed ? "Задание выполнено · награда уже получена" : "Выполнено · получено 10 крон")
          : "Задание выполнено · не удалось сохранить награду";
      }
      if (card) card.classList.add("completed");
    } else {
      if (statusLabel) statusLabel.textContent = "Награда: 10 крон";
      if (card) card.classList.remove("completed");
    }
  }

  window.MiddleEarthEconomy = {
    currencyName: CURRENCY_NAME,
    getBalance,
    addCrowns: changeBalance,
    spendCrowns,
    claimReward,
    getCharacter: readCharacter
  };

  // Обновляем кошелёк при открытии экрана персонажа.
  const gameScreen = document.getElementById("gameScreen");
  if (gameScreen) {
    const observer = new MutationObserver(() => {
      renderWallet();
      syncExplorationReward();
    });
    observer.observe(gameScreen, { attributes: true, attributeFilter: ["class"] });
  }

  // Карта создаётся отдельным модулем; следим за появлением её вкладки.
  let pageObserver;
  pageObserver = new MutationObserver(() => {
    if (document.getElementById("worldPanel")) {
      syncExplorationReward();
      pageObserver.disconnect();
    }
  });
  if (document.body) {
    pageObserver.observe(document.body, { childList: true, subtree: true });
    if (document.getElementById("worldPanel")) {
      syncExplorationReward();
      pageObserver.disconnect();
    }
  }

  renderWallet();
  syncExplorationReward();
})();