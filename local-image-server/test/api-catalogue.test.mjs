import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import express from 'express'
import { createApiRouter } from '../src/api.js'
import products from '../../data/products.json' with { type: 'json' }
import categories from '../../data/categories.json' with { type: 'json' }

/** Fixture: an in-memory GitHub with the real data files plus image files. */
function fixture() {
  const store = new Map([
    ['data/products.json', { sha: 'sha-products-1', json: JSON.parse(JSON.stringify(products)) }],
    ['data/categories.json', { sha: 'sha-categories-1', json: JSON.parse(JSON.stringify(categories)) }],
  ])
  let counter = 1
  const deleted = []
  const github = {
    async getJson(path) {
      const file = store.get(path)
      return file ? { sha: file.sha, json: JSON.parse(JSON.stringify(file.json)), path } : null
    },
    async getFile(path) {
      if (store.has(path)) return { sha: 'file-sha', content: '' }
      if (path.startsWith('public/images/products/')) return { sha: 'file-sha', content: '' }
      return null
    },
    async putFile(path, buffer, message) {
      counter += 1
      if (store.has(path)) {
        store.get(path).json = JSON.parse(buffer.toString())
        store.get(path).sha = `sha-${counter}`
      }
      return { sha: `sha-${counter}`, commit: 'commit-1', path }
    },
    async deleteFile(path) {
      deleted.push(path)
      return { commit: 'commit-2' }
    },
  }
  return { github, deleted, store }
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
  app.use((error, req, res, next) =>
    res.status(error.status || 400).json({ ok: false, message: error.message })
  )
  const server = http.createServer(app)
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const base = `http://127.0.0.1:${server.address().port}`
  return { base, close: () => new Promise((resolve) => server.close(resolve)) }
}

const json = (method, body) => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
})

const draft = {
  name: 'Bamboo Toothbrush',
  slug: 'bamboo-toothbrush',
  categoryId: 'CAT-001',
  price: 90,
  status: 'draft',
}

test('add product makes the next id and saves a draft without an image', async () => {
  const { github, store } = fixture()
  const server = await startServer(github)
  try {
    const response = await fetch(`${server.base}/api/products`, json('POST', { product: draft }))
    const body = await response.json()
    assert.equal(response.status, 201, JSON.stringify(body))
    const maxNumber = Math.max(...products.map((item) => Number(String(item.id).match(/(\d+)$/)[1])))
    assert.equal(body.product.id, `PRD-${maxNumber + 1}`)
    assert.deepEqual(body.product.images, [])
    assert.equal(body.product.seo.title, 'Bamboo Toothbrush — BigSell TrustMart')
    const saved = store.get('data/products.json').json
    assert.equal(saved.length, products.length + 1)
    assert.ok(saved.some((item) => item.slug === 'bamboo-toothbrush'))
  } finally {
    await server.close()
  }
})

test('add product rejects a published product without an image', async () => {
  const { github } = fixture()
  const server = await startServer(github)
  try {
    const response = await fetch(
      `${server.base}/api/products`,
      json('POST', { product: { ...draft, status: 'published' } })
    )
    const body = await response.json()
    assert.equal(response.status, 400)
    assert.match(body.problems.join(' '), /at least one image/)
  } finally {
    await server.close()
  }
})

test('add product rejects a slug that already exists', async () => {
  const { github } = fixture()
  const server = await startServer(github)
  try {
    const response = await fetch(`${server.base}/api/products`, json('POST', { product: { ...draft, slug: 'gel-pen-set' } }))
    const body = await response.json()
    assert.equal(response.status, 400)
    assert.match(body.problems.join(' '), /already used/)
  } finally {
    await server.close()
  }
})

test('delete product removes it and deletes only its unused image files', async () => {
  const { github, deleted, store } = fixture()
  const server = await startServer(github)
  try {
    const response = await fetch(`${server.base}/api/products/PRD-1001`, { method: 'DELETE' })
    const body = await response.json()
    assert.equal(response.status, 200, JSON.stringify(body))
    assert.equal(body.id, 'PRD-1001')
    assert.deepEqual(body.deletedImages, ['images/products/gel-pen-set.jpg'])
    assert.deepEqual(deleted, ['public/images/products/gel-pen-set.jpg'])
    assert.equal(store.get('data/products.json').json.some((item) => item.id === 'PRD-1001'), false)
  } finally {
    await server.close()
  }
})

test('delete product returns 404 for a missing id', async () => {
  const { github } = fixture()
  const server = await startServer(github)
  try {
    const response = await fetch(`${server.base}/api/products/PRD-9999`, { method: 'DELETE' })
    assert.equal(response.status, 404)
  } finally {
    await server.close()
  }
})

test('categories can be added and removed through the catalogue route', async () => {
  const { github, store } = fixture()
  const server = await startServer(github)
  try {
    const loaded = await (await fetch(`${server.base}/api/catalogue/categories`)).json()
    const nextNumber = Math.max(...loaded.content.map((item) => Number(String(item.id).match(/(\d+)$/)[1]))) + 1
    const nextId = `CAT-${String(nextNumber).padStart(3, '0')}`
    const added = [
      ...loaded.content,
      {
        id: nextId,
        slug: 'kitchen',
        name: 'Kitchen',
        description: 'Tools for the daily kitchen.',
        image: '',
        parentId: null,
        displayOrder: 6,
        status: 'published',
        seo: { title: 'Kitchen — BigSell TrustMart', description: 'Buy kitchen goods.' },
      },
    ]
    const save = await fetch(`${server.base}/api/catalogue/categories`, json('PUT', { content: added, sha: loaded.sha, message: 'Test add' }))
    const saved = await save.json()
    assert.equal(save.status, 200, JSON.stringify(saved))
    assert.equal(store.get('data/categories.json').json.length, categories.length + 1)

    const removed = added.filter((item) => item.id !== nextId)
    const del = await fetch(`${server.base}/api/catalogue/categories`, json('PUT', { content: removed, sha: saved.sha, message: 'Test remove' }))
    assert.equal(del.status, 200)
    assert.equal(store.get('data/categories.json').json.length, categories.length)
  } finally {
    await server.close()
  }
})

test('category save rejects a category still used by a product', async () => {
  const { github } = fixture()
  const server = await startServer(github)
  try {
    const loaded = await (await fetch(`${server.base}/api/catalogue/categories`)).json()
    const withoutStationery = loaded.content.filter((item) => item.id !== 'CAT-001')
    const response = await fetch(`${server.base}/api/catalogue/categories`, json('PUT', { content: withoutStationery, sha: loaded.sha, message: 'Test delete in use' }))
    const body = await response.json()
    assert.equal(response.status, 400)
    assert.match(body.problems.join(' '), /CAT-001 is used by/)
  } finally {
    await server.close()
  }
})

test('category save rejects a duplicate slug', async () => {
  const { github } = fixture()
  const server = await startServer(github)
  try {
    const loaded = await (await fetch(`${server.base}/api/catalogue/categories`)).json()
    const next = [...loaded.content, { ...loaded.content[0], id: 'CAT-099' }]
    const response = await fetch(`${server.base}/api/catalogue/categories`, json('PUT', { content: next, sha: loaded.sha, message: 'Test duplicate' }))
    const body = await response.json()
    assert.equal(response.status, 400)
    assert.match(body.problems.join(' '), /Duplicate category slug/)
  } finally {
    await server.close()
  }
})
