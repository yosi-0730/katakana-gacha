import { createGame, activeRules, defaultSettings, difficultyWeights } from './game.mjs';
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
  if (Array.isArray(saved?.rules)) settings.rules = rules.filter(rule => saved.rules.includes(rule.id)).map(rule => rule.id);
} catch { $('storage-note').hidden = false; }
game.setDifficulty(settings.difficulty, settings.weights);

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
  $('active-rules').innerHTML = '<div class="chip base"><em aria-hidden="true">×</em>カタカナの言葉は禁止</div>' + activeRules(active).map(item => `<div class="chip added"><em aria-hidden="true">${item.mark}</em>${item.title}${item.count > 1 ? `<strong>× ${item.count}</strong>` : ''}</div>`).join('');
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
$('level-options').innerHTML = levels.map(level => `<div class="weight-row"><label for="weight-${level.id}"><b>Lv${level.id} ${level.title}</b><small>${level.example}</small></label><input id="weight-${level.id}" name="weight" aria-label="レベル${level.id}の重み" type="number" min="0" max="100" step="1" value="${settings.weights[level.id - 1]}"><output id="rate-${level.id}"></output></div>`).join('');
$('rule-options').innerHTML = rules.map(rule => `<label class="option"><input type="checkbox" name="rule" value="${rule.id}" ${settings.rules.includes(rule.id) ? 'checked' : ''}><span><b>${rule.title}</b><small>${rule.detail}</small></span></label>`).join('');
function renderLevelSummary() {
  const weights = difficultyWeights(settings.difficulty, settings.weights);
  const sum = weights.reduce((a, b) => a + b, 0);
  const custom = settings.difficulty === 'custom';
  const names = { all: `全${vocabulary.length}語を混ぜる`, occasional: '難しい語はたまに', custom: '難易度の割合を指定中' };
  $('level-summary').textContent = `${names[settings.difficulty]}　詳細設定 ›`;
  $('difficulty-description').textContent = custom ? '数字は相対的な重みです。合計に合わせて出現率を自動計算します。0にした難易度は出ません。' : settings.difficulty === 'all' ? 'すべてのお題を一枚ずつ混ぜます。語数の多い難易度ほど出やすくなります。' : 'Lv4・5は合わせて5%。身近な言葉を中心に、ときどき難しい言葉が出ます。';
  for (const level of levels) {
    $(`weight-${level.id}`).hidden = !custom;
    $(`rate-${level.id}`).textContent = `${Number((weights[level.id - 1] / sum * 100).toFixed(1))}%`;
  }
}
$('level-summary').addEventListener('click', () => { $('difficulty-details').open = true; $('settings-dialog').showModal(); });
$('difficulty').addEventListener('change', () => {
  settings.difficulty = $('difficulty').value;
  game.setDifficulty(settings.difficulty, settings.weights);
  $('level-note').textContent = '';
  renderLevelSummary();
  saveSettings();
});
$('level-options').addEventListener('change', event => {
  const chosen = [...document.querySelectorAll('[name="weight"]')].map(input => input.value === '' ? NaN : Number(input.value));
  if (!difficultyWeights('custom', chosen)) {
    event.target.value = settings.weights[Number(event.target.id.split('-')[1]) - 1];
    $('level-note').textContent = '0〜100で入力し、一つ以上を0より大きくしてください。';
    return;
  }
  $('level-note').textContent = '';
  settings.weights = chosen;
  game.setDifficulty(settings.difficulty, chosen);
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
