**BigSell TrustMart**

**সম্পূর্ণ Development Architecture**

Detailed Technical Blueprint • Version 1.0

Daraz-inspired Marketplace | Yellow + Magenta | COD Only

Development planning document — implementation has not started.

# Document Control ও Scope

| **বিষয়** | **নির্ধারিত সিদ্ধান্ত** |
| --- | --- |
| Project | BigSell TrustMart Ecommerce Marketplace |
| Document | Complete Development Architecture |
| Version | 1.0 |
| Hosting | GitHub Pages — https://bigselltrustmart.github.io/shop/ |
| Design | Daraz-inspired, নিজস্ব Branding |
| Brand Colors | Yellow #FFD629 এবং Magenta #D41478 |
| Payment | Cash on Delivery (COD) only |
| Initial Categories | Stationery, Electronics, Tea or Coffee, Accessories, Cotton |
| Database Policy | SQL/NoSQL Database ব্যবহার নয়; Google Sheets spreadsheet store হিসেবে |
| Purpose | Development-এর জন্য architecture, modules, data flow, security, deployment ও acceptance criteria নির্ধারণ |

এই নথি Architecture ও Implementation Planning-এর জন্য। এটি নিজে কোনো executable application নয়। বিদ্যমান GitHub Repository পরীক্ষা না করে কোনো ফাইল delete/overwrite করা যাবে না।

# ১. Project Goals ও Non-Negotiable Decisions

-   Customer-facing Ecommerce Website GitHub Pages-এ চলবে।
-   কোনো paid cloud service বা paid hosting ধরে Architecture তৈরি করা হবে না।
-   Product data JSON ফাইলে GitHub Repository-তে থাকবে।
-   Product images GitHub Repository-তে থাকবে।
-   Customer cart Zustand + LocalStorage-এ থাকবে; Local Backend-এর ওপর নির্ভর করবে না।
-   Customer checkout ও order receiving সবসময় অনলাইনে থাকবে; Windows Laptop চালু থাকা আবশ্যক হবে না।
-   Order API Google Apps Script; Order records Google Sheets-এ।
-   Invoice PDF Google Drive-এ তৈরি ও সংরক্ষিত হবে; Admin Dashboard এবং Email—দুই মাধ্যমে notification।
-   Image upload/management-এর Local Node.js Backend শুধু প্রয়োজনের সময় চালু হবে।
-   Payment method শুধু Cash on Delivery; কোনো online payment gateway থাকবে না।
-   প্রতিটি Product-এর unique, SEO-friendly URL থাকবে।
-   আগে নির্ধারিত কোনো feature বাদ দেওয়া যাবে না; পরিবর্তন হলে architecture decision log-এ লিখতে হবে।

# ২. Overall System Architecture

CUSTOMER BROWSER
|
v
GitHub Pages: React + Vite + Tailwind (/shop/)
| |
| Product read | Checkout / Tracking
v v
GitHub Repository Google Apps Script Web App
- products.json |
- categories.json +---- Google Sheets
- product images +---- Google Drive (PDF)
+---- Gmail notification

ADMIN BROWSER
| |
| Order/admin API | Product/image management
v v
Apps Script Admin Service Local Windows Content Manager
Node.js + Express + Sharp
|
v
GitHub API
|
v
GitHub Repository
|
v
GitHub Actions
|
v
GitHub Pages Deploy

দুটি Backend-এর দায়িত্ব আলাদা। Order Service Google Apps Script-এ থাকবে এবং Local Image/Content Server থেকে স্বাধীন হবে। Local Server বন্ধ থাকলেও customer browsing, cart ও order receiving চলবে।

# ৩. Technology Stack

| **Layer** | **Technology** | **দায়িত্ব** |
| --- | --- | --- |
| UI Framework | React | Customer ও Admin UI |
| Build Tool | Vite | Development server ও production build |
| Language | JavaScript | Application logic |
| Styling | Tailwind CSS | Yellow/Magenta design system |
| Routing | React Router | Customer/Admin routes |
| State | Zustand | Cart ও shared client state |
| Persistence | LocalStorage | Guest cart persistence |
| Product Store | JSON | Product/category/settings data |
| Image Store | GitHub Repository | Product image assets |
| Hosting | GitHub Pages | Static frontend hosting |
| CI/CD | GitHub Actions | Validation, build ও deploy |
| Local API | Node.js + Express | Content/image management |
| Image Processing | Sharp | Resize, compression, WebP |
| Repository Integration | GitHub API | Image ও JSON update |
| Order API | Google Apps Script | Order, tracking ও admin endpoints |
| Order Store | Google Sheets | Structured spreadsheet records |
| Invoice | Google Drive | PDF storage |
| Email | Gmail via Apps Script | Order notification ও retry |

