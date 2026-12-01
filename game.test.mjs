import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, activeRules, restoreRuleSelection, ruleChance, eligibleRules, defaultSettings, difficultyWeights, percentages, changePercentage } from './game.mjs';
import { words, vocabulary, rules } from './data.mjs';

test('追加ルールをOFFにしても選択と出現率を保ち、ONで戻せる', () => {
  const settings = { ...defaultSettings, chance: .5, rules: ['horror'], rulesEnabled: false };
  const game = createGame(() => 0);
  game.draw(ruleChance(settings), settings.rules);
  assert.equal(game.state.phase, 'word');
  assert.equal(settings.chance, .5);
  assert.deepEqual(settings.rules, ['horror']);
  settings.rulesEnabled = true;
  game.pass();
  game.draw(ruleChance(settings), settings.rules);
  assert.equal(game.state.rule, 'horror');
});

test('新しいしばりを抽選でき、単独のしばりは両順序で重ならない', () => {
  for (const rule of rules) {
    const game = createGame(() => 0);
    game.draw(1, [rule.id]);
    assert.equal(game.state.rule, rule.id);
    game.draw(0);
    game.skip();
    assert.deepEqual(game.state.active, [rule.id]);
  }
  for (const solo of ['sounds', 'yesno']) for (const rule of rules) {
    assert.ok(!eligibleRules([solo]).some(item => item.id === rule.id));
    assert.ok(!eligibleRules([rule.id]).some(item => item.id === solo));
  }
});

test('表示するしばりは引いた順で、次の人では空になる', () => {
  const game = createGame(() => 0);
  for (const id of ['horror', 'mother', 'skit']) game.draw(1, [id]);
  assert.deepEqual(activeRules(game.state.active).map(rule => rule.id), ['horror', 'mother', 'skit']);
  game.pass();
  assert.deepEqual(activeRules(game.state.active), []);
});

test('旧設定の除外と全解除を保ち、新規しばりを追加する', () => {
  assert.deepEqual(restoreRuleSelection(undefined), defaultSettings.rules);
  assert.deepEqual(restoreRuleSelection([]), []);
  const restored = restoreRuleSelection(['rap']);
  assert.ok(restored.includes('rap'));
  assert.ok(restored.includes('horror'));
  assert.ok(!restored.includes('kanji'));
  assert.deepEqual(restoreRuleSelection(['rap'], defaultSettings.rules), ['rap']);
});

test('追加カードが重なり、お題を変えても維持し、次の人で全解除する', () => {
  const values = [0, 0, 0, .12, 0, 0];
  const game = createGame(() => values.shift() ?? .9);
  const enabled = ['rap', 'dakuten', 'words'];
  game.draw(.3, enabled); game.draw(.3, enabled); game.draw(.3, enabled);
  assert.deepEqual(game.state.active, ['rap', 'dakuten', 'words']);
  assert.equal(activeRules(game.state.active)[0].count, 1);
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
  assert.deepEqual(game.state, { phase: 'ready', round: 2, wordCount: 2, word: null, rule: null, active: [], hidden: false });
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
  assert.equal(new Set(rules.map(rule => rule.id)).size, rules.length);
});

