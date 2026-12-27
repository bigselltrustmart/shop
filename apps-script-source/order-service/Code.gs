/**
 * BigSell TrustMart order service — all files in one script.
 * Paste this file into the Apps Script editor as Code.gs.
 * Source backup lives in this folder, one .gs file per duty.
 */
// ===== Utils.gs =====
/**
 * BigSell TrustMart order service — shared helpers.
 * All responses are JSON text, so the browser can read them without CORS trouble.
 */
var TIME_ZONE = 'Asia/Dhaka'

function jsonOut_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON)
}

function validationError_(message, field) {
  var err = new Error(message)
  err.isValidation = true
  err.field = field || null
  return err
}

function logError_(err) {
  try {
    console.error(err && err.stack ? err.stack : String(err))
  } catch (ignored) {
    // Logging must never break a request.
  }
}

function nowIso_() {
  return new Date().toISOString()
}

function pad_(value, size) {
  var text = String(value)
  while (text.length < size) text = '0' + text
  return text
}

function string_(value, maxLength) {
  var text = value === null || value === undefined ? '' : String(value).trim()
  return text.slice(0, maxLength || 200)
}

function sha256Hex_(text) {
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(text), Utilities.Charset.UTF_8)
  var out = ''
  for (var i = 0; i < bytes.length; i++) {
    var byte = bytes[i]
    if (byte < 0) byte += 256
    out += (byte < 16 ? '0' : '') + byte.toString(16)
  }
  return out
}

function randomToken_() {
  return sha256Hex_(Utilities.getUuid() + ':' + Utilities.getUuid() + ':' + new Date().getTime())
}

function withLock_(fn) {
  var lock = LockService.getScriptLock()
  if (!lock.tryLock(20000)) throw validationError_('The shop is busy. Please try again in a moment.')
  try {
    return fn()
  } finally {
    lock.releaseLock()
  }
}

