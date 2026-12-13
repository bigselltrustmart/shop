import { Link } from 'react-router-dom'
import { deliveryChargeFor, resolveCart } from '../../services/catalog.js'
import { formatBDT, assetUrl } from '../../utils/format.js'
import { useCart } from '../../store/cart.js'
import { Breadcrumbs, Button, Container, EmptyState, LinkButton } from '../../components/ui.jsx'

export default function CartPage() {
  const items = useCart((state) => state.items)
  const updateQuantity = useCart((state) => state.updateQuantity)
  const removeItem = useCart((state) => state.removeItem)
  const clear = useCart((state) => state.clear)

  const { lines, subtotal, issues } = resolveCart(items)
  const deliveryCharge = lines.length ? deliveryChargeFor(subtotal, 'Dhaka') : 0
  const total = subtotal + deliveryCharge

  if (items.length === 0) {
    return (
      <Container>
        <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Cart' }]} />
        <h1 className="mb-5 text-2xl font-extrabold sm:text-3xl">Your cart</h1>
        <EmptyState
          title="Your cart is empty"
          body="Add something from the catalogue. Your cart is saved in this browser, so it is here when you come back."
          action={
            <div className="mt-2 flex gap-2">
              <LinkButton to="/products" size="sm">
                Shop all products
              </LinkButton>
              <LinkButton to="/categories" size="sm" variant="secondary">
                Browse categories
              </LinkButton>
            </div>
          }
        />
      </Container>
    )
  }

  return (
    <Container>
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Cart' }]} />
      <div className="mb-5 flex flex-wrap items-end justify-between gap-2">
        <h1 className="text-2xl font-extrabold sm:text-3xl">Your cart</h1>
        <button type="button" onClick={clear} className="text-sm text-black/50 underline hover:text-brand-magenta">
          Clear cart
        </button>
      </div>

      {issues.length > 0 && (
        <div role="alert" className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-semibold">Some items need your attention</p>
          <ul className="mt-1 list-disc pl-5">
            {issues.map((issue, index) => (
              <li key={`${issue.productId}-${index}`}>{issue.message}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <div className="space-y-3">
          {lines.map(({ key, product, variant, quantity, unitPrice, lineTotal }) => (
            <article key={key} className="card flex gap-3 p-3">
              <Link
                to={`/product/${product.slug}`}
                className="h-24 w-24 shrink-0 overflow-hidden rounded-lg bg-brand-yellowLight"
              >
                <img src={assetUrl(product.images[0])} alt={product.name} className="h-full w-full object-cover" />
              </Link>
              <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link to={`/product/${product.slug}`} className="line-clamp-2 text-sm font-semibold hover:text-brand-magenta">
                      {product.name}
                    </Link>
                    {variant && <p className="mt-0.5 text-xs text-black/50">Option: {variant.label}</p>}
                    <p className="mt-0.5 text-xs text-black/50">{formatBDT(unitPrice)} each</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeItem(key)}
                    className="shrink-0 rounded px-1 text-sm text-black/40 hover:text-brand-magenta"
                    aria-label={`Remove ${product.name} from cart`}
                  >
                    Remove
                  </button>
                </div>
                <div className="mt-auto flex items-center justify-between pt-2">
                  <div className="inline-flex h-9 items-center rounded-lg border border-black/15">
                    <button
                      type="button"
                      onClick={() => updateQuantity(key, quantity - 1)}
                      className="grid h-full w-9 place-items-center text-lg"
                      aria-label={`Decrease quantity of ${product.name}`}
                    >
                      −
                    </button>
                    <span className="w-8 text-center text-sm font-semibold">{quantity}</span>
                    <button
                      type="button"
                      onClick={() => updateQuantity(key, quantity + 1)}
                      disabled={quantity >= 99}
                      className="grid h-full w-9 place-items-center text-lg disabled:opacity-30"
                      aria-label={`Increase quantity of ${product.name}`}
                    >
                      +
                    </button>
                  </div>
                  <p className="font-semibold">{formatBDT(lineTotal)}</p>
                </div>
              </div>
            </article>
          ))}
        </div>

        <aside className="card h-fit p-4 lg:sticky lg:top-28">
          <h2 className="text-base font-bold">Order summary</h2>
          <dl className="mt-3 space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-black/60">Subtotal ({lines.length} items)</dt>
              <dd className="font-medium">{formatBDT(subtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-black/60">Delivery (estimate)</dt>
              <dd className="font-medium">{deliveryCharge === 0 ? 'Free' : formatBDT(deliveryCharge)}</dd>
            </div>
            <div className="flex justify-between border-t border-black/10 pt-2 text-base">
              <dt className="font-bold">Total</dt>
              <dd className="font-bold text-brand-magenta">{formatBDT(total)}</dd>
            </div>
          </dl>
          <p className="mt-2 text-xs text-black/50">
            Delivery charge is set at checkout from your division. Final prices are checked again when the order is placed.
          </p>
          <LinkButton to="/checkout" size="lg" className="mt-4 w-full">
            Continue to checkout
          </LinkButton>
          <Button variant="ghost" size="sm" onClick={() => window.history.back()} className="mt-2 w-full">
            Keep shopping
          </Button>
        </aside>
      </div>
    </Container>
  )
}
