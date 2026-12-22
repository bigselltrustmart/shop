import { Link } from 'react-router-dom'
import { categories, settings } from '../../services/catalog.js'
import { assetUrl } from '../../utils/format.js'

export default function Footer() {
  const year = new Date().getFullYear()

  return (
    <footer className="mt-10 border-t border-black/10 bg-brand-yellowLight">
      <div className="page-wrap grid gap-8 py-10 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <img
            src={assetUrl('logo.svg')}
            alt="BigSell TrustMart"
            width="44"
            height="44"
            className="h-16 w-16"
          />
          <p className="mt-3 text-sm text-brand-ink/70">{settings.store.tagline}</p>
          <p className="mt-3 text-sm text-brand-ink/70">{settings.store.address}</p>
        </div>

        <div>
          <h2 className="text-sm font-bold uppercase tracking-wide">Shop</h2>
          <ul className="mt-3 space-y-2 text-sm">
            <li>
              <Link to="/products" className="link-muted">
                All Products
              </Link>
            </li>
            {categories.map((category) => (
              <li key={category.id}>
                <Link to={`/category/${category.slug}`} className="link-muted">
                  {category.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h2 className="text-sm font-bold uppercase tracking-wide">Help</h2>
          <ul className="mt-3 space-y-2 text-sm">
            <li>
              <Link to="/track-order" className="link-muted">
                Track Order
              </Link>
            </li>
            <li>
              <Link to="/policies/shipping" className="link-muted">
                Shipping
              </Link>
            </li>
            <li>
              <Link to="/policies/returns" className="link-muted">
                Return & Refund
              </Link>
            </li>
            <li>
              <Link to="/policies/faq" className="link-muted">
                FAQ
              </Link>
            </li>
            <li>
              <Link to="/contact" className="link-muted">
                Contact
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h2 className="text-sm font-bold uppercase tracking-wide">Company</h2>
          <ul className="mt-3 space-y-2 text-sm">
            <li>
              <Link to="/about" className="link-muted">
                About Us
              </Link>
            </li>
            <li>
              <Link to="/policies/privacy" className="link-muted">
                Privacy Policy
              </Link>
            </li>
            <li>
              <Link to="/policies/terms" className="link-muted">
                Terms & Conditions
              </Link>
            </li>
          </ul>
          <p className="mt-4 text-sm text-brand-ink/70">
            <a href={`tel:${settings.store.phone.replace(/\s/g, '')}`} className="link-muted">
              {settings.store.phone}
            </a>
            <br />
            <a href={`mailto:${settings.store.email}`} className="link-muted">
              {settings.store.email}
            </a>
          </p>
        </div>
      </div>

      <div className="border-t border-brand-yellow">
        <div className="page-wrap flex flex-wrap items-center justify-between gap-2 py-4 text-xs text-brand-ink/60">
          <p>© {year} BigSell TrustMart. All rights reserved.</p>
          <p>Cash on Delivery only · No online payment</p>
        </div>
      </div>
    </footer>
  )
}
