import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getAdminSession } from '../services/admin.js'
import {
  createProduct,
  deleteProduct,
  deleteProductImage,
  getCatalogue,
  isContentConnected,
  updateProduct,
  uploadProductImages,
} from '../services/content.js'
import { Button, ErrorState, Spinner } from '../components/ui.jsx'
import { assetUrl } from '../utils/format.js'
import { AdminHeading, Field, Notice, Panel } from './shared.jsx'
import ContentConnect from './ContentConnect.jsx'

const EMPTY = {
  name: '',
  slug: '',
  categoryId: '',
  brand: '',
  sku: '',
  price: 0,
  salePrice: '',
  stockStatus: 'in_stock',
  stockQty: 0,
  status: 'draft',
  description: '',
  specs: [],
  seoTitle: '',
  seoDescription: '',
}

function specsToRows(specifications) {
  return Object.entries(specifications || {}).map(([key, value]) => ({ key, value: String(value ?? '') }))
}

function specsToObject(rows) {
  const result = {}
  for (const row of rows) {
    const key = String(row.key || '').trim()
    if (key) result[key] = String(row.value || '').trim()
  }
  return result
}

function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function toForm(product) {
  return {
    name: product.name || '',
    slug: product.slug || '',
    categoryId: product.categoryId || '',
    brand: product.brand || '',
    sku: product.sku || '',
    price: product.price ?? 0,
    salePrice: product.salePrice ?? '',
    stockStatus: product.stockStatus || 'in_stock',
    stockQty: product.stockQty ?? 0,
    status: product.status || 'draft',
    description: product.description || '',
    specs: specsToRows(product.specifications),
    seoTitle: product.seo?.title || '',
    seoDescription: product.seo?.description || '',
  }
}

function ProductImages({ product, onImages }) {
  const [files, setFiles] = useState([])
  const [upload, setUpload] = useState({ busy: false, progress: 0, message: '', ok: false })
  const [removing, setRemoving] = useState('')
  const inputRef = useRef(null)

  async function onUpload(event) {
    event.preventDefault()
    if (!product || files.length === 0) return
    setUpload({ busy: true, progress: 0, message: '', ok: false })
    try {
      const result = await uploadProductImages(product.id, files, (progress) =>
        setUpload((current) => ({ ...current, progress }))
      )
      onImages(result.images, result.sha)
      setFiles([])
      if (inputRef.current) inputRef.current.value = ''
      setUpload({
        busy: false,
        progress: 100,
        message: `${result.uploaded.length} image(s) added to GitHub.`,
        ok: true,
      })
    } catch (error) {
      setUpload({ busy: false, progress: 0, message: error.message, ok: false })
    }
  }

  async function onRemove(path) {
    if (!window.confirm('Remove this image from the product? The file is deleted when no other product uses it.')) return
    setRemoving(path)
    try {
      const result = await deleteProductImage(product.id, path)
      onImages(result.images, result.sha)
      setUpload({ busy: false, progress: 0, message: 'Image removed from the product.', ok: true })
    } catch (error) {
      setUpload({ busy: false, progress: 0, message: error.message, ok: false })
    } finally {
      setRemoving('')
    }
  }

  return (
    <Panel
      title="Product images"
      description="JPEG, PNG or WebP. Up to 8 files at a time, 12 MB each. Saved as WebP files on GitHub."
    >
      <div className="space-y-4">
        {product.images.length === 0 ? (
          <Notice tone="warn" title="No image yet">
            Add at least one image before you set the product to Published.
          </Notice>
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {product.images.map((path) => (
              <li key={path} className="rounded-lg border border-black/10 p-2">
                <img src={assetUrl(path)} alt="" className="aspect-square w-full rounded object-cover" />
                <p className="mt-1 break-all text-[11px] text-black/55">{path}</p>
                <button
                  type="button"
                  onClick={() => onRemove(path)}
                  disabled={Boolean(removing) || product.images.length === 1}
                  className="mt-1 text-xs font-semibold text-red-600 hover:underline disabled:text-black/30"
                >
                  {removing === path ? 'Removing…' : 'Remove image'}
                </button>
              </li>
            ))}
          </ul>
        )}

        <form onSubmit={onUpload} className="space-y-3">
          <div>
            <label htmlFor="pImages" className="label">
              Add images
            </label>
            <input
              ref={inputRef}
              id="pImages"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              disabled={upload.busy}
              onChange={(event) => setFiles([...event.target.files].slice(0, 8))}
              className="block w-full text-sm"
            />
          </div>
          {upload.busy && (
            <div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-black/10">
                <div className="h-full bg-brand-magenta transition-all" style={{ width: `${upload.progress}%` }} />
              </div>
              <p className="mt-1 text-xs text-black/60">Uploading and making WebP… {upload.progress}%</p>
            </div>
          )}
          {upload.message && <Notice tone={upload.ok ? 'ok' : 'error'}>{upload.message}</Notice>}
          <Button type="submit" size="sm" disabled={files.length === 0 || upload.busy}>
            {upload.busy ? 'Uploading…' : `Upload ${files.length || ''} image${files.length === 1 ? '' : 's'}`}
          </Button>
        </form>
      </div>
    </Panel>
  )
}

