import { Link, useParams } from 'react-router-dom'
import { settings } from '../../services/catalog.js'
import { Breadcrumbs, Container, LinkButton } from '../../components/ui.jsx'

export function AboutPage() {
  const about = settings.about
  return (
    <Container className="max-w-3xl">
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'About' }]} />
      <h1 className="text-2xl font-extrabold sm:text-3xl">{about.title}</h1>
      <div className="mt-3 space-y-3 text-sm leading-relaxed text-brand-ink/80">
        {about.body.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
      </div>
      <div className="mt-5 flex flex-wrap gap-2">
        <LinkButton to="/products" size="sm">
          Shop products
        </LinkButton>
        <LinkButton to="/contact" size="sm" variant="secondary">
          Contact us
        </LinkButton>
      </div>
    </Container>
  )
}

export function ContactPage() {
  const { store } = settings
  return (
    <Container className="max-w-3xl">
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Contact' }]} />
      <h1 className="text-2xl font-extrabold sm:text-3xl">Contact us</h1>
      <p className="mt-2 text-sm text-black/60">
        We answer questions about orders, delivery and returns. Have your order ID ready.
      </p>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <div className="card p-4">
          <h2 className="text-sm font-bold">Helpline</h2>
          <a href={`tel:${store.phone.replace(/\s/g, '')}`} className="mt-1 block text-lg font-semibold text-brand-magenta">
            {store.phone}
          </a>
          <p className="mt-1 text-xs text-black/60">{store.hours}</p>
        </div>
        <div className="card p-4">
          <h2 className="text-sm font-bold">Email</h2>
          <a href={`mailto:${store.email}`} className="mt-1 block break-all text-sm font-semibold text-brand-magenta">
            {store.email}
          </a>
          <p className="mt-1 text-xs text-black/60">We reply within one working day.</p>
        </div>
        <div className="card p-4 sm:col-span-2">
          <h2 className="text-sm font-bold">Store address</h2>
          <p className="mt-1 text-sm text-brand-ink/80">{store.address}</p>
        </div>
      </div>

      <p className="mt-5 text-sm text-black/60">
        For delivery times read the{' '}
        <Link to="/policies/shipping" className="text-brand-magenta underline">
          shipping policy
        </Link>
        . For a damaged item read the{' '}
        <Link to="/policies/returns" className="text-brand-magenta underline">
          return policy
        </Link>
        .
      </p>
    </Container>
  )
}

export function PolicyPage() {
  const { slug } = useParams()
  const policy = settings.policies.find((item) => item.slug === slug)

  if (!policy) return <NotFoundPage />

  return (
    <Container className="max-w-3xl">
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: policy.title }]} />
      <h1 className="text-2xl font-extrabold sm:text-3xl">{policy.title}</h1>
      <div className="mt-3 space-y-3 text-sm leading-relaxed text-brand-ink/80">
        {policy.body.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
      </div>
      <p className="mt-6 text-sm text-black/60">
        Questions? Call {settings.store.phone} or{' '}
        <Link to="/contact" className="text-brand-magenta underline">
          contact us
        </Link>
        .
      </p>
    </Container>
  )
}

export function NotFoundPage() {
  return (
    <Container className="max-w-2xl py-12 text-center">
      <p className="text-5xl font-extrabold text-brand-magenta">404</p>
      <h1 className="mt-2 text-2xl font-bold">This page is not here</h1>
      <p className="mt-2 text-sm text-black/60">
        The link may be old, or the product may no longer be sold. Try the catalogue.
      </p>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        <LinkButton to="/" size="sm">
          Go home
        </LinkButton>
        <LinkButton to="/products" size="sm" variant="secondary">
          All products
        </LinkButton>
      </div>
    </Container>
  )
}
