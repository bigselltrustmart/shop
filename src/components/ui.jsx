import { Link } from 'react-router-dom'
import { formatBDT, discountPercent, assetUrl } from '../utils/format.js'

export function Container({ className = '', children }) {
  return <div className={`page-wrap ${className}`}>{children}</div>
}

const buttonStyles = {
  primary:
    'bg-brand-magenta text-white hover:bg-[#b80f67] active:bg-[#a00d5a] disabled:bg-black/15 disabled:text-black/40',
  secondary:
    'bg-brand-yellow text-brand-ink hover:bg-[#f5cc1d] active:bg-[#e8c018] disabled:bg-black/10 disabled:text-black/40',
  outline:
    'border border-brand-magenta text-brand-magenta bg-white hover:bg-brand-magentaLight disabled:border-black/15 disabled:text-black/40',
  ghost: 'text-brand-ink hover:bg-black/5 disabled:text-black/30',
}

const buttonSizes = {
  sm: 'h-9 px-3 text-sm gap-1.5',
  md: 'h-11 px-5 text-sm gap-2',
  lg: 'h-12 px-6 text-base gap-2',
}

export function buttonClass(variant = 'primary', size = 'md', className = '') {
  return `inline-flex items-center justify-center rounded-lg font-semibold transition-colors disabled:cursor-not-allowed ${buttonStyles[variant]} ${buttonSizes[size]} ${className}`
}

export function Button({ variant = 'primary', size = 'md', className = '', children, ...props }) {
  return (
    <button className={buttonClass(variant, size, className)} {...props}>
      {children}
    </button>
  )
}

export function LinkButton({ to, variant = 'primary', size = 'md', className = '', children, ...props }) {
  return (
    <Link to={to} className={buttonClass(variant, size, className)} {...props}>
      {children}
    </Link>
  )
}

export function Badge({ children, tone = 'magenta', className = '' }) {
  const tones = {
    magenta: 'bg-brand-magenta text-white',
    yellow: 'bg-brand-yellow text-brand-ink',
    soft: 'bg-brand-magentaLight text-brand-magenta',
    muted: 'bg-black/5 text-black/60',
    green: 'bg-emerald-100 text-emerald-800',
    red: 'bg-red-100 text-red-700',
  }
  return (
    <span
      className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold ${tones[tone]} ${className}`}
    >
      {children}
    </span>
  )
}

export function Price({ product, variant = null, size = 'md' }) {
  const base = product.salePrice ?? product.price
  const current = base + (variant?.priceDelta || 0)
  const regular = product.price + (variant?.priceDelta || 0)
  const off = discountPercent(regular, current)
  const sizes = { sm: 'text-base', md: 'text-lg', lg: 'text-2xl' }
  return (
    <div className="flex flex-wrap items-baseline gap-2">
      <span className={`font-bold text-brand-magenta ${sizes[size]}`}>{formatBDT(current)}</span>
      {off > 0 && (
        <>
          <span className="text-sm text-black/40 line-through">{formatBDT(regular)}</span>
          <span className="text-xs font-semibold text-emerald-700">-{off}%</span>
        </>
      )}
    </div>
  )
}

export function Spinner({ label = 'Loading' }) {
  return (
    <div className="flex items-center justify-center gap-3 py-16 text-sm text-black/60" role="status">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-brand-magenta border-t-transparent" />
      {label}
    </div>
  )
}

export function EmptyState({ title, body, action }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-black/15 px-6 py-14 text-center">
      <div className="grid h-12 w-12 place-items-center rounded-full bg-brand-yellowLight text-2xl" aria-hidden="true">
        🛍
      </div>
      <h3 className="text-base font-semibold">{title}</h3>
      {body && <p className="max-w-md text-sm text-black/60">{body}</p>}
      {action}
    </div>
  )
}

export function ErrorState({ title = 'Something went wrong', body, action }) {
  return (
    <div className="rounded-xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-800">
      <p className="font-semibold">{title}</p>
      {body && <p className="mt-1">{body}</p>}
      {action}
    </div>
  )
}

export function SectionHeading({ title, subtitle, action }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
      <div>
        <h2 className="text-xl font-bold sm:text-2xl">{title}</h2>
        {subtitle && <p className="mt-1 text-sm text-black/60">{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}

export function Breadcrumbs({ items }) {
  return (
    <nav aria-label="Breadcrumb" className="py-3 text-sm text-black/60">
      <ol className="flex flex-wrap items-center gap-1.5">
        {items.map((item, index) => (
          <li key={`${item.label}-${index}`} className="flex items-center gap-1.5">
            {index > 0 && <span aria-hidden="true">/</span>}
            {item.to ? (
              <Link to={item.to} className="hover:text-brand-magenta hover:underline">
                {item.label}
              </Link>
            ) : (
              <span className="text-brand-ink">{item.label}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  )
}

export function ProductImage({ product, className = '', eager = false }) {
  const src = assetUrl(product.images[0])
  return (
    <img
      src={src}
      alt={product.name}
      loading={eager ? 'eager' : 'lazy'}
      className={`h-full w-full object-cover ${className}`}
    />
  )
}
