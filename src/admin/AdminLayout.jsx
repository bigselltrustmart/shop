import { useState } from 'react'
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { adminLogout, getAdminSession, isAdminServiceConfigured } from '../services/admin.js'
import { isContentConnected } from '../services/content.js'

const NAV = [
  { to: '/admin/dashboard', label: 'Dashboard' },
  { to: '/admin/orders', label: 'Orders' },
  { to: '/admin/invoices', label: 'Invoices' },
  { to: '/admin/customers', label: 'Customers' },
  { to: '/admin/products', label: 'Products' },
  { to: '/admin/images', label: 'Images' },
  { to: '/admin/categories', label: 'Categories' },
  { to: '/admin/settings', label: 'Settings' },
]

export default function AdminLayout() {
  const location = useLocation()
  const navigate = useNavigate()
  const session = getAdminSession()
  const [signingOut, setSigningOut] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)

  if (location.pathname === '/admin/login') {
    return <Outlet />
  }
  if (!session) {
    return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />
  }

  async function signOut() {
    setSigningOut(true)
    await adminLogout()
    setSigningOut(false)
    navigate('/admin/login', { replace: true })
  }

  return (
    <div className="min-h-[70vh] bg-[#f7f5ef]">
      <div className="border-b-4 border-brand-yellow bg-brand-ink text-white">
        <div className="page-wrap flex flex-wrap items-center justify-between gap-3 py-3">
          <div className="flex items-center gap-3">
            <Link to="/" className="text-lg font-extrabold">
              BigSell <span className="text-brand-yellow">Admin</span>
            </Link>
            <span className="hidden rounded-full bg-white/10 px-2 py-0.5 text-xs sm:inline">
              {session.admin === 'owner' ? 'Owner' : session.admin}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span
              className={`hidden items-center gap-1.5 rounded-full px-2.5 py-1 text-xs sm:inline-flex ${
                isContentConnected() ? 'bg-emerald-400/20 text-emerald-100' : 'bg-white/10 text-white/70'
              }`}
              title="The local content server is used for products and images."
            >
              <span className={`h-2 w-2 rounded-full ${isContentConnected() ? 'bg-emerald-300' : 'bg-white/40'}`} />
              {isContentConnected() ? 'Content server connected' : 'Content server off'}
            </span>
            <Link to="/" className="rounded-lg px-3 py-1.5 text-sm text-white/80 hover:bg-white/10">
              View shop
            </Link>
            <button
              type="button"
              onClick={signOut}
              disabled={signingOut}
              className="rounded-lg bg-white/10 px-3 py-1.5 text-sm font-semibold hover:bg-white/20 disabled:opacity-50"
            >
              {signingOut ? 'Signing out…' : 'Sign out'}
            </button>
          </div>
        </div>
      </div>

      {!isAdminServiceConfigured && (
        <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-sm text-amber-900">
          VITE_ORDER_ENDPOINT is not set. Order data cannot load until the Apps Script service is connected.
        </div>
      )}

      <div className="page-wrap grid gap-5 py-5 md:grid-cols-[210px_1fr]">
        <nav aria-label="Admin" className="md:sticky md:top-4 md:h-fit">
          <button
            type="button"
            className="mb-2 w-full rounded-lg border border-black/10 bg-white px-3 py-2 text-left text-sm font-semibold md:hidden"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? 'Hide menu' : 'Admin menu'}
          </button>
          <ul className={`space-y-1 ${menuOpen ? 'block' : 'hidden'} md:block`}>
            {NAV.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  onClick={() => setMenuOpen(false)}
                  className={({ isActive }) =>
                    `block rounded-lg px-3 py-2 text-sm font-semibold ${
                      isActive ? 'bg-brand-magenta text-white' : 'bg-white text-brand-ink hover:bg-brand-yellowLight'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="min-w-0">
          <Outlet />
        </div>
      </div>
    </div>
  )
}
