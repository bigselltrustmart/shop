# Launch steps

Live site: `https://bigselltrustmart.github.io/shop/`

Code branch: `react-app` in `bigselltrustmart/shop`. The old static site
stays on `main` until you switch.

## 1. Sheet and Apps Script

1. Make a new Google Sheet. Name it `BigSell TrustMart Orders`.
2. Copy the ID from its address: the long text between `/d/` and `/edit`.
3. Open **Extensions → Apps Script**. Name the project `BigSell Orders`.
4. Delete the content of `Code.gs`. Paste all of
   `apps-script-source/order-service/Code.gs`.
5. Open **Project Settings → Show "appsscript.json" manifest file** and
   paste `apps-script-source/order-service/appsscript.json`.
6. **Project Settings → Script Properties** → add these:

| Property | Value |
| --- | --- |
| `SPREADSHEET_ID` | the ID from step 2 |
| `CATALOG_PRODUCTS_URL` | `https://raw.githubusercontent.com/bigselltrustmart/shop/react-app/data/products.json` |
| `CATALOG_SETTINGS_URL` | `https://raw.githubusercontent.com/bigselltrustmart/shop/react-app/data/settings.json` |
| `ADMIN_EMAIL` | your Gmail address for new order mail |
| `STORE_NAME` | `BigSell TrustMart` |
| `STORE_PHONE` | the real shop phone |
| `STORE_EMAIL` | the real shop email |
| `INVOICE_FOLDER_ID` | leave empty |

7. In the editor run `ensureSheets_`. Approve the Sheets permission.
8. Run `setAdminPassword('a long password you choose')`. Do not write the
   password in a file or chat.
9. Run `installTriggers`.
10. **Deploy → New deployment → Web app**: execute as *Me*, access
    *Anyone*. Copy the `/exec` link.

## 2. Site settings

Put the `/exec` link in the site build as `VITE_ORDER_ENDPOINT` and
`VITE_TRACK_ENDPOINT`. In GitHub: **Settings → Secrets and variables →
Actions → Variables**, add:

| Name | Value |
| --- | --- |
| `SITE_URL` | `https://bigselltrustmart.github.io/shop` |

## 3. Image server

`local-image-server/.env` needs a GitHub fine-grained token with
**Contents: read and write** on `bigselltrustmart/shop`, and
`GITHUB_BRANCH=react-app`. Keep this file on your computer only.

## 4. Switch the live site

1. Open a pull request from `react-app` to `main`.
2. Delete `.github/workflows/static.yml` in the same pull request. It
   deploys the old site and would fight the new workflow.
3. Merge. The workflow builds and deploys the new app.
4. Run the Phase 10 checks: one live order, tracking, invoice, email,
   deep links, image upload.
