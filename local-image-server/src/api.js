import crypto from 'node:crypto'
import express from 'express'
import multer from 'multer'
import { safeSegment, resolveRepoPath } from './config.js'
import { imageFileName, processImage } from './images.js'
import { updateJsonFile } from './github.js'

const CATALOGUE_FILES = {
  products: 'paths.products',
  categories: 'paths.categories',
  settings: 'paths.settings',
}

function productView(product, extra = {}) {
  return {
    id: product.id,
    slug: product.slug,
    name: product.name,
    categoryId: product.categoryId,
    sku: product.sku,
    price: product.price,
    salePrice: product.salePrice,
    stockStatus: product.stockStatus,
    status: product.status,
    images: product.images || [],
    ...extra,
  }
}

function validateProduct(product, products, categories) {
  const problems = []
  if (!product || typeof product !== 'object') return ['The product payload is missing.']
  if (!product.id) problems.push('Product id is required.')
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(product.slug || '')) problems.push('Slug must be lowercase words joined by dashes.')
  if (!product.name || String(product.name).trim().length < 2) problems.push('Product name is required.')
  if (!categories.some((category) => category.id === product.categoryId)) problems.push('Category does not exist.')
  if (!Number.isFinite(Number(product.price)) || Number(product.price) < 0) problems.push('Price must be zero or more.')
  if (product.salePrice != null && Number(product.salePrice) > Number(product.price)) problems.push('Sale price cannot be higher than the price.')
  if (!Array.isArray(product.images) || product.images.length === 0) problems.push('At least one image is required.')
  if (!['in_stock', 'out_of_stock', 'preorder'].includes(product.stockStatus)) problems.push('Stock status is not valid.')
  if (!['draft', 'published', 'archived'].includes(product.status)) problems.push('Publish status is not valid.')
  const clash = products.find((item) => item.id !== product.id && (item.slug === product.slug || (product.sku && item.sku === product.sku)))
  if (clash) problems.push(`Slug or SKU is already used by ${clash.id}.`)
  return problems
}