# ৪. Frontend Application Architecture

## ৪.১ Application Separation

একটি React Application-এর মধ্যে Customer ও Admin module আলাদা route, layout, component এবং service layer-এ থাকবে। Admin-এর private data ও write action সবসময় server-side authorization দ্বারা সুরক্ষিত হবে।

| **Application Area** | **মূল Module** |
| --- | --- |
| Customer | Home, Products, Categories, Search, Product Details, Cart, Checkout, Orders, Tracking, Account, Content Pages |
| Admin | Dashboard, Products, Categories, Images, Orders, Invoices, Customers, Settings |

## ৪.২ Customer Routes

| **Page** | **Route** |
| --- | --- |
| Homepage | /shop/ |
| All Products | /shop/products |
| Stationery | /shop/category/stationery |
| Electronics | /shop/category/electronics |
| Tea or Coffee | /shop/category/tea-or-coffee |
| Accessories | /shop/category/accessories |
| Cotton | /shop/category/cotton |
| Product Details | /shop/product/:slug |
| Search | /shop/search |
| Cart | /shop/cart |
| Checkout | /shop/checkout |
| Order Confirmation | /shop/order-success/:orderId |
| Tracking | /shop/track-order |
| Account | /shop/account |
| About | /shop/about |
| Contact | /shop/contact |
| Policies | /shop/policies/:slug |

Route-এ /shop/ base path বিবেচনা করতে হবে। React Router configuration, Vite base path এবং GitHub Pages 404 fallback পরস্পরের সঙ্গে সামঞ্জস্যপূর্ণ হতে হবে।

## ৪.৩ Admin Routes

/shop/admin
/shop/admin/dashboard
/shop/admin/products
/shop/admin/products/new
/shop/admin/products/:id
/shop/admin/categories
/shop/admin/images
/shop/admin/orders
/shop/admin/orders/:orderId
/shop/admin/invoices
/shop/admin/customers
/shop/admin/settings

Admin route hide করা authentication নয়। প্রতিটি Admin API request-এ session/authorization যাচাই করতে হবে।

# ৫. Recommended Repository Structure

BigSell-TrustMart/
├── public/
│ ├── logo/
│ ├── banners/
│ ├── icons/
│ └── 404.html
├── src/
│ ├── app/ # App, router, providers
│ ├── customer/
│ │ ├── home/
│ │ ├── products/
│ │ ├── categories/
│ │ ├── search/
│ │ ├── cart/
│ │ ├── checkout/
│ │ ├── orders/
│ │ ├── tracking/
│ │ └── account/
│ ├── admin/
│ │ ├── dashboard/
│ │ ├── products/
│ │ ├── categories/
│ │ ├── images/
│ │ ├── orders/
│ │ ├── invoices/
│ │ ├── customers/
│ │ └── settings/
│ ├── components/
│ │ ├── common/
│ │ ├── header/
│ │ ├── footer/
│ │ ├── navigation/
│ │ ├── product-card/
│ │ ├── product-gallery/
│ │ ├── filters/
│ │ ├── forms/
│ │ └── feedback/
│ ├── store/
│ ├── services/
│ ├── hooks/
│ ├── utils/
│ ├── constants/
│ ├── styles/
│ └── main.jsx
├── data/
│ ├── products.json
│ ├── categories.json
│ └── settings.json
├── images/products/
├── local-image-server/
│ ├── src/
│ ├── routes/
│ ├── services/
│ ├── processors/
│ ├── github/
│ └── package.json
├── apps-script-source/
│ ├── order-service/
│ ├── invoice-service/
│ ├── notification-service/
│ ├── admin-service/
│ └── tracking-service/
├── scripts/
│ ├── generate-sitemap.js
│ ├── validate-products.js
│ └── generate-product-pages.js
├── .github/workflows/static.yml
├── index.html
├── package.json
├── vite.config.js
└── README.md

