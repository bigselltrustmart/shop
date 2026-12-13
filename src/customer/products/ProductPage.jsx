import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  getCategoryById,
  getProductBySlug,
  getRelated,
  isVariantAvailable,
  regularPrice,
  basePrice,
  settings,
} from '../../services/catalog.js'
import { formatBDT, discountPercent } from '../../utils/format.js'
import ProductGallery from '../../components/product-gallery/ProductGallery.jsx'
import ProductCard from '../../components/product-card/ProductCard.jsx'
import { Badge, Breadcrumbs, Button, Container, SectionHeading } from '../../components/ui.jsx'
import { useCart } from '../../store/cart.js'
import { NotFoundPage } from '../content/ContentPages.jsx'

export default function ProductPage() {
  const { slug } = useParams()
  const product = getProductBySlug(slug)
  const addItem = useCart((state) => state.addItem)
  const navigate = useNavigate()

  const initialVariant = useMemo(() => {
    if (!product) return null
    return product.variants.find((variant) => variant.stockStatus === 'in_stock') || product.variants[0] || null
  }, [product])

  const [variantId, setVariantId] = useState(initialVariant?.id || null)
  const [quantity, setQuantity] = useState(1)
  const [added, setAdded] = useState(false)

  if (!product) return <NotFoundPage />

  const category = getCategoryById(product.categoryId)
  const variant = product.variants.find((item) => item.id === variantId) || null
  const price = basePrice(product, variant)
  const regular = regularPrice(product, variant)
  const off = discountPercent(regular, price)
  const available = isVariantAvailable(product, variant)
  const related = getRelated(product, 4)
  const maxQty = Math.min(10, product.stockQty || 10)

  function handleAdd(goToCart = false) {
    if (!available) return
    addItem(product.id, variant?.id || null, quantity)
    if (goToCart) {
      navigate('/cart')
      return
    }
    setAdded(true)
    setTimeout(() => setAdded(false), 1600)
  }

  return (
    <Container>
      <Breadcrumbs
        items={[
          { label: 'Home', to: '/' },
          { label: category?.name || 'Products', to: category ? `/category/${category.slug}` : '/products' },
          { label: product.name },
        ]}
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <ProductGallery product={product} />

        <div>
          <div className="flex flex-wrap items-center gap-2">
            {category && (
              <Link to={`/category/${category.slug}`} className="text-xs font-medium text-brand-magenta hover:underline">
                {category.name}
              </Link>
            )}
            {off > 0 && <Badge tone="magenta">-{off}%</Badge>}
            {product.stockStatus === 'in_stock' ? (
              <Badge tone="green">In stock</Badge>
            ) : (
              <Badge tone="muted">Out of stock</Badge>
            )}
          </div>

          <h1 className="mt-2 text-2xl font-extrabold leading-tight sm:text-3xl">{product.name}</h1>
          <p className="mt-1 text-sm text-black/60">
            {product.brand} · SKU {product.sku}
          </p>

          <div className="mt-4 flex flex-wrap items-baseline gap-3">
            <span className="text-3xl font-bold text-brand-magenta">{formatBDT(price)}</span>
            {off > 0 && <span className="text-base text-black/40 line-through">{formatBDT(regular)}</span>}
            {off > 0 && <span className="text-sm font-semibold text-emerald-700">You save {formatBDT(regular - price)}</span>}
          </div>
          <p className="mt-1 text-sm text-black/60">Cash on Delivery. Price includes VAT where applicable.</p>

          {product.variants.length > 0 && (
            <fieldset className="mt-5">
              <legend className="mb-2 text-sm font-semibold">
                Choose {product.variants.length > 4 ? 'size' : 'option'}
              </legend>
              <div className="flex flex-wrap gap-2">
                {product.variants.map((item) => {
                  const soldOut = item.stockStatus !== 'in_stock'
                  const selected = item.id === variantId
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setVariantId(item.id)}
                      disabled={soldOut}
                      aria-pressed={selected}
                      className={`rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
                        selected
                          ? 'border-brand-magenta bg-brand-magentaLight text-brand-magenta'
                          : 'border-black/15 text-brand-ink hover:border-brand-magenta'
                      } ${soldOut ? 'cursor-not-allowed border-dashed text-black/30 line-through' : ''}`}
                      title={soldOut ? `${item.label} is out of stock` : item.label}
                    >
                      {item.label}
                      {item.priceDelta > 0 && !soldOut && (
                        <span className="ml-1 text-xs text-black/50">+{formatBDT(item.priceDelta)}</span>
                      )}
                    </button>
                  )
                })}
              </div>
              {variant && variant.stockStatus !== 'in_stock' && (
                <p className="mt-2 text-sm text-red-600">This option is out of stock. Choose another option.</p>
              )}
            </fieldset>
          )}

          <div className="mt-5 flex flex-wrap items-end gap-3">
            <div>
              <span className="label">Quantity</span>
              <div className="inline-flex h-11 items-center rounded-lg border border-black/15">
                <button
                  type="button"
                  onClick={() => setQuantity((value) => Math.max(1, value - 1))}
                  disabled={quantity <= 1}
                  className="grid h-full w-10 place-items-center text-lg disabled:opacity-30"
                  aria-label="Decrease quantity"
                >
                  −
                </button>
                <span className="w-10 text-center text-sm font-semibold" aria-live="polite">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((value) => Math.min(maxQty, value + 1))}
                  disabled={quantity >= maxQty}
                  className="grid h-full w-10 place-items-center text-lg disabled:opacity-30"
                  aria-label="Increase quantity"
                >
                  +
                </button>
              </div>
            </div>
          </div>

          {!available && (
            <p className="mt-3 rounded-lg bg-black/5 px-3 py-2 text-sm text-brand-ink/70">
              {product.stockStatus !== 'in_stock'
                ? 'This product is out of stock right now.'
                : 'The selected option is out of stock. Choose another option to continue.'}
            </p>
          )}

          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <Button size="lg" onClick={() => handleAdd(false)} disabled={!available} className="flex-1">
              {added ? 'Added to cart ✓' : 'Add to cart'}
            </Button>
            <Button size="lg" variant="secondary" onClick={() => handleAdd(true)} disabled={!available} className="flex-1">
              Buy now
            </Button>
          </div>

          <dl className="mt-6 grid gap-3 rounded-xl bg-brand-yellowLight p-4 text-sm sm:grid-cols-3">
            <div>
              <dt className="font-semibold">Delivery</dt>
              <dd className="text-black/60">
                {settings.delivery.daysDhaka} inside Dhaka, {settings.delivery.daysOutside} outside
              </dd>
            </div>
            <div>
              <dt className="font-semibold">Delivery charge</dt>
              <dd className="text-black/60">৳{settings.delivery.dhakaCharge} Dhaka, ৳{settings.delivery.outsideCharge} outside</dd>
            </div>
            <div>
              <dt className="font-semibold">Return</dt>
              <dd className="text-black/60">3 days after delivery</dd>
            </div>
          </dl>
        </div>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="text-lg font-bold">Description</h2>
          <p className="mt-2 text-sm leading-relaxed text-brand-ink/80">{product.description}</p>
        </section>
        <section className="card p-5">
          <h2 className="text-lg font-bold">Specifications</h2>
          <dl className="mt-2 divide-y divide-black/5 text-sm">
            {Object.entries(product.specifications).map(([key, value]) => (
              <div key={key} className="flex justify-between gap-4 py-2">
                <dt className="text-black/60">{key}</dt>
                <dd className="text-right font-medium">{value}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>

      {related.length > 0 && (
        <section className="mt-10">
          <SectionHeading title="You may also like" />
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {related.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      )}
    </Container>
  )
}
