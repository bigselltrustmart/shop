# Apps Script order service

This folder is the source backup of the Google Apps Script Web App. The code
runs in Google Apps Script, not in this repository.

Files:

| File | Duty |
| --- | --- |
| `Main.gs` | `doPost` / `doGet`, action router |
| `Pricing.gs` | Catalogue fetch, payload validation, server-side prices and delivery |
| `Orders.gs` | Order id and invoice number, idempotency, Sheets persistence |
| `Tracking.gs` | Order lookup with order ID and phone |
| `Invoices.gs` | PDF in Drive, customer invoice page |
| `Notifications.gs` | Gmail queue, retries, invoice retry trigger |
| `Admin.gs` | Admin login, sessions, order status rules, stats |
| `Sheets.gs` | Sheet schema and row helpers |
| `Utils.gs` | JSON output, errors, hashing, lock |
| `Code.gs` | All files above in one script, for a fast paste. Same code. |

## Fast setup: one file to paste

`Code.gs` holds every function in one file. In a new Apps Script project,
open the default `Code.gs`, delete its content and paste this file. If you
change a `.gs` file later, make `Code.gs` again:

```bash
cd apps-script-source/order-service
for f in Utils.gs Sheets.gs Pricing.gs Orders.gs Tracking.gs Invoices.gs Notifications.gs Admin.gs Main.gs; do
  echo "// ===== $f ====="; cat "$f"; echo
done > /tmp/Code.gs
```

Put the `appsscript.json` manifest in **Project Settings → Show
"appsscript.json" manifest file**.

## Setup

1. Create a Google Sheet. Name it `BigSell TrustMart Orders`.
2. Open **Extensions → Apps Script**. Add every `.gs` file from this folder
   and the `appsscript.json` manifest.
3. Open **Project Settings → Script Properties** and add:

| Property | Value |
| --- | --- |
| `SPREADSHEET_ID` | The ID in the Sheet URL (or leave empty if the script is bound to the Sheet) |
| `CATALOG_PRODUCTS_URL` | Raw GitHub URL of `data/products.json` |
| `CATALOG_SETTINGS_URL` | Raw GitHub URL of `data/settings.json` |
| `ADMIN_EMAIL` | Where new order mail goes |
| `STORE_NAME` | `BigSell TrustMart` |
| `STORE_PHONE` | Shop phone for the invoice |
| `STORE_EMAIL` | Shop email for the invoice |
| `INVOICE_FOLDER_ID` | Optional Drive folder ID. Empty makes a folder named `BigSell TrustMart Invoices` |

4. Run `ensureSheets_` once from the editor. This creates all sheets with
   headers and approves the Sheets permission.
5. Set the admin password. Do not write the password in a file. In the
   editor, run:

   ```js
   setAdminPassword('a long password you choose')
   ```

   This stores only the SHA-256 hash in Script Properties. The hash is never
   in the repository.
6. Run `installTriggers` once. It installs a 15-minute trigger for the email
   queue and invoice retry.
7. Deploy: **Deploy → New deployment → Web app**. Execute as *Me*, access
   *Anyone*. Copy the `/exec` URL.
8. Put that URL in the frontend `.env` as `VITE_ORDER_ENDPOINT`. Set
   `VITE_TRACK_ENDPOINT` to the same URL.
9. Add the order service test to CI (it needs no Google account):

   ```bash
   npm run test:orders
   ```

## Sheets schema

`Orders`, `OrderItems`, `Customers`, `OrderStatusHistory`,
`NotificationQueue`, `Idempotency`, `Sessions`. Headers are in `Sheets.gs`.
Do not rename a header without a migration.

## API

POST body is JSON text (`Content-Type: text/plain`), so the browser sends a
simple request.

| Request | Answer |
| --- | --- |
| `{action:"createOrder", idempotencyKey, paymentMethod:"COD", customer, note, items:[{productId,variantId,quantity}]}` | `{ok:true, orderId, invoiceNo, invoiceUrl, status, totals, delivery}` |
| `GET ?action=track&orderId=&phone=` | `{ok:true, order:{status, items, totals, history, ...}}` |
| `GET ?action=invoice&orderId=&phone=` | HTML invoice page for printing |
| `{action:"adminLogin", password}` | `{ok:true, token, expiresAt}` |
| `{action:"admin", op, token, ...}` | Admin data. `op`: `session`, `setup`, `stats`, `listOrders`, `getOrder`, `updateStatus`, `retryInvoice`, `retryNotifications` |
| `{action:"adminLogout", token}` | `{ok:true}` |

Errors always use `{ok:false, message, field}` and a message that is safe to
show to a customer.

## Rules the service enforces

- Only Cash on Delivery is accepted.
- Prices and option price differences come from the GitHub catalogue. The
  browser payload carries ids and quantities only. No delivery charge is added
  to the online total: the delivery charge depends on the customer location
  and the courier service.
- Quantity is a whole number from 1 to 20 per line, at most 30 lines and 100
  items. A maximum of 5 orders per phone number per hour is allowed.
- An order row is saved once per idempotency key. A repeated request returns
  the first order instead of making a second one.
- Invoice and email run after the order is saved. A failure is recorded and
  retried. It never deletes or duplicates the order.
- Order status follows New → Confirmed → Processing → Shipped → Delivered.
  Cancelled is a terminal state.
- Tracking needs the order ID and the phone number. It returns no email and
  no full address.
- Admin calls need a session token. The session lasts 8 hours and can be
  signed out. Ten wrong passwords block login for 15 minutes.

## Known limits

- Google Sheets is not a transactional database. `LockService` reduces
  double writes; it is not full inventory control.
- Free Google quotas apply to Apps Script run time, URL fetches, Drive
  storage and Gmail. Zero budget does not mean unlimited.
- The Drive PDF is private. The customer prints the HTML invoice page. If the
  PDF needs Bangla text, test the font before you rely on it: Apps Script PDF
  conversion does not always embed Bengali fonts.