এটি target structure। Existing repository-র বর্তমান structure পর্যালোচনা করে ধাপে ধাপে integrate করতে হবে। Apps Script source backup repository-তে থাকবে; runtime deployment Google Apps Script Environment-এ আলাদা হবে।

# ৬. Design System ও Responsive Rules

| **Design Token** | **Value** | **ব্যবহার** |
| --- | --- | --- |
| Primary Yellow | #FFD629 | Header highlights, promotion, secondary CTA |
| Primary Magenta | #D41478 | Primary buttons, sale badges, active states |
| Light Yellow | #FFF4BD | Soft background |
| Light Magenta | #FCE1EF | Cards ও promotional panels |
| White | #FFFFFF | Content/product cards |
| Dark Text | #2D2D37 | Text ও headings |
| Typography | Poppins/Inter; Bengali: Hind Siliguri | Readable interface |

| **Element** | **Desktop** | **Tablet** | **Mobile** |
| --- | --- | --- | --- |
| Product Grid | 4–5 columns | 2–3 columns | 2 columns |
| Navigation | Full navigation | Compact | Menu/drawer + bottom nav |
| Category Menu | Sidebar/mega menu | Collapsible | Expandable |
| Product Gallery | Large gallery | Responsive gallery | Swipe gallery |
| Cart/Checkout | Wide + summary | Stacked | Single column |
| Admin Tables | Full table | Scrollable | Cards/scrollable |

Mobile bottom navigation: Home, Category, Cart, Orders, Account। সব controls touch-friendly এবং keyboard accessible হবে।

# ৭. Category & Product Data Architecture

| **Category** | **ID** | **Slug** |
| --- | --- | --- |
| Stationery | CAT-001 | stationery |
| Electronics | CAT-002 | electronics |
| Tea or Coffee | CAT-003 | tea-or-coffee |
| Accessories | CAT-004 | accessories |
| Cotton | CAT-005 | cotton |

## ৭.১ Product JSON Schema — Required Conceptual Fields

| **Field** | **Purpose** | **Rule** |
| --- | --- | --- |
| id | Permanent Product ID | Unique, never reuse |
| slug | Product URL segment | Unique, lowercase, stable |
| name | Product name | Required |
| categoryId | Category reference | Must exist |
| description | Product description | Plain text/controlled rich text |
| images | Image paths | At least one for published item |
| price | Regular price | Non-negative numeric |
| salePrice | Discount price | Optional; must not exceed regular price |
| variants | Size/color/weight | Product-specific options |
| stockStatus | Availability | in_stock/out_of_stock/preorder as supported |
| sku | Internal reference | Unique if used |
| specifications | Product attributes | Structured key/value |
| seo | Metadata | Title, description, canonical |
| status | Publication state | draft/published/archived |

{
"id": "PRD-1001",
"slug": "premium-green-tea",
"name": "Premium Green Tea",
"categoryId": "CAT-003",
"price": 450,
"salePrice": 399,
"images": [
"images/products/green-tea-1.webp",
"images/products/green-tea-2.webp"
],
"variants": [],
"stockStatus": "in_stock",
"status": "published"
}

এটি illustrative schema; production schema-তে currency, timestamps, variant stock, image alt text, shipping attributes, SEO fields ও validation rules সম্পূর্ণভাবে নির্ধারণ করতে হবে।

## ৭.২ Category Data Fields

-   id, slug, name, description, image/banner
-   parentId (subcategory থাকলে)
-   displayOrder
-   status
-   SEO title ও description

# ৮. Product URL, SEO ও Static Rendering

-   প্রতিটি Product-এর permanent ID এবং unique slug থাকবে।
-   নাম পরিবর্তন হলেও ID পরিবর্তন হবে না; slug পরিবর্তন হলে old-slug alias/redirect policy লাগবে।
-   প্রতিটি Product page-এর আলাদা title, meta description, canonical URL ও Product structured data থাকবে।
-   GitHub Pages static hosting; React Router alone direct deep-link/SEO সমস্যা সমাধান করে না।
-   Build-time product HTML pre-render/static generation বিবেচনা করতে হবে; products.json থেকে published product pages তৈরি হবে।
-   Vite base path /shop/ হবে।
-   404.html fallback/redirect strategy ও URL restoration পরীক্ষা করতে হবে।
-   Sitemap-এ published product ও category URLs থাকবে; robots.txt-এ উপযুক্ত sitemap reference থাকবে।
-   Structured data-তে শুধু বাস্তব price, availability ও data ব্যবহার হবে; fake review/rating নয়।

