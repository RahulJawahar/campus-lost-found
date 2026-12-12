# Campus Lost & Found

A small full-stack MERN app where students report items they **lost** or **found** on
campus, search other people's reports, contact the poster, and mark a report as resolved
once the item is back with its owner.

**The problem:** today lost items are announced in WhatsApp groups and on notice boards.
Messages scroll away within hours, there is no search, and nobody knows whether an item was
already returned. Campus Lost & Found gives one searchable board with a clear open/resolved
status, and posting takes under a minute with no sign-up.

Built by **Rahul J** for the Frigga Cloud Labs Software Developer Intern challenge.

---

## Features

- **Report an item** as lost or found, with category, location, date, description and contact.
- **Browse and search** open reports: keyword search (title, description, location), filters by
  type, category and status, and pagination. Filters are kept in the URL, so searches can be
  bookmarked and the back button works.
- **Item page** with all details and a `mailto:` link to contact the poster.
- **Manage your own report without an account**: the server issues a secret *edit key* when you
  post (stored only as a SHA-256 hash). The browser remembers it, so you can **edit**,
  **mark as found/returned** or **delete** your report. You can also paste the key on another device.
- **Live counters** of open lost, open found and resolved reports.
- **Validation on both sides**: instant per-field messages in the form, and strict server-side
  validation (unknown fields rejected, trimmed strings, email format, date not in the future
  and within the last year).
- **Consistent error handling**: correct HTTP status codes (201, 204, 400, 401, 403, 404, 409,
  413, 429, 500), one central error middleware, and a user-readable message for every failure,
  including "server unreachable".
- **Safe under concurrent requests and abuse**: resolve/edit are atomic conditional updates,
  write requests are rate-limited, and the list endpoint doesn't expose contact emails.

## Technologies used

| Layer | Technology |
|---|---|
| Frontend | React 19, React Router 7, Vite 8, plain CSS |
| Backend | Node.js 22, Express 5, Zod 4 (request validation), Helmet, CORS, express-rate-limit, Morgan |
| Database | MongoDB 8 with Mongoose 9 |
| Server tests | Jest 30, Supertest, mongodb-memory-server |
| Client tests | Vitest, React Testing Library, user-event, jsdom |
| AI assistant | Code0 VS Code extension (frigga.code0) |

## Architecture

```
┌──────────────────────┐   /api/*   ┌──────────────────────────────────────────┐        ┌──────────┐
│ React (Vite, :5173)  │ ─────────► │ Express API (:5000)                      │ ─────► │ MongoDB  │
│ pages → api/items.js │ ◄───────── │ routes → validate → requireEditKey →     │ ◄───── │ "items"  │
│                      │    JSON    │ controllers → Mongoose model             │        │          │
└──────────────────────┘            │ errors → central errorHandler            │        └──────────┘
                                    └──────────────────────────────────────────┘
```

In development the Vite dev server proxies `/api` to Express, so the browser talks to one origin.

```
campus-lost-found/
├── client/                      React frontend (Vite)
│   ├── src/api/items.js         the only module that calls the API; turns errors into ApiError
│   ├── src/components/          Layout, ItemForm, ItemCard, OwnerActions, FilterBar, StatsBar, Pagination, Alert, StatusBadge
│   ├── src/pages/               BrowsePage, NewItemPage, ItemDetailPage, EditItemPage, NotFoundPage
│   ├── src/utils/               itemRules (client validation), editKeys (localStorage), format (dates)
│   └── src/__tests__/           Vitest + React Testing Library tests
├── server/                      Express REST API
│   ├── src/config/              env loading, MongoDB connection (real or in-memory)
│   ├── src/models/Item.js       Mongoose schema, indexes, JSON output shape
│   ├── src/validators/          Zod schemas for body, query and params
│   ├── src/middleware/          validate, requireEditKey, notFound, errorHandler
│   ├── src/controllers/         request handlers
│   ├── src/routes/              URL → middleware → controller
│   ├── src/utils/               ApiError, edit-key helpers
│   ├── src/app.js / server.js   app factory (used by tests) / entry point
│   └── tests/                   Jest + Supertest API tests
└── docs/                        WALKTHROUGH.md (plain-words code tour) and screenshots
```

