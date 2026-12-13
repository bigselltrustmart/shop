import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { adminCall } from '../services/admin.js'
import { formatBDT } from '../utils/format.js'
import { Button, ErrorState, Spinner } from '../components/ui.jsx'
import { AdminHeading, Notice, Panel, formatDate } from './shared.jsx'

export default function InvoicesPage() {
  const navigate = useNavigate()
  const [state, setState] = useState({ status: 'loading', orders: [], error: '' })
  const [busy, setBusy] = useState('')
  const [message, setMessage] = useState('')

  function load() {
    setState((current) => ({ ...current, status: 'loading', error: '' }))
    adminCall('listOrders', { limit: 200 })
      .then((data) => setState({ status: 'done', orders: data.orders, error: '' }))
      .catch((error) => {
        if (error.code === 'SESSION') return navigate('/admin/login', { replace: true })
        setState({ status: 'error', orders: [], error: error.message })
      })
  }

  useEffect(load, [])

  async function retry(orderId) {
    setBusy(orderId)
    setMessage('')
    try {
      await adminCall('retryInvoice', { orderId })
      setMessage(`Invoice for ${orderId} was made again.`)
      load()
    } catch (error) {
      if (error.code === 'SESSION') return navigate('/admin/login', { replace: true })
      setMessage(error.message)
    } finally {
      setBusy('')
    }
  }

  return (
    <>
      <AdminHeading title="Invoices" subtitle="PDF invoices are stored in a private Google Drive folder." />
      {message && (
        <div className="mb-4">
          <Notice tone="info">{message}</Notice>
        </div>
      )}

      <Panel>
        {state.status === 'loading' && <Spinner label="Loading invoices" />}
        {state.status === 'error' && (
          <ErrorState title="Could not load invoices" body={state.error} action={<Button size="sm" onClick={load}>Try again</Button>} />
        )}
        {state.status === 'done' && state.orders.length === 0 && (
          <Notice tone="info" title="No invoices yet">
            An invoice number is made with every saved order.
          </Notice>
        )}
        {state.orders.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-black/10 text-xs uppercase tracking-wide text-black/50">
                  <th className="py-2 pr-3">Invoice</th>
                  <th className="py-2 pr-3">Order</th>
                  <th className="py-2 pr-3">Customer</th>
                  <th className="py-2 pr-3">Date</th>
                  <th className="py-2 pr-3 text-right">Total</th>
                  <th className="py-2 pr-3">State</th>
                  <th className="py-2">Action</th>
                </tr>
              </thead>
              <tbody>
                {state.orders.map((order) => (
                  <tr key={order.orderId} className="border-b border-black/5">
                    <td className="py-2 pr-3 font-medium">{order.invoiceNo}</td>
                    <td className="py-2 pr-3">
                      <Link to={`/admin/orders/${order.orderId}`} className="hover:text-brand-magenta">
                        {order.orderId}
                      </Link>
                    </td>
                    <td className="py-2 pr-3">{order.customerName}</td>
                    <td className="py-2 pr-3 text-xs">{formatDate(order.createdAt)}</td>
                    <td className="py-2 pr-3 text-right">{formatBDT(order.grandTotal)}</td>
                    <td className="py-2 pr-3 text-xs">{order.invoiceState}</td>
                    <td className="py-2">
                      {order.invoiceState !== 'READY' ? (
                        <Button size="sm" variant="outline" disabled={Boolean(busy)} onClick={() => retry(order.orderId)}>
                          {busy === order.orderId ? 'Working…' : 'Retry'}
                        </Button>
                      ) : (
                        <Link to={`/admin/orders/${order.orderId}`} className="link-muted text-xs">
                          Open order
                        </Link>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </>
  )
}
