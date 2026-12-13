/**
 * Customer order tracking. The order id and the phone together form the check.
 * Only limited delivery information is returned; no email and no full address.
 */
var ORDER_STATUSES = ['New', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled']

function trackOrder_(orderId, phone) {
  var id = string_(orderId, 40)
  var mobile = string_(phone, 20).replace(/[\s-]/g, '')
  if (!id || !mobile) throw validationError_('Enter your order ID and the phone number you used.')
  if (!/^01[3-9]\d{8}$/.test(mobile)) throw validationError_('Enter the 11-digit mobile number used at checkout.')

  var order = findRow_('Orders', function (row) {
    return String(row.orderId).toUpperCase() === id.toUpperCase()
  })
  if (!order || phoneText_(order.customerPhone) !== mobile) {
    throw validationError_('We found no order with that ID and phone number.')
  }

  var items = filterRows_('OrderItems', function (row) {
    return String(row.orderId) === String(order.orderId)
  }).map(function (row) {
    return {
      name: row.name,
      variant: row.variantLabel || null,
      quantity: Number(row.quantity),
      lineTotal: Number(row.lineTotal),
    }
  })

  var history = filterRows_('OrderStatusHistory', function (row) {
    return String(row.orderId) === String(order.orderId)
  })
    .map(function (row) {
      return { status: row.newStatus, at: row.createdAt }
    })
    .sort(function (a, b) {
      return new Date(a.at).getTime() - new Date(b.at).getTime()
    })

  return {
    ok: true,
    order: {
      orderId: order.orderId,
      invoiceNo: order.invoiceNo,
      status: order.status,
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
      customerName: order.customerName,
      totals: orderTotals_(order),
      items: items,
      delivery: {
        division: order.division,
        district: order.district,
        charge: Number(order.deliveryCharge),
      },
      history: history,
    },
  }
}
