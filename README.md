# Rogue Artisan website

## ▶ Start the editor (Windows)

**Easiest:** open your `Documents\RogueArtisan2` folder and double-click **`Start editor.cmd`**. Your browser opens the editor at http://localhost:4000. Keep the black window open while you edit; close it to stop.

**Or in PowerShell:**

```
cd $HOME\Documents\RogueArtisan2
npm.cmd run dev
```

Then open http://localhost:4000. Press **Ctrl+C** in PowerShell to stop. Restart the editor after an update to the editor itself.

- **Your edits** sync to GitHub (branch `claude/shop-page`) every 20 seconds. Nothing goes live until you ask Claude to **merge to main**.
- **Wallet builder preview:** http://localhost:4000/site/wallet-builder.html
- **Chrome screenshots tab, first time only:** `npm.cmd run setup-screenshots`
- **If it won't start:** make sure Node.js is installed (https://nodejs.org, LTS). If `npm.cmd` says the port is in use, an editor is already running: open http://localhost:4000.


## Quick start: edit the site on your computer

You need **Git** (or GitHub Desktop) and **Node.js 18 or newer** (https://nodejs.org, the LTS installer). Nothing else to install.

```bash
git clone https://github.com/milkywayga/RogueArtisan2.git
cd RogueArtisan2
npm run dev
```

Open **http://localhost:4000**. The editor has four tabs:

| Tab | What it does |
|---|---|
| **Page text** | Pick a page on the left, then click any text on it to change it. Enter (or clicking away) finishes a change; Esc undoes it. Changed text turns green; **Save changes** writes it into the page file. Switch to **Browse** to click links and the menu normally. **Desktop / Laptop / Tablet / Phone** resize the preview. Blue-highlighted text comes from the data files: the hint takes you to the right tab. **Photos:** drag a photo from your computer onto any image on the page (a featured card, a product gallery, a Catalogue or Shop card) to replace it. The photo is copied into `images/`, large JPG/WebP photos are shrunk to 2000px, and you're asked for a short description (alt text). On a product gallery, the big photo replaces whichever thumbnail is showing. **Product galleries:** click **+ Add photos** after the thumbnails (or drop photos on it) to add any number of photos; hover a thumbnail for ◀ ▶ to reorder and ✕ to remove it (the photo file stays in `images/`). The first thumbnail is the photo shown when the page opens. |
| **Shop items** | Ready-to-ship pieces on the Shop page (`shop-items.js`): name, price, photo upload, title, brief description, **Square product link**, Sold and Hidden switches. |
| **Catalogue** | Commission designs on the Catalogue page (`products.js`): name, label, filter, starting price, photo, summary. |
| **Chrome screenshots** | Opens every page in Chrome at desktop/tablet/phone sizes, saves full-page screenshots and lists anything that failed to load. One-time setup: `npm run setup-screenshots` (uses your installed Google Chrome if it finds one, otherwise a downloaded Chromium). |

The editor saves straight into the site files.

**GitHub sync (on by default).** Every 20 seconds, and a few seconds after each save, the editor commits what you saved, pulls in anything new on GitHub (for example changes Claude pushed) and pushes your edits. The preview reloads by itself when updates arrive. The status is in the bottom bar, with **Sync now** and an **Auto-sync** switch. If you and GitHub changed the same text, nothing is overwritten: your version is pushed to a branch named `editor-conflict-…`, auto-sync pauses, and you can ask Claude to combine them, then press **Sync now**. To start the editor with sync off: `$env:RA_SYNC=0; npm.cmd run dev` (PowerShell).

Syncing sends your edits to the branch on GitHub, not to the live site: the live site shows `main`. The editor itself (`tools/editor/`) is only used on your computer; the live site never loads it.

**Publishing:** pushing to `main` publishes to GitHub Pages within about a minute. To try changes out first, work on a branch, check them in the editor, then merge into `main`.

## Commission status banner

The note at the top of the Commissions page says whether commissions are open. To change it: editor → **Page text** → Commissions → click the banner text, type the new message, **Save changes**. For example: "Commissions are closed until March. The catalogue and shop are still open."

While the banner contains the word **closed**, the same message (plus a link to the Square shop) also appears under the buttons on the Home page, the Catalogue and every product page. Change the banner to something without "closed" (e.g. "Commissions are open.") and those notes disappear.

## Shop vs Catalogue

- **Shop → Square store.** The Shop link in every page's menu goes straight to the Square Online store's shop page (https://rogue-artisan-leathercraft.square.site/s/shop), and rogueartisan.ca/shop forwards there (a 302 in `worker/index.js`, easy to undo). `shop.html` and the editor's Shop items tab are kept but unused; to bring the on-site Shop back, point the menu links at `shop.html` again, remove the forward, and add `/shop` back to `sitemap.xml`.
- **Shop** (`shop.html`, data in `shop-items.js`): sale cards (photo, title, brief description, optional price), each with a **Buy now** button that opens that product on the Square store (rogue-artisan-leathercraft.square.site). In the editor's **Shop items** tab press **+ Add**, drop in a photo, and paste the product's address from your Square store into **Square product link** (a `square.link` payment link or Stripe Payment Link also works). When a piece sells, tick **Sold** and mark it sold out in Square too. A **Browse the full store** button under the cards links to the whole Square store; its address is in `shop.html`. With no items, the Shop shows an "opening soon" note plus that button.
- **Catalogue** (`catalogue.html`, data in `products.js`): made-to-order designs, ordered through the commission form.

A static three-page leathercraft portfolio built with plain HTML, CSS, and JavaScript.

## Files
- `index.html` — home page
- `commissions.html` — commission / maker's-choice inquiry
- `catalogue.html` — responsive slideshow
- `styles.css` — all visual styling
- `script.js` — mobile nav, slideshow controls, and commission email handling
- `images/` — supplied leatherwork photography

## Before publishing
1. Open `script.js`.
2. Find `YOUR_EMAIL@example.com`.
3. Replace it with the email address where you want commission inquiries sent.
4. Replace the working name "Rogue Artisan" with your own maker/business name if desired.

## GitHub Pages
1. Create a new GitHub repository.
2. Upload everything in this folder to the repository root.
3. In GitHub, open **Settings → Pages**.
4. Under **Build and deployment**, choose **Deploy from a branch**.
5. Select your main branch and `/ (root)`.
6. Save. GitHub will publish the site at your GitHub Pages address.

The site has no server-side code, so it works directly on GitHub Pages.

## About the commission form
Because GitHub Pages is static hosting, the form currently prepares a `mailto:` inquiry. This is intentionally simple and requires no backend. For a more polished production setup, the form can later be connected to a form service or a small serverless endpoint without changing the site's visual design.


## Product pages
The Catalogue page links to six individual product pages: The Warden, 3 Pocket Cardholder, The Classic Bifold, The Sentinel Bifold, The Sentinel MkII, and Passport Holder. Product inquiry links prefill the commission form.

Some product photography and specifications were not included in the supplied files. Those pages use a branded placeholder and clearly invite visitors to confirm build details rather than claiming unprovided specifications. Replace the placeholder with product photos and add confirmed specifications as they become available.


## Adding product gallery photos
Each of the six product detail pages now has a three-image gallery directly beneath its main product image. To add a photo, open the relevant product HTML file, find the `product-gallery` section, and replace one `.gallery-add` placeholder with an `<img>` element. Put the image file in the `images/` folder. Use descriptive, lowercase, hyphen-separated filenames (for example, `warden-interior-pocket-layout.jpg`), unique and accurate alt text, and keep `loading="lazy"`, `decoding="async"`, and the actual image dimensions. Update the matching caption so it accurately describes the photograph. Do not reuse the same alt text across different images or add keywords that are not visible in the photo.


## Base44 catalogue integration

The Catalogue page now uses the seven-piece catalogue from the Rogue Artisan Base44 site. Individual catalogue pages are provided for The Weekender Holdall, The Bifold No. 02, The Roll-Top Pack, The Field Belt, The Flap Satchel, The Dopp Kit, and The Sentinel Mk.II. Catalogue starting prices are in CAD; final details and build dates are confirmed by commission. Product images are not copied from Base44, so the catalogue uses neutral image placeholders until approved photographs are added.

### Product photo galleries
Each product detail page includes an independent six-position thumbnail gallery with previous/next controls. Add each product's photographs to `images/products/` using the filenames below (JPG format):

- `weekender-holdall-1.jpg` through `weekender-holdall-6.jpg`
- `bifold-no-02-1.jpg` through `bifold-no-02-6.jpg`
- `roll-top-pack-1.jpg` through `roll-top-pack-6.jpg`
- `field-belt-1.jpg` through `field-belt-6.jpg`
- `flap-satchel-1.jpg` through `flap-satchel-6.jpg`
- `dopp-kit-1.jpg` through `dopp-kit-6.jpg`
- `sentinel-mk-ii-1.jpg` through `sentinel-mk-ii-6.jpg`

Use at least four photos per product; positions five and six are optional. Missing photo files display tasteful placeholders until the corresponding images are added. Suggested sequence: front, alternate angle, interior/construction, hardware/detail, back/side, and in-use/scale.


## Easy product editing (no AI required)

Product names, categories, starting prices, catalogue summaries and product-page headings are managed in **`products.js`**. Edit that file once and the catalogue and matching product page update automatically.

### Change an existing product
1. Open `products.js` in GitHub (or VS Code).
2. Find the product entry by its `id` (for example `sentinel`).
3. Edit `name`, `category`, `price` or `summary`. Keep the commas and quotation marks.
4. Save/commit the change. GitHub Pages publishes the update automatically.

### Add a new product
1. Make a copy of an existing product page, rename the copy (for example `new-piece.html`) and update its unique page content, specifications, story and gallery image filenames.
2. In that page, change the `<main data-product-page="...">` value to a new unique id.
3. Add a new entry to `window.ROGUE_PRODUCTS` in `products.js`, using that same id and the new page filename.
4. Commit both files to GitHub. The catalogue card is generated from the new entry.

### Add or change gallery photos
Put product images in `images/products/`. The gallery filenames are listed in the individual product HTML page; use the same filename pattern already there (for example `sentinel-mk-ii-1.jpg`). Add or remove thumbnail button blocks in that page when you need a different number of images.

### Edit the live GitHub Pages site without downloading ZIP files
Open your repository on GitHub.com, browse to `products.js`, click the pencil **Edit** icon, make your changes, then click **Commit changes**. You can do the same for HTML and image files. GitHub Pages rebuilds/publishes after the commit; allow a short time for the live site to refresh. For a more comfortable editor, press the `.` key while viewing the repository to open github.dev in your browser.

**Important:** Keep filenames and product `id` values stable unless you also update links and gallery references.


## Catalogue product photos

Each product in `products.js` has an `image` field. Set it to a path such as `images/products/my-wallet-main.jpg` to show that photo on the catalogue card. Upload the image to the matching folder in GitHub first, then commit the `products.js` change. Set `image` to an empty string (`""`) to use the built-in placeholder. Catalogue images are cropped consistently to a 4:3 frame and gently zoom on hover.

The Cardholders catalogue entry links to `cardholders.html`. Its price is set to `null`, so the site displays “Enquire for pricing” until you choose a starting price.


### Logo and favicon
The site header, browser favicon, and Apple touch icon reference `images/Rogue-Logo-1-White.png`. Add that exact PNG file to the `images/` folder before publishing so the references resolve.


## Search visibility and custom domain

This site is prepared for the canonical domain **https://rogueartisan.ca**. It includes `CNAME`, `robots.txt`, `sitemap.xml`, canonical page URLs, social sharing metadata, and JSON-LD structured data for the brand, website, catalogue, products, and commissions service.

Before launch:
1. In GitHub repository Settings → Pages, set the custom domain to `rogueartisan.ca` and enable HTTPS once DNS verification is complete.
2. Configure the domain DNS records for GitHub Pages using GitHub's current instructions. Decide whether the preferred public address is the apex domain or `www` and configure redirects consistently.
3. Add `images/Rogue-Logo-1-White.png` to the `images` folder. The header, favicon, Apple touch icon, and Organization logo structured data already reference that exact path.
4. Replace `YOUR_EMAIL@example.com` in `script.js` with the email address that should receive commission enquiries. The current static form opens the visitor's email application; it does not send submissions to a server.
5. Review every product photograph, filename, caption and alt description after adding the final product images. Use accurate descriptions of what each photograph actually shows.
6. After the site is live, verify it in Google Search Console and Bing Webmaster Tools, then submit `https://rogueartisan.ca/sitemap.xml`.

The site describes Rogue Artisan as serving Vancouver and the Lower Mainland, with shipping within Canada and the United States. No street address or storefront is claimed.

## Catalogue category filters

The Catalogue page includes filters for **Wallets**, **Bags & Travel**, and **Small Goods**, plus **All pieces** to show the complete collection. Each product's filter placement is controlled by its `filterGroup` field in `products.js`. Use one of these exact values: `Wallets`, `Bags & Travel`, or `Small Goods`. This is separate from the product's `category` field, which controls the descriptive category label shown on product cards and pages.

## Commission form

The form on `commissions.html` posts to `/api/commission`, handled by the site's Cloudflare Worker (`worker/index.js` → `worker/commission.js`, settings in `wrangler.jsonc`). For each inquiry it:

1. emails it to you, with Reply-To set to the customer, so pressing Reply answers them;
2. emails the customer a confirmation (only when the Turnstile bot check is on);
3. keeps a backup copy in Cloudflare KV (optional).

Until it is set up, or in local preview, the form falls back to opening the visitor's email app, as before.

**Setup**

1. **Resend** (resend.com, free plan): add the domain `rogueartisan.ca` and add the DNS records it lists in Cloudflare DNS. Then create an API key with *Sending access* only.
2. **Turnstile** (Cloudflare dashboard → Turnstile): add a widget for `rogueartisan.ca`. Paste the **site key** into `data-turnstile-sitekey=""` on the form in `commissions.html`. The site key is public, so it is safe to commit.
3. **Cloudflare** → Workers & Pages → rogueartisan2 → Settings → Variables and Secrets:
   - `RESEND_API_KEY` (secret)
   - `TURNSTILE_SECRET_KEY` (secret)
   (`OWNER_EMAIL` and `FROM_EMAIL` are set in `wrangler.jsonc` under `vars`.)
4. Optional backup: create a KV namespace and add it to `wrangler.jsonc` as `"kv_namespaces": [{ "binding": "INQUIRIES", "id": "…" }]` (bindings added only in the dashboard are replaced on each deploy).
5. Redeploy: push any change to main, or retry the latest build under Deployments.

Never put the secret keys in this repository.

## Journal

Posts are written in the editor's **Journal** tab: **+ Add**, drop in photos (first one is the cover; describe each in a few words), a title, a date, a one-line summary and the story (blank line between paragraphs), then **Save**. Saving builds `journal.html` (the list), one page per post (`journal-<web address>.html`, with the photo gallery and Start a commission / Design your wallet buttons), the post details Google reads, and the sitemap entries. The **Journal** link appears in the menu once there is at least one published post. Tick **Draft** to keep a post off the site. Posts go live with the next merge to main.

Each post can also take its matching **Instagram post** link (in the app: ⋯ → Copy link): the post page then links to it, and its photos in the **Follow the bench** section (on the Journal page and every post) open that Instagram post. Without a link they open the @rogue_artisan profile.

Posts are stored in `journal.js`; the pages are generated by `tools/editor/journal.js` (run `node tools/editor/journal.js` to rebuild by hand). Don't edit the generated pages directly: the next save rebuilds them.

## Wallet builder

`wallet-builder.html` (with `wallet-builder.js` and `wallet-builder.css`) lets customers pick a style (Classic Bifold, Sentinel, Sentinel Mk.II, Warden Bifold, Vertical Cardholder with 5 front pockets, Cardholder), choose the leather and colour for each panel, pick the thread, add initials (bifolds only, debossed in the bottom corner of the left or right inside pocket) and the maker's mark, and see an inside and outside mockup. **Request this design** opens the commission form with the design filled into the notes; **Copy link** gives a link that reopens the same design; **Download image** saves a PNG.

It's linked from each product page's **Design your wallet** button and listed in `sitemap.xml`. Product pages whose style isn't in the builder yet (Bags, Catch-All Trays) have a **Design your own** button that goes to `builder-coming-soon.html?product=…`; when a style is added, point that page's button at `wallet-builder.html#m=<style>` instead. Colours and styles are listed at the top of `wallet-builder.js` (`LEATHER_TYPES`, `THREADS`, `MODELS`). Each style's closed size (`size: [width, height, thickness]` in inches) and card-slot count (`slots`) live in `MODELS` too: they fill the specs line under the style buttons, draw the outside view to scale and turn on **Show a bank card for scale**. Styles without a `size` show "size to come" until you measure one and add it. The price and product-page link come from `products.js`.