# ৯. Product Image Management Architecture

Product images GitHub Repository-তে থাকবে। Admin image management-এর জন্য Windows Laptop-এ Local Node.js + Express + Sharp server on-demand চালু হবে।

Admin UI
-> Local Express API
-> File/type/size validation
-> Sharp resize/compression/WebP
-> Preview + ordering + primary image
-> GitHub API commit/upload
-> Product JSON update
-> GitHub Actions build/deploy

| **Feature** | **Requirement** |
| --- | --- |
| Multiple Upload | একসঙ্গে একাধিক ছবি নির্বাচন |
| Preview | Upload-এর আগে thumbnail/preview |
| Reorder | Drag/drop বা move controls |
| Primary Image | একটি primary image বাধ্যতামূলক |
| Compression | Configurable dimensions/quality |
| WebP | WebP output; original retention policy নির্ধারণ |
| Progress | Per-file ও batch progress |
| Retry | Failed file retry; successful file duplicate না করা |
| Delete/Replace | Reference validation ও safe cleanup |
| GitHub Commit | Atomic/controlled updates, commit message, conflict handling |

Security: server localhost-bound; strict CORS allowlist; request origin validation; GitHub token local environment-এ; token কখনো browser-এ নয়; MIME/signature ও file size validation; upload limits; path traversal protection; GitHub API rate limit handling।

Local image server বন্ধ থাকলে product/image publishing বন্ধ থাকবে; customer order service-এর কোনো প্রভাব পড়বে না।

# ১০. Cart Architecture

Zustand store + LocalStorage persistence ব্যবহার হবে। Cart item-এ productId, variantId, quantity এবং selected options থাকবে। Client price শুধু display-এর জন্য; authoritative total server-side পুনরায় হিসাব হবে।

-   Browser restart ও page refresh-এর পর cart restore হবে।
-   একই Product + Variant এক line item; ভিন্ন variant আলাদা line item।
-   Quantity update, remove, clear cart এবং subtotal display।
-   Unpublished/out-of-stock product হলে warning এবং checkout block/adjustment।
-   Checkout-এর আগে product price, variant ও stock আবার validate করতে হবে।

# ১১. Order Service & Google Sheets Architecture

Google Apps Script Web App order receiving-এর online endpoint হবে। Windows Laptop বা Local Backend checkout-এর জন্য প্রয়োজন হবে না।

| **Sheet** | **প্রস্তাবিত তথ্য** |
| --- | --- |
| Orders | orderId, invoiceNo, createdAt, customer reference, totals, status, paymentMethod, idempotencyKey |
| OrderItems | orderId, productId, slug/name snapshot, variant, quantity, unit price, line total |
| Customers | customerId, name, phone, optional email, address fields |
| Settings | delivery charge rules, store details, invoice settings |
| OrderStatusHistory | orderId, oldStatus, newStatus, timestamp, admin reference |
| NotificationQueue | orderId, channel, state, attempts, lastError, nextRetry |
| Idempotency | key, request fingerprint, resulting orderId, timestamp |

Sheet column names ও data types বাস্তবায়নের আগে স্থির করতে হবে। PII access সীমিত থাকবে। Google Sheets relational database নয়; scale ও concurrency সীমাবদ্ধতা আছে।

## ১১.১ Order Processing Sequence

1. Customer submits checkout request.
2. Apps Script validates payload and required fields.
3. Validate product IDs and variant IDs.
4. Fetch authoritative product JSON from the public GitHub source.
5. Recalculate unit prices, discounts, delivery charge and grand total.
6. Acquire appropriate lock; check idempotency key.
7. Create unique order ID and invoice number.
8. Persist order and item rows in Sheets.
9. Return accepted order confirmation to customer.
10. Generate PDF invoice and save to Drive.
11. Queue/send admin email notification.
12. Update notification states; retry failures without recreating order.