export function createApiRouter({ config, github }) {
  const router = express.Router()
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: config.limits.maxUploadMb * 1024 * 1024, files: config.limits.maxFiles },
    fileFilter: (req, file, done) => {
      if (file.fieldname !== 'images') return done(new Error('Send images in the "images" field.'))
      done(null, true)
    },
  })

  router.get('/health', (req, res) => {
    res.json({ ok: true, service: 'BigSell TrustMart content server', github: `${config.github.owner}/${config.github.repo}@${config.github.branch}` })
  })

  router.get('/catalogue/:file', async (req, res, next) => {
    try {
      const key = req.params.file
      if (!CATALOGUE_FILES[key]) return res.status(404).json({ ok: false, message: 'Unknown catalogue file.' })
      const path = config.paths[key]
      const file = await github.getJson(path)
      if (!file) return res.status(404).json({ ok: false, message: 'File not found on GitHub.' })
      res.json({ ok: true, file: path, sha: file.sha, content: file.json })
    } catch (error) {
      next(error)
    }
  })

  router.put('/catalogue/:file', async (req, res, next) => {
    try {
      const key = req.params.file
      if (!CATALOGUE_FILES[key]) return res.status(404).json({ ok: false, message: 'Unknown catalogue file.' })
      const path = config.paths[key]
      const { content, sha, message } = req.body || {}
      if (!content) return res.status(400).json({ ok: false, message: 'Send the new content.' })
      if (!sha) return res.status(400).json({ ok: false, message: 'Send the current file sha to prevent overwriting a newer change.' })

      if (key === 'products') {
        const categories = await github.getJson(config.paths.categories)
        const nextProducts = content
        if (!Array.isArray(nextProducts)) return res.status(400).json({ ok: false, message: 'Products must be a list.' })
        const ids = new Set()
        const slugs = new Set()
        for (const product of nextProducts) {
          if (ids.has(product.id)) return res.status(400).json({ ok: false, message: `Duplicate product id ${product.id}.` })
          if (slugs.has(product.slug)) return res.status(400).json({ ok: false, message: `Duplicate slug ${product.slug}.` })
          ids.add(product.id)
          slugs.add(product.slug)
          const problems = validateProduct(product, nextProducts, categories?.json || [])
          if (problems.length) return res.status(400).json({ ok: false, message: 'The product data has errors.', problems })
        }
      }

      let written
      try {
        written = await github.putFile(
          path,
          `${JSON.stringify(content, null, 2)}\n`,
          String(message || `Update ${path} from the local content server`).slice(0, 120),
          sha
        )
      } catch (error) {
        if (error.status === 409 || error.status === 422) {
          return res.status(409).json({ ok: false, message: 'The file changed since it was loaded. Reload it and try again.' })
        }
        throw error
      }
      res.json({ ok: true, file: path, sha: written.sha, commit: written.commit })
    } catch (error) {
      next(error)
    }
  })

  router.post('/products/:id/images', upload.array('images'), async (req, res, next) => {
    try {
      const id = safeSegment(req.params.id, 'Product id')
      if (!req.files || req.files.length === 0) return res.status(400).json({ ok: false, message: 'Choose at least one image.' })

      const file = await github.getJson(config.paths.products)
      if (!file) return res.status(404).json({ ok: false, message: 'Products file not found on GitHub.' })
      const product = file.json.find((item) => item.id === id)
      if (!product) return res.status(404).json({ ok: false, message: 'Product not found in the catalogue.' })

      const usedNumbers = (product.images || [])
        .map((path) => Number(String(path).match(/-(\d+)\.webp$/)?.[1] || 0))
        .filter((value) => value > 0)
      let next = usedNumbers.length ? Math.max(...usedNumbers) + 1 : 1

      const uploaded = []
      for (const fileData of req.files) {
        const processed = await processImage(fileData.buffer, {
          maxWidth: config.limits.imageMaxWidth,
          quality: config.limits.imageQuality,
          maxBytes: config.limits.maxUploadMb * 1024 * 1024,
        })
        let name = imageFileName(product, next)
        let repoPath = `${config.paths.imageDir}/${name}`
        // Retry when an unreferenced file already has this name.
        for (let attempt = 0; attempt < 3; attempt++) {
          try {
            await github.putFile(repoPath, processed.main, `Add image ${name} for ${product.id}`, null)
            break
          } catch (error) {
            if (attempt === 2) throw error
            next += 1
            name = imageFileName(product, next)
            repoPath = `${config.paths.imageDir}/${name}`
          }
        }
        uploaded.push({
          name,
          repoPath,
          // The product JSON uses a path relative to public/.
          imageUrl: `images/products/${name}`,
          width: processed.width,
          height: processed.height,
          bytes: processed.bytes,
        })
        next += 1
      }

      const publicPaths = uploaded.map((item) => item.imageUrl)
      let update
      try {
        update = await updateJsonFile(
          github,
          config.paths.products,
          `Add ${uploaded.length} image(s) to ${product.id}`,
          (products) => {
            const item = products.find((entry) => entry.id === id)
            if (!item) throw new Error('Product disappeared from the catalogue during upload.')
            item.images = [...(item.images || []), ...publicPaths]
            return products
          }
        )
      } catch (error) {
        if (error.status === 409 || error.status === 422) {
          return res.status(409).json({
            ok: false,
            message: 'The product file changed during the upload. The image files are saved; reload and add them again if they are missing.',
          })
        }
        throw error
      }

      const fresh = await github.getJson(config.paths.products)
      const saved = fresh.json.find((item) => item.id === id)
      res.status(201).json({
        ok: true,
        uploaded,
        images: saved.images,
        product: productView(saved),
        commit: update.commit,
      })
    } catch (error) {
      next(error)
    }
  })

  router.delete('/products/:id/images', async (req, res, next) => {
    try {
      const id = safeSegment(req.params.id, 'Product id')
      // The product JSON stores paths relative to public/ (images/products/...).
      const imagePath = String(req.body?.path || '').replace(/^\/+/, '')
      if (!imagePath.startsWith('images/products/')) {
        return res.status(400).json({ ok: false, message: 'That image is not a product image.' })
      }
      const repoPath = `public/${imagePath}`
      const file = await github.getJson(config.paths.products)
      const product = file.json.find((item) => item.id === id)
      if (!product) return res.status(404).json({ ok: false, message: 'Product not found.' })
      if (!product.images.includes(imagePath) && !product.images.includes(`/${imagePath}`)) {
        return res.status(400).json({ ok: false, message: 'This product does not use that image.' })
      }
      if (product.images.length === 1) {
        return res.status(400).json({ ok: false, message: 'A published product needs at least one image. Add a new image first.' })
      }
      const usedElsewhere = file.json.some((item) => item.id !== id && item.images.some((path) => path.replace(/^\/+/, '') === imagePath))
      if (usedElsewhere) return res.status(400).json({ ok: false, message: 'Another product also uses this image.' })

      const update = await updateJsonFile(
        github,
        config.paths.products,
        `Remove image from ${product.id}`,
        (products) => {
          const item = products.find((entry) => entry.id === id)
          item.images = item.images.filter((path) => path !== imagePath && path !== `/${imagePath}`)
          return products
        }
      )

      let fileDeleted = false
      try {
        const repoFile = await github.getFile(repoPath)
        if (repoFile) {
          await github.deleteFile(repoPath, `Delete unused image ${repoPath}`, repoFile.sha)
          fileDeleted = true
        }
      } catch (error) {
        // The JSON reference is gone; an orphan file is safe to leave.
        req.log?.warn?.({ err: error }, 'image file delete failed')
      }

      const fresh = await github.getJson(config.paths.products)
      const saved = fresh.json.find((item) => item.id === id)
      res.json({ ok: true, images: saved ? saved.images : [], fileDeleted, commit: update.commit })
    } catch (error) {
      next(error)
    }
  })

  router.put('/products/:id', async (req, res, next) => {
    try {
      const id = safeSegment(req.params.id, 'Product id')
      const product = req.body?.product
      const sha = req.body?.sha
      if (!product) return res.status(400).json({ ok: false, message: 'Send the product.' })
      if (!sha) return res.status(400).json({ ok: false, message: 'Send the current products file sha.' })
      if (product.id !== id) return res.status(400).json({ ok: false, message: 'The product id does not match the URL.' })

      const categories = await github.getJson(config.paths.categories)
      const file = await github.getJson(config.paths.products)
      if (!file) return res.status(404).json({ ok: false, message: 'Products file not found.' })
      const problems = validateProduct(product, file.json, categories?.json || [])
      if (problems.length) return res.status(400).json({ ok: false, message: 'The product data has errors.', problems })

      let written
      try {
        written = await github.putFile(
          config.paths.products,
          `${JSON.stringify(file.json.map((item) => (item.id === id ? product : item)), null, 2)}\n`,
          `Update ${id} from the local content server`,
          sha
        )
      } catch (error) {
        if (error.status === 409 || error.status === 422) {
          return res
            .status(409)
            .json({ ok: false, message: 'The products file changed since it was loaded. Press "Reload from GitHub" and try again.' })
        }
        throw error
      }
      res.json({ ok: true, product, sha: written.sha, commit: written.commit })
    } catch (error) {
      next(error)
    }
  })

  return router
}

