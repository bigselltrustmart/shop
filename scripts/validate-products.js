// Validate data/products.json and data/categories.json.
// Exits with code 1 on the first broken rule, so CI can block a bad deploy.
import { readFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = (file) => JSON.parse(readFileSync(join(root, file), 'utf8'))

const categories = read('data/categories.json')
const products = read('data/products.json')
const errors = []

const categoryIds = new Set()
const categorySlugs = new Set()
for (const category of categories) {
  if (!category.id) errors.push(`Category without id: ${category.slug}`)
  if (categoryIds.has(category.id)) errors.push(`Duplicate category id: ${category.id}`)
  if (categorySlugs.has(category.slug)) errors.push(`Duplicate category slug: ${category.slug}`)
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(category.slug || '')) errors.push(`Bad category slug: ${category.slug}`)
  categoryIds.add(category.id)
  categorySlugs.add(category.slug)
}

const ids = new Set()
const slugs = new Set()
const skus = new Set()

for (const product of products) {
  const label = product.slug || product.id || '(unknown)'
  if (!product.id) errors.push(`Product without id: ${label}`)
  if (ids.has(product.id)) errors.push(`Duplicate product id: ${product.id}`)
  if (slugs.has(product.slug)) errors.push(`Duplicate product slug: ${product.slug}`)
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(product.slug || '')) errors.push(`Bad product slug: ${label}`)
  if (!categoryIds.has(product.categoryId)) errors.push(`Unknown categoryId on ${label}: ${product.categoryId}`)
  if (!product.name) errors.push(`Product without name: ${label}`)
  if (product.sku) {
    if (skus.has(product.sku)) errors.push(`Duplicate SKU: ${product.sku}`)
    skus.add(product.sku)
  }
  if (!Number.isFinite(product.price) || product.price < 0) errors.push(`Bad price on ${label}`)
  if (product.salePrice != null) {
    if (!Number.isFinite(product.salePrice) || product.salePrice < 0) errors.push(`Bad salePrice on ${label}`)
    if (product.salePrice > product.price) errors.push(`salePrice is higher than price on ${label}`)
  }
  if (product.status === 'published' && product.images.length === 0) {
    errors.push(`Published product without an image: ${label}`)
  }
  for (const image of product.images) {
    if (!existsSync(join(root, 'public', image))) errors.push(`Missing image file on ${label}: ${image}`)
  }
  for (const variant of product.variants || []) {
    if (!variant.id || !variant.label) errors.push(`Variant without id or label on ${label}`)
    if (variant.priceDelta != null && !Number.isFinite(variant.priceDelta)) errors.push(`Bad variant priceDelta on ${label}`)
  }
  if (!product.seo || !product.seo.title) errors.push(`Product without SEO title: ${label}`)
  ids.add(product.id)
  slugs.add(product.slug)
}

if (errors.length > 0) {
  console.error(`Catalogue check failed with ${errors.length} problem(s):`)
  for (const error of errors) console.error(` - ${error}`)
  process.exit(1)
}

console.log(`Catalogue OK: ${products.length} products, ${categories.length} categories, ${skus.size} SKUs.`)
