import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { NAV_LINKS } from '../../constants/index.js'
import { categories, settings } from '../../services/catalog.js'
import { useCartCount } from '../../store/cart.js'
import { assetUrl } from '../../utils/format.js'

function SearchForm({ onDone }) {
  const [value, setValue] = useState('')
  const navigate = useNavigate()

  function onSubmit(event) {
    event.preventDefault()
    const q = value.trim()
    if (!q) return
    navigate(`/search?q=${encodeURIComponent(q)}`)
    onDone?.()
  }

  return (
    <form onSubmit={onSubmit} role="search" className="flex w-full items-stretch">
      <label htmlFor="site-search" className="sr-only">
        Search products
      </label>
      <input
        id="site-search"
        type="search"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder="Search products, brands or SKU"
        className="h-10 w-full rounded-l-lg border-0 bg-white px-3 text-sm text-brand-ink placeholder:text-black/40 focus:outline-none focus:ring-2 focus:ring-brand-magenta/40"
      />
      <button
        type="submit"
        className="h-10 rounded-r-lg bg-brand-magenta px-4 text-sm font-semibold text-white hover:bg-[#b80f67]"
      >
        Search
      </button>
    </form>
  )
}

export default function Header() {
  const cartCount = useCartCount()
  const [menuOpen, setMenuOpen] = useState(false)
  const { pathname } = useLocation()
  const closeRef = useRef(null)

  useEffect(() => {
    setMenuOpen(false)
  }, [pathname])

  useEffect(() => {
    function onKey(event) {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    if (menuOpen) {
      document.addEventListener('keydown', onKey)
      closeRef.current?.focus()
      document.body.style.overflow = 'hidden'
    }
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [menuOpen])

  return (
    <header className="sticky top-0 z-40 shadow-card">
      <div className="bg-brand-magenta text-white">
        <div className="page-wrap flex h-8 items-center justify-between text-[11px] sm:text-xs">
          <p>Cash on Delivery all over Bangladesh</p>
          <a href={`tel:${settings.store.phone.replace(/\s/g, '')}`} className="hidden hover:underline sm:block">
            Helpline {settings.store.phone}
          </a>
        </div>
      </div>

      <div className="bg-brand-yellow">
        <div className="page-wrap flex items-center gap-3 py-2.5 sm:gap-5">
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-lg hover:bg-black/10 md:hidden"
            aria-label="Open menu"
            aria-expanded={menuOpen}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M3 6h18M3 12h18M3 18h18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>

          <Link to="/" className="shrink-0" aria-label="BigSell TrustMart home">
            <img
              src={assetUrl('logo.svg')}
              alt="BigSell TrustMart"
              width="44"
              height="44"
              className="h-12 w-12 sm:h-14 sm:w-14"
            />
          </Link>

          <div className="hidden flex-1 md:block">
            <SearchForm />
          </div>

          <Link
            to="/cart"
            className="relative ml-auto flex h-10 items-center gap-2 rounded-lg bg-white/70 px-3 text-sm font-semibold text-brand-ink hover:bg-white"
            aria-label={`Cart, ${cartCount} items`}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M3 4h2l2.2 11.2a2 2 0 0 0 2 1.6h8.1a2 2 0 0 0 2-1.6L21 8H6"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="9.5" cy="20" r="1.4" fill="currentColor" />
              <circle cx="17.5" cy="20" r="1.4" fill="currentColor" />
            </svg>
            <span className="hidden sm:inline">Cart</span>
            {cartCount > 0 && (
              <span className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-brand-magenta px-1 text-[11px] font-bold text-white">
                {cartCount}
              </span>
            )}
          </Link>
        </div>
        <div className="page-wrap pb-2.5 md:hidden">
          <SearchForm />
        </div>
      </div>

      <nav aria-label="Main" className="border-b border-black/10 bg-white">
        <div className="page-wrap hidden items-center gap-1 overflow-x-auto md:flex">
          {NAV_LINKS.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              className={({ isActive }) =>
                `border-b-2 px-3 py-3 text-sm font-medium transition-colors ${
                  isActive
                    ? 'border-brand-magenta text-brand-magenta'
                    : 'border-transparent text-brand-ink/80 hover:border-brand-yellow'
                }`
              }
            >
              {link.label}
            </NavLink>
          ))}
          <div className="ml-auto flex items-center gap-2 py-2">
            {categories.slice(0, 3).map((category) => (
              <Link
                key={category.id}
                to={`/category/${category.slug}`}
                className="rounded-full bg-brand-yellowLight px-3 py-1 text-xs font-medium text-brand-ink/80 hover:bg-brand-yellow"
              >
                {category.name}
              </Link>
            ))}
          </div>
        </div>
      </nav>

      {menuOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div
            className="absolute inset-0 bg-black/50"
            onClick={() => setMenuOpen(false)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
            className="absolute left-0 top-0 h-full w-[85%] max-w-xs overflow-y-auto bg-white p-4 shadow-lift"
          >
            <div className="mb-4 flex items-center justify-between">
              <Link to="/" aria-label="BigSell TrustMart home">
                <img
                  src={assetUrl('logo.svg')}
                  alt="BigSell TrustMart"
                  width="44"
                  height="44"
                  className="h-12 w-12"
                />
              </Link>
              <button
                ref={closeRef}
                type="button"
                onClick={() => setMenuOpen(false)}
                className="grid h-9 w-9 place-items-center rounded-lg hover:bg-black/5"
                aria-label="Close menu"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
              </button>
            </div>
            <nav aria-label="Mobile" className="flex flex-col">
              {NAV_LINKS.map((link) => (
                <Link
                  key={link.to}
                  to={link.to}
                  className="rounded-lg px-2 py-3 text-sm font-medium hover:bg-brand-yellowLight"
                >
                  {link.label}
                </Link>
              ))}
            </nav>
            <p className="mt-4 px-2 text-xs font-semibold uppercase tracking-wide text-black/40">Categories</p>
            <nav aria-label="Categories" className="mt-1 flex flex-col">
              {categories.map((category) => (
                <Link
                  key={category.id}
                  to={`/category/${category.slug}`}
                  className="rounded-lg px-2 py-2.5 text-sm hover:bg-brand-magentaLight hover:text-brand-magenta"
                >
                  {category.name}
                </Link>
              ))}
            </nav>
          </div>
        </div>
      )}
    </header>
  )
}