Order persistence is the critical success boundary. PDF/Email failures must not erase or duplicate an already persisted order. If the Apps Script request times out after writing, idempotency must allow safe retry.

## ১১.২ Server-side Price & Stock Validation

-   Browser-supplied price, discount, delivery fee বা total বিশ্বাস করা যাবে না।
-   Apps Script authoritative JSON থেকে current product/variant price নেবে।
-   Quantity positive integer এবং configured limits-এর মধ্যে হতে হবে।
-   Unavailable বা unpublished product reject করতে হবে।
-   Delivery charge server-side settings/rules দিয়ে হিসাব হবে।
-   Final order snapshot-এ purchase-time product name, variant ও price সংরক্ষণ করতে হবে।
-   Concurrent last-item stock reservation Sheets দিয়ে শক্ত transaction guarantee দেয় না; LockService সীমিত concurrency protection দেয়, full inventory transaction নয়।

# ১২. Invoice PDF Architecture

| **Invoice Section** | **Fields** |
| --- | --- |
| Header | BigSell TrustMart logo, store contact |
| Invoice Meta | Invoice number, date, order ID |
| Customer | Name, phone, delivery address |
| Items | Product name, variant, quantity, unit price, line total |
| Pricing | Subtotal, discount, delivery charge, grand total |
| Payment | Cash on Delivery |
| Footer | Return policy/contact details |

-   PDF Apps Script দিয়ে generate হবে এবং Drive-এ সংরক্ষিত হবে।
-   Invoice ID/Drive file reference Orders sheet-এ সংরক্ষণ হবে।
-   Admin preview/download/print করতে পারবে।
-   Customer access থাকলে secure, verified retrieval endpoint ব্যবহার করতে হবে; public Drive link নয়।
-   PDF generation failure NotificationQueue/Invoice status-এ থাকবে এবং retry করা যাবে।

# ১৩. Email Notification Architecture

-   New order হলে Admin Dashboard-এ order record দৃশ্যমান হবে।
-   Gmail via Apps Script দিয়ে configured store email-এ notification যাবে।
-   Email-এ Order ID, customer/order summary, COD payment type ও secure invoice access থাকবে।
-   PDF attachment ব্যবহার করা হলে Gmail message/attachment quota বিবেচনা করতে হবে।
-   Email send failure হলে order থাকবে; queue state, attempt count, last error ও retry action থাকবে।
-   Duplicate notification কমাতে per-order notification state ও idempotent send workflow প্রয়োজন।

# ১৪. Admin Panel Architecture

| **Module** | **Features** |
| --- | --- |
| Dashboard | Order totals, pending/processing/delivered summary, recent orders; metrics actual data only |
| Products | Create/edit/archive/publish, SKU, slug, price, variants, stock fields, SEO |
| Categories | Create/edit/reorder/disable, parent/subcategory, banner, SEO |
| Image Manager | Multiple upload, preview, reorder, primary image, compression, WebP, progress, retry |
| Orders | Search/filter, details, confirm/cancel, status updates, order history |
| Invoices | Preview, download, print, email state, retry |
| Customers | Limited customer information and order history |
| Settings | Store details, email destination, delivery rules, policies, invoice configuration |

Product/Category/Image changes Local Content Manager দিয়ে GitHub-এ publish হবে। Order/Invoice/Customer data Apps Script Admin Service দিয়ে পরিচালিত হবে। Admin UI এই দুই service-কে এক interface-এ উপস্থাপন করবে।

# ১৫. Admin Authentication & Authorization

-   Admin authentication Google Apps Script service-এ যাচাই হবে; public frontend-এ password/hash বা secret রাখা যাবে না।
-   Successful login-এ expiring session/token; token প্রতিটি protected request-এ validate করতে হবে।
-   Logout/revocation, session expiry, rate limiting ও login attempt monitoring দরকার।
-   Apps Script-এর deployment identity, user identity visibility এবং token/session persistence বাস্তবায়নের আগে Proof of Concept দিয়ে যাচাই করতে হবে।
-   Admin actions-এ role/permission checks; প্রথম release-এ single-owner admin হলেও authorization server-side হবে।
-   Audit log-এ কে কখন order status/settings পরিবর্তন করেছে তা সংরক্ষণ করতে হবে।

