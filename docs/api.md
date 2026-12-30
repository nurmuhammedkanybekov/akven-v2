# API reference

Everything the backend exposes. A live, browsable version of the same thing is served by the
running backend at `/swagger-ui/index.html` (raw spec at `/v3/api-docs`), generated from the code, so it cannot drift.

Roles: `CUSTOMER`, `STAFF`, `ADMIN` (an owner) and `SUPER_ADMIN`, which can do everything an `ADMIN` can. The role is
read from the account on every request, so a changed role or a disabled account applies at once.

Errors always use one format, RFC 7807 problem details (`{"title", "status", "detail"}`), with the status codes below.

| Status | Meaning |
|---|---|
| 400 | The request is well formed but breaks a rule (for example an offer that has expired), or a field is invalid |
| 401 | No valid login token |
| 402 | Payment declined |
| 403 | Signed in, but the role is not allowed |
| 404 | Not found, or not visible to this person (another customer's order is a 404) |
| 409 | Conflict: not enough stock, name already taken, or a stale edit |
| 429 | Too many attempts (login lockout, or too many chat messages) |
| 502 | The payment service failed |

## Endpoints

| Endpoint | Purpose |
|---|---|
| `GET /actuator/health` | Liveness check (inside the server; the web server does not pass it through) |
| `GET /api/version` | The Git commit the running build came from and when it started (public) |
| `GET /api/sitemap.xml` | The sitemap of the public pages and the socks on sale (public; served as `/sitemap.xml`) |
| `POST /api/admin/variants/{id}/receive` | Goods arrived: adds pairs to the stock and takes them off "on the way" (STAFF, ADMIN) |
| `GET /api/admin/variants/{id}/stock` | The variant's stock history, newest first (STAFF, ADMIN) |
| `POST /api/auth/register` | Customer self-registration; a password of 8 to 72 characters (BCrypt reads no further, so a longer one is refused rather than cut); the most common passwords are refused; at most 30 attempts an hour from one address (`429` with `Retry-After`) |
| `POST /api/auth/login` | Issues a JWT for an existing account; five failed attempts for one account, or thirty over all accounts, from one address in 15 minutes answer `429` with `Retry-After` |
| `POST /api/auth/logout` | Ends the token it is sent with, on the server (sign-in needed) |
| `POST /api/auth/password/forgot` | `{email, lang}`: emails a customer a link to set a new password. Always `202`, whether or not the email has an account; five an hour from one address. `400` `RESET_NO_MAIL` when the shop has no mail server |
| `POST /api/auth/password/reset` | `{token, password, lang}`: sets the password. The link works once and for 30 minutes, and every session of the account ends. `400` `RESET_LINK_BAD` for a used, expired, replaced or unknown link |
| `GET /api/auth/me` | Current authenticated user (requires a bearer token) |
| `GET /api/products` | Catalog: filters (category, section, cut, collection, search, size, color, price, in stock), pagination, sort (newest, name, price) |
| `GET /api/products/facets` | Counts per category / section / cut for the current filters |
| `GET /api/catalog/bestsellers?category=&limit=8` | Public: `{items, sold}`, the socks with the most pairs in paid and completed orders, first `sold` of them; the rest of the list (up to `limit`, at most 24) is the newest in stock, so a new shop still has a full shelf |
| `GET /api/products/{slug}/reviews` | Public: approved reviews, newest first, with `count`, `average` and `counts` (how many gave 1 ... 5 stars). Only a first name the customer chose is shown, never an email |
| `GET /api/catalog/reviews?limit=6` | Public: approved reviews of 4 or 5 stars with their product, for the home page |
| `GET`, `PUT /api/reviews/{slug}` (`GET .../mine`) | Signed in: whether this customer may review (an order with the sock was handed over) and what they wrote; `PUT {rating 1-5, author?, body 10-1000}` writes or replaces the review and sends it back for approval. 400 for a customer who has not received the sock |
| `GET /api/admin/reviews?status=PENDING\|APPROVED\|REJECTED`, `PUT /api/admin/reviews/{id} {status}` | Moderation: approve or reject; audited (STAFF / ADMIN) |
| `GET /api/products/{slug}/matching` | Public: the same collection on the other shelves (men, women, kids), for the whole family |
| `GET`, `PUT`, `DELETE /api/saved/{slug}`, `POST /api/saved/merge {slugs}` | Signed in: the saved socks kept with the account (at most 200); `merge` adds the browser's list once at sign-in |
| `GET /api/catalog/terms` | The owners' sections and cuts (for menus and filters) |
| `GET /api/products/{slug}` | Product detail (with `pairsSoldThisWeek`, pairs in paid orders over the last seven days; the shop shows it from 5 up) with variants and images (an image with a `color` shows that colour of the product; the shop shows it when the colour is chosen). Each variant has `stockStatus` (`IN_STOCK`, `FEW_LEFT`, `COMING_SOON`, `SOLD_OUT`), `restockInDays` while coming soon, and `casePairs` |
| `POST /api/cart/quote` | Today's prices and availability for a cart (public; negotiated prices only for their owner). Also returns `collection`: total pairs, the minimum that applies, the reached tier, the next tier (`pairsToGo`), and a message when the cart is below the minimum |
| `GET /api/pricing` | Public: the minimum order in pairs, the price ladder `[{minPairs, discountPct}]`, `somPerUsd` / `somRounding` for showing prices in som, and `rubPerUsd` / `rubRounding` for roubles |
| `GET`, `PUT /api/admin/pricing/policy` | Minimum order, trusted minimum, paid orders after which a customer counts as trusted, the som rate `somPerUsd` with `somRounding` and the rouble rate `rubPerUsd` with `rubRounding` (each 1, 5, 10, 50 or 100) (ADMIN) |
| `GET`, `POST /api/admin/pricing/tiers`, `PUT`, `DELETE /api/admin/pricing/tiers/{id}` | The price ladder; one step per number of pairs, 0 to 90% (ADMIN) |
| `PUT /api/admin/customers/{id}/trusted` | Mark a customer as trusted `{trusted}` (ADMIN) |
| `GET /api/sizes?lang=en\|ru\|ky` | Public size chart: every row has foot length, Korean mm, local (RU / KG), EU and US sizes; `columns` says which lead for the language (EU and US for English, local sizes for Russian and Kyrgyz) |
| `GET /api/sizes/find?system=FOOT_CM\|KR_MM\|LOCAL\|EU&size=…` | Public: the sock size(s) for a shoe size; two at a boundary |
| `POST /api/admin/sizes`, `PUT`, `DELETE /api/admin/sizes/{id}` | Edit the size chart (ADMIN) |
| `GET /api/shop/info` | Public: active contacts (with links built by the server) and pickup points (market, section, passage, container, `opensAt`, `closesAt` in Bishkek time, `openDays` with a bit per day, Monday = 1 ... Sunday = 64, and an optional `hours` note) |
| `GET`, `POST /api/admin/shop/contacts`, `PUT`, `DELETE /api/admin/shop/contacts/{id}` | Instagram, Telegram, WhatsApp, phone, email and Facebook (a page name or a `facebook.com/share/…` link); each value is checked against its kind (ADMIN) |
| `GET`, `POST /api/admin/shop/pickup-points`, `PUT /api/admin/shop/pickup-points/{id}` | Where orders are collected (ADMIN) |
| `PUT /api/admin/variants/{id}/supply` | `{casePairs, incomingQty, restockEta}`: what is on the way and when; no past dates (STAFF / ADMIN) |
| `POST /api/admin/orders/handover` | At the stall: `{code, phoneEnd}` hands over a paid pickup order; a wrong code and a wrong phone give the same 404 (STAFF / ADMIN) |
| `POST /api/negotiate` | Chat message `{variantSku, message, quantity?, sessionId?, language?, currency?}` (`sessionId` continues a conversation about the same item; `language` is `en`, `ru` or `ky`; `currency` `KGS` makes the reply quote som, while the offer itself stays in dollars) → validated offer `{sessionId, reply, validatedDiscountPct, offerPrice, outcome}`, where `outcome` (`AS_OFFERED`, `LIMITED_BY_SHOP`, `LIST_PRICE`) says why (signed in; 20 messages per 10 minutes, then 429). Pass `sessionId` as `negotiationSessionId` in the bag |
| `GET /api/admin/negotiations`, `GET /api/admin/negotiations/{id}` | Proposed against validated discount and the transcript; the detail also lists every `turn` with the assistant that answered (STAFF / ADMIN) |
| `GET /api/admin/summary/daily?days=30` | Sales per day in Bishkek time, every day present: `{date, orders, revenue, pairs}` (STAFF / ADMIN) |
| `GET /api/admin/orders/export?days=90` | The orders as a CSV file (UTF-8 with BOM for Excel): reference, date, status, total, customer, phone, how received, items, gift box and card, note. Cells starting with `=`, `+`, `-`, `@`, a tab or a return get a leading apostrophe so nothing a customer typed runs as a formula; audited (ADMIN) |
| `GET /api/admin/summary?days=30` | Dashboard: paid orders, revenue, pairs and average order in the period, paid orders still to hand over, and the options at or below the few-left threshold with incoming stock (STAFF / ADMIN) |
| `GET /api/admin/negotiations/stats?days=30` | Dashboard: offers per day, how often the shop's limit stepped in, average discount, offers that became paid orders, best-selling items, lines by discount source (STAFF / ADMIN) |
| `GET /api/admin/negotiations/evaluation` | Rule-based against AI assistant on 16 simulated customers, both through the PolicyValidator: discount given, would-buy rate, limit interventions, and final prices above the limit (always zero). The AI answers are a recorded live run, labelled `RECORDED`, each with the reply the customer would have read (STAFF / ADMIN) |
| `GET`, `PUT /api/admin/assistant` | Which assistant answers the chat `{mode: "ai" \| "rules"}`, whether the model is configured, the model and service host (never the key), answers per assistant in the last 7 days (SUPER_ADMIN) |
| `POST /api/admin/assistant/try` | `{sku, message, quantity?, language?}` through the current assistant and the PolicyValidator, not stored (SUPER_ADMIN) |
| `POST /api/admin/assistant/evaluation` | The same 16 customers against the live model, about one minute, labelled `LIVE` (SUPER_ADMIN) |
| `GET`, `POST /api/admin/accounts`, `PUT /api/admin/accounts/{id}`, `PUT /api/admin/accounts/{id}/password` | The shop team's accounts: create an owner or staff account, change name, role and active, set a new password; super admin accounts cannot be changed through the API (SUPER_ADMIN) |
| `GET /api/admin/customers?q=` | Customers by email, with `trusted` (ADMIN) |
| `GET`, `PUT /api/family` | The signed-in customer's family: `[{name?, role, shoeSize, pairs, birthday?}]`, saved whole and read back in order. `role` is one of `dad`, `mom`, `son`, `daughter`, `grandpa`, `grandma`, `baby`; shoe size 14 to 50, 1 to 30 pairs, a birthday in the past, at most 12 people; a name is letters, digits, spaces and simple punctuation. Only ever the caller's own family |
| `GET /api/stock-requests`, `PUT /api/stock-requests/{sku}`, `DELETE /api/stock-requests/{sku}` | "Tell me when it's back": the SKUs the signed-in customer is waiting for; join or leave the list for a sold-out option (an option in stock is refused: it can go in the bag; at most 30 open requests per customer) |
| `GET /api/admin/stock-requests`, `PUT /api/admin/stock-requests/{id}/answered` | Sold-out options with the customers waiting for them (email and since when), most-wanted first; mark a customer as told (STAFF / ADMIN, audited) |
| `PUT /api/admin/customers/{id}/password`, `PUT /api/admin/customers/{id}/active` | Set a new password for a customer `{password}` (at least 8 characters), or switch a customer account off or on `{active}`; both end the customer's sessions and are audited. Team accounts are not reachable here (ADMIN) |
| `GET /api/admin/audit` | The whole audit log, newest first, with the actor's email (SUPER_ADMIN) |
| `POST /api/orders` | Checkout (signed in; `Idempotency-Key` header required; 402 declined, 409 not enough stock). A paid pickup order gets a six-digit `pickup.code`, shown only to the customer. Deliveries take `fulfillment.country` (`KG`, `KZ`, `UZ`, `RU`; `KG` when left out). An optional `gift` `{box: KRAFT\|NAVY\|RED, ribbon: GOLD\|RED\|WHITE, to?, from?, message?, hidePrices}` packs the order as a gift (names up to 60 characters, the card up to 300; kept as plain text, control characters removed); the order then shows `gift` to the customer and the shop team. `payment.method` `PAY_AT_HANDOVER` (no token) reserves the order instead: status `RESERVED`, `payOnHandover`, `reservedUntil` (48 h); the team takes the money at handover, and one reservation holds at most 60 pairs (`RESERVE_TOO_BIG`) |
| `GET /api/orders`, `GET /api/orders/{id}`, `POST /api/orders/{id}/cancel` | The customer's own orders |
| `/api/admin/**` | Catalog management: products, variants, sections and cuts, photo upload, retire and restore (STAFF / ADMIN; variant creation and margin floor ADMIN only), audit trail (ADMIN) |
| `/swagger-ui/index.html` | Live, browsable API docs (springdoc-openapi — every `@RestController` shows up automatically) |
| `/v3/api-docs` | Raw OpenAPI spec |
