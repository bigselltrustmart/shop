export const NAV_LINKS = [
  { label: 'Home', to: '/' },
  { label: 'Categories', to: '/categories' },
  { label: 'All Products', to: '/products' },
  { label: 'Track Order', to: '/track-order' },
  { label: 'About', to: '/about' },
  { label: 'Contact', to: '/contact' },
]

export const ORDER_STEPS = ['New', 'Confirmed', 'Processing', 'Shipped', 'Delivered']

export const SORT_OPTIONS = [
  { value: 'popular', label: 'Popular' },
  { value: 'newest', label: 'Newest' },
  { value: 'price_asc', label: 'Price: Low to High' },
  { value: 'price_desc', label: 'Price: High to Low' },
]

export const PAGE_SIZE = 12

// Without an endpoint the site must not pretend an order was placed.
export const ORDER_SERVICE_MESSAGE =
  'The order service is not connected yet. Set VITE_ORDER_ENDPOINT in the .env file.'
