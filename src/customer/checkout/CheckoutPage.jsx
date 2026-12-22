import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { deliveryChargeFor, divisions, resolveCart, settings } from '../../services/catalog.js'
import { createIdempotencyKey, isOrderServiceConfigured, submitOrder } from '../../services/orders.js'
import { formatBDT } from '../../utils/format.js'
import { useCart } from '../../store/cart.js'
import { ORDER_SERVICE_MESSAGE } from '../../constants/index.js'
import { Breadcrumbs, Button, Container, EmptyState, LinkButton } from '../../components/ui.jsx'

const EMPTY_FORM = {
  name: '',
  phone: '',
  email: '',
  division: '',
  district: '',
  address: '',
  note: '',
}

function validate(form) {
  const errors = {}
  if (form.name.trim().length < 3) errors.name = 'Enter your full name (at least 3 letters).'
  if (!/^01[3-9]\d{8}$/.test(form.phone.trim())) errors.phone = 'Enter an 11-digit mobile number, for example 01712345678.'
  if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
    errors.email = 'Enter a valid email address or leave it empty.'
  }
  if (!form.division) errors.division = 'Select your division.'
  if (form.district.trim().length < 2) errors.district = 'Enter your district.'
  if (form.address.trim().length < 10) errors.address = 'Enter your full address: house, road, area.'
  return errors
}