### REST API

| Method | Path | Description | Success | Errors |
|---|---|---|---|---|
| GET | `/api/health` | Health check | 200 | |
| GET | `/api/items` | List items. Query: `type`, `category`, `status` (`open` default, `resolved`, `all`), `q`, `page`, `limit` (≤ 50) | 200 `{items, page, limit, total, totalPages}` | 400 |
| GET | `/api/items/stats` | Counts per type and status | 200 | |
| GET | `/api/items/:id` | One item | 200 | 400, 404 |
| POST | `/api/items` | Create an item | 201 `{item, editKey}` + `Location` | 400, 413 |
| PATCH | `/api/items/:id` | Edit fields (header `X-Edit-Key`) | 200 | 400, 401, 403, 404, 409 |
| PATCH | `/api/items/:id/resolve` | Mark resolved (header `X-Edit-Key`) | 200 | 400, 401, 403, 404, 409 |
| DELETE | `/api/items/:id` | Delete (header `X-Edit-Key`) | 204 | 400, 401, 403, 404 |

Any route can also return **400** for a malformed JSON body and **413** for a body over 10 kB.
Write requests (POST/PATCH/DELETE) are rate-limited per IP and return **429** when the limit is hit.
`GET /api/items` leaves out `contactEmail`; it is only returned by `GET /api/items/:id`.

Every error has the same shape:

```json
{ "error": { "message": "Validation failed", "details": [{ "field": "contactEmail", "message": "Contact email must be a valid email address" }] } }
```

## Setup and installation

**Prerequisites:** Node.js 20.12 or newer (developed on 22.19), npm, and one of:
a local MongoDB server, a MongoDB Atlas connection string, or nothing at all
(the API can start an in-memory MongoDB, see below).

```bash
git clone <this-repo-url>
cd campus-lost-found

cd server
npm install
cp .env.example .env        # Windows PowerShell: Copy-Item .env.example .env
# edit MONGODB_URI in .env if needed; use MONGODB_URI=memory if MongoDB is not installed

cd ../client
npm install
```

`server/.env` settings:

| Variable | Default | Meaning |
|---|---|---|
| `PORT` | `5000` | API port |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/campus_lost_found` | MongoDB connection string, or `memory` for a throwaway in-memory database |
| `CLIENT_ORIGIN` | `http://localhost:5173` | Origin allowed by CORS |
| `WRITE_RATE_LIMIT` | `100` | Max create/edit/resolve/delete requests per IP per 15 minutes (`0` = off) |

Optional: fill the database with 8 sample items (this **deletes** existing items first):

```bash
cd server && npm run seed
```

## How to run

Two terminals, one command each:

```bash
# terminal 1: API on http://localhost:5000
cd server && npm run dev

# terminal 2: React app on http://localhost:5173
cd client && npm run dev
```

Open http://localhost:5173.

Run the tests:

```bash
cd server && npm test      # 40 API tests on an in-memory MongoDB
cd client && npm test      # 15 client tests (validation, form, browse and item pages)
```

The first `npm test` in `server/` downloads a MongoDB binary for mongodb-memory-server
(cached afterwards). To reuse an installed MongoDB instead, set
`MONGOMS_SYSTEM_BINARY` to the path of your `mongod` executable.

Production build of the client: `cd client && npm run build` (output in `client/dist`).

## Screenshots

| Browse and stats | Keyword search incl. resolved items |
|---|---|
| ![Browse page](docs/screenshots/01-browse.jpg) | ![Search](docs/screenshots/02-search.jpg) |

| Client-side validation | Report created, edit key shown once |
|---|---|
| ![Validation](docs/screenshots/03-form-validation.jpg) | ![Created](docs/screenshots/04-item-created.jpg) |

| Resolved report | Wrong edit key (403) handled |
|---|---|
| ![Resolved](docs/screenshots/05-resolved.jpg) | ![Wrong key](docs/screenshots/06-wrong-edit-key.jpg) |

## AI development experience

