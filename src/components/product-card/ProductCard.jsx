import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Badge, ProductImage } from '../ui.jsx'
import { useCart } from '../../store/cart.js'
import { categoryName, isVariantAvailable } from './helpers.js'

export default function ProductCard({ product, view = 'grid' }) {
  const addItem = useCart((state) => state.addItem)
  const navigate = useNavigate()
  const [added, setAdded] = useState(false)

  const hasVariants = product.variants.length > 0
  const available = product.stockStatus === 'in_stock'
  const onSale = product.salePrice && product.salePrice < product.price
  const variantAvailable = isVariantAvailable(product)

  function handleAdd(event) {
    event.preventDefault()
    event.stopPropagation()
    if (hasVariants) {
      navigate(`/product/${product.slug}`)
      return
    }
    addItem(product.id, null, 1)
    setAdded(true)
    setTimeout(() => setAdded(false), 1400)
  }

  if (view === 'list') {
    return (
      <article className="card flex gap-3 overflow-hidden p-3 sm:gap-4">
        <Link to={`/product/${product.slug}`} className="h-28 w-28 shrink-0 overflow-hidden rounded-lg bg-brand-yellowLight sm:h-36 sm:w-36">
          <ProductImage product={product} />
        </Link>
        <div className="flex min-w-0 flex-1 flex-col">
          <p className="text-xs text-black/50">{categoryName(product)}</p>
          <Link to={`/product/${product.slug}`} className="mt-0.5 line-clamp-2 font-semibold hover:text-brand-magenta">
            {product.name}
          </Link>
          <p className="mt-1 line-clamp-2 hidden text-sm text-black/60 sm:block">{product.description}</p>
          <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-2">
            <CardPrice product={product} onSale={onSale} />
            <AddButton
              available={available && variantAvailable}
              hasVariants={hasVariants}
              added={added}
              onClick={handleAdd}
            />
          </div>
        </div>
      </article>
    )
  }

  return (
    <article className="group card flex flex-col overflow-hidden transition-shadow hover:shadow-lift">
      <Link to={`/product/${product.slug}`} className="relative block aspect-square overflow-hidden bg-brand-yellowLight">
        <ProductImage product={product} className="transition-transform duration-300 group-hover:scale-105" />
        {onSale && (
          <span className="absolute left-2 top-2">
            <Badge tone="magenta">Sale</Badge>
          </span>
        )}
        {!available && (
          <span className="absolute inset-0 grid place-items-center bg-white/60 text-sm font-semibold text-brand-ink">
            Out of stock
          </span>
        )}
      </Link>
      <div className="flex flex-1 flex-col gap-1 p-3">
        <p className="text-[11px] text-black/50">{categoryName(product)}</p>
        <Link
          to={`/product/${product.slug}`}
          className="line-clamp-2 text-sm font-semibold leading-snug hover:text-brand-magenta"
        >
          {product.name}
        </Link>
        <div className="mt-auto pt-2">
          <CardPrice product={product} onSale={onSale} />
          <AddButton
            available={available && variantAvailable}
            hasVariants={hasVariants}
            added={added}
            onClick={handleAdd}
            className="mt-2 w-full"
          />
        </div>
      </div>
    </article>
  )
}

function CardPrice({ product, onSale }) {
  const current = product.salePrice ?? product.price
  const fmt = new Intl.NumberFormat('en-BD', { maximumFractionDigits: 0 })
  return (
    <div className="flex flex-wrap items-baseline gap-1.5">
      <span className="font-bold text-brand-magenta">৳{fmt.format(current)}</span>
      {onSale && <span className="text-xs text-black/40 line-through">৳{fmt.format(product.price)}</span>}
    </div>
  )
}

function AddButton({ available, hasVariants, added, onClick, className = '' }) {
  if (!available) {
    return (
      <button
        type="button"
        disabled
        className={`inline-flex h-9 items-center justify-center rounded-lg bg-black/10 px-3 text-xs font-semibold text-black/40 ${className}`}
        title="This item is out of stock"
      >
        Out of stock
      </button>
    )
  }
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex h-9 items-center justify-center gap-1 rounded-lg bg-brand-magenta px-3 text-xs font-semibold text-white transition-colors hover:bg-[#b80f67] ${className}`}
    >
      {hasVariants ? 'Choose options' : added ? 'Added ✓' : 'Add to cart'}
    </button>
  )
}
