/**
 * Calls to the local content server (images and product data).
 * The admin key is exchanged once for a short-lived session token.
 * Images and JSON go to GitHub through that server only; no token in this app.
 */
export const contentServerUrl = (import.meta.env.VITE_CONTENT_SERVER_URL || 'http://127.0.0.1:4317').replace(/\/+$/, '')
const TOKEN_KEY = 'trustmart-content-session'

export function getContentToken() {
  try {
    const raw = sessionStorage.getItem(TOKEN_KEY)
    if (!raw) return ''
    const session = JSON.parse(raw)
    if (!session?.token || !session?.expiresAt) return ''
    if (new Date(session.expiresAt).getTime() < Date.now()) {
      sessionStorage.removeItem(TOKEN_KEY)
      return ''
    }
    return session.token
  } catch {
    return ''
  }
}

export function isContentConnected() {
  return Boolean(getContentToken())
}

export function disconnectContentServer() {
  sessionStorage.removeItem(TOKEN_KEY)
}

async function parse(response) {
  const data = await response.json().catch(() => null)
  if (!response.ok || !data || data.ok !== true) {
    const error = new Error(data?.message || `The content server answered with status ${response.status}.`)
    error.problems = data?.problems || []
    if (response.status === 401) {
      disconnectContentServer()
      error.message = data?.message || 'The content server session ended. Connect again.'
    }
    throw error
  }
  return data
}

export async function connectContentServer(adminKey) {
  let response
  try {
    response = await fetch(`${contentServerUrl}/api/session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key: adminKey }),
    })
  } catch {
    throw new Error(`No answer from ${contentServerUrl}. Start the local content server and try again.`)
  }
  const data = await parse(response)
  sessionStorage.setItem(
    TOKEN_KEY,
    JSON.stringify({ token: data.token, expiresAt: data.expiresAt })
  )
  return data
}

async function contentFetch(path, options = {}) {
  const token = getContentToken()
  if (!token) throw new Error('Connect the local content server first.')
  let response
  try {
    response = await fetch(`${contentServerUrl}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        'X-Content-Token': token,
        ...(options.headers || {}),
      },
    })
  } catch {
    throw new Error(`No answer from ${contentServerUrl}. Is the local content server running?`)
  }
  return parse(response)
}

export async function pingContentServer() {
  try {
    const response = await fetch(`${contentServerUrl}/api/health`)
    return response.ok
  } catch {
    return false
  }
}

export function getCatalogue(file) {
  return contentFetch(`/api/catalogue/${file}`)
}

export function saveCatalogue(file, { content, sha, message }) {
  return contentFetch(`/api/catalogue/${file}`, {
    method: 'PUT',
    body: JSON.stringify({ content, sha, message }),
  })
}

export function updateProduct(product, sha) {
  return contentFetch(`/api/products/${encodeURIComponent(product.id)}`, {
    method: 'PUT',
    body: JSON.stringify({ product, sha }),
  })
}

/** Add a product. The server makes the id and writes data/products.json. */
export function createProduct(product) {
  return contentFetch('/api/products', {
    method: 'POST',
    body: JSON.stringify({ product }),
  })
}

/** Delete a product and its image files when no other product uses them. */
export function deleteProduct(productId) {
  return contentFetch(`/api/products/${encodeURIComponent(productId)}`, {
    method: 'DELETE',
  })
}

export function deleteProductImage(productId, imagePath) {
  return contentFetch(`/api/products/${encodeURIComponent(productId)}/images`, {
    method: 'DELETE',
    body: JSON.stringify({ path: imagePath }),
  })
}

/** Multipart upload with real per-batch progress. */
export function uploadProductImages(productId, files, onProgress) {
  const token = getContentToken()
  if (!token) return Promise.reject(new Error('Connect the local content server first.'))
  return new Promise((resolve, reject) => {
    const body = new FormData()
    for (const file of files) body.append('images', file)
    const request = new XMLHttpRequest()
    request.open('POST', `${contentServerUrl}/api/products/${encodeURIComponent(productId)}/images`)
    request.setRequestHeader('X-Content-Token', token)
    request.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) onProgress(Math.round((event.loaded / event.total) * 100))
    }
    request.onload = () => {
      let data = null
      try {
        data = JSON.parse(request.responseText)
      } catch {
        data = null
      }
      if (request.status >= 200 && request.status < 300 && data?.ok) {
        resolve(data)
      } else {
        if (request.status === 401) disconnectContentServer()
        const error = new Error(data?.message || `Upload failed with status ${request.status}.`)
        error.problems = data?.problems || []
        reject(error)
      }
    }
    request.onerror = () => reject(new Error(`No answer from ${contentServerUrl}. Is the content server running?`))
    request.send(body)
  })
}
