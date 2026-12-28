/**
 * Mirrors the Laravel API resources (api.jair-builders/app/Http/Resources) one for one.
 * Lists send only what their table shows (`…Row` and the product types after `Product`); the whole record comes from its own path.
 * Money arrives as numbers in pesos; quantities as numbers with a `unit`.
 */

/** Role code from the `roles` table (owner, clerk, or any role the Owner adds). */
export type UserRole = string

/** Permission code from the `permissions` table. */
export type Permission = string

/** A store of the signed-in user. */
export interface UserStore {
  id: number
  code: string
  name: string
  is_active: boolean
}

/** Just enough to name the store of a record. */
export interface StoreRef {
  id: number
  name: string
  code?: string
}

/** GET /stores. Everything after `is_active` only for people who manage settings. */
export interface Store extends UserStore {
  address?: string | null
  phone?: string | null
  tin?: string | null
  receipt_footer?: string | null
  /** A document number has the code in it. */
  is_code_locked?: boolean
  user_count?: number
}

export interface User {
  id: number
  name: string
  initials: string
  /** None for people who sign in with a PIN. */
  username: string | null
  email: string | null
  role: UserRole
  role_label: string
  is_active: boolean
  /** Philippine mobile as 09XXXXXXXXX. */
  mobile: string | null
  has_pin: boolean
  /** The role signs in with a mobile number and a 6-digit PIN (employees). */
  signs_in_with_pin: boolean
  has_app_login: boolean
  /** Also for a temporary sign-in PIN. */
  must_change_password: boolean
  /** Contact and notes only for people who manage users. */
  emergency_contact_name?: string | null
  emergency_contact_mobile?: string | null
  notes?: string | null
  last_login_at: string | null
  /** Where they work, for people who manage users. */
  store_ids?: number[]
  /** Own profile only: the stores to pick from, closed ones last. */
  stores?: UserStore[]
  /** Own profile only: the company has more than one store. */
  has_several_stores?: boolean
  permissions?: Permission[]
}

/** GET /users: notes and emergency contacts only come with the user that is opened. */
export type UserRow = Pick<User, 'id' | 'name' | 'initials' | 'username' | 'email' | 'mobile' | 'role' | 'role_label' | 'is_active' | 'signs_in_with_pin' | 'has_app_login' | 'last_login_at' | 'store_ids'>

/** Code from `authorization_actions`. */
export type AuthorizationAction = string

export interface AuthorizationContext {
  product_id?: number
  sale_id?: number
  discount_pct?: number
  qty?: number
  amount?: number
}

export interface RequiredAuthorization {
  action: AuthorizationAction
  action_label: string
  message: string
  context: AuthorizationContext
  amount: number | null
}

export interface OwnerAuthorization {
  id: number
  number: string
  action: AuthorizationAction
  action_label: string
  reason: string
  context: AuthorizationContext | null
  amount: number | null
  authorized_by?: { id: number, name: string }
  requested_by?: { id: number, name: string }
  expires_at: string
  used_at: string | null
  created_at: string | null
}

export interface Paginated<T> {
  data: T[]
  links: { first: string | null, last: string | null, prev: string | null, next: string | null }
  meta: { current_page: number, last_page: number, per_page: number, total: number, from: number | null, to: number | null }
}

/** Action endpoints that create a document answer `{ data, number }`. */
export interface ActionResult<T> {
  data: T
  number: string
}

/** Code from the `units` table. */
export type Unit = string
export type StockStatus = 'in_stock' | 'low' | 'out' | 'not_stocked' | 'new'

export interface Category {
  id: number
  name: string
  slug: string
  icon: string | null
  sort_order: number
  /** Only in `GET /categories`. */
  product_count?: number
}

export interface Brand {
  id: number
  name: string
  category_ids: number[]
  /** Only in `GET /brands`. */
  product_count?: number
}

export interface Supplier {
  id: number
  name: string
}

export interface PriceChange {
  id: number
  number: string
  old_price: number | null
  new_price: number
  old_min_price: number | null
  new_min_price: number | null
  /** `null`: the normal price. */
  store?: StoreRef | null
  user?: { id: number, name: string }
  created_at: string | null
}

export interface PriceSet {
  price: number
  min_price: number
  wholesale_price: number | null
  wholesale_min_qty: number | null
}

