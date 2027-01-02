/*
  Builds the Journal from journal.js (window.ROGUE_JOURNAL = [ ...posts ]):
    - journal.html                the list of posts
    - journal-<id>.html           one page per post (photo gallery, story, links to commission / design)
    - sitemap.xml                 the post pages, between <!-- journal:start --> and <!-- journal:end -->
    - the menu on every page      a "Journal" link, shown once there is at least one published post
    - index.html                  "From the journal": the 3 newest posts, between <!-- journal-home:start/end -->
  Pages it made carry <meta name="generator" content="rogue-journal">; a post that is deleted or set to
  Draft has its page removed. The editor runs this after every Journal save. By hand:  node tools/editor/journal.js
*/
const fs = require('fs');
const path = require('path');

const SITE = 'https://rogueartisan.ca/';
const ROOT = path.resolve(__dirname, '..', '..');
const MARK = '<meta name="generator" content="rogue-journal">';
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const validId = (id) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id || '');
const fileOf = (p) => `journal-${p.id}.html`;
const urlOf = (p) => `${SITE}journal-${p.id}`;
const abs = (src) => /^https?:/.test(src) ? src : SITE + String(src).replace(/^\/+/, '');
function niceDate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
  return m ? `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]} ${m[1]}` : '';
}
const paragraphs = (body) => String(body || '').split(/\n\s*\n/).map(t => t.replace(/\s*\n\s*/g, ' ').trim()).filter(Boolean);
/* Links in the story: [words](address). The address can be a page of this site (commissions.html,
   wallet-builder.html#m=classic, journal-some-post.html) or a full https:// link, which opens in a new tab.
   Anything else is left as plain text. */
