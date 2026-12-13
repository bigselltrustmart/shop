import sharp from 'sharp'

export const ALLOWED_FORMATS = new Set(['jpeg', 'png', 'webp'])
const SIGNATURES = [
  { format: 'jpeg', bytes: [0xff, 0xd8, 0xff] },
  { format: 'png', bytes: [0x89, 0x50, 0x4e, 0x47] },
  { format: 'webp', bytes: [0x52, 0x49, 0x46, 0x46] },
]

/** Check the bytes, not the file name or the browser MIME type. */
export function sniffFormat(buffer) {
  for (const signature of SIGNATURES) {
    if (signature.bytes.every((byte, index) => buffer[index] === byte)) return signature.format
  }
  return null
}

export function slugifyFileName(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
}

/** Product image name: <slug>-<n>.webp. The number keeps names unique. */
export function imageFileName(product, index) {
  const slug = slugifyFileName(product?.slug || product?.id)
  if (!slug) throw new Error('The product has no slug for the image name.')
  return `${slug}-${index}.webp`
}

export async function processImage(buffer, { maxWidth = 1200, quality = 82, maxBytes = 12 * 1024 * 1024 } = {}) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) throw new Error('The image file is empty.')
  if (buffer.length > maxBytes) throw new Error(`Each image must be smaller than ${Math.round(maxBytes / 1024 / 1024)} MB.`)

  const format = sniffFormat(buffer)
  if (!format) throw new Error('Only JPEG, PNG and WebP images are accepted.')

  let metadata
  try {
    metadata = await sharp(buffer).metadata()
  } catch {
    throw new Error('The file is not a readable image.')
  }
  if (!ALLOWED_FORMATS.has(metadata.format)) throw new Error('Only JPEG, PNG and WebP images are accepted.')
  if (!metadata.width || !metadata.height) throw new Error('The image has no size.')
  if (metadata.width * metadata.height > 40_000_000) throw new Error('The image is too large. Use a photo below 40 megapixels.')

  const main = await sharp(buffer)
    .rotate()
    .resize({ width: maxWidth, height: maxWidth, fit: 'inside', withoutEnlargement: true })
    .webp({ quality })
    .toBuffer()

  const thumb = await sharp(buffer)
    .rotate()
    .resize({ width: 400, height: 400, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: Math.min(quality, 75) })
    .toBuffer()

  return {
    main,
    thumb,
    format: metadata.format,
    width: metadata.width,
    height: metadata.height,
    bytes: main.length,
  }
}
