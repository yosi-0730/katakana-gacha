import { createGame, eligibleRules, activeRules, restoreRuleSelection, ruleChance, defaultSettings, difficultyWeights, percentages, changePercentage } from './game.mjs';
import { rules, levels, vocabulary } from './data.mjs';
import { ruleArt } from './rule-art.mjs';

const $ = id => document.getElementById(id);
const ruleLabels = { father: 'お父さん', mother: 'お母さん', child: '小学生に教える' };
const game = createGame();
const settings = { ...defaultSettings };
const storageKey = 'katakana-gacha:settings:v2';
try {
  const saved = JSON.parse(localStorage.getItem(storageKey));
  if ([0.1, 0.2, 0.3, 0.5].includes(saved?.chance)) settings.chance = saved.chance;
  if (typeof saved?.rulesEnabled === 'boolean') settings.rulesEnabled = saved.rulesEnabled;
  else if (saved?.chance === 0 || saved?.rules?.length === 0) settings.rulesEnabled = false;
  if (typeof saved?.showLevel === 'boolean') settings.showLevel = saved.showLevel;
  if (typeof saved?.sound === 'boolean') settings.sound = saved.sound;
  if (saved && difficultyWeights(saved.difficulty, saved.weights)) {
    settings.difficulty = saved.difficulty;
    if (difficultyWeights('custom', saved.weights)) settings.weights = saved.weights;
  }
  if (saved && difficultyWeights(settings.difficulty, settings.weights, saved.enabledLevels)) settings.enabledLevels = saved.enabledLevels ?? [...defaultSettings.enabledLevels];
  settings.rules = restoreRuleSelection(saved?.rules, saved?.knownRules);
} catch { $('storage-note').hidden = false; }
game.setDifficulty(settings.difficulty, settings.weights, settings.enabledLevels);

