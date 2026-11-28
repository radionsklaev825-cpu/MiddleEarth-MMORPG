(() => {
  "use strict";

  const getAPI = () => window.MiddleEarthProgression;
  const getEconomy = () => window.MiddleEarthEconomy;

  function repairCost(item) {
    const max = Number(item.maxDurability);
    const current = Number(item.durability);
    if (!Number.isFinite(max) || max <= 0 || !Number.isFinite(current)) return 0;
    const missing = Math.max(0, max - current);
    return missing > 0 ? Math.max(1, Math.ceil((missing / max) * 20)) : 0;
  }

  function installRepairAPI() {
    const api = getAPI();
    const economy = getEconomy();
    if (!api || !economy || api.__crownRepairInstalled) return false;

    const originalRepair = api.repairItem;
    if (typeof originalRepair !== "function") return false;

    api.repairItem = function(id) {
      const character = api.getCharacter?.();
      const item = character?.inventory?.find(entry => entry.id === id);
      if (!item) return { success: false, reason: "Предмет не найден." };
      if (item.artifact) return originalRepair.call(api, id);
      if (Number(item.durability) <= 0) {
        return { success: false, reason: "Полностью сломанное снаряжение сможет восстановить только особый кузнец в крупном городе." };
      }

      const max = Number(item.maxDurability);
      const current = Number(item.durability);
      if (!Number.isFinite(max) || max <= 0 || !Number.isFinite(current) || current >= max) {
        return { success: false, reason: "Предмет уже полностью исправен." };
      }

      const cost = repairCost(item);
      if (!cost) return { success: false, reason: "Не удалось рассчитать стоимость ремонта." };

      const payment = economy.spendCrowns(cost);
      if (!payment.success) return payment;

      // Передаём точное количество недостающей прочности, а не стандартные 100 единиц.
      const result = originalRepair.call(api, id, max - current);
      if (!result.success) {
        economy.addCrowns(cost);
        return result;
      }
      return { ...result, cost };
    };

    api.__crownRepairInstalled = true;
    return true;
  }

  function addRepairButtons() {
    const api = getAPI();
    const panel = document.getElementById("inventoryPanel");
    const character = api?.getCharacter?.();
    if (!panel || !character || !Array.isArray(character.inventory)) return;

    panel.querySelectorAll(".inventory-item").forEach(article => {
      if (article.querySelector("[data-crown-repair]")) return;

      const equipButton = article.querySelector("[data-equip]");
      if (!equipButton) return; // Для ремонта сначала нужно снять предмет.
      const id = equipButton.getAttribute("data-equip");
      const item = character.inventory.find(entry => entry.id === id);
      if (!item || item.artifact || Number(item.durability) <= 0) return;

      const cost = repairCost(item);
      if (!cost) return;

      const button = document.createElement("button");
      button.type = "button";
      button.className = "small-action";
      button.dataset.crownRepair = id;
      button.textContent = `Починить · ${cost} крон`;
      equipButton.insertAdjacentElement("afterend", button);
    });
  }

  document.addEventListener("click", event => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const button = target.closest("[data-crown-repair]");
    if (!button) return;

    const api = getAPI();
    const result = api?.repairItem?.(button.dataset.crownRepair);
    if (!result) return;

    if (!result.success) {
      window.alert(result.reason || "Не удалось выполнить ремонт.");
    } else {
      window.alert(`Ремонт завершён. Потрачено: ${result.cost} крон.`);
    }
    addRepairButtons();
  });

  const observer = new MutationObserver(() => {
    installRepairAPI();
    addRepairButtons();
  });

  function start() {
    installRepairAPI();
    const panel = document.getElementById("inventoryPanel");
    if (panel) observer.observe(panel, { childList: true, subtree: true });
    addRepairButtons();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once: true });
  } else {
    start();
  }
})();
