import { vocabulary, levels } from './data.mjs';
import { addedWords, readExcluded, reviewText } from './review-state.mjs';

const key = 'katakana-gacha-word-review-v1';
const $ = selector => document.querySelector(selector);
let excluded = new Set();
try { excluded = readExcluded(localStorage.getItem(key), vocabulary); }
catch { $('#save-status').textContent = '保存済みの結果を読めませんでした。結果はファイルにも保存してください。'; }

for (const level of levels) $('#level').add(new Option(level.title, level.id));

function updateSummary() {
  $('#counts').textContent = `残す ${vocabulary.length - excluded.size}語 / 外す ${excluded.size}語`;
  $('#result').value = reviewText(vocabulary, excluded);
}

function render() {
  const query = $('#search').value.trim().normalize('NFKC').toLocaleLowerCase();
  const levelFilter = $('#level').value;
  const stateFilter = $('#filter').value;
  const fragment = document.createDocumentFragment();
  let visible = 0;
  for (const level of levels) {
    if (levelFilter !== 'all' && Number(levelFilter) !== level.id) continue;
    const items = vocabulary.filter(item => item.level === level.id && item.word.normalize('NFKC').toLocaleLowerCase().includes(query)
      && (stateFilter !== 'excluded' || excluded.has(item.word))
      && (stateFilter !== 'kept' || !excluded.has(item.word))
      && (stateFilter !== 'added' || addedWords.has(item.word)));
    if (!items.length) continue;
    visible += items.length;
    const section = document.createElement('section');
    const heading = document.createElement('h2');
    heading.textContent = level.title;
    const count = document.createElement('span');
    count.textContent = `${items.length}語`;
    heading.append(count);
    const grid = document.createElement('div');
    grid.className = 'word-grid';
    for (const item of items) {
      const label = document.createElement('label');
      label.className = 'word';
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.checked = !excluded.has(item.word);
      input.dataset.word = item.word;
      const text = document.createElement('span');
      text.className = 'word-text';
      text.textContent = item.word;
      label.append(input, text);
      if (addedWords.has(item.word)) {
        const badge = document.createElement('span');
        badge.className = 'badge';
        badge.textContent = '今回追加';
        label.append(badge);
      }
      grid.append(label);
    }
    section.append(heading, grid);
    fragment.append(section);
  }
  $('#words').replaceChildren(fragment);
  $('#empty').hidden = visible > 0;
  updateSummary();
}

$('#words').addEventListener('change', event => {
  const input = event.target;
  if (!input.matches('input[data-word]')) return;
  if (input.checked) excluded.delete(input.dataset.word);
  else excluded.add(input.dataset.word);
  try {
    localStorage.setItem(key, JSON.stringify([...excluded]));
    $('#save-status').textContent = 'この端末に保存済み';
  } catch { $('#save-status').textContent = '端末に保存できません。結果をコピーかファイル保存してください。'; }
  updateSummary();
  $('#export-status').textContent = '';
  // Keep the current row in place so a review click cannot shift the next target.
});
$('#search').addEventListener('input', render);
$('#level').addEventListener('change', render);
$('#filter').addEventListener('change', render);
$('#copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(reviewText(vocabulary, excluded));
    $('#export-status').textContent = 'コピーしました。チャットに貼り付けてください。';
  } catch {
    $('details').open = true;
    $('#result').focus();
    $('#result').select();
    $('#export-status').textContent = '自動コピーできませんでした。選択されたテキストをコピーしてください。';
  }
});
$('#download').addEventListener('click', () => {
  const url = URL.createObjectURL(new Blob([reviewText(vocabulary, excluded)], { type: 'text/plain;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'katakana-gacha-review.txt';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  $('#export-status').textContent = 'レビュー結果のファイル保存を開始しました。';
});
render();
