import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { adminCall } from '../services/admin.js'
import { formatBDT } from '../utils/format.js'
import { Button, ErrorState, Spinner } from '../components/ui.jsx'
import { AdminHeading, Notice, Panel, StatusBadge, formatDate } from './shared.jsx'

export default function DashboardPage() {
  const navigate = useNavigate()
  const [state, setState] = useState({ status: 'loading', stats: null, error: '' })

  function load() {
    setState((current) => ({ ...current, status: 'loading', error: '' }))
    adminCall('stats')
      .then((data) => setState({ status: 'done', stats: data.stats, error: '' }))
      .catch((error) => {
        if (error.code === 'SESSION') return navigate('/admin/login', { replace: true })
        setState({ status: 'error', stats: null, error: error.message })
      })
  }

  useEffect(load, [])

  if (state.status === 'loading') return <Spinner label="Loading dashboard" />
  if (state.status === 'error') {
    return (
      <>
        <AdminHeading title="Dashboard" />
        <ErrorState title="Could not load the dashboard" body={state.error} action={<Button size="sm" onClick={load}>Try again</Button>} />
      </>
    )
  }

  const stats = state.stats || { byStatus: {}, recentOrders: [] }
  const cards = [
    { label: 'Orders', value: stats.totalOrders },
    { label: 'Customers', value: stats.totalCustomers || 0 },
    { label: 'New orders', value: stats.byStatus.New || 0 },
    { label: 'To ship', value: (stats.byStatus.Confirmed || 0) + (stats.byStatus.Processing || 0) },
    { label: 'Delivered', value: stats.byStatus.Delivered || 0 },
    { label: 'Order value', value: formatBDT(stats.totalValue || 0) },
    { label: 'Waiting COD value', value: formatBDT(stats.undeliveredValue || 0) },
  ]

  return (
    <>
      <AdminHeading title="Dashboard" subtitle="Live order data from Google Sheets. No sample numbers." />

      {stats.totalOrders === 0 && (
        <div className="mb-4">
          <Notice tone="info" title="No orders yet">
            New orders appear here after a customer places an order. The website shows a clear block while the order service is not connected.
          </Notice>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {cards.map((card) => (
          <div key={card.label} className="card p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-black/50">{card.label}</p>
            <p className="mt-1 text-xl font-extrabold text-brand-ink">{card.value}</p>
          </div>
        ))}
      </div>

      <div className="mt-5">
        <Panel
          title="Recent orders"
          actions={
            <Link to="/admin/orders" className="link-muted text-sm">
              All orders
            </Link>
          }
        >
          {stats.recentOrders?.length ? (
            <ul className="divide-y divide-black/5">
              {stats.recentOrders.map((order) => (
                <li key={order.orderId} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <div className="min-w-0">
                    <Link to={`/admin/orders/${order.orderId}`} className="font-semibold hover:text-brand-magenta">
                      {order.orderId}
                    </Link>
                    <p className="text-xs text-black/55">
                      {order.customerName} · {order.district} · {formatDate(order.createdAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold">{formatBDT(order.grandTotal)}</span>
                    <StatusBadge status={order.status} />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-black/60">No orders yet.</p>
          )}
        </Panel>
      </div>
    </>
  )
}
