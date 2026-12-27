/**
 * Catalogue fetch and server-side price calculation.
 * The browser never sends trusted prices: only ids and quantities are used.
 */
var MAX_QTY_PER_LINE = 20
var MAX_TOTAL_QTY = 100
var MAX_LINES = 30
var MAX_ORDERS_PER_HOUR = 5
var CATALOGUE_CACHE_SECONDS = 300

function loadCatalogue_() {
  var products = fetchJson_(requireProp_('CATALOG_PRODUCTS_URL'))
  if (!Array.isArray(products)) throw new Error('The product catalogue is not a list.')
  var settings = {}
  try {
    settings = fetchJson_(requireProp_('CATALOG_SETTINGS_URL'))
  } catch (err) {
    logError_(err)
  }
  var delivery = (settings && settings.delivery) || {}
  return {
    products: products,
    divisions: (settings && settings.divisions) || [],
    store: (settings && settings.store) || {},
    delivery: {
      dhakaCharge: Number(delivery.dhakaCharge === undefined ? 0 : delivery.dhakaCharge),
      outsideCharge: Number(delivery.outsideCharge === undefined ? 0 : delivery.outsideCharge),
      freeOver: Number(delivery.freeOver === undefined ? 0 : delivery.freeOver),
      chargeNote: String(delivery.chargeNote || ''),
    },
  }
}

function fetchJson_(url) {
  var cache = CacheService.getScriptCache()
  var cacheKey = 'tm-json-' + sha256Hex_(url).slice(0, 20)
  var cached = cache.get(cacheKey)
  if (cached) {
    try {
      return JSON.parse(cached)
    } catch (ignored) {
      cache.remove(cacheKey)
    }
  }
  var response = UrlFetchApp.fetch(url, { muteHttpExceptions: true, followRedirects: true })
  var code = response.getResponseCode()
  if (code !== 200) throw new Error('Catalogue fetch failed with status ' + code + '.')
  var text = response.getContentText()
  var data = JSON.parse(text)
  if (text.length < 90000) cache.put(cacheKey, text, CATALOGUE_CACHE_SECONDS)
  return data
}

function validateItems_(items) {
  if (!Array.isArray(items) || items.length === 0) {
    throw validationError_('Your cart is empty. Add a product first.', 'items')
  }
  if (items.length > MAX_LINES) {
    throw validationError_('Your cart has too many different items. Please split the order.', 'items')
  }
  var merged = {}
  var lines = []
  items.forEach(function (item) {
    var productId = string_(item && item.productId, 40)
    var variantId = string_(item && item.variantId, 60) || null
    var quantity = Number(item && item.quantity)
    if (!productId) throw validationError_('An item in your cart has no product id.', 'items')
    if (!isFinite(quantity) || Math.floor(quantity) !== quantity || quantity < 1) {
      throw validationError_('Each item needs a whole quantity of 1 or more.', 'items')
    }
    var key = productId + '::' + (variantId || '')
    if (merged[key]) {
      merged[key].quantity += quantity
    } else {
      var line = { productId: productId, variantId: variantId, quantity: quantity }
      merged[key] = line
      lines.push(line)
    }
  })
  var totalQuantity = 0
  lines.forEach(function (line) {
    if (line.quantity > MAX_QTY_PER_LINE) {
      throw validationError_('You can order at most ' + MAX_QTY_PER_LINE + ' of one item.', 'items')
    }
    totalQuantity += line.quantity
  })
  if (totalQuantity > MAX_TOTAL_QTY) {
    throw validationError_('The order is too large. Please contact us for a bulk order.', 'items')
  }
  return lines
}

