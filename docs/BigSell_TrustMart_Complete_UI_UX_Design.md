**BigSell TrustMart**

**সম্পূর্ণ Ecommerce UI/UX Design Blueprint**

Daraz-inspired Marketplace • Yellow + Magenta Branding

[Image]

_ডিজাইন ডকুমেন্ট • Version 1.0 • ১৩ ডিসেম্বর ২০২৬_

# ১. প্রকল্পের পরিচয় ও ডিজাইন লক্ষ্য

BigSell TrustMart হবে একটি Daraz-inspired online marketplace, তবে নিজস্ব ব্র্যান্ড পরিচয়, Yellow + Magenta রঙ, সহজ Product Discovery এবং Cash on Delivery-কেন্দ্রিক Checkout থাকবে। এই ডকুমেন্টে Customer Frontend, Admin Frontend, Responsive Rules, User Flow, SEO এবং প্রযুক্তিগত সীমাবদ্ধতা এক জায়গায় সংরক্ষিত হয়েছে। এটি UI/UX পরিকল্পনা; এখনো কোড বা বাস্তব ওয়েবসাইট নয়।

-   Reference style: Daraz-inspired marketplace; Daraz-এর হুবহু কপি নয়।
-   Primary colors: Yellow #FFD629 এবং Magenta #D41478।
-   প্রাথমিক Category: Stationery, Electronics, Tea or Coffee, Accessories, Cotton।
-   Payment: শুধু Cash on Delivery (COD); অনলাইন পেমেন্ট গেটওয়ে থাকবে না।
-   প্রতিটি Product-এর আলাদা SEO-friendly URL থাকবে।
-   Customer Cart: Zustand + LocalStorage; অর্ডার জমা দেওয়ার সময় server-side validation আবশ্যক।

# ২. Brand Identity ও Design System

| **Token** | **মান** | **ব্যবহার** |
| --- | --- | --- |
| Primary Yellow | #FFD629 | Header highlights, promotional areas, secondary CTA |
| Primary Magenta | #D41478 | Primary buttons, sale badges, active states |
| Light Yellow | #FFF4BD | Soft section backgrounds |
| Light Magenta | #FCE1EF | Cards, promotional panels, subtle highlights |
| White | #FFFFFF | Main content and product cards |
| Dark Text | #2D2D37 | Readable text and headings |

Typography: Poppins/Inter-এর মতো পরিষ্কার sans-serif; বাংলা কনটেন্টের জন্য Hind Siliguri বা সমমানের বাংলা ফন্ট।

UI style: পরিষ্কার spacing, স্পষ্ট visual hierarchy, rounded cards, consistent iconography, accessible contrast এবং touch-friendly controls।

Button system: Primary = Magenta; Secondary = Yellow with dark text; Disabled = muted gray. সব বাটনে hover, focus, pressed ও disabled state নির্ধারণ করতে হবে।

# ৩. প্রাথমিক Category Architecture

| **Category** | **Slug** | **URL** |
| --- | --- | --- |
| Stationery | stationery | /shop/category/stationery |
| Electronics | electronics | /shop/category/electronics |
| Tea or Coffee | tea-or-coffee | /shop/category/tea-or-coffee |
| Accessories | accessories | /shop/category/accessories |
| Cotton | cotton | /shop/category/cotton |

প্রতিটি Category-তে পরবর্তীতে Subcategory যোগ করা যাবে। Admin Panel থেকে নতুন Category যোগ/সম্পাদনা/নিষ্ক্রিয় করার ব্যবস্থা থাকবে।

# ৪. Customer Frontend — পেজভিত্তিক Specification

## ৪.১ Homepage

-   Header: Logo, Search, Account, Cart এবং responsive navigation।
-   Main navigation: Home, Categories, All Products, Track Order, About, Contact।
-   Hero promotional banner/slider; banner-এর CTA নির্দিষ্ট Category বা Product-এ যাবে।
-   Shop by Category: পাঁচটি প্রাথমিক Category card।
-   Flash Sale: শুধু সত্যিকারের সক্রিয় offer থাকলে দেখাবে; countdown থাকলে server/source data থেকে নির্ধারিত হবে।
-   Featured Products, Category-wise Collections, Recommended Products এবং Recently Added Products।
-   Footer: Contact, About, Shipping, Return & Refund, Privacy, Terms, Social links।
-   Empty, loading, network error এবং no-products states ডিজাইন করতে হবে।