**Setup:** Code0 VS Code extension (frigga.code0) v2.3.2 in VS Code 1.150, with the free
OpenRouter provider and the "Auto (free)" model, in "asks first" mode. Code0 needs approval
before changing files. The project folder was its own git repository before it was opened,
so Code0 scoped its sessions to `campus-lost-found`.

**How it was used:** each task was a prompt in Code0's chat panel. The answers were read in
full from Code0's session log, then checked against the code, the running API, the test suite
and the browser before anything was accepted. Code0 was used for five kinds of work:
understanding the codebase, code review, writing tests, debugging and refactoring (details below).

**What worked well**
- **Reading and tracing code.** It read the right files on its own and produced an accurate
  request trace with a correct status-code table.
- **Writing tests that match the project's style.** A "Test Writer" helper drafted the test file,
  and the main agent checked the draft against the components before saving it.
- **Mechanical refactors.** The extraction was clean, and Code0 ran the tests itself.
- **Broad reviews.** It covered security, data exposure, concurrency and operational issues.

**What needed care**
- **Answers are not automatically right.** In the review, one finding had the right fix but a
  wrong explanation: it predicted a `500 VersionError`, and an experiment showed `200, 200, 409`.
  The architecture answer missed two status codes and described a header that is never sent.
- **Not every suggestion is worth taking.** About half of the 17 review findings were minor or
  matters of preference. Each was accepted or declined with a reason (see Task 2).
- **The free tier is small.** The free OpenRouter account allows 50 requests a day. The first
  review handed the work to two helper agents, which used up the quota and stopped before
  reporting anything. Asking Code0 to "do the review yourself; do not spawn helper agents"
  fixed this.