const sessions = new Map()
const SESSION_MS = 2 * 60 * 60 * 1000

export function createSessionStore() {
  return {
    create() {
      const token = crypto.randomBytes(32).toString('hex')
      sessions.set(token, Date.now() + SESSION_MS)
      return { token, expiresAt: new Date(Date.now() + SESSION_MS).toISOString() }
    },
    valid(token) {
      const expiry = sessions.get(String(token || ''))
      if (!expiry) return false
      if (expiry < Date.now()) {
        sessions.delete(String(token))
        return false
      }
      return true
    },
    revoke(token) {
      sessions.delete(String(token || ''))
    },
  }
}

export function keyMatches(config, key) {
  if (!key || key.length !== config.adminKey.length) return false
  const a = Buffer.from(key)
  const b = Buffer.from(config.adminKey)
  return a.length === b.length && crypto.timingSafeEqual(a, b)
}

export function authMiddleware(config) {
  return (req, res, next) => {
    if (req.path === '/health' || req.path === '/api/health') return next()
    const sessionToken = String(req.get('x-content-token') || '')
    if (sessionToken) {
      if (!createSessionStore().valid(sessionToken)) {
        return res.status(401).json({ ok: false, message: 'This content session is not valid. Connect again.' })
      }
      return next()
    }
    const key = String(req.get('x-admin-key') || '')
    if (!keyMatches(config, key)) {
      return res.status(401).json({ ok: false, message: 'The admin key is missing or wrong.' })
    }
    next()
  }
}

export function corsMiddleware(config) {
  return (req, res, next) => {
    const origin = req.get('origin')
    if (origin) {
      if (!config.allowedOrigins.includes(origin)) {
        return res.status(403).json({ ok: false, message: 'This origin is not allowed to use the content server.' })
      }
      res.setHeader('Access-Control-Allow-Origin', origin)
      res.setHeader('Vary', 'Origin')
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Admin-Key, X-Content-Token')
      res.setHeader('Access-Control-Allow-Methods', 'GET, PUT, POST, DELETE, OPTIONS')
    }
    if (req.method === 'OPTIONS') return res.sendStatus(204)
    next()
  }
}
