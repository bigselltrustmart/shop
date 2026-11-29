/* =========================================================
   Bigsell Trust Mart - shared behaviour for every page
   ========================================================= */
(function () {
  "use strict";

  /* ---------- small helpers ---------- */
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

  const ESCAPES = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  };
  const escapeHTML = (value) =>
    String(value).replace(/[&<>"']/g, (char) => ESCAPES[char]);

  const bdt = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
  const formatBDT = (amount) =>
    Number.isFinite(Number(amount))
      ? "৳ " + bdt.format(Number(amount))
      : "Ask for price";

  const getCategory = (id) => CATEGORIES.find((category) => category.id === id);
  const getProducts = (id) => PRODUCTS[id] || [];
  const totalProducts = () =>
    CATEGORIES.reduce((sum, category) => sum + getProducts(category.id).length, 0);

  /* Products can hold several photos; a single `image` still works. */
  const galleryOf = (product) => {
    if (window.BBImages && BBImages.galleryOf) return BBImages.galleryOf(product);
    if (product && Array.isArray(product.images)) return product.images.filter(Boolean);
    return product && product.image ? [product.image] : [];
  };

  const whatsappLink = (message) =>
    "https://wa.me/" +
    STORE.whatsapp +
    (message ? "?text=" + encodeURIComponent(message) : "");

  /* ---------- keep contact details in one place ---------- */
  function hydrateStoreInfo(root = document) {
    $$("[data-phone-link]", root).forEach((el) =>
      el.setAttribute("href", "tel:" + STORE.phone)
    );
    $$("[data-phone-text]", root).forEach((el) => {
      el.textContent = STORE.phoneDisplay;
    });
    $$("[data-whatsapp-link]", root).forEach((el) =>
      el.setAttribute("href", whatsappLink())
    );
    $$("[data-facebook-link]", root).forEach((el) =>
      el.setAttribute("href", STORE.facebook)
    );
    $$("[data-email-link]", root).forEach((el) =>
      el.setAttribute("href", "mailto:" + STORE.email)
    );
    $$("[data-email-text]", root).forEach((el) => {
      el.textContent = STORE.email;
    });
    $$("[data-store-address]", root).forEach((el) => {
      el.textContent = STORE.address;
    });
    $$("[data-store-hours]", root).forEach((el) => {
      el.textContent = STORE.hours;
    });
  }

  /* ---------- header category menu ---------- */
  function renderNavCategories() {
    const menu = $("#navCategoryMenu");
    if (!menu) return;

    menu.innerHTML =
      CATEGORIES.map(
        (category) => `
        <a class="dropdown-link" href="category.html?cat=${category.id}">
          <span class="dropdown-emoji" aria-hidden="true">${category.emoji}</span>
          <span class="dropdown-text">
            <strong>${escapeHTML(category.name)}</strong>
            <small>${getProducts(category.id).length} products</small>
          </span>
        </a>`
      ).join("") +
      `<a class="dropdown-all" href="index.html#categories">Browse all ${totalProducts()} products <span aria-hidden="true">→</span></a>`;
  }

  /* ---------- footer ---------- */
  function renderFooter() {
    const categoryList = $("#footerCategories");
    if (categoryList) {
      categoryList.innerHTML = CATEGORIES.slice(0, 5).map(
        (category) => `
        <li><a href="category.html?cat=${category.id}">${escapeHTML(category.name)}</a></li>`
      ).join("");
    }

    const contactList = $("#footerContact");
    if (contactList) {
      contactList.innerHTML = `
        <li>
          <a class="footer-contact-link" href="${STORE.facebook}" target="_blank" rel="noopener">
            <span class="footer-contact-icon" aria-hidden="true">📘</span>
            <span><strong>Facebook Page</strong><small>${escapeHTML(STORE.facebookName)}</small></span>
          </a>
        </li>
        <li>
          <a class="footer-contact-link" href="${whatsappLink()}" target="_blank" rel="noopener">
            <span class="footer-contact-icon" aria-hidden="true">💬</span>
            <span><strong>WhatsApp</strong><small>${STORE.phoneDisplay}</small></span>
          </a>
        </li>
        <li>
          <a class="footer-contact-link" href="mailto:${STORE.email}">
            <span class="footer-contact-icon" aria-hidden="true">✉️</span>
            <span><strong>Email</strong><small>${STORE.email}</small></span>
          </a>
        </li>
        <li>
          <a class="footer-contact-link" href="tel:${STORE.phone}">
            <span class="footer-contact-icon" aria-hidden="true">📞</span>
            <span><strong>Call us</strong><small>${STORE.phoneDisplay}</small></span>
          </a>
        </li>`;
    }
  }

  /* ---------- product markup ---------- */
  function productCard(category, product, index) {
    const photos = galleryOf(product);
    const hasPhotos = photos.length > 0;
    const hasGallery = photos.length > 1;

    const searchText = [
      product.name,
      product.desc,
      category.name,
      product.badge || "",
    ]
      .join(" ")
      .toLowerCase();

    return `
      <article class="product-card" style="--accent: ${category.accent}" data-search="${escapeHTML(searchText)}">
        <div class="product-media${hasPhotos ? " has-photo" : ""}${hasGallery ? " has-gallery" : ""}"
             data-category="${category.id}" data-index="${index}">
          ${product.badge ? `<span class="product-badge">${escapeHTML(product.badge)}</span>` : ""}
          <span class="product-emoji" aria-hidden="true">${product.emoji}</span>
          ${
            hasPhotos
              ? `<img class="product-photo" src="${escapeHTML(
                  photos[0]
                )}" alt="" loading="lazy" decoding="async">`
              : ""
          }
          <span class="product-tag">${escapeHTML(category.name)}</span>
          ${
            hasGallery
              ? `<span class="photo-count" aria-hidden="true">1/${photos.length}</span>
                 <div class="photo-dots" role="group" aria-label="${escapeHTML(
                   product.name
                 )} photos">
                   ${photos
                     .map(
                       (_, shot) =>
                         `<button class="photo-dot${
                           shot === 0 ? " is-active" : ""
                         }" type="button" data-shot="${shot}"
                                  aria-label="Show photo ${shot + 1} of ${
                           photos.length
                         }"${shot === 0 ? ' aria-current="true"' : ""}></button>`
                     )
                     .join("")}
                 </div>`
              : ""
          }
        </div>
        <div class="product-body">
          <h3 class="product-name">${escapeHTML(product.name)}</h3>
          <p class="product-desc">${escapeHTML(product.desc)}</p>
          <button class="price-btn" type="button"
                  data-category="${category.id}" data-index="${index}"
                  aria-label="See price and buying details for ${escapeHTML(product.name)}">
            <span class="price-btn-label">Price</span>
            <strong class="price-btn-value">${formatBDT(product.price)}</strong>
            <span class="price-btn-icon" aria-hidden="true">→</span>
          </button>
        </div>
      </article>`;
  }

  /* ---------- photo switching on product cards ---------- */
  function productForMedia(media) {
    const index = Number(media.dataset.index);
    return getProducts(media.dataset.category)[index] || null;
  }

  function setZoomOrigin(element, clientX, clientY) {
    const rect = element.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((clientY - rect.top) / rect.height) * 100));
    element.style.setProperty("--zx", x.toFixed(2) + "%");
    element.style.setProperty("--zy", y.toFixed(2) + "%");
  }

  function preloadShots(photos, index) {
    [index + 1, index - 1].forEach((position) => {
      const wrapped = ((position % photos.length) + photos.length) % photos.length;
      if (wrapped === index) return;
      const preload = new Image();
      preload.src = photos[wrapped];
    });
  }

  function showShot(media, index) {
    const photos = galleryOf(productForMedia(media));
    if (!photos.length) return;

    const next = ((index % photos.length) + photos.length) % photos.length;
    media.dataset.shot = String(next);

    const photo = $(".product-photo", media);
    if (photo) {
      delete photo.dataset.broken;
      photo.hidden = false;
      photo.src = photos[next];
    }

    const counter = $(".photo-count", media);
    if (counter) counter.textContent = next + 1 + "/" + photos.length;

    $$(".photo-dot", media).forEach((dot, position) => {
      dot.classList.toggle("is-active", position === next);
      if (position === next) dot.setAttribute("aria-current", "true");
      else dot.removeAttribute("aria-current");
    });

    preloadShots(photos, next);
  }

  function initProductGalleries() {
    document.addEventListener("click", (event) => {
      const dot = event.target.closest(".photo-dot");
      if (!dot) return;
      event.preventDefault();
      event.stopPropagation();
      const media = dot.closest(".product-media");
      if (media) showShot(media, Number(dot.dataset.shot) || 0);
    });

    /* Zoom follows the pointer across the product image. */
    document.addEventListener(
      "pointermove",
      (event) => {
        if (event.pointerType && event.pointerType !== "mouse") return;
        const media = event.target.closest && event.target.closest(".product-media");
        if (!media || !media.classList.contains("has-photo")) return;
        setZoomOrigin(media, event.clientX, event.clientY);
      },
      { passive: true }
    );

    /* Swipe between photos on touch screens. */
    let swipe = null;
    document.addEventListener(
      "pointerdown",
      (event) => {
        if (event.pointerType === "mouse") return;
        const media =
          event.target.closest && event.target.closest(".product-media.has-gallery");
        if (!media || event.target.closest("button")) return;
        swipe = { media, x: event.clientX, y: event.clientY };
      },
      { passive: true }
    );
    document.addEventListener(
      "pointerup",
      (event) => {
        if (!swipe) return;
        const dx = event.clientX - swipe.x;
        const dy = event.clientY - swipe.y;
        const media = swipe.media;
        swipe = null;
        if (Math.abs(dx) < 38 || Math.abs(dx) < Math.abs(dy)) return;
        const current = Number(media.dataset.shot || 0);
        showShot(media, dx < 0 ? current + 1 : current - 1);
      },
      { passive: true }
    );

    /* A broken card photo tries the next photo, then reveals the emoji. */
    document.addEventListener(
      "error",
      (event) => {
        const image = event.target;
        if (!(image instanceof HTMLImageElement)) return;
        if (!image.classList.contains("product-photo")) return;

        const media = image.closest(".product-media");
        if (!media) return;

        const photos = galleryOf(productForMedia(media));
        const tried = new Set(
          String(media.dataset.tried || "")
            .split(",")
            .filter(Boolean)
            .map(Number)
        );
        tried.add(Number(media.dataset.shot || 0));

        const next = photos.findIndex((_, position) => !tried.has(position));
        if (next === -1) {
          image.remove();
          media.classList.remove("has-photo");
          return;
        }

        media.dataset.tried = Array.from(tried).join(",");
        showShot(media, next);
      },
      true
    );
  }

  /* ---------- homepage ---------- */
  function renderHome() {
    const sectionsRoot = $("#categorySections");
    if (!sectionsRoot) return;

    sectionsRoot.innerHTML = CATEGORIES.map((category, position) => {
      const products = getProducts(category.id);
      return `
        <section class="category-section reveal" id="cat-${category.id}"
                 style="--accent: ${category.accent}" aria-labelledby="title-${category.id}">
          <div class="section-head">
            <div class="section-title">
              <p class="section-kicker">
                <span class="kicker-emoji" aria-hidden="true">${category.emoji}</span>
                Collection ${String(position + 1).padStart(2, "0")} · ${products.length} products
              </p>
              <h2 id="title-${category.id}">${escapeHTML(category.name)}</h2>
              <p class="section-sub">${escapeHTML(category.tagline)}</p>
            </div>
            <a class="link-arrow" href="category.html?cat=${category.id}">
              View collection <span aria-hidden="true">→</span>
            </a>
          </div>
          <div class="product-grid">
            ${products.map((product, index) => productCard(category, product, index)).join("")}
          </div>
        </section>`;
    }).join("");

    const chips = $("#categoryChips");
    if (chips) {
      chips.innerHTML = CATEGORIES.map(
        (category) => `
        <a class="chip" href="#cat-${category.id}">
          <span class="chip-emoji" aria-hidden="true">${category.emoji}</span>
          ${escapeHTML(category.name)}
          <span class="chip-count">${getProducts(category.id).length}</span>
        </a>`
      ).join("");
    }

    const status = $("#catalogStatus");
    if (status) {
      status.textContent = `${totalProducts()} products across ${CATEGORIES.length} collections. Tap any price button for buying details.`;
    }

    const heroStats = $$("[data-stat]");
    heroStats.forEach((el) => {
      if (el.dataset.stat === "products") el.textContent = totalProducts();
      if (el.dataset.stat === "categories") el.textContent = CATEGORIES.length;
    });
  }

  /* ---------- search on the homepage ---------- */
  function initSearch() {
    const input = $("#productSearch");
    if (!input) return;

    const status = $("#catalogStatus");
    const emptyState = $("#emptyState");
    const clearButton = $("#clearSearch");
    const sections = $$("#categorySections .category-section");
    const cards = $$("#categorySections .product-card");
    const originalStatus = status ? status.textContent : "";
    let timer;

    function applyFilter() {
      const query = input.value.trim().toLowerCase();
      let visible = 0;

      cards.forEach((card) => {
        const matches = !query || card.dataset.search.includes(query);
        card.hidden = !matches;
        if (matches) visible += 1;
      });

      sections.forEach((section) => {
        section.hidden = !$$(".product-card", section).some((card) => !card.hidden);
      });

      if (emptyState) emptyState.hidden = !(query && visible === 0);

      if (status) {
        status.textContent = query
          ? `Showing ${visible} of ${cards.length} products matching “${input.value.trim()}”`
          : originalStatus;
      }
    }

    input.addEventListener("input", () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(applyFilter, 100);
    });

    if (clearButton) {
      clearButton.addEventListener("click", () => {
        input.value = "";
        applyFilter();
        input.focus();
      });
    }
  }

  /* ---------- category page ---------- */
  function renderCategoryPage() {
    const grid = $("#categoryProducts");
    if (!grid) return;

    const params = new URLSearchParams(window.location.search);
    const requestedId = params.get("cat") || CATEGORIES[0].id;
    const position = CATEGORIES.findIndex((category) => category.id === requestedId);
    const category = CATEGORIES[position];

    if (!category) {
      document.title = "Collection not found — " + STORE.name;
      const title = $("#catTitle");
      if (title) title.textContent = "We couldn't find that collection";
      const desc = $("#catDesc");
      if (desc) desc.textContent = "The link may be incomplete, or the collection may have moved. Browse everything we currently stock.";
      const kicker = $("#catKicker");
      if (kicker) kicker.textContent = "Collection not found";
      const emoji = $("#catEmoji");
      if (emoji) emoji.textContent = "🧭";
      $("#categoryView").hidden = true;
      $("#categoryNotFound").hidden = false;
      return;
    }

    const products = getProducts(category.id);
    const hero = $("#catHero");
    if (hero) hero.style.setProperty("--accent", category.accent);
    document.documentElement.style.setProperty("--page-accent", category.accent);

    document.title = category.name + " — " + STORE.name;

    const setText = (id, value) => {
      const el = document.getElementById(id);
      if (el) el.textContent = value;
    };

    setText("catKicker", `Collection ${String(position + 1).padStart(2, "0")} · ${products.length} products`);
    setText("catTitle", category.name);
    setText("catEmoji", category.emoji);
    setText("catDesc", category.description);
    setText("crumbCurrent", category.name);
    setText("categoryCount", `${products.length} products in this collection`);
    setText("catMetaProducts", `${products.length} products`);
    setText("catMetaNote", "Prices in BDT");

    grid.innerHTML = products
      .map((product, index) => productCard(category, product, index))
      .join("");

    const related = $("#relatedCategories");
    if (related) {
      related.innerHTML = CATEGORIES.filter((item) => item.id !== category.id)
        .map(
          (item) => `
          <a class="chip" href="category.html?cat=${item.id}">
            <span class="chip-emoji" aria-hidden="true">${item.emoji}</span>
            ${escapeHTML(item.name)}
          </a>`
        )
        .join("");
    }

    const pager = $("#categoryPager");
    if (pager) {
      const prev = CATEGORIES[(position - 1 + CATEGORIES.length) % CATEGORIES.length];
      const next = CATEGORIES[(position + 1) % CATEGORIES.length];
      pager.innerHTML = `
        <a class="pager-card" href="category.html?cat=${prev.id}">
          <span class="pager-label">← Previous collection</span>
          <strong>${prev.emoji} ${escapeHTML(prev.name)}</strong>
        </a>
        <a class="pager-card pager-next" href="category.html?cat=${next.id}">
          <span class="pager-label">Next collection →</span>
          <strong>${next.emoji} ${escapeHTML(next.name)}</strong>
        </a>`;
    }
  }

  /* ---------- price / buying-details dialog ---------- */
  let modal = null;
  let lastTrigger = null;
  let modalShots = { categoryId: null, index: 0, photos: [], name: "" };

  function buildModal() {
    modal = document.createElement("div");
    modal.id = "productModal";
    modal.className = "modal-backdrop";
    modal.hidden = true;
    modal.innerHTML = `
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="modalTitle" tabindex="-1">
        <button class="modal-close" type="button" data-modal-close aria-label="Close buying details">✕</button>
        <div class="modal-media" id="modalMedia">
          <p class="modal-media-kicker">Bigsell Trust Mart</p>
          <span class="modal-emoji" id="modalEmoji" aria-hidden="true"></span>
          <img class="modal-photo" id="modalPhoto" alt="" hidden>
          <button class="modal-nav modal-nav--prev" id="modalPrev" type="button" aria-label="Previous photo" hidden>‹</button>
          <button class="modal-nav modal-nav--next" id="modalNext" type="button" aria-label="Next photo" hidden>›</button>
          <div class="modal-media-bottom">
            <div class="modal-media-meta">
              <span class="modal-count" id="modalCount" aria-live="polite" hidden></span>
              <p class="modal-category" id="modalCategory"></p>
            </div>
            <div class="modal-thumbs" id="modalThumbs" role="group" aria-label="Product photos" hidden></div>
          </div>
        </div>
        <div class="modal-body">
          <p class="modal-kicker" id="modalKicker"></p>
          <h2 id="modalTitle"></h2>
          <p class="modal-desc" id="modalDesc"></p>
          <p class="modal-gallery-note" id="modalGalleryNote" hidden></p>
          <div class="modal-price">
            <span class="modal-price-label">Price</span>
            <strong id="modalPrice"></strong>
            <small id="modalUnit"></small>
          </div>
          <p class="modal-note">
            <span aria-hidden="true">🛍️</span>
            <span>No cart, no online payment. Call or WhatsApp us for buying any products — we confirm stock and delivery personally.</span>
          </p>
          <div class="modal-actions">
            <a class="btn btn-primary" data-phone-link href="#">
              <span aria-hidden="true">📞</span> Call us
            </a>
            <a class="btn btn-wa" data-whatsapp-link href="#" target="_blank" rel="noopener">
              <span aria-hidden="true">💬</span> WhatsApp
            </a>
          </div>
          <p class="modal-footnote">Price in BDT. Delivery charge depends on your location.</p>
        </div>
      </div>`;
    document.body.appendChild(modal);
    hydrateStoreInfo(modal);

    const media = $("#modalMedia", modal);
    const photo = $("#modalPhoto", modal);

    /* Hover zoom follows the pointer; tap toggles it on touch screens. */
    media.addEventListener("pointermove", (event) => {
      if (!media.classList.contains("has-photo")) return;
      setZoomOrigin(media, event.clientX, event.clientY);
    });

    media.addEventListener("click", (event) => {
      if (event.target.closest("button")) return;
      if (!media.classList.contains("has-photo")) return;
      if (window.matchMedia("(hover: hover)").matches) return;
      media.classList.toggle("is-zoomed");
    });

    $("#modalPrev", modal).addEventListener("click", () => stepModalShot(-1));
    $("#modalNext", modal).addEventListener("click", () => stepModalShot(1));

    $("#modalThumbs", modal).addEventListener("click", (event) => {
      const thumb = event.target.closest(".modal-thumb");
      if (!thumb) return;
      modalShots.index = Number(thumb.dataset.shot) || 0;
      renderModalShot();
    });

    /* Skip broken photos instead of showing a broken-image icon. */
    photo.addEventListener("error", () => {
      if (!modalShots.photos.length) return;
      const tried = new Set(
        String(photo.dataset.tried || "")
          .split(",")
          .filter(Boolean)
          .map(Number)
      );
      tried.add(modalShots.index);
      const next = modalShots.photos.findIndex((_, index) => !tried.has(index));

      if (next === -1) {
        media.classList.remove("has-photo");
        photo.hidden = true;
        photo.removeAttribute("src");
        return;
      }

      photo.dataset.tried = Array.from(tried).join(",");
      modalShots.index = next;
      renderModalShot();
    });

    modal.addEventListener("click", (event) => {
      if (event.target === modal || event.target.closest("[data-modal-close]")) {
        closeModal();
      }
    });

    modal.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeModal();
        return;
      }
      if (event.key === "ArrowRight") {
        if (modalShots.photos.length > 1) {
          event.preventDefault();
          stepModalShot(1);
        }
        return;
      }
      if (event.key === "ArrowLeft") {
        if (modalShots.photos.length > 1) {
          event.preventDefault();
          stepModalShot(-1);
        }
        return;
      }
      if (event.key !== "Tab") return;

      const focusable = $$(
        'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
        modal
      ).filter((el) => el.offsetParent !== null);
      if (!focusable.length) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });
  }

  function buildModalThumbs() {
    const thumbs = $("#modalThumbs", modal);
    if (!thumbs) return;

    thumbs.innerHTML = modalShots.photos
      .map(
        (src, index) => `
        <button class="modal-thumb${index === 0 ? " is-active" : ""}" type="button"
                data-shot="${index}" aria-label="Show photo ${index + 1} of ${
          modalShots.photos.length
        }">
          <img src="${escapeHTML(src)}" alt="" loading="lazy" decoding="async">
        </button>`
      )
      .join("");
  }

  function renderModalShot() {
    if (!modal) return;

    const media = $("#modalMedia", modal);
    const photo = $("#modalPhoto", modal);
    const count = $("#modalCount", modal);
    const total = modalShots.photos.length;

    media.classList.toggle("has-gallery", total > 1);
    media.classList.toggle("has-photo", total > 0);
    media.classList.remove("is-zoomed");
    $("#modalPrev", modal).hidden = total < 2;
    $("#modalNext", modal).hidden = total < 2;
    $("#modalThumbs", modal).hidden = total < 2;
    count.hidden = total < 2;

    if (!total) {
      photo.hidden = true;
      photo.removeAttribute("src");
      photo.alt = "";
      count.textContent = "";
      return;
    }

    const index = ((modalShots.index % total) + total) % total;
    modalShots.index = index;

    delete photo.dataset.broken;
    photo.hidden = false;
    photo.src = modalShots.photos[index];
    photo.alt = `${modalShots.name} — photo ${index + 1} of ${total}`;
    count.textContent = index + 1 + " / " + total;

    $$(".modal-thumb", modal).forEach((thumb, position) => {
      thumb.classList.toggle("is-active", position === index);
      if (position === index) thumb.setAttribute("aria-current", "true");
      else thumb.removeAttribute("aria-current");
    });

    preloadShots(modalShots.photos, index);
  }

  function stepModalShot(delta) {
    if (!modal || modalShots.photos.length < 2) return;
    modalShots.index += delta;
    renderModalShot();
  }

  function openModal(categoryId, index, trigger) {
    const category = getCategory(categoryId);
    const product = getProducts(categoryId)[index];
    if (!category || !product) return;

    if (!modal) buildModal();

    const modalMedia = $("#modalMedia", modal);
    modalMedia.style.setProperty("--accent", category.accent);
    $("#modalEmoji", modal).textContent = product.emoji;

    const photos = galleryOf(product);
    modalShots = { categoryId, index: 0, photos, name: product.name };

    const modalPhoto = $("#modalPhoto", modal);
    delete modalPhoto.dataset.tried;
    buildModalThumbs();
    renderModalShot();

    const galleryNote = $("#modalGalleryNote", modal);
    if (photos.length) {
      const hover = window.matchMedia("(hover: hover)").matches;
      galleryNote.hidden = false;
      galleryNote.textContent =
        (hover ? "Hover the photo to zoom in." : "Tap the photo to zoom in.") +
        (photos.length > 1
          ? " Use the thumbnails or arrow keys to see the other photos."
          : "");
    } else {
      galleryNote.hidden = true;
      galleryNote.textContent = "";
    }

    $("#modalCategory", modal).textContent = category.name;
    $("#modalKicker", modal).textContent =
      (product.badge ? product.badge + " · " : "") + category.name;
    $("#modalTitle", modal).textContent = product.name;
    $("#modalDesc", modal).textContent = product.desc;
    $("#modalPrice", modal).textContent = formatBDT(product.price);
    $("#modalUnit", modal).textContent = product.unit;

    const whatsapp = $("[data-whatsapp-link]", modal);
    if (whatsapp) {
      whatsapp.setAttribute(
        "href",
        whatsappLink(
          `Hi ${STORE.name}! I'm interested in "${product.name}" (${formatBDT(
            product.price
          )}). Is it available?`
        )
      );
    }

    lastTrigger = trigger || null;
    modal.hidden = false;
    document.body.classList.add("modal-open");
    $(".modal", modal).focus();
  }

  function closeModal() {
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    document.body.classList.remove("modal-open");
    const media = $("#modalMedia", modal);
    if (media) media.classList.remove("is-zoomed");
    if (lastTrigger) lastTrigger.focus();
  }

  function initPriceButtons() {
    document.addEventListener("click", (event) => {
      const button = event.target.closest("[data-category][data-index].price-btn");
      if (!button) return;
      openModal(button.dataset.category, Number(button.dataset.index), button);
    });
  }

  /* ---------- navigation ---------- */
  function initNavigation() {
    const toggle = $(".nav-toggle");
    const nav = $("#siteNav");
    const dropdownButton = $(".nav-drop-btn");
    const dropdown = dropdownButton ? dropdownButton.closest(".nav-dropdown") : null;

    function closeNav() {
      if (!nav || !toggle) return;
      nav.classList.remove("open");
      toggle.classList.remove("is-open");
      toggle.setAttribute("aria-expanded", "false");
    }

    function closeDropdown() {
      if (!dropdown || !dropdownButton) return;
      dropdown.classList.remove("open");
      dropdownButton.setAttribute("aria-expanded", "false");
    }

    if (toggle && nav) {
      toggle.addEventListener("click", () => {
        const isOpen = nav.classList.toggle("open");
        toggle.classList.toggle("is-open", isOpen);
        toggle.setAttribute("aria-expanded", String(isOpen));
      });

      nav.addEventListener("click", (event) => {
        if (event.target.closest("a")) closeNav();
      });
    }

    if (dropdownButton) {
      dropdownButton.addEventListener("click", (event) => {
        event.stopPropagation();
        const isOpen = dropdown.classList.toggle("open");
        dropdownButton.setAttribute("aria-expanded", String(isOpen));
      });
    }

    document.addEventListener("click", (event) => {
      if (!event.target.closest(".nav-dropdown")) closeDropdown();
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        closeDropdown();
        closeNav();
      }
    });

    window.addEventListener("resize", () => {
      if (window.innerWidth > 1000) closeNav();
    });

    const header = $(".site-header");
    if (header) {
      const setScrolled = () =>
        header.classList.toggle("is-scrolled", window.scrollY > 8);
      setScrolled();
      window.addEventListener("scroll", setScrolled, { passive: true });
    }
  }

  /* ---------- gentle scroll reveal ---------- */
  function initReveal() {
    const items = $$(".reveal:not(.is-visible)");
    if (!items.length) return;

    if (
      !("IntersectionObserver" in window) ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      items.forEach((item) => item.classList.add("is-visible"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        });
      },
      { rootMargin: "0px 0px -60px 0px", threshold: 0.03 }
    );

    items.forEach((item) => observer.observe(item));
  }

  /* ---------- image fallbacks ---------- */
  function initPhotoFallbacks() {
    $$("img[data-fallback]").forEach((image) => {
      const swap = () => {
        if (image.dataset.fellBack === "true") return;
        image.dataset.fellBack = "true";
        const frame = image.closest(".founder-photo");
        if (frame) frame.classList.add("is-placeholder");
        image.src = image.dataset.fallback;
      };

      image.addEventListener("error", swap, { once: true });
      if (image.complete && image.naturalWidth === 0) swap();
    });
  }

  /* ---------- boot ---------- */
  document.addEventListener("DOMContentLoaded", () => {
    hydrateStoreInfo();
    renderNavCategories();
    renderFooter();
    renderHome();
    renderCategoryPage();
    hydrateStoreInfo();
    initSearch();
    initProductGalleries();
    initPriceButtons();
    initNavigation();
    initPhotoFallbacks();
    initReveal();

    $$("[data-year]").forEach((el) => {
      el.textContent = new Date().getFullYear();
    });
  });
})();
