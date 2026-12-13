import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getAdminSession } from '../services/admin.js'
import { getCatalogue, isContentConnected, updateProduct } from '../services/content.js'
import { Button, ErrorState, Spinner } from '../components/ui.jsx'
import { AdminHeading, Field, Notice, Panel } from './shared.jsx'
import ContentConnect from './ContentConnect.jsx'
import { categories as localCategories } from '../services/catalog.js'

const EMPTY = {
  name: '',
  slug: '',
  categoryId: '',
  sku: '',
  price: 0,
  salePrice: '',
  stockStatus: 'in_stock',
  stockQty: 0,
  status: 'draft',
  description: '',
  seoTitle: '',
  seoDescription: '',
}

function toForm(product) {
  return {
    name: product.name || '',
    slug: product.slug || '',
    categoryId: product.categoryId || '',
    sku: product.sku || '',
    price: product.price ?? 0,
    salePrice: product.salePrice ?? '',
    stockStatus: product.stockStatus || 'in_stock',
    stockQty: product.stockQty ?? 0,
    status: product.status || 'draft',
    description: product.description || '',
    seoTitle: product.seo?.title || '',
    seoDescription: product.seo?.description || '',
  }
}

export default function ProductsPage() {
  const navigate = useNavigate()
  const [connected, setConnected] = useState(isContentConnected())
  const [state, setState] = useState({ status: 'idle', products: [], sha: '', error: '' })
  const [selectedId, setSelectedId] = useState('')
  const [form, setForm] = useState(EMPTY)
  const [save, setSave] = useState({ busy: false, message: '', ok: false })

  function load() {
    if (!isContentConnected()) return
    setState((current) => ({ ...current, status: 'loading', error: '' }))
    getCatalogue('products')
      .then((data) => {
        setState({ status: 'done', products: data.content, sha: data.sha, error: '' })
      })
      .catch((error) => {
        if (!isContentConnected()) {
          setConnected(false)
          return
        }
        setState({ status: 'error', products: [], sha: '', error: error.message })
      })
  }

  useEffect(() => {
    if (!getAdminSession()) navigate('/admin/login', { replace: true })
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connected])

  function choose(id) {
    setSelectedId(id)
    const product = state.products.find((item) => item.id === id)
    setForm(product ? toForm(product) : EMPTY)
    setSave({ busy: false, message: '', ok: false })
  }

  async function onSave(event) {
    event.preventDefault()
    const product = state.products.find((item) => item.id === selectedId)
    if (!product) return
    setSave({ busy: true, message: '', ok: false })
    const next = {
      ...product,
      name: form.name.trim(),
      slug: form.slug.trim(),
      categoryId: form.categoryId,
      sku: form.sku.trim(),
      price: Number(form.price),
      salePrice: form.salePrice === '' ? null : Number(form.salePrice),
      stockStatus: form.stockStatus,
      stockQty: Number(form.stockQty),
      status: form.status,
      description: form.description.trim(),
      seo: { ...(product.seo || {}), title: form.seoTitle.trim(), description: form.seoDescription.trim() },
    }
    try {
      const result = await updateProduct(next, state.sha)
      setState((current) => ({
        ...current,
        sha: result.sha,
        products: current.products.map((item) => (item.id === next.id ? next : item)),
      }))
      setSave({ busy: false, message: 'Saved to GitHub. The site rebuilds on the next Actions run.', ok: true })
    } catch (error) {
      if (!isContentConnected()) setConnected(false)
      setSave({ busy: false, message: error.problems?.length ? error.problems.join(' ') : error.message, ok: false })
    }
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
        subtitle="Edit product fields. The save goes to GitHub as a commit; GitHub Actions rebuilds the site."
        actions={
          <Button variant="outline" size="sm" onClick={load}>
            Reload from GitHub
          </Button>
        }
      />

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
                      selectedId === product.id ? 'font-bold text-brand-magenta' : 'hover:text-brand-magenta'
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

          {selectedId ? (
            <Panel title={`Edit ${selectedId}`}>
              <form onSubmit={onSave} className="grid gap-3 sm:grid-cols-2">
                <Field id="pName" label="Name">
                  <input id="pName" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input" />
                </Field>
                <Field id="pSlug" label="Slug" hint="Lowercase words with dashes. Keep it stable.">
                  <input id="pSlug" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} className="input" />
                </Field>
                <Field id="pCategory" label="Category">
                  <select
                    id="pCategory"
                    value={form.categoryId}
                    onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                    className="input"
                  >
                    {localCategories.map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.name}
                      </option>
                    ))}
                  </select>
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
                <Field id="pSeoTitle" label="SEO title">
                  <input id="pSeoTitle" value={form.seoTitle} onChange={(e) => setForm({ ...form, seoTitle: e.target.value })} className="input" />
                </Field>
                <Field id="pSeoDescription" label="SEO description">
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
                      {save.busy ? 'Saving…' : 'Save product'}
                    </Button>
                    <Button type="button" variant="outline" onClick={() => choose(selectedId)} disabled={save.busy}>
                      Reset changes
                    </Button>
                    <a href={`/shop/product/${form.slug}`} target="_blank" rel="noreferrer" className="link-muted self-center text-sm">
                      View live page
                    </a>
                  </div>
                </div>
              </form>
            </Panel>
          ) : (
            <Panel title="Choose a product">
              <p className="text-sm text-black/60">Select a product on the left to edit it. Images are managed on the Images page.</p>
            </Panel>
          )}
        </div>
      )}
    </>
  )
}
