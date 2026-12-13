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