let audio;
function playTone(rule = false) {
  if (!settings.sound) return;
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    void audio.resume().catch(() => {});
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.connect(gain).connect(audio.destination);
    oscillator.frequency.setValueAtTime(rule ? 420 : 640, audio.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(rule ? 750 : 900, audio.currentTime + .1);
    gain.gain.setValueAtTime(.06, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(.001, audio.currentTime + .16);
    oscillator.start();
    oscillator.stop(audio.currentTime + .17);
  } catch { /* 音が使えない環境でもゲームを続ける。 */ }
}

function render() {
  const { phase, wordCount, word, rule, active, hidden } = game.state;
  const card = $('card');
  card.className = `card card-front ${hidden ? 'covered' : phase}`;
  const faceUp = phase !== 'ready' && !hidden;
  $('card-flipper').classList.toggle('face-up', faceUp);
  card.setAttribute('aria-hidden', String(!faceUp));
  $('back-hint').textContent = hidden ? 'タップでお題を見る' : 'タップしてめくる';
  $('card-tap').setAttribute('aria-label', phase === 'word' ? (hidden ? 'お題を見る' : 'お題を隠す') : phase === 'rule' ? 'もう一枚めくる' : 'カードをめくる');
  if (phase === 'ready') {
    card.innerHTML = '';
  } else if (phase === 'rule') {
    const selected = rules.find(item => item.id === rule);
    card.innerHTML = `<span class="eyebrow">しばり</span><div class="card-content">${ruleArt(selected, 'rule-symbol')}<h1>${selected.title}</h1><p>${selected.detail}</p></div>`;
  } else if (hidden) {
    card.innerHTML = '';
  } else {
    const level = vocabulary.find(item => item.word === word).level;
    card.innerHTML = `<span class="eyebrow">お題${settings.showLevel ? ` · Lv${level}` : ''}</span><div class="card-content"><h1>${word}</h1></div>`;
  }
  $('word-count').textContent = `${wordCount} 語目`;
  const activeKey = active.join(',');
  if (ruleBar.dataset.active !== activeKey) {
    inspectRule(null);
    ruleBar.innerHTML = activeRules(active).map(item => `<button class="rule-icon lit" type="button" aria-label="${item.title}：適用中" aria-expanded="false" aria-controls="rule-detail" data-rule="${item.id}">${ruleArt(item)}<span class="rule-icon-label">${ruleLabels[item.id] || item.title}</span></button>`).join('');
    ruleBar.dataset.active = activeKey;
    ruleBar.scrollLeft = ruleBar.scrollWidth;
  }
  $('rule-dock').hidden = !active.length;
  $('chance-note').textContent = `追加カード ${eligibleRules(active, settings.rules).length ? Math.round(ruleChance(settings) * 100) : 0}%`;
  $('rules-enabled-label').textContent = settings.rulesEnabled ? 'ON' : 'OFF';
  $('primary').innerHTML = phase === 'word' ? '次の人へ <span aria-hidden="true">→</span>' : phase === 'rule' ? 'もう一枚めくる <span aria-hidden="true">↗</span>' : 'カードをめくる <span aria-hidden="true">↗</span>';
  $('secondary').classList.toggle('unavailable', phase !== 'word');
  $('secondary').inert = phase !== 'word';
  $('hide').textContent = hidden ? 'お題を見る' : 'お題を隠す';
  const search = $('search-word');
  if (phase === 'word' && !hidden) {
    search.href = `https://www.google.com/search?q=${encodeURIComponent(`${word} 意味`)}`;
    search.removeAttribute('aria-disabled');
    search.removeAttribute('tabindex');
  } else {
    search.removeAttribute('href');
    search.setAttribute('aria-disabled', 'true');
    search.tabIndex = -1;
  }
}

const ruleBar = $('rule-icons');
let inspectedRule = null;
function inspectRule(id) {
  inspectedRule = id;
  for (const button of ruleBar.querySelectorAll('button')) button.setAttribute('aria-expanded', String(button.dataset.rule === id));
  $('rule-detail').hidden = !id;
  if (id) {
    const item = rules.find(rule => rule.id === id);
    $('rule-detail').innerHTML = `<b>${item.title}</b><p>${item.detail}</p>`;
  }
}
ruleBar.addEventListener('click', event => {
  const button = event.target.closest('[data-rule]');
  if (button) inspectRule(inspectedRule === button.dataset.rule ? null : button.dataset.rule);
});
ruleBar.addEventListener('pointerover', event => {
  const button = event.target.closest('[data-rule]');
  if (event.pointerType === 'mouse' && button) inspectRule(button.dataset.rule);
});
$('rule-dock').addEventListener('pointerleave', event => { if (event.pointerType === 'mouse') inspectRule(null); });
ruleBar.addEventListener('keydown', event => { if (event.key === 'Escape') inspectRule(null); });
document.addEventListener('click', event => { if (!event.target.closest('#rule-dock')) inspectRule(null); });
$('rule-dock').addEventListener('focusout', event => { if (!$('rule-dock').contains(event.relatedTarget)) inspectRule(null); });

let turning = false;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
async function act(action, replaceCard = false, peelCard = false) {
  if (turning) return;
  turning = true;
  $('rule-dock').classList.add('turning');
  $('rule-dock').inert = true;
  inspectRule(null);
  const controls = ['primary', 'card-tap', 'hide', 'skip'];
  for (const id of controls) $(id).disabled = true;
  $('search-word').classList.add('busy');
  let outgoing;
  try {
    if (peelCard && !reducedMotion.matches) {
      const card = $('card');
      outgoing = card.cloneNode(true);
      outgoing.removeAttribute('id');
      outgoing.removeAttribute('aria-live');
      outgoing.setAttribute('aria-hidden', 'true');
      outgoing.inert = true;
      outgoing.className = 'card rule rule-outgoing';
      outgoing.style.padding = getComputedStyle(card).padding;
      $('card-flipper').parentElement.append(outgoing);
    }
    if (replaceCard && $('card-flipper').classList.contains('face-up')) {
      $('card-flipper').classList.remove('face-up');
      await pause(reducedMotion.matches ? 0 : 280);
    }
    action();
    if (document.hidden && game.state.phase === 'word') game.state.hidden = true;
    render();
    if (outgoing) {
      await outgoing.animate([
        { transform: 'rotateY(0deg)', opacity: 1 },
        { transform: 'rotateY(-85deg)', opacity: 1, offset: .85 },
        { transform: 'rotateY(-105deg)', opacity: 0 },
      ], { duration: 340, easing: 'cubic-bezier(.3,.65,.3,1)', fill: 'forwards' }).finished;
    } else if (!peelCard) {
      await pause(reducedMotion.matches ? 100 : 320);
    }
  } finally {
    outgoing?.remove();
    $('rule-dock').classList.remove('turning');
    $('rule-dock').inert = false;
    for (const id of controls) $(id).disabled = false;
    $('search-word').classList.remove('busy');
    turning = false;
  }
}
function primaryAction() { return act(() => {
  if (game.state.phase === 'word') game.pass();
  else { game.draw(ruleChance(settings), settings.rules); playTone(game.state.phase === 'rule'); }
}, false, game.state.phase === 'rule'); }
$('primary').addEventListener('click', primaryAction);
$('skip').addEventListener('click', () => act(() => { game.skip(); playTone(); }, true));
$('hide').addEventListener('click', () => act(() => game.toggleHidden()));
$('card-tap').addEventListener('click', () => game.state.phase === 'word' ? act(() => game.toggleHidden()) : primaryAction());
$('search-word').addEventListener('click', event => { if (turning || !event.currentTarget.hasAttribute('href')) event.preventDefault(); });

for (const name of ['help', 'settings']) {
  const dialog = $(`${name}-dialog`);
  $(name).addEventListener('click', () => dialog.showModal());
  dialog.querySelector('.close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => { if (event.target === dialog && (event.clientX < dialog.getBoundingClientRect().left || event.clientX > dialog.getBoundingClientRect().right || event.clientY < dialog.getBoundingClientRect().top || event.clientY > dialog.getBoundingClientRect().bottom)) dialog.close(); });
}
$('chance').value = String(settings.chance);
$('rules-enabled').checked = settings.rulesEnabled;
$('sound').checked = settings.sound;
$('show-level').checked = settings.showLevel;
$('difficulty').value = settings.difficulty;
$('level-toggles').innerHTML = levels.map(level => `<label class="level-toggle"><span>Lv${level.id}<small>${level.title}</small></span><input id="include-${level.id}" name="include-level" type="checkbox" role="switch"><span id="level-state-${level.id}">ON</span></label>`).join('');
$('level-options').innerHTML = levels.map(level => `<div class="weight-row"><label for="weight-${level.id}"><b>Lv${level.id} ${level.title}</b><small>${level.example}</small></label><input id="weight-${level.id}" name="weight" aria-label="レベル${level.id}の出現率（％）" type="number" inputmode="decimal" min="0" max="100" step="0.1"><span aria-hidden="true">%</span></div>`).join('');
$('rule-options').innerHTML = rules.map(rule => `<label class="option"><input type="checkbox" name="rule" value="${rule.id}" ${settings.rules.includes(rule.id) ? 'checked' : ''}>${ruleArt(rule)}<span><b>${rule.title}</b><small>${rule.detail}</small></span></label>`).join('');
function renderLevelSummary() {
  const weights = difficultyWeights(settings.difficulty, settings.weights, settings.enabledLevels);
  const rates = percentages(weights);
  const count = vocabulary.filter(item => settings.enabledLevels[item.level - 1]).length;
  const names = { all: `${count === vocabulary.length ? '全' : '選択した'}${count}語を混ぜる`, occasional: '難しい語はたまに', custom: '難易度の割合を指定中' };
  $('level-summary').textContent = `${names[settings.difficulty]}　詳細設定 ›`;
  $('difficulty-description').textContent = 'チェックした難易度を含めます。％を変えると、ほかの割合を自動調整して合計100%にします。';
  for (const level of levels) {
    $(`include-${level.id}`).checked = settings.enabledLevels[level.id - 1];
    $(`level-state-${level.id}`).textContent = settings.enabledLevels[level.id - 1] ? 'ON' : 'OFF';
    $(`weight-${level.id}`).disabled = !settings.enabledLevels[level.id - 1];
    $(`weight-${level.id}`).value = rates[level.id - 1];
  }
}
$('level-summary').addEventListener('click', () => { $('settings-dialog').showModal(); });
$('difficulty').addEventListener('change', () => {
  settings.difficulty = $('difficulty').value;
  if (!difficultyWeights(settings.difficulty, settings.weights, settings.enabledLevels)) settings.weights = percentages(settings.enabledLevels.map(active => active ? 1 : 0));
  game.setDifficulty(settings.difficulty, settings.weights, settings.enabledLevels);
  $('level-note').textContent = '';
  renderLevelSummary();
  saveSettings();
});
function changeLevel(event) {
  const index = Number(event.target.id.split('-').at(-1)) - 1;
  if (event.target.name === 'include-level') {
    const enabled = [...settings.enabledLevels];
    enabled[index] = event.target.checked;
    if (!enabled.some(Boolean)) {
      renderLevelSummary();
      $('level-note').textContent = '難易度を一つ以上選んでください。';
      return;
    }
    settings.enabledLevels = enabled;
    if (settings.difficulty === 'custom' && !difficultyWeights('custom', settings.weights, enabled)) {
      settings.weights = percentages(enabled.map(active => active ? 1 : 0));
    }
  } else {
    const current = difficultyWeights(settings.difficulty, settings.weights, settings.enabledLevels);
    const changed = changePercentage(current, settings.enabledLevels, index, event.target.value === '' ? NaN : Number(event.target.value));
    if (!changed) {
      renderLevelSummary();
      $('level-note').textContent = '出現率は0〜100%で入力してください。';
      return;
    }
    settings.weights = changed;
    settings.difficulty = 'custom';
    $('difficulty').value = 'custom';
  }
  $('level-note').textContent = '';
  game.setDifficulty(settings.difficulty, settings.weights, settings.enabledLevels);
  renderLevelSummary();
  saveSettings();
}
$('level-options').addEventListener('change', changeLevel);
$('level-toggles').addEventListener('change', changeLevel);
$('rule-options').addEventListener('change', () => {
  settings.rules = [...document.querySelectorAll('[name="rule"]:checked')].map(input => input.value);
  saveSettings();
});
function saveSettings() {
  settings.chance = Number($('chance').value);
  settings.rulesEnabled = $('rules-enabled').checked;
  settings.sound = $('sound').checked;
  settings.showLevel = $('show-level').checked;
  try { localStorage.setItem(storageKey, JSON.stringify({ ...settings, knownRules: rules.map(rule => rule.id) })); }
  catch { $('storage-note').hidden = false; }
  render();
}
$('chance').addEventListener('change', saveSettings);
$('rules-enabled').addEventListener('change', saveSettings);
$('show-level').addEventListener('change', saveSettings);
$('sound').addEventListener('change', () => { saveSettings(); playTone(); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden && game.state.phase === 'word') { game.state.hidden = true; render(); }
});
render();
renderLevelSummary();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
