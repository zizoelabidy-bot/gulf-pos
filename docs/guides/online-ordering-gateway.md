# Online ordering gateway

The order gateway (`order-gateway/`) is a thin public relay between customers/aggregators and the POS, which runs behind the restaurant's router and cannot be reached directly.

- Live relay: `https://gulfpos-orders.gulfteccctv.workers.dev` (D1 `gulfpos-orders`). Public order page: `/s/<store_id>`.
- The POS pulls queued orders over outbound HTTPS with its per-store token, and pushes status back. The relay never holds aggregator secrets, payment data or card numbers.
- Website orders are **cash only**. There is no online payment.

## Flow

1. Settings → Online ordering in the POS: set the store id, token, pickup/delivery options, delivery fee, minimum order, and the per-store **tax rate** (0-30%, default 0 - Kuwait has no VAT in 2026).
2. "Publish menu" sends the menu snapshot (`buildMenuSnapshot`): categories, items with POS prices, delivery settings, `accepting_orders`, and `tax_rate`. Only active products are listed.
3. The customer opens `/s/<store_id>`, builds a cart, and sees the full quote before placing the order: subtotal, tax (when the rate is above 0), delivery fee (delivery only), and the total.
4. The relay recomputes the order from the published menu (`priceWebOrder`). Client-sent prices are never trusted. Tax is a % of item prices, never of the delivery fee, rounded to the fils (1 KWD = 1000 fils). Invalid or missing `tax_rate` means 0.
5. The order (with `subtotal_fils`, `tax_fils`, `fee_fils`, `total_fils`) is queued. The POS pulls it, re-prices from its own product list and its own tax rate, and creates a cash order tagged `website`. Because both sides use the same published rate, the customer quote equals the POS total.
6. Status changes (accepted, preparing, ready, ...) are pushed back; the customer checks `/s/<store_id>` with their reference.

## API surface

| Endpoint | Auth | Purpose |
|---|---|---|
| `POST /v1/admin/stores` | admin token | Create a store, returns the POS token once |
| `POST /v1/hook/<store>/<platform>` | none (platform-signed) | Queue an aggregator webhook (talabat, keeta, deliveroo, jahez) |
| `GET /v1/shop/<store>/menu` | none | Public menu |
| `POST /v1/shop/<store>/orders` | none | Place a cash order; response carries `ref`, `subtotal`, `tax`, `fee`, `total` |
| `GET /v1/shop/<store>/orders/<ref>` | none | Order status lookup |
| `GET /v1/pos/pull`, `POST /v1/pos/ack` | store token | POS pulls and acks queued items |
| `PUT /v1/pos/menu` | store token | Publish the menu snapshot |
| `POST /v1/pos/status` | store token | Push an order status |

## Tests

- Relay core: `cd order-gateway && node test/core.test.mjs`
- POS client: `node tests/run-electron-node-test.cjs tests/order-gateway.test.ts`
- Local end to end (demo POS + real relay code behind a fetch shim): `npm run build && node scripts/docs/e2e-gateway.cjs --exit`
- Live end to end (demo POS against the DEPLOYED relay; needs the admin token file): `GULF_ADMIN_TOKEN_FILE=/path/to/token node scripts/docs/e2e-gateway-live.cjs --exit`

The e2e covers the tax path: with a 5% store rate it asserts the taxed customer quote equals the POS order total and tax amount.

## Known limits

- No custom domain. No captcha beyond the basics. The order page is English/Arabic only.
- The relay has no delete-store endpoint; removing a test store needs direct D1 access.
- Deploys are manual (`wrangler deploy`) from a GULF CCTV machine. A code change is not live until deployed.