/** A product in one store. For stores the user doesn't work in only what they can sell. */
export interface ProductStoreRow {
  store_id: number
  name: string
  is_own: boolean
  is_stocked: boolean
  qty_available: number
  qty_on_hand?: number
  qty_reserved?: number
  qty_damaged?: number
  reorder_level?: number
  max_stock?: number
  is_low?: boolean
  is_out?: boolean
  /** The store's own prices; `null` = the normal ones. */
  prices?: PriceSet | null
}

/** One product (GET /products/:id). Quantities and levels are those of the picked store, or of all the user's stores together. */
export interface Product {
  id: number
  sku: string
  name: string
  category?: Category
  category_id: number
  brand?: { id: number, name: string } | null
  brand_id: number | null
  preferred_supplier?: { id: number, name: string } | null
  preferred_supplier_id: number | null
  unit: Unit
  barcode: string | null
  /** The normal prices; `selling` is what the picked store asks. */
  price: number
  wholesale_price: number | null
  wholesale_min_qty: number | null
  min_price: number
  selling: PriceSet & { is_store_price: boolean }
  has_store_prices: boolean
  stores?: ProductStoreRow[]
  reorder_level: number
  max_stock: number
  qty_on_hand: number
  qty_reserved: number
  qty_available: number
  qty_damaged: number
  is_decimal_qty: boolean
  is_active: boolean
  stock_status: StockStatus
  has_cost: boolean
  /** Owner-only fields: absent for clerks. */
  average_cost?: number | null
  gross_profit?: number | null
  margin_pct?: number | null
  markup_pct?: number | null
  stock_value?: number
  damaged_value?: number
  price_history?: PriceChange[]
}

/** Enough to name a product, for the title of a panel. */
export interface ProductRef {
  id: number
  sku: string
  name: string
  category?: { name: string }
  brand?: { name: string } | null
}

/** GET /products: a row of the Products table. */
export interface ProductRow extends ProductRef, Pick<Product, 'unit' | 'qty_available' | 'has_store_prices' | 'stock_status' | 'average_cost' | 'margin_pct'> {
  selling: Pick<Product['selling'], 'price' | 'is_store_price'>
}

/** GET /products?view=stock: a row of Stock on hand and Damaged, with the user's own stores one by one. */
export interface ProductOnHand extends Pick<Product, 'id' | 'sku' | 'name' | 'unit' | 'qty_on_hand' | 'qty_reserved' | 'qty_available' | 'qty_damaged' | 'reorder_level' | 'stock_status' | 'average_cost' | 'stock_value'> {
  stores: { store_id: number, name: string, is_stocked: boolean, is_low: boolean, is_out: boolean, qty_on_hand: number, qty_damaged: number }[]
}

/** GET /products?view=option: search previews, lookalikes and the reorder list. */
export interface ProductOption extends ProductRef, Pick<Product, 'barcode' | 'unit' | 'is_decimal_qty' | 'is_active' | 'qty_available' | 'reorder_level' | 'stock_status' | 'average_cost'> {
  category?: Pick<Category, 'name' | 'icon'>
  selling: Pick<PriceSet, 'price'>
}

/** GET /products?view=pos: a tile of the counter and the product of a cart line. */
export interface CounterProduct extends ProductRef, Pick<Product, 'barcode' | 'category_id' | 'unit' | 'is_decimal_qty' | 'qty_available' | 'reorder_level' | 'stock_status'> {
  category?: Pick<Category, 'name' | 'icon'>
  selling: Pick<PriceSet, 'price' | 'wholesale_price' | 'wholesale_min_qty'>
  stores?: Pick<ProductStoreRow, 'store_id' | 'name' | 'qty_available'>[]
}

/** Every list of products. */
export interface ProductSearchMeta {
  /** Nothing matches the search as typed: these are only spelled like it. */
  is_close_match: boolean
}

/** The Products table and `view=stock`. */
export interface ProductListMeta extends ProductSearchMeta {
  counts: { all: number, low: number, out: number, nocost: number, damaged: number }
  /** Only with `view=stock`; `null` without the permission to see costs. */
  stock_value?: number | null
}

export type AdjustmentMode = string
export type AdjustmentReason = string

