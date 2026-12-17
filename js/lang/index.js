import bm from './bm.js';
import en from './en.js';

const LANGS = { bm, en };
let current = 'bm';
const listeners = new Set();

export function setLang(code) {
  if (!LANGS[code]) code = 'bm';
  current = code;
  document.documentElement.lang = code === 'bm' ? 'ms' : 'en';
  listeners.forEach((fn) => fn(code));
}
export const getLang = () => current;
export const onLangChange = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

/** t('key') or t('key', a, b) for function entries. Falls back to BM, then the key. */
export function t(key, ...args) {
  let v = LANGS[current][key];
  if (v === undefined) v = bm[key];
  if (v === undefined) return key;
  return typeof v === 'function' ? v(...args) : v;
}

/** Fill every [data-t] element under root with its text. */
export function applyLang(root = document) {
  root.querySelectorAll('[data-t]').forEach((el) => { el.textContent = t(el.dataset.t); });
}
