import test from 'node:test'
import assert from 'node:assert/strict'
import { updateJsonFile, GitHubError } from '../src/github.js'

function jsonClient(initial, conflicts = 0) {
  let content = JSON.stringify(initial, null, 2)
  let sha = 'sha-1'
  let version = 1
  let pendingConflicts = conflicts
  return {
    writes: 0,
    async getJson() {
      return { json: JSON.parse(content), sha, path: 'data/products.json' }
    },
    async putFile(path, buffer, message, sentSha) {
      if (pendingConflicts > 0) {
        pendingConflicts -= 1
        // Another writer changed the file between read and write.
        version += 1
        sha = `sha-${version}`
        throw new GitHubError('sha does not match', 409)
      }
      if (sentSha !== sha) throw new GitHubError('sha does not match', 409)
      this.writes += 1
      content = buffer.toString('utf8')
      version += 1
      sha = `sha-${version}`
      return { sha, commit: 'commit', path }
    },
  }
}

test('updateJsonFile writes the changed JSON once', async () => {
  const client = jsonClient([{ id: 'PRD-1', images: [] }])
  const result = await updateJsonFile(client, 'data/products.json', 'add image', (products) => {
    products[0].images.push('public/images/products/x-1.webp')
    return products
  })
  assert.equal(result.changed, true)
  assert.equal(client.writes, 1)
})

test('updateJsonFile reads again and retries after a conflict', async () => {
  const client = jsonClient([{ id: 'PRD-1', images: ['a.webp'] }], 1)
  const result = await updateJsonFile(client, 'data/products.json', 'add image', (products) => {
    products[0].images.push('b.webp')
    return products
  })
  assert.equal(result.changed, true)
  assert.equal(client.writes, 1)
})

test('updateJsonFile throws after the last conflict', async () => {
  const client = jsonClient([{ id: 'PRD-1' }], 5)
  await assert.rejects(
    () =>
      updateJsonFile(client, 'data/products.json', 'update', (products) => products, 2),
    (error) => error instanceof GitHubError && error.status === 409
  )
})

test('updateJsonFile skips the write when nothing changed', async () => {
  const client = jsonClient([{ id: 'PRD-1' }])
  const result = await updateJsonFile(client, 'data/products.json', 'no change', () => null)
  assert.equal(result.changed, false)
  assert.equal(client.writes, 0)
})
