import express from 'express'
import 'dotenv/config'
import { loadConfig, LOCAL_HOST } from './config.js'
import { createGitHubClient } from './github.js'
import { createApiRouter, authMiddleware, corsMiddleware, createSessionStore, keyMatches } from './api.js'

let config
try {
  config = loadConfig()
} catch (error) {
  console.error(error.message)
  console.error('Copy local-image-server/.env.example to local-image-server/.env and fill the values.')
  process.exit(1)
}

const app = express()
app.disable('x-powered-by')
app.use(express.json({ limit: '1mb' }))
app.use(corsMiddleware(config))

const sessions = createSessionStore()
const loginAttempts = { count: 0, resetAt: 0 }
app.post('/api/session', (req, res) => {
  const now = Date.now()
  if (now > loginAttempts.resetAt) {
    loginAttempts.count = 0
    loginAttempts.resetAt = now + 15 * 60 * 1000
  }
  if (loginAttempts.count >= 10) {
    return res.status(429).json({ ok: false, message: 'Too many wrong keys. Wait 15 minutes.' })
  }
  const key = String(req.body?.key || '')
  if (!keyMatches(config, key)) {
    loginAttempts.count += 1
    return res.status(401).json({ ok: false, message: 'The admin key is wrong.' })
  }
  loginAttempts.count = 0
  res.json({ ok: true, ...sessions.create() })
})
app.use(authMiddleware(config))

const github = createGitHubClient(config.github)
app.use('/api', createApiRouter({ config, github }))

app.use((req, res) => res.status(404).json({ ok: false, message: 'Unknown route.' }))
app.use((error, req, res, next) => {
  const status = error.status && error.status >= 400 && error.status < 600 ? error.status : 400
  const message = error.message || 'The content server could not complete the request.'
  console.error(`[content-server] ${status}: ${message}`)
  res.status(status).json({ ok: false, message })
})

app.listen(config.port, LOCAL_HOST, () => {
  console.log(`Content server on http://${LOCAL_HOST}:${config.port}`)
  console.log(`GitHub: ${config.github.owner}/${config.github.repo}@${config.github.branch}`)
})
