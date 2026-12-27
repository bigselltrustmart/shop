/**
 * Checks the Apps Script order service in Node with fake Google services.
 * The fakes live in scripts/lib/fake-apps-script.mjs and are also used by the
 * local fake server.
 *
 * Run with: node scripts/test-order-service.mjs
 */
import assert from 'node:assert/strict'
import { createOrderService } from './lib/fake-apps-script.mjs'

let passed = 0
const failures = []

function check(name, fn) {
  try {
    fn()
    passed += 1
    console.log('  ok  ' + name)
  } catch (error) {
    failures.push(name)
    console.log('FAIL  ' + name + '\n      ' + (error && error.message ? error.message : error))
  }
}

const customer = {
  name: 'Rahim Uddin',
  phone: '01712345678',
  email: 'rahim@example.com',
  division: 'Dhaka',
  district: 'Dhaka',
  address: 'House 10, Road 5, Dhanmondi',
}

const orderPayload = (extra = {}) => ({
  action: 'createOrder',
  idempotencyKey: 'checkout-key-0001',
  paymentMethod: 'COD',
  customer: { ...customer },
  note: 'Call before delivery',
  items: [
    { productId: 'PRD-1001', variantId: null, quantity: 2 },
    { productId: 'PRD-1005', variantId: 'VAR-1005-500', quantity: 1 },
  ],
  ...extra,
})

console.log('Order service checks')

check('accepts a valid COD order and recalculates prices', () => {
  const service = createOrderService()
  const result = service.post(orderPayload({ price: 1, total: 1 }))
  assert.equal(result.ok, true, result.message)
  assert.match(result.orderId, /^TM-\d{6}-\d{5}$/)
  assert.match(result.invoiceNo, /^INV-\d{6}-\d{5}$/)
  // 260 * 2 + (399 + 350) = 1269. No delivery charge is added. Browser prices ignored.
  assert.deepEqual(JSON.parse(JSON.stringify(result.totals)), {
    subtotal: 1269,
    discountTotal: 171,
    deliveryCharge: 0,
    total: 1269,
    itemCount: 3,
  })
  assert.equal(service.rows('Orders').length, 1)
  assert.equal(service.rows('OrderItems').length, 2)
  assert.equal(service.state.files.length, 1, 'invoice PDF is stored')
})

check('stores one order for a repeated idempotency key', () => {
  const service = createOrderService()
  const first = service.post(orderPayload())
  const second = service.post(orderPayload())
  assert.equal(first.ok, true)
  assert.equal(second.ok, true, second.message)
  assert.equal(second.orderId, first.orderId)
  assert.equal(service.rows('Orders').length, 1)
  assert.equal(service.rows('Idempotency').length, 1)
  assert.equal(service.state.mails.length, 2, 'admin and customer email sent once each')
})

check('rejects a re-used key with a different cart', () => {
  const service = createOrderService()
  assert.equal(service.post(orderPayload()).ok, true)
  const changed = service.post(
    orderPayload({ items: [{ productId: 'PRD-1002', variantId: null, quantity: 1 }] })
  )
  assert.equal(changed.ok, false)
  assert.match(changed.message, /already used/i)
  assert.equal(service.rows('Orders').length, 1)
})

check('rejects an out-of-stock variant and a missing product', () => {
  const service = createOrderService()
  const stock = service.post(
    orderPayload({ idempotencyKey: 'key-stock-1', items: [{ productId: 'PRD-1005', variantId: 'VAR-1005-1000', quantity: 1 }] })
  )
  assert.equal(stock.ok, false)
  assert.match(stock.message, /out of stock/i)
  const missing = service.post(
    orderPayload({ idempotencyKey: 'key-missing-1', items: [{ productId: 'PRD-9999', variantId: null, quantity: 1 }] })
  )
  assert.equal(missing.ok, false)
  assert.equal(service.rows('Orders').length, 0)
})

