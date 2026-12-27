import { Link, useLocation, useParams } from 'react-router-dom'
import { formatBDT } from '../../utils/format.js'
import { deliveryChargeNote, settings } from '../../services/catalog.js'
import { Container, LinkButton } from '../../components/ui.jsx'

export default function OrderSuccessPage() {
  const { orderId } = useParams()
  const { state } = useLocation()
  const order = state && state.orderId === orderId ? state : null

  return (
    <Container className="max-w-3xl">
      <div className="card mt-4 overflow-hidden">
        <div className="bg-brand-yellowLight p-5 text-center sm:p-7">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-emerald-100 text-2xl">✓</div>
          <h1 className="mt-3 text-2xl font-extrabold">Order placed</h1>
          <p className="mt-1 text-sm text-brand-ink/70">
            Your order ID is <strong className="font-mono">{orderId}</strong>
          </p>
          {order?.invoiceNo && <p className="text-sm text-brand-ink/70">Invoice number: {order.invoiceNo}</p>}
        </div>

        <div className="p-5 sm:p-6">
          {order ? (
            <>
              <div className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
                Payment method: Cash on Delivery. Pay {formatBDT(order.totals?.total)} when the parcel arrives.
              </div>

              <h2 className="mt-5 text-base font-bold">Order summary</h2>
              <ul className="mt-2 divide-y divide-black/5 text-sm">
                {order.items.map((item, index) => (
                  <li key={index} className="flex justify-between gap-3 py-2">
                    <span>
                      {item.name}
                      {item.option && <span className="text-black/50"> ({item.option})</span>}
                      <span className="text-black/50"> × {item.quantity}</span>
                    </span>
                    <span className="font-medium">{formatBDT(item.lineTotal)}</span>
                  </li>
                ))}
              </ul>

              <dl className="mt-3 space-y-1 border-t border-black/10 pt-3 text-sm">
                <div className="flex justify-between">
                  <dt className="text-black/60">Subtotal</dt>
                  <dd>{formatBDT(order.totals?.subtotal)}</dd>
                </div>
                {order.totals?.deliveryCharge > 0 && (
                  <div className="flex justify-between">
                    <dt className="text-black/60">Delivery</dt>
                    <dd>{formatBDT(order.totals.deliveryCharge)}</dd>
                  </div>
                )}
                <div className="flex justify-between text-base">
                  <dt className="font-bold">Total</dt>
                  <dd className="font-bold text-brand-magenta">{formatBDT(order.totals?.total)}</dd>
                </div>
              </dl>
              <p className="mt-2 text-xs text-black/60">{deliveryChargeNote}</p>

              {order.customer && (
                <div className="mt-5 text-sm">
                  <h2 className="text-base font-bold">Delivery to</h2>
                  <p className="mt-1 text-brand-ink/80">
                    {order.customer.name}
                    <br />
                    {order.customer.address}, {order.customer.district}, {order.customer.division}
                    <br />
                    {order.customer.phone}
                  </p>
                </div>
              )}

              <div className="mt-5 rounded-lg border border-black/10 p-3 text-sm">
                {order.invoiceUrl ? (
                  <a href={order.invoiceUrl} target="_blank" rel="noreferrer" className="font-semibold text-brand-magenta underline">
                    View and print invoice
                  </a>
                ) : (
                  <p className="text-black/60">
                    The invoice PDF is made by our team. We also send a copy to the email address you gave, if any.
                  </p>
                )}
              </div>
            </>
          ) : (
            <div role="status" className="rounded-lg bg-amber-50 p-4 text-sm text-amber-900">
              This browser does not have the details for this order. The order may still exist. Use Track Order with your
              order ID and phone number to check the status.
            </div>
          )}

          <div className="mt-5 flex flex-col gap-2 sm:flex-row">
            <LinkButton to="/track-order" className="flex-1">
              Track this order
            </LinkButton>
            <LinkButton to="/products" variant="secondary" className="flex-1">
              Continue shopping
            </LinkButton>
          </div>

          <p className="mt-4 text-xs text-black/50">
            Keep your order ID. For help call {settings.store.phone} or write to {settings.store.email}.
          </p>
          {order && (
            <button
              type="button"
              onClick={() => window.print()}
              className="mt-2 text-xs font-medium text-brand-magenta underline"
            >
              Print this page
            </button>
          )}
        </div>
      </div>

      <p className="mt-4 text-center text-sm">
        <Link to="/" className="link-muted">
          Back to home
        </Link>
      </p>
    </Container>
  )
}
