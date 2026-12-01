import { reviewedAdditions } from './data.mjs';

export const addedWords = new Set(['ラザニア', 'マカロニ', 'バージョン', 'アップデート', 'ミスト', ...reviewedAdditions.map(item => item.word)]);

export function readExcluded(raw, vocabulary) {
  if (raw === null) return new Set();
  const parsed = JSON.parse(raw);
  if (!Array.isArray(parsed) || parsed.some(word => typeof word !== 'string')) throw new Error('Invalid saved review');
  const known = new Set(vocabulary.map(item => item.word));
  return new Set(parsed.filter(word => known.has(word)));
}

export function reviewText(vocabulary, excluded) {
  const removed = vocabulary.filter(item => excluded.has(item.word));
  return ['カタカナ単語ガチャ 単語レビュー', `全${vocabulary.length}語 / 残す${vocabulary.length - removed.length}語 / 外す${removed.length}語`, '', '外したい単語：', removed.length ? removed.map(item => item.word).join('\n') : 'なし', '', '今回追加した単語：', ...vocabulary.filter(item => addedWords.has(item.word)).map(item => `${item.word}（${excluded.has(item.word) ? '外す' : '残す'}）`)].join('\n');
}