check('rejects a bad phone number and a zero quantity', () => {
  const service = createOrderService()
  const phone = service.post(orderPayload({ customer: { ...customer, phone: '12345' } }))
  assert.equal(phone.ok, false)
  assert.equal(phone.field, 'phone')
  const qty = service.post(
    orderPayload({ idempotencyKey: 'key-qty-0001', items: [{ productId: 'PRD-1001', variantId: null, quantity: 0 }] })
  )
  assert.equal(qty.ok, false)
})

check('adds no delivery charge to the order total', () => {
  const service = createOrderService()
  const result = service.post(
    orderPayload({
      idempotencyKey: 'key-free-0001',
      items: [{ productId: 'PRD-1003', variantId: 'VAR-1003-BLK', quantity: 1 }],
    })
  )
  // PRD-1003 sells at 2450. The delivery charge depends on location and courier.
  assert.equal(result.ok, true, result.message)
  assert.equal(result.totals.deliveryCharge, 0)
  assert.equal(result.totals.total, 2450)
})

check('keeps the same total outside Dhaka', () => {
  const service = createOrderService()
  const result = service.post(
    orderPayload({
      idempotencyKey: 'key-outside-1',
      customer: { ...customer, phone: '01812345678', division: 'Chattogram', district: 'Chattogram' },
      items: [{ productId: 'PRD-1001', variantId: null, quantity: 1 }],
    })
  )
  assert.equal(result.ok, true, result.message)
  assert.equal(result.totals.deliveryCharge, 0)
  assert.equal(result.totals.total, 260)
})

check('tracks only with the matching phone', () => {
  const service = createOrderService()
  const created = service.post(orderPayload())
  const good = service.get({ action: 'track', orderId: created.orderId, phone: customer.phone })
  assert.equal(good.ok, true, good.message)
  assert.equal(good.order.status, 'New')
  assert.equal(good.order.items.length, 2)
  assert.equal(good.order.history.length, 1)
  assert.equal(good.order.customerPhone, undefined, 'no full customer record in tracking')
  const bad = service.get({ action: 'track', orderId: created.orderId, phone: '01999999999' })
  assert.equal(bad.ok, false)
  assert.match(bad.message, /no order/i)
})

check('serves the invoice page only to the right phone', () => {
  const service = createOrderService()
  const created = service.post(orderPayload())
  const page = service.invoke('doGet', { parameter: { action: 'invoice', orderId: created.orderId, phone: customer.phone } })
  assert.match(page.getContent(), /INV-/)
  const wrong = service.invoke('doGet', {
    parameter: { action: 'invoice', orderId: created.orderId, phone: '01999999999' },
  })
  assert.match(wrong.getContent(), /found no invoice/i)
})

check('keeps the order when the invoice fails, then retries it', () => {
  const service = createOrderService({ failDrive: true })
  const result = service.post(orderPayload())
  assert.equal(result.ok, true, result.message)
  assert.equal(result.invoiceUrl, null)
  assert.equal(service.rows('Orders').length, 1)
  assert.equal(service.rows('Orders')[0][21], 'FAILED', 'invoiceState is FAILED')
  service.state.failDrive = false
  service.invoke('retryPendingInvoices_')
  assert.equal(service.rows('Orders')[0][21], 'READY')
  assert.equal(service.state.files.length, 1)
})

check('queues a failed email and retries it without a second order', () => {
  const service = createOrderService({ failMail: true })
  const result = service.post(orderPayload())
  assert.equal(result.ok, true, result.message)
  assert.equal(service.rows('Orders').length, 1)
  assert.equal(service.rows('Orders')[0][22], 'PENDING', 'emailState is PENDING')
  const queue = service.rows('NotificationQueue')
  assert.equal(queue.length, 2)
  assert.equal(queue[0][4], 'RETRY')
  assert.equal(Number(queue[0][5]), 1)
  assert.match(String(queue[0][6]), /quota/i)
  service.state.failMail = false
  service.invoke('retryNotificationsFor_', result.orderId)
  assert.equal(service.rows('NotificationQueue').every((row) => row[4] === 'SENT'), true)
  assert.equal(service.state.mails.length, 2)
  assert.equal(service.rows('Orders').length, 1)
})

