/* Wallet builder: draws a rough SVG mockup of a wallet from the chosen leathers and thread.
   To add or rename leathers and colours, edit LEATHER_TYPES / THREADS. To add a style, add an entry to MODELS. */
(function () {
  // Leathers by tannery line. Each colour: [id, name, hex, sampled?]. sampled = true once the colour was
  // taken from a real swatch photo; the rest are placeholders to replace.
  // finish: 'smooth' draws a slight sheen (Buttero); 'rustic' a matte, brushed surface (Pueblo);
  // 'metallic' a pebbled goatskin grain with a metallic shimmer (Chèvre Sully Tuning).
  const LEATHER_TYPES = {
    buttero: { name: 'Buttero', finish: 'smooth', colours: [
      ['black', 'Black', '#2e2e2e', true], ['blue', 'Blue', '#023370', true],
      ['natural', 'Natural', '#d6b086'], ['tan', 'Tan', '#c08550'], ['cognac', 'Cognac', '#a3622f'],
      ['brown', 'Dark brown', '#4d3021'], ['red', 'Red', '#9a2c2c'], ['burgundy', 'Burgundy', '#5e2024'],
      ['orange', 'Orange', '#c4632b'], ['yellow', 'Yellow', '#c49a32'], ['green', 'Green', '#2f4c34'],
    ] },
    pueblo: { name: 'Pueblo', finish: 'rustic', colours: [
      ['cognac', 'Cognac', '#ce8a44', true], ['olmo', 'Olmo', '#a2582b', true], ['sienna', 'Sienna', '#a25a3e', true],
      ['walnut', 'Walnut', '#815539', true], ['tobacco', 'Tobacco', '#7b5844', true], ['violet', 'Violet', '#463c5e', true],
      ['emerald', 'Emerald', '#7d8554', true], ['sapphire', 'Sapphire', '#586c7a', true],
      ['black', 'Black', '#2a2826'], ['whisky', 'Whisky', '#b47b45'],
      ['olive', 'Olive', '#5f6337'], ['navy', 'Navy', '#2a3550'],
    ] },
    chevre: { name: 'Chèvre Sully Tuning', finish: 'metallic', colours: [
      ['siren', 'Siren', '#185e80', true],
    ] },
  };
  // Flat list used for lookups: id 'buttero.black', name 'Buttero – Black'.
  const LEATHERS = Object.entries(LEATHER_TYPES).flatMap(([t, L]) =>
    L.colours.map(([id, name, hex]) => [`${t}.${id}`, `${L.name} – ${name}`, hex, t, name]));
  const THREADS = [
    ['white', 'White', '#f1eee6'], ['natural', 'Natural', '#e0cfab'], ['yellow', 'Yellow', '#dfb23a'],
    ['orange', 'Orange', '#d8772f'], ['red', 'Red', '#b8352f'], ['brown', 'Brown', '#6a4229'],
    ['black', 'Black', '#161616'], ['navy', 'Navy', '#26344f'], ['blue', 'Blue', '#4377b8'],
    ['green', 'Green', '#43804c'], ['grey', 'Grey', '#9b9994'],
  ];

  // Bifold card banks: one choice per pocket, e.g. L1..L3 and R1..R3 (1 = top).
  function bankParts(n, v) { const o = {}; for (const side of ['L', 'R']) for (let i = 1; i <= n; i++) o[`pocket${side}${i}`] = v; return o; }
  // Each style lists the parts a customer can colour, and how it is drawn.
  // size: closed width x height x thickness in inches, where measured (the others are added once built and measured).
  const MODELS = {
    classic: { name: 'The Classic Bifold', kind: 'bifold', pockets: 3, size: [4.75, 3.28, 0.75], slots: 6,
      parts: { exterior: 'buttero.black', interior: 'pueblo.cognac', backer: 'buttero.black', ...bankParts(3, 'buttero.black'), thread: 'white' } },
    sentinel: { name: 'The Sentinel', kind: 'bifold', pockets: 4, size: [4.75, 3.75, 0.75], slots: 8,
      parts: { exterior: 'buttero.blue', interior: 'pueblo.cognac', backer: 'buttero.blue', ...bankParts(4, 'buttero.blue'), thread: 'white' } },
    // Passport-sized bifold. Left: straight backer, middle wavy 2-pocket panel, front wavy 2-pocket panel. Right: straight backer, front wavy 2-pocket panel.
    mk2: { name: 'The Sentinel Mk.II', kind: 'bifold', layout: 'mk2', slots: 6, openW: 600, closed: { W: 300, H: 420 },
      initialsPart: (side) => `panel${side}`,
      parts: { exterior: 'buttero.blue', backerL: 'buttero.blue', midL: 'pueblo.cognac', panelL: 'buttero.orange', backerR: 'buttero.blue', panelR: 'buttero.orange', thread: 'blue' } },
    // Three stepped vertical pockets on each side, opening toward the fold (1 = front).
    warden: { name: 'The Warden Bifold', kind: 'bifold', layout: 'warden', openW: 700, closed: { W: 340, H: 410 },
      initialsPart: (side) => `pocket${side}1`,
      labels: { interior: 'Centre lining', pocketL1: 'Left pocket 1 (front)', pocketL3: 'Left pocket 3 (back)', pocketR1: 'Right pocket 1 (front)', pocketR3: 'Right pocket 3 (back)' },
      parts: { exterior: 'buttero.black', interior: 'buttero.black', pocketL1: 'buttero.black', pocketL2: 'buttero.red', pocketL3: 'buttero.blue', pocketR1: 'buttero.black', pocketR2: 'buttero.red', pocketR3: 'buttero.blue', thread: 'black' } },
    vertical: { name: 'Vertical Cardholder', kind: 'vertical', product: 'Cardholders',
      labels: { exterior: 'Back panel' },
      parts: { exterior: 'buttero.black', front1: 'pueblo.cognac', front2: 'buttero.blue', front3: 'pueblo.cognac', front4: 'buttero.blue', front5: 'pueblo.cognac', thread: 'white' } },
    cardholder: { name: 'Cardholder', kind: 'cardholder', product: 'Cardholders',
      labels: { exterior: 'Body (centre slot)' },
      parts: { exterior: 'buttero.blue', chFront1: 'pueblo.cognac', chFront2: 'pueblo.cognac', chBack1: 'pueblo.cognac', chBack2: 'pueblo.cognac', thread: 'white' } },
  };
  const PART_INFO = {
    exterior: ['Exterior', LEATHERS], interior: ['Interior lining', LEATHERS],
    backer: ['Pocket backer (behind pocket 1)', LEATHERS],
    backerL: ['Left pocket backer', LEATHERS], midL: ['Left middle panel', LEATHERS], panelL: ['Left front panel', LEATHERS],
    backerR: ['Right pocket backer', LEATHERS], panelR: ['Right front panel', LEATHERS],
    thread: ['Thread', THREADS],
    chFront1: ['Front pocket, top', LEATHERS], chFront2: ['Front pocket, bottom', LEATHERS],
    chBack1: ['Back pocket, top', LEATHERS], chBack2: ['Back pocket, bottom', LEATHERS],
    front1: ['Pocket 1 (top)', LEATHERS], front2: ['Pocket 2', LEATHERS], front3: ['Pocket 3', LEATHERS],
    front4: ['Pocket 4', LEATHERS], front5: ['Pocket 5 (bottom)', LEATHERS],
  };

  const byId = (list, id) => list.find(x => x[0] === id) || list[0];
  for (let i = 1; i <= 4; i++) for (const [side, name] of [['L', 'Left'], ['R', 'Right']])
    PART_INFO[`pocket${side}${i}`] = [`${name} pocket ${i}${i === 1 ? ' (top)' : ''}`, LEATHERS];
  const labelOf = (part) => (MODELS[state.model].labels || {})[part] || PART_INFO[part][0];
  const $ = (s) => document.querySelector(s);
  const NS = 'http://www.w3.org/2000/svg';
  let state = { model: 'classic', parts: { ...MODELS.classic.parts }, initials: '', initialsSide: 'R', mark: true, card: false };
  const IN_MM = 25.4, CARD = [3.370, 2.125]; // a standard bank card, in inches
  const fmtIn = (v) => String(Math.round(v * 100) / 100);
  const sizeText = (m) => m.size ? `about ${m.size.map(fmtIn).join(' × ')} in (${m.size.map(v => Math.round(v * IN_MM)).join(' × ')} mm) closed` : '';
  const productOf = (m) => (window.ROGUE_PRODUCTS || []).find(p => p.name === (m.product || m.name));
  // Initials are offered on the bifolds only, debossed on the bottom inside pocket (Classic pocket 3, Sentinel pocket 4), left or right.
  const initialsOn = () => MODELS[state.model].kind === 'bifold' && state.initials.trim() !== '';
  const initialsPart = () => { const m = MODELS[state.model]; return m.initialsPart ? m.initialsPart(state.initialsSide) : `pocket${state.initialsSide}${m.pockets}`; };
  let logoHref = 'images/Rogue-Logo-1-White.png';

  /* ---------- colour helpers ---------- */
  const hexToRgb = (h) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const shade = (hex, amt) => '#' + hexToRgb(hex).map(c => Math.max(0, Math.min(255, Math.round(amt < 0 ? c * (1 + amt) : c + (255 - c) * amt)))).map(c => c.toString(16).padStart(2, '0')).join('');
  const colour = (part) => byId(PART_INFO[part][1], state.parts[part])[2];
  const finish = (part) => LEATHER_TYPES[byId(LEATHERS, state.parts[part])[3]].finish;
  // Edges are burnished: a darker shade of the leather they belong to.
  const edgeOf = (hex) => shade(hex, -0.45);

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
      <filter id="${id}-grain-rustic" x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="2.4 0.32" numOctaves="3" seed="3" result="n"/>
        <feDiffuseLighting in="n" surfaceScale="0.9" lighting-color="#fff" result="l"><feDistantLight azimuth="250" elevation="52"/></feDiffuseLighting>
        <feComponentTransfer in="l" result="lt"><feFuncR type="linear" slope="0.62" intercept="0.56"/><feFuncG type="linear" slope="0.62" intercept="0.56"/><feFuncB type="linear" slope="0.62" intercept="0.56"/></feComponentTransfer>
        <feComposite in="lt" in2="SourceAlpha" operator="in" result="lm"/>
        <feBlend in="SourceGraphic" in2="lm" mode="multiply"/>
      </filter>
      <filter id="${id}-grain-metallic" x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="0.95" numOctaves="2" seed="11" result="n"/>
        <feSpecularLighting in="n" surfaceScale="0.9" specularConstant="0.6" specularExponent="22" lighting-color="#fff" result="sp"><feDistantLight azimuth="225" elevation="48"/></feSpecularLighting>
        <feComposite in="sp" in2="SourceAlpha" operator="in" result="spm"/>
        <feDiffuseLighting in="n" surfaceScale="0.8" lighting-color="#fff" result="l"><feDistantLight azimuth="225" elevation="55"/></feDiffuseLighting>
        <feComponentTransfer in="l" result="lt"><feFuncR type="linear" slope="0.45" intercept="0.62"/><feFuncG type="linear" slope="0.45" intercept="0.62"/><feFuncB type="linear" slope="0.45" intercept="0.62"/></feComponentTransfer>
        <feComposite in="lt" in2="SourceAlpha" operator="in" result="lm"/>
        <feBlend in="SourceGraphic" in2="lm" mode="multiply" result="base"/>
        <feComponentTransfer in="spm" result="spd"><feFuncA type="linear" slope="0.12"/></feComponentTransfer>
        <feBlend in="spd" in2="base" mode="screen"/>
      </filter>
      <linearGradient id="${id}-sheen-metallic" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#fff" stop-opacity=".02"/><stop offset=".32" stop-color="#fff" stop-opacity=".13"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/>
        <stop offset=".7" stop-color="#fff" stop-opacity=".07"/><stop offset="1" stop-color="#000" stop-opacity=".22"/>
      </linearGradient>
      <linearGradient id="${id}-sheen-rustic" x1="0" y1="0" x2="0.35" y2="1">
        <stop offset="0" stop-color="#fff" stop-opacity=".09"/><stop offset=".5" stop-color="#fff" stop-opacity=".03"/><stop offset="1" stop-color="#000" stop-opacity=".16"/>
      </linearGradient>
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
  // A leather panel: base colour with grain, plus a sheen (smooth) or a matte, brushed look (rustic).
  const panel = (id, shape, fill, fin = 'smooth') => {
    const k = fin === 'smooth' ? '' : '-' + fin;
    return `<g><g filter="url(#${id}-grain${k})">${shape.replace('/>', ` fill="${fill}"/>`)}</g>${shape.replace('/>', ` fill="url(#${id}-sheen${k})"/>`)}</g>`;
  };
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
  // Initials, debossed in the bottom outer corner of the chosen inside pocket.
  function cornerInitials(X, Y, W, H, size) {
    if (!initialsOn()) return '';
    const left = state.initialsSide === 'L';
    return initials(left ? X + 34 : X + W - 34, Y + H - 32, size, colour(initialsPart()), left ? 'start' : 'end');
  }
  function drawBifoldOpen(m) {
    if (m.layout === 'mk2') return drawMk2Open(m);
    if (m.layout === 'warden') return drawWardenOpen(m);
    const id = 'o', W = 880, H = 380, X = 60, Y = 50, R = 18, half = W / 2;
    const ext = colour('exterior'), int = colour('interior'), th = colour('thread'), edge = edgeOf(ext);
    const outline = roundRect(X, Y, W, H, R);
    let s = defs(id) + `<clipPath id="o-clip"><path d="${outline}"/></clipPath>`;
    s += `<g filter="url(#o-drop)"><path d="${outline}" fill="${shade(ext, -0.2)}"/></g>`;
    s += `<g clip-path="url(#o-clip)">`;
    s += panel(id, `<path d="${outline}"/>`, int, finish('interior'));
    // card pockets, back to front, on each half, with a gap of lining showing at the fold
    const gap = 22, bw = half - gap;
    [['L', X, X + bw], ['R', X + half + gap, X + half + gap]].forEach(([sideKey, px, inner]) => {
      const n = m.pockets, step = 36, top0 = Y + 34; // the card banks reach nearly the full height
      const left = sideKey === 'L';
      // the backer sits behind pocket 1, in front of the lining, and runs up flush with the top edge (under the top stitching)
      const bk = colour('backer'), bTop = Y;
      s += `<g filter="url(#o-shadow)">${panel(id, `<rect x="${px}" y="${bTop - 4}" width="${bw}" height="${H + 8}"/>`, bk, finish('backer'))}</g>`;
      let pe;
      for (let i = 0; i < n; i++) {
        const top = top0 + i * step, part = `pocket${sideKey}${i + 1}`, c = colour(part);
        pe = edgeOf(c);
        const shape = `<rect x="${px}" y="${top}" width="${bw}" height="${Y + H - top + 4}"/>`;
        s += `<g filter="url(#o-shadow)">${panel(id, shape, c, finish(part))}</g>`;
        s += `<line x1="${px}" y1="${top + 1}" x2="${px + bw}" y2="${top + 1}" stroke="${pe}" stroke-width="2.6"/>`;
        s += `<line x1="${px}" y1="${top + 3}" x2="${px + bw}" y2="${top + 3}" stroke="rgba(255,255,255,.12)" stroke-width="1"/>`;
      }
      // burnished edge and stitching along the bank's inner side, next to the fold
      s += `<line x1="${inner}" y1="${bTop}" x2="${inner}" y2="${Y + H}" stroke="${pe}" stroke-width="2.6"/>`;
      const sx = left ? inner - 12 : inner + 12;
      s += stitch(`M${sx},${bTop + 6} V${Y + H - 10}`, th);
    });
    s += `<rect x="${X + half - 30}" y="${Y}" width="60" height="${H}" fill="url(#o-fold)"/>`;
    s += `</g>`;
    s += cornerInitials(X, Y, W, H, 32);
    s += stitch(roundRect(X + 10, Y + 10, W - 20, H - 20, R - 8), th);
    s += `<path d="${outline}" fill="none" stroke="${edge}" stroke-width="3.2"/>`;
    return { viewBox: '0 0 1000 470', svg: s };
  }

  /* ---------- tall bifolds (Warden, Sentinel Mk.II): same frame, different insides ---------- */
  function tallFrame(m, inside) {
    const id = 'o', W = m.openW, H = 410, X = (1000 - W) / 2, Y = 30, R = 16, half = W / 2;
    const ext = colour('exterior'), th = colour('thread');
    const outline = roundRect(X, Y, W, H, R);
    let s = defs(id) + `<clipPath id="o-clip"><path d="${outline}"/></clipPath>`;
    s += `<g filter="url(#o-drop)"><path d="${outline}" fill="${shade(ext, -0.2)}"/></g>`;
    // no lining choice (Mk.II): the centre shows the inside of the exterior leather
    const lining = 'interior' in m.parts ? 'interior' : 'exterior';
    s += `<g clip-path="url(#o-clip)">` + panel(id, `<path d="${outline}"/>`, colour(lining), finish(lining));
    s += inside({ id, W, H, X, Y, half, th });
    s += `<rect x="${X + half - 26}" y="${Y}" width="52" height="${H}" fill="url(#o-fold)"/></g>`;
    s += cornerInitials(X, Y, W, H, 26);
    s += stitch(roundRect(X + 10, Y + 10, W - 20, H - 20, R - 8), th);
    s += `<path d="${outline}" fill="none" stroke="${edgeOf(ext)}" stroke-width="3.2"/>`;
    return { viewBox: `${X - 40} 0 ${W + 80} 470`, svg: s };
  }
  // Warden: three vertical pockets per side, stepped toward the fold; the back pocket's edge is nearest the centre.
  function drawWardenOpen(m) {
    return tallFrame(m, ({ id, W, H, X, Y, half }) => {
      let s = '';
      const centre = W * 0.085, strip = W * 0.065;
      for (const side of ['L', 'R']) {
        for (let i = 3; i >= 1; i--) {
          const part = `pocket${side}${i}`, c = colour(part), reach = half - centre - (3 - i) * strip;
          const x0 = side === 'L' ? X - 4 : X + W - reach, edgeX = side === 'L' ? X + reach : X + W - reach;
          s += `<g filter="url(#o-shadow)">${panel(id, `<rect x="${x0}" y="${Y - 4}" width="${reach + 4}" height="${H + 8}"/>`, c, finish(part))}</g>`;
          s += `<line x1="${edgeX}" y1="${Y}" x2="${edgeX}" y2="${Y + H}" stroke="${edgeOf(c)}" stroke-width="2.6"/>`;
        }
      }
      return s;
    });
  }
  // Sentinel Mk.II: a straight-edged backer on each side, then wavy 2-pocket panels (two on the left, one on the right).
  function drawMk2Open(m) {
    return tallFrame(m, ({ id, W, H, X, Y, half, th }) => {
      let s = '';
      const centre = W * 0.06, step = W * 0.055, scoop = 16;
      // top to bottom along the inner edge, one thumb scoop per pocket (upper and lower); dir -1 scoops left, +1 right
      const edgePath = (x, dir) => [[0.06, 0.44], [0.56, 0.94]].map(([t0, t1]) => {
        const d = scoop * dir, a = Y + H * t0, f = Y + H * t1, c = (a + f) / 2, q = (f - a) * 0.3;
        return `L${x},${a} C${x},${a + q} ${x + d},${c - q} ${x + d},${c} C${x + d},${c + q} ${x},${f - q} ${x},${f}`;
      }).join(' ');
      for (const side of ['L', 'R']) {
        const left = side === 'L', dir = left ? -1 : 1;
        const layers = left
          ? [[`backer${side}`, half - centre, false], [`mid${side}`, half - centre - step, true], [`panel${side}`, half - centre - 2 * step, true]]
          : [[`backer${side}`, half - centre, false], [`panel${side}`, half - centre - step, true]];
        for (const [part, reach, wavy] of layers) {
          const c = colour(part), ex = left ? X + reach : X + W - reach, outer = left ? X - 4 : X + W + 4;
          const edge = wavy ? edgePath(ex, dir) : '';
          const d = `M${outer},${Y - 4} L${ex},${Y - 4} ${edge} L${ex},${Y + H + 4} L${outer},${Y + H + 4} Z`;
          s += `<g filter="url(#o-shadow)">${panel(id, `<path d="${d}"/>`, c, finish(part))}</g>`;
          s += `<path d="M${ex},${Y} ${edge} L${ex},${Y + H}" fill="none" stroke="${edgeOf(c)}" stroke-width="2.6"/>`;
        }
        // stitch lines that form the card slots on the front panel
        const pw = half - centre - (left ? 2 : 1) * step, px = left ? X : X + W - pw;
        const at = (fx) => left ? px + pw * fx : px + pw * (1 - fx);
        if (left) {
          s += stitch(`M${at(0.3)},${Y + H * 0.14} V${Y + H * 0.38}`, th);
          s += stitch(`M${X + 10},${Y + H * 0.58} H${X + half - centre - step - 7}`, th); // across the front panel and into the middle one
        } else {
          s += stitch(`M${at(0.72)},${Y + H * 0.34} H${X + W - 10}`, th);
          s += stitch(`M${at(0.3)},${Y + H * 0.56} V${Y + H * 0.8}`, th);
        }
      }
      return s;
    });
  }
  function drawBifoldClosed(m) {
    // measured styles are drawn to scale: 440 units across the closed width
    const ppi = m.size ? 440 / m.size[0] : 0;
    const { W, H } = m.size ? { W: 440, H: Math.round(m.size[1] * ppi) } : (m.closed || { W: 440, H: 380 });
    const id = 'c', X = 40, Y = 40, R = 18;
    const ext = colour('exterior'), th = colour('thread'), edge = edgeOf(ext);
    // the fold (spine) is on the left: square there, rounded on the open edge
    const outline = `M${X + 6},${Y} H${X + W - R} Q${X + W},${Y} ${X + W},${Y + R} V${Y + H - R} Q${X + W},${Y + H} ${X + W - R},${Y + H} H${X + 6} Q${X},${Y + H} ${X},${Y + H - 6} V${Y + 6} Q${X},${Y} ${X + 6},${Y} Z`;
    let s = defs(id) + `<g filter="url(#c-drop)"><path d="${outline}" fill="${shade(ext, -0.2)}"/></g>`;
    s += panel(id, `<path d="${outline}"/>`, ext, finish('exterior'));
    s += `<path d="${outline}" fill="url(#c-spine)"/>`;
    const i = 10, r = R - 8;
    s += stitch(`M${X + 2},${Y + i} H${X + W - i - r} Q${X + W - i},${Y + i} ${X + W - i},${Y + i + r} V${Y + H - i - r} Q${X + W - i},${Y + H - i} ${X + W - i - r},${Y + H - i} H${X + 2}`, th);
    // maker's mark near the bottom-right corner (initials go inside, on a pocket)
    const cx = X + W - 84;
    s += stamp(id, cx - 34, Y + H - 112, 68, ext);
    s += `<path d="M${X + W - R},${Y} Q${X + W},${Y} ${X + W},${Y + R} V${Y + H - R} Q${X + W},${Y + H} ${X + W - R},${Y + H} M${X + 6},${Y} H${X + W - R} M${X + 6},${Y + H} H${X + W - R}" fill="none" stroke="${edge}" stroke-width="3.2"/>`;
    if (state.card && ppi) {
      // the card stands beside the wallet, bottoms lined up, at the same scale
      const cw = CARD[0] * ppi, ch = CARD[1] * ppi, cx = X + W + 40, cy = Y + H - ch;
      s += `<rect x="${cx}" y="${cy}" width="${cw}" height="${ch}" rx="${0.125 * ppi}" fill="rgba(233,226,210,.07)" stroke="rgba(233,226,210,.55)" stroke-width="2" stroke-dasharray="7 6"/>`;
      s += `<rect x="${cx + 0.35 * ppi}" y="${cy + 0.8 * ppi}" width="${0.45 * ppi}" height="${0.35 * ppi}" rx="4" fill="none" stroke="rgba(233,226,210,.35)" stroke-width="1.5"/>`;
      const font = `font-family="Inter,system-ui,sans-serif" fill="rgba(233,226,210,.75)" text-anchor="middle"`;
      s += `<text x="${cx + cw / 2}" y="${cy + ch / 2 + 4}" font-size="22" ${font}>Bank card</text>`;
      s += `<text x="${cx + cw / 2}" y="${cy + ch / 2 + 32}" font-size="16" ${font}>3.37 × 2.13 in</text>`;
      return { viewBox: `0 0 ${cx + cw + 40} ${H + 80}`, svg: s };
    }
    return { viewBox: `0 0 ${W + 80} ${H + 80}`, svg: s };
  }

  /* ---------- cardholder ---------- */
  // Cardholder: 2 pockets on each face plus the centre slot (5 pockets); front and back side by side.
  function drawCardholder() {
    const id = 'o', W = 370, H = 250, Y = 40, R = 16;
    const body = colour('exterior'), th = colour('thread');
    let s = defs(id);
    const card = (X, side) => {
      const outline = roundRect(X, Y, W, H, R), cid = `o-clip-${side}`;
      let c = `<clipPath id="${cid}"><path d="${outline}"/></clipPath>`;
      c += `<g filter="url(#o-drop)"><path d="${outline}" fill="${shade(body, -0.2)}"/></g>`;
      c += `<g clip-path="url(#${cid})">` + panel(id, `<path d="${outline}"/>`, body, finish('exterior'));
      const parts = side === 'front' ? ['chFront1', 'chFront2'] : ['chBack1', 'chBack2'];
      [[parts[0], Y + 58], [parts[1], Y + 110]].forEach(([part, top]) => {
        const pc = colour(part);
        c += `<g filter="url(#o-shadow)">${panel(id, `<rect x="${X}" y="${top}" width="${W}" height="${Y + H - top + 4}"/>`, pc, finish(part))}</g>`;
        c += `<line x1="${X}" y1="${top + 1}" x2="${X + W}" y2="${top + 1}" stroke="${edgeOf(pc)}" stroke-width="2.6"/>`;
      });
      c += `</g>`;
      const i = 10, r = R - 7;
      c += stitch(`M${X + i},${Y + 66} V${Y + H - i - r} Q${X + i},${Y + H - i} ${X + i + r},${Y + H - i} H${X + W - i - r} Q${X + W - i},${Y + H - i} ${X + W - i},${Y + H - i - r} V${Y + 66}`, th);
      if (side === 'back') {
        const low = colour(parts[1]);
        c += stamp(`${id}-${side}`, X + W / 2 - 30, Y + 128, 60, low);
      }
      c += `<path d="${outline}" fill="none" stroke="${edgeOf(body)}" stroke-width="3.2"/>`;
      c += `<text x="${X + W / 2}" y="${Y + H + 34}" text-anchor="middle" fill="#a9b0a7" font-family="Inter,system-ui,sans-serif" font-size="15" letter-spacing="2.5">${side.toUpperCase()}</text>`;
      return c;
    };
    s += card(85, 'front') + card(545, 'back');
    return { viewBox: '0 0 1000 340', svg: s };
  }

  /* ---------- vertical cardholder: 5 stepped pockets on the front, a middle pocket behind them, plain back ---------- */
  function drawVertical() {
    const id = 'o', W = 250, H = 390, Y = 45, R = 16;
    const body = colour('exterior'), th = colour('thread');
    let s = defs(id);
    const card = (X, side) => {
      const outline = roundRect(X, Y, W, H, R), cid = `o-clip-${side}`;
      let c = `<clipPath id="${cid}"><path d="${outline}"/></clipPath>`;
      c += `<g filter="url(#o-drop)"><path d="${outline}" fill="${shade(body, -0.2)}"/></g>`;
      c += `<g clip-path="url(#${cid})">` + panel(id, `<path d="${outline}"/>`, body, finish('exterior'));
      const parts = side === 'front' ? ['front1', 'front2', 'front3', 'front4', 'front5'] : [];
      parts.forEach((part, n) => {
        const top = Y + 62 + n * 50;
        const pc = colour(part);
        c += `<g filter="url(#o-shadow)">${panel(id, `<rect x="${X}" y="${top}" width="${W}" height="${Y + H - top + 4}"/>`, pc, finish(part))}</g>`;
        c += `<line x1="${X}" y1="${top + 1}" x2="${X + W}" y2="${top + 1}" stroke="${edgeOf(pc)}" stroke-width="2.6"/>`;
      });
      c += `</g>`;
      const i = 10, r = R - 7;
      // stitched all the way round on both faces
      c += stitch(roundRect(X + i, Y + i, W - 2 * i, H - 2 * i, r), th);
      if (side === 'back') {
        c += stamp(`${id}-${side}`, X + W / 2 - 40, Y + 120, 80, body);
      }
      c += `<path d="${outline}" fill="none" stroke="${edgeOf(body)}" stroke-width="3.2"/>`;
      c += `<text x="${X + W / 2}" y="${Y + H + 34}" text-anchor="middle" fill="#a9b0a7" font-family="Inter,system-ui,sans-serif" font-size="15" letter-spacing="2.5">${side.toUpperCase()}</text>`;
      return c;
    };
    s += card(170, 'front') + card(580, 'back');
    return { viewBox: '0 0 1000 480', svg: s };
  }

  /* ---------- render ---------- */
  function renderSpecs(m) {
    const prod = productOf(m), bits = [`<strong>${m.name}</strong>`];
    bits.push(m.size ? sizeText(m) : 'size to come');
    if (m.slots) bits.push(`${m.slots} card slots`);
    if (prod && prod.price != null) bits.push(`from $${prod.price} CAD`);
    const link = prod && prod.page ? ` <a href="${prod.page}">See the product page →</a>` : '';
    $('#wb-specs').innerHTML = bits.join(' · ') + '.' + link;
    const cardOk = m.kind === 'bifold' && !!m.size;
    $('#wb-card-wrap').hidden = !cardOk;
    $('#wb-card-none').hidden = cardOk || m.kind !== 'bifold';
  }
  function render() {
    const m = MODELS[state.model];
    renderSpecs(m);
    $('#wb-closed').classList.toggle('with-card', state.card && m.kind === 'bifold' && !!m.size);
    const vertical = m.kind !== 'bifold'; // cardholders show front and back side by side in one view
    const open = m.kind === 'bifold' ? drawBifoldOpen(m) : m.kind === 'vertical' ? drawVertical() : drawCardholder();
    const closed = m.kind === 'bifold' ? drawBifoldClosed(m) : { viewBox: '0 0 10 10', svg: '' };
    for (const [el, d] of [[$('#wb-open'), open], [$('#wb-closed'), closed]]) {
      el.setAttribute('viewBox', d.viewBox);
      el.innerHTML = d.svg;
    }
    const labels = document.querySelectorAll('.wb-view-label');
    labels[0].textContent = m.kind === 'bifold' ? 'Inside' : vertical ? 'Front and back' : 'Front';
    labels[1].textContent = m.kind === 'bifold' ? 'Outside' : 'Back';
    labels[1].hidden = vertical; $('#wb-closed').style.display = vertical ? 'none' : '';
    $('#wb-summary').innerHTML = `<strong>${m.name}</strong><br>` + summaryLines().map(l => l.replace(/^([^:]+):/, '<strong>$1:</strong>')).join('<br>');
    const notes = `Wallet builder design: ${m.name}\n${summaryLines().join('\n')}\nDesign link: ${shareUrl()}`;
    $('#wb-request').href = `commissions.html?product=${encodeURIComponent(m.name + ' (custom colours)')}&type=${encodeURIComponent('Wallet / card holder')}&notes=${encodeURIComponent(notes)}`;
    history.replaceState(null, '', '#' + encodeState());
  }
  function summaryLines() {
    const m = MODELS[state.model];
    const lines = Object.keys(m.parts).map(p => `${labelOf(p)}: ${byId(PART_INFO[p][1], state.parts[p])[1]}`);
    if (m.size) lines.unshift(`Size: ${sizeText(m)}`);
    if (initialsOn()) lines.push(`Initials: ${state.initials.trim().toUpperCase()}, stamped on ${labelOf(initialsPart()).toLowerCase()} (inside)`);
    lines.push(`Maker's mark: ${state.mark ? 'yes' : 'no'}`);
    return lines;
  }

  function syncPersonalise() {
    const bifold = MODELS[state.model].kind === 'bifold', n = MODELS[state.model].pockets;
    $('#wb-initials-wrap').hidden = !bifold;
    if (!bifold) return;
    document.querySelectorAll('[data-iside]').forEach(b => {
      b.setAttribute('aria-checked', String(b.dataset.iside === state.initialsSide));
      const m = MODELS[state.model], side = b.dataset.iside;
      b.textContent = labelOf(m.initialsPart ? m.initialsPart(side) : `pocket${side}${n}`).replace(/ \(.*\)$/, '');
    });
  }
  function buildControls() {
    syncPersonalise();
    $('#wb-models').innerHTML = Object.entries(MODELS).map(([key, m]) => `<button type="button" class="wb-model" data-model="${key}" aria-pressed="${key === state.model}">${m.name}</button>`).join('');
    const m = MODELS[state.model];
    $('#wb-parts').innerHTML = Object.keys(m.parts).map(part => {
      const list = PART_INFO[part][1], label = labelOf(part);
      const cur = byId(list, state.parts[part]);
      if (list !== LEATHERS) {
        return `<fieldset class="wb-group"><legend>${label} <span class="wb-choice" data-choice="${part}">${cur[1]}</span></legend>
          <div class="wb-swatches" role="radiogroup" aria-label="${label}">${list.map(([id, name, hex]) =>
            `<button type="button" class="wb-swatch is-thread" role="radio" aria-checked="${id === cur[0]}" aria-label="${name}" title="${name}" data-part="${part}" data-value="${id}" style="background:${hex}"></button>`).join('')}</div></fieldset>`;
      }
      // Leather panels: choose the leather first, then one of its colours.
      const type = cur[3];
      return `<fieldset class="wb-group"><legend>${label} <span class="wb-choice" data-choice="${part}">${cur[1]}</span></legend>
        <div class="wb-ltypes" role="radiogroup" aria-label="${label} leather">${Object.entries(LEATHER_TYPES).map(([t, L]) =>
          `<button type="button" class="wb-ltype" role="radio" aria-checked="${t === type}" data-part="${part}" data-ltype="${t}">${L.name}</button>`).join('')}</div>
        <div class="wb-swatches" role="radiogroup" aria-label="${label} colour">${LEATHERS.filter(x => x[3] === type).map(([id, name, hex, t, short]) =>
          `<button type="button" class="wb-swatch is-${LEATHER_TYPES[t].finish}" role="radio" aria-checked="${id === cur[0]}" aria-label="${name}" title="${short}" data-part="${part}" data-value="${id}" style="background-color:${hex}"></button>`).join('')}</div></fieldset>`;
    }).join('');
  }

  document.addEventListener('click', (e) => {
    const model = e.target.closest('.wb-model');
    if (model) {
      state.model = model.dataset.model;
      // keep colours the customer already picked where the new style has the same part
      const keep = state.parts; state.parts = { ...MODELS[state.model].parts };
      for (const p of Object.keys(state.parts)) if (keep[p]) state.parts[p] = keep[p];
      // Sentinel's 4th pocket takes the colour of the Classic's 3rd
      if (keep.pocketL3) for (const k of ['L', 'R']) if (`pocket${k}4` in state.parts && !keep[`pocket${k}4`]) state.parts[`pocket${k}4`] = keep[`pocket${k}3`];
      buildControls(); render(); return;
    }
    const side = e.target.closest('[data-iside]');
    if (side) { state.initialsSide = side.dataset.iside; syncPersonalise(); render(); return; }
    const lt = e.target.closest('.wb-ltype');
    if (lt && lt.dataset.part) {
      const part = lt.dataset.part, curName = byId(LEATHERS, state.parts[part])[4];
      const opts = LEATHERS.filter(x => x[3] === lt.dataset.ltype);
      state.parts[part] = (opts.find(x => x[4] === curName) || opts[0])[0];
      buildControls(); render();
      document.querySelector(`.wb-ltype[data-part="${part}"][data-ltype="${lt.dataset.ltype}"]`).focus();
      return;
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
    const sw = e.target.closest && e.target.closest('.wb-swatch, .wb-ltype');
    if (sw && sw.dataset.iside) return;
    if (!sw || !['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'].includes(e.key)) return;
    e.preventDefault();
    const all = [...sw.parentElement.children], i = all.indexOf(sw);
    const next = all[(i + (e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length];
    next.focus(); next.click();
  });
  $('#wb-initials').addEventListener('input', (e) => { state.initials = e.target.value.replace(/[^a-z0-9&.\- ]/gi, '').slice(0, 3); e.target.value = state.initials; render(); });
  $('#wb-mark').addEventListener('change', (e) => { state.mark = e.target.checked; render(); });
  $('#wb-card').addEventListener('change', (e) => { state.card = e.target.checked; render(); });

  /* ---------- share link and image download ---------- */
  function encodeState() {
    const q = new URLSearchParams({ m: state.model, ...state.parts });
    if (state.initials) { q.set('i', state.initials); q.set('is', state.initialsSide); }
    if (!state.mark) q.set('mark', '0');
    return q.toString();
  }
  function shareUrl() { return location.origin + location.pathname + '#' + encodeState(); }
  function loadState() {
    const q = new URLSearchParams(location.hash.slice(1));
    if (q.get('m') && MODELS[q.get('m')]) { state.model = q.get('m'); state.parts = { ...MODELS[state.model].parts }; }
    const legacy = { pocketsLeft: /^pocketL/, pocketsRight: /^pocketR/, pockets: /^chFront/ };
    for (const [old, re] of Object.entries(legacy)) if (q.get(old)) for (const p of Object.keys(state.parts)) if (re.test(p) && !q.get(p)) q.set(p, q.get(old));
    for (const p of Object.keys(state.parts)) {
      let v = q.get(p); const list = PART_INFO[p][1];
      if (v && list === LEATHERS && !v.includes('.')) v = 'buttero.' + v; // links made before leathers were split by type
      if (v && list.some(x => x[0] === v)) state.parts[p] = v;
    }
    if (q.get('i')) state.initials = q.get('i').replace(/[^a-z0-9&.\- ]/gi, '').slice(0, 3);
    if (q.get('is') === 'L' || q.get('is') === 'R') state.initialsSide = q.get('is');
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
      const single = MODELS[state.model].kind !== 'bifold'; // front and back are already in one view
      const a = await toImg($('#wb-open'), 1600), b = single ? null : await toImg($('#wb-closed'), 800);
      const pad = 60, c = document.createElement('canvas');
      c.width = 1600 + pad * 2; c.height = a.height + (b ? b.height + pad : 0) + pad * 2 + 70;
      const g = c.getContext('2d');
      g.fillStyle = '#0d1410'; g.fillRect(0, 0, c.width, c.height);
      g.drawImage(a, pad, pad); if (b) g.drawImage(b, (c.width - b.width) / 2, a.height + pad * 2);
      g.fillStyle = '#e9e2d2'; g.font = '28px Georgia, serif';
      g.fillText(`Rogue Artisan · ${MODELS[state.model].name}`, pad, c.height - pad);
      const link = document.createElement('a');
      link.download = `rogue-artisan-${state.model}-design.png`; link.href = c.toDataURL('image/png'); link.click();
    } catch (err) { alert('Sorry, the image could not be created in this browser.'); }
    finally { btn.disabled = false; }
  });

  loadState(); buildControls(); render();
})();