গুরুত্বপূর্ণ: Apps Script Web App-এর public execution model ও Google account identity constraints-এর কারণে নিরাপদ custom admin authentication সরল বিষয় নয়। শুধু Script Properties-এ plain password রেখে login করা যাবে না; password hashing, session validation, brute-force control এবং deployment model যাচাই করে তবেই production চালু করতে হবে।

# ১৬. Order Tracking Architecture

-   Customer Order ID এবং phone verification দিয়ে lookup করবে।
-   Server phone match যাচাই করবে; browser-এ সব customer data পাঠানো যাবে না।
-   Customer-কে শুধু নিজের order status, relevant items ও limited delivery summary দেখানো হবে।
-   Order states: New → Confirmed → Processing → Shipped → Delivered; Cancelled আলাদা terminal state।
-   Status transition rules নির্ধারণ করতে হবে; invalid backward/terminal transitions reject হবে।
-   Status history timestamp-সহ সংরক্ষণ হবে।

# ১৭. GitHub Actions & Deployment

Commit / Admin Publish
|
v
GitHub Actions
|
+--> Validate JSON schema
+--> Check duplicate IDs/slugs
+--> Check category references
+--> Check image paths
+--> Generate product HTML/pre-render
+--> Generate sitemap.xml
+--> Vite production build (base: /shop/)
+--> Deploy to GitHub Pages

-   Workflow-এ dependency install, validation, build এবং deploy পৃথক step হবে।
-   Validation/build failure হলে live deployment হবে না।
-   GitHub Actions-এর deploy permissions least-privilege হবে।
-   Secrets শুধু প্রয়োজনীয় workflow-এ; public logs-এ secret echo নয়।
-   Post-deploy smoke test: homepage, product deep-link, category route, static assets, sitemap।
-   Rollback-এর জন্য পূর্ববর্তী known-good commit/deployment শনাক্তযোগ্য থাকবে।

# ১৮. Security, Privacy & Abuse Prevention

-   GitHub token শুধু local backend-এর protected environment-এ; frontend bundle বা repository-তে নয়।
-   Google Sheets ও Drive private থাকবে; public share link দিয়ে order/invoice expose করা যাবে না।
-   Order endpoint-এ strict schema validation, max payload size, field length, phone/address validation এবং quantity cap।
-   Spam/abuse controls: honeypot বা challenge strategy, request throttling where feasible, duplicate/idempotency protection।
-   Apps Script public endpoint-এ CORS alone security নয়; CORS browser restriction, authentication/validation-এর বিকল্প নয়।
-   Customer PII minimum collection, least privilege access, retention/deletion policy ও backup protection।
-   HTML/text content output-এ escaping; product descriptions-এ unsafe HTML execution নিষিদ্ধ।
-   Image upload-এ file signature/MIME, dimensions, size, filename sanitization এবং path traversal protection।
-   Admin settings ও status changes audit logged হবে।

# ১৯. Reliability, Quotas & Architecture Limitations

| **Service** | **Constraint/Risk** | **Mitigation** |
| --- | --- | --- |
| GitHub Pages | Static hosting; no server runtime | Static frontend + Apps Script API |
| GitHub API | Rate limits, commit conflicts, repo size | Batching, retries, conflict detection, image optimization |
| JSON Store | Concurrent admin edits may conflict | Single-writer workflow, schema validation, commit review |
| Apps Script | Execution/runtime/URL fetch quotas | Small requests, monitoring, retries, quota-aware design |
| Google Sheets | Not a transactional DB; row/concurrency limits | LockService, idempotency, archival/export; scale caveat |
| Gmail | Daily recipient/attachment quotas | Queue, retry, monitor quota; no unlimited guarantee |
| Drive | Account storage quota | PDF size control, retention and backup |
| Local Server | Unavailable when laptop off | Only content publishing depends on it |
| Inventory | No robust atomic reservation at scale | Conservative stock handling; migrate architecture if scale grows |

Zero-budget মানে unlimited বা SLA-guaranteed service নয়। Google/GitHub free-tier terms, quotas এবং limits পরিবর্তিত হতে পারে। Launch-এর আগে বর্তমান quota ও terms যাচাই করতে হবে।

# ২০. Backup & Recovery Plan

