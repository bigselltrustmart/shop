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
