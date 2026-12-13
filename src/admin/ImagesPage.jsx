import { useEffect, useRef, useState } from 'react'
import { getCatalogue, deleteProductImage, isContentConnected, uploadProductImages } from '../services/content.js'
import { Button, ErrorState, Spinner } from '../components/ui.jsx'
import { assetUrl } from '../utils/format.js'
import { AdminHeading, Notice, Panel } from './shared.jsx'
import ContentConnect from './ContentConnect.jsx'

export default function ImagesPage() {
  const [connected, setConnected] = useState(isContentConnected())
  const [state, setState] = useState({ status: 'loading', products: [], sha: '', error: '' })
  const [productId, setProductId] = useState('')
  const [files, setFiles] = useState([])
  const [previews, setPreviews] = useState([])
  const [upload, setUpload] = useState({ busy: false, progress: 0, message: '', ok: false })
  const [removing, setRemoving] = useState('')
  const inputRef = useRef(null)

  function load() {
    if (!isContentConnected()) return
    setState((current) => ({ ...current, status: 'loading', error: '' }))
    getCatalogue('products')
      .then((data) => setState({ status: 'done', products: data.content, sha: data.sha, error: '' }))
      .catch((error) => {
        if (!isContentConnected()) {
          setConnected(false)
          return
        }
        setState({ status: 'error', products: [], sha: '', error: error.message })
      })
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connected])

  useEffect(() => {
    const urls = files.map((file) => URL.createObjectURL(file))
    setPreviews(urls)
    return () => urls.forEach((url) => URL.revokeObjectURL(url))
  }, [files])

  const product = state.products.find((item) => item.id === productId)

  async function onUpload(event) {
    event.preventDefault()
    if (!product || files.length === 0) return
    setUpload({ busy: true, progress: 0, message: '', ok: false })
    try {
      const result = await uploadProductImages(product.id, files, (progress) =>
        setUpload((current) => ({ ...current, progress }))
      )
      const nextProducts = state.products.map((item) =>
        item.id === product.id ? { ...item, images: result.images } : item
      )
      setState((current) => ({ ...current, products: nextProducts }))
      setFiles([])
      if (inputRef.current) inputRef.current.value = ''
      setUpload({
        busy: false,
        progress: 100,
        message: `${result.uploaded.length} image(s) added. GitHub commit ${String(result.commit || '').slice(0, 7)}.`,
        ok: true,
      })
    } catch (error) {
      if (!isContentConnected()) setConnected(false)
      setUpload({ busy: false, progress: 0, message: error.message, ok: false })
    }
  }

  async function onRemove(path) {
    if (!product) return
    if (!window.confirm('Remove this image from the product? The file is deleted when no other product uses it.')) return
    setRemoving(path)
    try {
      const result = await deleteProductImage(product.id, path)
      setState((current) => ({
        ...current,
        products: current.products.map((item) => (item.id === product.id ? { ...item, images: result.images } : item)),
      }))
      setUpload({ busy: false, progress: 0, message: 'Image removed from the product.', ok: true })
    } catch (error) {
      setUpload({ busy: false, progress: 0, message: error.message, ok: false })
    } finally {
      setRemoving('')
    }
  }

  if (!connected) {
    return (
      <>
        <AdminHeading title="Images" subtitle="Add photos to a product. The server makes WebP files and commits them to GitHub." />
        <ContentConnect onConnected={() => setConnected(true)} />
      </>
    )
  }

  return (
    <>
      <AdminHeading
        title="Images"
        subtitle="JPEG, PNG or WebP. Up to 8 files at a time, 12 MB each. Output is WebP, 1200 px wide."
        actions={
          <Button size="sm" variant="outline" onClick={load}>
            Reload from GitHub
          </Button>
        }
      />

      {state.status === 'loading' && <Spinner label="Loading products" />}
      {state.status === 'error' && (
        <ErrorState title="Could not load products" body={state.error} action={<Button size="sm" onClick={load}>Try again</Button>} />
      )}

      {state.status === 'done' && (
        <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
          <Panel title="Upload images">
            <form onSubmit={onUpload} className="space-y-3">
              <div>
                <label htmlFor="imageProduct" className="label">
                  Product
                </label>
                <select
                  id="imageProduct"
                  value={productId}
                  onChange={(event) => {
                    setProductId(event.target.value)
                    setFiles([])
                    setUpload({ busy: false, progress: 0, message: '', ok: false })
                  }}
                  className="input"
                >
                  <option value="">Select a product</option>
                  {state.products.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name} ({item.id})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="imageFiles" className="label">
                  Images
                </label>
                <input
                  ref={inputRef}
                  id="imageFiles"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  disabled={!productId || upload.busy}
                  onChange={(event) => setFiles([...event.target.files].slice(0, 8))}
                  className="block w-full text-sm"
                />
                <p className="mt-1 text-xs text-black/50">The server checks the file bytes, not the file name.</p>
              </div>

              {previews.length > 0 && (
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                  {previews.map((src, index) => (
                    <img key={src} src={src} alt={`New image ${index + 1}`} className="aspect-square w-full rounded-lg object-cover" />
                  ))}
                </div>
              )}

              {upload.busy && (
                <div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-black/10">
                    <div className="h-full bg-brand-magenta transition-all" style={{ width: `${upload.progress}%` }} />
                  </div>
                  <p className="mt-1 text-xs text-black/60">Uploading and making WebP… {upload.progress}%</p>
                </div>
              )}

              {upload.message && <Notice tone={upload.ok ? 'ok' : 'error'}>{upload.message}</Notice>}

              <Button type="submit" disabled={!product || files.length === 0 || upload.busy}>
                {upload.busy ? 'Uploading…' : `Upload ${files.length || ''} image${files.length === 1 ? '' : 's'}`}
              </Button>
            </form>
          </Panel>

          <Panel
            title={product ? `Current images · ${product.name}` : 'Current images'}
            description="A new image file appears on the live site after the next GitHub Actions deploy."
          >
            {!product && <p className="text-sm text-black/60">Select a product to see its images.</p>}
            {product && product.images.length === 0 && (
              <Notice tone="warn" title="No image">
                A published product needs at least one image.
              </Notice>
            )}
            {product && product.images.length > 0 && (
              <ul className="space-y-3">
                {product.images.map((path) => (
                  <li key={path} className="flex gap-3">
                    <img src={assetUrl(path)} alt="" className="h-20 w-20 rounded-lg object-cover" />
                    <div className="min-w-0 flex-1">
                      <p className="break-all text-xs text-black/60">{path}</p>
                      <button
                        type="button"
                        onClick={() => onRemove(path)}
                        disabled={Boolean(removing) || product.images.length === 1}
                        className="mt-1 text-xs font-semibold text-red-600 hover:underline disabled:text-black/30"
                      >
                        {removing === path ? 'Removing…' : 'Remove image'}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      )}
    </>
  )
}
