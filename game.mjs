import { rules, vocabulary } from './data.mjs';

export const occasionalWeights = [40, 35, 20, 4, 1];
export const defaultSettings = { chance: 0.1, sound: false, difficulty: 'all', weights: [...occasionalWeights], rules: rules.map(rule => rule.id) };

export function difficultyWeights(mode, custom) {
  if (mode === 'all') return [1, 2, 3, 4, 5].map(level => vocabulary.filter(item => item.level === level).length);
  if (mode === 'occasional') return [...occasionalWeights];
  if (mode !== 'custom' || !Array.isArray(custom) || custom.length !== 5 || custom.some(value => !Number.isFinite(value) || value < 0 || value > 100) || !custom.some(value => value > 0)) return null;
  return [...custom];
}

export function createGame(random = Math.random) {
  let bag = [];
  let lastWord;
  let mode = 'all';
  let weights = difficultyWeights(mode);
  let levelBags = new Map();
  const state = { phase: 'ready', round: 1, word: null, rule: null, active: [], hidden: false };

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
      if (!bag.length) bag = shuffled(vocabulary);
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
    return lastWord;
  }

  return {
    state,
    setDifficulty(nextMode, custom) {
      const nextWeights = difficultyWeights(nextMode, custom);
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
      const available = rules.filter(rule => enabled.includes(rule.id));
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
  return rules.flatMap(rule => {
    const count = active.filter(id => id === rule.id).length;
    return count ? [{ ...rule, count }] : [];
  });
}
