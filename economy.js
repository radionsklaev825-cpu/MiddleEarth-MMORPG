(() => {
  "use strict";

  const CHARACTER_KEY = "middleEarthPrototypeCharacter";
  const CURRENCY_NAME = "Кроны";
  const originalSetItem = Storage.prototype.setItem;

  function readCharacter() {
    try {
      const raw = localStorage.getItem(CHARACTER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function saveCharacter(data) {
    try {
      originalSetItem.call(localStorage, CHARACTER_KEY, JSON.stringify(data));
      return true;
    } catch (_) {
      return false;
    }
  }

  // Сохраняем кошелёк при обычном сохранении характеристик из app.js.
  Storage.prototype.setItem = function(key, value) {
    if (key === CHARACTER_KEY) {
      try {
        const next = JSON.parse(value);
        const current = readCharacter();
        if (next && current && next.name === current.name && next.race === current.race) {
          next.currency = Math.max(0, Math.floor(Number(current.currency) || 0));
          value = JSON.stringify(next);
        }
      } catch (_) {}
    }
    return originalSetItem.call(this, key, value);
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
    if (balance) balance.textContent = `${getBalance()} ${getBalance() === 1 ? "крона" : "крон"}`;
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

  window.MiddleEarthEconomy = {
    currencyName: CURRENCY_NAME,
    getBalance,
    addCrowns: changeBalance,
    spendCrowns,
    getCharacter: readCharacter
  };

  // Обновляем кошелёк при открытии экрана персонажа.
  const gameScreen = document.getElementById("gameScreen");
  if (gameScreen) {
    const observer = new MutationObserver(renderWallet);
    observer.observe(gameScreen, { attributes: true, attributeFilter: ["class"] });
  }
  renderWallet();
})();
