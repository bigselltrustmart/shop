const endpoint = (import.meta.env.VITE_ORDER_ENDPOINT || '').trim()
const trackEndpoint = (import.meta.env.VITE_TRACK_ENDPOINT || '').trim() || endpoint

export const isOrderServiceConfigured = Boolean(endpoint)

export function createIdempotencyKey() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID()
  return `idem-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

async function postJson(url, body) {
  const response = await fetch(url, {
    method: 'POST',
    // Apps Script needs a simple request; JSON text keeps the CORS preflight light.
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(body),
    redirect: 'follow',
  })
  if (!response.ok) {
    throw new Error(`The order service answered with status ${response.status}. Please try again.`)
  }
  let data
  try {
    data = await response.json()
  } catch {
    throw new Error('The order service sent an answer we could not read. Please try again.')
  }
  if (!data || data.ok !== true) {
    throw new Error(data?.message || 'The order was not accepted. Please check your details and try again.')
  }
  return data
}

/**
 * Submit a COD order. The server recalculates all prices and totals.
 * The browser payload carries ids and quantities only.
 */
export async function submitOrder({ customer, items, idempotencyKey, note }) {
  if (!isOrderServiceConfigured) {
    const err = new Error('ORDER_SERVICE_NOT_CONFIGURED')
    err.code = 'ORDER_SERVICE_NOT_CONFIGURED'
    throw err
  }
  return postJson(endpoint, {
    action: 'createOrder',
    idempotencyKey,
    paymentMethod: 'COD',
    customer,
    note: note || '',
    items: items.map((item) => ({
      productId: item.productId,
      variantId: item.variantId || null,
      quantity: item.quantity,
    })),
  })
}

export async function lookupOrder({ orderId, phone }) {
  if (!trackEndpoint) {
    const err = new Error('ORDER_SERVICE_NOT_CONFIGURED')
    err.code = 'ORDER_SERVICE_NOT_CONFIGURED'
    throw err
  }
  const query = new URLSearchParams({ action: 'track', orderId: orderId.trim(), phone: phone.trim() })
  const response = await fetch(`${trackEndpoint}?${query.toString()}`, { method: 'GET' })
  if (!response.ok) throw new Error('We could not reach the order service. Try again in a moment.')
  const data = await response.json().catch(() => null)
  if (!data || data.ok !== true) {
    throw new Error(data?.message || 'We found no order with that ID and phone number.')
  }
  return data.order
}
