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
