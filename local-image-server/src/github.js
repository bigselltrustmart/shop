/**
 * GitHub Contents API client. The token stays in this process only.
 * Every write sends the current file SHA, so a concurrent change is detected
 * instead of overwritten.
 */

export class GitHubError extends Error {
  constructor(message, status, details) {
    super(message)
    this.status = status
    this.details = details
  }
}

export function createGitHubClient({ token, owner, repo, branch, apiBase = 'https://api.github.com', fetchImpl = fetch }) {
  const base = `${apiBase.replace(/\/+$/, '')}/repos/${owner}/${repo}/contents`
  const headers = {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'bigsell-trustmart-content-server',
  }

  async function request(path, options = {}) {
    const response = await fetchImpl(`${base}/${encodeURI(path)}`, {
      ...options,
      headers: { ...headers, ...(options.headers || {}) },
    })
    if (response.status === 404 && options.allowMissing) return null
    const text = await response.text()
    let data = null
    if (text) {
      try {
        data = JSON.parse(text)
      } catch {
        data = null
      }
    }
    if (!response.ok) {
      const message = data?.message || `GitHub answered with status ${response.status}.`
      throw new GitHubError(message, response.status, data)
    }
    return data
  }

  return {
    async getFile(path) {
      const data = await request(`${path}?ref=${encodeURIComponent(branch)}`, { allowMissing: true })
      if (!data) return null
      if (Array.isArray(data)) throw new GitHubError(`${path} is a folder, not a file.`, 400)
      return {
        content: Buffer.from(data.content.replace(/\n/g, ''), 'base64').toString('utf8'),
        sha: data.sha,
        path: data.path,
      }
    },

    async getJson(path) {
      const file = await this.getFile(path)
      if (!file) return null
      return { ...file, json: JSON.parse(file.content) }
    },

    async putFile(path, buffer, message, sha) {
      const data = await request(path, {
        method: 'PUT',
        body: JSON.stringify({
          message,
          content: Buffer.from(buffer).toString('base64'),
          branch,
          ...(sha ? { sha } : {}),
        }),
      })
      return { sha: data.content.sha, commit: data.commit?.sha || null, path: data.content.path }
    },

    async deleteFile(path, message, sha) {
      const data = await request(path, {
        method: 'DELETE',
        body: JSON.stringify({ message, sha, branch }),
      })
      return { commit: data.commit?.sha || null }
    },
  }
}

/**
 * Read, change and write one JSON file.
 * A 409/422 conflict means someone else changed the file: read again and retry.
 */
export async function updateJsonFile(client, path, message, mutate, attempts = 3) {
  let lastError = null
  for (let attempt = 1; attempt <= attempts; attempt++) {
    const file = await client.getJson(path)
    if (!file) throw new GitHubError(`File not found: ${path}`, 404)
    const result = mutate(file.json)
    if (result === null) return { changed: false, path }
    const next = `${JSON.stringify(result, null, 2)}\n`
    try {
      const written = await client.putFile(path, next, message, file.sha)
      return { changed: true, ...written }
    } catch (error) {
      lastError = error
      const conflict = error.status === 409 || error.status === 422
      if (!conflict || attempt === attempts) throw error
      await new Promise((resolve) => setTimeout(resolve, 250 * attempt))
    }
  }
  throw lastError
}