| **Data** | **Primary** | **Backup/Recovery** |
| --- | --- | --- |
| Product JSON | GitHub repository | Git history, periodic export |
| Images | GitHub repository | Repository clone/backup; optimized originals policy |
| Orders | Google Sheets | Scheduled CSV/XLSX export to local secure storage |
| Invoices | Google Drive | Periodic Drive backup/export; storage monitoring |
| Apps Script | Apps Script project | Source backup in GitHub; deployment version tracking |
| Settings | Google Sheets / Script properties | Documented export; protect secrets separately |
| Local Content Tool | Windows laptop | Source code in private repository; environment secrets excluded |

Recovery test-এ sample Product JSON restore, image path validation, order sheet backup restore এবং invoice retrieval পরীক্ষা করতে হবে। Backup থাকা মানেই recovery tested নয়।

# ২১. Development Roadmap & Phase Deliverables

## Phase 01 — Project Foundation

-   Existing repository audit; preserve current files
-   React/Vite/JavaScript/Tailwind setup or integration
-   Vite base /shop/ and routing proof
-   GitHub Actions deployment
-   Environment and folder conventions

**Acceptance: Live deployment, direct route and asset path test pass**

## Phase 02 — Design System

-   Yellow/Magenta tokens
-   Typography and responsive layout
-   Header/footer/navigation
-   Buttons, forms, cards, dialogs
-   Loading/empty/error states

**Acceptance: Shared components consistent on mobile/desktop**

## Phase 03 — Product & Category Engine

-   Product/category JSON schemas
-   Five initial categories
-   Product/category services
-   ID/slug validation
-   SEO metadata and static page generation

**Acceptance: JSON validated; unique slugs; pages generated**

## Phase 04 — Customer Frontend

-   Homepage
-   All products/category pages
-   Search, filters and sorting
-   Product details/gallery
-   Related products

**Acceptance: All customer browsing routes work**

## Phase 05 — Cart & Checkout

-   Zustand cart
-   LocalStorage persistence
-   Variants and quantities
-   COD checkout form
-   Client/server validation boundary

**Acceptance: Cart persists; checkout submits validated payload**

## Phase 06 — Local Content Manager

-   Local Express server
-   Sharp image pipeline
-   Multi-upload and preview
-   WebP/compression
-   GitHub API commit and JSON update

**Acceptance: Images and product data publish correctly; secrets safe**

## Phase 07 — Order Backend

-   Apps Script project
-   Sheets schema
-   Product JSON price validation
-   Order ID and idempotency
-   Order persistence and tracking

**Acceptance: Order stored exactly once under retry tests**

## Phase 08 — Invoice & Email

-   PDF generation
-   Drive storage
-   Gmail notification
-   Notification queue/retry
-   Invoice access controls

**Acceptance: PDF/email success and failure recovery pass**

## Phase 09 — Admin Panel

-   Admin authentication proof
-   Dashboard
-   Product/category management integration
-   Orders/invoices/customers
-   Settings and audit logs

**Acceptance: Protected actions pass authorization tests**

## Phase 10 — Production QA

-   Security and privacy tests
-   Responsive/browser tests
-   Deep links and SEO
-   Quota/failure tests
-   Backup/restore drill
-   Production release checklist

**Acceptance: Acceptance suite passes; launch approval**

# ২২. Testing Strategy

| **Test Area** | **Test Cases** |
| --- | --- |
| Unit | Price calculations, slug generation, schema validation, cart reducers |
| Integration | Product JSON fetch, Apps Script order submission, Drive/Gmail flow |
| E2E | Browse → product → cart → COD checkout → confirmation → tracking |
| Failure | Timeout after order write, duplicate submit, email failure, PDF failure |
| Security | Admin unauthorized request, token expiry, invalid payload, injection, secret leakage |
| Responsive | Small mobile, common Android viewport, tablet, desktop |
| SEO | Unique title/canonical, structured data, sitemap, indexability |
| Deployment | /shop/ base path, direct refresh, 404 fallback, asset paths |
| Recovery | Restore order export, product JSON rollback, invoice retrieval |

# ২৩. Production Launch Checklist

