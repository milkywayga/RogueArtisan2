/*
  Copies each product's details from products.js into its product page's own HTML, so search engines
  see them without running JavaScript:
    - the text of the data-product-name / -category / -summary / -price elements
    - the Product structured data (name, description, image, CAD price) in the page's JSON-LD
  The editor runs this after every Catalogue save. To run it by hand:  node tools/editor/seo.js
*/
const fs = require('fs');
const path = require('path');

const SITE = 'https://rogueartisan.ca/';
const ROOT = path.resolve(__dirname, '..', '..');

function loadProducts(root) {
  const src = fs.readFileSync(path.join(root, 'products.js'), 'utf8');
  const m = /window\.ROGUE_PRODUCTS\s*=\s*(\[[\s\S]*\])\s*;?\s*$/.exec(src);
  return m ? JSON.parse(m[1]) : [];
}
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Same values script.js shows in the browser.
function fieldValues(p) {
  const priced = p.price != null && p.price !== '';
  return {
    name: p.name, category: p.category, summary: p.summary,
    price: priced ? p.price : 'Inquire', 'price-prefix': priced ? '$' : '', 'price-suffix': priced ? ' CAD' : '',
  };
}

function applyToPage(html, p, root = ROOT) {
  const values = fieldValues(p);
  // <tag ... data-product-FIELD ...>text</tag>  (elements that hold plain text only)
  html = html.replace(/(<([a-zA-Z][\w-]*)\b[^>]*\sdata-product-(name|category|summary|price-prefix|price-suffix|price)(?=[\s>=])[^>]*>)([^<]*)(<\/\2>)/g,
    (all, open, tag, field, text, close) => open + esc(values[field]) + close);

  html = html.replace(/(<script type="application\/ld\+json">)([\s\S]*?)(<\/script>)/g, (all, open, json, close) => {
    let data;
    try { data = JSON.parse(json); } catch { return all; }
    const list = Array.isArray(data) ? data : [data];
    const prod = list.find(x => x && x['@type'] === 'Product');
    if (!prod) return all;
    const url = SITE + p.page.replace(/\.html$/, ''); // Cloudflare Pages serves pages without .html
    prod.name = p.name;
    if (p.summary) prod.description = p.summary;
    prod.url = url;
    if (p.image && fs.existsSync(path.join(root, p.image))) prod.image = SITE + p.image.replace(/^\/+/, '');
    else delete prod.image;
    if (p.price != null && p.price !== '') {
      prod.offers = { '@type': 'Offer', price: String(p.price), priceCurrency: 'CAD', availability: 'https://schema.org/MadeToOrder', url };
    } else delete prod.offers;
    return open + JSON.stringify(data) + close;
  });
  return html;
}

function applyProductsToPages(root = ROOT) {
  const changed = [];
  for (const p of loadProducts(root)) {
    if (!p.page || !/^[\w.-]+\.html$/.test(p.page)) continue;
    const file = path.join(root, p.page);
    if (!fs.existsSync(file)) continue;
    const html = fs.readFileSync(file, 'utf8');
    if (!html.includes(`data-product-page="${p.id}"`)) continue;
    const out = applyToPage(html, p, root);
    if (out !== html) { fs.writeFileSync(file, out); changed.push(p.page); }
  }
  return changed;
}

if (require.main === module) {
  const changed = applyProductsToPages();
  console.log(changed.length ? 'Updated: ' + changed.join(', ') : 'Product pages already match products.js');
}
module.exports = { applyProductsToPages, applyToPage };
