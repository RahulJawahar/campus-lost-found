# Code walkthrough

This file explains every part of the project in plain words, so you can explain any
line of it in an interview. Read it top to bottom once with the code open next to it.

---

## 1. The big picture

```
Browser (React, port 5173)
   │  fetch('/api/items?...')            ← Vite dev server forwards /api/* to port 5000
   ▼
Express API (Node, port 5000)
   │  route → validate → (check edit key) → controller
   ▼
MongoDB (collection "items")
```

A request always travels the same path:

1. A React page calls a function in `client/src/api/items.js`.
2. That sends an HTTP request to `/api/items/...`. In development, Vite's proxy
   (`client/vite.config.js`) forwards it to Express on port 5000, so the browser sees a
   single origin and no CORS problem appears.
3. Express matches a route in `server/src/routes/itemRoutes.js`.
4. Middleware checks the input (`validate`) and, for changes, the edit key (`requireEditKey`).
5. The controller (`server/src/controllers/itemController.js`) talks to MongoDB through the
   Mongoose model (`server/src/models/Item.js`) and sends JSON back.
6. If anything throws, the error goes to **one** place: `server/src/middleware/errorHandler.js`,
   which turns it into `{ "error": { "message": "...", "details": [...] } }` with the right
   HTTP status code.
7. On the client, `api/items.js` turns a non-2xx response into an `ApiError`, and the page
   shows `error.message` in a red `<Alert>`.

---

## 2. The problem and the design decisions

**Problem:** on a campus, lost items are reported in WhatsApp groups and notice boards.
Messages scroll away, nobody knows if an item was already returned, and you can't search.

**Core workflows**

| # | Workflow | Where in code |
|---|----------|---------------|
| 1 | Report a lost or found item | `NewItemPage` → `POST /api/items` |
| 2 | Browse, search and filter open reports | `BrowsePage` → `GET /api/items?...` |
| 3 | View one report and contact the poster | `ItemDetailPage` → `GET /api/items/:id` |
| 4 | Edit your own report | `EditItemPage` → `PATCH /api/items/:id` |
| 5 | Mark it resolved ("found" / "returned") | `ItemDetailPage` → `PATCH /api/items/:id/resolve` |
| 6 | Delete your report | `ItemDetailPage` → `DELETE /api/items/:id` |

**Why an "edit key" instead of login?** A full login system (passwords, sessions, password
reset) is a lot of code for a 72-hour task and adds friction: someone who found a wallet
should be able to post in 30 seconds. So when you post, the server creates a random secret
(the *edit key*), returns it **once**, and stores only its SHA-256 hash. Whoever presents the
key later (in the `X-Edit-Key` header) is treated as the owner. The browser remembers the key
in `localStorage`. It's the same idea as the "edit link" some classified-ad sites email you.
Trade-off: if you clear the browser and lose the key, you can't edit any more (listed in
Known limitations).

**Why "resolved" instead of deleting?** Resolved items stay visible with a badge, which
shows the board works ("Reunited / resolved" counter) and stops duplicate questions. Resolved
items can't be edited (409 Conflict), because changing a closed report makes no sense.

---

## 3. Server, file by file (`server/src`)

### `server.js` – the entry point
Connects to MongoDB, then starts listening. If the database can't be reached it logs the
reason and exits with code 1 (failing fast is better than an API that returns 500 for
everything). On Ctrl+C (SIGINT/SIGTERM) it shuts down gracefully: it stops accepting new
requests, **waits** for in-flight ones (`server.close`), closes the DB connection, and exits.
A flag ignores a second Ctrl+C, and a 10-second timer forces exit if a connection hangs.

### `app.js` – builds the Express app
`createApp()` returns an app **without** calling `listen()`. That's what lets the tests
import the app and send requests to it in memory with Supertest. Middleware order matters:

