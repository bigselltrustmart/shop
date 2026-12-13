import { useState } from 'react'
import { assetUrl } from '../../utils/format.js'

export default function ProductGallery({ product }) {
  const images = product.images.length > 0 ? product.images : ['']
  const [active, setActive] = useState(0)
  const [zoomOpen, setZoomOpen] = useState(false)

  return (
    <div>
      <div className="relative overflow-hidden rounded-xl border border-black/5 bg-brand-yellowLight">
        <button
          type="button"
          onClick={() => setZoomOpen(true)}
          className="block aspect-square w-full cursor-zoom-in"
          aria-label={`Open a larger picture of ${product.name}`}
        >
          <img
            src={assetUrl(images[active])}
            alt={product.name}
            className="h-full w-full object-cover"
            loading="eager"
          />
        </button>
      </div>

      {images.length > 1 && (
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Product pictures">
          {images.map((image, index) => (
            <button
              key={image}
              type="button"
              role="tab"
              aria-selected={index === active}
              onClick={() => setActive(index)}
              className={`h-16 w-16 shrink-0 overflow-hidden rounded-lg border-2 ${
                index === active ? 'border-brand-magenta' : 'border-transparent hover:border-brand-yellow'
              }`}
            >
              <img src={assetUrl(image)} alt="" className="h-full w-full object-cover" loading="lazy" />
            </button>
          ))}
        </div>
      )}

      {zoomOpen && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/80 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`${product.name} picture`}
          onClick={() => setZoomOpen(false)}
        >
          <button
            type="button"
            onClick={() => setZoomOpen(false)}
            className="absolute right-5 top-5 grid h-10 w-10 place-items-center rounded-full bg-white text-brand-ink"
            aria-label="Close picture"
          >
            ✕
          </button>
          <img
            src={assetUrl(images[active])}
            alt={product.name}
            className="max-h-[85vh] max-w-full rounded-lg object-contain"
            onClick={(event) => event.stopPropagation()}
          />
        </div>
      )}
    </div>
  )
}
