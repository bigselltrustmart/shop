import { useState } from 'react'
import { connectContentServer, contentServerUrl, isContentConnected, pingContentServer } from '../services/content.js'
import { Button } from '../components/ui.jsx'
import { Notice, Panel } from './shared.jsx'

export function useContentConnection() {
  const [connected, setConnected] = useState(isContentConnected())
  return { connected, setConnected }
}

export default function ContentConnect({ onConnected }) {
  const [key, setKey] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function onSubmit(event) {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      const reachable = await pingContentServer()
      if (!reachable) throw new Error(`No answer from ${contentServerUrl}. Run "npm start" in local-image-server.`)
      await connectContentServer(key)
      setKey('')
      onConnected()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Panel title="Connect the local content server" description={`Server address: ${contentServerUrl}`}>
      <form onSubmit={onSubmit} className="max-w-md space-y-3">
        <div>
          <label htmlFor="contentKey" className="label">
            Admin key (from local-image-server/.env)
          </label>
          <input
            id="contentKey"
            type="password"
            value={key}
            onChange={(event) => setKey(event.target.value)}
            className={`input ${error ? 'input-error' : ''}`}
            autoComplete="off"
          />
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <Button type="submit" disabled={busy || !key}>
          {busy ? 'Connecting…' : 'Connect'}
        </Button>
      </form>
      <div className="mt-4">
        <Notice tone="warn" title="Local server only">
          The server must run on your Windows laptop. It is not needed for the shop, cart or checkout. The key becomes a short session in this tab only.
        </Notice>
      </div>
    </Panel>
  )
}
