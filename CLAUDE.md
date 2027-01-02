# CLAUDE.md — web.jair-builders (Nuxt 4 + Nuxt UI v4)

Stack: **Nuxt 4 (SPA, `ssr: false`), Vue 3, TypeScript strict, Nuxt UI v4 (Tailwind v4), Pinia, VueUse, Vitest.**
Consumes the Laravel API at `runtimeConfig.public.apiBase` (`NUXT_PUBLIC_API_BASE`, default `http://localhost:8080`) under `/api/v1`.
Design source and phases: see `../CLAUDE.md`. Load the `nuxt-ui` skill before UI work.

## Core rule: the server decides

- **Never compute what the server owns**: totals, VAT, wholesale price, stock availability, which overrides need the Owner PIN. Show what the API returns (`POST /pos/quote` etc.); local math is only for live previews and is replaced by the server answer.
- **Permissions**: hide what the user can't do with `auth.can('…')` (from `GET /me`), but rely on the API to enforce it. Clerk never sees cost — the API omits it; or sends `null` (dashboard); render "Restricted" via `UiRestricted`, never a blank or ₱0.

## API access

- Only through `useApi()` (`app/composables/useApi.ts`): sends credentials + `X-XSRF-TOKEN`, fetches `/sanctum/csrf-cookie` when needed, retries once on 419, sends 401 to `/login`, and a 403 with `must_change_password` to `newSecretRoute`.
- Every failure is an `ApiError` (`app/utils/api-error.ts`): `.field(name)` for form errors, `.isLocked` / `.retryAfter` for 423, `.requiredAuthorizations` when an Owner PIN is needed.
- `app/types/api.ts` mirrors the API resources one for one — update it with every resource change. Lists are `Paginated<T>` (`data/links/meta`); action results that create a document are `ActionResult<T>` (`{ data, number }`).

## Loading: a page never waits for the API

- **No `await` at the top level of a page's or component's `<script setup>`** (`await useAsyncData`, `await load()`): it keeps the page before it on screen until the API answers. A click opens the page at once, with its title, buttons, filters and table headings. Only the print windows wait.
- Something needed first (the catalog, for ids in the URL) is awaited inside the fetcher.
- **Pending and nothing to show: skeleton. Pending with rows: the rows stay**, under the thin loading bar of `UTable`. "Nothing found" only when `status !== 'pending'`; never ₱0.00, 0 or "No data" for something not known yet.
- **A list has only the fields of its table; a click loads the record.** Row types in `types/api.ts` are separate (`ProductRow`, `SaleRow`, `CustomerRow` …), so `pnpm typecheck` finds a screen that uses a field its list doesn't send. Every slide panel goes through `useRecordPanel()`: it opens at once with the row's title and `<UiPanelSkeleton look="form|detail" :sections>` until the record is there. Mount forms only with the full record, they copy it once. `test/record-panels.spec.ts` checks every panel: add new ones there.
- A page with sections asks only for the data of the open one (`SECTION_DATA` in Admin).
- `status === 'error'`: `<UiLoadError title @retry>`, never an endless skeleton.
- Shapes: `<UiTableSkeleton :columns>` in the `#body-top` slot of every `UTable` (set `cell` to the side padding of its `ui.td`), `<UiListSkeleton look="card|line">`, `loading` on `UiStatTile`, `UiSideNav`, `ProductsLevelTiles` and `ProductsFilterBar`; anything else from `USkeleton` in an `aria-hidden` box with one `sr-only` "Loading" (each bar announces itself otherwise). `test/page-loading.spec.ts` checks every menu page: add new ones there.

## Several stores

- `useApi()` sends the store picked in the sidebar (`AppStorePicker`) as `store_id` with every request and download; a `store_id` in the query or body wins. Pages need no filter of their own, only `storeId` in the watcher that goes back to page 1.
- **With one store nothing about stores shows.** Lists show their Store column or line with `showsSeveral`; details, receipts and Transfers with `hasBranches`.
- A form that writes: `useStoreChoice()` + `<UiStoreField v-if="mustChoose">`, `...payload.value` in the body, button off while `isMissing`. Never guess a store.
- The POS has its own store per device (`useCounterStore()`, asked by `AppCounterStoreModal`; its requests spread `pos.inStore`), apart from the picker. People without a back office have no picker.
- Show `selling.price` (what the store asks), and `price` only where the normal price is edited.
- `/transfers` works like `/sales`: sidebar, or the counter layout for clerks with `transfer-stock`.

