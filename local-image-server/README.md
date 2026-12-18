# Local content manager

A small Node.js server that runs on the shop owner's Windows laptop, only
while products or images are changed. It is not needed for browsing, cart or
checkout.

```
Admin UI -> this server -> Sharp resize/WebP -> GitHub Contents API -> GitHub Actions -> Pages
```

## Setup

```bash
cd local-image-server
cp .env.example .env
npm install
npm start        # http://127.0.0.1:4317
```

Fill `.env`. Use a GitHub fine-grained token for this one repository with
**Contents: Read and write**. The token stays in `.env`; it is never sent to
the browser and never committed.

`GITHUB_CONTENT_PREFIX` is the folder of this project inside the repository.
Use `shop/` when the Vite project sits in a `shop` folder of a larger repo,
or leave it empty when the repository root is the project.

`ALLOWED_ORIGINS` must list the admin page origin: the local Vite address and
the GitHub Pages address. The server binds to `127.0.0.1` only.

For a local test without a token, set `GITHUB_API_BASE=http://127.0.0.1:4455`
and run `npm run fake:github` in the project root. Writes stay in its memory.

## API

Every route except `/api/health` needs the `X-Admin-Key` header (the
`ADMIN_KEY` value). A write request must come from an allowed origin.

| Route | Duty |
| --- | --- |
| `GET /api/health` | Server and GitHub target |
| `GET /api/catalogue/products` | Products JSON with its GitHub sha |
| `GET /api/catalogue/categories` / `settings` | Same for other data |
| `PUT /api/catalogue/:file` | Save JSON. Body `{content, sha, message}`. Products and categories are validated first. A category in use by a product cannot be removed. |
| `PUT /api/products/:id` | Save one product. Body `{product, sha}` |
| `POST /api/products` | Add a product. Body `{product}`. The server gives it the next `PRD-` id. |
| `DELETE /api/products/:id` | Delete a product and its image files when no other product uses them. |
| `POST /api/products/:id/images` | Multipart `images` (1 to 8 files). Makes WebP files, uploads them, then adds the paths to the product. |
| `DELETE /api/products/:id/images` | Body `{path}`. Removes the reference, then deletes the file if no other product uses it. |

Image rules: JPEG, PNG or WebP by file signature, up to 12 MB each, up to 40
megapixels. Output: WebP, longest side 1200 px, quality 82, plus a 400 px
thumbnail for preview.

## Safety

- The token exists only in this process.
- File names are made from the product slug; every upload gets a new number.
- A GitHub `409`/`422` write conflict is retried after a fresh read.
- Uploaded images are committed before the product JSON, so a failed JSON
  write leaves no broken image reference in the catalogue.
- One product must keep at least one image, and a shared image file is not
  deleted.

## Tests

```bash
npm test     # 13 checks: image pipeline, config guards, GitHub conflict retry
```
