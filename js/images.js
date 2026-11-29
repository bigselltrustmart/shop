/* =========================================================
   Bigsell Trust Mart - saved product photos
   ---------------------------------------------------------
   Photos added from manage.html are kept in this browser's
   localStorage and applied on top of PRODUCTS before the
   page renders. Downloading data.js from manage.html makes
   them permanent for every visitor.

   A product can hold several photos (colours / variants):
     images: ["images/products/red.jpg", "images/products/blue.jpg"]
   The first photo is the cover. A single `image` is still
   supported and is treated as a one-photo gallery.
   ========================================================= */
(function () {
  "use strict";

  const STORAGE_KEY = "bb.catalog.overlay.v1";
  const STORAGE_WARN_BYTES = 4.2 * 1024 * 1024;
  const MAX_PHOTOS = 10;

  const emptyState = () => ({ images: {}, galleries: {}, products: {} });

  function readState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return emptyState();

      const parsed = JSON.parse(raw);
      return {
        images:
          parsed && parsed.images && typeof parsed.images === "object"
            ? parsed.images
            : {},
        galleries:
          parsed && parsed.galleries && typeof parsed.galleries === "object"
            ? parsed.galleries
            : {},
        products:
          parsed && parsed.products && typeof parsed.products === "object"
            ? parsed.products
            : {},
      };
    } catch (error) {
      console.warn("Bigsell Trust Mart: saved product photos could not be read.", error);
      return emptyState();
    }
  }

  function writeState(state) {
    const payload = JSON.stringify(state);
    if (payload.length > STORAGE_WARN_BYTES) {
      const error = new Error("STORAGE_FULL");
      error.code = "STORAGE_FULL";
      throw error;
    }
    localStorage.setItem(STORAGE_KEY, payload);
    return payload.length;
  }

  function clearState() {
    localStorage.removeItem(STORAGE_KEY);
  }

  function usage(state) {
    return JSON.stringify(state || readState()).length;
  }

  function productKey(categoryId, product) {
    return categoryId + "::" + String((product && product.name) || "");
  }

  function productsFor(categoryId) {
    return (typeof PRODUCTS !== "undefined" && PRODUCTS[categoryId]) || [];
  }

  function findProduct(categoryId, name) {
    return productsFor(categoryId).find((product) => product.name === name) || null;
  }

  /* Accept only non-empty strings, drop duplicates, keep order, cap the list. */
  function cleanGallery(list) {
    if (!Array.isArray(list)) return [];
    const seen = new Set();
    const clean = [];
    list.forEach((value) => {
      if (typeof value !== "string") return;
      const url = value.trim();
      if (!url || seen.has(url)) return;
      seen.add(url);
      clean.push(url);
    });
    return clean.slice(0, MAX_PHOTOS);
  }

  /* Normalise any product shape into an array of photo URLs. */
  function galleryOf(product) {
    if (!product) return [];
    const list = cleanGallery(product.images);
    if (list.length) return list;
    if (typeof product.image === "string" && product.image.trim()) {
      return [product.image.trim()];
    }
    return [];
  }

  /* Store a gallery on a product, keeping `image` as the cover alias. */
  function setGallery(product, list) {
    if (!product) return [];
    const clean = cleanGallery(list);
    if (!clean.length) {
      delete product.images;
      delete product.image;
      return [];
    }
    product.images = clean;
    product.image = clean[0];
    return clean;
  }

  /* Apply saved additions and photo overrides to PRODUCTS. */
  function applyOverlay() {
    if (typeof PRODUCTS === "undefined") return;

    const state = readState();

    Object.keys(state.products).forEach((categoryId) => {
      const additions = Array.isArray(state.products[categoryId])
        ? state.products[categoryId]
        : [];

      if (!Array.isArray(PRODUCTS[categoryId])) {
        const knownCategory =
          typeof CATEGORIES !== "undefined" &&
          CATEGORIES.some((category) => category.id === categoryId);
        if (!knownCategory) return;
        PRODUCTS[categoryId] = [];
      }

      additions.forEach((product) => {
        if (!product || !product.name) return;
        const alreadyThere = PRODUCTS[categoryId].some(
          (existing) => existing.name === product.name
        );
        if (!alreadyThere) PRODUCTS[categoryId].push(Object.assign({}, product));
      });
    });

    Object.keys(PRODUCTS).forEach((categoryId) => {
      (PRODUCTS[categoryId] || []).forEach((product) => {
        const key = productKey(categoryId, product);

        /* New multi-photo override. An empty array clears existing photos. */
        if (Object.prototype.hasOwnProperty.call(state.galleries, key)) {
          setGallery(product, state.galleries[key]);
          return;
        }

        /* Legacy single-photo override. */
        if (Object.prototype.hasOwnProperty.call(state.images, key)) {
          const image = state.images[key];
          if (Array.isArray(image)) setGallery(product, image);
          else if (image) setGallery(product, [image]);
          else setGallery(product, []);
        }
      });
    });
  }

  /* If the lead saree gets a photo, show it in the homepage collage. */
  function refreshHeroPhoto() {
    if (typeof PRODUCTS === "undefined") return;
    const media = document.querySelector(".art-card--front .art-card-media");
    if (!media) return;

    const product = productsFor("jamdani-saree")[0];
    const photos = galleryOf(product);
    if (!photos.length) return;

    const photo = document.createElement("img");
    photo.className = "art-photo";
    photo.alt = "";
    photo.decoding = "async";
    photo.src = photos[0];

    media.dataset.emoji = product.emoji || "🥻";
    media.classList.add("has-photo");
    media.textContent = "";
    media.appendChild(photo);
  }

  /* A broken path should reveal the emoji fallback, not an icon. */
  document.addEventListener(
    "error",
    (event) => {
      const image = event.target;
      if (!(image instanceof HTMLImageElement)) return;
      if (
        !image.classList.contains("product-photo") &&
        !image.classList.contains("modal-photo") &&
        !image.classList.contains("art-photo") &&
        !image.classList.contains("gallery-photo")
      ) {
        return;
      }

      /* The page scripts get a chance to try another photo in the gallery. */
      image.dataset.broken = "true";

      if (image.classList.contains("art-photo")) {
        const media = image.parentElement;
        image.remove();
        if (media) {
          media.classList.remove("has-photo");
          media.textContent = media.dataset.emoji || "🥻";
        }
      }
    },
    true
  );

  applyOverlay();

  window.BBImages = {
    storageKey: STORAGE_KEY,
    storageWarnBytes: STORAGE_WARN_BYTES,
    maxPhotos: MAX_PHOTOS,
    read: readState,
    write: writeState,
    clear: clearState,
    usage,
    productKey,
    productsFor,
    findProduct,
    cleanGallery,
    galleryOf,
    setGallery,
    applyOverlay,
    refreshHeroPhoto,
  };

  document.addEventListener("DOMContentLoaded", refreshHeroPhoto);
})();