1. `helmet()` – sets safe HTTP headers (e.g. `X-Content-Type-Options: nosniff`).
2. `cors()` – only the React origin from `.env` may call the API from a browser.
3. `express.json({ limit: '10kb' })` – parses JSON bodies and rejects huge ones (413).
4. `morgan('dev')` – logs each request (turned off in tests to keep output clean).
5. A **rate limiter** (`express-rate-limit`) on `/api/items` that only counts writes
   (POST/PATCH/DELETE; `skip` lets GETs through): by default 100 per IP per 15 minutes, then
   **429**. It stops spam posting and guessing edit keys, while browsing stays unlimited. Its
   `handler` passes an `ApiError(429)` to `next()`, so the response has our usual error shape.
   `createApp({ writeRateLimit })` lets tests switch it on with a tiny limit; it is off by
   default when `NODE_ENV=test`.
6. `/api/health` and `/api/items` routes.
7. `notFound` – runs only if no route matched → 404.
8. `errorHandler` – must be **last**, and must take 4 arguments; that's how Express knows
   it handles errors.

### `config/env.js`
Reads `server/.env` with Node's built-in `process.loadEnvFile` (Node ≥ 20.12, so no `dotenv`
package) and exports defaults, including `writeRateLimit` (`WRITE_RATE_LIMIT`). `MONGODB_URI=memory` is a special value meaning "start a
throwaway in-memory MongoDB", useful for anyone who doesn't have MongoDB installed.

### `config/db.js`
`connectDB(uri)` connects Mongoose. For `"memory"` it first starts `MongoMemoryServer`
and connects to that, but refuses when `NODE_ENV=production` (the data would vanish on
restart, and the package is only a dev dependency). `disconnectDB()` closes both.

### `models/Item.js` – the data shape
A Mongoose schema is the **last line of defence**: even if a bug skipped the Zod
validation, Mongoose still enforces types, `enum`s, `required`, and max lengths.

- `type`: `lost` | `found`; `category`: one of 8 values; `status`: `open` | `resolved`.
- `date`: when it was lost/found. `resolvedAt`: set when resolved.
- `editKeyHash`: `select: false`, so normal queries never load it.
- `timestamps: true` adds `createdAt` / `updatedAt` automatically.
- `toJSON.transform`: renames `_id` → `id`, removes `__v` and `editKeyHash`. So even if the
  hash were loaded, it could never be sent to a client.
