const spriteIds = ['rap', 'dakuten', 'words', 'silent', 'story', 'question', 'three', 'kanji'];

export function ruleArt(item, extraClass = '') {
  const index = spriteIds.indexOf(item.id);
  if (index < 0) return `<span class="rule-art rule-mark ${extraClass}" aria-hidden="true">${item.mark}</span>`;
  let style = `--icon-x:${index % 4 / 3 * 100}%;--icon-y:${Math.floor(index / 4) * 100}%`;
  if (item.id === 'words') style = "background-image:url('./assets/words.svg');background-size:100% 100%";
  if (item.id === 'story') style = "background-image:url('./assets/story-scroll.png');background-size:100% 100%";
  return `<span class="rule-art ${extraClass}" style="${style}" aria-hidden="true"></span>`;
}
