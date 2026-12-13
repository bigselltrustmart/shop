import path from 'node:path'

const number = (value, fallback) => {
  const parsed = Number(value)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback
}

function contentPrefix(value) {
  const cleaned = String(value || '').trim().replace(/^\/+|\/+$/g, '')
  return cleaned ? `${cleaned}/` : ''
}

export function loadConfig(env = process.env) {
  const required = ['GITHUB_TOKEN', 'GITHUB_OWNER', 'GITHUB_REPO']
  const missing = required.filter((key) => !env[key])
  if (missing.length > 0) {
    throw new Error(`Missing environment values: ${missing.join(', ')}. See .env.example.`)
  }
  if (!env.ADMIN_KEY || env.ADMIN_KEY.length < 16) {
    throw new Error('ADMIN_KEY must be set and at least 16 characters long.')
  }

  const origins = String(env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean)
  if (origins.length === 0) {
    throw new Error('ALLOWED_ORIGINS must list at least one origin.')
  }

  return {
    port: number(env.PORT, 4317),
    adminKey: env.ADMIN_KEY,
    allowedOrigins: origins,
    github: {
      token: env.GITHUB_TOKEN,
      owner: env.GITHUB_OWNER,
      repo: env.GITHUB_REPO,
      branch: env.GITHUB_BRANCH || 'main',
      prefix: contentPrefix(env.GITHUB_CONTENT_PREFIX),
      apiBase: (env.GITHUB_API_BASE || 'https://api.github.com').replace(/\/+$/, ''),
    },
    limits: {
      maxUploadMb: number(env.MAX_UPLOAD_MB, 12),
      maxFiles: number(env.MAX_FILES, 8),
      imageMaxWidth: number(env.IMAGE_MAX_WIDTH, 1200),
      imageQuality: number(env.IMAGE_QUALITY, 82),
    },
    paths: {
      products: 'data/products.json',
      categories: 'data/categories.json',
      settings: 'data/settings.json',
      imageDir: 'public/images/products',
    },
  }
}

/** Keep the server bound to the laptop only. */
export const LOCAL_HOST = '127.0.0.1'

export function isLocalOrigin(origin) {
  if (!origin) return true
  try {
    const url = new URL(origin)
    const localHosts = ['127.0.0.1', 'localhost', '[::1]']
    return url.protocol === 'http:' && localHosts.includes(url.hostname)
  } catch {
    return false
  }
}

/** Reject any value that could leave the allowed folder. */
export function safeSegment(value, label = 'value') {
  const text = String(value || '').trim()
  if (!text) throw new Error(`${label} is empty.`)
  if (!/^[A-Za-z0-9._-]+$/.test(text)) throw new Error(`${label} has characters that are not allowed.`)
  if (text.includes('..')) throw new Error(`${label} must not contain "..".`)
  return text
}

export function resolveRepoPath(prefix, relativePath) {
  const clean = String(relativePath).replace(/^\/+/, '')
  const full = path.posix.normalize(prefix + clean)
  if (full.startsWith('..') || path.posix.isAbsolute(full)) throw new Error('Path is outside the repository.')
  return full
}
