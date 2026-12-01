const spriteIds = ['rap', 'dakuten', 'words', 'silent', 'story', 'question', 'three', 'kanji'];
const illustratedIds = ['complaint', 'sales', 'yesno', 'personify', 'sounds', 'negative', 'haiku', 'mother', 'father', 'teacher', 'onee', 'lecture', 'frustrated', 'child', 'ai', 'skit', 'rakugo', 'timeTraveler', 'horror'];
// Generated sheet rows are uneven; crop above each row's captions.
const illustratedRows = [{ top: 0, height: 250 }, { top: 299, height: 230 }, { top: 581, height: 222 }, { top: 851, height: 222 }, { top: 1124, height: 225 }];

export function ruleArt(item, extraClass = '') {
  const illustratedIndex = illustratedIds.indexOf(item.id);
  if (illustratedIndex >= 0) {
    const x = illustratedIndex % 4 / 3 * 100;
    const { top, height } = illustratedRows[Math.floor(illustratedIndex / 4)];
    const y = top / (1402 - height) * 100;
    return `<span class="rule-art rule-illustration ${extraClass}" style="aspect-ratio:280.5/${height};background-size:400% ${1402 / height * 100}%;background-position:${x}% ${y}%" aria-hidden="true"></span>`;
  }
  const index = spriteIds.indexOf(item.id);
  if (index < 0) return `<span class="rule-art rule-mark ${extraClass}" aria-hidden="true">${item.mark}</span>`;
  let style = `--icon-x:${index % 4 / 3 * 100}%;--icon-y:${Math.floor(index / 4) * 100}%`;
  if (item.id === 'words') style = "background-image:url('./assets/words.svg');background-size:100% 100%";
  if (item.id === 'story') style = "background-image:url('./assets/story-scroll.png');background-size:100% 100%";
  return `<span class="rule-art ${extraClass}" style="${style}" aria-hidden="true"></span>`;
}
