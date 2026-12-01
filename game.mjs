import { rules, vocabulary } from './data.mjs';

export const occasionalWeights = [40, 35, 20, 4, 1];
export const defaultSettings = { chance: 0.1, rulesEnabled: true, sound: false, showLevel: false, difficulty: 'all', enabledLevels: [true, true, true, true, true], weights: [...occasionalWeights], rules: rules.map(rule => rule.id) };

export function ruleChance(settings) {
  return settings.rulesEnabled ? settings.chance : 0;
}

export function difficultyWeights(mode, custom, enabled = defaultSettings.enabledLevels) {
  if (!Array.isArray(enabled) || enabled.length !== 5 || enabled.some(value => typeof value !== 'boolean')) return null;
  let weights;
  if (mode === 'all') weights = [1, 2, 3, 4, 5].map(level => vocabulary.filter(item => item.level === level).length);
  else if (mode === 'occasional') weights = [...occasionalWeights];
  else if (mode === 'custom' && Array.isArray(custom) && custom.length === 5 && custom.every(value => Number.isFinite(value) && value >= 0 && value <= 100)) weights = [...custom];
  else return null;
  weights = weights.map((value, index) => enabled[index] ? value : 0);
  return weights.some(value => value > 0) ? weights : null;
}

export function percentages(weights, total = 100) {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (!sum) return weights.map(() => 0);
  const exact = weights.map(value => value / sum * Math.round(total * 10));
  const ticks = exact.map(Math.floor);
  const order = exact.map((value, index) => ({ index, rest: value - ticks[index] })).sort((a, b) => b.rest - a.rest);
  const missing = Math.round(total * 10) - ticks.reduce((a, b) => a + b, 0);
  for (let i = 0; i < missing; i++) ticks[order[i].index]++;
  return ticks.map(value => value / 10);
}

export function changePercentage(weights, enabled, index, value) {
  if (!Number.isFinite(value) || value < 0 || value > 100 || !enabled[index]) return null;
  const others = enabled.map((active, i) => active && i !== index);
  if (!others.some(Boolean)) return enabled.map(active => active ? 100 : 0);
  const chosen = Math.round(value * 10) / 10;
  let remaining = weights.map((weight, i) => others[i] ? weight : 0);
  if (!remaining.some(weight => weight > 0)) remaining = others.map(active => active ? 1 : 0);
  const result = percentages(remaining, 100 - chosen);
  result[index] = chosen;
  return result;
}

export function eligibleRules(active, enabled = defaultSettings.rules) {
  if (active.length >= 3) return [];
  return rules.filter(rule => enabled.includes(rule.id) && active.every(id =>
    id !== rule.id && id !== 'silent' && rule.id !== 'silent' && !rule.solo && !rules.find(item => item.id === id)?.solo &&
    !([id, rule.id].includes('words') && [id, rule.id].includes('kanji'))
  ));
}

const originalRuleIds = ['rap', 'dakuten', 'words', 'silent', 'story', 'question', 'three', 'kanji'];
export function restoreRuleSelection(selected, known = originalRuleIds) {
  if (!Array.isArray(selected)) return [...defaultSettings.rules];
  if (!selected.length) return [];
  const previous = Array.isArray(known) ? known : originalRuleIds;
  return rules.filter(rule => selected.includes(rule.id) || !previous.includes(rule.id)).map(rule => rule.id);
}

export function createGame(random = Math.random) {
  let bag = [];
  let lastWord;
  let mode = 'all';
  let weights = difficultyWeights(mode);
  let levelBags = new Map();
  const state = { phase: 'ready', round: 1, wordCount: 0, word: null, rule: null, active: [], hidden: false };

  function shuffled(pool) {
      const bag = pool.map(item => item.word);
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
      if (bag.at(-1) === lastWord) [bag[0], bag[bag.length - 1]] = [bag.at(-1), bag[0]];
      return bag;
  }

  function nextWord() {
    if (mode === 'all') {
      if (!bag.length) bag = shuffled(vocabulary.filter(item => weights[item.level - 1] > 0));
      lastWord = bag.pop();
    } else {
      let remaining = random() * weights.reduce((sum, weight) => sum + weight, 0);
      let level = weights.findLastIndex(weight => weight > 0) + 1;
      for (let index = 0; index < weights.length; index++) {
        remaining -= weights[index];
        if (remaining < 0) { level = index + 1; break; }
      }
      if (!levelBags.get(level)?.length) levelBags.set(level, shuffled(vocabulary.filter(item => item.level === level)));
      lastWord = levelBags.get(level).pop();
    }
    state.wordCount++;
    return lastWord;
  }

  return {
    state,
    setDifficulty(nextMode, custom, enabled) {
      const nextWeights = difficultyWeights(nextMode, custom, enabled);
      if (!nextWeights) return false;
      if (nextMode !== mode || nextWeights.join() !== weights.join()) {
        mode = nextMode;
        weights = nextWeights;
        bag = [];
        levelBags = new Map();
      }
      return true;
    },
    draw(chance = defaultSettings.chance, enabled = defaultSettings.rules) {
      if (state.phase === 'word') return false;
      state.hidden = false;
      const available = eligibleRules(state.active, enabled);
      if (available.length && random() < chance) {
        const rule = available[Math.floor(random() * available.length)];
        state.active.push(rule.id);
        state.rule = rule.id;
        state.phase = 'rule';
      } else {
        state.word = nextWord();
        state.rule = null;
        state.phase = 'word';
      }
      return true;
    },
    skip() {
      if (state.phase !== 'word') return false;
      state.word = nextWord();
      state.hidden = false;
      return true;
    },
    toggleHidden() {
      if (state.phase === 'word') state.hidden = !state.hidden;
    },
    pass() {
      if (state.phase === 'ready') return false;
      state.round++;
      state.phase = 'ready';
      state.word = null;
      state.rule = null;
      state.active = [];
      state.hidden = false;
      return true;
    },
  };
}

export function activeRules(active) {
  return [...new Set(active)].flatMap(id => {
    const rule = rules.find(item => item.id === id);
    if (!rule) return [];
    const count = active.filter(id => id === rule.id).length;
    return count ? [{ ...rule, count }] : [];
  });
}
