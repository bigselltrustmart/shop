import { Link } from 'react-router-dom'
import {
  categories,
  categoryImage,
  categoryProductCount,
  getFeatured,
  getNewest,
  getOnSale,
  settings,
} from '../../services/catalog.js'
import { assetUrl } from '../../utils/format.js'
import ProductCard from '../../components/product-card/ProductCard.jsx'
import { Container, LinkButton, SectionHeading } from '../../components/ui.jsx'

const trustPoints = [
  { title: 'Cash on Delivery', body: 'Pay when the parcel reaches your hand.' },
  { title: 'Nationwide delivery', body: 'All 8 divisions. 1-2 days inside Dhaka.' },
  { title: '3-day return', body: 'Damaged or wrong item? We take it back.' },
]

export default function HomePage() {
  const hero = settings.home.hero
  const deals = getOnSale(8)
  const featured = getFeatured(8)
  const newest = getNewest(4)

  return (
    <>
      <section className="bg-brand-yellowLight">
        <Container className="grid items-center gap-6 py-6 sm:py-8 lg:grid-cols-[1.1fr_1fr] lg:py-10">
          <div>
            <span className="inline-flex rounded-full bg-white px-3 py-1 text-xs font-semibold text-brand-magenta">
              {hero.eyebrow}
            </span>
            <h1 className="mt-3 text-3xl font-extrabold leading-tight sm:text-4xl lg:text-5xl">{hero.title}</h1>
            <p className="mt-3 max-w-xl text-sm text-brand-ink/70 sm:text-base">{hero.body}</p>
            <div className="mt-5 flex flex-wrap gap-3">
              <LinkButton to={hero.cta.to} size="lg">
                {hero.cta.label}
              </LinkButton>
              <LinkButton to="/categories" variant="secondary" size="lg">
                Shop by category
              </LinkButton>
            </div>
          </div>
          <div className="overflow-hidden rounded-2xl">
            <img
              src={assetUrl(hero.image)}
              alt="Sale parcels, shopping bag and cart in brand yellow and magenta"
              className="h-full w-full object-cover object-right"
              loading="eager"
            />
          </div>
        </Container>
      </section>

      <Container className="-mt-4">
        <div className="grid gap-2 rounded-xl border border-black/5 bg-white p-3 shadow-card sm:grid-cols-3 sm:gap-4 sm:p-4">
          {trustPoints.map((point) => (
            <div key={point.title} className="flex items-start gap-2">
              <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-brand-magenta" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold">{point.title}</p>
                <p className="text-xs text-black/60">{point.body}</p>
              </div>
            </div>
          ))}
        </div>
      </Container>

      <Container className="mt-8">
        <SectionHeading
          title="Shop by category"
          subtitle="Five departments, one small and honest catalogue."
          action={
            <Link to="/categories" className="link-muted">
              See all categories
            </Link>
          }
        />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {categories.map((category) => (
            <Link
              key={category.id}
              to={`/category/${category.slug}`}
              className="group card overflow-hidden transition-shadow hover:shadow-lift"
            >
              <div className="aspect-[4/3] overflow-hidden bg-brand-yellowLight">
                <img
                  src={assetUrl(categoryImage(category))}
                  alt=""
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  loading="lazy"
                />
              </div>
              <div className="p-3">
                <p className="text-sm font-semibold group-hover:text-brand-magenta">{category.name}</p>
                <p className="text-xs text-black/50">{categoryProductCount(category.id)} products</p>
              </div>
            </Link>
          ))}
        </div>
      </Container>

      {deals.length > 0 && (
        <Container className="mt-10">
          <SectionHeading
            title="Deals on sale"
            subtitle="Only products with a live lower price."
            action={
              <Link to="/products?avail=on_sale" className="link-muted">
                All deals
              </Link>
            }
          />
          <div className="rounded-xl bg-brand-magentaLight p-3 sm:p-4">
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              {deals.slice(0, 4).map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          </div>
        </Container>
      )}

      <Container className="mt-10">
        <SectionHeading
          title="Featured products"
          action={
            <Link to="/products" className="link-muted">
              View all
            </Link>
          }
        />
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
          {featured.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </Container>

      <Container className="mt-10">
        <SectionHeading
          title="Recently added"
          action={
            <Link to="/products?sort=newest" className="link-muted">
              Newest first
            </Link>
          }
        />
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {newest.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </Container>
    </>
  )
}
