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
