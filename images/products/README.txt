Put product photos in this folder
=================================

Then point to them from js/data.js. A product can have up to 10
photos — one per colour or variant — and the first is the cover:

  {
    emoji: "🧺",
    name: "Bamboo Storage Basket",
    price: 1250,
    unit: "per piece",
    desc: "Handwoven bamboo basket with a sturdy handle.",
    images: [
      "images/products/bamboo-basket-natural.jpg",
      "images/products/bamboo-basket-black.jpg",
    ],
  },

A single old-style photo still works:

  image: "images/products/bamboo-basket.jpg",

Tips
- Use lowercase file names with hyphens: jamdani-saree-blue.jpg
- JPG, PNG, WebP, GIF and AVIF all work in modern browsers.
- Keep photos around 800-1200px on the long edge (under ~300 KB is ideal).
- Square (1:1) photos look best in the product cards.
- The "emoji" field still acts as a fallback if a photo is missing
  or a file name is mistyped, so the layout never breaks.
- Shoppers switch photos with the dots on the card or the thumbnails
  in the price dialog.

Prefer not to edit code? Open manage.html, upload up to 10 photos per
product, then download the updated data.js.
