(() => {
  const tg = window.Telegram?.WebApp;
  if (tg) {
    tg.ready();
    tg.expand();
    document.documentElement.style.setProperty('--tg-bg', tg.themeParams?.bg_color || '#11100e');
  }
  const $ = (id) => document.getElementById(id);
  const home = $('homeScreen'), creation = $('creationScreen'), result = $('resultScreen');
  let race = '', weapon = '';
  const show = (screen) => [home, creation, result].forEach(s => s.classList.toggle('hidden', s !== screen));
  $('startButton').addEventListener('click', () => show(creation));
  $('backButton').addEventListener('click', () => show(home));
  $('returnButton').addEventListener('click', () => { reset(); show(home); });
  document.querySelectorAll('.race-card').forEach(card => card.addEventListener('click', () => {
    document.querySelectorAll('.race-card').forEach(x => x.classList.remove('selected'));
    card.classList.add('selected'); race = card.dataset.race; update();
  }));
  document.querySelectorAll('.weapon-card').forEach(card => card.addEventListener('click', () => {
    document.querySelectorAll('.weapon-card').forEach(x => x.classList.remove('selected'));
    card.classList.add('selected'); weapon = card.dataset.weapon; update();
  }));
  $('characterName').addEventListener('input', update);
  function update() {
    const name = $('characterName').value.trim();
    $('selectionSummary').textContent = `Народ: ${race || 'не выбран'} · Оружие: ${weapon || 'не выбрано'} · Имя: ${name || 'не указано'}`;
    $('confirmButton').disabled = !(race && weapon && name.length >= 2);
  }
  $('confirmButton').addEventListener('click', () => {
    const name = $('characterName').value.trim();
    $('resultTitle').textContent = `Путь ${name} начинается`;
    $('resultText').textContent = `Ты — ${race.toLowerCase()}. Твой начальный выбор: ${weapon.toLowerCase()}. Впереди — земли Средиземья и решения, которые определят твою историю.`;
    show(result);
    if (tg?.HapticFeedback) tg.HapticFeedback.notificationOccurred('success');
  });
  function reset() {
    race = ''; weapon = ''; $('characterName').value = '';
    document.querySelectorAll('.selected').forEach(x => x.classList.remove('selected'));
    update();
  }
})();
