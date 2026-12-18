import { useEffect, useState } from 'react'
import { getCatalogue, isContentConnected, saveCatalogue } from '../services/content.js'
import { Button, ErrorState, Spinner } from '../components/ui.jsx'
import { AdminHeading, Field, Notice, Panel } from './shared.jsx'
import ContentConnect from './ContentConnect.jsx'

const EMPTY = {
  name: '',
  slug: '',
  description: '',
  displayOrder: 1,
  status: 'published',
  seoTitle: '',
  seoDescription: '',
}

function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function toForm(category) {
  return {
    name: category.name || '',
    slug: category.slug || '',
    description: category.description || '',
    displayOrder: category.displayOrder ?? 1,
    status: category.status || 'published',
    seoTitle: category.seo?.title || '',
    seoDescription: category.seo?.description || '',
  }
}

function nextCategoryId(categories) {
  const numbers = categories.map((item) => Number(String(item.id).match(/(\d+)$/)?.[1] || 0))
  const next = (numbers.length ? Math.max(...numbers) : 0) + 1
  return `CAT-${String(next).padStart(3, '0')}`
}

export default function CategoriesPage() {
  const [connected, setConnected] = useState(isContentConnected())
  const [state, setState] = useState({ status: 'idle', categories: [], products: [], sha: '', error: '' })
  const [selected, setSelected] = useState('')
  const [form, setForm] = useState(EMPTY)
  const [slugTouched, setSlugTouched] = useState(false)
  const [save, setSave] = useState({ busy: false, message: '', ok: false })
  const [page, setPage] = useState({ busy: false, message: '', ok: false })

  function load() {
    if (!isContentConnected()) return
    setState((current) => ({ ...current, status: 'loading', error: '' }))
    Promise.all([getCatalogue('categories'), getCatalogue('products')])
      .then(([categoriesData, productsData]) => {
        setState({
          status: 'done',
          categories: [...categoriesData.content].sort((a, b) => a.displayOrder - b.displayOrder),
          products: productsData.content,
          sha: categoriesData.sha,
          error: '',
        })
      })
      .catch((error) => {
        if (!isContentConnected()) {
          setConnected(false)
          return
        }
        setState({ status: 'error', categories: [], products: [], sha: '', error: error.message })
      })
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connected])

  const current = state.categories.find((item) => item.id === selected) || null

  function productCount(categoryId) {
    return state.products.filter((product) => product.categoryId === categoryId).length
  }

  function choose(id) {
    setSelected(id)
    setSlugTouched(id !== 'new')
    const category = state.categories.find((item) => item.id === id)
    const maxOrder = state.categories.reduce((max, item) => Math.max(max, Number(item.displayOrder) || 0), 0)
    setForm(category ? toForm(category) : { ...EMPTY, displayOrder: maxOrder + 1 })
    setSave({ busy: false, message: '', ok: false })
    setPage({ busy: false, message: '', ok: false })
  }

  function onNameChange(value) {
    setForm((prev) => ({ ...prev, name: value, slug: slugTouched ? prev.slug : slugify(value) }))
  }

  async function persist(nextCategories, message, savedId) {
    const result = await saveCatalogue('categories', {
      content: nextCategories,
      sha: state.sha,
      message,
    })
    const sorted = [...nextCategories].sort((a, b) => a.displayOrder - b.displayOrder)
    setState((prev) => ({ ...prev, categories: sorted, sha: result.sha }))
    if (savedId !== undefined) {
      setSelected(savedId)
      const saved = sorted.find((item) => item.id === savedId)
      if (saved) setForm(toForm(saved))
    }
  }

  async function onSave(event) {
    event.preventDefault()
    setSave({ busy: true, message: '', ok: false })
    const errors = []
    if (form.name.trim().length < 2) errors.push('Category name is required.')
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(form.slug.trim())) errors.push('Slug must be lowercase words joined by dashes.')
    if (!Number.isFinite(Number(form.displayOrder))) errors.push('Display order must be a number.')
    if (errors.length) {
      setSave({ busy: false, message: errors.join(' '), ok: false })
      return
    }

    try {
      if (selected === 'new') {
        const id = nextCategoryId(state.categories)
        const slug = form.slug.trim()
        const name = form.name.trim()
        if (state.categories.some((item) => item.slug === slug)) {
          setSave({ busy: false, message: `The slug "${slug}" is already used.`, ok: false })
          return
        }
        const category = {
          id,
          slug,
          name,
          description: form.description.trim(),
          image: '',
          parentId: null,
          displayOrder: Number(form.displayOrder),
          status: form.status,
          seo: {
            title: form.seoTitle.trim() || `${name} — BigSell TrustMart`,
            description: form.seoDescription.trim() || `Shop ${name} in Bangladesh. Cash on Delivery.`,
          },
        }
        await persist([...state.categories, category], `Add category ${name} from the admin panel`, id)
        setSave({ busy: false, message: `Created ${id}. The site rebuilds on the next Actions run.`, ok: true })
        return
      }

      if (!current) return
      const next = {
        ...current,
        name: form.name.trim(),
        slug: form.slug.trim(),
        description: form.description.trim(),
        displayOrder: Number(form.displayOrder),
        status: form.status,
        seo: {
          ...(current.seo || {}),
          title: form.seoTitle.trim() || `${form.name.trim()} — BigSell TrustMart`,
          description: form.seoDescription.trim() || `Shop ${form.name.trim()} in Bangladesh. Cash on Delivery.`,
        },
      }
      await persist(
        state.categories.map((item) => (item.id === next.id ? next : item)),
        `Update category ${next.name} from the admin panel`,
        next.id
      )
      setSave({ busy: false, message: 'Saved to GitHub. The site rebuilds on the next Actions run.', ok: true })
    } catch (error) {
      if (!isContentConnected()) setConnected(false)
      setSave({ busy: false, message: error.problems?.length ? error.problems.join(' ') : error.message, ok: false })
    }
  }

  async function onDelete() {
    if (!current) return
    const count = productCount(current.id)
    if (count > 0) {
      setPage({
        busy: false,
        message: `${current.name} is used by ${count} product(s). Move or delete those products first.`,
        ok: false,
      })
      return
    }
    const ok = window.confirm(`Delete the category ${current.name} (${current.id})? This is removed from GitHub.`)
    if (!ok) return
    setPage({ busy: true, message: '', ok: false })
    try {
      await persist(
        state.categories.filter((item) => item.id !== current.id),
        `Delete category ${current.name} from the admin panel`
      )
      setSelected('')
      setForm(EMPTY)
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

  if (!connected) {
    return (
      <>
        <AdminHeading title="Categories" subtitle="Categories live in data/categories.json in the repository." />
        <ContentConnect onConnected={() => setConnected(true)} />
      </>
    )
  }

  return (
    <>
      <AdminHeading
        title="Categories"
        subtitle="Add, edit and delete categories. Every save goes to GitHub as a commit; GitHub Actions rebuilds the site."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => choose('new')} disabled={state.status !== 'done'}>
              Add category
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

      {state.status === 'loading' && <Spinner label="Loading categories" />}
      {state.status === 'error' && (
        <ErrorState title="Could not load categories" body={state.error} action={<Button size="sm" onClick={load}>Try again</Button>} />
      )}

      {state.status === 'done' && (
        <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
          <Panel title={`Categories (${state.categories.length})`}>
            <ul className="max-h-[70vh] divide-y divide-black/5 overflow-y-auto">
              {state.categories.map((category) => (
                <li key={category.id}>
                  <button
                    type="button"
                    onClick={() => choose(category.id)}
                    className={`w-full py-2 text-left text-sm ${
                      selected === category.id ? 'font-bold text-brand-magenta' : 'hover:text-brand-magenta'
                    }`}
                  >
                    {category.name}
                    <span className="block text-xs font-normal text-black/50">
                      {category.id} · {productCount(category.id)} product(s) · {category.status}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </Panel>

          {selected ? (
            <Panel title={selected === 'new' ? 'Add a new category' : `Edit ${selected}`}>
              {selected === 'new' && (
                <div className="mb-3">
                  <Notice tone="info">
                    A new category is published when its status is Published. Products can use it at once.
                  </Notice>
                </div>
              )}
              <form onSubmit={onSave} className="grid gap-3 sm:grid-cols-2">
                <Field id="cName" label="Name">
                  <input id="cName" value={form.name} onChange={(e) => onNameChange(e.target.value)} className="input" />
                </Field>
                <Field id="cSlug" label="Slug" hint="Lowercase words with dashes. It makes the page address. Keep it stable.">
                  <input
                    id="cSlug"
                    value={form.slug}
                    onChange={(e) => {
                      setSlugTouched(true)
                      setForm({ ...form, slug: e.target.value })
                    }}
                    className="input"
                  />
                </Field>
                <Field id="cOrder" label="Display order">
                  <input
                    id="cOrder"
                    type="number"
                    value={form.displayOrder}
                    onChange={(e) => setForm({ ...form, displayOrder: e.target.value })}
                    className="input"
                  />
                </Field>
                <Field id="cStatus" label="Publish status">
                  <select
                    id="cStatus"
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                    className="input"
                  >
                    <option value="published">Published</option>
                    <option value="draft">Draft</option>
                    <option value="archived">Archived</option>
                  </select>
                </Field>
                <div className="sm:col-span-2">
                  <Field id="cDescription" label="Description">
                    <textarea
                      id="cDescription"
                      rows={3}
                      value={form.description}
                      onChange={(e) => setForm({ ...form, description: e.target.value })}
                      className="input"
                    />
                  </Field>
                </div>
                <Field id="cSeoTitle" label="SEO title" hint="Empty uses the category name.">
                  <input id="cSeoTitle" value={form.seoTitle} onChange={(e) => setForm({ ...form, seoTitle: e.target.value })} className="input" />
                </Field>
                <Field id="cSeoDescription" label="SEO description" hint="Empty uses a short default.">
                  <input
                    id="cSeoDescription"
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
                      {save.busy ? 'Saving…' : selected === 'new' ? 'Create category' : 'Save category'}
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
                          disabled={save.busy || page.busy || productCount(selected) > 0}
                          className="!text-red-600"
                        >
                          Delete category
                        </Button>
                      </>
                    )}
                  </div>
                  {selected !== 'new' && productCount(selected) > 0 && (
                    <p className="mt-2 text-xs text-black/55">
                      This category is used by {productCount(selected)} product(s). It cannot be deleted until they move.
                    </p>
                  )}
                </div>
              </form>
            </Panel>
          ) : (
            <Panel title="Choose a category">
              <p className="text-sm text-black/60">
                Select a category on the left to edit it, or press Add category to make a new one.
              </p>
            </Panel>
          )}
        </div>
      )}
    </>
  )
}
