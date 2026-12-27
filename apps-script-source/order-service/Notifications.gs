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
