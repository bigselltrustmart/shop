/**
 * Local fake of the Apps Script order service.
 *
 * It runs the real .gs files from apps-script-source/order-service in Node with
 * in-memory Sheets, Drive and Gmail fakes. Use it to open the admin panel and
 * checkout in a browser without a Google account.
 *
 *   node scripts/fake-order-service.mjs            # http://127.0.0.1:4400
 *   PORT=4401 node scripts/fake-order-service.mjs
 *
 * Admin password: admin-pass-123
 * Data is lost when the process stops.
 */
import http from 'node:http'
import { createOrderService } from './lib/fake-apps-script.mjs'

const PORT = Number(process.env.PORT) || 4400
const HOST = '127.0.0.1'
const ADMIN_PASSWORD = process.env.FAKE_ADMIN_PASSWORD || 'admin-pass-123'

const service = createOrderService({
  scriptUrl: `http://${HOST}:${PORT}/`,
  adminPassword: ADMIN_PASSWORD,
})

function seed() {
  service.invoke('ensureSheets_')
  const orders = [
    {
      key: 'seed-order-0001',
      customer: {
        name: 'Rahim Uddin',
        phone: '01712345678',
        email: 'rahim@example.com',
        division: 'Dhaka',
        district: 'Dhaka',
        address: 'House 10, Road 5, Dhanmondi',
      },
      note: 'Call before delivery',
      items: [
        { productId: 'PRD-1001', variantId: null, quantity: 2 },
        { productId: 'PRD-1005', variantId: 'VAR-1005-500', quantity: 1 },
      ],
    },
    {
      key: 'seed-order-0002',
      customer: {
        name: 'Nusrat Jahan',
        phone: '01812345678',
        email: 'nusrat@example.com',
        division: 'Chattogram',
        district: 'Chattogram',
        address: 'Flat 4B, Agrabad, near Wellpark',
      },
      items: [{ productId: 'PRD-1003', variantId: 'VAR-1003-WHT', quantity: 1 }],
    },
    {
      key: 'seed-order-0003',
      customer: {
        name: 'Tanvir Ahmed',
        phone: '01912345678',
        email: null,
        division: 'Sylhet',
        district: 'Sylhet',
        address: 'Road 2, Shahi Eidgah, Sylhet Sadar',
      },
      items: [{ productId: 'PRD-1009', variantId: 'VAR-1009-XL', quantity: 2 }],
    },
    {
      key: 'seed-order-0004',
      customer: {
        name: 'Farhana Akter',
        phone: '01612345678',
        email: 'farhana@example.com',
        division: 'Dhaka',
        district: 'Gazipur',
        address: 'Holding 22, Board Bazar, Gazipur',
      },
      items: [{ productId: 'PRD-1002', variantId: null, quantity: 1 }],
    },
  ]

  for (const seedOrder of orders) {
    const result = service.post({
      action: 'createOrder',
      idempotencyKey: seedOrder.key,
      paymentMethod: 'COD',
      customer: seedOrder.customer,
      note: seedOrder.note || '',
      items: seedOrder.items,
    })
    if (!result.ok) throw new Error('Seed order failed: ' + result.message)
  }

  const ids = service.rows('Orders').map((row) => row[0])
  service.invoke('updateOrderStatus_', ids[1], 'Confirmed', 'Seed: confirmed by phone', 'owner')
  service.invoke('updateOrderStatus_', ids[2], 'Confirmed', 'Seed: confirmed by phone', 'owner')
  service.invoke('updateOrderStatus_', ids[2], 'Processing', 'Seed: packing', 'owner')
  service.invoke('updateOrderStatus_', ids[3], 'Confirmed', 'Seed: confirmed by phone', 'owner')
  service.invoke('updateOrderStatus_', ids[3], 'Processing', 'Seed: packing', 'owner')
  service.invoke('updateOrderStatus_', ids[3], 'Shipped', 'Seed: handed to courier', 'owner')
}

seed()

function corsHeaders(origin) {
  return {
    'Access-Control-Allow-Origin': origin || '*',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Max-Age': '600',
  }
}

function send(res, status, body, contentType, origin) {
  res.writeHead(status, { 'Content-Type': contentType, ...corsHeaders(origin) })
  res.end(body)
}

const server = http.createServer((req, res) => {
  const origin = req.headers.origin

  if (req.method === 'OPTIONS') {
    res.writeHead(204, corsHeaders(origin))
    res.end()
    return
  }

  const url = new URL(req.url, `http://${HOST}:${PORT}`)
  const params = Object.fromEntries(url.searchParams.entries())

  if (req.method === 'GET') {
    if (params.action === 'invoice') {
      const output = service.invoke('doGet', { parameter: params })
      return send(res, 200, output.getContent(), 'text/html; charset=utf-8', origin)
    }
    const output = service.invoke('doGet', { parameter: params })
    return send(res, 200, output.getContent(), 'application/json; charset=utf-8', origin)
  }

  let body = ''
  req.on('data', (chunk) => {
    body += chunk
    if (body.length > 100_000) {
      send(res, 413, JSON.stringify({ ok: false, message: 'The request is too large.' }), 'application/json', origin)
      req.destroy()
    }
  })
  req.on('end', () => {
    try {
      const output = service.invoke('doPost', { postData: { contents: body } })
      if (!output) return send(res, 500, JSON.stringify({ ok: false, message: 'No answer.' }), 'application/json', origin)
      const type = output.mime || 'application/json'
      send(res, 200, output.getContent(), type + '; charset=utf-8', origin)
    } catch (error) {
      console.error(error)
      send(res, 500, JSON.stringify({ ok: false, message: 'Fake service error.' }), 'application/json', origin)
    }
  })
})

server.listen(PORT, HOST, () => {
  console.log(`Fake order service: http://${HOST}:${PORT}`)
  console.log(`Admin password: ${ADMIN_PASSWORD}`)
  console.log(`Orders: ${service.rows('Orders').length} · Emails queued: ${service.state.mails.length}`)
})
