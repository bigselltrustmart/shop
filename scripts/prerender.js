/**
 * Build-time static pages for product and category URLs.
 * GitHub Pages is static, so every public URL gets its own HTML file with a
 * unique title, description, canonical link, Open Graph tags and JSON-LD.
 * The React app still takes over in the browser.
 *
 * Run after `vite build`: node scripts/prerender.js
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dist = path.join(root, 'dist')
const BASE = '/shop/'
const SITE_URL = (process.env.SITE_URL || 'https://bigselltrustmart.github.io/shop').replace(/\/+$/, '')

const readJson = (file) => JSON.parse(fs.readFileSync(path.join(root, 'data', file), 'utf8'))
const products = readJson('products.json')
const categories = readJson('categories.json')
const settings = readJson('settings.json')

if (!fs.existsSync(path.join(dist, 'index.html'))) {
  console.error('dist/index.html is missing. Run vite build first.')
  process.exit(1)
}

if (!process.env.SITE_URL) {
  console.warn('SITE_URL is not set. Sitemap and canonical URLs use ' + SITE_URL + '.')
}

const template = fs.readFileSync(path.join(dist, 'index.html'), 'utf8')
const esc = (value) =>
  String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

function headTags({ title, description, url, image, type = 'website', jsonLd }) {
  const imageUrl = image ? `${SITE_URL}/${String(image).replace(/^\/+/, '')}` : ''
  return [
    `<title>${esc(title)}</title>`,
    `<meta name="description" content="${esc(description)}" />`,
    `<link rel="canonical" href="${esc(url)}" />`,
    `<meta property="og:type" content="${esc(type)}" />`,
    `<meta property="og:site_name" content="${esc(settings.store.name)}" />`,
    `<meta property="og:title" content="${esc(title)}" />`,
    `<meta property="og:description" content="${esc(description)}" />`,
    `<meta property="og:url" content="${esc(url)}" />`,
    imageUrl ? `<meta property="og:image" content="${esc(imageUrl)}" />` : '',
    '<meta name="twitter:card" content="summary_large_image" />',
    jsonLd ? `<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>` : '',
  ]
    .filter(Boolean)
    .join('\n    ')
}

function buildPage({ title, description, url, image, type, jsonLd, body }) {
  let html = template
  html = html.replace(/<title>[\s\S]*?<\/title>/, '')
  html = html.replace(/<meta\s+name="description"[\s\S]*?\/>/, '')
  // Drop the shell's home-page SEO tags so each page has only its own.
  html = html.replace(/<meta\s+name="application-name"[^>]*>/, '')
  html = html.replace(/<meta\s+property="og:[^"]*"[^>]*>/g, '')
  html = html.replace(/<link\s+rel="canonical"[^>]*>/, '')
  html = html.replace(/<script\s+type="application\/ld\+json">[\s\S]*?<\/script>/, '')
  html = html.replace('</head>', `    ${headTags({ title, description, url, image, type, jsonLd })}\n  </head>`)
  if (body) {
    html = html.replace('<div id="root"></div>', `<div id="root">${body}</div>`)
  }
  return html
}

function writePage(routePath, html) {
  const clean = routePath.replace(/^\/+|\/+$/g, '')
  const dir = clean ? path.join(dist, clean) : dist
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(path.join(dir, 'index.html'), html)
}

const money = (value) => `৳${Number(value).toLocaleString('en-BD')}`
const publishedProducts = products.filter((product) => product.status === 'published')
const publishedCategories = categories.filter((category) => category.status === 'published')
const urls = []

function productBody(product) {
  const category = categories.find((item) => item.id === product.categoryId)
  const price = product.salePrice ?? product.price
  return (
    '<div style="max-width:900px;margin:0 auto;padding:24px;font-family:Inter,sans-serif;color:#2D2D37">' +
    `<p><a href="${BASE}">${esc(settings.store.name)}</a> / ` +
    (category ? `<a href="${BASE}category/${esc(category.slug)}">${esc(category.name)}</a>` : '') +
    '</p>' +
    `<h1>${esc(product.name)}</h1>` +
    `<p><strong>${esc(money(price))}</strong> · Cash on Delivery</p>` +
    `<p>${esc(product.description)}</p>` +
    '<p><a href="' +
    BASE +
    'product/' +
    esc(product.slug) +
    '">Open this product in the shop</a></p></div>'
  )
}

for (const product of publishedProducts) {
  const url = `${SITE_URL}/product/${product.slug}/`
  const title = product.seo?.title || `${product.name} | ${settings.store.name}`
  const description = product.seo?.description || product.description
  const price = product.salePrice ?? product.price
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: product.description,
    sku: product.sku,
    image: product.images.map((image) => `${SITE_URL}/${String(image).replace(/^\/+/, '')}`),
    brand: { '@type': 'Brand', name: product.brand || settings.store.name },
    offers: {
      '@type': 'Offer',
      price: Number(price),
      priceCurrency: 'BDT',
      availability:
        product.stockStatus === 'in_stock' ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      url,
    },
  }
  writePage(
    `product/${product.slug}`,
    buildPage({ title, description, url, image: product.images[0], type: 'product', jsonLd, body: productBody(product) })
  )
  urls.push({ loc: url, priority: '0.8', image: product.images[0] })
}

for (const category of publishedCategories) {
  const url = `${SITE_URL}/category/${category.slug}/`
  const first = publishedProducts.find((product) => product.categoryId === category.id && product.images.length)
  const number = publishedProducts.filter((product) => product.categoryId === category.id).length
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: category.name,
    description: category.description,
    url,
  }
  writePage(
    `category/${category.slug}`,
    buildPage({
      title: category.seo?.title || `${category.name} | ${settings.store.name}`,
      description: category.seo?.description || category.description,
      url,
      image: first?.images[0],
      jsonLd,
      body:
        '<div style="max-width:900px;margin:0 auto;padding:24px;font-family:Inter,sans-serif;color:#2D2D37">' +
        `<h1>${esc(category.name)}</h1><p>${esc(category.description)}</p>` +
        `<p>${number} item${number === 1 ? '' : 's'} · <a href="${BASE}category/${esc(category.slug)}">Shop ${esc(category.name)}</a></p></div>`,
    })
  )
  urls.push({ loc: url, priority: '0.7', image: first?.images[0] })
}

const staticPages = [
  {
    route: '',
    title: 'BigSell Trust Mart – বাংলাদেশের নির্ভরযোগ্য অনলাইন শপ',
    description:
      'BigSell Trust Mart – Stationery, Electronics, Tea or Coffee, Accessories ও Thread পণ্যের নির্ভরযোগ্য অনলাইন শপ। সাশ্রয়ী দামে কেনাকাটা করুন। Cash on Delivery সুবিধা।',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: 'BigSell Trust Mart',
      alternateName: 'BigSell TrustMart',
      url: `${SITE_URL}/`,
    },
    priority: '1.0',
  },
  { route: 'products', title: `All Products | ${settings.store.name}`, description: 'Browse every product. Cash on Delivery across Bangladesh.', priority: '0.9' },
  { route: 'categories', title: `Categories | ${settings.store.name}`, description: 'Stationery, electronics, tea and coffee, accessories and cotton.', priority: '0.7' },
  { route: 'about', title: `About | ${settings.store.name}`, description: settings.about.body[0], priority: '0.4' },
  { route: 'contact', title: `Contact | ${settings.store.name}`, description: `Call ${settings.store.phone} or message the shop.`, priority: '0.4' },
]
for (const page of staticPages) {
  const url = page.route ? `${SITE_URL}/${page.route}/` : `${SITE_URL}/`
  writePage(
    page.route,
    buildPage({
      title: page.title,
      description: page.description,
      url,
      image: settings.home.hero.image,
      jsonLd: page.jsonLd,
    })
  )
  urls.push({ loc: url, priority: page.priority })
}

// Client-only screens get their own folder with a copy of the app shell, so a
// direct visit and a reload work without the 404 fallback. GitHub Pages sends
// /shop/cart to /shop/cart/ when that folder exists. These pages are private
// or short-lived, so they stay out of the sitemap.
const clientRoutes = [
  'cart',
  'checkout',
  'search',
  'track-order',
  'account',
  'orders',
  'admin',
  'admin/login',
  'admin/dashboard',
  'admin/orders',
  'admin/invoices',
  'admin/customers',
  'admin/products',
  'admin/images',
  'admin/categories',
  'admin/settings',
]
for (const route of clientRoutes) {
  const routeDir = path.join(dist, route)
  fs.mkdirSync(routeDir, { recursive: true })
  fs.writeFileSync(path.join(routeDir, 'index.html'), template)
}

// Dynamic routes carry an id in the address, so no folder can hold them:
// /shop/order-success/<id> and /shop/admin/orders/<id>. GitHub Pages answers
// a missing path with 404.html, so make 404.html the app shell. The React
// router reads the real address and shows the right page on direct load.
fs.writeFileSync(path.join(dist, '404.html'), template)

for (const policy of settings.policies) {
  const url = `${SITE_URL}/policies/${policy.slug}/`
  writePage(
    `policies/${policy.slug}`,
    buildPage({ title: `${policy.title} | ${settings.store.name}`, description: policy.body[0], url })
  )
  urls.push({ loc: url, priority: '0.3' })
}

// Sitemap without fake dates: last product update is the newest catalogue date.
const lastUpdated = publishedProducts
  .map((product) => product.createdAt)
  .filter(Boolean)
  .sort()
  .at(-1)

const sitemap =
  '<?xml version="1.0" encoding="UTF-8"?>\n' +
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n' +
  urls
    .map(
      (entry) =>
        '  <url>\n' +
        `    <loc>${esc(entry.loc)}</loc>\n` +
        (lastUpdated ? `    <lastmod>${esc(lastUpdated)}</lastmod>\n` : '') +
        `    <priority>${entry.priority}</priority>\n` +
        (entry.image
          ? `    <image:image><image:loc>${esc(`${SITE_URL}/${String(entry.image).replace(/^\/+/, '')}`)}</image:loc></image:image>\n`
          : '') +
        '  </url>'
    )
    .join('\n') +
  '\n</urlset>\n'

fs.writeFileSync(path.join(dist, 'sitemap.xml'), sitemap)
fs.writeFileSync(
  path.join(dist, 'robots.txt'),
  [
    'User-agent: *',
    'Allow: /',
    'Disallow: /shop/cart',
    'Disallow: /shop/checkout',
    'Disallow: /shop/search',
    'Disallow: /shop/order-success',
    'Disallow: /shop/track-order',
    'Disallow: /shop/admin',
    '',
    `Sitemap: ${SITE_URL}/sitemap.xml`,
    '',
  ].join('\n')
)

console.log(
  `Prerender OK: ${publishedProducts.length} products, ${publishedCategories.length} categories, ${urls.length} URLs in sitemap.`
)
