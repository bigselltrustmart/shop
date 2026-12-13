import { Link, useParams } from 'react-router-dom'
import {
  allProducts,
  categoryImage,
  filterProducts,
  getCategoryBySlug,
} from '../../services/catalog.js'
import { assetUrl } from '../../utils/format.js'
import ProductListing from '../../components/filters/ProductListing.jsx'
import { Breadcrumbs, Container, LinkButton } from '../../components/ui.jsx'
import { NotFoundPage } from '../content/ContentPages.jsx'

export default function CategoryPage() {
  const { slug } = useParams()
  const category = getCategoryBySlug(slug)

  if (!category) return <NotFoundPage />

  const products = filterProducts({ products: allProducts, categorySlugs: [category.slug] })

  return (
    <Container>
      <Breadcrumbs
        items={[
          { label: 'Home', to: '/' },
          { label: 'Categories', to: '/categories' },
          { label: category.name },
        ]}
      />

      <header className="mb-5 overflow-hidden rounded-xl bg-brand-yellowLight">
        <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
          <div className="h-24 w-24 shrink-0 overflow-hidden rounded-lg bg-white">
            <img src={assetUrl(categoryImage(category))} alt="" className="h-full w-full object-cover" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold sm:text-3xl">{category.name}</h1>
            <p className="mt-1 max-w-2xl text-sm text-brand-ink/70">{category.description}</p>
            <p className="mt-2 text-xs text-black/50">{products.length} products in this category</p>
          </div>
        </div>
      </header>

      {products.length === 0 ? (
        <div className="rounded-xl border border-dashed border-black/15 px-6 py-14 text-center">
          <h2 className="text-base font-semibold">No products in this category yet</h2>
          <p className="mt-1 text-sm text-black/60">New items arrive each week. Look at the full catalogue meanwhile.</p>
          <div className="mt-4">
            <LinkButton to="/products" variant="secondary" size="sm">
              Browse all products
            </LinkButton>
          </div>
        </div>
      ) : (
        <ProductListing products={products} showCategoryFilter={false} />
      )}

      <p className="mt-6 text-sm text-black/60">
        Looking for something else? <Link to="/products" className="font-medium text-brand-magenta hover:underline">See all products</Link>.
      </p>
    </Container>
  )
}