export default function CheckoutPage() {
  const items = useCart((state) => state.items)
  const clear = useCart((state) => state.clear)
  const navigate = useNavigate()

  const [form, setForm] = useState(EMPTY_FORM)
  const [errors, setErrors] = useState({})
  const [submitError, setSubmitError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const idempotencyKey = useRef(createIdempotencyKey())
  const summaryRef = useRef(null)

  const { lines, subtotal, issues } = resolveCart(items)
  const deliveryCharge = deliveryChargeFor(subtotal, form.division)
  const total = subtotal + deliveryCharge

  useEffect(() => {
    if (!isOrderServiceConfigured) return
    // Keep the same key for the same cart, so a retry cannot create a second order.
    const fingerprint = items
      .map((item) => `${item.productId}:${item.variantId || ''}:${item.quantity}`)
      .sort()
      .join('|')
    const stored = sessionStorage.getItem('trustmart-checkout')
    try {
      const parsed = stored ? JSON.parse(stored) : null
      if (parsed && parsed.fingerprint === fingerprint) {
        idempotencyKey.current = parsed.key
      } else {
        sessionStorage.setItem('trustmart-checkout', JSON.stringify({ fingerprint, key: idempotencyKey.current }))
      }
    } catch {
      sessionStorage.setItem('trustmart-checkout', JSON.stringify({ fingerprint, key: idempotencyKey.current }))
    }
  }, [items])

  const fieldErrors = useMemo(() => Object.values(errors).filter(Boolean).length, [errors])

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }))
    setErrors((current) => ({ ...current, [field]: undefined }))
  }

  async function onSubmit(event) {
    event.preventDefault()
    setSubmitError('')
    const found = validate(form)
    setErrors(found)
    if (Object.keys(found).length > 0) {
      const first = document.querySelector('[aria-invalid="true"]')
      first?.focus()
      return
    }
    if (lines.length === 0) {
      setSubmitError('Your cart has no available items. Please review the cart.')
      return
    }
    if (issues.length > 0) {
      setSubmitError('Remove or fix the items marked in your cart before you place the order.')
      return
    }
    setSubmitting(true)
    try {
      const result = await submitOrder({
        customer: {
          name: form.name.trim(),
          phone: form.phone.trim(),
          email: form.email.trim() || null,
          division: form.division,
          district: form.district.trim(),
          address: form.address.trim(),
        },
        note: form.note.trim(),
        items: lines.map((line) => ({
          productId: line.product.id,
          variantId: line.variant?.id || null,
          quantity: line.quantity,
        })),
        idempotencyKey: idempotencyKey.current,
      })

      sessionStorage.removeItem('trustmart-checkout')
      clear()
      navigate(`/order-success/${encodeURIComponent(result.orderId)}`, {
        state: {
          orderId: result.orderId,
          invoiceNo: result.invoiceNo,
          invoiceUrl: result.invoiceUrl || null,
          totals: result.totals || { subtotal, deliveryCharge, total },
          customer: { name: form.name.trim(), phone: form.phone.trim(), address: form.address.trim(), district: form.district.trim(), division: form.division },
          items: lines.map((line) => ({
            name: line.product.name,
            option: line.variant?.label || null,
            quantity: line.quantity,
            lineTotal: line.lineTotal,
          })),
        },
      })
    } catch (error) {
      if (error.code === 'ORDER_SERVICE_NOT_CONFIGURED') {
        setSubmitError(ORDER_SERVICE_MESSAGE)
      } else {
        setSubmitError(error.message || 'We could not place the order. Please try again.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  if (items.length === 0) {
    return (
      <Container>
        <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Cart', to: '/cart' }, { label: 'Checkout' }]} />
        <h1 className="mb-5 text-2xl font-extrabold sm:text-3xl">Checkout</h1>
        <EmptyState
          title="There is nothing to check out"
          body="Your cart is empty. Add a product first."
          action={<LinkButton to="/products" size="sm">Shop products</LinkButton>}
        />
      </Container>
    )
  }

  return (
    <Container>
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Cart', to: '/cart' }, { label: 'Checkout' }]} />
      <h1 className="mb-1 text-2xl font-extrabold sm:text-3xl">Checkout</h1>
      <p className="mb-5 text-sm text-black/60">Cash on Delivery only. No online payment is taken.</p>

      <div className="grid gap-5 lg:grid-cols-[1fr_380px]">
        <form onSubmit={onSubmit} noValidate className="space-y-4">
          <section className="card p-4 sm:p-5">
            <h2 className="text-base font-bold">Delivery details</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field
                id="name"
                label="Full name"
                value={form.name}
                onChange={(value) => update('name', value)}
                error={errors.name}
                autoComplete="name"
                required
              />
              <Field
                id="phone"
                label="Mobile number"
                value={form.phone}
                onChange={(value) => update('phone', value)}
                error={errors.phone}
                inputMode="tel"
                placeholder="01XXXXXXXXX"
                autoComplete="tel"
                required
              />
              <Field
                id="email"
                label="Email (optional)"
                type="email"
                value={form.email}
                onChange={(value) => update('email', value)}
                error={errors.email}
                autoComplete="email"
              />
              <div>
                <label htmlFor="division" className="label">
                  Division <span className="text-brand-magenta">*</span>
                </label>
                <select
                  id="division"
                  value={form.division}
                  onChange={(event) => update('division', event.target.value)}
                  aria-invalid={errors.division ? 'true' : 'false'}
                  aria-describedby={errors.division ? 'division-error' : undefined}
                  className={`input ${errors.division ? 'input-error' : ''}`}
                >
                  <option value="">Select division</option>
                  {divisions.map((division) => (
                    <option key={division} value={division}>
                      {division}
                    </option>
                  ))}
                </select>
                {errors.division && (
                  <p id="division-error" className="mt-1 text-xs text-red-600">
                    {errors.division}
                  </p>
                )}
              </div>
              <Field
                id="district"
                label="District"
                value={form.district}
                onChange={(value) => update('district', value)}
                error={errors.district}
                autoComplete="address-level2"
                required
              />
              <div className="sm:col-span-2">
                <label htmlFor="address" className="label">
                  Full address <span className="text-brand-magenta">*</span>
                </label>
                <textarea
                  id="address"
                  rows={3}
                  value={form.address}
                  onChange={(event) => update('address', event.target.value)}
                  aria-invalid={errors.address ? 'true' : 'false'}
                  aria-describedby={errors.address ? 'address-error' : 'address-hint'}
                  className={`input ${errors.address ? 'input-error' : ''}`}
                  placeholder="House, road, area, landmark"
                  autoComplete="street-address"
                />
                {errors.address ? (
                  <p id="address-error" className="mt-1 text-xs text-red-600">
                    {errors.address}
                  </p>
                ) : (
                  <p id="address-hint" className="mt-1 text-xs text-black/50">
                    Write the address where the parcel should arrive.
                  </p>
                )}
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="note" className="label">
                  Note for delivery (optional)
                </label>
                <textarea
                  id="note"
                  rows={2}
                  maxLength={300}
                  value={form.note}
                  onChange={(event) => update('note', event.target.value)}
                  className="input"
                  placeholder="Call before you come, or a landmark"
                />
              </div>
            </div>
          </section>

          <section className="card p-4 sm:p-5">
            <h2 className="text-base font-bold">Payment method</h2>
            <div className="mt-3 flex items-start gap-3 rounded-lg border-2 border-brand-magenta bg-brand-magentaLight p-3">
              <span className="mt-0.5 grid h-5 w-5 place-items-center rounded-full border-2 border-brand-magenta">
                <span className="h-2.5 w-2.5 rounded-full bg-brand-magenta" />
              </span>
              <div>
                <p className="text-sm font-semibold">Cash on Delivery</p>
                <p className="text-xs text-brand-ink/70">
                  Pay the delivery person in cash when the parcel arrives. We do not take money online.
                </p>
              </div>
            </div>
          </section>

          {!isOrderServiceConfigured && (
            <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              <p className="font-semibold">Order service not connected</p>
              <p className="mt-1">{ORDER_SERVICE_MESSAGE} An order cannot be saved until it is set.</p>
            </div>
          )}

          {submitError && (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
              <p className="font-semibold">Order not placed</p>
              <p className="mt-1">{submitError}</p>
            </div>
          )}

          {fieldErrors > 0 && (
            <p className="text-sm text-red-600" role="alert">
              Check the {fieldErrors} field{fieldErrors > 1 ? 's' : ''} marked below.
            </p>
          )}

          <Button type="submit" size="lg" disabled={submitting || !isOrderServiceConfigured} className="w-full">
            {submitting ? 'Placing order…' : `Place COD order · ${formatBDT(total)}`}
          </Button>
          <p className="text-center text-xs text-black/50">
            By placing the order you agree to our{' '}
            <Link to="/policies/terms" className="underline">
              terms
            </Link>{' '}
            and{' '}
            <Link to="/policies/returns" className="underline">
              return policy
            </Link>
            .
          </p>
        </form>

        <aside ref={summaryRef} className="card h-fit p-4 lg:sticky lg:top-28">
          <h2 className="text-base font-bold">Order summary</h2>
          <ul className="mt-3 divide-y divide-black/5">
            {lines.map((line) => (
              <li key={line.key} className="flex justify-between gap-3 py-2 text-sm">
                <span className="min-w-0">
                  <span className="line-clamp-2">{line.product.name}</span>
                  {line.variant && <span className="block text-xs text-black/50">{line.variant.label}</span>}
                  <span className="text-xs text-black/50">Qty {line.quantity}</span>
                </span>
                <span className="whitespace-nowrap font-medium">{formatBDT(line.lineTotal)}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-3 space-y-2 border-t border-black/10 pt-3 text-sm">
            <div className="flex justify-between">
              <dt className="text-black/60">Subtotal</dt>
              <dd>{formatBDT(subtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-black/60">Delivery{form.division ? ` (${form.division})` : ''}</dt>
              <dd>{deliveryCharge === 0 ? 'Free' : formatBDT(deliveryCharge)}</dd>
            </div>
            <div className="flex justify-between text-base">
              <dt className="font-bold">Total to pay</dt>
              <dd className="font-bold text-brand-magenta">{formatBDT(total)}</dd>
            </div>
          </dl>
          <p className="mt-2 text-xs text-black/50">
            Delivery is free for orders of {formatBDT(settings.delivery.freeOver)} or more. The server recalculates prices and totals before it saves the order.
          </p>
          <Link to="/cart" className="link-muted mt-3 inline-block">
            Edit cart
          </Link>
        </aside>
      </div>
    </Container>
  )
}

function Field({ id, label, value, onChange, error, type = 'text', required, ...props }) {
  return (
    <div>
      <label htmlFor={id} className="label">
        {label} {required && <span className="text-brand-magenta">*</span>}
      </label>
      <input
        id={id}
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={error ? 'true' : 'false'}
        aria-describedby={error ? `${id}-error` : undefined}
        className={`input ${error ? 'input-error' : ''}`}
        {...props}
      />
      {error && (
        <p id={`${id}-error`} className="mt-1 text-xs text-red-600">
          {error}
        </p>
      )}
    </div>
  )
}
