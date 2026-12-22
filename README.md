# BigSell TrustMart

Daraz-inspired marketplace. Yellow and magenta brand. Cash on Delivery only.
Built from the two plan documents in `docs/`.

## Status

| Phase | Scope | State |
| --- | --- | --- |
| 01 Foundation | Vite + React + Router, `/shop/` base, Actions + Pages | Done. Workflow in `.github/workflows/deploy.yml`. |
| 02 Design system | Tokens, buttons, forms, cards, states | Done. |
| 03 Product engine | JSON catalogue, validation, SEO prerender, sitemap | Done. 10 products, 5 categories, 25 sitemap URLs. |
| 04 Customer frontend | Home, listing, category, search, product, content pages | Done. |
| 05 Cart and checkout | Zustand cart, LocalStorage, COD form, idempotency key | Done. Orders stay blocked until the endpoint is set. |
| 06 Content manager | Local Express + Sharp + GitHub API | Done. Tests: 17. |
| 07 Order backend | Apps Script, Sheets schema, idempotency, tracking, status rules | Source, 15 tests and a local fake server. Deploy steps in `apps-script-source/order-service/README.md`. |
| 08 Invoice and email | Drive PDF, Gmail queue, retries | Source and tests done. |
| 09 Admin panel | Login, dashboard, orders, invoices, customers, products, images, settings | UI and API calls done. Needs a live Apps Script deployment to use. |
| 10 Production QA | Deep links, quotas, backup drill, live payment path | Not done. No live deployment yet. |

## Commands

```bash
npm install
npm run dev         # http://127.0.0.1:5173/shop/
npm run build       # vite build + prerender + sitemap in dist/
npm run preview
npm run validate    # catalogue checks
npm run test:orders # order service checks in Node, no Google account
npm run test:content # content server checks (needs local-image-server npm install)
npm test            # all three
```

`SITE_URL` sets canonical links and the sitemap host. Set it before a real
build, for example:

```bash
SITE_URL=https://YOUR-NAME.github.io/shop npm run build
```

The site path is `/shop/`. Use a repository named `shop`, or copy `dist/`
into a `shop` folder of a user site.

## Order service

Checkout, tracking and the admin panel need an Apps Script Web App:

```
VITE_ORDER_ENDPOINT=https://script.google.com/macros/s/<id>/exec
VITE_TRACK_ENDPOINT=   # optional; falls back to VITE_ORDER_ENDPOINT
VITE_CONTENT_SERVER_URL=http://127.0.0.1:4317
```

Copy `.env.example` to `.env`. The frontend sends ids and quantities only.
The server recalculates all prices from the GitHub catalogue.

Setup steps, sheet schema and the API are in
`apps-script-source/order-service/README.md`.

## Local fake order service

To open the admin panel without Google, run the real Apps Script files in
Node with a fake Sheet, Drive and Gmail:

```bash
npm run fake:orders      # http://127.0.0.1:4400, 4 sample orders
# in a second terminal, point the dev site at it:
VITE_ORDER_ENDPOINT=http://127.0.0.1:4400 npm run dev -- --port 5175
```

Open `http://127.0.0.1:5175/shop/admin/login` and sign in with
`admin-pass-123`. The data lives in memory and is lost when the fake stops.
Checkout and tracking also work against it. The fake never writes to Google.

The tests use the same fakes: `scripts/lib/fake-apps-script.mjs`.

### Fake GitHub for products and images

The Products and Images admin pages need the local content server. It can
write to a fake GitHub API instead of the real repository:

```bash
npm run fake:github        # http://127.0.0.1:4455, real data/*.json in memory

cd local-image-server
GITHUB_TOKEN=fake GITHUB_OWNER=demo GITHUB_REPO=shop \
GITHUB_API_BASE=http://127.0.0.1:4455 \
ADMIN_KEY=local-admin-key-123456 \
ALLOWED_ORIGINS=http://127.0.0.1:5175 npm start
```

In the admin panel, open Products or Images and connect with
`local-admin-key-123456`. Saves and image uploads stay in the fake's memory.
The working tree and GitHub are not changed. Restart the fake to get the
original catalogue back. An uploaded image file is served only after a real
deploy, so its thumbnail can be empty in local dev.

## Admin panel

Open `/shop/admin`. It uses the same password as the Apps Script property
`ADMIN_PASSWORD_HASH` (set with `setAdminPassword` in the Apps Script editor).
The session token lasts 8 hours.

Product and image edits use the local content server. Copy
`local-image-server/.env.example` to `.env`, fill the GitHub token, run
`npm start` there, then open **Admin → Products (or Images)** and connect with
the `ADMIN_KEY` value. The shop, cart and checkout never depend on that
server.

## Data and checks

`npm run validate` checks unique ids, slugs and SKUs, category references,
price rules, SEO titles and image files. CI runs it before any deploy.

`scripts/test-order-service.mjs` runs the Apps Script files in Node with fake
Google services. It proves the service recalculates prices, saves one order
per idempotency key, keeps an order when the invoice or email fails, retries
those failures, needs the right phone for tracking and enforces the status
flow.

## Notes

- Browser prices are display only. The order service recalculates totals.
- No fake ratings, reviews or order counts are shown.
- Drive and Sheets stay private. The customer invoice page needs the order id
  and phone. PDF invoices live in a private Drive folder.
- Google free quotas apply to Apps Script, Sheets, Drive and Gmail.
