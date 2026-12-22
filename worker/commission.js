/*
  Commission form handler, served at POST /api/commission by the site's Worker (worker/index.js).

  What it does with each inquiry:
    1. checks it (required fields, sizes, a hidden spam-trap field, Cloudflare Turnstile if set up)
    2. saves a copy in Cloudflare KV, if a KV namespace is bound as INQUIRIES (a backup, so nothing is lost)
    3. emails the inquiry to you, with Reply-To set to the customer
    4. emails the customer a confirmation (only when Turnstile is set up, so the form cannot be
       used to send email to strangers)

  Settings (Cloudflare dashboard → Workers & Pages → rogueartisan2 → Settings → Variables and Secrets):
    RESEND_API_KEY        Secret. API key from resend.com (sending access only).
    TURNSTILE_SECRET_KEY  Secret. From Cloudflare → Turnstile → your widget.
    OWNER_EMAIL           Where inquiries go, e.g. rogueartisan@outlook.com
    FROM_EMAIL            Sender on your domain, e.g. Rogue Artisan <commissions@rogueartisan.ca>
  Backup storage (optional): a KV namespace bound as INQUIRIES in wrangler.jsonc (needs its namespace id).
*/

const LIMITS = { name: 120, email: 200, product: 200, type: 80, budget: 80, details: 5000, notes: 3000 };
const EMAIL_RE = /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]{2,}$/;
const MAX_PER_HOUR = 5; // per visitor IP, only enforced when the INQUIRIES KV namespace is bound

const json = (status, body) => new Response(JSON.stringify(body), {
  status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
});
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const oneLine = (s) => String(s ?? '').replace(/[\r\n]+/g, ' ').trim();