- **Long-running commands can block a session.** Code0 ran `npm test`, which started an 86 MB
  MongoDB download, and its tool call never returned. Messages typed afterwards were held behind
  it. A new session plus a prompt that limits which commands to run ("run only the client
  tests") solved it.

## Code0 usage examples

### 1. Understanding the codebase: tracing "Mark as found" end to end
**Prompt:** explain the architecture and walk through, file by file, what happens when a user
clicks "Mark as found", listing every HTTP status code that path can return.

**How it helped:** Code0 read 13 files and produced a step-by-step trace:
`ItemDetailPage` → `api/items.js` → `app.js` → `itemRoutes` (`validId` → `requireEditKey` →
`resolveItem`) → Mongoose → back to `setItem` and the success banner. It included a status
table (200/400/401/403/404/409/500) and explained the order in which the checks run, which
decides which error wins.

**Verified independently:**
- Reproduced every status code with `curl` against the running API (bad id → 400, no key → 401,
  unknown id → 404, wrong key → 403, double resolve → 409).
- Found two mistakes. It missed that the JSON body parser runs before the route, so a malformed
  body returns **400** and a body over 10 kB returns **413**, even on resolve; both confirmed
  with curl. It also said the client sends `Content-Type: application/json` on resolve, but
  `client/src/api/items.js` only sets it when there is a body.

**Outcome:** used to cross-check `docs/WALKTHROUGH.md`. The API table in this README was
corrected to show 400 on the resolve route.

### 2. Code review of `server/src` (two attempts)
**Attempt 1:** "Review server/src for bugs, security problems and missing validation…". Code0
delegated to a "bug-hunter" and a "security-reviewer" helper agent. Both hit the free daily
request limit and ended without a report. **Result: no findings.**

**Attempt 2:** the same prompt plus "do the review yourself; do not spawn helper agents".
Code0 read all 15 files and returned **17 findings** (1 high, 4 medium, 12 low), each with
file, line, reason and fix, plus a "what looked OK" list.

**Verified independently:** each finding was checked against the code. Finding 5 was tested
with a probe test that sends three concurrent resolve requests.

| # | Finding (Code0) | Verdict | Action |
|---|---|---|---|
| 1 | `seed.js` wipes whatever DB it points at | Correct | Seeding a production DB now requires `SEED_CONFIRM=wipe` |
| 2 | `GET /api/items` returns every poster's email | Correct; the list UI never shows it | List now omits `contactEmail` (new test) |
| 3 | Anyone can post with someone else's email | Correct, follows from "no accounts" | Added to Known limitations |
| 4 | No rate limiting | Correct | `express-rate-limit` on POST/PATCH/DELETE, returns 429 (new test) |
| 5 | Check-then-save race; concurrent resolves give 500 (`VersionError`) | **Race real, symptom wrong.** The probe returned `200, 200, 409`: two "successful" resolves, and the second silently overwrote `resolvedAt`. Mongoose only version-checks array changes, so no `VersionError` occurs | Resolve and edit are now one conditional `findOneAndUpdate({ _id, status: 'open' })`; new test expects exactly one 200 |
| 6 | `getStats` crashes on unexpected `type` values | Only reachable with data inserted outside the API | Guard added (new test) |
| 8 | Shutdown doesn't wait for in-flight requests | Correct | `server.close` awaited, re-entry guard, 10 s fallback |
| 10 | `MONGODB_URI=memory` usable in production | Correct | Refused when `NODE_ENV=production` |
| 12 | `page` unbounded | Correct | Capped at 10 000 (new assertion) |
| 7 | Regex search can't use an index | Correct; fine at campus scale | Already in Known limitations |
| 9, 11 | No env validation; Mongoose model looser than Zod | Partly correct, low impact | Not changed (noted) |
| 13 | Unknown query params silently ignored | Deliberate: lenient query parsing | Declined |
| 14–17 | Control chars, epoch dates accepted, URL echoed in 404 JSON, POST not idempotent | Minor. The form disables Submit while saving, which prevents double posts | Declined |

**Outcome:** 8 fixes and 5 new server tests (40 in total, all passing). Finding 5 was the most
valuable: a real concurrency bug, though Code0's explanation of the symptom was wrong.

### 3. Writing tests: `ItemDetailPage.test.jsx`
**Prompt:** create Vitest + React Testing Library tests in the style of `BrowsePage.test.jsx`,
covering the owner controls, resolve with the `X-Edit-Key` header, the 403 path and the 404 path.

**How it helped:** a "Test Writer" helper drafted the file. The main agent checked it against
`Alert.jsx` (`role="alert"` vs `role="status"`), `vite.config.js` (`restoreMocks`) and the test
setup, then saved it and ran the suite (15/15).

**Verified independently:**
- Re-ran the suite: 15/15 pass.
- **Mutation testing:** the code was broken on purpose three times, and each time exactly the
  matching test failed:
  1. Not forgetting the key on 403 → the 403 test fails.
  2. Dropping the `X-Edit-Key` header in `api/items.js` → the resolve test fails.
  3. Showing a generic title on 404 → the 404 test fails.

**Outcome:** kept unchanged. Minor style difference: it uses `fireEvent`, while the form tests
use `userEvent`.

### 4. Debugging: the Jest-only MongoDB handshake error
**Context:** early on, every server test failed with *"Missing required sub-document 'driver'
in the client metadata document"*, while the same connection code worked in plain Node. The
root cause had already been found and fixed by hand (see Testing and bugs found, item 1).
Code0 was given the original symptom to see whether it would reach the same cause independently.

**How it helped (partly):** Code0 correctly worked out that the message comes from `mongod`
rejecting the handshake, not from the driver. It then started reading the driver's
`client_metadata.js` and suspected Jest's VM-module sandbox, which is the right direction.

**What went wrong:** it then ran the server tests. Without a cached binary, mongodb-memory-server
downloaded MongoDB 8.3.16 (86 MB), and Code0's tool call never returned. It reached no
conclusion.

**Verified independently:** the full server suite was re-run the way a fresh clone would run it
(downloaded 8.3.16 binary, no local override). All tests pass in about 5 s, so the hang was
specific to Code0's tool environment, not to the project.

**Outcome:** no fix taken from Code0. Lesson: when an agent works on test failures, tell it which
commands it may run.

### 5. Refactor: extracting `OwnerActions`
**Prompt:** extract the "Manage your report" / "Posted this report?" section of
`ItemDetailPage.jsx` into `components/OwnerActions.jsx` without changing behaviour, then run only
the client tests.

**How it helped:** Code0 created a presentational component (state and API calls stay in the
page; the component receives props and callbacks), replaced about 35 lines of JSX in the page,
removed the now-unused `isOpen`, and ran the client tests itself.

**Verified independently:**
- Diffed the page before and after. It is a pure extraction: markup, class names and handlers are
  identical, and the only change is `item.id` instead of the route `id` in the Edit link (the same
  value).
- 15/15 client tests pass, including Task 3's tests, which cover exactly this section.
- In the browser, "Mark as returned" on a real item showed the success banner and the
  resolved state.

**Outcome:** kept. `ItemDetailPage.jsx` is shorter, and the owner UI can be read and tested on its own.

---

## Testing and bugs found

**Automated tests**

- `server/tests/items.test.js` (38 tests) covers every endpoint: success paths, every error
  status, validation rules (table-driven), search/filter/pagination, regex characters in search,
  stats aggregation, edit-key checks (401/403), state rules (409 after resolve), **concurrent
  resolves** (exactly one succeeds), **rate limiting** (429), and **database
  checks** (the item is really stored, only a hash of the key is saved, rejected requests save
  nothing, deletes really delete).
- `server/tests/editKey.test.js` (2 tests) covers key generation and constant-time comparison.
- `client/src/__tests__/` (15 tests) covers the client validation rules, the form (errors, submitted
  values, server error display), the browse page (URL filters reach the API, error and offline
  messages) and the item page (owner controls, resolve with the edit key, 403 and 404 handling;
  written with Code0, see Task 3).

**Manual end-to-end check** in the browser against a real local MongoDB: report → validation
errors → create → edit → mark as found → search with status "All" → wrong edit key.

**Bugs found and fixed during development**

1. **Jest could not connect to MongoDB** (`Missing required sub-document 'driver' in the client
   metadata document`) although the same code worked in plain Node. Root cause: MongoDB driver 7
   loads `os` via dynamic `import()`, which Jest's VM sandbox only supports with
   `--experimental-vm-modules`; the failure was swallowed and the handshake went out without
   client metadata. Fix: run Jest with that flag (`server/package.json`).
2. **Edit page would always fail with 400**: it sent the whole item (`id`, `status`, `createdAt`)
   back to the strict PATCH schema. Fix: send only the editable fields.
3. **Stale banner**: after editing and then resolving, "Changes saved." stayed on screen. Fix: a
   `flash` state that each action replaces.
4. **Inconsistent date format**: "Resolved on" used a different format from the other dates. Fix:
   a shared `formatTimestamp` helper.
5. **Concurrent resolves both "succeeded"** (found through Code0's review, Task 2): two requests
   could both pass the "still open?" check, and the second overwrote `resolvedAt`. Fix: one atomic
   conditional update.
6. **Time-zone edge case (prevented by design)**: a strict "date not in the future" check rejects
   "today" for users ahead of UTC just after midnight; the server allows one day of slack, the
   client compares in the user's own time zone, and item dates are displayed in UTC.

## Known limitations

- **No user accounts.** Ownership is proven with the edit key. If the browser storage is cleared
  and the key wasn't saved elsewhere, the report can no longer be edited.
- **Contact emails are public** on the item page (spam risk). A relay/contact form would hide them.
- **No image uploads** for items.
- **Anyone can post using someone else's email** (emails aren't verified), and there is no CAPTCHA
  or moderation. Write requests are rate-limited per IP, but students behind one campus NAT
  share that limit.
- **Search is a regex scan**, fine for a campus-sized dataset; a large deployment should use a
  MongoDB text index or Atlas Search.
- **Validation rules are duplicated** in the client (`itemRules.js`) and server (`itemSchemas.js`)
  and must be kept in sync by hand.
- **Dates have day precision** and are stored as midnight UTC.
- **No end-to-end browser test suite** (e.g. Playwright); the full flow was tested manually.
- `npm audit` reports moderate advisories in Jest's own dev-dependency tree (`glob`); they do not
  affect the running app.

## License

MIT
