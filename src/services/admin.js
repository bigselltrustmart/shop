/**
 * Admin calls to the Apps Script service. The session token comes from the
 * login response and lives in sessionStorage; no password or secret is kept.
 */
const endpoint = (import.meta.env.VITE_ORDER_ENDPOINT || '').trim()
const SESSION_KEY = 'trustmart-admin-session'

export const isAdminServiceConfigured = Boolean(endpoint)

export function getAdminSession() {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY)
    if (!raw) return null
    const session = JSON.parse(raw)
    if (!session?.token) return null
    if (session.expiresAt && new Date(session.expiresAt).getTime() < Date.now()) {
      sessionStorage.removeItem(SESSION_KEY)
      return null
    }
    return session
  } catch {
    return null
  }
}

function saveSession(session) {
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(session))
}

export function clearAdminSession() {
  sessionStorage.removeItem(SESSION_KEY)
}

async function adminPost(body) {
  if (!isAdminServiceConfigured) {
    const error = new Error('The order service is not connected. Set VITE_ORDER_ENDPOINT.')
    error.code = 'NOT_CONFIGURED'
    throw error
  }
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(body),
    redirect: 'follow',
  })
  if (!response.ok) throw new Error(`The order service answered with status ${response.status}.`)
  const data = await response.json().catch(() => null)
  if (!data || data.ok !== true) {
    const error = new Error(data?.message || 'The admin request failed.')
    error.field = data?.field || null
    if (/sign in|session/i.test(error.message)) {
      clearAdminSession()
      error.code = 'SESSION'
    }
    throw error
  }
  return data
}

export async function adminLogin(password) {
  const data = await adminPost({ action: 'adminLogin', password })
  const session = { token: data.token, expiresAt: data.expiresAt, admin: data.admin }
  saveSession(session)
  return session
}

export async function adminLogout() {
  const session = getAdminSession()
  clearAdminSession()
  if (!session || !isAdminServiceConfigured) return
  try {
    await adminPost({ action: 'adminLogout', token: session.token })
  } catch {
    // The local session is already cleared.
  }
}

export async function adminCall(op, payload = {}) {
  const session = getAdminSession()
  if (!session) {
    const error = new Error('Sign in to the admin panel first.')
    error.code = 'SESSION'
    throw error
  }
  return adminPost({ action: 'admin', op, token: session.token, ...payload })
}

export const STATUS_FLOW = {
  New: ['Confirmed', 'Cancelled'],
  Confirmed: ['Processing', 'Cancelled'],
  Processing: ['Shipped', 'Cancelled'],
  Shipped: ['Delivered'],
  Delivered: [],
  Cancelled: [],
}
