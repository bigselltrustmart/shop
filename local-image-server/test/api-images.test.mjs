import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import express from 'express'
import sharp from 'sharp'
import { createApiRouter } from '../src/api.js'
import products from '../../data/products.json' with { type: 'json' }
import categories from '../../data/categories.json' with { type: 'json' }

/**
 * The image route must store repo paths (public/images/...) but write the
 * product JSON paths that the website can load (images/...).
 */
function fixture() {
  const writes = []
  const deletes = []
  const store = new Map([
    ['data/products.json', { sha: 'sha-products-1', json: JSON.parse(JSON.stringify(products)) }],
    ['data/categories.json', { sha: 'sha-categories-1', json: JSON.parse(JSON.stringify(categories)) }],
  ])
  let counter = 1
  const github = {
    async getJson(path) {
      const file = store.get(path)
      return file ? { sha: file.sha, json: JSON.parse(JSON.stringify(file.json)), path } : null
    },
    async getFile(path) {
      return { sha: 'file-sha', content: '' }
    },
    async putFile(path, buffer, message) {
      writes.push({ path, bytes: Buffer.from(buffer).length, message })
      counter += 1
      if (store.has(path)) {
        store.get(path).json = JSON.parse(buffer.toString())
        store.get(path).sha = `sha-${counter}`
      }
      return { sha: `sha-${counter}`, commit: 'commit-1', path }
    },
    async deleteFile(path) {
      deletes.push(path)
      return { commit: 'commit-2' }
    },
  }
  return {
    github,
    writes,
    deletes,
    setImages(id, images) {
      const file = store.get('data/products.json')
      file.json.find((item) => item.id === id).images = images
    },
  }
}

async function startServer(github) {
  const config = {
    adminKey: 'test-key-1234567890',
    allowedOrigins: ['http://127.0.0.1:5173'],
    github: { owner: 'o', repo: 'r', branch: 'main', prefix: '' },
    limits: { maxUploadMb: 5, maxFiles: 4, imageMaxWidth: 800, imageQuality: 80 },
    paths: {
      products: 'data/products.json',
      categories: 'data/categories.json',
      settings: 'data/settings.json',
      imageDir: 'public/images/products',
    },
  }
  const app = express()
  app.use(express.json())
  app.use('/api', createApiRouter({ config, github }))
  app.use((error, req, res, next) => res.status(400).json({ ok: false, message: error.message }))
  const server = http.createServer(app)
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const base = `http://127.0.0.1:${server.address().port}`
  return { base, close: () => new Promise((resolve) => server.close(resolve)) }
}

test('upload stores the file under public/ and the JSON path under images/', async () => {
  const { github, writes } = fixture()
  const server = await startServer(github)
  try {
    const photo = await sharp({ create: { width: 900, height: 700, channels: 3, background: '#FFD629' } })
      .jpeg()
      .toBuffer()
    const form = new FormData()
    form.append('images', new Blob([photo], { type: 'image/jpeg' }), 'photo.jpg')

    const response = await fetch(`${server.base}/api/products/PRD-1001/images`, { method: 'POST', body: form })
    const body = await response.json()
    assert.equal(response.status, 201, JSON.stringify(body))
    assert.equal(typeof body.sha, 'string', 'upload must return the fresh products file sha')
    assert.equal(body.uploaded.length, 1)
    assert.equal(body.uploaded[0].repoPath, 'public/images/products/gel-pen-set-1.webp')
    assert.ok(
      body.images.includes('images/products/gel-pen-set-1.webp'),
      'product JSON must keep a path relative to public/'
    )
    assert.equal(body.images.filter((path) => path.includes('gel-pen-set-1')).length, 1)
    assert.ok(writes.some((write) => write.path === 'public/images/products/gel-pen-set-1.webp'))
    assert.equal(writes.some((write) => write.path.startsWith('images/')), false, 'no file is written outside public/')
  } finally {
    await server.close()
  }
})

test('delete removes the JSON reference and the repo file', async () => {
  const { github, deletes, setImages } = fixture()
  const server = await startServer(github)
  try {
    setImages('PRD-1001', ['images/products/gel-pen-set.jpg', 'images/products/gel-pen-set-1.webp'])

    const response = await fetch(`${server.base}/api/products/PRD-1001/images`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: 'images/products/gel-pen-set-1.webp' }),
    })
    const body = await response.json()
    assert.equal(response.status, 200, JSON.stringify(body))
    assert.deepEqual(body.images, ['images/products/gel-pen-set.jpg'])
    assert.equal(body.fileDeleted, true)
    assert.deepEqual(deletes, ['public/images/products/gel-pen-set-1.webp'])
  } finally {
    await server.close()
  }
})

test('delete rejects a path outside the product image folder', async () => {
  const { github } = fixture()
  const server = await startServer(github)
  try {
    const response = await fetch(`${server.base}/api/products/PRD-1001/images`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: 'data/products.json' }),
    })
    assert.equal(response.status, 400)
  } finally {
    await server.close()
  }
})

test('upload rejects a file that is not an image', async () => {
  const { github } = fixture()
  const server = await startServer(github)
  try {
    const form = new FormData()
    form.append('images', new Blob([Buffer.from('<html>not an image</html>')], { type: 'image/jpeg' }), 'fake.jpg')
    const response = await fetch(`${server.base}/api/products/PRD-1001/images`, { method: 'POST', body: form })
    const body = await response.json()
    assert.equal(response.status, 400)
    assert.match(body.message, /Only JPEG, PNG and WebP/)
  } finally {
    await server.close()
  }
})
