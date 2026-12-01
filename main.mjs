import { createGame, activeRules, defaultSettings, difficultyWeights, percentages, changePercentage } from './game.mjs';
import { rules, levels, vocabulary } from './data.mjs';

const $ = id => document.getElementById(id);
const game = createGame();
const settings = { ...defaultSettings };
const storageKey = 'katakana-gacha:settings:v2';
try {
  const saved = JSON.parse(localStorage.getItem(storageKey));
  if ([0, 0.1, 0.2, 0.3, 0.5].includes(saved?.chance)) settings.chance = saved.chance;
  if (typeof saved?.sound === 'boolean') settings.sound = saved.sound;
  if (saved && difficultyWeights(saved.difficulty, saved.weights)) {
    settings.difficulty = saved.difficulty;
    if (difficultyWeights('custom', saved.weights)) settings.weights = saved.weights;
  }
  if (saved && difficultyWeights(settings.difficulty, settings.weights, saved.enabledLevels)) settings.enabledLevels = saved.enabledLevels ?? [...defaultSettings.enabledLevels];
  if (Array.isArray(saved?.rules)) settings.rules = rules.filter(rule => saved.rules.includes(rule.id)).map(rule => rule.id);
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

function render(animate = false) {
  const { phase, round, word, rule, active, hidden } = game.state;
  const card = $('card');
  card.className = `card ${hidden ? 'covered' : phase}`;
  if (phase === 'ready') {
    card.innerHTML = `<span class="eyebrow">ことばの、お題くじ。</span><h1>それ、<br><span class="speech">なんて言う？</span></h1><div class="seal">引く。伝える。次の人へ。</div>`;
  } else if (phase === 'rule') {
    const selected = rules.find(item => item.id === rule);
    card.innerHTML = `<span class="eyebrow">追加ルール！</span><div><div class="rule-symbol" aria-hidden="true">${selected.mark}</div><h1>${selected.title}</h1><p>${selected.detail}</p></div><div class="seal">このしばりを付けて、もう一枚。</div>`;
  } else if (hidden) {
    card.innerHTML = '<span class="eyebrow">お題を隠しています</span><h1>ひみつ。</h1><div class="seal">説明を続けてね。</div>';
  } else {
    card.innerHTML = `<span class="eyebrow">このことば、どう伝える？</span><h1>${word}</h1><div class="seal">答える人には見せないでね。</div>`;
  }
  $('round').textContent = `${round} 人目`;
  $('rule-count').textContent = active.length ? `追加 ${active.length} 枚` : '';
  $('active-rules').innerHTML = active.length ? activeRules(active).map(item => `<div class="chip added"><em aria-hidden="true">${item.mark}</em>${item.title}${item.count > 1 ? `<strong>× ${item.count}</strong>` : ''}</div>`).join('') : '<span class="no-rules">なし</span>';
  const silentConflict = active.includes('silent') && active.some(id => !['silent', 'hand'].includes(id));
  $('conflict').hidden = !silentConflict;
  $('conflict').textContent = active.includes('rap') ? '声は出さず、拍子に乗った身振りで。発話のしばりはお休み。' : '声は出さず、身振りで。発話のしばりはお休み。';
  $('primary').innerHTML = phase === 'word' ? '次の人へ <span aria-hidden="true">→</span>' : phase === 'rule' ? 'もう一枚引く <span aria-hidden="true">↗</span>' : 'カードを引く <span aria-hidden="true">↗</span>';
  $('secondary').hidden = phase !== 'word';
  $('hide').textContent = hidden ? 'お題を見る' : 'お題を隠す';
  $('hint').textContent = phase === 'word' ? '当たったら、画面を伏せて次の人へ。' : phase === 'rule' ? 'しばりは重なる。どこまでいける？' : round === 1 ? '説明する人だけ、画面を見てね。' : 'しばりを解除しました。スマホを次の人へ。';
  if (animate) {
    card.classList.remove('pop');
    void card.offsetWidth;
    card.classList.add('pop');
  }
}

// タップの連打で、表示したばかりのお題が消えるのを防ぐ。
let lockedUntil = 0;
function act(action) {
  if (performance.now() < lockedUntil) return;
  lockedUntil = performance.now() + 350;
  action();
}
$('primary').addEventListener('click', () => act(() => {
  if (game.state.phase === 'word') game.pass();
  else { game.draw(settings.chance, settings.rules); playTone(game.state.phase === 'rule'); }
  render(true);
}));
$('skip').addEventListener('click', () => act(() => { game.skip(); playTone(); render(true); }));
$('hide').addEventListener('click', () => { game.toggleHidden(); render(); });

for (const name of ['help', 'settings']) {
  const dialog = $(`${name}-dialog`);
  $(name).addEventListener('click', () => dialog.showModal());
  dialog.querySelector('.close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => { if (event.target === dialog && (event.clientX < dialog.getBoundingClientRect().left || event.clientX > dialog.getBoundingClientRect().right || event.clientY < dialog.getBoundingClientRect().top || event.clientY > dialog.getBoundingClientRect().bottom)) dialog.close(); });
}
$('chance').value = String(settings.chance);
$('sound').checked = settings.sound;
$('difficulty').value = settings.difficulty;
$('level-options').innerHTML = levels.map(level => `<div class="weight-row"><input id="include-${level.id}" name="include-level" type="checkbox" aria-label="レベル${level.id}を含める"><label for="include-${level.id}"><b>Lv${level.id} ${level.title}</b><small>${level.example}</small></label><input id="weight-${level.id}" name="weight" aria-label="レベル${level.id}の出現率（％）" type="number" inputmode="decimal" min="0" max="100" step="0.1"><span aria-hidden="true">%</span></div>`).join('');
$('rule-options').innerHTML = rules.map(rule => `<label class="option"><input type="checkbox" name="rule" value="${rule.id}" ${settings.rules.includes(rule.id) ? 'checked' : ''}><span><b>${rule.title}</b><small>${rule.detail}</small></span></label>`).join('');
function renderLevelSummary() {
  const weights = difficultyWeights(settings.difficulty, settings.weights, settings.enabledLevels);
  const rates = percentages(weights);
  const count = vocabulary.filter(item => settings.enabledLevels[item.level - 1]).length;
  const names = { all: `${count === vocabulary.length ? '全' : '選択した'}${count}語を混ぜる`, occasional: '難しい語はたまに', custom: '難易度の割合を指定中' };
  $('level-summary').textContent = `${names[settings.difficulty]}　詳細設定 ›`;
  $('difficulty-description').textContent = 'チェックした難易度を含めます。％を変えると、ほかの割合を自動調整して合計100%にします。';
  for (const level of levels) {
    $(`include-${level.id}`).checked = settings.enabledLevels[level.id - 1];
    $(`weight-${level.id}`).disabled = !settings.enabledLevels[level.id - 1];
    $(`weight-${level.id}`).value = rates[level.id - 1];
  }
}
$('level-summary').addEventListener('click', () => { $('difficulty-details').open = true; $('settings-dialog').showModal(); });
$('difficulty').addEventListener('change', () => {
  settings.difficulty = $('difficulty').value;
  if (!difficultyWeights(settings.difficulty, settings.weights, settings.enabledLevels)) settings.weights = percentages(settings.enabledLevels.map(active => active ? 1 : 0));
  game.setDifficulty(settings.difficulty, settings.weights, settings.enabledLevels);
  $('level-note').textContent = '';
  renderLevelSummary();
  saveSettings();
});
$('level-options').addEventListener('change', event => {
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
});
$('rule-options').addEventListener('change', () => {
  settings.rules = [...document.querySelectorAll('[name="rule"]:checked')].map(input => input.value);
  saveSettings();
});
function saveSettings() {
  settings.chance = Number($('chance').value);
  settings.sound = $('sound').checked;
  try { localStorage.setItem(storageKey, JSON.stringify(settings)); }
  catch { $('storage-note').hidden = false; }
}
$('chance').addEventListener('change', saveSettings);
$('sound').addEventListener('change', () => { saveSettings(); playTone(); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden && game.state.phase === 'word') { game.state.hidden = true; render(); }
});
render();
renderLevelSummary();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