function validateCustomer_(customer) {
  if (!customer || typeof customer !== 'object') throw validationError_('Delivery details are missing.', 'customer')
  var name = string_(customer.name, 80)
  var phone = string_(customer.phone, 20).replace(/[\s-]/g, '')
  var email = string_(customer.email, 120)
  var division = string_(customer.division, 40)
  var district = string_(customer.district, 60)
  var address = string_(customer.address, 300)

  if (name.length < 3) throw validationError_('Enter your full name.', 'name')
  if (!/^01[3-9]\d{8}$/.test(phone)) throw validationError_('Enter an 11-digit mobile number, for example 01712345678.', 'phone')
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw validationError_('Enter a valid email address or leave it empty.', 'email')
  if (!division) throw validationError_('Select your division.', 'division')
  if (district.length < 2) throw validationError_('Enter your district.', 'district')
  if (address.length < 10) throw validationError_('Enter your full address: house, road, area.', 'address')

  return { name: name, phone: phone, email: email || null, division: division, district: district, address: address }
}

function isProductAvailable_(product) {
  return product.status === 'published' && product.stockStatus === 'in_stock'
}

/**
 * Rebuild every line from the authoritative catalogue.
 * Returns unit prices, line totals, discount and the delivery charge.
 */
function priceItems_(lines, catalogue, division) {
  var byId = {}
  catalogue.products.forEach(function (product) {
    byId[product.id] = product
  })

  var priced = []
  var subtotal = 0
  var discountTotal = 0

  lines.forEach(function (line) {
    var product = byId[line.productId]
    if (!product) {
      throw validationError_('An item in your cart is no longer sold. Remove it and try again.', 'items')
    }
    if (!isProductAvailable_(product)) {
      throw validationError_('"' + product.name + '" is not available right now.', 'items')
    }
    if (typeof product.stockQty === 'number' && product.stockQty < line.quantity) {
      throw validationError_('Only ' + product.stockQty + ' of "' + product.name + '" are left.', 'items')
    }

    var variant = null
    var variants = Array.isArray(product.variants) ? product.variants : []
    if (variants.length > 0) {
      if (!line.variantId) throw validationError_('Choose an option for "' + product.name + '".', 'items')
      for (var i = 0; i < variants.length; i++) {
        if (variants[i].id === line.variantId) variant = variants[i]
      }
      if (!variant) throw validationError_('That option for "' + product.name + '" is not sold.', 'items')
      if (variant.stockStatus !== 'in_stock') {
        throw validationError_('"' + product.name + ' (' + variant.label + ')" is out of stock.', 'items')
      }
    } else if (line.variantId) {
      throw validationError_('"' + product.name + '" has no options to choose.', 'items')
    }

    var priceDelta = variant && variant.priceDelta ? Number(variant.priceDelta) : 0
    var regular = Number(product.price)
    var sale = product.salePrice !== null && product.salePrice !== undefined ? Number(product.salePrice) : null
    if (sale !== null && (!isFinite(sale) || sale > regular)) sale = null
    // The option price difference is added to both the regular and the sale price,
    // the same way the product page shows it.
    var unitPrice = (sale === null ? regular : sale) + priceDelta
    regular = regular + priceDelta
    if (!isFinite(unitPrice) || unitPrice < 0) throw new Error('Bad price in catalogue for ' + product.id)

    var lineTotal = unitPrice * line.quantity
    subtotal += lineTotal
    if (sale !== null) discountTotal += (regular - unitPrice) * line.quantity

    priced.push({
      productId: product.id,
      slug: product.slug,
      name: product.name,
      sku: product.sku || '',
      variantId: variant ? variant.id : null,
      variantLabel: variant ? variant.label : null,
      quantity: line.quantity,
      unitPrice: unitPrice,
      lineTotal: lineTotal,
    })
  })

  var deliveryCharge = deliveryChargeForDivision_(subtotal, division, catalogue)

  return {
    lines: priced,
    subtotal: subtotal,
    discountTotal: discountTotal,
    deliveryCharge: deliveryCharge,
    grandTotal: subtotal + deliveryCharge,
    itemCount: priced.reduce(function (sum, line) {
      return sum + line.quantity
    }, 0),
  }
}

function deliveryChargeForDivision_(subtotal, division, catalogue) {
  var rules = catalogue.delivery
  if (rules.freeOver > 0 && subtotal >= rules.freeOver) return 0
  // The checkout form sends "Dhaka" for the Dhaka division.
  return division === 'Dhaka' ? rules.dhakaCharge : rules.outsideCharge
}
