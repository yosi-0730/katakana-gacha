import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, activeRules, defaultSettings, difficultyWeights } from './game.mjs';
import { words, vocabulary, rules } from './data.mjs';

test('追加カードが重なり、お題を変えても維持し、次の人で全解除する', () => {
  const values = [0, 0, 0, .12, 0, 0];
  const game = createGame(() => values.shift() ?? .9);
  game.draw(.3); game.draw(.3); game.draw(.3);
  assert.deepEqual(game.state.active, ['rap', 'dakuten', 'rap']);
  assert.equal(activeRules(game.state.active)[0].count, 2);
  game.draw(0);
  assert.equal(game.state.phase, 'word');
  const original = game.state.word;
  assert.equal(game.draw(0), false);
  game.toggleHidden();
  assert.equal(game.state.hidden, true);
  game.skip();
  assert.notEqual(game.state.word, original);
  assert.equal(game.state.hidden, false);
  assert.equal(game.state.active.length, 3);
  game.pass();
  assert.deepEqual(game.state, { phase: 'ready', round: 2, word: null, rule: null, active: [], hidden: false });
});

test('初期確率は10%で、境界未満だけが追加カードになる', () => {
  assert.equal(defaultSettings.chance, .1);
  const below = createGame(() => .09999);
  below.draw();
  assert.equal(below.state.phase, 'rule');
  const boundary = createGame(() => .1);
  boundary.draw();
  assert.equal(boundary.state.phase, 'word');
});

test('選択したルールだけが出て、全解除ならお題になる', () => {
  const game = createGame(() => 0);
  game.draw(1, ['kanji']);
  assert.deepEqual(game.state.active, ['kanji']);
  game.draw(1, []);
  assert.equal(game.state.phase, 'word');
  assert.deepEqual(game.state.active, ['kanji']);
  assert.equal(rules.length, 9);
});

test('選んだ語彙だけを一巡し、途中変更でもしばりを保つ', () => {
  const game = createGame(() => .5);
  game.setDifficulty('custom', [0, 0, 0, 100, 0]);
  game.draw(1, ['hand']);
  game.draw(0);
  const expected = vocabulary.filter(item => item.level === 4).map(item => item.word);
  const seen = [];
  for (let i = 0; i < expected.length; i++) { seen.push(game.state.word); game.skip(); }
  assert.deepEqual(new Set(seen), new Set(expected));
  assert.equal(game.setDifficulty('custom', [0, 0, 0, 0, 0]), false);
  const previous = game.state.word;
  game.setDifficulty('custom', [100, 0, 0, 0, 0]);
  assert.equal(game.state.word, previous);
  game.skip();
  assert.equal(vocabulary.find(item => item.word === game.state.word).level, 1);
  assert.deepEqual(game.state.active, ['hand']);
});

test('全語彙が初期設定で、不正な割合を受け付けない', () => {
  assert.equal(defaultSettings.difficulty, 'all');
  assert.equal(difficultyWeights('all').reduce((a, b) => a + b, 0), words.length);
  for (const invalid of [[], [1, 2], [0, 0, 0, 0, 0], [-1, 2, 3, 4, 5], [NaN, 1, 1, 1, 1], [Infinity, 0, 0, 0, 1]]) assert.equal(difficultyWeights('custom', invalid), null);
  assert.equal(difficultyWeights('unknown'), null);
});

test('難しい語はたまにの割合を、山札が繰り返しても維持する', () => {
  let seed = 7781;
  const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const game = createGame(random);
  game.setDifficulty('occasional');
  game.draw(0);
  const counts = [0, 0, 0, 0, 0];
  const levelByWord = new Map(vocabulary.map(item => [item.word, item.level]));
  let previous;
  for (let i = 0; i < 20000; i++) {
    assert.notEqual(game.state.word, previous);
    counts[levelByWord.get(game.state.word) - 1]++;
    previous = game.state.word;
    game.skip();
  }
  for (let i = 0; i < 5; i++) assert.ok(Math.abs(counts[i] / 20000 - [.4, .35, .2, .04, .01][i]) < .012);
});

test('一巡までお題が重複せず、次の山札の先頭も連続しない', () => {
  const game = createGame(() => .5);
  const seen = [];
  game.draw(0);
  for (let i = 0; i < words.length; i++) { seen.push(game.state.word); if (i < words.length - 1) game.skip(); }
  assert.equal(new Set(seen).size, words.length);
  game.skip();
  assert.notEqual(game.state.word, seen.at(-1));
  assert.ok(words.includes(game.state.word));
});

test('お題がない間は隠す・変更・余分な引き継ぎを受け付けない', () => {
  const game = createGame(() => 0);
  assert.equal(game.pass(), false);
  assert.equal(game.skip(), false);
  game.toggleHidden();
  assert.equal(game.state.hidden, false);
  game.draw(0);
  assert.equal(game.state.phase, 'word');
});

test('全お題が固有でカタカナ語として表示できる', () => {
  assert.equal(new Set(words).size, words.length);
  assert.ok(words.length >= 200);
  for (const word of words) assert.match(word, /^[ァ-ヶー]+$/u);
  for (const excluded of ['アマゾン', 'インスタグラム', 'ツイッター', 'フェイスブック', 'ユーチューブ', 'ネットフリックス']) assert.ok(!words.includes(excluded));
  for (const included of ['マーガリン', 'カウンセリング', 'ホットドッグ', 'データベース', 'ドラゴン']) assert.ok(words.includes(included));
});