export interface StockAdjustment {
  id: number
  number: string
  mode: AdjustmentMode
  reason: AdjustmentReason
  reason_label: string
  counted_qty: number | null
  qty_before: number
  qty_change: number
  qty_after: number
  note: string | null
  product?: Product
  created_at: string | null
}

export interface StockMovement {
  id: number
  type_label: string
  bucket: string
  qty_change: number
  balance_after: number
  reference_number: string | null
  note: string | null
  store?: { name: string }
  product?: { name: string, unit: Unit }
  user?: { name: string } | null
  created_at: string | null
}

export interface ImportResult {
  imported: number
  skipped: string[]
  errors: { row: number, sku: string | null, messages: string[] }[]
}

export type CustomerStatus = 'system' | 'on_hold' | 'overdue' | 'good_standing' | 'no_credit'

export interface Customer {
  id: number
  name: string
  type: string
  type_label: string
  phone: string | null
  terms_days: number
  terms_label: string
  is_system: boolean
  has_credit: boolean
  available_credit: number
  status: CustomerStatus
  /** Owner-only */
  tin?: string | null
  contact_person?: string | null
  address?: string | null
  credit_limit?: number
  balance?: number
  overdue?: number
  is_active?: boolean
}

/** GET /customers, also for the customer picker of the counter. */
export type CustomerRow = Pick<Customer, 'id' | 'name' | 'type_label' | 'phone' | 'terms_label' | 'is_system' | 'has_credit' | 'available_credit' | 'status' | 'balance'>

export interface CartLineInput {
  product_id: number
  qty: number
  discount_pct: number
}

export interface QuoteLine {
  product_id: number
  sku: string
  name: string
  unit: Unit
  qty: number
  qty_available: number
  regular_price: number
  unit_price: number
  gross: number
  discount_pct: number
  discount_amount: number
  line_total: number
  is_wholesale: boolean
  wholesale_min_qty: number | null
  is_over_stock: boolean
  is_below_min_price: boolean
}

export interface SaleQuote {
  customer: Customer
  lines: QuoteLine[]
  subtotal: number
  discount_total: number
  net_of_discount: number
  vat_rate: number
  is_vat_inclusive: boolean
  vat_total: number
  total: number
  required_authorizations: RequiredAuthorization[]
  needs_pin: boolean
  blocked: string[]
}

export type PaymentMethod = string
export type RefundMethod = string
export type SaleDisplayStatus = 'paid' | 'on_account' | 'partly_returned' | 'returned' | 'voided'

export interface SaleLine {
  id: number
  product_id: number
  sku: string
  name: string
  unit: Unit
  is_decimal_qty: boolean
  qty: number
  qty_returned: number
  qty_returnable: number
  regular_price: number
  unit_price: number
  discount_pct: number
  discount_amount: number
  line_total: number
  is_over_stock: boolean
  is_below_min_price: boolean
  qty_on_hand_after: number
}

export interface SaleReturn {
  id: number
  number: string
  sale_id: number
  sale_number?: string
  reason: string
  refund_method: RefundMethod
  refund_method_label: string
  refund_total: number
  user?: { id: number, name: string }
  lines?: { sale_line_id: number, name: string, unit: Unit, qty_good: number, qty_damaged: number, amount: number }[]
  authorized_by?: string | null
  created_at: string | null
}

export interface Sale {
  id: number
  number: string
  status: string
  display_status: SaleDisplayStatus
  /** Blank details are those of the business. */
  store?: StoreRef & { address?: string | null, phone?: string | null, tin?: string | null, receipt_footer?: string | null }
  customer?: { id: number, name: string, is_system: boolean }
  cashier?: { id: number, name: string }
  payment_method: PaymentMethod
  payment_method_label: string
  payment_reference: string | null
  subtotal: number
  discount_total: number
  vat_total: number
  total: number
  amount_received: number | null
  change_due: number | null
  balance_due: number
  due_date: string | null
  returned_total: number
  void_number: string | null
  void_reason: string | null
  voided_at: string | null
  voided_by?: string | null
  lines: SaleLine[]
  returns?: SaleReturn[]
  can_void: boolean
  can_return: boolean
  created_at: string | null
}

/** GET /sales */
export interface SaleRow extends Pick<Sale, 'id' | 'number' | 'display_status' | 'payment_method_label' | 'total' | 'created_at'> {
  store?: { name: string }
  customer?: { name: string }
  cashier?: { name: string }
}

