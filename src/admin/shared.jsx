import { Badge, Button } from '../components/ui.jsx'

const STATUS_TONES = {
  New: 'yellow',
  Confirmed: 'soft',
  Processing: 'soft',
  Shipped: 'magenta',
  Delivered: 'green',
  Cancelled: 'red',
}

export function StatusBadge({ status }) {
  return <Badge tone={STATUS_TONES[status] || 'muted'}>{status || 'Unknown'}</Badge>
}

export function AdminHeading({ title, subtitle, actions }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-extrabold sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-black/60">{subtitle}</p>}
      </div>
      {actions}
    </div>
  )
}

export function Panel({ title, description, actions, children, className = '' }) {
  return (
    <section className={`card p-4 sm:p-5 ${className}`}>
      {(title || actions) && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            {title && <h2 className="text-base font-bold">{title}</h2>}
            {description && <p className="mt-0.5 text-xs text-black/55">{description}</p>}
          </div>
          {actions}
        </div>
      )}
      {children}
    </section>
  )
}

export function Field({ id, label, hint, children }) {
  return (
    <div>
      <label htmlFor={id} className="label">
        {label}
      </label>
      {children}
      {hint && <p className="mt-1 text-xs text-black/50">{hint}</p>}
    </div>
  )
}

export function Notice({ tone = 'info', title, children }) {
  const tones = {
    info: 'border-sky-200 bg-sky-50 text-sky-900',
    warn: 'border-amber-200 bg-amber-50 text-amber-900',
    error: 'border-red-200 bg-red-50 text-red-800',
    ok: 'border-emerald-200 bg-emerald-50 text-emerald-900',
  }
  return (
    <div role={tone === 'error' ? 'alert' : undefined} className={`rounded-xl border px-4 py-3 text-sm ${tones[tone]}`}>
      {title && <p className="font-semibold">{title}</p>}
      <div className={title ? 'mt-1' : ''}>{children}</div>
    </div>
  )
}

export function Retry({ onRetry, label = 'Try again' }) {
  return (
    <Button variant="outline" size="sm" onClick={onRetry}>
      {label}
    </Button>
  )
}

export function formatDate(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  return date.toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })
}
