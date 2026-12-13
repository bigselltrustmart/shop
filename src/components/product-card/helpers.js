import { getCategoryById } from '../../services/catalog.js'

export function categoryName(product) {
  return getCategoryById(product.categoryId)?.name || ''
}

export function isVariantAvailable(product) {
  if (product.stockStatus !== 'in_stock') return false
  if (product.variants.length === 0) return true
  return product.variants.some((variant) => variant.stockStatus === 'in_stock')
}