/** GET /held-sales. Resuming one answers with its cart. */
export interface HeldSaleRow {
  id: number
  number: string
  customer: { name: string }
  user: { name: string }
  line_count: number
  estimated_total: number
  created_at: string | null
}

export interface HeldSale {
  id: number
  number: string
  customer?: Customer
  user?: { id: number, name: string }
  lines?: { product_id: number, qty: number, discount_pct: number, product: CounterProduct }[]
  estimated_total?: number
  released_at: string | null
  created_at: string | null
}

export interface ReturnPreview {
  refund_total: number
  items: number
  required_authorizations: RequiredAuthorization[]
  needs_pin: boolean
}

export interface StoreSettings {
  business_name: string
  business_tagline: string | null
  tin: string | null
  address: string | null
  receipt_footer: string | null
  is_vat_registered: boolean
  is_vat_inclusive: boolean
  vat_rate: number
  clerk_discount_limit: number
  negative_stock_policy: string
  return_window_days: number
}

export type PurchaseOrderStatus = string

export interface PurchaseOrderLine {
  id: number
  product_id: number
  sku: string
  name: string
  unit: Unit
  is_decimal_qty: boolean
  qty_ordered: number
  unit_cost: number
  qty_received: number
  qty_damaged: number
  qty_outstanding: number
  qty_on_hand: number
  average_cost: number | null
}

export interface GoodsReceipt {
  id: number
  number: string
  purchase_order_id: number | null
  purchase_order_number?: string | null
  store?: StoreRef
  supplier?: { id: number, name: string }
  delivery_receipt_no: string
  supplier_invoice_no: string | null
  freight: number
  total_value: number
  damaged_value: number
  received_by?: string
  lines?: { product_id: number, name: string, unit: Unit, qty_good: number, qty_damaged: number, unit_cost: number, freight_share: number, avg_cost_before: number | null, avg_cost_after: number }[]
  created_at: string | null
}

export interface PurchaseOrder {
  id: number
  number: string
  status: PurchaseOrderStatus
  status_label: string
  store?: StoreRef
  supplier?: { id: number, name: string }
  ordered_at: string | null
  due_date: string | null
  notes: string | null
  total: number
  line_count?: number
  received_pct: number | null
  lines?: PurchaseOrderLine[]
  receipts?: GoodsReceipt[]
  created_by?: string
  created_at: string | null
}

/** GET /purchase-orders */
export interface PurchaseOrderRow extends Pick<PurchaseOrder, 'id' | 'number' | 'status' | 'status_label' | 'ordered_at' | 'due_date' | 'total' | 'received_pct'> {
  store: { name: string }
  supplier: { name: string }
  line_count: number
}

export interface ReorderSuggestion {
  store_id: number
  product: ProductOption
  available: number
  on_order: number
  suggested: number
}

export interface ReceiptPreviewLine {
  product_id: number
  name: string
  unit: Unit
  purchase_order_line_id: number | null
  qty_good: number
  qty_damaged: number
  unit_cost: number
  freight_share: number
  qty_on_hand_before: number
  qty_on_hand_after: number
  avg_cost_before: number | null
  avg_cost_after: number
  outstanding_after: number | null
}

export interface ReceiptPreview {
  freight: number
  total_value: number
  damaged_value: number
  lines: ReceiptPreviewLine[]
}

export interface CustomerInvoice {
  id: number
  number: string
  store?: StoreRef
  at: string | null
  date: string | null
  due_date: string | null
  days_late: number
  total: number
  balance_due: number
}

/** A sale, or a payment on the account (negative amount). */
export interface CustomerActivity {
  at: string | null
  number: string
  store?: string
  /** "Cash", "Charged to account", "Payment · Check BDO 0012" */
  label: string
  amount: number
  is_voided: boolean
}

export interface CustomerDetail extends Customer {
  invoices: CustomerInvoice[]
  activity: CustomerActivity[]
}

export interface CustomerListMeta {
  counts: { all: number, credit: number, overdue: number, nocredit: number }
  totals: { owed: number, overdue: number, accounts_with_balance: number, collected_this_month: number } | null
}

export type CustomerPaymentMethod = string

export interface PaymentAllocation {
  sale_number: string
  open: number
  applied: number
  remaining: number
}

