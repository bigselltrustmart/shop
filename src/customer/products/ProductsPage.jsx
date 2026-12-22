import { allProducts } from '../../services/catalog.js'
import ProductListing from '../../components/filters/ProductListing.jsx'
import { Breadcrumbs, Container } from '../../components/ui.jsx'

export default function ProductsPage() {
  return (
    <Container>
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'All Products' }]} />
      <header className="mb-5">
        <h1 className="text-2xl font-extrabold sm:text-3xl">All Products</h1>
        <p className="mt-1 text-sm text-black/60">
          Every published item in the catalogue. Filter by category, price or availability.
        </p>
      </header>
      <ProductListing products={allProducts} />
    </Container>
  )
}