## Auth + routing

- `app/stores/auth.ts` (Pinia): `user`, `can()`, `canApprove` (`authorize-overrides`), `landingRoute()` (`view-reports` → `/dashboard`, time clock without POS → `/my`, else `/pos`), `newSecretRoute`, `login()` / `loginWithPin()`. Never branch on role codes; roles are editable data.
- `app/middleware/auth.global.ts` reads page meta: `public`, `guestOnly`, `permission`. Users with `must_change_password` are sent to `/account/password`, or `/account/pin` when they sign in with a PIN, before anything else is loaded (the API refuses it).
- "Keep me signed in" exists for PIN sign-ins only. Everyone else is signed out after 2 hours without activity in any tab (`useIdleSignOut()`, in `app.vue`). Signing in drops the cached lookups: roles and permissions are in there only for people who manage users. The page to return to goes through `safeRedirect()`.
- Layouts: `default` (back office: `UDashboardGroup` + steel `UDashboardSidebar`, in normal flow), `counter` (dark header: who is signed in, one page link, then a labelled, outlined Sign out that must not look like a page link; held sales live in the cart panel, not here; the full-screen POS uses `layout: false` + `<NuxtLayout name="counter">`). `/sales` is a back-office page (sidebar), but its page middleware switches users without any other back-office page (`useHasBackOffice()`, clerks) to `counter`, `auth` (steel side panel).
- Employees (`signs_in_with_pin`) use the `default` layout too: the same sidebar with only Dashboard (`/my`) and Time Clock, no Open point of sale (needs `use-pos`). `useNavigation()` picks the menu by PIN sign-in, not by `use-time-clock`, which the Owner has as well. On `/my` only today's row is a link; the days before are muted and only for reading.
- Back-office pages wrap content in `<AppPagePanel title>` (navbar, optional `#actions`). `is-counter`: no sidebar buttons, for a page shown in the counter layout. Filters go in the body right above the list, with no lines around them: `flex min-w-0 flex-col gap-4` holds the filter row and the list (Products, Customers, Sales). KPI tiles, when there are any, come above the filters; on Products they are the stock level filter themselves (`ProductsLevelTiles`).
- **One scrollbar: the browser window.** The sidebar and the page's title bar are sticky; no scroll areas inside a back-office page (only sideways ones). Stick things below the title bar at `top-(--ui-header-height)`. `/pos` keeps its own fixed panes; in the counter layout the page scrolls below the dark header.

## Nuxt UI first

**Always use a Nuxt UI component when one fits**; look it up (Nuxt UI MCP or the `nuxt-ui` skill) before writing raw HTML or a native control. Dates: `UCalendar` in a `UPopover` (`UiDateRange` for a first and last day), `UInputDate` / `UInputTime` for typed ones, never `type="date"` or `type="datetime-local"`. PINs: `UiPinInput` (`UPinInput`), never a text field. Our own `Ui*` components come next, they are built on it. Raw elements only where Nuxt UI has nothing that fits, such as a table with grouped rows.

## Look (design canvas "hi-vis workshop")

