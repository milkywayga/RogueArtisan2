/* Wallet builder: draws a rough SVG mockup of a wallet from the chosen leathers, thread and edge paint.
   To add or rename colours, edit LEATHERS / THREADS / EDGES. To add a style, add an entry to MODELS. */
(function () {
  const LEATHERS = [
    ['natural', 'Natural veg-tan', '#d6b086'], ['tan', 'Tan', '#c08550'], ['saddle', 'Saddle', '#a3622f'],
    ['chestnut', 'Chestnut', '#86482a'], ['brown', 'Dark brown', '#4d3021'], ['black', 'Black', '#232120'],
    ['oxblood', 'Oxblood', '#5e2024'], ['red', 'Red', '#9a2c2c'], ['orange', 'Orange', '#c4632b'],
    ['mustard', 'Mustard', '#c49a32'], ['olive', 'Olive', '#5f6337'], ['forest', 'Forest green', '#2f4c34'],
    ['teal', 'Teal', '#215e5e'], ['blue', 'Blue', '#2f5f9c'], ['navy', 'Navy', '#212d47'],
    ['purple', 'Purple', '#4d3359'], ['grey', 'Grey', '#6e6c68'],
  ];
  const THREADS = [
    ['white', 'White', '#f1eee6'], ['natural', 'Natural', '#e0cfab'], ['yellow', 'Yellow', '#dfb23a'],
    ['orange', 'Orange', '#d8772f'], ['red', 'Red', '#b8352f'], ['brown', 'Brown', '#6a4229'],
    ['black', 'Black', '#161616'], ['navy', 'Navy', '#26344f'], ['blue', 'Blue', '#4377b8'],
    ['green', 'Green', '#43804c'], ['grey', 'Grey', '#9b9994'],
  ];
  const EDGES = [
    ['burnished', 'Burnished (natural)', '#b98a5c'], ['black', 'Black', '#1b1a19'], ['brown', 'Dark brown', '#43291b'],
    ['oxblood', 'Oxblood', '#521c20'], ['navy', 'Navy', '#1e2840'], ['green', 'Green', '#2a4430'], ['tan', 'Tan', '#b47a45'],
  ];

  // Each style lists the parts a customer can colour, and how it is drawn.
  const MODELS = {
    classic: { name: 'The Classic Bifold', kind: 'bifold', pockets: 3,
      parts: { exterior: 'forest', interior: 'tan', pocketsLeft: 'forest', pocketsRight: 'forest', thread: 'white', edge: 'black' } },
    sentinel: { name: 'The Sentinel', kind: 'bifold', pockets: 4,
      parts: { exterior: 'navy', interior: 'tan', pocketsLeft: 'orange', pocketsRight: 'orange', thread: 'white', edge: 'black' } },
    cardholder: { name: 'Cardholder', kind: 'cardholder',
      parts: { exterior: 'forest', pockets: 'forest', thread: 'white', edge: 'black' } },
  };
  const PART_INFO = {
    exterior: ['Exterior', LEATHERS], interior: ['Interior lining', LEATHERS],
    pocketsLeft: ['Card pockets, left', LEATHERS], pocketsRight: ['Card pockets, right', LEATHERS],
    pockets: ['Front pockets', LEATHERS], thread: ['Thread', THREADS], edge: ['Edge paint', EDGES],
  };

  const byId = (list, id) => list.find(x => x[0] === id) || list[0];
  const $ = (s) => document.querySelector(s);
  const NS = 'http://www.w3.org/2000/svg';
  let state = { model: 'classic', parts: { ...MODELS.classic.parts }, initials: '', mark: true };
  let logoHref = 'images/Rogue-Logo-1-White.png';

  /* ---------- colour helpers ---------- */
  const hexToRgb = (h) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const shade = (hex, amt) => '#' + hexToRgb(hex).map(c => Math.max(0, Math.min(255, Math.round(amt < 0 ? c * (1 + amt) : c + (255 - c) * amt)))).map(c => c.toString(16).padStart(2, '0')).join('');
  const colour = (part) => byId(PART_INFO[part][1], state.parts[part])[2];

  /* ---------- shared SVG defs: leather grain, sheen, shadows ---------- */
  function defs(id) {
    return `<defs>
      <filter id="${id}-grain" x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="1.15" numOctaves="2" seed="7" result="n"/>
        <feDiffuseLighting in="n" surfaceScale="0.55" lighting-color="#fff" result="l"><feDistantLight azimuth="235" elevation="58"/></feDiffuseLighting>
        <feComponentTransfer in="l" result="lt"><feFuncR type="linear" slope="0.5" intercept="0.62"/><feFuncG type="linear" slope="0.5" intercept="0.62"/><feFuncB type="linear" slope="0.5" intercept="0.62"/></feComponentTransfer>
        <feComposite in="lt" in2="SourceAlpha" operator="in" result="lm"/>
        <feBlend in="SourceGraphic" in2="lm" mode="multiply"/>
      </filter>
      <linearGradient id="${id}-sheen" x1="0" y1="0" x2="0.35" y2="1">
        <stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".18"/>
      </linearGradient>
      <linearGradient id="${id}-fold" x1="0" x2="1" y1="0" y2="0">
        <stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset=".5" stop-color="#000" stop-opacity=".32"/><stop offset="1" stop-color="#000" stop-opacity="0"/>
      </linearGradient>
      <linearGradient id="${id}-spine" x1="0" x2="1" y1="0" y2="0">
        <stop offset="0" stop-color="#000" stop-opacity=".38"/><stop offset=".12" stop-color="#000" stop-opacity=".08"/><stop offset=".25" stop-color="#000" stop-opacity="0"/>
      </linearGradient>
      <filter id="${id}-shadow" x="-10%" y="-20%" width="120%" height="140%"><feDropShadow dx="0" dy="-2" stdDeviation="2.2" flood-color="#000" flood-opacity=".45"/></filter>
      <filter id="${id}-drop" x="-10%" y="-10%" width="120%" height="130%"><feDropShadow dx="0" dy="10" stdDeviation="12" flood-color="#000" flood-opacity=".55"/></filter>
    </defs>`;
  }
  // A leather panel: base colour with grain, plus a soft sheen.
  const panel = (id, shape, fill, extra = '') => `<g ${extra}><g filter="url(#${id}-grain)">${shape.replace('/>', ` fill="${fill}"/>`)}</g>${shape.replace('/>', ` fill="url(#${id}-sheen)"/>`)}</g>`;
  // Saddle stitching: a dark hole line under a dashed thread line.
  const stitch = (d, thread) => `<path d="${d}" fill="none" stroke="rgba(0,0,0,.45)" stroke-width="3.2" stroke-dasharray="6.5 5" stroke-linecap="round" transform="translate(.6 .8)"/>`
    + `<path d="${d}" fill="none" stroke="${thread}" stroke-width="2.3" stroke-dasharray="6.5 5" stroke-linecap="round"/>`;
  const roundRect = (x, y, w, h, r) => `M${x + r},${y} H${x + w - r} Q${x + w},${y} ${x + w},${y + r} V${y + h - r} Q${x + w},${y + h} ${x + w - r},${y + h} H${x + r} Q${x},${y + h} ${x},${y + h - r} V${y + r} Q${x},${y} ${x + r},${y} Z`;

  function stamp(id, x, y, w, base) {
    let out = '';
    if (state.mark) {
      out += `<mask id="${id}-mark"><image href="${logoHref}" x="${x}" y="${y}" width="${w}" height="${w}" preserveAspectRatio="xMidYMid meet"/></mask>`
        + `<rect x="${x}" y="${y + 1}" width="${w}" height="${w}" fill="rgba(255,255,255,.12)" mask="url(#${id}-mark)"/>`
        + `<rect x="${x}" y="${y}" width="${w}" height="${w}" fill="${shade(base, -0.45)}" opacity=".85" mask="url(#${id}-mark)"/>`;
    }
    return out;
  }
  function initials(x, y, size, base, anchor = 'end') {
    const t = state.initials.trim().toUpperCase();
    if (!t) return '';
    const esc = t.replace(/[<>&"]/g, '');
    const font = `font-family="Georgia,'Times New Roman',serif" font-size="${size}" letter-spacing="${size * 0.12}" text-anchor="${anchor}"`;
    return `<text x="${x}" y="${y + 1.2}" ${font} fill="rgba(255,255,255,.14)">${esc}</text><text x="${x}" y="${y}" ${font} fill="${shade(base, -0.42)}">${esc}</text>`;
  }

  /* ---------- bifold ---------- */
  function drawBifoldOpen(m) {
    const id = 'o', W = 880, H = 380, X = 60, Y = 50, R = 18, half = W / 2;
    const ext = colour('exterior'), int = colour('interior'), th = colour('thread'), edge = colour('edge');
    const outline = roundRect(X, Y, W, H, R);
    let s = defs(id) + `<clipPath id="o-clip"><path d="${outline}"/></clipPath>`;
    s += `<g filter="url(#o-drop)"><path d="${outline}" fill="${shade(ext, -0.2)}"/></g>`;
    s += `<g clip-path="url(#o-clip)">`;
    s += panel(id, `<path d="${outline}"/>`, int);
    // card pockets, back to front, on each half
    [['pocketsLeft', X], ['pocketsRight', X + half]].forEach(([part, px]) => {
      const c = colour(part), n = m.pockets, step = 36, top0 = Y + H - 70 - step * (n - 1) - 60;
      for (let i = 0; i < n; i++) {
        const top = top0 + i * step;
        const shape = `<rect x="${px}" y="${top}" width="${half}" height="${Y + H - top + 4}"/>`;
        s += `<g filter="url(#o-shadow)">${panel(id, shape, c)}</g>`;
        s += `<line x1="${px}" y1="${top + 1}" x2="${px + half}" y2="${top + 1}" stroke="${edge}" stroke-width="2.6"/>`;
        s += `<line x1="${px}" y1="${top + 3}" x2="${px + half}" y2="${top + 3}" stroke="rgba(255,255,255,.12)" stroke-width="1"/>`;
      }
      // the pockets' stitched inner side, next to the fold
      const sx = part === 'pocketsLeft' ? px + half - 14 : px + 14;
      s += stitch(`M${sx},${top0 + 6} V${Y + H - 10}`, th);
    });
    s += `<rect x="${X + half - 30}" y="${Y}" width="60" height="${H}" fill="url(#o-fold)"/>`;
    s += `</g>`;
    s += stitch(roundRect(X + 10, Y + 10, W - 20, H - 20, R - 8), th);
    s += `<path d="${outline}" fill="none" stroke="${edge}" stroke-width="3.2"/>`;
    return { viewBox: '0 0 1000 470', svg: s };
  }
  function drawBifoldClosed() {
    const id = 'c', W = 440, H = 380, X = 40, Y = 40, R = 18;
    const ext = colour('exterior'), th = colour('thread'), edge = colour('edge');
    // the fold (spine) is on the left: square there, rounded on the open edge
    const outline = `M${X + 6},${Y} H${X + W - R} Q${X + W},${Y} ${X + W},${Y + R} V${Y + H - R} Q${X + W},${Y + H} ${X + W - R},${Y + H} H${X + 6} Q${X},${Y + H} ${X},${Y + H - 6} V${Y + 6} Q${X},${Y} ${X + 6},${Y} Z`;
    let s = defs(id) + `<g filter="url(#c-drop)"><path d="${outline}" fill="${shade(ext, -0.2)}"/></g>`;
    s += panel(id, `<path d="${outline}"/>`, ext);
    s += `<path d="${outline}" fill="url(#c-spine)"/>`;
    const i = 10, r = R - 8;
    s += stitch(`M${X + 2},${Y + i} H${X + W - i - r} Q${X + W - i},${Y + i} ${X + W - i},${Y + i + r} V${Y + H - i - r} Q${X + W - i},${Y + H - i} ${X + W - i - r},${Y + H - i} H${X + 2}`, th);
    // maker's mark above the initials, both near the bottom-right corner
    const cx = X + W - 84;
    s += stamp(id, cx - 34, Y + H - (state.initials.trim() ? 156 : 112), 68, ext);
    s += initials(cx, Y + H - 40, 30, ext, 'middle');
    s += `<path d="M${X + W - R},${Y} Q${X + W},${Y} ${X + W},${Y + R} V${Y + H - R} Q${X + W},${Y + H} ${X + W - R},${Y + H} M${X + 6},${Y} H${X + W - R} M${X + 6},${Y + H} H${X + W - R}" fill="none" stroke="${edge}" stroke-width="3.2"/>`;
    return { viewBox: '0 0 520 460', svg: s };
  }

  /* ---------- cardholder ---------- */
  function drawCardholderFront() {
    const id = 'o', W = 400, H = 270, X = 300, Y = 70, R = 16;
    const back = colour('exterior'), pk = colour('pockets'), th = colour('thread'), edge = colour('edge');
    const outline = roundRect(X, Y, W, H, R);
    let s = defs(id) + `<clipPath id="o-clip"><path d="${outline}"/></clipPath>`;
    s += `<g filter="url(#o-drop)"><path d="${outline}" fill="${shade(back, -0.2)}"/></g>`;
    s += `<g clip-path="url(#o-clip)">` + panel(id, `<path d="${outline}"/>`, back);
    [[Y + 62, false], [Y + 118, true]].forEach(([top, notch]) => {
      const cx = X + W / 2, nr = 34;
      const d = notch
        ? `M${X},${top} H${cx - nr} A${nr},${nr} 0 0 0 ${cx + nr},${top} H${X + W} V${Y + H + 4} H${X} Z`
        : `M${X},${top} H${X + W} V${Y + H + 4} H${X} Z`;
      s += `<g filter="url(#o-shadow)">${panel(id, `<path d="${d}"/>`, pk)}</g>`;
      const edgeD = notch ? `M${X},${top + 1} H${cx - nr} A${nr},${nr} 0 0 0 ${cx + nr},${top + 1} H${X + W}` : `M${X},${top + 1} H${X + W}`;
      s += `<path d="${edgeD}" fill="none" stroke="${edge}" stroke-width="2.6"/>`;
    });
    s += `</g>`;
    const i = 10, r = R - 7;
    s += stitch(`M${X + i},${Y + 70} V${Y + H - i - r} Q${X + i},${Y + H - i} ${X + i + r},${Y + H - i} H${X + W - i - r} Q${X + W - i},${Y + H - i} ${X + W - i},${Y + H - i - r} V${Y + 70}`, th);
    s += `<path d="${outline}" fill="none" stroke="${edge}" stroke-width="3.2"/>`;
    return { viewBox: '0 0 1000 400', svg: s };
  }
  function drawCardholderBack() {
    const id = 'c', W = 400, H = 270, X = 60, Y = 40, R = 16;
    const back = colour('exterior'), th = colour('thread'), edge = colour('edge');
    const outline = roundRect(X, Y, W, H, R);
    let s = defs(id) + `<g filter="url(#c-drop)"><path d="${outline}" fill="${shade(back, -0.2)}"/></g>`;
    s += panel(id, `<path d="${outline}"/>`, back);
    const i = 10, r = R - 7;
    s += stitch(`M${X + i},${Y + 70} V${Y + H - i - r} Q${X + i},${Y + H - i} ${X + i + r},${Y + H - i} H${X + W - i - r} Q${X + W - i},${Y + H - i} ${X + W - i},${Y + H - i - r} V${Y + 70}`, th);
    s += stamp(id, X + W / 2 - 45, Y + 70, 90, back);
    s += initials(X + W / 2, Y + H - 40, 28, back, 'middle');
    s += `<path d="${outline}" fill="none" stroke="${edge}" stroke-width="3.2"/>`;
    return { viewBox: '0 0 520 350', svg: s };
  }

  /* ---------- render ---------- */
  function render() {
    const m = MODELS[state.model];
    const open = m.kind === 'bifold' ? drawBifoldOpen(m) : drawCardholderFront();
    const closed = m.kind === 'bifold' ? drawBifoldClosed() : drawCardholderBack();
    for (const [el, d] of [[$('#wb-open'), open], [$('#wb-closed'), closed]]) {
      el.setAttribute('viewBox', d.viewBox);
      el.innerHTML = d.svg;
    }
    document.querySelectorAll('.wb-view-label')[0].textContent = m.kind === 'bifold' ? 'Inside' : 'Front';
    document.querySelectorAll('.wb-view-label')[1].textContent = m.kind === 'bifold' ? 'Outside' : 'Back';
    $('#wb-summary').innerHTML = `<strong>${m.name}</strong><br>` + summaryLines().map(l => l.replace(/^([^:]+):/, '<strong>$1:</strong>')).join('<br>');
    const notes = `Wallet builder design: ${m.name}\n${summaryLines().join('\n')}\nDesign link: ${shareUrl()}`;
    $('#wb-request').href = `commissions.html?product=${encodeURIComponent(m.name + ' (custom colours)')}&type=${encodeURIComponent('Wallet / card holder')}&notes=${encodeURIComponent(notes)}`;
    history.replaceState(null, '', '#' + encodeState());
  }
  function summaryLines() {
    const m = MODELS[state.model];
    const lines = Object.keys(m.parts).map(p => `${PART_INFO[p][0]}: ${byId(PART_INFO[p][1], state.parts[p])[1]}`);
    if (state.initials.trim()) lines.push(`Initials: ${state.initials.trim().toUpperCase()}`);
    lines.push(`Maker's mark: ${state.mark ? 'yes' : 'no'}`);
    return lines;
  }

  function buildControls() {
    $('#wb-models').innerHTML = Object.entries(MODELS).map(([key, m]) => `<button type="button" class="wb-model" data-model="${key}" aria-pressed="${key === state.model}">${m.name}</button>`).join('');
    const m = MODELS[state.model];
    $('#wb-parts').innerHTML = Object.keys(m.parts).map(part => {
      const [label, list] = PART_INFO[part];
      const cur = byId(list, state.parts[part]);
      const isThread = list !== LEATHERS;
      return `<fieldset class="wb-group"><legend>${label} <span class="wb-choice" data-choice="${part}">${cur[1]}</span></legend>
        <div class="wb-swatches" role="radiogroup" aria-label="${label}">${list.map(([id, name, hex]) =>
          `<button type="button" class="wb-swatch${isThread ? ' is-thread' : ''}" role="radio" aria-checked="${id === cur[0]}" aria-label="${name}" title="${name}" data-part="${part}" data-value="${id}" style="background:${hex}"></button>`).join('')}</div></fieldset>`;
    }).join('');
  }

  document.addEventListener('click', (e) => {
    const model = e.target.closest('.wb-model');
    if (model) {
      state.model = model.dataset.model;
      // keep colours the customer already picked where the new style has the same part
      const keep = state.parts; state.parts = { ...MODELS[state.model].parts };
      for (const p of Object.keys(state.parts)) if (keep[p]) state.parts[p] = keep[p];
      if (state.model === 'cardholder' && keep.pocketsLeft) state.parts.pockets = keep.pocketsLeft;
      buildControls(); render(); return;
    }
    const sw = e.target.closest('.wb-swatch');
    if (sw) {
      state.parts[sw.dataset.part] = sw.dataset.value;
      sw.parentElement.querySelectorAll('.wb-swatch').forEach(b => b.setAttribute('aria-checked', String(b === sw)));
      document.querySelector(`[data-choice="${sw.dataset.part}"]`).textContent = sw.getAttribute('aria-label');
      render();
    }
  });
  // Arrow keys move between swatches in a group.
  document.addEventListener('keydown', (e) => {
    const sw = e.target.closest && e.target.closest('.wb-swatch');
    if (!sw || !['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'].includes(e.key)) return;
    e.preventDefault();
    const all = [...sw.parentElement.children], i = all.indexOf(sw);
    const next = all[(i + (e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length];
    next.focus(); next.click();
  });
  $('#wb-initials').addEventListener('input', (e) => { state.initials = e.target.value.replace(/[^a-z0-9&.\- ]/gi, '').slice(0, 3); e.target.value = state.initials; render(); });
  $('#wb-mark').addEventListener('change', (e) => { state.mark = e.target.checked; render(); });

  /* ---------- share link and image download ---------- */
  function encodeState() {
    const q = new URLSearchParams({ m: state.model, ...state.parts });
    if (state.initials) q.set('i', state.initials);
    if (!state.mark) q.set('mark', '0');
    return q.toString();
  }
  function shareUrl() { return location.origin + location.pathname + '#' + encodeState(); }
  function loadState() {
    const q = new URLSearchParams(location.hash.slice(1));
    if (q.get('m') && MODELS[q.get('m')]) { state.model = q.get('m'); state.parts = { ...MODELS[state.model].parts }; }
    for (const p of Object.keys(state.parts)) { const v = q.get(p); if (v && PART_INFO[p][1].some(x => x[0] === v)) state.parts[p] = v; }
    if (q.get('i')) state.initials = q.get('i').replace(/[^a-z0-9&.\- ]/gi, '').slice(0, 3);
    if (q.get('mark') === '0') state.mark = false;
    $('#wb-initials').value = state.initials; $('#wb-mark').checked = state.mark;
  }
  $('#wb-copy').addEventListener('click', async () => {
    const btn = $('#wb-copy'), label = btn.textContent;
    try { await navigator.clipboard.writeText(shareUrl()); btn.textContent = 'Link copied'; }
    catch { prompt('Copy this link:', shareUrl()); }
    setTimeout(() => { btn.textContent = label; }, 1800);
  });
  $('#wb-download').addEventListener('click', async () => {
    // Draw both views onto one image. The logo must be inlined, as images inside an SVG-as-image can't load files.
    const btn = $('#wb-download'); btn.disabled = true;
    try {
      if (!logoHref.startsWith('data:')) {
        const blob = await (await fetch(logoHref)).blob();
        logoHref = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(blob); });
        render();
      }
      const toImg = (svgEl, w) => new Promise((res, rej) => {
        const vb = svgEl.viewBox.baseVal, h = Math.round(w * vb.height / vb.width);
        const xml = `<svg xmlns="${NS}" viewBox="${vb.x} ${vb.y} ${vb.width} ${vb.height}" width="${w}" height="${h}">${svgEl.innerHTML}</svg>`;
        const img = new Image(); img.onload = () => res(img); img.onerror = rej;
        img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml);
      });
      const a = await toImg($('#wb-open'), 1600), b = await toImg($('#wb-closed'), 800);
      const pad = 60, c = document.createElement('canvas');
      c.width = 1600 + pad * 2; c.height = a.height + b.height + pad * 3 + 70;
      const g = c.getContext('2d');
      g.fillStyle = '#0d1410'; g.fillRect(0, 0, c.width, c.height);
      g.drawImage(a, pad, pad); g.drawImage(b, (c.width - b.width) / 2, a.height + pad * 2);
      g.fillStyle = '#e9e2d2'; g.font = '28px Georgia, serif';
      g.fillText(`Rogue Artisan · ${MODELS[state.model].name}`, pad, c.height - pad);
      const link = document.createElement('a');
      link.download = `rogue-artisan-${state.model}-design.png`; link.href = c.toDataURL('image/png'); link.click();
    } catch (err) { alert('Sorry, the image could not be created in this browser.'); }
    finally { btn.disabled = false; }
  });

  loadState(); buildControls(); render();
})();
