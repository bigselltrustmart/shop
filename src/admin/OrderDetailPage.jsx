import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { STATUS_FLOW, adminCall } from '../services/admin.js'
import { formatBDT } from '../utils/format.js'
import { deliveryChargeNote } from '../services/catalog.js'
import { Button, ErrorState, Spinner } from '../components/ui.jsx'
import { AdminHeading, Notice, Panel, StatusBadge, formatDate } from './shared.jsx'

export default function OrderDetailPage() {
  const { orderId } = useParams()
  const navigate = useNavigate()
  const [state, setState] = useState({ status: 'loading', data: null, error: '' })
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState('')

  function load() {
    setState((current) => ({ ...current, status: 'loading', error: '' }))
    adminCall('getOrder', { orderId })
      .then((data) => setState({ status: 'done', data, error: '' }))
      .catch((error) => {
        if (error.code === 'SESSION') return navigate('/admin/login', { replace: true })
        setState({ status: 'error', data: null, error: error.message })
      })
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId])

  async function updateStatus(next) {
    setBusy(next)
    setMessage('')
    try {
      const data = await adminCall('updateStatus', { orderId, status: next, adminRef: 'owner' })
      setState({ status: 'done', data, error: '' })
      setMessage(`Status changed to ${next}.`)
    } catch (error) {
      if (error.code === 'SESSION') return navigate('/admin/login', { replace: true })
      setMessage(error.message)
    } finally {
      setBusy('')
    }
  }

  async function retry(kind) {
    setBusy(kind)
    setMessage('')
    try {
      const data = await adminCall(kind === 'invoice' ? 'retryInvoice' : 'retryNotifications', { orderId })
      if (kind === 'invoice') {
        await load()
        setMessage('A new invoice PDF was saved in Drive.')
      } else {
        setState({ status: 'done', data, error: '' })
        setMessage('Emails were tried again. Check the notification list below.')
      }
    } catch (error) {
      if (error.code === 'SESSION') return navigate('/admin/login', { replace: true })
      setMessage(error.message)
    } finally {
      setBusy('')
    }
  }

  if (state.status === 'loading') return <Spinner label="Loading order" />
  if (state.status === 'error') {
    return (
      <>
        <AdminHeading title={`Order ${orderId}`} />
        <ErrorState title="Could not load this order" body={state.error} action={<Button size="sm" onClick={load}>Try again</Button>} />
      </>
    )
  }

  const detail = state.data || {}
  const order = detail.order?.order || {}
  const items = detail.order?.items || []
  const history = detail.order?.history || []
  const notifications = detail.order?.notifications || []
  const allowed = STATUS_FLOW[order.status] || []

  return (
    <>
      <AdminHeading
        title={`Order ${order.orderId}`}
        subtitle={`${formatDate(order.createdAt)} · ${order.paymentMethod} · ${order.invoiceNo}`}
        actions={
          <Link to="/admin/orders" className="link-muted text-sm">
            Back to orders
          </Link>
        }
      />

      {message && (
        <div className="mb-4">
          <Notice tone={/changed|saved|tried/i.test(message) ? 'ok' : 'error'}>{message}</Notice>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          <Panel title="Customer and delivery">
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs uppercase tracking-wide text-black/50">Name</dt>
                <dd className="font-medium">{order.customerName}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-black/50">Phone</dt>
                <dd className="font-medium">{order.customerPhone}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-black/50">Email</dt>
                <dd>{order.customerEmail || 'Not given'}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-black/50">Area</dt>
                <dd>
                  {order.district}, {order.division}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs uppercase tracking-wide text-black/50">Address</dt>
                <dd>{order.address}</dd>
              </div>
              {order.note && (
                <div className="sm:col-span-2">
                  <dt className="text-xs uppercase tracking-wide text-black/50">Note</dt>
                  <dd>{order.note}</dd>
                </div>
              )}
            </dl>
          </Panel>

          <Panel title="Items">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-black/10 text-xs uppercase tracking-wide text-black/50">
                    <th className="py-2 pr-3">Item</th>
                    <th className="py-2 pr-3 text-right">Qty</th>
                    <th className="py-2 pr-3 text-right">Unit</th>
                    <th className="py-2 text-right">Line total</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <tr key={item.lineNo} className="border-b border-black/5">
                      <td className="py-2 pr-3">
                        {item.name}
                        {item.variantLabel && <p className="text-xs text-black/50">{item.variantLabel}</p>}
                        <p className="text-xs text-black/40">{item.sku}</p>
                      </td>
                      <td className="py-2 pr-3 text-right">{item.quantity}</td>
                      <td className="py-2 pr-3 text-right">{formatBDT(item.unitPrice)}</td>
                      <td className="py-2 text-right font-semibold">{formatBDT(item.lineTotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <dl className="mt-4 space-y-1 text-sm sm:ml-auto sm:w-72">
              <div className="flex justify-between">
                <dt className="text-black/60">Subtotal</dt>
                <dd>{formatBDT(order.totals?.subtotal || 0)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-black/60">Delivery charge</dt>
                <dd className={order.totals?.deliveryCharge > 0 ? '' : 'max-w-[220px] text-right text-xs text-black/60'}>
                  {order.totals?.deliveryCharge > 0 ? formatBDT(order.totals.deliveryCharge) : deliveryChargeNote}
                </dd>
              </div>
              <div className="flex justify-between border-t border-black/10 pt-1 text-base font-bold">
                <dt>COD total</dt>
                <dd className="text-brand-magenta">{formatBDT(order.totals?.total || 0)}</dd>
              </div>
            </dl>
          </Panel>

          <Panel title="Status history">
            {history.length === 0 ? (
              <p className="text-sm text-black/60">No history rows yet.</p>
            ) : (
              <ol className="space-y-2 text-sm">
                {history.map((entry, index) => (
                  <li key={index} className="flex flex-wrap items-center justify-between gap-2 border-b border-black/5 pb-2">
                    <span>
                      {entry.oldStatus ? `${entry.oldStatus} → ` : ''}
                      <strong>{entry.newStatus}</strong>
                      {entry.note && <span className="text-black/55"> · {entry.note}</span>}
                    </span>
                    <span className="text-xs text-black/50">
                      {formatDate(entry.at)} · {entry.by}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </Panel>
        </div>

        <div className="space-y-4">
          <Panel title="Status" description="Only the next valid step is allowed.">
            <div className="mb-3">
              <StatusBadge status={order.status} />
            </div>
            <div className="flex flex-wrap gap-2">
              {allowed.length === 0 && <p className="text-sm text-black/60">This order is finished.</p>}
              {allowed.map((next) => (
                <Button
                  key={next}
                  size="sm"
                  variant={next === 'Cancelled' ? 'outline' : 'primary'}
                  disabled={Boolean(busy)}
                  onClick={() => updateStatus(next)}
                >
                  {busy === next ? 'Saving…' : `Mark ${next}`}
                </Button>
              ))}
            </div>
          </Panel>

          <Panel title="Invoice and email">
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between gap-2">
                <dt className="text-black/60">Invoice</dt>
                <dd className="font-medium">{order.invoiceState}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-black/60">Email</dt>
                <dd className="font-medium">{order.emailState}</dd>
              </div>
            </dl>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="sm" variant="outline" disabled={Boolean(busy)} onClick={() => retry('invoice')}>
                {busy === 'invoice' ? 'Making…' : 'Retry invoice'}
              </Button>
              <Button size="sm" variant="outline" disabled={Boolean(busy)} onClick={() => retry('notifications')}>
                {busy === 'notifications' ? 'Sending…' : 'Retry email'}
              </Button>
              {order.invoiceUrl && (
                <a href={order.invoiceUrl} target="_blank" rel="noreferrer" className="link-muted self-center text-sm">
                  Open invoice page
                </a>
              )}
            </div>
          </Panel>

          <Panel title="Notifications">
            {notifications.length === 0 ? (
              <p className="text-sm text-black/60">No notification rows.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {notifications.map((row, index) => (
                  <li key={index} className="border-b border-black/5 pb-2">
                    <p className="font-medium">
                      {row.channel} → {row.to}
                    </p>
                    <p className="text-xs text-black/55">
                      {row.state} · {row.attempts} attempt(s)
                      {row.lastError ? ` · ${row.lastError}` : ''}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </>
  )
}
