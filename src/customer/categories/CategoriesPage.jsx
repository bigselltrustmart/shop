import { Link } from 'react-router-dom'
import { categories, categoryImage, categoryProductCount } from '../../services/catalog.js'
import { assetUrl } from '../../utils/format.js'
import { Breadcrumbs, Container } from '../../components/ui.jsx'

export default function CategoriesPage() {
  return (
    <Container>
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Categories' }]} />
      <header className="mb-5">
        <h1 className="text-2xl font-extrabold sm:text-3xl">Categories</h1>
        <p className="mt-1 text-sm text-black/60">Choose a department to see its products.</p>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {categories.map((category) => (
          <Link
            key={category.id}
            to={`/category/${category.slug}`}
            className="card group flex overflow-hidden transition-shadow hover:shadow-lift"
          >
            <div className="h-28 w-28 shrink-0 overflow-hidden bg-brand-yellowLight">
              <img
                src={assetUrl(categoryImage(category))}
                alt=""
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                loading="lazy"
              />
            </div>
            <div className="flex flex-1 flex-col justify-center p-4">
              <p className="font-semibold group-hover:text-brand-magenta">{category.name}</p>
              <p className="mt-1 line-clamp-2 text-sm text-black/60">{category.description}</p>
              <p className="mt-2 text-xs font-medium text-black/50">
                {categoryProductCount(category.id)} products
              </p>
            </div>
          </Link>
        ))}
      </div>
    </Container>
  )
}
