/**
 * Local fake of the GitHub Contents API for the content server.
 *
 * It starts with the real data/*.json files in memory. PUT and DELETE change
 * only this memory: nothing is written to GitHub or to the working tree.
 *
 *   node scripts/fake-github.mjs        # http://127.0.0.1:4455
 *
 * Point the content server at it:
 *   GITHUB_API_BASE=http://127.0.0.1:4455 npm start
 */
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const PORT = Number(process.env.PORT) || 4455
const HOST = '127.0.0.1'
const MAX_BODY = 40 * 1024 * 1024

const files = new Map()

function shaFor(buffer) {
  return crypto.createHash('sha1').update(buffer).digest('hex').slice(0, 10)
}

function putFile(filePath, buffer) {
  const sha = shaFor(buffer)
  files.set(filePath, { buffer, sha })
  return sha
}

for (const name of ['products', 'categories', 'settings']) {
  putFile(`data/${name}.json`, fs.readFileSync(path.join(root, 'data', `${name}.json`)))
}

const imageDir = path.join(root, 'public', 'images', 'products')
if (fs.existsSync(imageDir)) {
  for (const name of fs.readdirSync(imageDir)) {
    const filePath = path.join(imageDir, name)
    if (fs.statSync(filePath).isFile()) {
      putFile(`public/images/products/${name}`, fs.readFileSync(filePath))
    }
  }
}

function send(res, status, body) {
  const text = JSON.stringify(body)
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': Buffer.byteLength(text) })
  res.end(text)
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > MAX_BODY) {
        reject(new Error('Body too large'))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}

function authorised(req) {
  const header = String(req.headers.authorization || '')
  return header.startsWith('Bearer ') && header.slice(7).trim().length > 0
}

const server = http.createServer(async (req, res) => {
  if (!authorised(req)) return send(res, 401, { message: 'Bad credentials' })

  const url = new URL(req.url, `http://${HOST}:${PORT}`)
  const match = url.pathname.match(/^\/repos\/([^/]+)\/([^/]+)\/contents\/(.+)$/)
  if (!match) return send(res, 404, { message: 'Not Found' })

  const filePath = decodeURIComponent(match[3])

  if (req.method === 'GET') {
    const file = files.get(filePath)
    if (!file) return send(res, 404, { message: 'Not Found' })
    return send(res, 200, {
      name: path.posix.basename(filePath),
      path: filePath,
      sha: file.sha,
      size: file.buffer.length,
      encoding: 'base64',
      content: file.buffer.toString('base64'),
    })
  }

  let body
  try {
    body = await readBody(req)
  } catch (error) {
    return send(res, 413, { message: error.message })
  }
  let payload
  try {
    payload = JSON.parse(body)
  } catch {
    return send(res, 400, { message: 'Invalid JSON' })
  }

  const current = files.get(filePath)

  if (req.method === 'PUT') {
    if (current && payload.sha !== current.sha) {
      return send(res, 409, { message: 'data/products.json does not match ' + current.sha })
    }
    if (!current && payload.sha) {
      return send(res, 422, { message: 'sha does not match' })
    }
    const buffer = Buffer.from(String(payload.content || ''), 'base64')
    const sha = putFile(filePath, buffer)
    console.log(`PUT ${filePath} ${buffer.length} bytes (${String(payload.message || '').slice(0, 60)})`)
    return send(res, current ? 200 : 201, {
      content: { path: filePath, sha },
      commit: { sha: shaFor(Buffer.from(`${filePath}:${sha}:${Date.now()}`)) },
    })
  }

  if (req.method === 'DELETE') {
    if (!current) return send(res, 404, { message: 'Not Found' })
    if (payload.sha !== current.sha) return send(res, 409, { message: 'sha does not match' })
    files.delete(filePath)
    console.log(`DELETE ${filePath}`)
    return send(res, 200, { commit: { sha: shaFor(Buffer.from(`${filePath}:${Date.now()}`)) } })
  }

  return send(res, 405, { message: 'Method not allowed' })
})

server.listen(PORT, HOST, () => {
  console.log(`Fake GitHub API: http://${HOST}:${PORT}`)
  console.log(`Files in memory: ${files.size}`)
})
