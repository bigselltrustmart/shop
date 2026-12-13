import { useState } from 'react'
import { isOrderServiceConfigured, lookupOrder } from '../../services/orders.js'
import { ORDER_SERVICE_MESSAGE, ORDER_STEPS } from '../../constants/index.js'
import { formatBDT } from '../../utils/format.js'
import { Breadcrumbs, Button, Container, ErrorState } from '../../components/ui.jsx'

export default function TrackOrderPage() {
  const [orderId, setOrderId] = useState('')
  const [phone, setPhone] = useState('')
  const [errors, setErrors] = useState({})
  const [status, setStatus] = useState('idle')
  const [order, setOrder] = useState(null)
  const [message, setMessage] = useState('')

  async function onSubmit(event) {
    event.preventDefault()
    const found = {}
    if (orderId.trim().length < 4) found.orderId = 'Enter the order ID from your confirmation.'
    if (!/^01[3-9]\d{8}$/.test(phone.trim())) found.phone = 'Enter the 11-digit mobile number used for the order.'
    setErrors(found)
    if (Object.keys(found).length > 0) return

    setStatus('loading')
    setMessage('')
    setOrder(null)
    try {
      const result = await lookupOrder({ orderId, phone })
      setOrder(result)
      setStatus('done')
    } catch (error) {
      setStatus('error')
      setMessage(
        error.code === 'ORDER_SERVICE_NOT_CONFIGURED'
          ? ORDER_SERVICE_MESSAGE
          : error.message || 'We could not find the order. Check the ID and phone number.'
      )
    }
  }

  const currentIndex = order?.status ? ORDER_STEPS.indexOf(order.status) : -1
  const cancelled = order?.status === 'Cancelled'

  return (
    <Container className="max-w-3xl">
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Track Order' }]} />
      <header className="mb-4">
        <h1 className="text-2xl font-extrabold sm:text-3xl">Track your order</h1>
        <p className="mt-1 text-sm text-black/60">
          Enter the order ID and the mobile number you used at checkout. We show only that order.
        </p>
      </header>

      <form onSubmit={onSubmit} noValidate className="card p-4 sm:p-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="orderId" className="label">
              Order ID <span className="text-brand-magenta">*</span>
            </label>
            <input
              id="orderId"
              value={orderId}
              onChange={(event) => setOrderId(event.target.value)}
              className={`input ${errors.orderId ? 'input-error' : ''}`}
              placeholder="TM-261213-00001"
              aria-invalid={errors.orderId ? 'true' : 'false'}
              aria-describedby={errors.orderId ? 'orderId-error' : undefined}
            />
            {errors.orderId && (
              <p id="orderId-error" className="mt-1 text-xs text-red-600">
                {errors.orderId}
              </p>
            )}
          </div>
          <div>
            <label htmlFor="trackPhone" className="label">
              Mobile number <span className="text-brand-magenta">*</span>
            </label>
            <input
              id="trackPhone"
              type="tel"
              inputMode="tel"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              className={`input ${errors.phone ? 'input-error' : ''}`}
              placeholder="01XXXXXXXXX"
              aria-invalid={errors.phone ? 'true' : 'false'}
              aria-describedby={errors.phone ? 'phone-error' : undefined}
            />
            {errors.phone && (
              <p id="phone-error" className="mt-1 text-xs text-red-600">
                {errors.phone}
              </p>
            )}
          </div>
        </div>

        {!isOrderServiceConfigured && (
          <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">{ORDER_SERVICE_MESSAGE}</p>
        )}

        <Button type="submit" className="mt-4" disabled={status === 'loading' || !isOrderServiceConfigured}>
          {status === 'loading' ? 'Looking up…' : 'Find my order'}
        </Button>
      </form>

      {status === 'error' && (
        <div className="mt-4">
          <ErrorState title="Order not found" body={message} />
        </div>
      )}

      {status === 'done' && order && (
        <section className="card mt-4 p-4 sm:p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-base font-bold">Order {order.orderId}</h2>
            <span className="text-sm text-black/60">{order.createdAt ? new Date(order.createdAt).toLocaleDateString() : ''}</span>
          </div>

          {cancelled ? (
            <div className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
              This order was cancelled. Call us if you think this is a mistake.
            </div>
          ) : (
            <ol className="mt-4 space-y-0">
              {ORDER_STEPS.map((step, index) => {
                const done = index <= currentIndex
                return (
                  <li key={step} className="flex gap-3">
                    <div className="flex flex-col items-center">
                      <span
                        className={`grid h-7 w-7 place-items-center rounded-full text-xs font-bold ${
                          done ? 'bg-brand-magenta text-white' : 'bg-black/10 text-black/40'
                        }`}
                      >
                        {index + 1}
                      </span>
                      {index < ORDER_STEPS.length - 1 && (
                        <span className={`h-8 w-0.5 ${index < currentIndex ? 'bg-brand-magenta' : 'bg-black/10'}`} />
                      )}
                    </div>
                    <div className="pb-1 pt-1">
                      <p className={`text-sm font-semibold ${done ? 'text-brand-ink' : 'text-black/40'}`}>{step}</p>
                      {index === currentIndex && <p className="text-xs text-brand-magenta">Current status</p>}
                    </div>
                  </li>
                )
              })}
            </ol>
          )}

          {order.items?.length > 0 && (
            <>
              <h3 className="mt-4 text-sm font-bold">Items in this order</h3>
              <ul className="mt-1 divide-y divide-black/5 text-sm">
                {order.items.map((item, index) => (
                  <li key={index} className="flex justify-between gap-3 py-2">
                    <span>
                      {item.name}
                      {item.variant && <span className="text-black/50"> ({item.variant})</span>}
                      <span className="text-black/50"> × {item.quantity}</span>
                    </span>
                    {item.lineTotal != null && <span>{formatBDT(item.lineTotal)}</span>}
                  </li>
                ))}
              </ul>
            </>
          )}

          {order.totals?.total != null && (
            <p className="mt-3 text-sm">
              Cash on Delivery total: <strong className="text-brand-magenta">{formatBDT(order.totals.total)}</strong>
            </p>
          )}
        </section>
      )}
    </Container>
  )
}