function escapeHtml_(value) {
  return String(value === null || value === undefined ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/**
 * A phone number must stay a string. Sheets turns "01712345678" into the
 * number 1712345678 and drops the leading zero. This puts the zero back.
 */
function phoneText_(value) {
  var digits = String(value === null || value === undefined ? '' : value).replace(/\D/g, '')
  if (digits.length === 10 && digits.charAt(0) === '1') digits = '0' + digits
  return digits
}

function prop_(key, fallback) {
  var value = PropertiesService.getScriptProperties().getProperty(key)
  if (value === null || value === '') return fallback === undefined ? '' : fallback
  return value
}

function requireProp_(key) {
  var value = prop_(key, '')
  if (!value) throw new Error('Missing Script Property: ' + key)
  return value
}

// ===== Sheets.gs =====
/**
 * Google Sheets store. The sheet is the order record, not a relational database.
 * Every schema change must also update docs in README.md.
 */
var SHEET_SCHEMA = {
  Orders: [
    'orderId', 'invoiceNo', 'createdAt', 'updatedAt', 'customerId', 'customerName', 'customerPhone',
    'customerEmail', 'division', 'district', 'address', 'note', 'itemCount', 'subtotal', 'discountTotal',
    'deliveryCharge', 'grandTotal', 'paymentMethod', 'status', 'idempotencyKey', 'invoiceFileId',
    'invoiceState', 'emailState'
  ],
  OrderItems: [
    'orderId', 'lineNo', 'productId', 'slug', 'name', 'variantId', 'variantLabel', 'sku', 'quantity',
    'unitPrice', 'lineTotal'
  ],
  Customers: [
    'customerId', 'createdAt', 'name', 'phone', 'email', 'division', 'district', 'address', 'orderCount', 'lastOrderAt'
  ],
  OrderStatusHistory: ['orderId', 'oldStatus', 'newStatus', 'createdAt', 'adminRef', 'note'],
  NotificationQueue: [
    'queueId', 'orderId', 'channel', 'to', 'state', 'attempts', 'lastError', 'nextRetryAt', 'createdAt', 'updatedAt'
  ],
  Idempotency: ['key', 'fingerprint', 'orderId', 'createdAt'],
  Sessions: ['tokenHash', 'adminRef', 'createdAt', 'expiresAt', 'revokedAt']
}

/** Columns that must stay text. Sheets would turn the phone into a number. */
var TEXT_COLUMNS = {
  Orders: ['customerPhone'],
  Customers: ['phone'],
}

function getSpreadsheet_() {
  var id = prop_('SPREADSHEET_ID', '')
  if (id) return SpreadsheetApp.openById(id)
  var active = SpreadsheetApp.getActiveSpreadsheet()
  if (active) return active
  throw new Error('Set the SPREADSHEET_ID Script Property (or bind the script to a sheet).')
}

function ensureSheets_() {
  var spreadsheet = getSpreadsheet_()
  Object.keys(SHEET_SCHEMA).forEach(function (name) {
    var sheet = spreadsheet.getSheetByName(name)
    if (!sheet) sheet = spreadsheet.insertSheet(name)
    if (sheet.getLastRow() === 0) {
      sheet.appendRow(SHEET_SCHEMA[name])
      sheet.getRange(1, 1, 1, SHEET_SCHEMA[name].length).setFontWeight('bold')
      sheet.setFrozenRows(1)
    }
    ;(TEXT_COLUMNS[name] || []).forEach(function (header) {
      var column = SHEET_SCHEMA[name].indexOf(header) + 1
      var rows = sheet.getMaxRows()
      if (column > 0 && rows > 1) sheet.getRange(2, column, rows - 1, 1).setNumberFormat('@')
    })
  })
  return spreadsheet
}

function getSheet_(name) {
  var sheet = getSpreadsheet_().getSheetByName(name)
  if (!sheet) throw new Error('Sheet not found: ' + name + '. Run ensureSheets_ once.')
  return sheet
}

/** Read a sheet as objects. Each object has a _row number for updates. */
function readRows_(name) {
  var values = getSheet_(name).getDataRange().getValues()
  if (!values || values.length < 2) return []
  var headers = values[0]
  var rows = []
  for (var r = 1; r < values.length; r++) {
    var row = values[r]
    var record = {}
    var hasValue = false
    for (var c = 0; c < headers.length; c++) {
      record[headers[c]] = row[c]
      if (row[c] !== '' && row[c] !== null && row[c] !== undefined) hasValue = true
    }
    if (hasValue) {
      record._row = r + 1
      rows.push(record)
    }
  }
  return rows
}

function appendRecord_(name, record) {
  var sheet = getSheet_(name)
  var headers = SHEET_SCHEMA[name]
  var row = headers.map(function (header) {
    return record[header] === undefined || record[header] === null ? '' : record[header]
  })
  sheet.appendRow(row)
  return sheet.getLastRow()
}

function updateRecord_(name, rowNumber, patch) {
  var sheet = getSheet_(name)
  var headers = SHEET_SCHEMA[name]
  var current = sheet.getRange(rowNumber, 1, 1, headers.length).getValues()[0]
  var next = headers.map(function (header, index) {
    return patch[header] === undefined ? current[index] : patch[header]
  })
  sheet.getRange(rowNumber, 1, 1, headers.length).setValues([next])
}

function findRow_(name, predicate) {
  var rows = readRows_(name)
  for (var i = 0; i < rows.length; i++) {
    if (predicate(rows[i])) return rows[i]
  }
  return null
}

function filterRows_(name, predicate) {
  return readRows_(name).filter(predicate)
}

// ===== Pricing.gs =====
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

// ===== Orders.gs =====
/**
 * Order creation: validation, idempotency, persistence.
 * Persistence is the success boundary. Invoice and email failures must not
 * remove or duplicate a saved order.
 */
function createOrder_(payload) {
  ensureSheets_()
  payload = payload || {}

  var customer = validateCustomer_(payload.customer)
  var lines = validateItems_(payload.items)
  var note = string_(payload.note, 300)
  var idempotencyKey = string_(payload.idempotencyKey, 120)
  if (idempotencyKey.length < 8) {
    throw validationError_('The checkout key is missing. Reload the checkout page and try again.', 'idempotencyKey')
  }
  if (payload.paymentMethod && payload.paymentMethod !== 'COD') {
    throw validationError_('Only Cash on Delivery is available.', 'paymentMethod')
  }
  if (payload.website) {
    // Honeypot field. A real form leaves it empty.
    throw validationError_('The order was not accepted.', 'website')
  }

  var catalogue = loadCatalogue_()
  if (catalogue.divisions.length > 0 && catalogue.divisions.indexOf(customer.division) === -1) {
    throw validationError_('Select a division inside Bangladesh.', 'division')
  }
  var priced = priceItems_(lines, catalogue, customer.division)

  var fingerprint = orderFingerprint_(customer.phone, lines)
  var created = null
  var duplicate = null

  withLock_(function () {
    var existing = findRow_('Idempotency', function (row) {
      return String(row.key) === idempotencyKey
    })
    if (existing) {
      duplicate = existing
      return
    }
    if (recentOrderCount_(customer.phone) >= MAX_ORDERS_PER_HOUR) {
      throw validationError_('Too many orders from this number in the last hour. Please wait and try again.', 'phone')
    }
    created = persistOrder_(customer, note, idempotencyKey, fingerprint, priced)
  })

  if (duplicate) {
    if (String(duplicate.fingerprint) !== fingerprint) {
      throw validationError_(
        'This checkout was already used for a different order. Reload the checkout page and try again.',
        'idempotencyKey'
      )
    }
    return storedOrderResponse_(String(duplicate.orderId))
  }

  finalizeOrder_(created)
  return orderResponse_(created)
}

function orderFingerprint_(phone, lines) {
  var parts = lines
    .map(function (line) {
      return line.productId + ':' + (line.variantId || '') + ':' + line.quantity
    })
    .sort()
  return sha256Hex_(phone + '|' + parts.join('|'))
}

function recentOrderCount_(phone) {
  var cutoff = new Date().getTime() - 60 * 60 * 1000
  return filterRows_('Orders', function (row) {
    if (phoneText_(row.customerPhone) !== phone) return false
    var time = new Date(row.createdAt).getTime()
    return isFinite(time) && time >= cutoff
  }).length
}

function nextOrderNumber_() {
  var props = PropertiesService.getScriptProperties()
  var sequence = Number(props.getProperty('ORDER_SEQ') || '0') + 1
  props.setProperty('ORDER_SEQ', String(sequence))
  var day = Utilities.formatDate(new Date(), TIME_ZONE, 'yyMMdd')
  var number = pad_(sequence, 5)
  return { orderId: 'TM-' + day + '-' + number, invoiceNo: 'INV-' + day + '-' + number }
}

function persistOrder_(customer, note, idempotencyKey, fingerprint, priced) {
  var now = nowIso_()
  var numbers = nextOrderNumber_()
  var customerRecord = upsertCustomer_(customer, now)

  var order = {
    orderId: numbers.orderId,
    invoiceNo: numbers.invoiceNo,
    createdAt: now,
    updatedAt: now,
    customerId: customerRecord.customerId,
    customerName: customer.name,
    customerPhone: customer.phone,
    customerEmail: customer.email || '',
    division: customer.division,
    district: customer.district,
    address: customer.address,
    note: note,
    itemCount: priced.itemCount,
    subtotal: priced.subtotal,
    discountTotal: priced.discountTotal,
    deliveryCharge: priced.deliveryCharge,
    grandTotal: priced.grandTotal,
    paymentMethod: 'COD',
    status: 'New',
    idempotencyKey: idempotencyKey,
    invoiceFileId: '',
    invoiceState: 'PENDING',
    emailState: 'PENDING',
  }
  order._row = appendRecord_('Orders', order)

  priced.lines.forEach(function (line, index) {
    appendRecord_(
      'OrderItems',
      {
        orderId: order.orderId,
        lineNo: index + 1,
        productId: line.productId,
        slug: line.slug,
        name: line.name,
        variantId: line.variantId || '',
        variantLabel: line.variantLabel || '',
        sku: line.sku,
        quantity: line.quantity,
        unitPrice: line.unitPrice,
        lineTotal: line.lineTotal,
      }
    )
  })

  appendRecord_('OrderStatusHistory', {
    orderId: order.orderId,
    oldStatus: '',
    newStatus: 'New',
    createdAt: now,
    adminRef: 'system',
    note: 'Order received from the website.',
  })

  appendRecord_('Idempotency', {
    key: idempotencyKey,
    fingerprint: fingerprint,
    orderId: order.orderId,
    createdAt: now,
  })

  order.lines = priced.lines
  return order
}

function upsertCustomer_(customer, now) {
  var existing = findRow_('Customers', function (row) {
    return phoneText_(row.phone) === customer.phone
  })
  if (existing) {
    updateRecord_('Customers', existing._row, {
      name: customer.name,
      email: customer.email || existing.email || '',
      division: customer.division,
      district: customer.district,
      address: customer.address,
      orderCount: Number(existing.orderCount || 0) + 1,
      lastOrderAt: now,
    })
    existing.orderCount = Number(existing.orderCount || 0) + 1
    return existing
  }
  var record = {
    customerId: 'CUS-' + pad_(readRows_('Customers').length + 1, 5),
    createdAt: now,
    name: customer.name,
    phone: customer.phone,
    email: customer.email || '',
    division: customer.division,
    district: customer.district,
    address: customer.address,
    orderCount: 1,
    lastOrderAt: now,
  }
  appendRecord_('Customers', record)
  return record
}

function orderTotals_(order) {
  return {
    subtotal: Number(order.subtotal),
    discountTotal: Number(order.discountTotal || 0),
    deliveryCharge: Number(order.deliveryCharge),
    total: Number(order.grandTotal),
    itemCount: Number(order.itemCount),
  }
}

function invoiceUrl_(order) {
  if (String(order.invoiceState) !== 'READY') return null
  var base = ''
  try {
    base = ScriptApp.getService().getUrl() || ''
  } catch (ignored) {
    base = ''
  }
  if (!base) return null
  return (
    base +
    '?action=invoice&orderId=' +
    encodeURIComponent(order.orderId) +
    '&phone=' +
    encodeURIComponent(phoneText_(order.customerPhone))
  )
}

function orderResponse_(order) {
  return {
    ok: true,
    orderId: order.orderId,
    invoiceNo: order.invoiceNo,
    invoiceUrl: invoiceUrl_(order),
    status: order.status,
    totals: orderTotals_(order),
    delivery: {
      division: order.division,
      district: order.district,
      charge: Number(order.deliveryCharge),
    },
  }
}

function storedOrderResponse_(orderId) {
  var order = findRow_('Orders', function (row) {
    return String(row.orderId) === String(orderId)
  })
  if (!order) throw new Error('Order ' + orderId + ' is missing after an idempotent retry.')
  return orderResponse_(order)
}

/**
 * Invoice and email happen after the order row exists.
 * Any failure is recorded and retried, never thrown back as an order failure.
 */
function finalizeOrder_(order) {
  try {
    var invoice = createInvoicePdf_(order)
    updateRecord_('Orders', order._row, {
      invoiceFileId: invoice.fileId,
      invoiceState: 'READY',
      updatedAt: nowIso_(),
    })
    order.invoiceFileId = invoice.fileId
    order.invoiceState = 'READY'
  } catch (err) {
    logError_(err)
    updateRecord_('Orders', order._row, { invoiceState: 'FAILED', updatedAt: nowIso_() })
    order.invoiceState = 'FAILED'
  }

  try {
    enqueueOrderNotifications_(order)
    processQueueForOrder_(order.orderId)
    var queueRows = filterRows_('NotificationQueue', function (row) {
      return String(row.orderId) === order.orderId
    })
    var allSent = queueRows.length > 0
    queueRows.forEach(function (row) {
      if (String(row.state) !== 'SENT') allSent = false
    })
    updateRecord_('Orders', order._row, { emailState: allSent ? 'SENT' : 'PENDING', updatedAt: nowIso_() })
  } catch (err) {
    logError_(err)
  }
}

// ===== Tracking.gs =====
/**
 * Customer order tracking. The order id and the phone together form the check.
 * Only limited delivery information is returned; no email and no full address.
 */
var ORDER_STATUSES = ['New', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled']

function trackOrder_(orderId, phone) {
  var id = string_(orderId, 40)
  var mobile = string_(phone, 20).replace(/[\s-]/g, '')
  if (!id || !mobile) throw validationError_('Enter your order ID and the phone number you used.')
  if (!/^01[3-9]\d{8}$/.test(mobile)) throw validationError_('Enter the 11-digit mobile number used at checkout.')

  var order = findRow_('Orders', function (row) {
    return String(row.orderId).toUpperCase() === id.toUpperCase()
  })
  if (!order || phoneText_(order.customerPhone) !== mobile) {
    throw validationError_('We found no order with that ID and phone number.')
  }

  var items = filterRows_('OrderItems', function (row) {
    return String(row.orderId) === String(order.orderId)
  }).map(function (row) {
    return {
      name: row.name,
      variant: row.variantLabel || null,
      quantity: Number(row.quantity),
      lineTotal: Number(row.lineTotal),
    }
  })

  var history = filterRows_('OrderStatusHistory', function (row) {
    return String(row.orderId) === String(order.orderId)
  })
    .map(function (row) {
      return { status: row.newStatus, at: row.createdAt }
    })
    .sort(function (a, b) {
      return new Date(a.at).getTime() - new Date(b.at).getTime()
    })

  return {
    ok: true,
    order: {
      orderId: order.orderId,
      invoiceNo: order.invoiceNo,
      status: order.status,
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
      customerName: order.customerName,
      totals: orderTotals_(order),
      items: items,
      delivery: {
        division: order.division,
        district: order.district,
        charge: Number(order.deliveryCharge),
      },
      history: history,
    },
  }
}

// ===== Invoices.gs =====
/**
 * Invoice: an HTML page for the customer (order id + phone required) and a PDF
 * in a private Drive folder for the shop. Drive files are never shared publicly.
 */
function createInvoicePdf_(order) {
  var items = invoiceItems_(order.orderId)
  var html = buildInvoiceHtml_(order, items, { forPrint: false })
  var fileName = order.invoiceNo + '.pdf'
  var blob = Utilities.newBlob(html, 'text/html', fileName).getAs('application/pdf').setName(fileName)
  var file = invoiceFolder_().createFile(blob)
  return { fileId: file.getId(), name: fileName }
}

function invoiceItems_(orderId) {
  return filterRows_('OrderItems', function (row) {
    return String(row.orderId) === String(orderId)
  }).map(function (row) {
    return {
      lineNo: Number(row.lineNo),
      name: row.name,
      variantLabel: row.variantLabel || '',
      sku: row.sku || '',
      quantity: Number(row.quantity),
      unitPrice: Number(row.unitPrice),
      lineTotal: Number(row.lineTotal),
    }
  })
}

function invoiceFolder_() {
  var folderId = prop_('INVOICE_FOLDER_ID', '')
  if (folderId) return DriveApp.getFolderById(folderId)
  var folders = DriveApp.getFoldersByName('BigSell TrustMart Invoices')
  if (folders.hasNext()) return folders.next()
  return DriveApp.createFolder('BigSell TrustMart Invoices')
}

function money_(value) {
  var number = Number(value || 0)
  var text = String(Math.round(number))
  var out = ''
  var count = 0
  for (var i = text.length - 1; i >= 0; i--) {
    out = text.charAt(i) + out
    count++
    if (count % 3 === 0 && i > 0) out = ',' + out
  }
  return 'BDT ' + out
}

function buildInvoiceHtml_(order, items, options) {
  options = options || {}
  var storeName = prop_('STORE_NAME', 'BigSell TrustMart')
  var storePhone = prop_('STORE_PHONE', '')
  var storeEmail = prop_('STORE_EMAIL', '')

  var rows = items
    .map(function (item) {
      var variant = item.variantLabel ? '<div class="muted">' + escapeHtml_(item.variantLabel) + '</div>' : ''
      return (
        '<tr><td>' +
        escapeHtml_(item.name) +
        variant +
        '</td><td class="num">' +
        item.quantity +
        '</td><td class="num">' +
        money_(item.unitPrice) +
        '</td><td class="num">' +
        money_(item.lineTotal) +
        '</td></tr>'
      )
    })
    .join('')

  return (
    '<!DOCTYPE html><html><head><meta charset="utf-8"><title>Invoice ' +
    escapeHtml_(order.invoiceNo) +
    '</title><style>' +
    'body{font-family:Arial,Helvetica,sans-serif;color:#2D2D37;margin:0;padding:24px;background:#fff}' +
    '.sheet{max-width:760px;margin:0 auto}' +
    'h1{font-size:22px;margin:0 0 4px}' +
    '.brand{color:#D41478}' +
    '.muted{color:#666;font-size:12px}' +
    '.meta{display:flex;justify-content:space-between;gap:24px;margin:20px 0;font-size:13px;border-top:3px solid #FFD629;padding-top:14px}' +
    'table{width:100%;border-collapse:collapse;font-size:13px}' +
    'th,td{padding:8px 6px;border-bottom:1px solid #eee;text-align:left;vertical-align:top}' +
    'th{background:#FFF4BD}' +
    '.num{text-align:right;white-space:nowrap}' +
    '.totals{margin-top:14px;margin-left:auto;width:280px;font-size:13px}' +
    '.totals div{display:flex;justify-content:space-between;padding:4px 0}' +
    '.totals .grand{border-top:2px solid #2D2D37;margin-top:6px;padding-top:8px;font-weight:bold;font-size:15px;color:#D41478}' +
    '.note{margin-top:22px;font-size:12px;color:#555;border-top:1px solid #eee;padding-top:12px}' +
    '@media print{body{padding:0}.no-print{display:none}}' +
    '</style></head><body><div class="sheet">' +
    '<h1>' +
    escapeHtml_(storeName) +
    '</h1><div class="muted">' +
    escapeHtml_(storePhone) +
    (storeEmail ? ' · ' + escapeHtml_(storeEmail) : '') +
    '</div>' +
    '<div class="meta"><div><strong>Invoice ' +
    escapeHtml_(order.invoiceNo) +
    '</strong><div class="muted">Order ' +
    escapeHtml_(order.orderId) +
    '</div><div class="muted">Date ' +
    escapeHtml_(String(order.createdAt).slice(0, 10)) +
    '</div></div><div><strong>Delivery to</strong><div>' +
    escapeHtml_(order.customerName) +
    '</div><div class="muted">' +
    escapeHtml_(phoneText_(order.customerPhone)) +
    '</div><div class="muted">' +
    escapeHtml_(order.address) +
    ', ' +
    escapeHtml_(order.district) +
    ', ' +
    escapeHtml_(order.division) +
    '</div></div></div>' +
    '<table><thead><tr><th>Item</th><th class="num">Qty</th><th class="num">Unit price</th><th class="num">Line total</th></tr></thead><tbody>' +
    rows +
    '</tbody></table>' +
    '<div class="totals"><div><span>Subtotal</span><span>' +
    money_(order.subtotal) +
    '</span></div>' +
    (Number(order.deliveryCharge) > 0
      ? '<div><span>Delivery</span><span>' + money_(order.deliveryCharge) + '</span></div>'
      : '<div><span>Delivery charge</span><span>ডেলিভারি চার্জ আপনার লোকেশন ও কুরিয়ার সার্ভিসের উপর নির্ভরশীল।</span></div>') +
    '<div class="grand"><span>Total to pay</span><span>' +
    money_(order.grandTotal) +
    '</span></div></div>' +
    '<div class="note"><strong>Payment: Cash on Delivery.</strong> Pay the delivery person when the parcel arrives. ' +
    'Return requests are accepted within 3 days of delivery. Keep this invoice for support.</div>' +
    (options.forPrint ? '<p class="no-print"><button onclick="window.print()">Print this invoice</button></p>' : '') +
    '</div></body></html>'
  )
}

/** Customer-safe invoice page. Needs the order id and the phone used at checkout. */
function serveInvoice_(params) {
  var orderId = string_(params.orderId, 40)
  var phone = string_(params.phone, 20).replace(/[\s-]/g, '')
  if (!orderId || !phone) {
    return HtmlService.createHtmlOutput('<p>Enter the order ID and phone number to see the invoice.</p>').setTitle(
      'Invoice'
    )
  }
  var order = findRow_('Orders', function (row) {
    return String(row.orderId).toUpperCase() === orderId.toUpperCase()
  })
  if (!order || phoneText_(order.customerPhone) !== phone) {
    return HtmlService.createHtmlOutput('<p>We found no invoice for that order ID and phone number.</p>').setTitle(
      'Invoice not found'
    )
  }
  var html = buildInvoiceHtml_(order, invoiceItems_(order.orderId), { forPrint: true })
  return HtmlService.createHtmlOutput(html).setTitle('Invoice ' + order.invoiceNo)
}

// ===== Notifications.gs =====
/**
 * Email notifications through Gmail, with a queue and retries.
 * A failed email never changes the order itself.
 */
var MAX_EMAIL_ATTEMPTS = 5

function enqueueOrderNotifications_(order) {
  var channels = [{ channel: 'admin', to: requireProp_('ADMIN_EMAIL') }]
  if (order.customerEmail) {
    channels.push({ channel: 'customer', to: order.customerEmail })
  }
  var now = nowIso_()
  channels.forEach(function (entry) {
    var existing = findRow_('NotificationQueue', function (row) {
      return String(row.orderId) === order.orderId && String(row.channel) === entry.channel
    })
    if (existing) return
    appendRecord_('NotificationQueue', {
      queueId: Utilities.getUuid(),
      orderId: order.orderId,
      channel: entry.channel,
      to: entry.to,
      state: 'PENDING',
      attempts: 0,
      lastError: '',
      nextRetryAt: now,
      createdAt: now,
      updatedAt: now,
    })
  })
}

function processQueueForOrder_(orderId) {
  var rows = filterRows_('NotificationQueue', function (row) {
    return String(row.orderId) === String(orderId) && (row.state === 'PENDING' || row.state === 'RETRY')
  })
  rows.forEach(sendQueueItem_)
}

/** Time-driven trigger: send every due row. Run installTriggers() once. */
function processNotificationQueue_() {
  ensureSheets_()
  var now = new Date().getTime()
  var due = filterRows_('NotificationQueue', function (row) {
    if (row.state === 'SENT' || row.state === 'FAILED') return false
    var next = new Date(row.nextRetryAt || 0).getTime()
    return !isFinite(next) || next <= now
  }).slice(0, 20)

  due.forEach(sendQueueItem_)
  retryPendingInvoices_()
}

function sendQueueItem_(row) {
  var order = findRow_('Orders', function (candidate) {
    return String(candidate.orderId) === String(row.orderId)
  })
  if (!order) {
    updateRecord_('NotificationQueue', row._row, {
      state: 'FAILED',
      lastError: 'Order not found',
      updatedAt: nowIso_(),
    })
    return false
  }
  try {
    var message = buildNotification_(order, row.channel)
    MailApp.sendEmail({
      to: row.to,
      subject: message.subject,
      htmlBody: message.html,
      name: prop_('STORE_NAME', 'BigSell TrustMart'),
    })
    updateRecord_('NotificationQueue', row._row, {
      state: 'SENT',
      attempts: Number(row.attempts || 0) + 1,
      lastError: '',
      updatedAt: nowIso_(),
    })
    return true
  } catch (err) {
    logError_(err)
    var attempts = Number(row.attempts || 0) + 1
    var retryAt = new Date(new Date().getTime() + attempts * 15 * 60 * 1000).toISOString()
    updateRecord_('NotificationQueue', row._row, {
      state: attempts >= MAX_EMAIL_ATTEMPTS ? 'FAILED' : 'RETRY',
      attempts: attempts,
      lastError: String(err && err.message ? err.message : err).slice(0, 300),
      nextRetryAt: retryAt,
      updatedAt: nowIso_(),
    })
    return false
  }
}

function retryNotificationsFor_(orderId) {
  var rows = filterRows_('NotificationQueue', function (row) {
    return String(row.orderId) === String(orderId) && row.state !== 'SENT'
  })
  var now = nowIso_()
  rows.forEach(function (row) {
    updateRecord_('NotificationQueue', row._row, {
      state: 'PENDING',
      nextRetryAt: now,
      attempts: 0,
      lastError: '',
      updatedAt: now,
    })
    row.state = 'PENDING'
    row.attempts = 0
    sendQueueItem_(row)
  })
}

function retryPendingInvoices_() {
  var pending = filterRows_('Orders', function (row) {
    return row.invoiceState === 'PENDING' || row.invoiceState === 'FAILED'
  }).slice(0, 10)
  pending.forEach(function (order) {
    try {
      var invoice = createInvoicePdf_(order)
      updateRecord_('Orders', order._row, {
        invoiceFileId: invoice.fileId,
        invoiceState: 'READY',
        updatedAt: nowIso_(),
      })
    } catch (err) {
      logError_(err)
    }
  })
}

function buildNotification_(order, channel) {
  var storeName = prop_('STORE_NAME', 'BigSell TrustMart')
  var trackUrl = webAppUrl_() + '?action=track&orderId=' + encodeURIComponent(order.orderId) +
    '&phone=' + encodeURIComponent(phoneText_(order.customerPhone))
  var items = invoiceItems_(order.orderId)
  var itemRows = items
    .map(function (item) {
      return (
        '<tr><td>' +
        escapeHtml_(item.name) +
        (item.variantLabel ? ' (' + escapeHtml_(item.variantLabel) + ')' : '') +
        '</td><td>' +
        item.quantity +
        '</td><td>' +
        money_(item.lineTotal) +
        '</td></tr>'
      )
    })
    .join('')

  var body =
    '<div style="font-family:Arial,sans-serif;color:#2D2D37">' +
    '<h2 style="color:#D41478;margin:0 0 6px">' +
    escapeHtml_(storeName) +
    '</h2>' +
    '<p>Order <strong>' +
    escapeHtml_(order.orderId) +
    '</strong> · Invoice ' +
    escapeHtml_(order.invoiceNo) +
    '</p>' +
    '<p>Status: <strong>' +
    escapeHtml_(order.status) +
    '</strong> · Payment: <strong>Cash on Delivery</strong></p>' +
    '<p>' +
    escapeHtml_(order.customerName) +
    ' · ' +
    escapeHtml_(phoneText_(order.customerPhone)) +
    '<br>' +
    escapeHtml_(order.address) +
    ', ' +
    escapeHtml_(order.district) +
    ', ' +
    escapeHtml_(order.division) +
    '</p>' +
    '<table cellpadding="6" style="border-collapse:collapse;font-size:13px">' +
    '<tr style="background:#FFF4BD"><th align="left">Item</th><th>Qty</th><th align="right">Total</th></tr>' +
    itemRows +
    '</table>' +
    '<p>Subtotal ' +
    money_(order.subtotal) +
    ' · <strong>Total ' +
    money_(order.grandTotal) +
    '</strong></p>' +
    (Number(order.deliveryCharge) > 0
      ? '<p>Delivery ' + money_(order.deliveryCharge) + '</p>'
      : '<p>ডেলিভারি চার্জ আপনার লোকেশন ও কুরিয়ার সার্ভিসের উপর নির্ভরশীল।</p>') +
    '<p><a href="' +
    trackUrl +
    '">Track this order</a></p>' +
    (order.note ? '<p>Note: ' + escapeHtml_(order.note) + '</p>' : '') +
    '</div>'

  var subject =
    channel === 'admin'
      ? 'New COD order ' + order.orderId + ' · ' + money_(order.grandTotal)
      : 'Your ' + storeName + ' order ' + order.orderId

  return { subject: subject, html: body }
}

function webAppUrl_() {
  try {
    return ScriptApp.getService().getUrl() || ''
  } catch (ignored) {
    return ''
  }
}

/** Run once from the editor. Creates the queue and invoice retry triggers. */
function installTriggers() {
  var handlers = ['processNotificationQueue_']
  var existing = ScriptApp.getProjectTriggers()
  existing.forEach(function (trigger) {
    if (handlers.indexOf(trigger.getHandlerFunction()) !== -1) ScriptApp.deleteTrigger(trigger)
  })
  ScriptApp.newTrigger('processNotificationQueue_').timeBased().everyMinutes(15).create()
}

// ===== Admin.gs =====
/**
 * Admin actions for orders, invoices and notifications.
 * Every call needs a session token. The password hash and tokens live only in
 * Script Properties and the Sheets store, never in the public frontend.
 */
var SESSION_HOURS = 8
var MAX_LOGIN_FAILURES = 10

function adminPasswordHash_() {
  return prop_('ADMIN_PASSWORD_HASH', '')
}

/** The first admin password is set with this helper from the editor. */
function setAdminPassword(password) {
  var hash = sha256Hex_(String(password))
  PropertiesService.getScriptProperties().setProperty('ADMIN_PASSWORD_HASH', hash)
  return 'Admin password hash saved.'
}

function adminLogin_(body) {
  ensureSheets_()
  var configured = adminPasswordHash_()
  if (!configured) throw validationError_('Admin login is not set up yet. Run setAdminPassword first.')
  var password = string_(body && body.password, 200)
  if (!password) throw validationError_('Enter the admin password.', 'password')

  var cache = CacheService.getScriptCache()
  var failKey = 'tm-login-fail'
  var failures = Number(cache.get(failKey) || '0')
  if (failures >= MAX_LOGIN_FAILURES) {
    throw validationError_('Too many failed logins. Wait 15 minutes and try again.')
  }
  if (sha256Hex_(password) !== configured) {
    cache.put(failKey, String(failures + 1), 900)
    throw validationError_('Wrong password.')
  }
  cache.remove(failKey)

  var token = randomToken_()
  var now = new Date()
  var expires = new Date(now.getTime() + SESSION_HOURS * 60 * 60 * 1000)
  appendRecord_('Sessions', {
    tokenHash: sha256Hex_(token),
    adminRef: 'owner',
    createdAt: now.toISOString(),
    expiresAt: expires.toISOString(),
    revokedAt: '',
  })
  return { ok: true, token: token, expiresAt: expires.toISOString(), admin: 'owner' }
}

function requireAdmin_(token) {
  var value = string_(token, 200)
  if (!value) throw validationError_('Sign in to the admin panel first.')
  var hash = sha256Hex_(value)
  var session = findRow_('Sessions', function (row) {
    return String(row.tokenHash) === hash
  })
  if (!session) throw validationError_('This admin session is not valid. Sign in again.')
  if (String(session.revokedAt || '')) throw validationError_('This admin session was signed out.')
  if (new Date(session.expiresAt).getTime() < new Date().getTime()) {
    throw validationError_('This admin session expired. Sign in again.')
  }
  return session
}

function adminLogout_(body) {
  var token = string_(body && body.token, 200)
  if (!token) return { ok: true }
  var hash = sha256Hex_(token)
  var session = findRow_('Sessions', function (row) {
    return String(row.tokenHash) === hash
  })
  if (session) updateRecord_('Sessions', session._row, { revokedAt: nowIso_() })
  return { ok: true }
}

var STATUS_TRANSITIONS = {
  New: ['Confirmed', 'Cancelled'],
  Confirmed: ['Processing', 'Cancelled'],
  Processing: ['Shipped', 'Cancelled'],
  Shipped: ['Delivered'],
  Delivered: [],
  Cancelled: [],
}

function adminAction_(payload) {
  payload = payload || {}
  if (payload.op === 'session') {
    var session = requireAdmin_(payload.token)
    return { ok: true, admin: session.adminRef, expiresAt: session.expiresAt }
  }
  requireAdmin_(payload.token)
  ensureSheets_()

  switch (payload.op) {
    case 'setup':
      return { ok: true, sheets: Object.keys(SHEET_SCHEMA) }
    case 'stats':
      return { ok: true, stats: orderStats_() }
    case 'listOrders':
      return { ok: true, orders: listOrders_(payload) }
    case 'listCustomers':
      return { ok: true, customers: listCustomers_(payload) }
    case 'getOrder':
      return { ok: true, order: adminOrderDetail_(payload.orderId) }
    case 'updateStatus':
      return { ok: true, order: updateOrderStatus_(payload.orderId, payload.status, payload.note, payload.adminRef) }
    case 'retryInvoice':
      return { ok: true, invoice: retryInvoice_(payload.orderId) }
    case 'retryNotifications':
      retryNotificationsFor_(String(payload.orderId))
      return { ok: true, order: adminOrderDetail_(payload.orderId) }
    default:
      throw validationError_('Unknown admin action: ' + String(payload.op || ''))
  }
}

function orderStats_() {
  var orders = readRows_('Orders')
  var customers = readRows_('Customers')
  var stats = {
    totalCustomers: customers.length,
    totalOrders: orders.length,
    totalValue: 0,
    byStatus: { New: 0, Confirmed: 0, Processing: 0, Shipped: 0, Delivered: 0, Cancelled: 0 },
    undeliveredValue: 0,
  }
  orders.forEach(function (order) {
    var value = Number(order.grandTotal || 0)
    stats.totalValue += value
    if (stats.byStatus[order.status] === undefined) stats.byStatus[order.status] = 0
    stats.byStatus[order.status] += 1
    if (order.status !== 'Delivered' && order.status !== 'Cancelled') stats.undeliveredValue += value
  })
  stats.recentOrders = listOrders_({ limit: 10 })
  return stats
}

function listOrders_(payload) {
  var status = string_(payload.status, 30)
  var search = string_(payload.search, 80).toLowerCase()
  var limit = Math.min(Math.max(Number(payload.limit) || 50, 1), 200)
  return readRows_('Orders')
    .filter(function (order) {
      if (status && String(order.status) !== status) return false
      if (!search) return true
      return (
        String(order.orderId).toLowerCase().indexOf(search) !== -1 ||
        phoneText_(order.customerPhone).indexOf(search) !== -1 ||
        String(order.customerName).toLowerCase().indexOf(search) !== -1
      )
    })
    .sort(function (a, b) {
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    })
    .slice(0, limit)
    .map(function (order) {
      return {
        orderId: order.orderId,
        invoiceNo: order.invoiceNo,
        createdAt: order.createdAt,
        customerName: order.customerName,
        customerPhone: phoneText_(order.customerPhone),
        district: order.district,
        division: order.division,
        itemCount: Number(order.itemCount),
        grandTotal: Number(order.grandTotal),
        status: order.status,
        invoiceState: order.invoiceState,
        emailState: order.emailState,
      }
    })
}

function listCustomers_(payload) {
  var search = string_(payload.search, 80).toLowerCase()
  var limit = Math.min(Math.max(Number(payload.limit) || 100, 1), 500)
  return readRows_('Customers')
    .filter(function (row) {
      if (!search) return true
      return (
        String(row.name).toLowerCase().indexOf(search) !== -1 ||
        phoneText_(row.phone).indexOf(search) !== -1 ||
        String(row.district).toLowerCase().indexOf(search) !== -1
      )
    })
    .sort(function (a, b) {
      return new Date(b.lastOrderAt).getTime() - new Date(a.lastOrderAt).getTime()
    })
    .slice(0, limit)
    .map(function (row) {
      return {
        customerId: row.customerId,
        name: row.name,
        phone: phoneText_(row.phone),
        email: row.email,
        division: row.division,
        district: row.district,
        orderCount: Number(row.orderCount),
        lastOrderAt: row.lastOrderAt,
      }
    })
}

function adminOrderDetail_(orderId) {
  var id = string_(orderId, 40)
  var order = findRow_('Orders', function (row) {
    return String(row.orderId) === id
  })
  if (!order) throw validationError_('Order not found.')
  var items = filterRows_('OrderItems', function (row) {
    return String(row.orderId) === id
  }).sort(function (a, b) {
    return Number(a.lineNo) - Number(b.lineNo)
  })
  var history = filterRows_('OrderStatusHistory', function (row) {
    return String(row.orderId) === id
  })
  var queue = filterRows_('NotificationQueue', function (row) {
    return String(row.orderId) === id
  })
  return {
    order: {
      orderId: order.orderId,
      invoiceNo: order.invoiceNo,
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
      status: order.status,
      paymentMethod: order.paymentMethod,
      customerId: order.customerId,
      customerName: order.customerName,
      customerPhone: phoneText_(order.customerPhone),
      customerEmail: order.customerEmail,
      division: order.division,
      district: order.district,
      address: order.address,
      note: order.note,
      totals: orderTotals_(order),
      invoiceState: order.invoiceState,
      invoiceFileId: order.invoiceFileId,
      invoiceUrl: invoiceUrl_(order),
      emailState: order.emailState,
    },
    items: items,
    history: history.map(function (row) {
      return { oldStatus: row.oldStatus, newStatus: row.newStatus, at: row.createdAt, by: row.adminRef, note: row.note }
    }),
    notifications: queue.map(function (row) {
      return {
        channel: row.channel,
        to: row.to,
        state: row.state,
        attempts: Number(row.attempts),
        lastError: row.lastError,
        nextRetryAt: row.nextRetryAt,
      }
    }),
  }
}

function updateOrderStatus_(orderId, status, note, adminRef) {
  var id = string_(orderId, 40)
  var next = string_(status, 30)
  if (ORDER_STATUSES.indexOf(next) === -1) throw validationError_('Unknown order status.')
  var order = findRow_('Orders', function (row) {
    return String(row.orderId) === id
  })
  if (!order) throw validationError_('Order not found.')
  var allowed = STATUS_TRANSITIONS[order.status] || []
  if (order.status === next) return adminOrderDetail_(id)
  if (allowed.indexOf(next) === -1) {
    throw validationError_('An order cannot move from ' + order.status + ' to ' + next + '.')
  }
  var now = nowIso_()
  updateRecord_('Orders', order._row, { status: next, updatedAt: now })
  appendRecord_('OrderStatusHistory', {
    orderId: id,
    oldStatus: order.status,
    newStatus: next,
    createdAt: now,
    adminRef: string_(adminRef || 'owner', 60),
    note: string_(note, 200),
  })
  return adminOrderDetail_(id)
}

function retryInvoice_(orderId) {
  var id = string_(orderId, 40)
  var order = findRow_('Orders', function (row) {
    return String(row.orderId) === id
  })
  if (!order) throw validationError_('Order not found.')
  var invoice = createInvoicePdf_(order)
  updateRecord_('Orders', order._row, {
    invoiceFileId: invoice.fileId,
    invoiceState: 'READY',
    updatedAt: nowIso_(),
  })
  return { fileId: invoice.fileId, name: invoice.name }
}

// ===== Main.gs =====
/**
 * Web app entry points.
 * POST body: JSON text. GET: track and invoice links.
 */
var MAX_PAYLOAD_CHARS = 20000

function doPost(e) {
  var body = {}
  var raw = e && e.postData && e.postData.contents ? String(e.postData.contents) : ''
  if (raw.length > MAX_PAYLOAD_CHARS) {
    return jsonOut_({ ok: false, message: 'The request is too large.' })
  }
  if (raw) {
    try {
      body = JSON.parse(raw)
    } catch (err) {
      return jsonOut_({ ok: false, message: 'We could not read the request. Please try again.' })
    }
  }
  return route_(body, {})
}

function doGet(e) {
  var params = (e && e.parameter) || {}
  if (params.action === 'invoice') return serveInvoice_(params)
  if (params.action === 'track' || params.action === 'ping') return route_({}, params)
  return jsonOut_({ ok: true, service: 'BigSell TrustMart order service', actions: ['createOrder', 'track', 'invoice', 'adminLogin', 'admin'] })
}

function route_(body, params) {
  body = body || {}
  params = params || {}
  var action = String(body.action || params.action || '')
  try {
    switch (action) {
      case 'ping':
        return jsonOut_({ ok: true, service: 'BigSell TrustMart order service', time: nowIso_() })
      case 'createOrder':
        return jsonOut_(createOrder_(body))
      case 'track':
        return jsonOut_(trackOrder_(body.orderId || params.orderId, body.phone || params.phone))
      case 'adminLogin':
        return jsonOut_(adminLogin_(body))
      case 'adminLogout':
        return jsonOut_(adminLogout_(body))
      case 'admin':
        return jsonOut_(adminAction_(merge_(params, body)))
      default:
        return jsonOut_({ ok: false, message: 'Unknown action.' })
    }
  } catch (err) {
    if (err && err.isValidation) {
      return jsonOut_({ ok: false, message: err.message, field: err.field || null })
    }
    logError_(err)
    return jsonOut_({ ok: false, message: 'We could not complete the request. Please try again.' })
  }
}

function merge_(params, body) {
  var out = {}
  Object.keys(params).forEach(function (key) {
    out[key] = params[key]
  })
  Object.keys(body).forEach(function (key) {
    out[key] = body[key]
  })
  return out
}