check('limits many orders from one phone number', () => {
  const service = createOrderService()
  for (let i = 1; i <= 5; i++) {
    const result = service.post(orderPayload({ idempotencyKey: 'rate-key-' + i }))
    assert.equal(result.ok, true, result.message)
  }
  const blocked = service.post(orderPayload({ idempotencyKey: 'rate-key-6' }))
  assert.equal(blocked.ok, false)
  assert.match(blocked.message, /too many orders/i)
  assert.equal(service.rows('Orders').length, 5)
})

check('protects admin actions and follows the status rules', () => {
  const service = createOrderService()
  const created = service.post(orderPayload())
  const noToken = service.post({ action: 'admin', op: 'stats' })
  assert.equal(noToken.ok, false)
  const wrong = service.post({ action: 'adminLogin', password: 'wrong' })
  assert.equal(wrong.ok, false)
  const login = service.post({ action: 'adminLogin', password: 'admin-pass-123' })
  assert.equal(login.ok, true, login.message)
  const stats = service.post({ action: 'admin', op: 'stats', token: login.token })
  assert.equal(stats.ok, true, stats.message)
  assert.equal(stats.stats.totalOrders, 1)
  const skip = service.post({ action: 'admin', op: 'updateStatus', token: login.token, orderId: created.orderId, status: 'Processing' })
  assert.equal(skip.ok, false)
  const confirm = service.post({ action: 'admin', op: 'updateStatus', token: login.token, orderId: created.orderId, status: 'Confirmed' })
  assert.equal(confirm.ok, true, confirm.message)
  assert.equal(confirm.order.order.status, 'Confirmed')
  const processing = service.post({ action: 'admin', op: 'updateStatus', token: login.token, orderId: created.orderId, status: 'Processing' })
  assert.equal(processing.ok, true)
  assert.equal(processing.order.history.length, 3)
  const cancel = service.post({ action: 'admin', op: 'updateStatus', token: login.token, orderId: created.orderId, status: 'Cancelled' })
  assert.equal(cancel.ok, true)
  const terminal = service.post({ action: 'admin', op: 'updateStatus', token: login.token, orderId: created.orderId, status: 'Shipped' })
  assert.equal(terminal.ok, false, 'cancelled is a terminal state')
})

check('lists customers and links the invoice in the admin order view', () => {
  const service = createOrderService({ scriptUrl: 'http://127.0.0.1:4400/' })
  const created = service.post(orderPayload())
  const login = service.post({ action: 'adminLogin', password: 'admin-pass-123' })
  const detail = service.post({ action: 'admin', op: 'getOrder', token: login.token, orderId: created.orderId })
  assert.equal(detail.ok, true, detail.message)
  assert.equal(detail.order.order.invoiceUrl, `http://127.0.0.1:4400/?action=invoice&orderId=${created.orderId}&phone=${customer.phone}`)
  const customers = service.post({ action: 'admin', op: 'listCustomers', token: login.token })
  assert.equal(customers.ok, true, customers.message)
  assert.equal(customers.customers.length, 1)
  assert.equal(customers.customers[0].phone, customer.phone)
})

check('logs out and rejects the old session', () => {
  const service = createOrderService()
  const login = service.post({ action: 'adminLogin', password: 'admin-pass-123' })
  const out = service.post({ action: 'adminLogout', token: login.token })
  assert.equal(out.ok, true)
  const after = service.post({ action: 'admin', op: 'stats', token: login.token })
  assert.equal(after.ok, false)
  assert.match(after.message, /signed out/i)
})

if (failures.length > 0) {
  console.error('\n' + failures.length + ' check(s) failed.')
  process.exit(1)
}
console.log('\nOrder service OK: ' + passed + ' checks passed.')