export interface CustomerPayment {
  id: number
  number: string
  amount: number
  method: CustomerPaymentMethod
  method_label: string
  reference: string | null
  allocations?: { sale_number: string, amount: number, balance_after: number }[]
  created_at: string | null
}

export interface DashboardSummary {
  range: 'today' | 'week' | 'mtd'
  range_label: string
  kpis: {
    net_sales: number
    sales_count: number
    /** Profit and values are `null` without the permission to see costs. */
    gross_profit: number | null
    margin_pct: number | null
    inventory_value: number | null
    product_count: number
    low_count: number
    out_count: number
  }
  daily: { date: string, label: string, net: number, is_today: boolean }[]
  attention: { tag: string, tone: 'warning' | 'error' | 'info', title: string, sub: string, link: string }[]
  /** Per store when the figures cover several. */
  by_store: { store_id: number, store: string, sales: number, net: number, profit: number | null, stock_value: number | null }[]
  reorder: { product_id: number, store: StoreRef | null, sku: string, name: string, unit: Unit, available: number, reorder_level: number, on_order: number }[]
  collected_today: { rows: { label: string, amount: number }[], total: number }
  top_sellers: { name: string, net: number }[]
}

export type ReportColumnType = 'text' | 'int' | 'money' | 'qty' | 'pct'

export interface ReportColumn {
  key: string
  label: string
  type: ReportColumnType
  align: 'left' | 'right'
  strong: boolean
}

export interface Report {
  key: string
  group: string
  title: string
  periodic: boolean
  period: string | null
  period_label: string
  /** Whose figures, `null` while there is one store. */
  store: string | null
  description: string
  columns: ReportColumn[]
  rows: Record<string, string | number | null>[]
  totals: Record<string, string | number | null> | null
  kpis: { label: string, value: string | number | null, type: ReportColumnType, icon: string, tone: 'default' | 'success' | 'warning' | 'error' }[]
  note: string
}

export interface ReportLibraryItem {
  key: string
  group: string
  title: string
  periodic: boolean
  /** Iconify name shown in the report library. */
  icon: string
}

/** A row of a lookup table (former enum). Extra columns depend on the list. */
/** Nuxt UI semantic color a choice tile uses. */
export type Tone = 'primary' | 'secondary' | 'success' | 'warning' | 'error' | 'neutral'

export interface LookupRow {
  code: string
  name: string
  description: string | null
  /** Iconify name for choice tiles, e.g. `i-lucide-package-x`. */
  icon: string | null
  tone: Tone | null
  sort_order: number
  is_active: boolean
  is_system: boolean
  [extra: string]: unknown
}

export interface UnitRow extends LookupRow { allows_decimal: boolean }
export interface PaymentMethodRow extends LookupRow {
  behavior: 'cash' | 'reference' | 'account'
  min_reference_length: number
  reference_label: string | null
  is_pos: boolean
  is_account_payment: boolean
}
export interface RefundMethodRow extends LookupRow { behavior: 'cash' | 'original' | 'credit' }
export interface AuthorizationActionRow extends LookupRow { is_pin_required: boolean }
export interface NegativeStockPolicyRow extends LookupRow { allows_override: boolean }
export interface DocumentTypeRow extends LookupRow { prefix: string, pad_length: number }
export interface PurchaseOrderStatusRow extends LookupRow { is_receivable: boolean }
export interface TimeEntryTypeRow extends LookupRow { is_counted: boolean }
export interface PermissionRow extends LookupRow { group: string }

export interface LookupList<T extends LookupRow = LookupRow> {
  rows: T[]
  allows_create: boolean
  extra_fields: string[]
  system_locked_fields: string[]
}

export interface Lookups {
  'units': LookupList<UnitRow>
  'payment-methods': LookupList<PaymentMethodRow>
  'refund-methods': LookupList<RefundMethodRow>
  'adjustment-reasons': LookupList
  'override-reasons': LookupList
  'adjustment-modes': LookupList
  'authorization-actions': LookupList<AuthorizationActionRow>
  'customer-types': LookupList
  'document-types': LookupList<DocumentTypeRow>
  'negative-stock-policies': LookupList<NegativeStockPolicyRow>
  'purchase-order-statuses': LookupList<PurchaseOrderStatusRow>
  'sale-statuses': LookupList
  'stock-buckets': LookupList
  'stock-movement-types': LookupList
  'transfer-statuses': LookupList
  'time-punch-types': LookupList
  'time-entry-types': LookupList<TimeEntryTypeRow>
  'roles': LookupList
  'permissions': LookupList<PermissionRow>
}

