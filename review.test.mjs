import test from 'node:test';
import assert from 'node:assert/strict';
import { vocabulary } from './data.mjs';
import { readExcluded, reviewText, addedWords } from './review-state.mjs';

test('review defaults to keeping every word and restores exclusions by word', () => {
  assert.equal(readExcluded(null, vocabulary).size, 0);
  assert.deepEqual([...readExcluded('["バナナ","バナナ","存在しない単語"]', vocabulary)], ['バナナ']);
  assert.throws(() => readExcluded('{}', vocabulary));
});
test('export includes all exclusions regardless of the displayed filter', () => {
  const excluded = new Set(['バナナ', 'ラザニア']);
  const result = reviewText(vocabulary, excluded);
  assert.match(result, /外す2語/);
  assert.match(result, /ラザニア（外す）/);
  assert.match(result, /マカロニ（残す）/);
  assert.match(result, /バナナ/);
  assert.deepEqual(readExcluded(JSON.stringify([...excluded]), vocabulary), excluded);
});
test('the four requested additions occur once each', () => {
  for (const word of addedWords) assert.equal(vocabulary.filter(item => item.word === word).length, 1);
  assert.equal(vocabulary.length, 531);
});
