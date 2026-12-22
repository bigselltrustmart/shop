import { useEffect, useState } from 'react'
import { getCatalogue, isContentConnected, saveCatalogue, disconnectContentServer } from '../services/content.js'
import { isAdminServiceConfigured } from '../services/admin.js'
import { contentServerUrl } from '../services/content.js'
import { Button, ErrorState, Spinner } from '../components/ui.jsx'
import { Link } from 'react-router-dom'
import { AdminHeading, Notice, Panel } from './shared.jsx'
import ContentConnect from './ContentConnect.jsx'

function JsonFileEditor({ file, title, description }) {
  const [connected, setConnected] = useState(isContentConnected())
  const [state, setState] = useState({ status: 'idle', sha: '', text: '', error: '' })
  const [save, setSave] = useState({ busy: false, message: '', ok: false })

  function load() {
    setState((current) => ({ ...current, status: 'loading', error: '' }))
    getCatalogue(file)
      .then((data) =>
        setState({ status: 'done', sha: data.sha, text: JSON.stringify(data.content, null, 2), error: '' })
      )
      .catch((error) => {
        if (!isContentConnected()) {
          setConnected(false)
          return
        }
        setState({ status: 'error', sha: '', text: '', error: error.message })
      })
  }

  useEffect(() => {
    if (connected) load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connected, file])

  async function onSave(event) {
    event.preventDefault()
    setSave({ busy: true, message: '', ok: false })
    let content
    try {
      content = JSON.parse(state.text)
    } catch (error) {
      setSave({ busy: false, message: `JSON error: ${error.message}`, ok: false })
      return
    }
    try {
      const result = await saveCatalogue(file, {
        content,
        sha: state.sha,
        message: `Update ${file} from the admin panel`,
      })
      setState((current) => ({ ...current, sha: result.sha }))
      setSave({ busy: false, message: 'Saved to GitHub. The site rebuilds on the next Actions run.', ok: true })
    } catch (error) {
      setSave({
        busy: false,
        message: error.problems?.length ? error.problems.join(' ') : error.message,
        ok: false,
      })
    }
  }

  if (!connected) {
    return (
      <>
        <AdminHeading title={title} subtitle={description} />
        <ContentConnect onConnected={() => setConnected(true)} />
      </>
    )
  }

  return (
    <>
      <AdminHeading
        title={title}
        subtitle={description}
        actions={
          <Button size="sm" variant="outline" onClick={load}>
            Reload from GitHub
          </Button>
        }
      />
      {state.status === 'loading' && <Spinner label="Loading file" />}
      {state.status === 'error' && (
        <ErrorState title="Could not load the file" body={state.error} action={<Button size="sm" onClick={load}>Try again</Button>} />
      )}
      {state.status === 'done' && (
        <Panel title={`data/${file}.json`} description="Edit the JSON, then save. The current file sha prevents overwriting another change.">
          <form onSubmit={onSave} className="space-y-3">
            <textarea
              aria-label={`${title} JSON`}
              value={state.text}
              onChange={(event) => setState({ ...state, text: event.target.value })}
              rows={22}
              spellCheck={false}
              className="w-full rounded-lg border border-black/15 bg-[#fbfbf8] p-3 font-mono text-xs leading-relaxed"
            />
            {save.message && <Notice tone={save.ok ? 'ok' : 'error'}>{save.message}</Notice>}
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={save.busy}>
                {save.busy ? 'Saving…' : 'Save to GitHub'}
              </Button>
              <Button type="button" variant="outline" onClick={load} disabled={save.busy}>
                Discard changes
              </Button>
            </div>
          </form>
        </Panel>
      )}
    </>
  )
}

export function CategoriesPage() {
  return <JsonFileEditor file="categories" title="Categories" description="Names, slugs, order and publish state for the five categories." />
}

export function SettingsPage() {
  const [connected, setConnected] = useState(isContentConnected())

  return (
    <>
      <JsonFileEditor file="settings" title="Settings" description="Store contact, delivery charges, policies and the hero banner." />

      <div className="mt-5 grid gap-4 md:grid-cols-2">
        <Panel title="Order service" description="Google Apps Script + Google Sheets">
          <p className="text-sm">
            Status:{' '}
            <strong className={isAdminServiceConfigured ? 'text-emerald-700' : 'text-amber-700'}>
              {isAdminServiceConfigured ? 'Configured in this build' : 'Not connected'}
            </strong>
          </p>
          <p className="mt-2 text-xs text-black/55">
            The order endpoint comes from VITE_ORDER_ENDPOINT at build time. Admin login, orders, customers and invoices read from there.
          </p>
          <Link to="/admin/orders" className="link-muted mt-3 inline-block text-sm">
            Open orders
          </Link>
        </Panel>

        <Panel title="Content server" description={`Local API at ${contentServerUrl}`}>
          <p className="text-sm">
            Status:{' '}
            <strong className={connected ? 'text-emerald-700' : 'text-amber-700'}>
              {connected ? 'Connected in this tab' : 'Off'}
            </strong>
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {connected ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  disconnectContentServer()
                  setConnected(false)
                }}
              >
                Disconnect
              </Button>
            ) : (
              <ContentConnect onConnected={() => setConnected(true)} />
            )}

          </div>
        </Panel>
      </div>

      <div className="mt-4">
        <Notice tone="warn" title="Secrets stay out of this site">
          The GitHub token lives only in local-image-server/.env. The admin password hash lives in Apps Script Script Properties. Do not paste either one into a product field, a settings field or a commit.
        </Notice>
      </div>
    </>
  )
}
