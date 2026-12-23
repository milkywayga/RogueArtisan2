/* ROGUE ARTISAN SHOP: ready-to-ship pieces
   Each item gets a card on shop.html. Easiest to edit with the local editor (npm run dev → Shop tab).
   stripeLink: where Buy now goes: the product's page on the Square store (https://rogue-artisan-leathercraft.square.site/...), a square.link payment link, or a Stripe Payment Link. Empty = "Ask about this piece".
   price: number in CAD, or null for no price shown.
   sold: true shows a "Sold" badge instead of the Buy button.
   hidden: true keeps the item in this file but off the site.
*/
window.ROGUE_SHOP_ITEMS = [];
