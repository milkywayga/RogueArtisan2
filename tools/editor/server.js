#!/usr/bin/env node
/*
  Rogue Artisan local editor.
  Run from the repo root:  npm run dev   (or: node tools/editor/server.js)
  Then open http://localhost:4000

  - /                 the editor UI
  - /site/...         the site exactly as it is (what GitHub Pages will serve)
  - /__edit/...       the site with every piece of text made clickable/editable
  - /__api/...        save text, products and shop data, upload images, take screenshots

  Only for your own computer: it writes files in this folder. Nothing here is used by the live site.
*/
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFile } = require('child_process');
const { applyProductsToPages } = require('./seo');
const { buildJournal, MARK: JOURNAL_MARK } = require('./journal');

const ROOT = path.resolve(__dirname, '..', '..');
const EDITOR_DIR = __dirname;
const SCREENS_DIR = path.join(EDITOR_DIR, '.screens');
const PORT = Number(process.env.PORT) || 4000;
const HOST = process.env.HOST || '127.0.0.1';

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.gif': 'image/gif', '.ico': 'image/x-icon', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8',
};

/* ---------- HTML text runs ----------
   The page source is split into tags and the text between them. Every text run inside <body> that is
   not just whitespace (and not inside script/style/svg/etc.) gets a number. The editor wraps each one in
   <ra-t data-ra="N"> so it can be clicked; saving replaces run N in the source file and nothing else. */
