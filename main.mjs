import { createGame, activeRules, defaultSettings } from './game.mjs';
import { rules, levels, vocabulary } from './data.mjs';

const $ = id => document.getElementById(id);
const game = createGame();
const settings = { ...defaultSettings };
const storageKey = 'katakana-gacha:settings:v1';
try {
  const saved = JSON.parse(localStorage.getItem(storageKey));
  if ([0, 0.1, 0.2, 0.3, 0.5].includes(saved?.chance)) settings.chance = saved.chance;
  if (typeof saved?.sound === 'boolean') settings.sound = saved.sound;
  if (Array.isArray(saved?.levels)) {
    const valid = [...new Set(saved.levels)].filter(id => levels.some(level => level.id === id));
    if (valid.length) settings.levels = valid;
  }
  if (Array.isArray(saved?.rules)) settings.rules = rules.filter(rule => saved.rules.includes(rule.id)).map(rule => rule.id);
} catch { $('storage-note').hidden = false; }
game.setLevels(settings.levels);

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
$('level-options').innerHTML = levels.map(level => `<label class="option"><input type="checkbox" name="level" value="${level.id}" ${settings.levels.includes(level.id) ? 'checked' : ''}><span><b>Lv${level.id} ${level.title}</b><small>${level.example}</small></span></label>`).join('');
$('rule-options').innerHTML = rules.map(rule => `<label class="option"><input type="checkbox" name="rule" value="${rule.id}" ${settings.rules.includes(rule.id) ? 'checked' : ''}><span><b>${rule.title}</b><small>${rule.detail}</small></span></label>`).join('');
function renderLevelSummary() {
  const count = vocabulary.filter(item => settings.levels.includes(item.level)).length;
  $('level-summary').textContent = `語彙 Lv${settings.levels.join('・')} · ${count}語　変更 ›`;
}
$('level-summary').addEventListener('click', () => $('settings-dialog').showModal());
$('level-options').addEventListener('change', event => {
  const chosen = [...document.querySelectorAll('[name="level"]:checked')].map(input => Number(input.value));
  if (!chosen.length) {
    event.target.checked = true;
    $('level-note').textContent = '語彙レベルは一つ以上選んでください。';
    return;
  }
  $('level-note').textContent = '';
  settings.levels = chosen;
  game.setLevels(chosen);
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
