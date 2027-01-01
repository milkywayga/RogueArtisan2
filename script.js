
const menu = document.querySelector(".menu");
const links = document.querySelector(".nav-links");
if (menu) menu.addEventListener("click", () => links.classList.toggle("open"));

// Commission form: sends to /api/commission (functions/api/commission.js on Cloudflare).
// If that isn't available (not set up yet, or local preview), it falls back to the visitor's email app.
const form = document.querySelector("#commission-form");
const productField = document.querySelector("#product");
if(productField){
  const params = new URLSearchParams(window.location.search);
  const requested = params.get("product"); if(requested) productField.value = requested;
  // The wallet builder sends its design here as the project type and notes.
  const type = params.get("type"), typeField = document.querySelector("#type");
  if(type && typeField && [...typeField.options].some(o => o.text === type)) typeField.value = type;
  const notes = params.get("notes"), notesField = document.querySelector("#notes");
  if(notes && notesField && !notesField.value) notesField.value = notes.slice(0, 2000);
  // Budget follows the catalogue's "from" prices (products.js): ranges that end below the chosen
  // piece's starting price are greyed out, and the starting price is shown under the field.
  const budget = document.querySelector("#budget");
  if(budget){
    const hint = document.createElement("p"); hint.className = "help budget-hint"; hint.hidden = true;
    budget.insertAdjacentElement("afterend", hint);
    const maxOf = (label) => { const n = (label.match(/\d[\d,]*/g) || []).map(x => +x.replace(/,/g, "")); return /under/i.test(label) ? n[0] - 0.01 : /\+$/.test(label.trim()) ? Infinity : n.length ? Math.max(...n) : Infinity; };
    const updateBudget = () => {
      const typed = productField.value.trim().toLowerCase();
      const match = (window.ROGUE_PRODUCTS || []).filter(p => p.price != null && typed.startsWith(p.name.toLowerCase())).sort((a, b) => b.name.length - a.name.length)[0];
      const from = match ? Number(match.price) : 0;
      [...budget.options].forEach(o => { o.disabled = from > 0 && maxOf(o.text) < from; });
      if(budget.selectedOptions[0] && budget.selectedOptions[0].disabled) budget.value = [...budget.options].find(o => !o.disabled).value;
      hint.hidden = !match;
      if(match) hint.textContent = `${match.name}: from $${match.price} CAD.`;
    };
    productField.addEventListener("input", updateBudget);
    productField.addEventListener("change", updateBudget);
    updateBudget();
  }
}
if(form){
  const FALLBACK_EMAIL = "info@rogueartisan.ca";
  const statusEl = form.querySelector("[data-form-status]");
  const submitBtn = form.querySelector('button[type="submit"]');
  const thanks = document.querySelector("[data-form-thanks]");
  const siteKey = (form.dataset.turnstileSitekey || "").trim();
  if(siteKey){
    const slot = form.querySelector("[data-turnstile-slot]");
    window.onRogueTurnstile = () => window.turnstile.render(slot, { sitekey: siteKey, theme: "dark" });
    const ts = document.createElement("script");
    ts.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?onload=onRogueTurnstile&render=explicit";
    ts.async = true; ts.defer = true; document.head.appendChild(ts);
  }
  const openMailApp = (data) => {
    const subject = encodeURIComponent("Leatherwork commission inquiry");
    const body = encodeURIComponent(
`Name: ${data.get("name")}
Product of interest: ${data.get("product") || "Not specified"}
Email: ${data.get("email")}
Project type: ${data.get("type")}
Budget: ${data.get("budget")}

Project details:
${data.get("details")}

Reference / additional notes:
${data.get("notes") || "None"}`
    );
    window.location.href = `mailto:${FALLBACK_EMAIL}?subject=${subject}&body=${body}`;
  };
  const setStatus = (msg, isError) => { if(statusEl){ statusEl.textContent = msg; statusEl.classList.toggle("is-error", !!isError); } };
  form.addEventListener("submit", async (e)=>{
    e.preventDefault();
    const data = new FormData(form);
    submitBtn.disabled = true; const label = submitBtn.textContent; submitBtn.textContent = "Sending…";
    setStatus("Sending your inquiry…");
    let res, body = {};
    try{
      res = await fetch(form.getAttribute("action") || "/api/commission", { method: "POST", body: data, headers: { Accept: "application/json" } });
      body = await res.json().catch(()=>({}));
    }catch(err){ res = null; }
    submitBtn.disabled = false; submitBtn.textContent = label;
    if(res && res.ok && body.ok){
      form.hidden = true;
      if(thanks){
        if(body.confirmed === false){ const d = thanks.querySelector("[data-thanks-detail]"); if(d) d.textContent = "I'll reply personally within a few days. If you don't see my reply, please check your spam folder."; }
        thanks.hidden = false; thanks.focus(); thanks.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      return;
    }
    if(!res || body.fallback || res.status === 404 || res.status === 405){
      setStatus(`Opening your email app instead. If nothing opens, email ${FALLBACK_EMAIL} directly.`, true);
      openMailApp(data); return;
    }
    if(window.turnstile && siteKey) window.turnstile.reset();
    setStatus(body.error || "Something went wrong. Please try again, or email " + FALLBACK_EMAIL + ".", true);
  });
}


// Independent product photo galleries (supports four to six images per product).
document.querySelectorAll('[data-product-gallery]').forEach((gallery)=>{
  const main=gallery.querySelector('[data-main-image]');
  const mainPlaceholder=gallery.querySelector('[data-main-placeholder]');
  const thumbs=[...gallery.querySelectorAll('.gallery-thumb')];
  const prev=gallery.querySelector('.gallery-prev');
  const next=gallery.querySelector('.gallery-next');
  const count=gallery.querySelector('.gallery-count');
  let active=0;
  // One photo: no arrows, counter or thumbnail strip.
  gallery.classList.toggle('is-single', thumbs.length<=1);
  const show=(index)=>{
    active=(index+thumbs.length)%thumbs.length;
    const thumb=thumbs[active];
    const image=thumb.querySelector('img');
    main.src=image.getAttribute('src');
    main.alt=thumb.getAttribute('aria-label').replace(/^Show /,'');
    main.classList.remove('is-visible');
    mainPlaceholder.hidden=false;
    main.onload=()=>{main.classList.add('is-visible');mainPlaceholder.hidden=true;};
    main.onerror=()=>{main.classList.remove('is-visible');mainPlaceholder.hidden=false;};
    if(main.complete && main.naturalWidth){main.classList.add('is-visible');mainPlaceholder.hidden=true;}
    thumbs.forEach((item,i)=>{
      item.classList.toggle('active',i===active);
      item.setAttribute('aria-pressed',String(i===active));
    });
    count.textContent=`${active+1} / ${thumbs.length}`;
  };
  thumbs.forEach((thumb,i)=>{
    const image=thumb.querySelector('img');
    const placeholder=thumb.querySelector('.gallery-thumb-placeholder');
    image.addEventListener('load',()=>{image.classList.add('is-visible');placeholder.hidden=true;});
    image.addEventListener('error',()=>{image.classList.remove('is-visible');placeholder.hidden=false;});
    if(image.complete && image.naturalWidth){image.classList.add('is-visible');placeholder.hidden=true;}
    thumb.addEventListener('click',()=>show(i));
  });
  prev.addEventListener('click',()=>show(active-1));
  next.addEventListener('click',()=>show(active+1));
  show(0);
});


// Central product information: products.js is the one place to edit shared details.
(function hydrateProductInformation(){
  const products = window.ROGUE_PRODUCTS || [];
  const page = document.querySelector('[data-product-page]');
  if(page){
    const product = products.find(item => item.id === page.dataset.productPage);
    if(product){
      document.querySelectorAll('[data-product-name]').forEach(el => el.textContent = product.name);
      document.querySelectorAll('[data-product-category]').forEach(el => el.textContent = product.category);
      document.querySelectorAll('[data-product-price]').forEach(el => el.textContent = product.price == null ? 'Inquire' : product.price);
      document.querySelectorAll('[data-product-price-prefix]').forEach(el => el.textContent = product.price == null ? '' : '$');
      document.querySelectorAll('[data-product-price-suffix]').forEach(el => el.textContent = product.price == null ? '' : ' CAD');
      document.querySelectorAll('[data-product-summary]').forEach(el => el.textContent = product.summary);
      document.querySelectorAll('a[href*="commissions.html?product="]').forEach(link => {
        link.href = `commissions.html?product=${encodeURIComponent(product.name)}`;
      });
    }
  }
  const productOptions = document.querySelector('#product-options');
  if(productOptions){
    productOptions.innerHTML = products.map(product => `<option value="${escapeProductText(product.name)}"></option>`).join('');
  }
  const grid = document.querySelector('[data-catalogue-grid]');
  if(grid){
    const filters = [...document.querySelectorAll('[data-catalogue-filters] [data-filter]')];
    const resultCount = document.querySelector('[data-catalogue-count]');
    const renderCatalogue = (selectedGroup = 'all') => {
      const visibleProducts = selectedGroup === 'all'
        ? products
        : products.filter(product => product.filterGroup === selectedGroup);
      grid.innerHTML = visibleProducts.map(product => `
        <a class="product-card" href="${product.page}" data-product-id="${escapeProductText(product.id)}">
          <div class="product-card-media ${product.image ? '' : 'is-placeholder'}">
            ${product.image ? `<img src="${escapeProductText(product.image)}" alt="${escapeProductText(product.name)}" loading="lazy" onerror="this.parentElement.classList.add('is-placeholder');this.remove()">` : ''}
            <div class="product-placeholder"><span>${escapeProductText(product.category)}</span></div>
          </div>
          <div class="product-card-copy">
            <span class="eyebrow">${escapeProductText(product.category)} · ${product.price == null ? 'Inquire for pricing' : `From $${product.price} CAD`}</span>
            <h3>${escapeProductText(product.name)}</h3>
            <p>${escapeProductText(product.summary)}</p>
            <span class="text-link">Explore the piece →</span>
          </div>
        </a>`).join('');
      if(resultCount){
        const label = selectedGroup === 'all' ? 'all pieces' : selectedGroup;
        resultCount.textContent = `Showing ${visibleProducts.length} ${label}`;
      }
      filters.forEach(button => {
        const active = button.dataset.filter === selectedGroup;
        button.classList.toggle('is-active', active);
        button.setAttribute('aria-pressed', String(active));
      });
    };
    filters.forEach(button => button.addEventListener('click', () => renderCatalogue(button.dataset.filter)));
    renderCatalogue();
  }
})();

function escapeProductText(value){
  return String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
}


// Shop page: ready-to-ship pieces from shop-items.js, each with a checkout link (Square or Stripe).
(function renderShop(){
  const grid = document.querySelector('[data-shop-grid]');
  if(!grid) return;
  const items = (window.ROGUE_SHOP_ITEMS || []).filter(item => !item.hidden);
  const empty = document.querySelector('[data-shop-empty]');
  if(!items.length){
    grid.hidden = true;
    if(empty) empty.hidden = false;
    return;
  }
  const price = item => item.price == null || item.price === '' ? '' : `$${item.price} CAD`;
  grid.innerHTML = items.map(item => {
    const name = escapeProductText(item.name || 'Untitled piece');
    let button;
    if(item.sold){
      button = `<span class="btn btn-secondary" aria-disabled="true">Sold</span>`;
    } else if(item.stripeLink){
      button = `<a class="btn btn-primary" href="${escapeProductText(item.stripeLink)}" rel="noopener">Buy now</a>`;
    } else {
      button = `<a class="btn btn-secondary" href="commissions.html?product=${encodeURIComponent(item.name || '')}">Ask about this piece</a>`;
    }
    return `
      <article class="product-card shop-card${item.sold ? ' is-sold' : ''}" data-shop-id="${escapeProductText(item.id || '')}">
        <div class="product-card-media ${item.image ? '' : 'is-placeholder'}">
          ${item.sold ? '<span class="shop-sold">Sold</span>' : ''}
          ${item.image ? `<img src="${escapeProductText(item.image)}" alt="${name}" loading="lazy" onerror="this.parentElement.classList.add('is-placeholder');this.remove()">` : ''}
          <div class="product-placeholder"><span>${escapeProductText(item.category || 'Ready to ship')}</span></div>
        </div>
        <div class="product-card-copy">
          <span class="eyebrow">${escapeProductText([item.category || 'Ready to ship', price(item)].filter(Boolean).join(' · '))}</span>
          <h3>${name}</h3>
          <p>${escapeProductText(item.summary || '')}</p>
          ${button}
        </div>
      </article>`;
  }).join('');
})();


// Commission status: while the banner on the Commissions page says commissions are closed,
// show the same message (plus a link to the shop) wherever a [data-commission-status] slot is.
(async function commissionStatus(){
  const slots = document.querySelectorAll('[data-commission-status]');
  if(!slots.length) return;
  try{
    const res = await fetch('commissions.html', { cache: 'no-cache' });
    if(!res.ok) return;
    const doc = new DOMParser().parseFromString(await res.text(), 'text/html');
    const banner = doc.querySelector('.commission-status');
    const text = banner ? banner.textContent.replace(/\s+/g, ' ').trim() : '';
    if(!/closed/i.test(text)) return;
    slots.forEach(slot => {
      slot.textContent = text + ' ';
      const link = document.createElement('a');
      link.href = 'https://rogue-artisan-leathercraft.square.site/s/shop';
      link.textContent = 'Ready-to-ship pieces are available in the shop.';
      slot.appendChild(link);
      slot.hidden = false;
    });
  }catch(err){ /* no status note if the page can't be read */ }
})();
