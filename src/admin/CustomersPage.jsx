import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { adminCall } from '../services/admin.js'
import { Button, ErrorState, Spinner } from '../components/ui.jsx'
import { AdminHeading, Notice, Panel, formatDate } from './shared.jsx'

export default function CustomersPage() {
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [state, setState] = useState({ status: 'loading', customers: [], error: '' })

  function load(query = search) {
    setState((current) => ({ ...current, status: 'loading', error: '' }))
    adminCall('listCustomers', { search: query, limit: 300 })
      .then((data) => setState({ status: 'done', customers: data.customers, error: '' }))
      .catch((error) => {
        if (error.code === 'SESSION') return navigate('/admin/login', { replace: true })
        setState({ status: 'error', customers: [], error: error.message })
      })
  }

  useEffect(() => {
    load('')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <>
      <AdminHeading
        title="Customers"
        subtitle="Only the delivery details needed for orders. Keep this data private."
      />
      <Panel>
        <form
          className="mb-4 flex flex-wrap items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            load()
          }}
        >
          <div className="min-w-[200px] flex-1">
            <label htmlFor="customerSearch" className="label">
              Search
            </label>
            <input
              id="customerSearch"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Name, phone or district"
              className="input"
            />
          </div>
          <Button type="submit" variant="secondary">
            Search
          </Button>
        </form>

        {state.status === 'loading' && <Spinner label="Loading customers" />}
        {state.status === 'error' && (
          <ErrorState title="Could not load customers" body={state.error} action={<Button size="sm" onClick={() => load()}>Try again</Button>} />
        )}
        {state.status === 'done' && state.customers.length === 0 && (
          <Notice tone="info" title="No customers yet">
            A customer row is made with the first saved order.
          </Notice>
        )}
        {state.customers.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-black/10 text-xs uppercase tracking-wide text-black/50">
                  <th className="py-2 pr-3">Customer</th>
                  <th className="py-2 pr-3">Phone</th>
                  <th className="py-2 pr-3">Area</th>
                  <th className="py-2 pr-3">Orders</th>
                  <th className="py-2">Last order</th>
                </tr>
              </thead>
              <tbody>
                {state.customers.map((customer) => (
                  <tr key={customer.customerId} className="border-b border-black/5">
                    <td className="py-2 pr-3">
                      {customer.name}
                      {customer.email && <p className="text-xs text-black/50">{customer.email}</p>}
                    </td>
                    <td className="py-2 pr-3">{customer.phone}</td>
                    <td className="py-2 pr-3 text-xs">
                      {customer.district}, {customer.division}
                    </td>
                    <td className="py-2 pr-3">{customer.orderCount}</td>
                    <td className="py-2 text-xs">{formatDate(customer.lastOrderAt)}</td>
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
