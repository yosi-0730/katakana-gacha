import { rules, vocabulary } from './data.mjs';

export const defaultSettings = { chance: 0.1, sound: false, levels: [1, 2, 3], rules: rules.map(rule => rule.id) };

export function createGame(random = Math.random) {
  let bag = [];
  let lastWord;
  let selectedLevels = [1, 2, 3, 4, 5];
  const state = { phase: 'ready', round: 1, word: null, rule: null, active: [], hidden: false };

  function nextWord() {
    if (!bag.length) {
      bag = vocabulary.filter(item => selectedLevels.includes(item.level)).map(item => item.word);
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
      if (bag.at(-1) === lastWord) [bag[0], bag[bag.length - 1]] = [bag.at(-1), bag[0]];
    }
    lastWord = bag.pop();
    return lastWord;
  }

  return {
    state,
    setLevels(selection) {
      const valid = [...new Set(selection)].filter(id => [1, 2, 3, 4, 5].includes(id)).sort();
      if (!valid.length) return false;
      if (valid.join() !== selectedLevels.join()) { selectedLevels = valid; bag = []; }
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
