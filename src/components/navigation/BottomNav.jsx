import { NavLink } from 'react-router-dom'
import { useCartCount } from '../../store/cart.js'

const items = [
  {
    label: 'Home',
    to: '/',
    icon: 'M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  },
  {
    label: 'Categories',
    to: '/categories',
    icon: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  },
  {
    label: 'Orders',
    to: '/track-order',
    icon: 'M4 4h13l3 3v13H4zM8 10h8M8 14h5',
  },
  {
    label: 'Cart',
    to: '/cart',
    icon: 'M3 4h2l2.2 11.2a2 2 0 0 0 2 1.6h8.1a2 2 0 0 0 2-1.6L21 8H6',
  },
]

export default function BottomNav() {
  const cartCount = useCartCount()

  return (
    <nav
      aria-label="Quick links"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-black/10 bg-white pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <div className="grid grid-cols-4">
        {items.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            className={({ isActive }) =>
              `relative flex flex-col items-center gap-1 py-2 text-[11px] font-medium ${
                isActive ? 'text-brand-magenta' : 'text-brand-ink/60'
              }`
            }
          >
            <span className="relative">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d={item.icon} stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
              </svg>
              {item.label === 'Cart' && cartCount > 0 && (
                <span className="absolute -right-2 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-brand-magenta px-1 text-[10px] font-bold text-white">
                  {cartCount}
                </span>
              )}
            </span>
            {item.label}
          </NavLink>
        ))}
      </div>
    </nav>
  )
}
