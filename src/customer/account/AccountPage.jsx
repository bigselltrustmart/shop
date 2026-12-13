import { Link } from 'react-router-dom'
import { isOrderServiceConfigured } from '../../services/orders.js'
import { ORDER_SERVICE_MESSAGE } from '../../constants/index.js'
import { Breadcrumbs, Container, LinkButton, SectionHeading } from '../../components/ui.jsx'

export default function AccountPage() {
  return (
    <Container className="max-w-3xl">
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Account' }]} />
      <SectionHeading
        title="Your account"
        subtitle="BigSell TrustMart takes orders without a sign-in. Keep your order ID and phone number to see an order."
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <section className="card p-4">
          <h2 className="text-base font-bold">Find an order</h2>
          <p className="mt-1 text-sm text-black/60">
            Open Track Order and enter the order ID from your confirmation page and the mobile number you used.
          </p>
          <LinkButton to="/track-order" size="sm" className="mt-3">
            Track an order
          </LinkButton>
        </section>

        <section className="card p-4">
          <h2 className="text-base font-bold">Need help?</h2>
          <p className="mt-1 text-sm text-black/60">
            Call or message the shop with your order ID. We answer Saturday to Thursday, 10:00 to 19:00.
          </p>
          <LinkButton to="/contact" size="sm" variant="outline" className="mt-3">
            Contact us
          </LinkButton>
        </section>
      </div>

      {!isOrderServiceConfigured && (
        <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {ORDER_SERVICE_MESSAGE}
        </p>
      )}

      <p className="mt-4 text-sm text-black/60">
        Saved addresses, order history and account sign-in are not built yet. They will use the same phone-verified lookup as{' '}
        <Link to="/track-order" className="underline">
          Track Order
        </Link>
        .
      </p>
    </Container>
  )
}
