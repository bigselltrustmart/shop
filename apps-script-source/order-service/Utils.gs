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
