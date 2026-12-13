import { useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { PAGE_SIZE, SORT_OPTIONS } from '../../constants/index.js'
import { categories, filterProducts, sortProducts } from '../../services/catalog.js'
import ProductCard from '../product-card/ProductCard.jsx'
import { Button, EmptyState, LinkButton } from '../ui.jsx'

function paramList(value) {
  return value ? value.split(',').filter(Boolean) : []
}

export default function ProductListing({
  products,
  showCategoryFilter = true,
  emptyTitle = 'No products found',
  emptyBody = 'Try fewer filters or clear them all.',
  perPage = PAGE_SIZE,
}) {
  const [params, setParams] = useSearchParams()

  const sort = params.get('sort') || 'popular'
  const view = params.get('view') === 'list' ? 'list' : 'grid'
  const page = Math.max(1, Number(params.get('page')) || 1)
  const selectedCategories = paramList(params.get('cat'))
  const minPrice = params.get('min') || ''
  const maxPrice = params.get('max') || ''
  const availability = params.get('avail') || ''

  const filtered = useMemo(
    () =>
      sortProducts(
        filterProducts({ products, categorySlugs: selectedCategories, minPrice, maxPrice, availability }),
        sort
      ),
    [products, selectedCategories.join(','), minPrice, maxPrice, availability, sort]
  )

  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage))
  const currentPage = Math.min(page, totalPages)
  const pageItems = filtered.slice((currentPage - 1) * perPage, currentPage * perPage)

  function setParam(name, value) {
    const next = new URLSearchParams(params)
    if (value === '' || value == null) next.delete(name)
    else next.set(name, value)
    if (name !== 'page') next.delete('page')
    setParams(next, { replace: true })
  }

  function toggleCategory(slug) {
    const next = selectedCategories.includes(slug)
      ? selectedCategories.filter((item) => item !== slug)
      : [...selectedCategories, slug]
    setParam('cat', next.join(','))
  }

  function clearFilters() {
    const next = new URLSearchParams(params)
    ;['cat', 'min', 'max', 'avail', 'page'].forEach((key) => next.delete(key))
    setParams(next, { replace: true })
  }

  const activeFilterCount =
    selectedCategories.length + (minPrice ? 1 : 0) + (maxPrice ? 1 : 0) + (availability ? 1 : 0)

  const filterPanel = (
    <div className="space-y-5">
      {showCategoryFilter && (
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">Category</legend>
          <div className="space-y-1.5">
            {categories.map((category) => (
              <label key={category.id} className="flex cursor-pointer items-center gap-2 text-sm text-brand-ink/80">
                <input
                  type="checkbox"
                  checked={selectedCategories.includes(category.slug)}
                  onChange={() => toggleCategory(category.slug)}
                  className="h-4 w-4 rounded border-black/30 text-brand-magenta focus:ring-brand-magenta"
                />
                {category.name}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <fieldset>
        <legend className="mb-2 text-sm font-semibold">Price (BDT)</legend>
        <div className="flex items-center gap-2">
          <label className="sr-only" htmlFor="filter-min">
            Minimum price
          </label>
          <input
            id="filter-min"
            type="number"
            min="0"
            inputMode="numeric"
            placeholder="Min"
            value={minPrice}
            onChange={(event) => setParam('min', event.target.value)}
            className="input h-9 py-1.5"
          />
          <span className="text-black/40">–</span>
          <label className="sr-only" htmlFor="filter-max">
            Maximum price
          </label>
          <input
            id="filter-max"
            type="number"
            min="0"
            inputMode="numeric"
            placeholder="Max"
            value={maxPrice}
            onChange={(event) => setParam('max', event.target.value)}
            className="input h-9 py-1.5"
          />
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-2 text-sm font-semibold">Availability</legend>
        <div className="space-y-1.5">
          {[
            { value: '', label: 'All items' },
            { value: 'in_stock', label: 'In stock only' },
            { value: 'on_sale', label: 'On sale' },
          ].map((option) => (
            <label key={option.value} className="flex cursor-pointer items-center gap-2 text-sm text-brand-ink/80">
              <input
                type="radio"
                name="availability"
                checked={availability === option.value}
                onChange={() => setParam('avail', option.value)}
                className="h-4 w-4 border-black/30 text-brand-magenta focus:ring-brand-magenta"
              />
              {option.label}
            </label>
          ))}
        </div>
      </fieldset>

      {activeFilterCount > 0 && (
        <Button variant="ghost" size="sm" onClick={clearFilters} className="-ml-2">
          Clear filters ({activeFilterCount})
        </Button>
      )}
    </div>
  )

  return (
    <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
      <aside className="hidden lg:block">
        <div className="card p-4">
          <h2 className="mb-4 text-base font-bold">Filters</h2>
          {filterPanel}
        </div>
      </aside>

      <div>
        <details className="card mb-4 p-4 lg:hidden">
          <summary className="cursor-pointer select-none text-sm font-semibold">
            Filters {activeFilterCount > 0 && <span className="text-brand-magenta">({activeFilterCount})</span>}
          </summary>
          <div className="mt-4">{filterPanel}</div>
        </details>

        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-black/60" aria-live="polite">
            {filtered.length} {filtered.length === 1 ? 'product' : 'products'}
          </p>
          <div className="flex items-center gap-2">
            <label htmlFor="sort" className="text-sm text-black/60">
              Sort by
            </label>
            <select
              id="sort"
              value={sort}
              onChange={(event) => setParam('sort', event.target.value === 'popular' ? '' : event.target.value)}
              className="h-9 rounded-lg border border-black/15 bg-white px-2 text-sm focus:border-brand-magenta focus:outline-none"
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <div className="hidden overflow-hidden rounded-lg border border-black/15 sm:flex" role="group" aria-label="Layout">
              {['grid', 'list'].map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setParam('view', mode === 'grid' ? '' : mode)}
                  aria-pressed={view === mode}
                  className={`h-9 w-9 text-sm ${view === mode ? 'bg-brand-yellow' : 'bg-white hover:bg-black/5'}`}
                  title={mode === 'grid' ? 'Grid view' : 'List view'}
                >
                  {mode === 'grid' ? '▦' : '☰'}
                </button>
              ))}
            </div>
          </div>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            title={emptyTitle}
            body={emptyBody}
            action={
              activeFilterCount > 0 ? (
                <Button variant="secondary" size="sm" onClick={clearFilters}>
                  Clear filters
                </Button>
              ) : (
                <LinkButton to="/products" size="sm" variant="secondary">
                  Browse all products
                </LinkButton>
              )
            }
          />
        ) : view === 'list' ? (
          <div className="space-y-3">
            {pageItems.map((product) => (
              <ProductCard key={product.id} product={product} view="list" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4">
            {pageItems.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}

        {totalPages > 1 && (
          <nav aria-label="Pagination" className="mt-6 flex items-center justify-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setParam('page', String(currentPage - 1))}
              disabled={currentPage === 1}
            >
              Previous
            </Button>
            <span className="px-2 text-sm text-black/60">
              Page {currentPage} of {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setParam('page', String(currentPage + 1))}
              disabled={currentPage === totalPages}
            >
              Next
            </Button>
          </nav>
        )}
      </div>
    </div>
  )
}