const LINK_RE = /\[([^\]\n]+)\]\(([^)\s]+)\)/g;
function linkHref(url) {
  if (/^https?:\/\/[^\s"<>]+$/i.test(url)) return { href: url, external: !/^https?:\/\/(www\.)?rogueartisan\.ca(\/|$)/i.test(url) };
  if (/^mailto:[^\s"<>@]+@[^\s"<>]+$/i.test(url)) return { href: url, external: false };
  if (/^\/?[\w-]+(\.html)?([?#][^\s"<>]*)?$/.test(url)) return { href: url.replace(/^\//, ''), external: false };
  return null;
}
function richText(t) {
  let out = '', last = 0, m;
  LINK_RE.lastIndex = 0;
  while ((m = LINK_RE.exec(t))) {
    const link = linkHref(m[2]);
    if (!link) continue;
    out += esc(t.slice(last, m.index)) + `<a href="${esc(link.href)}"${link.external ? ' target="_blank" rel="noopener"' : ''}>${esc(m[1])}</a>`;
    last = m.index + m[0].length;
  }
  return out + esc(t.slice(last));
}
const plainText = (t) => String(t || '').replace(LINK_RE, '$1');
function describe(p) {
  const text = plainText(p.summary || paragraphs(p.body)[0] || '').trim();
  return text.length > 158 ? text.slice(0, 155).replace(/\s+\S*$/, '') + '…' : text;
}

function loadPosts(root) {
  const file = path.join(root, 'journal.js');
  if (!fs.existsSync(file)) return [];
  const m = /window\.ROGUE_JOURNAL\s*=\s*(\[[\s\S]*\])\s*;?\s*$/.exec(fs.readFileSync(file, 'utf8'));
  return m ? JSON.parse(m[1]) : [];
}
// Published posts, newest first.
function published(posts) {
  return posts.filter(p => !p.hidden && validId(p.id) && p.name)
    .map(p => ({ ...p, photos: (p.photos || []).filter(ph => ph && ph.src) }))
    .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
}

/* The site's own header (menu) and footer, taken from catalogue.html so the Journal always matches. */
function chrome(root) {
  const src = fs.readFileSync(path.join(root, 'catalogue.html'), 'utf8');
  const header = (/<header class="site-header">[\s\S]*?<\/header>/.exec(src) || [''])[0].replace(/ class="active"/g, '')
    .replace('<a href="journal.html">Journal</a>', '<a class="active" href="journal.html">Journal</a>');
  const footer = (/<footer class="footer">[\s\S]*?<\/footer>/.exec(src) || [''])[0];
  const icons = (src.match(/<link rel="(?:icon|apple-touch-icon|manifest)"[^>]*>/g) || []).join('\n');
  return { header, footer, icons };
}

function head({ title, description, url, image, type, jsonld, noindex }, c) {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
${MARK}
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
${noindex ? '<meta name="robots" content="noindex">\n' : ''}${c.icons}
<link rel="stylesheet" href="styles.css">
<link rel="canonical" href="${esc(url)}">
<meta property="og:type" content="${type}">
<meta property="og:site_name" content="Rogue Artisan">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(url)}">
${image ? `<meta property="og:image" content="${esc(image)}">\n<meta name="twitter:card" content="summary_large_image">\n` : ''}${jsonld ? `<script type="application/ld+json">${JSON.stringify(jsonld).replace(/</g, '\\u003c')}</script>\n` : ''}</head><body>
${c.header}
<main>`;
}
const tail = (c) => `</main>
${c.footer}
<script src="script.js"></script>
</body></html>
`;

const IG_PROFILE = 'https://www.instagram.com/rogue_artisan';
// A post's matching Instagram post (optional): only instagram.com post / reel links, without the tracking part.
function igUrl(p) {
  const m = /^https:\/\/(?:www\.)?instagram\.com\/(?:[\w.]+\/)?(p|reel|reels|tv)\/([\w-]+)/i.exec(String(p.instagram || '').trim());
  return m ? `https://www.instagram.com/${m[1].toLowerCase() === 'reels' ? 'reel' : m[1].toLowerCase()}/${m[2]}/` : '';
}
/* "Follow the bench": up to 6 recent Journal photos, each linking to its Instagram post (or the profile). */
function followSection(posts) {
  const tiles = [];
  for (const p of posts) for (const ph of p.photos) if (tiles.length < 6) tiles.push({ ph, href: igUrl(p) || IG_PROFILE, name: p.name });
  return `
<section class="section follow-ig"><div class="container">
  <div class="section-head"><div><div class="eyebrow">On Instagram</div><h2>Follow the bench</h2></div>
  <p>New builds, works in progress and the stories behind them. Follow <a href="${IG_PROFILE}" target="_blank" rel="noopener">@rogue_artisan</a> to see them first.</p></div>
${tiles.length ? `  <div class="ig-grid">
${tiles.map(t => `    <a class="ig-tile" href="${esc(t.href)}" target="_blank" rel="noopener" aria-label="${esc(t.name)} on Instagram"><img src="${esc(t.ph.src)}" alt="${esc(t.ph.alt || t.name)}" loading="lazy" decoding="async"></a>`).join('\n')}
  </div>` : ''}
  <div class="actions"><a class="btn btn-primary" href="${IG_PROFILE}" target="_blank" rel="noopener">Follow @rogue_artisan on Instagram</a></div>
</div></section>`;
}

function card(p) {
  const cover = p.photos[0];
  return `<a class="journal-card" href="${fileOf(p)}">
  <div class="journal-card-media">${cover ? `<img src="${esc(cover.src)}" alt="${esc(cover.alt || p.name)}" loading="lazy">` : ''}</div>
  <div class="journal-card-copy"><div class="eyebrow">${esc(niceDate(p.date))}</div><h3>${esc(p.name)}</h3><p>${esc(describe(p))}</p><span class="journal-more">Read the story →</span></div>
</a>`;
}

function gallery(p) {
  if (!p.photos.length) return '';
  const first = p.photos[0];
  return `<div class="product-gallery" data-product-gallery><div class="gallery-stage"><img class="gallery-main-image" src="${esc(first.src)}" alt="${esc(first.alt || p.name)}" data-main-image><div class="gallery-stage-placeholder" data-main-placeholder><span>${esc(p.name)}</span></div><button class="gallery-arrow gallery-prev" type="button" aria-label="Previous photo">‹</button><button class="gallery-arrow gallery-next" type="button" aria-label="Next photo">›</button><div class="gallery-count" aria-live="polite">1 / ${p.photos.length}</div></div><div class="gallery-thumbnails" aria-label="Photo thumbnails">
${p.photos.map((ph, i) => `    <button class="gallery-thumb${i ? '' : ' active'}" type="button" data-photo-index="${i}" aria-label="Show ${esc(ph.alt || `photo ${i + 1}`)}" aria-pressed="${i ? 'false' : 'true'}">
      <img src="${esc(ph.src)}" alt="" loading="lazy">
      <span class="gallery-thumb-placeholder">Photo ${i + 1}</span>
    </button>`).join('\n')}
</div></div>`;
}

function postPage(p, others, c, posts) {
  const description = describe(p), ig = igUrl(p);
  const jsonld = {
    '@context': 'https://schema.org', '@type': 'BlogPosting', headline: p.name, description,
    url: urlOf(p), mainEntityOfPage: urlOf(p),
    ...(p.date ? { datePublished: p.date, dateModified: p.updated || p.date } : {}),
    ...(p.photos.length ? { image: p.photos.map(ph => abs(ph.src)) } : {}),
    author: { '@type': 'Person', name: 'Gord', url: SITE },
    publisher: { '@type': 'Organization', name: 'Rogue Artisan', url: SITE, logo: { '@type': 'ImageObject', url: SITE + 'images/icon-512.png' } },
  };
  const paras = paragraphs(p.body).map(t => `<p>${richText(t)}</p>`).join('\n');
  return head({ title: `${p.name} | Rogue Artisan Journal`, description, url: urlOf(p), image: p.photos[0] && abs(p.photos[0].src), type: 'article', jsonld }, c) + `
<section class="page-hero product-hero"><div class="container">
  <div class="eyebrow"><a href="journal.html">Journal</a>${p.date ? ` · <time datetime="${esc(p.date)}">${esc(niceDate(p.date))}</time>` : ''}</div>
  <h1>${esc(p.name)}</h1>
  ${p.summary ? `<p class="lead">${esc(p.summary)}</p>` : ''}
</div></section>
<section class="section"><div class="container ${p.photos.length ? 'detail-layout' : 'journal-text-only'}">
  ${p.photos.length ? `<div class="detail-media">${gallery(p)}<p class="small gallery-note"><a class="gallery-instagram" href="${ig || IG_PROFILE}" target="_blank" rel="noopener">${ig ? 'See this post on Instagram →' : 'See more photos on Instagram →'}</a></p></div>` : ''}
  <div class="detail-copy journal-story">
    <div class="eyebrow">The story</div>
    ${paras}
    <div class="actions"><a class="btn btn-primary" href="commissions.html">Start a commission</a><a class="btn btn-secondary" href="wallet-builder.html">Design your wallet</a></div>
    ${ig ? `<p class="journal-ig"><a href="${ig}" target="_blank" rel="noopener">Like this build? See the post on Instagram and say hello →</a></p>` : ''}
    <p class="status-note" data-commission-status hidden></p>
  </div>
</div></section>
${followSection(posts)}
${others.length ? `<section class="section journal-more-section"><div class="container">
  <div class="eyebrow">More from the journal</div>
  <div class="journal-grid">
${others.map(card).join('\n')}
  </div>
  <div class="actions"><a class="btn btn-secondary" href="journal.html">All journal posts</a></div>
</div></section>` : ''}
` + tail(c);
}

function indexPage(posts, c) {
  const description = 'Stories from the Rogue Artisan bench in Vancouver, BC: recent custom wallets and commissions, the leathers they are made from, and how each piece came together.';
  return head({ title: 'Journal: Custom Leather Work from Vancouver | Rogue Artisan', description, url: SITE + 'journal', image: posts[0] && posts[0].photos[0] && abs(posts[0].photos[0].src), type: 'website', noindex: !posts.length,
    jsonld: posts.length ? { '@context': 'https://schema.org', '@type': 'Blog', name: 'Rogue Artisan Journal', url: SITE + 'journal', description,
      blogPost: posts.map(p => ({ '@type': 'BlogPosting', headline: p.name, url: urlOf(p), ...(p.date ? { datePublished: p.date } : {}) })) } : null }, c) + `
<section class="page-hero"><div class="container">
  <div class="eyebrow">Journal</div>
  <h1>Stories from the bench.</h1>
  <p class="lead">Recent commissions, new leathers, and how each piece came together, handmade in Vancouver, BC.</p>
</div></section>
<section class="section journal-list"><div class="container">
${posts.length ? `  <div class="journal-grid">
${posts.map(card).join('\n')}
  </div>` : '  <p class="lead">The first stories are on their way. In the meantime, see recent work on <a href="https://www.instagram.com/rogue_artisan" target="_blank" rel="noopener">Instagram</a>.</p>'}
</div></section>
${posts.length ? followSection(posts) : ''}
` + tail(c);
}

/* Journal link in the menu of every page: after Catalogue, before the Start a project button. */
function setMenuLink(root, show) {
  const changed = [];
  for (const f of fs.readdirSync(root).filter(f => f.endsWith('.html'))) {
    const full = path.join(root, f), html = fs.readFileSync(full, 'utf8');
    let out = html.replace(/<a(?: class="active")? href="journal\.html">Journal<\/a>/g, '');
    if (show) out = out.replace(/(<nav class="nav-links">[\s\S]*?)(<a class="nav-cta")/, (all, a, b) => a + '<a href="journal.html">Journal</a>' + b);
    if (f === 'journal.html' || f.startsWith('journal-')) out = out.replace('<a href="journal.html">Journal</a>', '<a class="active" href="journal.html">Journal</a>');
    if (out !== html) { fs.writeFileSync(full, out); changed.push(f); }
  }
  return changed;
}

/* Home page section with the newest posts (empty when there are none). */
function updateHome(root, posts) {
  const file = path.join(root, 'index.html');
  if (!fs.existsSync(file)) return false;
  const html = fs.readFileSync(file, 'utf8');
  const re = /<!-- journal-home:start -->[\s\S]*?<!-- journal-home:end -->/;
  if (!re.test(html)) return false;
  const section = posts.length ? `
<section class="section journal-home">
  <div class="container">
    <div class="section-head">
      <div><div class="eyebrow">From the journal</div><h2>Recent work from the bench</h2></div>
      <p>Commissions, new leathers and the stories behind them.</p>
    </div>
    <div class="journal-grid">
${posts.slice(0, 3).map(card).join('\n')}
    </div>
    <div class="featured-footer"><span></span><a href="journal.html">All journal posts&nbsp; →</a><span></span></div>
  </div>
</section>
` : '';
  const out = html.replace(re, `<!-- journal-home:start -->${section}<!-- journal-home:end -->`);
  if (out !== html) { fs.writeFileSync(file, out); return true; }
  return false;
}

function updateSitemap(root, posts) {
  const file = path.join(root, 'sitemap.xml');
  if (!fs.existsSync(file)) return false;
  const xml = fs.readFileSync(file, 'utf8');
  const lines = posts.length ? [`  <url><loc>${SITE}journal</loc></url>`, ...posts.map(p => `  <url><loc>${urlOf(p)}</loc>${p.date ? `<lastmod>${p.updated || p.date}</lastmod>` : ''}</url>`)] : [];
  const block = `  <!-- journal:start -->\n${lines.join('\n')}${lines.length ? '\n' : ''}  <!-- journal:end -->\n`;
  let out = /  <!-- journal:start -->[\s\S]*?<!-- journal:end -->\n/.test(xml)
    ? xml.replace(/  <!-- journal:start -->[\s\S]*?<!-- journal:end -->\n/, block)
    : xml.replace('</urlset>', block + '</urlset>');
  if (out !== xml) { fs.writeFileSync(file, out); return true; }
  return false;
}

function buildJournal(root = ROOT) {
  const posts = published(loadPosts(root));
  const changed = [];
  // The menu first, so the header copied from catalogue.html includes the Journal link.
  changed.push(...setMenuLink(root, posts.length > 0));
  const c = chrome(root);
  const write = (name, html) => {
    const full = path.join(root, name);
    if (!fs.existsSync(full) || fs.readFileSync(full, 'utf8') !== html) { fs.writeFileSync(full, html); changed.push(name); }
  };
  write('journal.html', indexPage(posts, c));
  const keep = new Set(['journal.html']);
  posts.forEach((p) => {
    keep.add(fileOf(p));
    write(fileOf(p), postPage(p, posts.filter(o => o !== p).slice(0, 3), c, posts));
  });
  // Remove pages of posts that were deleted, renamed or set to Draft (only pages this script made).
  for (const f of fs.readdirSync(root)) {
    if (/^journal-[\w-]+\.html$/.test(f) && !keep.has(f) && fs.readFileSync(path.join(root, f), 'utf8').includes(MARK)) {
      fs.unlinkSync(path.join(root, f)); changed.push(f + ' (removed)');
    }
  }
  if (updateSitemap(root, posts)) changed.push('sitemap.xml');
  if (updateHome(root, posts)) changed.push('index.html');
  return changed;
}

if (require.main === module) {
  const changed = buildJournal();
  console.log(changed.length ? 'Updated: ' + changed.join(', ') : 'Journal pages are up to date');
}
module.exports = { buildJournal, MARK, validId };
