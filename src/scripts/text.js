// A text shown by a script, in the page's language: translated pages carry their texts in #script-text.
let texts;
export function t(english, ...values) {
  texts ??= JSON.parse(document.getElementById('script-text')?.textContent || '{}');
  return (texts[english] ?? english).replace(/\{(\d)\}/g, (_, index) => values[index - 1]);
}
export const language = document.documentElement.dataset.language || '';
export const localPath = path => (language ? '/' + language : '') + path;
