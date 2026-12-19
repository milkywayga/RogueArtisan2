/* Runs inside the page shown in the editor (/__edit/...). Makes each <ra-t> text run editable
   and reports edits to the editor window. Never loaded by the live site. */
(function () {
  const parentEditor = window.parent !== window ? window.parent : null;
  const file = decodeURIComponent(location.pathname.replace(/^\/__edit\//, '')) || 'index.html';
  const original = new Map();
  let editing = true;

  const style = document.createElement('style');
  style.textContent = `
    ra-t{transition:background .15s,outline-color .15s;border-radius:2px}
    html.ra-on ra-t{outline:1px dashed rgba(201,163,92,.0);outline-offset:2px;cursor:text}
    html.ra-on ra-t:hover{outline-color:rgba(201,163,92,.9);background:rgba(201,163,92,.12)}
    html.ra-on ra-t[contenteditable]{outline:2px solid #c9a35c;background:rgba(201,163,92,.18);cursor:text}
    html.ra-on ra-t.ra-dirty{background:rgba(120,200,140,.22);box-shadow:0 0 0 1px rgba(120,200,140,.6)}
    html.ra-on ra-t.ra-locked{cursor:help}
    html.ra-on ra-t.ra-locked:hover{outline-color:rgba(120,160,230,.9);background:rgba(120,160,230,.14)}
    html.ra-on [data-catalogue-grid]:hover,html.ra-on [data-shop-grid]:hover{outline:2px dashed rgba(120,160,230,.8);outline-offset:6px;cursor:help}
  `;
  document.head.appendChild(style);

  const post = (msg) => parentEditor && parentEditor.postMessage({ source: 'ra-page', file, ...msg }, location.origin);
  const dirty = () => [...document.querySelectorAll('ra-t.ra-dirty')];
  const report = () => post({ type: 'dirty', count: dirty().length });

  // Text that script.js fills in from products.js / shop-items.js is not in the page file itself.
  const lockedReason = (el) => {
    if (el.closest('[data-product-name],[data-product-category],[data-product-price],[data-product-price-prefix],[data-product-price-suffix],[data-product-summary]'))
      return { tab: 'products', text: 'This text comes from the Catalogue data (products.js). Edit it in the Catalogue tab.' };
    return null;
  };

  document.querySelectorAll('ra-t').forEach(el => {
    original.set(el, el.textContent);
    if (lockedReason(el)) el.classList.add('ra-locked');
  });

  function setMode(on) {
    editing = on;
    document.documentElement.classList.toggle('ra-on', on);
    if (!on) document.querySelectorAll('ra-t[contenteditable]').forEach(el => el.blur());
  }

  function startEdit(el) {
    if (el.isContentEditable) return;
    try { el.contentEditable = 'plaintext-only'; } catch { el.contentEditable = 'true'; }
    if (el.contentEditable !== 'plaintext-only') el.contentEditable = 'true';
    el.focus();
    const sel = getSelection(); const range = document.createRange();
    range.selectNodeContents(el); sel.removeAllRanges(); sel.addRange(range);
  }
  function finishEdit(el) {
    el.removeAttribute('contenteditable');
    const text = el.textContent.replace(/\s*\n\s*/g, ' ');
    if (text !== el.textContent) el.textContent = text;
    el.classList.toggle('ra-dirty', text !== original.get(el));
    report();
  }

  document.addEventListener('click', (e) => {
    if (!editing) {
      // Keep navigation inside the editor's editable view.
      const a = e.target.closest('a[href]');
      if (a && a.origin === location.origin && !a.target && /\.html$/.test(a.pathname) && !a.pathname.startsWith('/__edit/')) {
        e.preventDefault(); location.href = '/__edit' + a.pathname + a.search + a.hash;
      }
      return;
    }
    const t = e.target.closest('ra-t');
    const generated = e.target.closest('[data-catalogue-grid],[data-shop-grid]');
    if (t || generated || e.target.closest('a,button')) { e.preventDefault(); e.stopPropagation(); }
    if (generated && !t) {
      const shop = !!e.target.closest('[data-shop-grid]');
      return post({ type: 'hint', tab: shop ? 'shop' : 'products', text: shop ? 'These cards come from the Shop data (shop-items.js). Edit them in the Shop tab.' : 'These cards come from the Catalogue data (products.js). Edit them in the Catalogue tab.' });
    }
    const lock = lockedReason(t || e.target);
    if (!t && !lock) return;
    if (lock) return post({ type: 'hint', ...lock });
    startEdit(t);
  }, true);

  document.addEventListener('keydown', (e) => {
    const t = e.target.closest && e.target.closest('ra-t[contenteditable]');
    if (!t) return;
    if (e.key === 'Enter') { e.preventDefault(); t.blur(); }
    if (e.key === 'Escape') { e.preventDefault(); t.textContent = original.get(t); t.blur(); }
    e.stopPropagation();
  }, true);
  document.addEventListener('focusout', (e) => { const t = e.target.closest && e.target.closest('ra-t'); if (t) finishEdit(t); });
  // Paste as plain text only.
  document.addEventListener('paste', (e) => {
    const t = e.target.closest && e.target.closest('ra-t[contenteditable]');
    if (!t) return;
    e.preventDefault();
    document.execCommand('insertText', false, (e.clipboardData.getData('text/plain') || '').replace(/\s*\n\s*/g, ' '));
  });

  window.addEventListener('message', (e) => {
    if (e.origin !== location.origin || !e.data || e.data.source !== 'ra-editor') return;
    if (e.data.type === 'mode') setMode(!!e.data.editing);
    if (e.data.type === 'collect') {
      post({ type: 'edits', hash: window.__RA_HASH, edits: dirty().map(el => ({ i: Number(el.dataset.ra), text: el.textContent })) });
    }
    if (e.data.type === 'discard') { dirty().forEach(el => { el.textContent = original.get(el); el.classList.remove('ra-dirty'); }); report(); }
  });

  setMode(true);
  post({ type: 'ready', title: document.title, count: original.size });
})();