- Colors (`app/assets/css/main.css` + `app/app.config.ts`): `primary` = hi-vis amber `#F5B700` (ink text, **one primary button per screen**), `secondary`/`info` = steel `#23394A` (navigation, secondary), `success` = go green `#17663F`, `error` = stop red `#B3261E`, `warning` = caution `#8C5A00`, `neutral` = stone. Extra tokens: `text-ink`, `bg-concrete` (page ground), `bg-sand`, `ring-line`.
- Use semantic classes (`text-muted`, `bg-elevated`, `bg-secondary-500`); ESLint rejects raw palette colors (`bg-steel-500`, `text-gray-500`).
- Fonts: **Archivo** (`font-display`, headings and big money) + **Inter** body; tabular numbers everywhere.
- Corners (sizes in `main.css` `@theme`, never `--ui-radius`, which multiplies them all): cards, tiles, tables and windows 12px (`rounded-2xl` / `rounded-xl`); buttons, fields, filter pills and small boxes 8px (`rounded-md` / `rounded-lg`); `rounded-full` only for icon circles and counts. Cards have no shadow, except the POS category cards (`shadow-raised`), which must stand apart from the products.
- Form fields: explanations go in `<UiField info="…">` (an (i) popover after the label, opens on tap), **never `help=` under the input**: it wraps and breaks row alignment. `hint` only for short tags like "optional". Multi-column field rows use `items-end`.
- Control sizes are set once in `app/app.config.ts`: fields, pickers and buttons are 48px like the filter pills, 16px text in fields and labels, icon-only buttons 44px, 24px checkboxes, 44px rows in open lists. Don't set `size` or heights on back-office controls. Field outlines, outlined buttons and pills share `border-accented` (3:1 on white); placeholders are as dark as `text-muted`.
- Touch: POS buttons 56px (`size="xl"`, `h-14`), keypad keys 64px (48px on phones), back-office controls 48px, ≥8px gaps. Destructive actions are `color="error"` and confirm first.
- Formatting helpers (`app/utils/format.ts`): `peso()`, `qty(amount, unit)` (quantities always show their unit), `signedQty()`, `percent()`, `when()`; for the time clock `clockTime()`, `clockDateTime()`, `calendarDay()`, `dayRange()`, `hours()`, `storeToday()` (always the store's time zone) and `mobileNumber()`.

## Small screens

Every screen works from 360px wide; the counter (1366×768) is the main layout, so add `max-*:` rules instead of changing it.

- Nothing scrolls sideways except report tables (first column stays put) and filter pills (`UiChipGroup scroll`, one row below lg). Grid columns that hold a scroller need `minmax(0,1fr)`.
- Tables: secondary columns get `meta: hideBelow.md | .xl | ['2xl']`, the main one `meta: mainColumn` (`app/utils/table.ts`); repeat what matters under the main cell (`md:hidden`). Rows that open something: `@select` (pointer, hover, press and focus styles come from `app.config.ts`) plus `openColumn()` as the last column, an arrow for touch screens. Rows that do nothing get neither. Sortable headers: `sortHeader(label, 'right')` with `enableSorting: true` and `sortDescFirst`; paginated lists sort on the server (`v-model:sorting` + `manualSorting`, order in the URL, see `/stock`).
- `AppPagePanel` moves `#actions` to its own row below 768px. Cards with their own overflow never shrink below xl.
- `/pos` shows products or cart below md, with a back button. From xl a tab on the cart's left edge widens it to two columns (lines at full height; held sales, customer, totals and buttons beside them), kept per device in `localStorage` (`pos-cart-wide`). The category cards then take two even rows (`categoryColumns`). Same blocks placed with `xl:` grid classes, so give a new cart block a column and row there too.
- Choice tiles go one per row on phones; `compact` keeps the columns and drops the descriptions (pay sheet, Owner PIN).
- Inputs stay 16px on phones (smaller text makes iPhones zoom in). The Owner PIN pad must fit at 390×664 (iPhone Safari with its bars); the pay keypad scrolls its last rows there.

## Shared UI

- `UiTouchKeypad` (v-model text buffer; `allow-decimal`, `extra='00'|'±'`; logic in `utils/keypad.ts` `pressKey()`), `UiChipGroup` (pill filters with counts and an optional `icon` colored by `tone`, or `look="tile"` choice tiles: tinted icon box + bold name + one-line `sub`, colored by `tone`; 3+ `columns` stack the icon on top; or `look="card"` for a filter found by picture (POS categories with their item counts): round icon, name and `sub` centred, equal widths that fill the row. Every choice between options uses tiles; build lookup ones with `useLookups().tiles(name, filter?)` or `toTile(row)`, local ones with `icon`/`tone`/`sub` inline), `UiSideNav` (white card on the left switching sections of a page: grouped links with an icon each, soft steel tint on the open one, `active` value from the URL, optional `count`, optional `children` sub-menu that the row folds and unfolds, open while its section is; it never scrolls by itself: one taller than the window scrolls with the page until its last link shows; give each group its own `active` when the panel holds filters that combine; Reports, Admin and Stock, inside `flex flex-col gap-5 xl:grid xl:grid-cols-[240px_1fr]` with a `min-w-0` content column; below xl it is one button stuck under the title bar that drops the links down), `UiStockBadge`, `UiRestricted` (cost for owners, "Restricted" otherwise), `UiStatTile` (KPI tile, also on every report; optional `icon` in a box tinted by `tone`, above the label on narrow tiles; the box alone is `UiStatIcon`, used by the dashboard KPI links and list rows; takes every lookup `tone`; with `pressed` set, true or false, the whole tile is a toggle button that emits `press`, for a KPI that filters the list below), `UiBarcode` (EAN-13/UPC-A as SVG via `utils/ean13.ts`, `bar-height` prop; slot shown for other codes), `UiDateRange` (`v-model` `{ from, to }` as plain days, `label`, `max-days`: the "Custom range" pill at the end of the period pills, in the slot of `UiChipGroup`; no other date field beside it, the pill shows the picked days itself; two-month `UCalendar` in a popover, one month in a drawer on phones, a title over each month, days of other months hidden, month arrows only, the range as a band between two filled days; applies on Done, Clear then Done gives `undefined`), `UiPinInput` (`v-model` as text, `length`, `label` for screen readers, `size`: one hidden box per digit; `can-show` adds the eye button wherever people type their own PIN, never in the Owner PIN window, which sits on the clerk's screen; emptied from outside, the cursor returns to the first box), `UiMobileInput` (every "Mobile number" field: a `UInput` that spaces the number while typing, "0917 800 1122", and turns "+63 917…" into "0917…"; `utils/mobile.ts`; customers' "Phone" stays a plain field, it may hold a landline), `UiField` (`UFormField` + `info` → (i) popover after the label; all other props pass through).
- **Searching products**: `ProductsSearchField` everywhere but the POS. A dropdown previews the products (matched letters marked, price, what is available). With `show-all="products"` it filters a list: `v-model` follows the typing and is already debounced, so don't debounce it again; `@pick` opens the tapped product. Without it it picks for a form and empties itself; Enter then adds only an exact SKU or barcode, or the one product that matches as typed, never a close spelling. On the POS the tiles are the preview (`searchList()`), with the same rule for Enter.
- `utils/search.ts`: `searchList(items, term, textOf)` → `{ items, isClose }` for lists already in the browser (any word order, small misspellings only when nothing matches as typed, words with digits never guessed), `matchParts()` behind `<UiMatchText :text :term :is-close>`. Same rules and test cases as the API's `ProductSearch`: change both.
- `UiSearchSelect`: `USelectMenu` with that search, for pickers of names people misspell (brand, category, supplier). `ProductsSimilarProducts`: "Looks like one you already have" while adding a product.
- **All option lists come from `useLookups()`** (`GET /lookups`, loaded by the auth middleware): `options('units')`, `options('payment-methods', r => r.is_pos)`, `label('payment-methods', code)`, `find(...)`, `tiles('adjustment-reasons')`. Never hardcode units, methods, reasons, statuses or types; drive behavior from row flags (`behavior`, `min_reference_length`, `reference_label`, `is_pin_required`, `allows_decimal`). Codes are plain `string`s in `types/api.ts`.
- Admin → **Roles** (`AdminRoleEditor`, `/roles`) and **Lists** (one list at a time, picked in the sub-menu; `AdminListEditor`, generic editor for every lookup via `/lookups/{list}`: rows numbered in their order, dragged by the handle with `useReorder()`; add and edit in a slideover); PIN rules toggle `authorization-actions` rows directly.
- Admin → **Product categories** (`AdminCategoryEditor`, `/categories`): table + slideover for add/edit. A category's `icon` shows on the POS filter and in the category pickers; fall back to `DEFAULT_CATEGORY_ICON`. Icon choices for pickers live in `utils/icons.ts` (`ICON_ITEMS`, `CATEGORY_ICON_ITEMS`).
- Admin → **Brands** (`AdminBrandEditor`, `/brands`): one table with a heading row per category (`utils/brands.ts` `groupBrands()`), with search, category filter and A–Z/Z–A on the name. A brand sits under each of its categories, those without one last. The product form's picker and the brand filter of Products and Stock on hand list the chosen category's brands first (`brandPickerItems()`); the form can also create a brand, which gets that category. `ProductsProductForm` adds a product, or shows and edits one when given `product` (a row click opens it; `ProductsStoreFields` per store with levels, opening stock and own price, bodies built in `utils/product-stores.ts`): same Details / Pricing / Stock sections and field order in both, so add a new field to both. Editing locks SKU and average cost, shows `ProductsBarcodeCard` (barcode picture + Print label) and sends the price with the rest (`PATCH /products/:id`, the server logs it as `PRC-…`); stock changes open `StockAdjustPanel` on top. `v-model:dirty` keeps the panel from closing on a tap outside.
- Admin → **Stores** (`AdminStoreEditor`): name, code (locked after the first document), receipt details, open or closed; no delete. Changing one reloads `/me`, so the picker follows.
- Admin → **Users** (`AdminUserForm`): one form to add and edit. A role with `is_app_login` swaps username and email for the mobile number and shows the App login block (switch, PIN box, New PIN; `utils/pin.ts`). The PIN is shown once more after saving, never again.
- `TimeEntryReport` (one filter row: `#filters` first, then the periods; total, pages; `path`, `query`, `empty`; `#notice` at the end of the totals, where Time records shows "1 without time out" only when there is one) around `TimeEntryTable` (grouped by day, cards on phones): the employee's own report and the Owner's Time records. There a row opens `TimeRecordPanel` (correction form + `TimePunchDetails`: map link, phone, IP).
- `TimeTodayBoard`: top of Time records, always today whatever period the report shows (`GET /time-records/today`, asked again every minute while on screen): tiles Clocked in, On break, Clocked out, Not clocked in; one with people opens their list with times, phone number and a Records button.
- `TimeClockScene` (`state`): the moving picture on Time Clock (hammer while working, steaming mug on break, still moon when not timed in). Plain SVG + CSS keyframes, only inside `prefers-reduced-motion: no-preference`; anything that keeps moving gets a pause button like this one (the whole picture; its sign shows only on hover or keyboard focus; kept per device).
- `AppOwnerPinModal`: lists `RequiredAuthorization`s, reason tiles from the `override-reasons` list (or `preset-reason`; the reason's wording is what gets logged), `UiPinInput` filled by the touch keypad or a keyboard, sent at the 4th digit; one PIN posts one `POST /authorizations` per requirement and emits the granted authorizations. `utils/authorizations.ts` `uncovered()` mirrors the server matcher for UX.
- `AppSignOutModal` (`v-model:open`): the sign-out button's window (counter header, sidebar). It always asks and warns when a sale is unfinished. `useSignOut()` does the work.
- `CustomersDayList` (`rows`): charge invoices and recent activity of a customer, each in one white card with an uppercase, medium-weight heading per day and a line only between months (`utils/activity.ts` `groupByDay()`, `dayHeading()`, 12-hour `clockTime()`; rows built in `utils/customer-rows.ts`). Lists with a date on every row are grouped like this. Invoices are oldest first, as payments are applied; activity is newest first. Walk-in Customer shows no charge invoices.
- `PosHeldButton` (`count`): opens the held sales; first row of the cart panel, on phones above the search while something is held.
- POS cart lives in `stores/pos.ts`: every change is re-quoted by the server; a change needing the PIN stays `pending` and rolls back on cancel. Sales are posted with an `Idempotency-Key` generated when the pay sheet opens.
- Print views: `/print/receipt/:id` (80 mm, `?reprint=1`), `/print/invoice/:id` (A4), `/print/statement/:id` and `/print/label/:id` (50 × 30 mm barcode stickers, copies picked on the page, no auto-print) open in a new window via `usePrintWindow()` and call `window.print()`.
- Detail and edit views open in `USlideover` (`:ui="{ content: 'sm:max-w-xl', body: 'bg-concrete' }"`; plain `max-w-xl` loses to the default `sm:max-w-md`). A form with headed sections uses `<UiFormSection title>` for each (heading, then the fields on a tinted box; `#heading` slot for a badge or button) and a white body (`body: 'bg-default'`); confirmations in `UModal`.

## Composables (`app/composables/`, auto-imported)

Logic used by 2+ pages/components lives here; pages and components keep only wiring + template. Before writing logic in a page, check this list; when you copy logic a second time, extract it instead.

| Composable | Use for |
|---|---|
| `useApi()` | every API call (see above) |
| `useStores()` / `useStoreChoice()` / `useCounterStore()` | stores of the user and the picked one (`{ stores, openStores, canPick, store, storeId, showsSeveral, hasBranches, nameOf, pick }`); the store a form writes to; the store this counter sells for |
| `useAction()` | any async button/form action → `{ busy, error, run }`. `run(fn)` resolves to the result or `undefined` on failure and **shows the failure as a toast**, so add no message of your own; `error` is an `ApiError` for `UFormField :error="error?.field('x')"`. `isSilent: true` only for a page that is empty without the result and says why itself. Extra failure handling: check `error.value` after `await run(...)`. **No hand-rolled `busy` / `try…catch…finally` in `.vue` files.** |
| `useSignOut()` | signs out, empties the POS cart so the next person never gets it or its Owner approvals, goes to `/login` → `{ busy, signOut(message?) }` |
| `useIdleSignOut()` | once, in `app.vue` |
| `useRecordPanel<Row, Record>(id => path)` | a slide panel for a row of a list → `{ row, record, isOpen, open(row), reload(), openNew(), set(record), close() }`; `row` is there at once (`null` = adding), `record` is `null` until loaded; late answers are dropped, a failure shows the toast and closes; `reload()` keeps what is on screen |
| `useOpenWhile(ref)` | `v-model:open` for a modal/slideover shown while `ref` holds a value; closing clears it |
| `useReorder({ container, rows, keyOf, save, reload })` | rows put in order by dragging (SortableJS, touch and mouse) or arrow keys on the `[data-drag-handle]` button → `{ items, busy, move, onHandleKey }`; shows at once, saves the whole order, goes back when saving fails |
| `useRecordEditor({ path, toForm, reload, keyOf?, toBody? })` | add / edit / delete of a small admin table (categories, brands, lists) → `{ form, editing, removing, editorOpen, removeOpen, loading, saving, deleting, error, loadError, refresh, edit, save, remove }`; empty fields are sent as `null`; `keyOf` for records without `id`, `toBody` to leave out fields the API refuses |
| `useProductSearch({ perPage, storeId, query })` | products (`ProductOption`, `view=option`) for what is being typed, best first, with the stock of `storeId`, within the filters of `query` → `{ term, found: { term, products, total, isClose }, isLoading, settle, clear }`; late answers are dropped, `settle()` waits for the current one. Used by `ProductsSearchField`; use that component, not this, in screens |
| `usePrintWindow()` | `receipt(id, { reprint })`, `invoice(id)`, `statement(id)`, `label(id)` pop-ups |
| `usePrintableSale()` | print pages: load sale + business details (those of its store first), then `window.print()` |
| `useTabSections(path, groups)` | page sections for `UiSideNav`, open one kept in the path (`/stock/ledger`) → `{ sections, tab }`; a missing or unknown section opens the first |
| `useProductFilters()` | product list filters kept in the URL (Products, Stock on hand; both show them with `<ProductsFilterBar v-model:search :by :counts>` above the table; the stock level is pills there with `by` `'level'` on Stock on hand, and the KPI tiles `<ProductsLevelTiles :counts>` on Products) → `{ filter, category, brand, supplier, urlKey, levels(counts), link(change) }`; unknown values mean all, `link()` keeps the rest of the query. The fetcher awaits `useCatalog().load()` first; watch `urlKey`, not the filters, or the catalog's arrival asks for the list twice |
| `useLookups()` | option lists (`options`, `label`, `find`, `rows`) |
| `useCatalog()` | categories, brands + suppliers, cached per session, asked at once and shared by everyone who calls `load()` meanwhile; `categoryItems` (with icons) for every category picker; `reloadCategories()` / `reloadBrands()` after one changes |
| `useStoreSettings()` | `GET /store` (business details, counter rules), cached |
| `useTimeClock()` | the employee's clock → `{ status, refresh, loadError, punch }`; `punch(type)` sends a fresh location and the phone's details, and fails with a message that says how to turn location on |
| `useFreshLocation()` | position kept at most 90 s old while the page is on screen → `{ locate }`, passed to `useTimeClock(locate)` by the Time Clock page so a tap doesn't wait for the GPS; never asks for permission by itself |
| `usePeriodQuery(periods, fallback)` | period pills + custom range kept in the URL → `{ periods, period, customRange, query, pick, pickRange }`; the server decides the days of a named period. Used by Sales, Reports and, through `useTimePeriod()`, the time reports |
| `useNavigation()` / `useNavBadges()` | sidebar items + badge counts; `loadNavBadges()` after something settled one |
| `useHasBackOffice()` | whether the user can open a sidebar page besides Sales & returns and Transfers; safe in middleware |

Other list searches (sales, customers, transfers) use VueUse `refDebounced(search, 250)` directly (no wrapper).

## Screens

`/login`, `/forgot-password`, `/reset-password`, `/account/password`, `/account/pin` (auth layout; `/login` switches between Username and Mobile no. and PIN, remembered per device) · `/my`, `/my/time-clock` (sidebar, `use-time-clock`) · `/pos` (counter layout) · `/sales?period=yesterday|week|month|custom&from=&to=` (no `period` = today; a search covers every day and picking a period clears it; a row opens `SalesSalePanel`; counter layout for clerks) · `/dashboard`, `/products?filter=low|out|nocost&category=<id>&brand=<id>`, `/stock/onhand|damaged|ledger` (Stock on hand also takes `?filter=&category=&brand=&supplier=&sort=&direction=desc`), `/transfers?filter=sent|done` (nothing = incoming; `transfer-stock`), `/purchasing`, `/purchasing/receive/:id|direct`, `/customers`, `/time-records?employee=<id>&missing=1&period=` (`manage-time-records`), `/reports/:report?period=today|mtd|last-month|custom&from=&to=` (no report = sales summary, no `period` = last 7 days), `/admin/users|roles|stores|rules|business|categories|brands|lists|backups` (`/admin/lists/units` etc. picks the list) (back office) · `/print/receipt/:id`, `/print/invoice/:id`, `/print/statement/:id`, `/print/label/:id`.
Dashboard links open the exact section or filter (`/stock/damaged`, `/stock/onhand?filter=low`), never the bare page; the API writes the ones in "Needs your attention" (`DashboardService::attention()`).
Sections of a page (`UiSideNav`) are path segments, never `?tab=`: the page file is `[[section]].vue` (`[[report]].vue`) with a fixed `key` in `definePageMeta`, so moving between sections keeps the page and what was typed. Filters and sorting combine, so they stay in the query. A sidebar item is also highlighted on the paths below it (`useNavigation()`).
Reports render generically from the API's `columns[].type` via `utils/report-format.ts` `formatCell()`; KPI icons come from the API (`kpis[].icon`). Above the KPIs: the description, then the period pills on the left with only their dates on the right (the pill already names the period, and a custom range shows its days on its own pill); reports without a period show "As of …" beside the description. Sidebar badges come from `GET /nav-counts` (`useNavBadges()`).

## Conventions

- Components: `app/components/{area}/{Name}.vue` → `<{Area}{Name}>` (e.g. `components/app/PagePanel.vue` → `<AppPagePanel>`).
- Stores in `app/stores/`, composables in `app/composables/`, pure helpers in `app/utils/` (auto-imported). Repeated logic → composable (see **Composables**); unit-test new composables in `test/use-*.spec.ts`.
- **Messages are toasts** (`useToast()`), never inline text or a `UAlert` banner: results (with the new document number), saved notes and failures. Inline stays only for errors on their own field and for facts about what is on screen (voided sale, over stock, "review before posting"). Toasts sit bottom centre; on phones top centre, since the bottom holds the main button (`app.vue`).

## Going live

Built with an empty `NUXT_PUBLIC_API_BASE` (same address as the API) by `api.jair-builders/deploy/hostinger/build.mjs`. Its Content Security Policy blocks inline scripts and every address but ours and Iconify's: a new outside service, script or font must be added there. See `api.jair-builders/docs/deploy-hostinger.md`.

**Splash** (`app/spa-loading-template.html`): logo, name and a sliding bar, written into the generated page; Nuxt removes it when the first screen is ready (after `/me` and the lookups). HTML, CSS and inline SVG only: it shows before any script or stylesheet of ours, and the security policy blocks inline scripts. Its colors and logo are copies from `main.css` and `AppLogo.vue`: change both. `server/plugins/splash-first.ts` moves the stylesheet link behind it, in the head it would keep the page blank.

## Verify before reporting done

```bash
pnpm lint          # eslint incl. Nuxt UI tailwind rules
pnpm typecheck     # vue-tsc strict
pnpm test          # vitest (test/**/*.spec.ts, nuxt environment)
pnpm build
pnpm audit --audit-level high
```
Tests never reach a running API (`apiBase` is empty in `vitest.config.ts`); fake answers with `registerEndpoint` or mock `useApi`.
Nuxt DevTools is off by default (its button adds a second scrollbar to every page); `NUXT_DEVTOOLS=1 pnpm dev` turns it on.
