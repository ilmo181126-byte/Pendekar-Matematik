// Tiny DOM helpers: screens, modals, chips, button sounds.
export const $ = (sel, root = document) => root.querySelector(sel);
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let clickSound = null;
export function setClickSound(fn) { clickSound = fn; }

/** Replace the active screen. Returns the new screen element. */
export function showScreen(html, cls = '') {
  const root = document.getElementById('screens');
  root.innerHTML = '';
  if (html === null) return null;
  const el = document.createElement('div');
  el.className = 'screen ' + cls;
  el.innerHTML = html;
  root.appendChild(el);
  wireClicks(el);
  return el;
}
export function clearScreen() { document.getElementById('screens').innerHTML = ''; }

export function wireClicks(el) {
  el.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => clickSound && clickSound()));
}

/** Modal with buttons [{label, cls, value}]. Resolves with the chosen value. */
export function modal(title, bodyHtml, buttons = [{ label: 'OK', value: true }], { dismiss = null } = {}) {
  return new Promise((resolve) => {
    const root = document.getElementById('modal-root');
    const wrap = document.createElement('div');
    wrap.className = 'modal-wrap';
    wrap.innerHTML = `<div class="modal glass"><h2>${esc(title)}</h2><div class="m-body">${bodyHtml}</div><div class="m-btns"></div></div>`;
    const bt = wrap.querySelector('.m-btns');
    const close = (v) => { wrap.remove(); resolve(v); };
    for (const b of buttons) {
      const e = document.createElement('button');
      e.className = 'btn ' + (b.cls || '');
      e.textContent = b.label;
      e.addEventListener('click', () => { clickSound && clickSound(); close(b.value); });
      bt.appendChild(e);
    }
    if (dismiss !== null) wrap.addEventListener('pointerdown', (e) => { if (e.target === wrap) close(dismiss); });
    root.appendChild(wrap);
    wrap.close = close;
  });
}
export function closeModals() { document.getElementById('modal-root').innerHTML = ''; }

/** Chip group: options [{value, label, extra}] → html. */
export function chips(name, options, selected, extraCls = '') {
  return `<div class="chips ${extraCls}" data-group="${name}">${options.map((o) => `<button type="button" class="chip ${o.value === selected ? 'sel' : ''}" data-value="${esc(o.value)}" ${o.style ? `style="${o.style}"` : ''}>${o.extra || ''}${esc(o.label)}</button>`).join('')}</div>`;
}
/** Wire chip groups under root; onChange(group, value). */
export function wireChips(root, onChange) {
  root.querySelectorAll('.chips[data-group]').forEach((g) => {
    g.addEventListener('click', (e) => {
      const b = e.target.closest('.chip');
      if (!b) return;
      g.querySelectorAll('.chip').forEach((c) => c.classList.toggle('sel', c === b));
      onChange(g.dataset.group, b.dataset.value);
    });
  });
}
