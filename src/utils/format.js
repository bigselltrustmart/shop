const bdt = new Intl.NumberFormat('en-BD', { maximumFractionDigits: 0 })

export function formatBDT(value) {
  const n = Number(value) || 0
  return `৳${bdt.format(n)}`
}

export function discountPercent(price, salePrice) {
  if (!salePrice || salePrice >= price) return 0
  return Math.round(((price - salePrice) / price) * 100)
}

export function assetUrl(path) {
  if (!path) return ''
  return `${import.meta.env.BASE_URL}${path.replace(/^\//, '')}`
}

export function todayLabel() {
  return new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}
