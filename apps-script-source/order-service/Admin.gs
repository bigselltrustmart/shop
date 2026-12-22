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