export async function handleCommission(request, env) {
  // Only accept submissions from this site's own pages.
  const origin = request.headers.get('Origin');
  const host = new URL(request.url).host;
  if (origin && new URL(origin).host !== host) return json(403, { ok: false, error: 'Forbidden' });

  let form;
  try { form = await request.formData(); } catch { return json(400, { ok: false, error: 'Bad request' }); }

  // Hidden field real visitors never fill in.
  if ((form.get('website') || '').toString().trim()) return json(200, { ok: true });

  const data = {};
  for (const [key, max] of Object.entries(LIMITS)) {
    const value = (form.get(key) || '').toString().trim();
    if (value.length > max) return json(400, { ok: false, error: `The ${key} field is too long.` });
    data[key] = value;
  }
  data.name = oneLine(data.name); data.email = oneLine(data.email); data.product = oneLine(data.product);
  data.type = oneLine(data.type); data.budget = oneLine(data.budget);
  if (!data.name || !data.details) return json(400, { ok: false, error: 'Please fill in your name and project details.' });
  if (!EMAIL_RE.test(data.email)) return json(400, { ok: false, error: 'Please check your email address.' });

  const ip = request.headers.get('CF-Connecting-IP') || '';

  // Cloudflare Turnstile (bot check). Required whenever its secret is set.
  let human = false;
  if (env.TURNSTILE_SECRET_KEY) {
    const token = (form.get('cf-turnstile-response') || '').toString();
    if (!token) return json(400, { ok: false, error: 'Please complete the "verify you are human" check.' });
    const check = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: new URLSearchParams({ secret: env.TURNSTILE_SECRET_KEY, response: token, remoteip: ip }),
    }).then(r => r.json()).catch(() => ({ success: false }));
    if (!check.success) return json(400, { ok: false, error: 'The "verify you are human" check failed. Please try again.' });
    human = true;
  }

  // Simple per-visitor limit, and a backup copy of every inquiry.
  const kv = env.INQUIRIES;
  const id = `${new Date().toISOString()}-${crypto.randomUUID().slice(0, 8)}`;
  if (kv) {
    const hourKey = `rate:${ip}:${new Date().toISOString().slice(0, 13)}`;
    const count = Number(await kv.get(hourKey)) || 0;
    if (count >= MAX_PER_HOUR) return json(429, { ok: false, error: 'Too many requests. Please try again later or email directly.' });
    await kv.put(hourKey, String(count + 1), { expirationTtl: 3600 });
    await kv.put(`inquiry:${id}`, JSON.stringify({ ...data, id, receivedAt: new Date().toISOString() }));
  }

  if (!env.RESEND_API_KEY || !env.OWNER_EMAIL || !env.FROM_EMAIL) {
    // Not set up yet: tell the page to fall back to opening the visitor's email app.
    const missing = ['RESEND_API_KEY', 'OWNER_EMAIL', 'FROM_EMAIL', 'TURNSTILE_SECRET_KEY'].filter(k => !env[k]);
    return json(503, { ok: false, fallback: true, error: 'The form is not set up to send yet.', missing });
  }

  const subjectProduct = data.product ? ` · ${data.product}` : '';
  const rows = [
    ['Name', data.name], ['Email', data.email], ['Design / product', data.product || 'Not specified'],
    ['Project type', data.type], ['Budget', data.budget],
  ];
  const ownerText = rows.map(([k, v]) => `${k}: ${v}`).join('\n')
    + `\n\nProject details:\n${data.details}\n\nReference / additional notes:\n${data.notes || 'None'}\n\n(Inquiry ${id}. Reply to this email to answer ${data.name} directly.)`;
  const ownerHtml = `<table cellpadding="4">${rows.map(([k, v]) => `<tr><td><b>${esc(k)}</b></td><td>${esc(v)}</td></tr>`).join('')}</table>`
    + `<p><b>Project details</b><br>${esc(data.details).replace(/\n/g, '<br>')}</p>`
    + `<p><b>Reference / additional notes</b><br>${esc(data.notes || 'None').replace(/\n/g, '<br>')}</p>`
    + `<p style="color:#666">Inquiry ${esc(id)}. Reply to this email to answer ${esc(data.name)} directly.</p>`;

  const send = (payload) => fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  }).then(async r => ({ ok: r.ok, status: r.status, body: await r.text() }));

  const toOwner = await send({
    from: env.FROM_EMAIL, to: [env.OWNER_EMAIL], reply_to: data.email,
    subject: `Commission inquiry from ${data.name}${subjectProduct}`, text: ownerText, html: ownerHtml,
  });
  if (!toOwner.ok) {
    console.log('Owner email failed', toOwner.status, toOwner.body);
    let reason = '';
    try { reason = JSON.parse(toOwner.body).message || ''; } catch {}
    return json(502, { ok: false, fallback: true, error: 'The inquiry could not be sent right now.', reason: String(reason).slice(0, 200) });
  }

  let confirmed = false;
  if (human) {
    const firstName = data.name.split(/\s+/)[0];
    const text = `Hi ${firstName},\n\nThanks for your commission inquiry${data.product ? ` about ${data.product}` : ''}. It came through, and I'll reply personally within a few days.\n\nIf you don't see my reply, please check your spam or junk folder, and add this address to your contacts so it reaches your inbox.\n\nYour message:\n${data.details}\n\nGord\nRogue Artisan · Handmade leatherwork, Vancouver BC\nhttps://rogueartisan.ca`;
    const html = `<p>Hi ${esc(firstName)},</p><p>Thanks for your commission inquiry${data.product ? ` about <b>${esc(data.product)}</b>` : ''}. It came through, and I'll reply personally within a few days.</p><p>If you don't see my reply, please check your spam or junk folder, and add this address to your contacts so it reaches your inbox.</p><p style="color:#555"><i>Your message:</i><br>${esc(data.details).replace(/\n/g, '<br>')}</p><p>Gord<br>Rogue Artisan · Handmade leatherwork, Vancouver BC<br><a href="https://rogueartisan.ca">rogueartisan.ca</a></p>`;
    const toCustomer = await send({
      from: env.FROM_EMAIL, to: [data.email], reply_to: env.OWNER_EMAIL,
      subject: 'Your Rogue Artisan commission inquiry', text, html,
    });
    confirmed = toCustomer.ok;
    if (!toCustomer.ok) console.log('Confirmation email failed', toCustomer.status, toCustomer.body);
  }

  return json(200, { ok: true, confirmed });
}