const TAG_RE = /<!--[\s\S]*?-->|<![^>]*>|<\/?[a-zA-Z][\w:-]*(?:\s+[^\s"'>\/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>]+))?)*\s*\/?>/g;
const RAW = new Set(['script', 'style', 'textarea', 'title', 'svg', 'select', 'noscript', 'template']);

function scan(html) {
  const runs = [], imgs = [];
  let last = 0, inBody = false, rawUntil = null, m;
  TAG_RE.lastIndex = 0;
  const handleText = (start, end) => {
    if (!inBody || rawUntil || end <= start) return;
    const text = html.slice(start, end);
    if (!text.trim()) return;
    const lead = text.length - text.trimStart().length;
    const trail = text.length - text.trimEnd().length;
    runs.push({ start: start + lead, end: end - trail });
  };
  while ((m = TAG_RE.exec(html))) {
    handleText(last, m.index);
    last = TAG_RE.lastIndex;
    const tag = m[0];
    if (tag.startsWith('<!')) continue;
    const nm = /^<(\/?)([a-zA-Z][\w:-]*)/.exec(tag);
    const closing = nm[1] === '/';
    const name = nm[2].toLowerCase();
    if (rawUntil) { if (closing && name === rawUntil) rawUntil = null; continue; }
    if (name === 'body') { inBody = !closing; continue; }
    // <img> tags in the body: numbered so a photo can be dropped onto one and replace its src.
    if (name === 'img' && inBody && !closing) imgs.push({ start: m.index, end: TAG_RE.lastIndex });
    if (!closing && RAW.has(name) && !tag.endsWith('/>')) rawUntil = name;
  }
  handleText(last, html.length);
  return { runs, imgs };
}
const textRuns = (html) => scan(html).runs;

/* Read or set one attribute inside a single tag's source text. */
const ATTR_RE = (name) => new RegExp(`(\\s${name}\\s*=\\s*)("[^"]*"|'[^']*'|[^\\s"'>]+)`, 'i');
function getAttr(tag, name) {
  const m = ATTR_RE(name).exec(tag);
  return m ? m[2].replace(/^["']|["']$/g, '').replace(/&quot;/g, '"').replace(/&amp;/g, '&') : null;
}
function setAttr(tag, name, value) {
  const v = '"' + String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;') + '"';
  if (ATTR_RE(name).test(tag)) return tag.replace(ATTR_RE(name), (_, pre) => pre + v);
  return tag.replace(/\s*\/?>$/, (end) => ` ${name}=${v}${end}`);
}

const hashOf = (s) => crypto.createHash('sha1').update(s).digest('hex').slice(0, 16);
const escapeText = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\u00a0/g, '&nbsp;');

function editableHtml(html) {
  const { runs, imgs } = scan(html);
  const inserts = [];
  runs.forEach((r, i) => { inserts.push({ at: r.start, text: `<ra-t data-ra="${i}">` }, { at: r.end, text: '</ra-t>' }); });
  imgs.forEach((t, i) => inserts.push({ at: t.start + 4, text: ` data-ra-img="${i}"` }));
  inserts.sort((a, b) => a.at - b.at);
  let out = '', pos = 0;
  for (const ins of inserts) { out += html.slice(pos, ins.at) + ins.text; pos = ins.at; }
  out += html.slice(pos);
  const inject = `<script>window.__RA_HASH=${JSON.stringify(hashOf(html))};</script><script src="/__editor/inject.js"></script>`;
  return out.includes('</body>') ? out.replace(/<\/body>(?![\s\S]*<\/body>)/i, inject + '</body>') : out + inject;
}

/* ---------- files ---------- */
function siteFile(rel) {
  const clean = decodeURIComponent(rel.split('?')[0]).replace(/^\/+/, '') || 'index.html';
  const full = path.resolve(ROOT, clean);
  if (full !== ROOT && !full.startsWith(ROOT + path.sep)) return null;
  const parts = path.relative(ROOT, full).split(path.sep);
  if (parts.some(p => p.startsWith('.')) || parts[0] === 'node_modules' || parts[0] === 'tools') return null;
  return full;
}

function htmlPageFile(name) {
  if (!/^[\w.-]+\.html$/.test(name || '')) throw httpError(400, 'Bad page name');
  const full = path.join(ROOT, name);
  if (!fs.existsSync(full)) throw httpError(404, 'No such page');
  return full;
}

function listPages() {
  return fs.readdirSync(ROOT).filter(f => f.endsWith('.html')).map(file => {
    const html = fs.readFileSync(path.join(ROOT, file), 'utf8');
    if (html.includes(JOURNAL_MARK)) return null; // Journal pages are built from the Journal tab, not edited here
    const title = (/<title>([\s\S]*?)<\/title>/i.exec(html) || [])[1] || file;
    const redirect = /http-equiv=["']refresh["']/i.test(html);
    return { file, title: title.replace(/\s+/g, ' ').trim(), redirect };
  }).filter(Boolean).sort((a, b) => order(a.file) - order(b.file) || a.file.localeCompare(b.file));
}
const order = (f) => ({ 'index.html': 0, 'shop.html': 1, 'commissions.html': 2, 'catalogue.html': 3 }[f] ?? 9);

/* products.js / shop-items.js hold a JSON array after "window.NAME =" */
const DATA = {
  products: { file: 'products.js', varName: 'ROGUE_PRODUCTS' },
  shop: { file: 'shop-items.js', varName: 'ROGUE_SHOP_ITEMS' },
  journal: { file: 'journal.js', varName: 'ROGUE_JOURNAL' },
};
function readData(kind) {
  const d = DATA[kind];
  if (!d) throw httpError(400, 'Unknown data');
  const src = fs.readFileSync(path.join(ROOT, d.file), 'utf8');
  const m = new RegExp(`^([\\s\\S]*?window\\.${d.varName}\\s*=\\s*)(\\[[\\s\\S]*\\])(\\s*;?\\s*)$`).exec(src);
  if (!m) throw httpError(500, `${d.file} is not in the expected format (window.${d.varName} = [ ... ];)`);
  return { items: JSON.parse(m[2]), head: m[1], tail: m[3] || ';\n' };
}
function writeData(kind, items) {
  if (!Array.isArray(items)) throw httpError(400, 'Expected a list');
  const { head, tail } = readData(kind);
  fs.writeFileSync(path.join(ROOT, DATA[kind].file), head + JSON.stringify(items, null, 2) + tail);
}

/* Save an uploaded photo under images/..., never overwriting an existing file. Returns the site path. */
function saveImage(buf, originalName, folder) {
  const original = originalName || 'photo.jpg';
  const ext = (path.extname(original).toLowerCase().match(/^\.(jpe?g|png|webp|gif|avif)$/) || [])[0];
  if (!ext) throw httpError(400, 'Use a JPG, PNG, WebP or GIF photo');
  const rel = path.posix.normalize(folder || 'images/products');
  if (!/^images(\/|$)/.test(rel) || rel.includes('..')) throw httpError(400, 'Bad folder');
  const dir = path.join(ROOT, rel);
  fs.mkdirSync(dir, { recursive: true });
  const base = path.basename(original, path.extname(original)).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'photo';
  let name = base + ext, n = 2;
  while (fs.existsSync(path.join(dir, name))) name = `${base}-${n++}${ext}`;
  fs.writeFileSync(path.join(dir, name), buf);
  return `${rel}/${name}`;
}

/* ---------- product page galleries: add, remove and reorder photos ---------- */
function readGallery(html) {
  const start = html.indexOf('<div class="gallery-thumbnails"');
  if (start < 0) throw httpError(400, 'This page has no photo gallery.');
  const open = html.indexOf('>', start) + 1;
  const end = html.indexOf('</div>', open); // the thumbnail buttons hold no <div>s
  const region = html.slice(open, end);
  const indent = (/\n([ \t]*)<button/.exec(region) || [, '    '])[1];
  const closeIndent = (/\n([ \t]*)$/.exec(region) || [, '  '])[1];
  const photos = [...region.matchAll(/<button class="gallery-thumb[\s\S]*?<\/button>/g)].map(m => {
    const imgTag = (/<img\b[^>]*>/.exec(m[0]) || [''])[0];
    const btnTag = (/<button\b[^>]*>/.exec(m[0]) || [''])[0];
    return { src: getAttr(imgTag, 'src') || '', label: getAttr(btnTag, 'aria-label') || '' };
  });
  return { open, end, indent, closeIndent, photos };
}
const escapeAttr = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
function writeGallery(html, g, photos) {
  if (!photos.length) throw httpError(400, 'A gallery needs at least one photo.');
  const buttons = photos.map((ph, i) => `${g.indent}<button class="gallery-thumb${i ? '' : ' active'}" type="button" data-photo-index="${i}" aria-label="${escapeAttr(ph.label || `Show photo ${i + 1}`)}" aria-pressed="${i ? 'false' : 'true'}">\n`
    + `${g.indent}  <img src="${escapeAttr(ph.src)}" alt="" loading="lazy">\n`
    + `${g.indent}  <span class="gallery-thumb-placeholder">Photo ${i + 1}</span>\n`
    + `${g.indent}</button>`).join('\n');
  let out = html.slice(0, g.open) + '\n' + buttons + '\n' + g.closeIndent + html.slice(g.end);
  // The big photo starts on the first thumbnail, and the counter shows the new total.
  out = out.replace(/<img\b[^>]*\bdata-main-image\b[^>]*>/, (tag) => setAttr(tag, 'src', photos[0].src));
  out = out.replace(/(<div class="gallery-count"[^>]*>)[^<]*(<\/div>)/, (m, a, b) => `${a}1 / ${photos.length}${b}`);
  return out;
}

/* ---------- screenshots (the Chrome visualizer) ---------- */
const DEVICES = {
  desktop: { viewport: { width: 1440, height: 900 } },
  tablet: { viewport: { width: 820, height: 1180 }, isMobile: true, hasTouch: true },
  phone: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
};
async function launchChrome() {
  let playwright;
  try { playwright = require('playwright'); } catch {
    try { playwright = require(require.resolve('playwright', { paths: [ROOT] })); } catch {
      throw httpError(501, 'Playwright is not installed. Run:  npm install  then  npx playwright install chromium');
    }
  }
  const tries = [{ channel: 'chrome' }, {}];
  if (process.env.CHROME_PATH) tries.unshift({ executablePath: process.env.CHROME_PATH });
  let lastErr;
  for (const opts of tries) {
    try { return await playwright.chromium.launch(opts); } catch (e) { lastErr = e; }
  }
  throw httpError(501, 'Could not start Chrome/Chromium: ' + String(lastErr && lastErr.message).split('\n')[0]);
}
async function takeScreenshots({ pages, devices, fullPage }) {
  const browser = await launchChrome();
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const dir = path.join(SCREENS_DIR, stamp);
  fs.mkdirSync(dir, { recursive: true });
  const shots = [];
  try {
    for (const dev of devices) {
      const ctx = await browser.newContext({ ...DEVICES[dev], deviceScaleFactor: 1 });
      for (const file of pages) {
        htmlPageFile(file);
        const page = await ctx.newPage();
        const errors = [];
        page.on('pageerror', e => errors.push(e.message));
        page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
        page.on('response', r => { if (r.status() >= 400) errors.push(`${r.status()} ${new URL(r.url()).pathname}`); });
        await page.goto(`http://${HOST}:${PORT}/site/${file}`, { waitUntil: 'networkidle', timeout: 30000 }).catch(e => errors.push(e.message));
        const name = `${file.replace(/\.html$/, '')}-${dev}.png`;
        await page.screenshot({ path: path.join(dir, name), fullPage: !!fullPage });
        shots.push({ file, device: dev, src: `/__screens/${stamp}/${name}`, errors: [...new Set(errors)] });
        await page.close();
      }
      await ctx.close();
    }
  } finally { await browser.close(); }
  return { stamp, shots };
}

/* ---------- http ---------- */
function httpError(status, message) { const e = new Error(message); e.status = status; return e; }
function send(res, status, body, type = 'application/json') {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}
function readBody(req, limit = 25 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = []; let size = 0;
    req.on('data', c => { size += c.length; if (size > limit) { reject(httpError(413, 'Too large')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}
const readJson = async (req) => JSON.parse((await readBody(req)).toString('utf8') || '{}');
function serveFile(res, full) {
  if (!full || !fs.existsSync(full) || !fs.statSync(full).isFile()) return send(res, 404, 'Not found', 'text/plain');
  send(res, 200, fs.readFileSync(full), TYPES[path.extname(full).toLowerCase()] || 'application/octet-stream');
}
function gitStatus() {
  return new Promise(resolve => execFile('git', ['status', '--porcelain'], { cwd: ROOT }, (err, out) => {
    if (err) return resolve({ available: false, files: [] });
    resolve({ available: true, files: out.split('\n').filter(Boolean).map(l => ({ state: l.slice(0, 2).trim(), file: l.slice(3) })) });
  }));
}


/* ---------- GitHub sync ----------
   Keeps this folder and GitHub in step, both ways, so edits made here and changes Claude pushes meet:
   1. anything saved in the editor is committed,
   2. new commits on GitHub are merged in (the preview then reloads),
   3. local commits are pushed.
   If both sides changed the same lines, the merge is undone, your edits are pushed to a separate
   branch (editor-conflict-...) so nothing is lost, and auto-sync pauses until you press Sync now.
   Turn it off with:  set RA_SYNC=0  (PowerShell: $env:RA_SYNC=0) before npm run dev. */
const SYNC_EVERY_MS = 20000;
const sync = {
  enabled: process.env.RA_SYNC !== '0', paused: false, busy: false,
  state: 'starting', message: 'Connecting to GitHub…', last: null, version: 0, pulled: [], branch: null,
};
function git(args) {
  return new Promise(resolve => execFile('git', args, { cwd: ROOT, env: { ...process.env, GIT_TERMINAL_PROMPT: '0' }, maxBuffer: 20 * 1024 * 1024 },
    (err, out, errOut) => resolve({ code: err ? (err.code || 1) : 0, out: String(out || ''), err: String(errOut || (err && err.message) || '') })));
}
let identity = null;
async function commitArgs() {
  if (identity === null) {
    const email = (await git(['config', 'user.email'])).out.trim();
    identity = email ? [] : ['-c', 'user.name=Rogue Artisan editor', '-c', 'user.email=editor@rogueartisan.local'];
  }
  return identity;
}
const setSync = (state, message) => { sync.state = state; sync.message = message; sync.last = new Date().toISOString(); };
const firstLine = (t) => (t.trim().split('\n').filter(l => !/^hint:/.test(l)).pop() || '').slice(0, 200);

async function syncOnce(manual) {
  if (sync.busy || (!manual && (!sync.enabled || sync.paused))) return;
  sync.busy = true;
  if (manual) sync.paused = false;
  try {
    const branch = (await git(['rev-parse', '--abbrev-ref', 'HEAD'])).out.trim();
    sync.branch = branch;
    if (!branch || branch === 'HEAD') return setSync('off', 'Not on a branch; sync is off.');
    if ((await git(['rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{u}'])).code) return setSync('off', `Branch ${branch} is not linked to GitHub; sync is off.`);

    // Never commit in the middle of an unfinished merge, or files that still hold clash markers.
    const gitDir = (await git(['rev-parse', '--git-dir'])).out.trim();
    const unmerged = (await git(['diff', '--name-only', '--diff-filter=U'])).out.split('\n').filter(Boolean);
    if (unmerged.length || fs.existsSync(path.resolve(ROOT, gitDir, 'MERGE_HEAD'))) {
      sync.paused = true;
      return setSync('conflict', `A merge is unfinished${unmerged.length ? ' in ' + unmerged.join(', ') : ''}. Auto-sync paused so nothing half-merged is sent. Ask Claude for the steps to finish it.`);
    }

    // 1. Commit what was saved in the editor.
    const status = (await git(['status', '--porcelain'])).out.split('\n').filter(Boolean);
    if (status.length) {
      const files = status.map(l => l.slice(3).replace(/^"|"$/g, '')).filter(Boolean);
      const marked = files.filter(f => /\.(html|js|css|xml|txt|md|json)$/i.test(f) && fs.existsSync(path.join(ROOT, f))
        && /^(<{7}|>{7})( |$)|^={7}$/m.test(fs.readFileSync(path.join(ROOT, f), 'utf8')));
      if (marked.length) {
        sync.paused = true;
        return setSync('conflict', `${marked.join(', ')} still contains clash markers (<<<<<<<). Auto-sync paused. Ask Claude to help clean it up.`);
      }
      await git(['add', '-A']);
      const msg = `Editor: update ${files.slice(0, 4).join(', ')}${files.length > 4 ? ` and ${files.length - 4} more` : ''}`;
      const c = await git([...(await commitArgs()), 'commit', '-q', '-m', msg]);
      if (c.code) return setSync('error', 'Could not commit: ' + firstLine(c.err || c.out));
    }

    // 2. Bring in what is new on GitHub.
    const f = await git(['fetch', '--quiet', 'origin', branch]);
    if (f.code) return setSync('offline', 'Could not reach GitHub: ' + firstLine(f.err));
    const counts = (await git(['rev-list', '--left-right', '--count', '@{u}...HEAD'])).out.trim().split(/\s+/).map(Number);
    let [behind, ahead] = counts;
    if (behind) {
      const before = (await git(['rev-parse', 'HEAD'])).out.trim();
      const m = await git([...(await commitArgs()), 'merge', '--no-edit', '-q', '@{u}']);
      if (m.code) {
        await git(['merge', '--abort']);
        const side = `editor-conflict-${new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '')}`;
        const sp = await git(['push', '-q', 'origin', `HEAD:refs/heads/${side}`]);
        sync.paused = true;
        return setSync('conflict', sp.code
          ? 'Your edits and GitHub changed the same text. Auto-sync paused. Ask Claude to help combine them.'
          : `Your edits and GitHub changed the same text. Your version is saved on GitHub as "${side}". Ask Claude to combine them, then press Sync now.`);
      }
      sync.pulled = (await git(['diff', '--name-only', before, 'HEAD'])).out.split('\n').filter(Boolean);
      sync.version++;
      ahead = Number((await git(['rev-list', '--count', '@{u}..HEAD'])).out.trim()) || 0;
    }

    // 3. Send local commits to GitHub.
    if (ahead) {
      const ps = await git(['push', '-q', 'origin', `HEAD:${branch}`]);
      if (ps.code) return setSync('error', 'Could not send your edits to GitHub. Run "git push" once in PowerShell to sign in. (' + firstLine(ps.err) + ')');
    }
    const when = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    setSync('ok', behind && ahead ? `Got updates and sent your edits · ${when}` : behind ? `Got updates from GitHub · ${when}` : ahead ? `Sent your edits to GitHub · ${when}` : `Up to date with GitHub · ${when}`);
  } catch (e) {
    setSync('error', 'Sync failed: ' + e.message);
  } finally { sync.busy = false; }
}
let syncSoonTimer = null;
const syncSoon = () => { clearTimeout(syncSoonTimer); syncSoonTimer = setTimeout(() => syncOnce(false), 4000); };

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const p = url.pathname;
  try {
    // Only answer pages opened from this computer.
    const origin = req.headers.origin;
    if (req.method !== 'GET' && origin && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) throw httpError(403, 'Forbidden');

    if (p === '/') return serveFile(res, path.join(EDITOR_DIR, 'editor.html'));
    if (p.startsWith('/__editor/')) return serveFile(res, path.join(EDITOR_DIR, path.basename(p)));
    if (p.startsWith('/__screens/')) {
      const full = path.resolve(SCREENS_DIR, p.slice('/__screens/'.length));
      if (!full.startsWith(SCREENS_DIR + path.sep)) throw httpError(400, 'Bad path');
      return serveFile(res, full);
    }
    if (p === '/site' || p === '/__edit') { res.writeHead(302, { Location: p + '/index.html' }); return res.end(); }
    if (p.startsWith('/site/')) return serveFile(res, siteFile(p.slice(6)));
    if (p.startsWith('/__edit/')) {
      const full = siteFile(p.slice(8));
      if (full && full.endsWith('.html') && fs.existsSync(full)) return send(res, 200, editableHtml(fs.readFileSync(full, 'utf8')), TYPES['.html']);
      return serveFile(res, full);
    }

    if (p === '/__api/pages') return send(res, 200, listPages());
    if (p === '/__api/git') return send(res, 200, await gitStatus());
    if (p === '/__api/sync' && req.method === 'GET') return send(res, 200, { ...sync, busy: sync.busy });
    if (p === '/__api/sync' && req.method === 'POST') {
      const body = await readJson(req);
      if (typeof body.enabled === 'boolean') sync.enabled = body.enabled;
      if (body.now) await syncOnce(true);
      return send(res, 200, { ...sync });
    }

    if (p === '/__api/text' && req.method === 'POST') {
      const { file, hash, edits } = await readJson(req);
      const full = htmlPageFile(file);
      const html = fs.readFileSync(full, 'utf8');
      if (hash !== hashOf(html)) throw httpError(409, `${file} changed on disk since it was opened. Reload the page and make the edit again.`);
      const runs = textRuns(html);
      const changes = (edits || []).map(e => ({ run: runs[e.i], text: e.text })).filter(c => c.run);
      if (changes.length !== (edits || []).length) throw httpError(400, 'Some edits did not match the page; reload and retry.');
      changes.sort((a, b) => b.run.start - a.run.start);
      let out = html;
      for (const c of changes) out = out.slice(0, c.run.start) + escapeText(c.text.replace(/\s*\n\s*/g, ' ')) + out.slice(c.run.end);
      fs.writeFileSync(full, out); syncSoon();
      return send(res, 200, { ok: true, saved: changes.length, hash: hashOf(out) });
    }

    const dm = /^\/__api\/data\/(products|shop|journal)$/.exec(p);
    const dataHash = (kind) => hashOf(fs.readFileSync(path.join(ROOT, DATA[kind].file), 'utf8'));
    if (dm && req.method === 'GET') return send(res, 200, { items: readData(dm[1]).items, hash: dataHash(dm[1]) });
    if (dm && req.method === 'POST') {
      const body = await readJson(req);
      if (body.hash && body.hash !== dataHash(dm[1])) throw httpError(409, `${DATA[dm[1]].file} was updated (by Claude or another window) since you opened it. Your unsaved changes here would overwrite that. Reload this tab and make them again.`);
      if (dm[1] === 'journal') {
        const { validId } = require('./journal');
        const bad = (body.items || []).find(x => !validId(x.id));
        if (bad) throw httpError(400, `“${bad.name || bad.id}” needs a web address made of lowercase letters, numbers and dashes, e.g. pueblo-olmo-bifold.`);
      }
      writeData(dm[1], body.items); if (dm[1] === 'products') applyProductsToPages(ROOT); if (dm[1] === 'journal') buildJournal(ROOT); syncSoon();
      return send(res, 200, { ok: true, hash: dataHash(dm[1]) });
    }

    if (p === '/__api/image' && req.method === 'POST') {
      // A photo dropped onto the page in the editor. Either an <img> in a page file (target=page)
      // or a Catalogue / Shop card (target=products|shop), whose photo lives in the data file.
      const q = url.searchParams;
      const target = q.get('target') || 'page';
      const body = await readBody(req);
      if (!body.length) throw httpError(400, 'Empty file');
      if (target === 'page') {
        const file = q.get('file');
        const full = htmlPageFile(file);
        const html = fs.readFileSync(full, 'utf8');
        if (q.get('hash') !== hashOf(html)) throw httpError(409, `${file} changed on disk since it was opened. Reload the page and drop the photo again.`);
        const { imgs } = scan(html);
        const indices = (q.get('i') || '').split(',').map(Number);
        if (!indices.length || indices.some(i => !imgs[i])) throw httpError(400, 'That image was not found in the page; reload and retry.');
        const firstSrc = getAttr(html.slice(imgs[indices[0]].start, imgs[indices[0]].end), 'src') || '';
        const folder = /^images\//.test(firstSrc) && !/^[a-z]+:/i.test(firstSrc) ? path.posix.dirname(firstSrc) : 'images/products';
        const saved = saveImage(body, q.get('name'), folder);
        const alt = q.get('alt');
        let out = html;
        for (const i of [...indices].sort((a, b) => imgs[b].start - imgs[a].start)) {
          let tag = out.slice(imgs[i].start, imgs[i].end);
          tag = setAttr(tag, 'src', saved);
          if (alt != null && getAttr(tag, 'alt') !== null && getAttr(tag, 'alt') !== '') tag = setAttr(tag, 'alt', alt);
          out = out.slice(0, imgs[i].start) + tag + out.slice(imgs[i].end);
        }
        fs.writeFileSync(full, out); syncSoon();
        return send(res, 200, { ok: true, path: saved, hash: hashOf(out) });
      }
      if (!DATA[target]) throw httpError(400, 'Unknown target');
      const { items } = readData(target);
      const item = items.find(x => String(x.id) === q.get('id'));
      if (!item) throw httpError(404, 'That item was not found in ' + DATA[target].file);
      item.image = saveImage(body, q.get('name'), 'images/products');
      writeData(target, items); if (target === 'products') applyProductsToPages(ROOT); syncSoon();
      return send(res, 200, { ok: true, path: item.image });
    }

    if (p === '/__api/gallery' && req.method === 'POST') {
      // Gallery changes on a product page: add=upload a new photo at the end, remove, or move one slot left/right.
      const q = url.searchParams;
      const file = q.get('file');
      const full = htmlPageFile(file);
      const html = fs.readFileSync(full, 'utf8');
      if (q.get('hash') !== hashOf(html)) throw httpError(409, `${file} changed on disk since it was opened. Reload the page and try again.`);
      const g = readGallery(html);
      const photos = g.photos.slice();
      const action = q.get('action');
      const index = Number(q.get('index'));
      let saved = null;
      if (action === 'add') {
        const body = await readBody(req);
        if (!body.length) throw httpError(400, 'Empty file');
        // Product photos go in images/products/ (or a subfolder of it the gallery already uses).
        const inProducts = photos.find(ph => /^images\/products\//.test(ph.src));
        saved = saveImage(body, q.get('name'), inProducts ? path.posix.dirname(inProducts.src) : 'images/products');
        const label = (q.get('alt') || '').trim();
        photos.push({ src: saved, label: `Show ${label || 'another view'}` });
      } else if (action === 'remove') {
        if (!photos[index]) throw httpError(400, 'That photo was not found; reload and retry.');
        if (photos.length === 1) throw httpError(400, 'A gallery needs at least one photo. Replace this one instead (drop a photo on it).');
        photos.splice(index, 1);
      } else if (action === 'move') {
        const to = index + (q.get('dir') === 'left' ? -1 : 1);
        if (!photos[index] || !photos[to]) throw httpError(400, 'That photo cannot move further.');
        [photos[index], photos[to]] = [photos[to], photos[index]];
      } else throw httpError(400, 'Unknown gallery action');
      const out = writeGallery(html, g, photos);
      fs.writeFileSync(full, out); syncSoon();
      return send(res, 200, { ok: true, path: saved, count: photos.length, hash: hashOf(out) });
    }

    if (p === '/__api/upload' && req.method === 'POST') {
      const folder = url.searchParams.get('folder') === 'journal' ? 'images/journal' : 'images/products';
      return send(res, 200, { ok: true, path: saveImage(await readBody(req), url.searchParams.get('name'), folder) });
    }

    if (p === '/__api/screenshots' && req.method === 'POST') {
      const body = await readJson(req);
      const devices = (body.devices || ['desktop', 'phone']).filter(d => DEVICES[d]);
      const pages = (body.pages && body.pages.length ? body.pages : listPages().filter(x => !x.redirect).map(x => x.file));
      return send(res, 200, await takeScreenshots({ pages, devices, fullPage: body.fullPage !== false }));
    }

    throw httpError(404, 'Not found');
  } catch (e) {
    send(res, e.status || 500, { error: e.message });
  }
});

if (require.main === module) {
  server.listen(PORT, HOST, () => {
    console.log(`\n  Rogue Artisan editor:  http://localhost:${PORT}\n  Site preview:          http://localhost:${PORT}/site/\n\n  Edits are saved straight into the files in ${ROOT}\n  GitHub sync: ${sync.enabled ? 'on (every ' + SYNC_EVERY_MS / 1000 + 's)' : 'off'}\n  Press Ctrl+C to stop.\n`);
    if (sync.enabled) { syncOnce(false); setInterval(() => syncOnce(false), SYNC_EVERY_MS); }
  });
}
module.exports = { scan, textRuns, editableHtml, hashOf, setAttr, getAttr };