-   All five categories confirmed and category descriptions/images ready.
-   Product JSON schema validated; all published products have unique ID/slug and valid images.
-   Product pages have unique SEO metadata and correct canonical URL.
-   Homepage, category, listing, product, cart and checkout responsive tests passed.
-   COD is the only enabled payment method.
-   Order API deployed and browser request/CORS/redirect behaviour verified.
-   Server-side price calculation tested against manipulated client payload.
-   Duplicate checkout/idempotency tested under timeout/retry.
-   Sheets/Drive permissions private and correct.
-   PDF invoice and email notification tested; retry path tested.
-   Admin authentication/authorization security reviewed.
-   Local GitHub token not exposed in frontend or public files.
-   GitHub Actions build/deploy and rollback tested.
-   Direct Product URL refresh and sitemap checked.
-   Quota monitoring, backup schedule and recovery drill completed.
-   Privacy, shipping, return/refund and terms pages published.

# ২৪. Architecture Decision Log

| **Decision ID** | **Decision** | **Reason/Constraint** |
| --- | --- | --- |
| ADR-001 | GitHub Pages hosting | Zero-budget static hosting preference |
| ADR-002 | React + Vite + JavaScript | Maintainable component frontend |
| ADR-003 | JSON product catalogue | No traditional database |
| ADR-004 | GitHub image storage | Avoid paid image CDN |
| ADR-005 | Local on-demand image server | Laptop-only content publishing |
| ADR-006 | Apps Script order endpoint | Order receiving independent of laptop |
| ADR-007 | Sheets as order store | No SQL/NoSQL database; spreadsheet-based persistence |
| ADR-008 | Drive PDF + Gmail | Invoice and dual notification requirement |
| ADR-009 | COD only | No online payment acceptance |
| ADR-010 | Unique product slugs | Individual product URLs and SEO |
| ADR-011 | Yellow + Magenta | Brand identity |
| ADR-012 | Five initial categories | Initial catalogue scope |

# ২৫. Open Technical Proofs Before Full Build

নিচের বিষয়গুলো architecture-এর ঝুঁকিপূর্ণ অংশ। Full implementation-এর আগে ছোট Proof of Concept (PoC) তৈরি ও পরীক্ষা করতে হবে:

-   GitHub Pages + Vite + React Router: clean deep link, 404 fallback ও refresh আচরণ।
-   Static Product HTML generation: Google crawler ও social preview metadata ঠিকভাবে পায় কি না।
-   Browser থেকে Apps Script Web App: CORS, redirect, POST ও response parsing বাস্তবে কাজ করে কি না।
-   Apps Script Admin Authentication: deployment identity, token issuance, expiry, revocation ও brute-force controls।
-   Google Sheets concurrency: LockService, idempotency এবং simultaneous checkout সীমাবদ্ধতা।
-   Google Apps Script থেকে public GitHub raw JSON fetch: caching, rate/availability fallback এবং stale data policy।
-   Invoice PDF generation: বাংলা font rendering, attachment size, Drive permission ও customer-safe retrieval।
-   Email retry: quota exceeded/temporary error হলে queue processing ও duplicate prevention।

PoC ব্যর্থ হলে সংশ্লিষ্ট module-এর design revise করতে হবে; পুরো system-এর core decision নীরবে পরিবর্তন করা যাবে না।

# ২৬. Final Architecture Summary

| **বিষয়** | **চূড়ান্ত Architecture** |
| --- | --- |
| Frontend | React + Vite + JavaScript + Tailwind CSS |
| Routing | React Router + GitHub Pages fallback/pre-render strategy |
| State | Zustand |
| Cart | LocalStorage |
| Product Data | GitHub JSON |
| Product Images | GitHub Repository |
| Image Processing | Local Node.js + Express + Sharp |
| Hosting | GitHub Pages |
| Deployment | GitHub Actions |
| Order API | Google Apps Script |
| Order Storage | Google Sheets |
| Invoice | Google Drive PDF |
| Notifications | Admin Dashboard + Gmail |
| Payment | Cash on Delivery only |
| Initial Categories | Stationery, Electronics, Tea or Coffee, Accessories, Cotton |
| Product URL | Unique SEO-friendly URL for every published product |

এই Architecture BigSell TrustMart-এর Development Master Blueprint হিসেবে ব্যবহার করা হবে। Implementation শুরু করার আগে বিদ্যমান repository audit, PoC এবং Phase 01-এর acceptance criteria সম্পন্ন করতে হবে।