## ৪.২ All Products Page

-   Product grid/list toggle; desktop-এ 4–5 columns, mobile-এ 2 columns।
-   Filters: Category, Price Range, Brand (যদি থাকে), Availability, Rating (যদি বাস্তব rating data থাকে)।
-   Sort: Popular, Newest, Price Low-to-High, Price High-to-Low।
-   Pagination বা Load More; filter ও sort URL query parameters-এ সংরক্ষণযোগ্য।
-   Product card: image, name, price, sale price, discount, stock state এবং Add to Cart।

## ৪.৩ Category Page

-   Category banner, title, description এবং breadcrumb।
-   Subcategory navigation; category-specific filters।
-   Category product grid, sorting, pagination এবং no-result state।
-   প্রতিটি Category-এর metadata ও canonical URL আলাদা হবে।

## ৪.৪ Product Details Page

-   Large image gallery, thumbnails, zoom/expanded view এবং mobile swipe gallery।
-   Product name, brand, SKU/Product ID, regular price, sale price, discount, stock status।
-   Variant selector: size, color, weight বা product-specific option।
-   Quantity selector, Add to Cart এবং Buy Now।
-   Description, Specifications, Delivery/Return information, Related Products।
-   Review/Rating section শুধু বাস্তব review system চালু হলে; placeholder rating দেখানো যাবে না।

## ৪.৫ Search Results

-   Header search থেকে product name, SKU এবং category-ভিত্তিক search।
-   Search suggestions এবং recent searches ঐচ্ছিক; local device-এ সংরক্ষণ করা যেতে পারে।
-   Search results-এ একই Product Listing component ব্যবহার হবে।
-   No results হলে বানান যাচাই, category browse এবং clear filters পরামর্শ দেখাবে।

## ৪.৬ Shopping Cart

-   Cart line item-এ product, selected variant, quantity, unit price display এবং remove action।
-   Quantity update, subtotal, discount, estimated delivery charge এবং grand total।
-   Cart LocalStorage-এ থাকবে, browser বন্ধ করলেও থাকবে।
-   একই product-এর ভিন্ন variant আলাদা cart line হবে।
-   Checkout-এর আগে বর্তমান price/availability order service দিয়ে পুনরায় validate করতে হবে।

## ৪.৭ COD Checkout

-   Customer name, mobile number, optional email, division, district, full address এবং optional note।
-   Order summary: items, quantities, subtotal, discount, delivery charge, grand total।
-   Payment method শুধু Cash on Delivery।
-   Submit-এর সময় validation, duplicate-submit protection এবং clear error feedback।
-   Customer-কে স্পষ্ট জানাতে হবে যে এটি COD order; এখন অনলাইন টাকা নেওয়া হচ্ছে না।

## ৪.৮ Order Confirmation ও Invoice

-   Success state, Order ID, Invoice Number এবং order summary।
-   Invoice download/print link; email notification আলাদা ভাবে পাঠানো হবে।
-   Order write সফল হওয়ার আগে success message দেখানো যাবে না।
-   Email/PDF generation ব্যর্থ হলেও order record অক্ষত থাকবে; retry status রাখতে হবে।

## ৪.৯ Order Tracking

-   Order ID এবং phone verification দিয়ে tracking lookup।
-   Timeline: New, Confirmed, Processing, Shipped, Delivered; Cancelled আলাদা terminal state।
-   শুধু সংশ্লিষ্ট order-এর সীমিত তথ্য দেখাবে; অন্য customer data প্রকাশ করবে না।

## ৪.১০ Customer Account

-   প্রাথমিক পর্যায়ে Guest Checkout সমর্থিত থাকবে।
-   পরবর্তী পর্যায়ে Login/Profile, My Orders, Invoice History, Saved Addresses, Wishlist এবং Settings যোগ করা যাবে।
-   Account feature চালু না থাকলে অকার্যকর login control দেখানো যাবে না।

## ৪.১১ Informational Pages

-   About Us, Contact Us, FAQ, Shipping Policy, Return & Refund Policy, Privacy Policy এবং Terms & Conditions।
-   Contact details ও policy content Admin Settings থেকে পরিচালনার উপযোগী হবে।

