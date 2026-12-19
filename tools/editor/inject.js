/* Runs inside the page shown in the editor (/__edit/...). Makes each <ra-t> text run editable
   and reports edits to the editor window. Never loaded by the live site. */
(function () {
  const parentEditor = window.parent !== window ? window.parent : null;
  const file_ = decodeURIComponent(location.pathname.replace(/^\/__edit\//, '')) || 'index.html';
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
    .ra-drop{outline:3px solid #6fc08a !important;outline-offset:-3px;position:relative}
    .ra-drop-label{position:fixed;z-index:2147483647;pointer-events:none;padding:8px 12px;border-radius:8px;background:#0e2216;color:#e9e2d2;border:1px solid #6fc08a;font:600 13px/1.2 system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.5)}
    .ra-busy{opacity:.45;transition:opacity .2s}
  `;
  document.head.appendChild(style);

  const post = (msg) => parentEditor && parentEditor.postMessage({ source: 'ra-page', file: file_, ...msg }, location.origin);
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


  /* ---------- drag a photo from your computer onto an image to replace it ---------- */
  const label = document.createElement('div');
  label.className = 'ra-drop-label'; label.hidden = true;
  document.documentElement.appendChild(label);
  let dropEl = null;

  // Work out what a drop at this spot would replace.
  function dropTarget(el) {
    if (!el || !el.closest) return null;
    const card = el.closest('[data-product-id],[data-shop-id]');
    if (card) {
      const shop = card.hasAttribute('data-shop-id');
      return { kind: shop ? 'shop' : 'products', id: card.getAttribute(shop ? 'data-shop-id' : 'data-product-id'), box: card.querySelector('.product-card-media') || card, card,
        label: shop ? 'Drop to set this Shop item\u2019s photo' : 'Drop to set this Catalogue card\u2019s photo' };
    }
    // Product page gallery: the big photo stands for whichever thumbnail is showing.
    const gallery = el.closest('[data-product-gallery]');
    if (gallery && el.closest('.gallery-stage')) {
      const thumbs = [...gallery.querySelectorAll('.gallery-thumb')];
      const active = Math.max(0, thumbs.findIndex(t => t.classList.contains('active')));
      const thumbImg = thumbs[active] && thumbs[active].querySelector('img[data-ra-img]');
      const main = gallery.querySelector('img[data-main-image][data-ra-img]');
      const imgs = [thumbImg, active === 0 ? main : null].filter(Boolean);
      if (imgs.length) return { kind: 'page', imgs, box: el.closest('.gallery-stage'), label: `Drop to replace gallery photo ${active + 1}` };
    }
    let node = el.closest('[data-ra-img]') ? el.closest('[data-ra-img]') : null;
    if (!node) {
      // Text or an overlay on top of a photo: use the one photo inside the nearest wrapper.
      for (let p = el, depth = 0; p && p !== document.body && depth < 5; p = p.parentElement, depth++) {
        const inside = p.querySelectorAll('img[data-ra-img]');
        if (inside.length === 1) { node = inside[0]; break; }
        if (inside.length > 1) break;
      }
    }
    if (!node) return null;
    const box = node.closest('.gallery-thumb') || (node.offsetWidth < 4 ? node.parentElement : node);
    return { kind: 'page', imgs: [node], box, label: 'Drop to replace this photo' };
  }
  const hasFiles = (e) => e.dataTransfer && [...e.dataTransfer.types].includes('Files');
  function clearDrop() { if (dropEl) dropEl.classList.remove('ra-drop'); dropEl = null; label.hidden = true; }

  document.addEventListener('dragover', (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault(); // never let the browser open the file instead
    const t = dropTarget(e.target);
    e.dataTransfer.dropEffect = t ? 'copy' : 'none';
    if (!t) return clearDrop();
    if (dropEl !== t.box) { clearDrop(); dropEl = t.box; dropEl.classList.add('ra-drop'); }
    label.textContent = t.label; label.hidden = false;
    label.style.left = Math.min(e.clientX + 14, innerWidth - 300) + 'px'; label.style.top = (e.clientY + 16) + 'px';
  });
  document.addEventListener('dragleave', (e) => { if (!e.relatedTarget || e.relatedTarget === document.documentElement) clearDrop(); });
  document.addEventListener('drop', async (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    const t = dropTarget(e.target);
    clearDrop();
    if (!t) return;
    const file = [...e.dataTransfer.files].find(f => /^image\//.test(f.type) || /\.(jpe?g|png|webp|gif|heic)$/i.test(f.name));
    if (!file) return post({ type: 'toast', kind: 'bad', text: 'That is not a photo. Drop a JPG, PNG or WebP file.' });
    if (/heic|heif/i.test(file.type + file.name)) return post({ type: 'toast', kind: 'bad', text: 'iPhone HEIC photos do not show in most browsers. Export it as JPG first (or set the iPhone camera to "Most Compatible").' });
    t.box.classList.add('ra-busy');
    try {
      const { blob, name, note } = await prepareImage(file);
      let url, alt = null;
      if (t.kind === 'page') {
        const oldAlt = t.imgs[0].getAttribute('alt');
        if (oldAlt) {
          const answer = prompt('Describe the new photo in a few words (helps Google and screen readers):', oldAlt);
          if (answer !== null && answer.trim() && answer.trim() !== oldAlt) alt = answer.trim();
        }
        url = `/__api/image?target=page&file=${encodeURIComponent(file_)}&hash=${encodeURIComponent(window.__RA_HASH)}&i=${t.imgs.map(i => i.dataset.raImg).join(',')}&name=${encodeURIComponent(name)}` + (alt != null ? `&alt=${encodeURIComponent(alt)}` : '');
      } else {
        url = `/__api/image?target=${t.kind}&id=${encodeURIComponent(t.id)}&name=${encodeURIComponent(name)}`;
      }
      const res = await fetch(url, { method: 'POST', body: blob });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || res.statusText);
      if (data.hash) window.__RA_HASH = data.hash;
      const src = data.path + '?v=' + Date.now();
      if (t.kind === 'page') {
        t.imgs.forEach(img => { img.src = src; if (alt != null && img.getAttribute('alt')) img.alt = alt; });
        // Keep the gallery's big photo in step when its thumbnail changed.
        const gallery = t.imgs[0].closest('[data-product-gallery]');
        const thumb = t.imgs[0].closest('.gallery-thumb');
        if (gallery && thumb && thumb.classList.contains('active')) { const main = gallery.querySelector('[data-main-image]'); if (main) main.src = src; }
      } else {
        const media = t.card.querySelector('.product-card-media');
        let img = media && media.querySelector('img');
        if (media && !img) { img = document.createElement('img'); img.alt = ''; media.prepend(img); }
        if (img) { img.src = src; media.classList.remove('is-placeholder'); }
      }
      post({ type: 'image-saved', kind: t.kind, path: data.path, note });
    } catch (err) {
      post({ type: 'toast', kind: 'bad', text: err.message });
    } finally { t.box.classList.remove('ra-busy'); }
  });

  // Big phone photos slow the site down: shrink JPG/WebP photos to at most 2000px on the long side.
  async function prepareImage(file) {
    const name = file.name.replace(/\.jpeg$/i, '.jpg');
    if (!/^image\/(jpeg|webp)$/.test(file.type)) return { blob: file, name };
    try {
      const bmp = await createImageBitmap(file);
      const MAX = 2000, scale = Math.min(1, MAX / Math.max(bmp.width, bmp.height));
      if (scale === 1 && file.size < 900 * 1024) return { blob: file, name };
      const c = document.createElement('canvas');
      c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      const type = file.type === 'image/webp' ? 'image/webp' : 'image/jpeg';
      const blob = await new Promise(r => c.toBlob(r, type, 0.85));
      if (!blob || blob.size >= file.size) return { blob: file, name };
      return { blob, name, note: `resized ${Math.round(file.size / 1024)} KB → ${Math.round(blob.size / 1024)} KB` };
    } catch { return { blob: file, name }; }
  }

  setMode(true);
  post({ type: 'ready', title: document.title, count: original.size });
})();