- Index `{ status, type, date }`: matches the most common query ("open lost items, newest
  first"), so MongoDB doesn't scan the whole collection as it grows.

### `validators/itemSchemas.js` – input rules (Zod)
Zod describes what valid input looks like and gives readable messages.

- `createItemSchema` is a **strict** object: unknown fields (like `status: "resolved"`) are
  rejected, so a client can't create an already-resolved item or inject other fields.
- Strings are `.trim()`-ed first, then length-checked; email is lower-cased.
- `date` is coerced from a string, must not be more than 1 day in the future (1 day of slack
  so "today" works in every time zone; see §6), and not older than a year.
- `updateItemSchema` is the same fields minus `type`, all optional, but at least one required.
  **Important detail:** the shared fields have *no default values*. If `description` had
  `.default('')` inside the update schema, a PATCH that only changes the location would
  silently wipe the description. There's a test for exactly this.
- `listItemsQuerySchema` turns query strings into numbers (`page`, `limit`), caps `limit` at
  50, and defaults `status` to `open`.
- `idParamSchema` checks that `:id` is a 24-character hex ObjectId → 400 instead of a crash.

### `middleware/validate.js`
`validate(schema, 'body' | 'query' | 'params')` returns a middleware. On failure it passes
an `ApiError(400, 'Validation failed', details)` to `next()`, where `details` is a list of
`{ field, message }`. On success it stores the cleaned data in `req.validated.body` (etc.).
We don't overwrite `req.query`, because in Express 5 it's a read-only getter.

### `middleware/requireEditKey.js`
Used on edit / resolve / delete. Steps: no header → **401**; item doesn't exist → **404**;
key doesn't match → **403**; otherwise put the loaded item on `req.item`. Delete uses it
directly; edit and resolve only take its `_id` and do their own atomic update (see the
controller), because the loaded copy may already be out of date when they run. Note it's an `async` function that just `throw`s: **Express 5**
catches rejected promises automatically and sends them to the error handler (Express 4
needed an `asyncHandler` wrapper for that).

### `middleware/notFound.js` and `middleware/errorHandler.js`
`errorHandler` maps every kind of error to a status code:

| Error | Status |
|---|---|
| our `ApiError` | its own code (400/401/403/404/409) |
| Mongoose `ValidationError` | 400 with per-field details |
| Mongoose `CastError` (bad id) | 400 |
| invalid JSON body | 400 |
| body over 10 kB | 413 |
| rate limit exceeded (`ApiError` 429) | 429 |
| anything else | 500 with a generic message (the real error is only logged, never sent, so stack traces don't leak) |

### `utils/ApiError.js`
An `Error` subclass with a `statusCode` and optional `details`, plus helpers like
`ApiError.notFound()`. Controllers just `throw ApiError.conflict('...')`.

### `utils/editKey.js`
- `generateEditKey()`: 16 random bytes → 32 hex chars (`crypto.randomBytes`, which is
  cryptographically secure, unlike `Math.random`).
- `hashEditKey()`: SHA-256. A plain fast hash is fine here because the key is random and
  long (128 bits), so it can't be guessed; slow hashes like bcrypt exist for *human*
  passwords, which are short and guessable.
- `isValidEditKey()`: compares with `crypto.timingSafeEqual`, so the comparison time
  doesn't reveal how many characters matched.

### `controllers/itemController.js`
- `listItems`: builds a MongoDB filter from the validated query. Search uses a
  case-insensitive regex over title/description/location, with special characters
  **escaped** (`escapeRegex`), so typing `(.*` searches for those characters instead of
  crashing or matching everything. It runs `find` and `countDocuments` in parallel with
  `Promise.all` and returns `{ items, page, limit, total, totalPages }`. The list uses
  `.select('-contactEmail')`: cards never show the email, so the list shouldn't hand every
  poster's address to a scraper. The email is only on the detail endpoint.
- `getStats`: one aggregation `$group` by `{type, status}`, then fills in zeros for missing
  combinations so the client always gets all four numbers. Rows with unexpected values (e.g.
  inserted directly into the DB, bypassing Mongoose) are skipped instead of crashing.
- `createItem`: generates a key, stores the hash, returns **201** + `Location` header +
  `{ item, editKey }`.
- `updateItem` and `resolveItem` are **atomic**: one
  `findOneAndUpdate({ _id, status: 'open' }, { $set: ... })`. The "is it still open?" check and
  the write happen in a single database operation, so if three resolve requests arrive at the
  same moment, exactly one matches and the others get `null` → **409**. An earlier version
  loaded the item, checked `status` in JavaScript, then called `save()`: two simultaneous
  requests could both pass the check and both "succeed" (found via Code0's review and
  reproduced with a test). `runValidators: true` makes Mongoose validate the `$set` values.
- `deleteItem`: **204 No Content**.

### `routes/itemRoutes.js`
Wires URL + method → middleware chain → controller. `/stats` must be declared **before**
`/:id`, otherwise Express would treat the word "stats" as an id.

### `seed.js`
`npm run seed` deletes all items and inserts 8 realistic sample items (one resolved), using
dates relative to "now" so the demo always looks current. With `NODE_ENV=production` it refuses
unless `SEED_CONFIRM=wipe` is set, so nobody wipes a real database by accident.

---

## 4. Client, file by file (`client/src`)

### `main.jsx` and `App.jsx`
`main.jsx` mounts React inside `<BrowserRouter>`. `App.jsx` defines the routes:
`/`, `/items/new`, `/items/:id`, `/items/:id/edit`, and `*` (404). All routes are nested in
`<Layout>`, which draws the header/footer and renders the page in `<Outlet />`.

### `api/items.js` – the only place that knows URLs
`request()` adds JSON and `X-Edit-Key` headers, handles 204 (no body), and converts errors
into `ApiError(message, status, details)`. A network failure (server down) becomes a clear
"Cannot reach the server" message instead of a cryptic `TypeError`.

### `utils/itemRules.js` – client validation
Same rules as the server, written as a plain function `validateItem(values, now)` that returns
`{ field: message }`. Client validation is for **speed and friendliness** (no round trip);
server validation is for **security** (anyone can call the API with curl). `now` is a
parameter so tests can pin "today". `todayISO()` returns today's date in the **user's** time
zone (see §6).

### `utils/editKeys.js`
Tiny wrapper around `localStorage` that maps item id → edit key. Wrapped in `try/catch`
because `JSON.parse` of corrupted storage must not crash the app.

### `utils/format.js`
`formatItemDate` shows item dates **in UTC**: a date picked as "11 Dec" is stored as
`2026-12-11T00:00:00Z`; showing it in local time west of UTC would display "10 Dec".
`formatTimestamp` is for real moments like `resolvedAt`, shown in local time.

### Components (`components/`)
- `Layout` – header with nav links and the footer.
- `Alert` – coloured message box; uses `role="alert"` for errors so screen readers announce them.
- `StatusBadge` – "Lost"/"Found" plus "Resolved".
- `ItemCard` – one result in the grid, links to the detail page.
- `StatsBar` – the three counters at the top of the browse page.
- `FilterBar` – search box and dropdowns. Dropdowns apply immediately; the search text only
  on submit (fewer requests). It gets a `key={filters.q}` from the page so its internal
  input state resets when the URL changes (e.g. browser back button).
- `Pagination` – Previous/Next buttons, hidden when there is one page.
- `OwnerActions` – the "Manage your report" card (Edit / Mark as found / Delete, or a "resolved"
  note) when this browser has the edit key, otherwise the "Posted this report?" key form. It is
  **presentational**: it holds no state and calls no API; it gets `item`, `editKey`, `busy`,
  `keyInput` and callbacks (`onResolve`, `onDelete`, ...) from `ItemDetailPage`. (Extracted
  from the page by Code0, see README Task 5.)
- `ItemForm` – shared by "report" and "edit". Holds the values in state, validates on submit,
  shows each error under its field (`aria-invalid` + `aria-describedby` for accessibility),
  disables the button while saving, and if the server rejects the data it shows the server's
  message and maps `details` back onto the fields.

### Pages (`pages/`)
- `BrowsePage` – filters live in the **URL** (`?type=lost&q=charger`), so searches can be
  bookmarked and the back button works. The effect that loads items uses an `ignore` flag:
  if the user changes filters quickly, a slow old response can't overwrite a newer one.
  Shows loading, error, empty, and results states.
- `NewItemPage` – calls `createItem`, saves the edit key, then navigates to the detail page
  with `state: { created: true }` so it can show the success banner with the key.
- `ItemDetailPage` – loads one item and owns all state and actions; it renders
  `<OwnerActions>` for the owner controls or the key form. Owner actions go through
  `runOwnerAction`, which shows errors and, on **403**, forgets the wrong key. A `flash`
  state holds the one-off banner ("created", "updated", "resolved") so an old banner
  disappears after the next action. Delete asks for confirmation first.
- `EditItemPage` – pre-fills `ItemForm`, locks the lost/found type, and sends **only the
  editable fields** (the server's strict schema would reject `id`, `status`, `createdAt`).
- `NotFoundPage` – for unknown URLs.

### `index.css`
Plain CSS with variables for colours, a responsive grid (`auto-fill, minmax(250px, 1fr)`),
and one media query that stacks forms on phones. No UI framework, to keep the bundle small
and every style explainable.

---

## 5. Tests

**Server (`server/tests`, Jest + Supertest + mongodb-memory-server):** each test file starts
a real, empty MongoDB in memory, and `afterEach` clears all collections so tests can't
affect each other. Supertest sends real HTTP requests to `createApp()` without opening a
port. The tests check status codes, response bodies **and** what actually ended up in the
database (e.g. that only the hash of the edit key is stored, that a rejected request saved
nothing, that a delete really removed the document).

Server: 40 tests, including one that fires three resolve requests at once and expects exactly
one 200, and one that builds an app with a write limit of 2 and expects the third POST to get 429.

**Client (`client/src/__tests__`, Vitest + React Testing Library, 15 tests):** `validateItem` unit
tests; `ItemForm` tests that type into the form like a user and check errors / submitted values /
server errors; `BrowsePage` tests that mock `fetch` and check that URL filters reach the API
and that error messages are shown; `ItemDetailPage` tests (written with Code0) for the owner
controls, resolving with the `X-Edit-Key` header, a 403 forgetting the key, and the 404 message.

**Why Jest needs `--experimental-vm-modules`:** the MongoDB driver (v7) loads Node's `os`
module with a dynamic `import()`. Jest runs tests inside a Node VM sandbox, which only
supports dynamic `import()` with that flag. Without it, the driver silently fails to build
its handshake metadata and MongoDB rejects the connection with
*"Missing required sub-document 'driver' in the client metadata document"*. I found this by
connecting with the same driver outside Jest (worked), inside Jest (failed), then reading the
driver's `runtime_adapters.js`.

---

## 6. Tricky details worth knowing

- **Time zones.** `<input type="date">` gives `"2026-12-11"` with no time zone. The server
  stores it as midnight UTC. In India (UTC+5:30), just after local midnight the date is
  already "tomorrow" while it's still "today" in UTC, so a strict "not in the future" check
  would reject a legitimate "today". Hence the 1-day slack on the server, `todayISO()` in the
  user's zone on the client, and UTC display.
- **Regex injection.** User search text is escaped before building a `RegExp`.
- **Mass assignment.** Strict Zod schemas + the edit page sending only editable fields mean a
  client can't set `status`, `editKeyHash`, or `_id`.
- **Race conditions in effects.** The `ignore` flag in `useEffect` cleanup.
- **Race conditions on the server.** "Check, then write" in two steps is unsafe when requests
  overlap; a single conditional update (`findOneAndUpdate` with `status: 'open'` in the
  filter) is atomic.
- **Status codes.** 201 create, 204 delete, 400 bad input, 401 no key, 403 wrong key,
  404 missing, 409 state conflict (already resolved), 413 body too large, 429 too many
  requests, 500 unexpected.

---

## 7. Questions an interviewer might ask (with short answers)

1. *Why validate on both client and server?* Client = fast feedback; server = the only
   validation you can trust.
2. *Why Zod and Mongoose validation?* Zod validates the request (shape, unknown fields,
   friendly messages); Mongoose validates what's saved, even from scripts like `seed.js`.
3. *How would you add real accounts?* A `User` model with bcrypt-hashed passwords, JWT or
   session cookie, an `auth` middleware that sets `req.user`, and `owner: ObjectId` on
   items, replacing `requireEditKey`'s hash check with `item.owner.equals(req.user.id)`.
4. *How does pagination work?* `skip = (page-1) * limit`, `limit` capped at 50, plus a
   `countDocuments` for `totalPages`. For very large collections, cursor-based paging
   (`date < lastSeenDate`) would be faster than `skip`.
5. *What happens if MongoDB is down at startup?* `server.js` logs it and exits with code 1.
6. *Why is `/stats` above `/:id`?* Routes match in order; otherwise "stats" is treated as an id.
7. *What if two people click "Mark as found" at the same moment?* Both requests reach
   `findOneAndUpdate({ _id, status: 'open' })`; MongoDB applies them one at a time, so only
   the first matches. The second finds no open item and gets 409.
8. *Why rate-limit only writes?* Reads are cheap and are what most users do; writes create data
   and are where spam and key guessing happen. Downside: a whole campus behind one NAT IP shares
   the limit.
9. *How did you check the AI's answers?* By running everything: curl for each status code,
   a concurrency probe for the race, mutation testing for the generated tests, and diffs plus the
   browser for the refactor. See the README's Code0 section.