# ৫. Product URL, SEO ও Routing

প্রতিটি Product-এর স্থায়ী ID এবং unique slug থাকবে। উদাহরণ:

/shop/product/samsung-galaxy-a15

/shop/product/premium-green-tea

/shop/product/cotton-tshirt

-   Product name পরিবর্তন হলেও Product ID অপরিবর্তিত থাকবে।
-   Slug duplicate হলে unique suffix যোগ হবে।
-   প্রতিটি product page-এর SEO title, meta description, canonical URL এবং Product structured data থাকবে।
-   Vite base path হবে /shop/; GitHub Pages-এ direct URL refresh/deep-link support-এর জন্য routing strategy ও 404 fallback পরীক্ষা করতে হবে।
-   Slug পরিবর্তন হলে পুরোনো URL থেকে নতুন URL-এ redirect/alias policy রাখতে হবে, যতটা GitHub Pages architecture-এ সম্ভব।
-   Sitemap-এ indexable category ও product URLs অন্তর্ভুক্ত হবে; out-of-stock বা unpublished product-এর indexing policy নির্ধারণ করতে হবে।

# ৬. Responsive Behaviour

| **Element** | **Desktop** | **Tablet** | **Mobile** |
| --- | --- | --- | --- |
| Product grid | 4–5 columns | 2–3 columns | 2 columns |
| Navigation | Full top navigation | Compact navigation | Menu/drawer + bottom nav |
| Category menu | Sidebar/mega menu | Collapsible | Expandable list |
| Product gallery | Large gallery + thumbnails | Responsive gallery | Swipe gallery |
| Cart/Checkout | Wide layout + summary | Stacked columns | Single-column flow |
| Admin tables | Full table | Scrollable table | Cards or horizontal scroll |

Mobile bottom navigation: Home, Category, Cart, Orders, Account. Cart badge-এ item count দেখানো যেতে পারে।

# ৭. Admin Frontend — UI/UX Specification

| **Screen** | **মূল কাজ ও UI** |
| --- | --- |
| Dashboard | Order summary, sales overview, pending orders, recent activity; সব metrics বাস্তব data থেকে। |
| Products | Add/Edit/Delete, SKU, slug, price, variants, stock, publish status। |
| Categories | Category CRUD, slug, description, image/banner, display order। |
| Image Manager | Multiple upload, preview, reorder, primary image, compression/WebP, progress, retry। |
| Orders | Order list, search/filter, detail view, status update, customer/order info। |
| Invoices | PDF preview/download/print, email delivery state, retry notification। |
| Customers | প্রয়োজনীয় সীমিত customer/order records; access restricted। |
| Settings | Store contact, delivery charge rules, policies, email destination, business settings। |

Admin UI public GitHub Pages frontend-এর অংশ হলেও Admin API-তে authentication ও authorization বাধ্যতামূলক। শুধু route লুকিয়ে রাখা নিরাপত্তা নয়।

# ৮. Order Lifecycle ও Customer Flow

| **ধাপ** | **System behaviour** |
| --- | --- |
| 1. Browse | Customer homepage/category/search থেকে product খুঁজে। |
| 2. Product | Variant/quantity বেছে cart-এ যোগ করে। |
| 3. Cart | LocalStorage থেকে cart restore; totals দেখানো। |
| 4. Checkout | Customer delivery details দেয়; COD নির্বাচন করে। |
| 5. Validate | Order service product IDs, variants, current prices ও availability যাচাই করে। |
| 6. Create | Unique order/invoice identifiers তৈরি; order record আগে সংরক্ষণ। |
| 7. Invoice | PDF Drive-এ তৈরি; invoice generation failure order delete করবে না। |
| 8. Notify | Admin Dashboard-এ order দেখা যায়; email পাঠানো হয় বা retry queue-তে যায়। |
| 9. Track | Customer verified lookup দিয়ে order status দেখে। |

Order states: New → Confirmed → Processing → Shipped → Delivered; Cancelled প্রযোজ্য ক্ষেত্রে। Status history/audit trail রাখা উচিত।

# ৯. Technical Architecture — Design Constraints

