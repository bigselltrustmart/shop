import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { adminCall } from '../services/admin.js'
import { formatBDT } from '../utils/format.js'
import { Button, ErrorState, Spinner } from '../components/ui.jsx'
import { AdminHeading, Notice, Panel, StatusBadge, formatDate } from './shared.jsx'

const STATUSES = ['', 'New', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled']

export default function OrdersPage() {
  const navigate = useNavigate()
  const [status, setStatus] = useState('')
  const [search, setSearch] = useState('')
  const [state, setState] = useState({ status: 'loading', orders: [], error: '' })

  function load(next = {}) {
    setState((current) => ({ ...current, status: 'loading', error: '' }))
    adminCall('listOrders', { status: next.status ?? status, search: next.search ?? search, limit: 200 })
      .then((data) => setState({ status: 'done', orders: data.orders, error: '' }))
      .catch((error) => {
        if (error.code === 'SESSION') return navigate('/admin/login', { replace: true })
        setState({ status: 'error', orders: [], error: error.message })
      })
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <>
      <AdminHeading title="Orders" subtitle="Search, filter and open an order to change its status." />

      <Panel>
        <form
          className="mb-4 flex flex-wrap items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            load()
          }}
        >
          <div className="min-w-[180px] flex-1">
            <label htmlFor="orderSearch" className="label">
              Search
            </label>
            <input
              id="orderSearch"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Order ID, name or phone"
              className="input"
            />
          </div>
          <div>
            <label htmlFor="orderStatus" className="label">
              Status
            </label>
            <select
              id="orderStatus"
              value={status}
              onChange={(event) => {
                setStatus(event.target.value)
                load({ status: event.target.value })
              }}
              className="input"
            >
              {STATUSES.map((value) => (
                <option key={value || 'all'} value={value}>
                  {value || 'All statuses'}
                </option>
              ))}
            </select>
          </div>
          <Button type="submit" variant="secondary">
            Search
          </Button>
        </form>

        {state.status === 'loading' && <Spinner label="Loading orders" />}
        {state.status === 'error' && (
          <ErrorState title="Could not load orders" body={state.error} action={<Button size="sm" onClick={() => load()}>Try again</Button>} />
        )}
        {state.status === 'done' && state.orders.length === 0 && (
          <Notice tone="info" title="No orders found">
            Change the filter, or wait for the first order.
          </Notice>
        )}

        {state.orders.length > 0 && (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-black/10 text-xs uppercase tracking-wide text-black/50">
                    <th className="py-2 pr-3">Order</th>
                    <th className="py-2 pr-3">Customer</th>
                    <th className="py-2 pr-3">Place</th>
                    <th className="py-2 pr-3">Items</th>
                    <th className="py-2 pr-3 text-right">Total</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2">Invoice</th>
                  </tr>
                </thead>
                <tbody>
                  {state.orders.map((order) => (
                    <tr key={order.orderId} className="border-b border-black/5">
                      <td className="py-2 pr-3">
                        <Link to={`/admin/orders/${order.orderId}`} className="font-semibold hover:text-brand-magenta">
                          {order.orderId}
                        </Link>
                        <p className="text-xs text-black/50">{formatDate(order.createdAt)}</p>
                      </td>
                      <td className="py-2 pr-3">
                        {order.customerName}
                        <p className="text-xs text-black/50">{order.customerPhone}</p>
                      </td>
                      <td className="py-2 pr-3 text-xs">
                        {order.district}, {order.division}
                      </td>
                      <td className="py-2 pr-3">{order.itemCount}</td>
                      <td className="py-2 pr-3 text-right font-semibold">{formatBDT(order.grandTotal)}</td>
                      <td className="py-2 pr-3">
                        <StatusBadge status={order.status} />
                      </td>
                      <td className="py-2 text-xs">{order.invoiceState}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <ul className="divide-y divide-black/5 md:hidden">
              {state.orders.map((order) => (
                <li key={order.orderId} className="py-3">
                  <div className="flex items-center justify-between gap-2">
                    <Link to={`/admin/orders/${order.orderId}`} className="font-semibold">
                      {order.orderId}
                    </Link>
                    <StatusBadge status={order.status} />
                  </div>
                  <p className="mt-1 text-sm">
                    {order.customerName} · {order.customerPhone}
                  </p>
                  <p className="text-xs text-black/55">
                    {order.district} · {order.itemCount} item(s) · {formatBDT(order.grandTotal)}
                  </p>
                </li>
              ))}
            </ul>
          </>
        )}
      </Panel>
    </>
  )
}
