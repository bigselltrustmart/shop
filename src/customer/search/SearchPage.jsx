import { Link, useSearchParams } from 'react-router-dom'
import { searchProducts, categories } from '../../services/catalog.js'
import ProductListing from '../../components/filters/ProductListing.jsx'
import { Breadcrumbs, Button, Container } from '../../components/ui.jsx'

export default function SearchPage() {
  const [params, setParams] = useSearchParams()
  const query = (params.get('q') || '').trim()
  const results = query ? searchProducts(query) : []

  return (
    <Container>
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Search' }]} />
      <header className="mb-5">
        <h1 className="text-2xl font-extrabold sm:text-3xl">
          {query ? <>Results for “{query}”</> : 'Search products'}
        </h1>
        {query && (
          <p className="mt-1 text-sm text-black/60">
            {results.length} {results.length === 1 ? 'product matches' : 'products match'} your search.
          </p>
        )}
      </header>

      {query && results.length > 0 && (
        <ProductListing products={results} emptyTitle="No products found" />
      )}

      {(!query || results.length === 0) && (
        <div className="card p-6">
          <h2 className="text-base font-semibold">
            {query ? 'No products found for that search' : 'Type a product name to search'}
          </h2>
          <p className="mt-2 text-sm text-black/60">You can try these:</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-black/60">
            <li>Check the spelling of the product or brand.</li>
            <li>Use fewer or shorter words.</li>
            <li>Search by SKU, for example “STM-PEN-1001”.</li>
            <li>Browse a category below.</li>
          </ul>
          <div className="mt-4 flex flex-wrap gap-2">
            {categories.map((category) => (
              <Link
                key={category.id}
                to={`/category/${category.slug}`}
                className="rounded-full bg-brand-yellowLight px-3 py-1.5 text-sm font-medium hover:bg-brand-yellow"
              >
                {category.name}
              </Link>
            ))}
          </div>
          {query && (
            <div className="mt-5">
              <Button variant="secondary" size="sm" onClick={() => setParams({}, { replace: true })}>
                Clear search
              </Button>
            </div>
          )}
        </div>
      )}
    </Container>
  )
}
