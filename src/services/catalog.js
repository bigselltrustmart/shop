import productsJson from '../../data/products.json'
import categoriesJson from '../../data/categories.json'
import settingsJson from '../../data/settings.json'

export const settings = settingsJson
export const deliveryRules = settingsJson.delivery
export const divisions = settingsJson.divisions

export const categories = [...categoriesJson]
  .filter((c) => c.status === 'published')
  .sort((a, b) => a.displayOrder - b.displayOrder)

export const allProducts = productsJson.filter((p) => p.status === 'published')

export function getCategoryById(id) {
  return categories.find((c) => c.id === id) || null
}

export function getCategoryBySlug(slug) {
  return categories.find((c) => c.slug === slug) || null
}

export function getProductBySlug(slug) {
  return allProducts.find((p) => p.slug === slug) || null
}

export function getProductById(id) {
  return allProducts.find((p) => p.id === id) || null
}

export function getVariant(product, variantId) {
  if (!product || !variantId) return null
  return product.variants.find((v) => v.id === variantId) || null
}

export function basePrice(product, variant) {
  const price = product.salePrice ?? product.price
  return price + (variant?.priceDelta || 0)
}

export function regularPrice(product, variant) {
  return product.price + (variant?.priceDelta || 0)
}

export function isVariantAvailable(product, variant) {
  if (!product) return false
  if (product.stockStatus !== 'in_stock') return false
  if (variant) return variant.stockStatus === 'in_stock'
  return product.variants.length === 0 || product.variants.some((v) => v.stockStatus === 'in_stock')
}

export function categoryProductCount(categoryId) {
  return allProducts.filter((p) => p.categoryId === categoryId).length
}

export function categoryImage(category) {
  const first = allProducts.find((p) => p.categoryId === category.id && p.images.length)
  return first ? first.images[0] : ''
}

export function searchProducts(query) {
  const q = (query || '').trim().toLowerCase()
  if (!q) return []
  return allProducts.filter((p) => {
    const cat = getCategoryById(p.categoryId)
    return [p.name, p.sku, p.brand, p.description, cat?.name]
      .filter(Boolean)
      .some((field) => field.toLowerCase().includes(q))
  })
}

export function sortProducts(list, sort) {
  const items = [...list]
  switch (sort) {
    case 'newest':
      return items.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
    case 'price_asc':
      return items.sort((a, b) => basePrice(a) - basePrice(b))
    case 'price_desc':
      return items.sort((a, b) => basePrice(b) - basePrice(a))
    default:
      return items.sort((a, b) => b.popularity - a.popularity)
  }
}

/**
 * Filter catalogue products. All filters are optional.
 * Price filter uses the effective selling price.
 */
export function filterProducts({ products = allProducts, categorySlugs = [], minPrice, maxPrice, availability } = {}) {
  return products.filter((p) => {
    if (categorySlugs.length > 0) {
      const cat = getCategoryById(p.categoryId)
      if (!cat || !categorySlugs.includes(cat.slug)) return false
    }
    const price = basePrice(p)
    if (minPrice != null && minPrice !== '' && Number(minPrice) > 0 && price < Number(minPrice)) return false
    if (maxPrice != null && maxPrice !== '' && Number(maxPrice) > 0 && price > Number(maxPrice)) return false
    if (availability === 'in_stock' && p.stockStatus !== 'in_stock') return false
    if (availability === 'on_sale' && !p.salePrice) return false
    return true
  })
}

export function getRelated(product, limit = 4) {
  if (!product) return []
  const same = allProducts.filter((p) => p.id !== product.id && p.categoryId === product.categoryId)
  const others = allProducts.filter((p) => p.id !== product.id && p.categoryId !== product.categoryId)
  return [...sortProducts(same, 'popular'), ...sortProducts(others, 'popular')].slice(0, limit)
}

export function getFeatured(limit = 8) {
  return sortProducts(
    allProducts.filter((p) => p.featured),
    'popular'
  ).slice(0, limit)
}

export function getNewest(limit = 4) {
  return sortProducts(allProducts, 'newest').slice(0, limit)
}

export function getOnSale(limit = 8) {
  return sortProducts(
    allProducts.filter((p) => p.salePrice && p.salePrice < p.price),
    'popular'
  ).slice(0, limit)
}

/**
 * Rebuild cart lines from the authoritative catalogue.
 * The cart only stores ids; price and stock always come from data.
 */
export function resolveCart(items) {
  const issues = []
  const lines = []

  for (const item of items) {
    const product = getProductById(item.productId)
    if (!product) {
      issues.push({ type: 'removed', productId: item.productId, message: 'This product is no longer sold.' })
      continue
    }
    const variant = getVariant(product, item.variantId)
    if (product.variants.length > 0 && !variant) {
      issues.push({ type: 'variant', productId: product.id, message: `Choose an option again for ${product.name}.` })
      continue
    }
    if (variant && variant.stockStatus !== 'in_stock') {
      issues.push({ type: 'stock', productId: product.id, message: `${product.name} (${variant.label}) is out of stock.` })
      continue
    }
    if (product.stockStatus !== 'in_stock') {
      issues.push({ type: 'stock', productId: product.id, message: `${product.name} is out of stock.` })
      continue
    }
    const qty = Math.max(1, Math.min(99, Number(item.quantity) || 1))
    const unitPrice = basePrice(product, variant)
    lines.push({
      key: item.key,
      product,
      variant,
      quantity: qty,
      unitPrice,
      lineTotal: unitPrice * qty,
    })
  }

  const subtotal = lines.reduce((sum, line) => sum + line.lineTotal, 0)
  return { lines, subtotal, issues }
}

export function deliveryChargeFor(subtotal, division) {
  const { dhakaCharge, outsideCharge, freeOver } = deliveryRules
  if (freeOver && subtotal >= freeOver) return 0
  if (!division) return outsideCharge
  return division === 'Dhaka' ? dhakaCharge : outsideCharge
}
