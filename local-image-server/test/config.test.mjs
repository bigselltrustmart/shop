import test from 'node:test'
import assert from 'node:assert/strict'
import { loadConfig, isLocalOrigin, safeSegment, resolveRepoPath } from '../src/config.js'

const env = {
  GITHUB_TOKEN: 'token',
  GITHUB_OWNER: 'owner',
  GITHUB_REPO: 'repo',
  GITHUB_BRANCH: 'main',
  ADMIN_KEY: 'a-long-admin-key',
  ALLOWED_ORIGINS: 'http://127.0.0.1:5173',
}

test('loadConfig reads values and rejects missing ones', () => {
  const config = loadConfig(env)
  assert.equal(config.port, 4317)
  assert.equal(config.github.prefix, '')
  assert.equal(config.github.apiBase, 'https://api.github.com')
  assert.equal(loadConfig({ ...env, GITHUB_CONTENT_PREFIX: '/shop/' }).github.prefix, 'shop/')
  assert.equal(loadConfig({ ...env, GITHUB_API_BASE: 'http://127.0.0.1:4455/' }).github.apiBase, 'http://127.0.0.1:4455')
  assert.throws(() => loadConfig({ ...env, GITHUB_TOKEN: '' }), /GITHUB_TOKEN/)
  assert.throws(() => loadConfig({ ...env, ADMIN_KEY: 'short' }), /ADMIN_KEY/)
  assert.throws(() => loadConfig({ ...env, ALLOWED_ORIGINS: '' }), /ALLOWED_ORIGINS/)
})

test('safeSegment blocks paths and odd characters', () => {
  assert.equal(safeSegment('PRD-1001'), 'PRD-1001')
  assert.throws(() => safeSegment('../secret'))
  assert.throws(() => safeSegment('bad/name'))
  assert.throws(() => safeSegment(''))
})

test('resolveRepoPath stays inside the repository', () => {
  assert.equal(resolveRepoPath('shop/', 'public/images/a.webp'), 'shop/public/images/a.webp')
  assert.throws(() => resolveRepoPath('shop/', '../../etc/passwd'))
})

test('isLocalOrigin allows only loopback http origins', () => {
  assert.equal(isLocalOrigin('http://127.0.0.1:5173'), true)
  assert.equal(isLocalOrigin('http://localhost:4317'), true)
  assert.equal(isLocalOrigin('https://evil.example'), false)
  assert.equal(isLocalOrigin(''), true)
})
