import { useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { adminLogin, getAdminSession, isAdminServiceConfigured } from '../services/admin.js'
import { Button } from '../components/ui.jsx'
import { Notice } from './shared.jsx'

export default function AdminLoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (getAdminSession()) return <Navigate to="/admin/dashboard" replace />

  async function onSubmit(event) {
    event.preventDefault()
    setError('')
    if (!password) {
      setError('Enter the admin password.')
      return
    }
    setBusy(true)
    try {
      await adminLogin(password)
      navigate(location.state?.from || '/admin/dashboard', { replace: true })
    } catch (err) {
      setError(err.message || 'Sign in failed.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid min-h-[75vh] place-items-center bg-[#f7f5ef] px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-4 text-center">
          <p className="text-sm font-semibold uppercase tracking-wide text-brand-magenta">BigSell TrustMart</p>
          <h1 className="mt-1 text-2xl font-extrabold">Admin sign in</h1>
          <p className="mt-1 text-sm text-black/60">Orders, invoices and customers stay behind this password.</p>
        </div>

        <form onSubmit={onSubmit} noValidate className="card p-5">
          <label htmlFor="adminPassword" className="label">
            Admin password
          </label>
          <input
            id="adminPassword"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className={`input ${error ? 'input-error' : ''}`}
            aria-invalid={error ? 'true' : 'false'}
            aria-describedby={error ? 'admin-error' : undefined}
          />
          {error && (
            <p id="admin-error" className="mt-2 text-sm text-red-600">
              {error}
            </p>
          )}
          <Button type="submit" disabled={busy || !isAdminServiceConfigured} className="mt-4 w-full">
            {busy ? 'Signing in…' : 'Sign in'}
          </Button>
          {!isAdminServiceConfigured && (
            <div className="mt-3">
              <Notice tone="warn" title="Order service not connected">
                Set VITE_ORDER_ENDPOINT to the Apps Script Web App URL, then reload.
              </Notice>
            </div>
          )}
          <p className="mt-4 text-center text-xs text-black/50">
            The password is checked by Google Apps Script. The password hash never reaches this page.
          </p>
        </form>

        <p className="mt-4 text-center text-sm">
          <a href="/shop/" className="link-muted">
            Back to the shop
          </a>
        </p>
      </div>
    </div>
  )
}