test('選んだ語彙だけを一巡し、途中変更でもしばりを保つ', () => {
  const game = createGame(() => .5);
  game.setDifficulty('custom', [0, 0, 0, 100, 0]);
  game.draw(1, ['dakuten']);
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
  assert.deepEqual(game.state.active, ['dakuten']);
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

test('チェックを外した難易度は均等・割合指定のどちらでも出ない', () => {
  const enabled = [true, false, true, false, false];
  for (const mode of ['all', 'occasional', 'custom']) {
    const game = createGame(() => .65);
    assert.equal(game.setDifficulty(mode, [20, 20, 20, 20, 20], enabled), true);
    game.draw(0);
    const lookup = new Map(vocabulary.map(item => [item.word, item.level]));
    for (let i = 0; i < 600; i++) {
      assert.ok(enabled[lookup.get(game.state.word) - 1]);
      game.skip();
    }
    assert.equal(game.setDifficulty(mode, [20, 20, 20, 20, 20], [false, false, false, false, false]), false);
  }
});

test('％変更は指定値を保持し、チェック済みだけで合計100%にする', () => {
  const enabled = [true, true, true, false, false];
  const result = changePercentage([40, 35, 20, 4, 1], enabled, 2, 5);
  assert.equal(result[2], 5);
  assert.deepEqual(result.slice(3), [0, 0]);
  assert.equal(Math.round(result.reduce((a, b) => a + b) * 10), 1000);
  assert.deepEqual(changePercentage([100, 0, 0, 0, 0], enabled, 0, 50), [50, 25, 25, 0, 0]);
  assert.deepEqual(changePercentage([0, 0, 0, 0, 1], [false, false, false, false, true], 4, 20), [0, 0, 0, 0, 100]);
  assert.equal(changePercentage([20, 20, 20, 20, 20], enabled, 0, 101), null);
  assert.equal(changePercentage([20, 20, 20, 20, 20], enabled, 4, 5), null);
  assert.deepEqual(percentages([1, 1, 1, 0, 0]), [33.4, 33.3, 33.3, 0, 0]);
  assert.equal(percentages([1, 1, 1, 0, 0]).reduce((sum, value) => sum + Math.round(value * 10), 0), 1000);
});

test('しばりは3個までで、確率100%でも4枚目はお題になり、次の人で再び引ける', () => {
  const game = createGame(() => 0);
  const enabled = ['rap', 'dakuten', 'question', 'three'];
  for (let i = 0; i < 3; i++) { game.draw(1, enabled); assert.equal(game.state.phase, 'rule'); }
  const active = [...game.state.active];
  assert.equal(active.length, 3);
  assert.deepEqual(eligibleRules(active, enabled), []);
  game.draw(1, enabled);
  assert.equal(game.state.phase, 'word');
  assert.deepEqual(game.state.active, active);
  game.skip();
  assert.deepEqual(game.state.active, active);
  game.pass();
  game.draw(1, enabled);
  assert.equal(game.state.phase, 'rule');
  assert.equal(game.state.active.length, 1);
});

test('候補がある抽選では、追加カード直後も約10%になる', t => {
  let seed = 35019;
  const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const game = createGame(random);
  let count = 0, afterRule = 0, repeatedRule = 0, previousRule = false;
  for (let i = 0; i < 100000; i++) {
    const eligible = eligibleRules(game.state.active).length > 0;
    game.draw();
    const isRule = game.state.phase === 'rule';
    if (isRule) count++;
    if (previousRule && eligible) { afterRule++; if (isRule) repeatedRule++; }
    previousRule = isRule;
    if (!isRule) game.pass();
  }
  assert.ok(Math.abs(count / 100000 - .1) < .005);
  assert.ok(Math.abs(repeatedRule / afterRule - .1) < .015);
  t.diagnostic(`全体 ${(count / 1000).toFixed(2)}%、追加カード直後 ${(repeatedRule / afterRule * 100).toFixed(2)}%`);
});

test('無言・重複・単語だけと漢字だけは、引く順序に関係なく重ならない', () => {
  const pairs = rules.map(rule => [rule.id, rule.id]);
  for (const rule of rules) if (rule.id !== 'silent') pairs.push(['silent', rule.id]);
  pairs.push(['words', 'kanji']);
  for (const pair of pairs) for (const [first, second] of [pair, [...pair].reverse()]) {
    const game = createGame(() => 0);
    game.draw(1, [first]);
    game.draw(1, [second]);
    assert.equal(game.state.phase, 'word', `${first} + ${second}`);
    assert.deepEqual(game.state.active, [first]);
    game.pass();
    game.draw(1, [second]);
    assert.deepEqual(game.state.active, [second]);
  }
  assert.ok(!rules.some(rule => rule.id === 'hand'));
});

test('有効なしばりは重なり、候補が尽きたら必ずお題を引く', () => {
  const game = createGame(() => 0);
  for (const id of ['rap', 'kanji']) game.draw(1, [id]);
  assert.deepEqual(game.state.active, ['rap', 'kanji']);
  game.draw(1, ['rap', 'kanji', 'words', 'silent']);
  assert.equal(game.state.phase, 'word');
});

test('お題だけを数え、しばりや次の人では語数を増やさない', () => {
  const game = createGame(() => 0);
  assert.equal(game.state.wordCount, 0);
  game.draw(1, ['rap']);
  assert.equal(game.state.wordCount, 0);
  game.draw(0);
  assert.equal(game.state.wordCount, 1);
  game.toggleHidden();
  assert.equal(game.state.wordCount, 1);
  game.skip();
  assert.equal(game.state.wordCount, 2);
  game.pass();
  assert.equal(game.state.wordCount, 2);
  game.draw(0);
  assert.equal(game.state.wordCount, 3);
  assert.equal(defaultSettings.showLevel, false);
});