| **Layer** | **নির্ধারিত প্রযুক্তি/নীতি** |
| --- | --- |
| Frontend | React + Vite + JavaScript + Tailwind CSS + React Router |
| State | Zustand; cart persistence via LocalStorage |
| Product data | GitHub repository-তে JSON |
| Product images | GitHub repository assets |
| Hosting | GitHub Pages; site path /shop/ |
| Order service | Google Apps Script Web App; quota-aware |
| Order storage | Google Sheets as spreadsheet-based store, not SQL/NoSQL DB |
| Invoice | Google Drive PDF via Apps Script |
| Email | Gmail via Apps Script; quota and delivery failure handling |
| Image upload backend | Local Windows Node.js + Express + Sharp; only when needed |

গুরুত্বপূর্ণ: Local image-upload backend বন্ধ থাকলেও customer website এবং order receiving service চালু থাকতে হবে। Customer checkout কখনো local laptop-এর ওপর নির্ভর করবে না।

Apps Script browser CORS/redirect behaviour বাস্তবায়নের সময় পরীক্ষা করতে হবে। Public order endpoint-এ validation, idempotency key, spam/abuse controls এবং safe response প্রয়োজন। Admin write operations public unauthenticated endpoint দিয়ে করা যাবে না।

# ১০. Security, Privacy ও Reliability

-   Browser থেকে পাঠানো price/discount/stock বিশ্বাস করা যাবে না; authoritative product data দিয়ে server-side পুনরায় হিসাব করতে হবে।
-   GitHub Personal Access Token কখনো frontend JavaScript বা public repository-তে রাখা যাবে না; local backend-এর protected environment-এ রাখতে হবে।
-   Admin operations-এর জন্য authentication, authorization এবং least-privilege access।
-   Google Sheet/Drive public share করা যাবে না; invoice link শুধু অনুমোদিত recipient-কে দিতে হবে।
-   Order tracking-এ Order ID-এর সঙ্গে phone verification বা equivalent verification রাখতে হবে।
-   Duplicate order ঠেকাতে idempotency key; repeated request যেন দ্বিতীয় order না বানায়।
-   Email/PDF failure-এর retry state, log এবং admin-visible error থাকতে হবে।
-   Google Apps Script, Sheets, Drive ও Gmail free quotas/limits আছে; zero-budget মানে unlimited নয়। Backup ও quota monitoring প্রয়োজন।
-   Customer PII সীমিতভাবে সংগ্রহ ও সংরক্ষণ করতে হবে; access ও retention policy নির্ধারণ করতে হবে।

# ১১. Accessibility ও Interaction States

-   Keyboard navigation এবং visible focus ring।
-   Buttons/inputs-এর accessible labels; শুধু color দিয়ে status বোঝানো যাবে না।
-   Text/background contrast পাঠযোগ্য হতে হবে।
-   Image-এ meaningful alt text; decorative image-এর alt ফাঁকা।
-   সব গুরুত্বপূর্ণ screen-এ loading, empty, success, validation error, network error ও disabled states।
-   Form error field-এর পাশে দেখাতে হবে; submit failure হলে user-entered data হারানো যাবে না।
-   Product unavailable হলে Add to Cart নিষ্ক্রিয় এবং কারণ স্পষ্টভাবে দেখাতে হবে।

# ১২. Design Deliverables ও Acceptance Checklist

| **Deliverable** | **Acceptance criteria** |
| --- | --- |
| Homepage | Desktop/mobile layout, hero, five categories, product sections, footer। |
| Listing/Category | Filters, sort, pagination, responsive product cards। |
| Product detail | Gallery, variants, pricing, stock, cart actions, related products। |
| Cart/Checkout | Persistent cart, correct totals, COD-only checkout, validation। |
| Order pages | Confirmation, invoice access, secure tracking timeline। |
| Admin | Dashboard, CRUD, image manager, orders, invoices, settings। |
| Routing/SEO | Unique stable product URLs, metadata, canonical, sitemap, deep-link test। |
| Responsive | Phone, tablet, desktop layouts and touch targets। |
| Security | No public secrets, protected admin actions, validated order creation। |

এই ডকুমেন্টের পরবর্তী পর্যায়ে প্রতিটি স্ক্রিনের high-fidelity mockup, component measurements, spacing tokens এবং interaction prototypes আলাদা করে চূড়ান্ত করা যেতে পারে।