export default function ProductsPage() {
  const navigate = useNavigate()
  const [connected, setConnected] = useState(isContentConnected())
  const [state, setState] = useState({ status: 'idle', products: [], categories: [], sha: '', error: '' })
  const [selected, setSelected] = useState('')
  const [form, setForm] = useState(EMPTY)
  const [slugTouched, setSlugTouched] = useState(false)
  const [save, setSave] = useState({ busy: false, message: '', ok: false })
  const [page, setPage] = useState({ busy: false, message: '', ok: false })

  function load() {
    if (!isContentConnected()) return
    setState((current) => ({ ...current, status: 'loading', error: '' }))
    Promise.all([getCatalogue('products'), getCatalogue('categories')])
      .then(([productsData, categoriesData]) => {
        setState({
          status: 'done',
          products: productsData.content,
          categories: [...categoriesData.content].sort((a, b) => a.displayOrder - b.displayOrder),
          sha: productsData.sha,
          error: '',
        })
      })
      .catch((error) => {
        if (!isContentConnected()) {
          setConnected(false)
          return
        }
        setState({ status: 'error', products: [], categories: [], sha: '', error: error.message })
      })
  }

  useEffect(() => {
    if (!getAdminSession()) navigate('/admin/login', { replace: true })
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connected])

  const current = state.products.find((item) => item.id === selected) || null

  function choose(id) {
    setSelected(id)
    setSlugTouched(id !== 'new')
    const product = state.products.find((item) => item.id === id)
    setForm(product ? toForm(product) : { ...EMPTY, categoryId: state.categories[0]?.id || '' })
    setSave({ busy: false, message: '', ok: false })
    setPage({ busy: false, message: '', ok: false })
  }

  function startNew() {
    setSelected('new')
    setSlugTouched(false)
    setForm({ ...EMPTY, categoryId: state.categories[0]?.id || '' })
    setSave({ busy: false, message: '', ok: false })
    setPage({ busy: false, message: '', ok: false })
  }

  function onNameChange(value) {
    setForm((prev) => ({ ...prev, name: value, slug: slugTouched ? prev.slug : slugify(value) }))
  }

  function setSpec(index, field, value) {
    setForm((prev) => ({
      ...prev,
      specs: prev.specs.map((row, i) => (i === index ? { ...row, [field]: value } : row)),
    }))
  }

  function addSpec() {
    setForm((prev) => ({ ...prev, specs: [...prev.specs, { key: '', value: '' }] }))
  }

  function removeSpec(index) {
    setForm((prev) => ({ ...prev, specs: prev.specs.filter((_, i) => i !== index) }))
  }

  async function onSave(event) {
    event.preventDefault()
    setSave({ busy: true, message: '', ok: false })
    try {
      if (selected === 'new') {
        const result = await createProduct({
          name: form.name.trim(),
          slug: form.slug.trim(),
          categoryId: form.categoryId,
          brand: form.brand.trim(),
          sku: form.sku.trim(),
          price: Number(form.price),
          salePrice: form.salePrice === '' ? null : Number(form.salePrice),
          stockStatus: form.stockStatus,
          stockQty: Number(form.stockQty),
          status: form.status,
          description: form.description.trim(),
          specifications: specsToObject(form.specs),
          seo: { title: form.seoTitle.trim(), description: form.seoDescription.trim() },
        })
        load()
        setSelected(result.product.id)
        setForm(toForm(result.product))
        setSlugTouched(true)
        setSave({ busy: false, message: `Created ${result.product.id}. Add an image, then publish.`, ok: true })
        return
      }

      if (!current) return
      const next = {
        ...current,
        name: form.name.trim(),
        slug: form.slug.trim(),
        categoryId: form.categoryId,
        brand: form.brand.trim(),
        sku: form.sku.trim(),
        price: Number(form.price),
        salePrice: form.salePrice === '' ? null : Number(form.salePrice),
        stockStatus: form.stockStatus,
        stockQty: Number(form.stockQty),
        status: form.status,
        description: form.description.trim(),
        specifications: specsToObject(form.specs),
        seo: { ...(current.seo || {}), title: form.seoTitle.trim(), description: form.seoDescription.trim() },
      }
      const result = await updateProduct(next, state.sha)
      setState((prev) => ({
        ...prev,
        sha: result.sha,
        products: prev.products.map((item) => (item.id === next.id ? next : item)),
      }))
      setSave({ busy: false, message: 'Saved to GitHub. The site rebuilds on the next Actions run.', ok: true })
    } catch (error) {
      if (!isContentConnected()) setConnected(false)
      setSave({ busy: false, message: error.problems?.length ? error.problems.join(' ') : error.message, ok: false })
    }
  }

  async function onDelete() {
    if (!current) return
    const ok = window.confirm(
      `Delete ${current.name} (${current.id})? The product is removed from GitHub. Its images are deleted too when no other product uses them.`
    )
    if (!ok) return
    setPage({ busy: true, message: '', ok: false })
    try {
      await deleteProduct(current.id)
      setSelected('')
      setForm(EMPTY)
      load()
      setPage({ busy: false, message: `Deleted ${current.id}. The site rebuilds on the next Actions run.`, ok: true })
    } catch (error) {
      if (!isContentConnected()) setConnected(false)
      setPage({
        busy: false,
        message: error.problems?.length ? error.problems.join(' ') : error.message,
        ok: false,
      })
    }
  }

  function onImages(images, sha) {
    setState((prev) => ({
      ...prev,
      ...(sha ? { sha } : {}),
      products: prev.products.map((item) => (item.id === selected ? { ...item, images } : item)),
    }))
  }

  if (!connected) {
    return (
      <>
        <AdminHeading title="Products" subtitle="Product data lives in data/products.json in the repository." />
        <ContentConnect onConnected={() => setConnected(true)} />
      </>
    )
  }

  return (
    <>
      <AdminHeading
        title="Products"
        subtitle="Add, edit and delete products. Every save goes to GitHub as a commit; GitHub Actions rebuilds the site."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={startNew} disabled={state.status !== 'done'}>
              Add product
            </Button>
            <Button variant="outline" size="sm" onClick={load}>
              Reload from GitHub
            </Button>
          </div>
        }
      />

      {page.message && (
        <div className="mb-4">
          <Notice tone={page.ok ? 'ok' : 'error'}>{page.message}</Notice>
        </div>
      )}

      {state.status === 'loading' && <Spinner label="Loading catalogue" />}
      {state.status === 'error' && (
        <ErrorState title="Could not load products" body={state.error} action={<Button size="sm" onClick={load}>Try again</Button>} />
      )}

      {state.status === 'done' && (
        <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
          <Panel title={`Catalogue (${state.products.length})`}>
            <ul className="max-h-[70vh] divide-y divide-black/5 overflow-y-auto">
              {state.products.map((product) => (
                <li key={product.id}>
                  <button
                    type="button"
                    onClick={() => choose(product.id)}
                    className={`w-full py-2 text-left text-sm ${
                      selected === product.id ? 'font-bold text-brand-magenta' : 'hover:text-brand-magenta'
                    }`}
                  >
                    {product.name}
                    <span className="block text-xs font-normal text-black/50">
                      {product.id} · {product.status}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </Panel>

          {selected ? (
            <div className="space-y-4">
              <Panel title={selected === 'new' ? 'Add a new product' : `Edit ${selected}`}>
                {selected === 'new' && (
                  <div className="mb-3">
                    <Notice tone="info">
                      A new product starts as a draft. Save it, add at least one image, then set the status to Published.
                    </Notice>
                  </div>
                )}
                <form onSubmit={onSave} className="grid gap-3 sm:grid-cols-2">
                  <Field id="pName" label="Name">
                    <input id="pName" value={form.name} onChange={(e) => onNameChange(e.target.value)} className="input" />
                  </Field>
                  <Field id="pSlug" label="Slug" hint="Lowercase words with dashes. It makes the page address. Keep it stable.">
                    <input
                      id="pSlug"
                      value={form.slug}
                      onChange={(e) => {
                        setSlugTouched(true)
                        setForm({ ...form, slug: e.target.value })
                      }}
                      className="input"
                    />
                  </Field>
                  <Field id="pCategory" label="Category">
                    <select
                      id="pCategory"
                      value={form.categoryId}
                      onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                      className="input"
                    >
                      {state.categories.map((category) => (
                        <option key={category.id} value={category.id}>
                          {category.name}
                          {category.status !== 'published' ? ' (not published)' : ''}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field id="pBrand" label="Brand">
                    <input id="pBrand" value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} className="input" />
                  </Field>
                  <Field id="pSku" label="SKU">
                    <input id="pSku" value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} className="input" />
                  </Field>
                  <Field id="pPrice" label="Price (BDT)">
                    <input
                      id="pPrice"
                      type="number"
                      min="0"
                      value={form.price}
                      onChange={(e) => setForm({ ...form, price: e.target.value })}
                      className="input"
                    />
                  </Field>
                  <Field id="pSale" label="Sale price (empty for none)">
                    <input
                      id="pSale"
                      type="number"
                      min="0"
                      value={form.salePrice}
                      onChange={(e) => setForm({ ...form, salePrice: e.target.value })}
                      className="input"
                    />
                  </Field>
                  <Field id="pStock" label="Stock status">
                    <select
                      id="pStock"
                      value={form.stockStatus}
                      onChange={(e) => setForm({ ...form, stockStatus: e.target.value })}
                      className="input"
                    >
                      <option value="in_stock">In stock</option>
                      <option value="out_of_stock">Out of stock</option>
                      <option value="preorder">Preorder</option>
                    </select>
                  </Field>
                  <Field id="pQty" label="Stock quantity">
                    <input
                      id="pQty"
                      type="number"
                      min="0"
                      value={form.stockQty}
                      onChange={(e) => setForm({ ...form, stockQty: e.target.value })}
                      className="input"
                    />
                  </Field>
                  <Field id="pStatus" label="Publish status">
                    <select
                      id="pStatus"
                      value={form.status}
                      onChange={(e) => setForm({ ...form, status: e.target.value })}
                      className="input"
                    >
                      <option value="draft">Draft</option>
                      <option value="published">Published</option>
                      <option value="archived">Archived</option>
                    </select>
                  </Field>
                  <div className="sm:col-span-2">
                    <Field id="pDescription" label="Description">
                      <textarea
                        id="pDescription"
                        rows={4}
                        value={form.description}
                        onChange={(e) => setForm({ ...form, description: e.target.value })}
                        className="input"
                      />
                    </Field>
                  </div>
                  <div className="sm:col-span-2">
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <span className="label">Specifications</span>
                      <Button type="button" variant="outline" size="sm" onClick={addSpec}>
                        Add specification
                      </Button>
                    </div>
                    <p className="mb-2 text-xs text-black/55">
                      Shown as a table on the product page. Example: Size / A5, Colour / Black.
                    </p>
                    {form.specs.length === 0 ? (
                      <p className="text-sm text-black/55">No specifications yet.</p>
                    ) : (
                      <div className="space-y-2">
                        {form.specs.map((row, index) => (
                          <div key={index} className="grid grid-cols-[1fr_1fr_auto] gap-2">
                            <input
                              aria-label={`Specification ${index + 1} name`}
                              placeholder="Name (for example Size)"
                              value={row.key}
                              onChange={(e) => setSpec(index, 'key', e.target.value)}
                              className="input"
                            />
                            <input
                              aria-label={`Specification ${index + 1} value`}
                              placeholder="Value (for example A5)"
                              value={row.value}
                              onChange={(e) => setSpec(index, 'value', e.target.value)}
                              className="input"
                            />
                            <Button type="button" variant="outline" size="sm" onClick={() => removeSpec(index)} className="!text-red-600">
                              Remove
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  <Field id="pSeoTitle" label="SEO title" hint="Empty uses the product name.">
                    <input id="pSeoTitle" value={form.seoTitle} onChange={(e) => setForm({ ...form, seoTitle: e.target.value })} className="input" />
                  </Field>
                  <Field id="pSeoDescription" label="SEO description" hint="Empty uses a short default.">
                    <input
                      id="pSeoDescription"
                      value={form.seoDescription}
                      onChange={(e) => setForm({ ...form, seoDescription: e.target.value })}
                      className="input"
                    />
                  </Field>

                  <div className="sm:col-span-2">
                    {save.message && (
                      <div className="mb-3">
                        <Notice tone={save.ok ? 'ok' : 'error'}>{save.message}</Notice>
                      </div>
                    )}
                    <div className="flex flex-wrap gap-2">
                      <Button type="submit" disabled={save.busy}>
                        {save.busy ? 'Saving…' : selected === 'new' ? 'Create product' : 'Save product'}
                      </Button>
                      {selected !== 'new' && (
                        <>
                          <Button type="button" variant="outline" onClick={() => choose(selected)} disabled={save.busy}>
                            Reset changes
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            onClick={onDelete}
                            disabled={save.busy || page.busy}
                            className="!text-red-600"
                          >
                            Delete product
                          </Button>
                          <a
                            href={`/shop/product/${form.slug}`}
                            target="_blank"
                            rel="noreferrer"
                            className="link-muted self-center text-sm"
                          >
                            View live page
                          </a>
                        </>
                      )}
                    </div>
                  </div>
                </form>
              </Panel>

              {current && <ProductImages key={current.id} product={current} onImages={onImages} />}
            </div>
          ) : (
            <Panel title="Choose a product">
              <p className="text-sm text-black/60">
                Select a product on the left to edit it, or press Add product to make a new one.
              </p>
            </Panel>
          )}
        </div>
      )}
    </>
  )
}