export type LookupName = keyof Lookups

export interface Role {
  code: string
  name: string
  description: string | null
  icon: string | null
  tone: Tone | null
  is_active: boolean
  is_system: boolean
  /** Signs in with a mobile number and PIN; can only hold permissions of the Employee group. */
  is_app_login: boolean
  permissions: string[]
  user_count: number | null
}

/** Code from `time_punch_types`: time_in, break_start, break_end, time_out. */
export type TimePunchType = string
export type TimeEntryState = 'closed' | 'running' | 'missing_time_out'

export interface TimeClockDay {
  /** YYYY-MM-DD */
  date: string
  first_in: string | null
  last_out: string | null
  hours: number
  break_hours: number
  state: TimeEntryState | 'none'
}

export interface TimeClockStatus {
  state: 'out' | 'working' | 'on_break'
  since: string | null
  shift_started_at: string | null
  /** Where they timed in. */
  store?: StoreRef | null
  /** What may be tapped now, in order. */
  actions: TimePunchType[]
  server_time: string
  /** Last 7 days, today first. */
  week: TimeClockDay[]
}

export interface TimePunch {
  id: number
  type: TimePunchType
  type_label: string
  punched_at: string
  device_time: string | null
  ip_address: string | null
  latitude: number
  longitude: number
  location_accuracy_m: number | null
  device_id: string | null
  device_model: string | null
  platform: string | null
  user_agent: string | null
}

export interface TimeEmployee {
  id: number
  name: string
  initials: string
  is_active: boolean
}

/** One person on the board of today (GET /time-records/today). */
export interface TimeTodayPerson extends TimeEmployee {
  /** Where they timed in last today. */
  store?: string | null
  mobile: string | null
  state: 'working' | 'on_break' | 'done' | 'not_in'
  /** Start of the work or break that is running. */
  since: string | null
  first_in: string | null
  /** Null while working, and when the time out was forgotten. */
  last_out: string | null
  hours: number
}

export interface TimeToday {
  server_time: string
  people: TimeTodayPerson[]
}

export interface TimeEntry {
  id: number
  /** Day the shift started (YYYY-MM-DD), also for entries after midnight. */
  work_date: string
  store?: string | null
  type: string
  type_label: string
  is_counted: boolean
  started_at: string
  ended_at: string | null
  hours: number | null
  state: TimeEntryState
  updated_at: string
  correction: { at: string, by: string | null, reason: string } | null
  /** Back office only. */
  employee?: TimeEmployee
  /** Only in GET /time-records/:id. No punch: the Owner entered the time. */
  start_punch?: TimePunch | null
  end_punch?: TimePunch | null
}

export interface TimeEntryList extends Paginated<TimeEntry> {
  meta: Paginated<TimeEntry>['meta'] & {
    first_day: string
    last_day: string
    total_hours: number
    break_hours: number
    missing_count: number
    employees?: TimeEmployee[]
  }
}

export interface StockTransferLine {
  id: number
  product_id: number
  sku: string
  name: string
  unit: Unit
  is_decimal_qty: boolean
  qty_sent: number
  qty_received: number
  qty_damaged: number
  /** 0 until it was received. */
  qty_missing: number
}

export interface StockTransfer {
  id: number
  number: string
  /** Code from `transfer_statuses`: in_transit, received, cancelled. */
  status: string
  status_label: string
  from_store: StoreRef
  to_store: StoreRef
  note: string | null
  closing_note: string | null
  sent_by: string
  closed_by: string | null
  line_count: number
  has_missing: boolean
  lines: StockTransferLine[]
  can_receive: boolean
  can_cancel: boolean
  created_at: string | null
  closed_at: string | null
}

/** GET /transfers */
export interface StockTransferRow extends Pick<StockTransfer, 'id' | 'number' | 'status' | 'status_label' | 'sent_by' | 'line_count' | 'has_missing' | 'created_at'> {
  from_store: { name: string }
  to_store: { name: string }
}
