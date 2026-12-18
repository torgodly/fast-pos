import { relations, sql } from "drizzle-orm";
import {
  index,
  integer,
  real,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

export const venues = sqliteTable("venues", {
  id: text("id").primaryKey(), // restaurant | cafe
  name: text("name").notNull(),
});

export const units = sqliteTable(
  "units",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    name: text("name").notNull(),
    /** weight base = gram, count base = piece. */
    kind: text("kind", { enum: ["weight", "count"] }).notNull(),
    /** How many base units one of this unit contains (kilo = 1000). */
    factorToBase: integer("factor_to_base").notNull(),
    builtIn: integer("built_in", { mode: "boolean" }).notNull().default(false),
    active: integer("active", { mode: "boolean" }).notNull().default(true),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (table) => [uniqueIndex("units_name_idx").on(table.name)],
);

export const users = sqliteTable(
  "users",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    name: text("name").notNull(),
    role: text("role", { enum: ["admin", "waiter", "cashier"] }).notNull(),
    venueId: text("venue_id").references(() => venues.id),
    username: text("username"),
    passwordHash: text("password_hash"),
    pinHash: text("pin_hash"),
    /** Main cashiers open/close shifts and print shift reports; multiple allowed. */
    isMainCashier: integer("is_main_cashier", { mode: "boolean" })
      .notNull()
      .default(false),
    /** Waiter/cashier must set a personal PIN before using POS. */
    mustChangePin: integer("must_change_pin", { mode: "boolean" })
      .notNull()
      .default(false),
    active: integer("active", { mode: "boolean" }).notNull().default(true),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (table) => [uniqueIndex("users_username_idx").on(table.username)],
);

export const categories = sqliteTable("categories", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  /** null = shared (cafe + restaurant) */
  venueId: text("venue_id").references(() => venues.id),
  name: text("name").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  kitchenPrinterId: integer("kitchen_printer_id").references(() => printers.id),
  restaurantKitchenPrinterId: integer(
    "restaurant_kitchen_printer_id",
  ).references(() => printers.id),
  cafeKitchenPrinterId: integer("cafe_kitchen_printer_id").references(
    () => printers.id,
  ),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
});

export const printers = sqliteTable("printers", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  /** Null for kitchen-only (shared). Set for checkout / both = cashier department. */
  venueId: text("venue_id").references(() => venues.id),
  name: text("name").notNull(),
  role: text("role", { enum: ["kitchen", "checkout", "both"] }).notNull(),
  host: text("host").notNull(),
  port: integer("port").notNull().default(9100),
  connectionType: text("connection_type", { enum: ["network", "local"] })
    .notNull()
    .default("network"),
  autoPrint: integer("auto_print", { mode: "boolean" })
    .notNull()
    .default(false),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
});

export const cashierStations = sqliteTable("cashier_stations", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  venueId: text("venue_id")
    .notNull()
    .references(() => venues.id),
  name: text("name").notNull(),
  printerId: integer("printer_id")
    .notNull()
    .references(() => printers.id),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
});

export const items = sqliteTable("items", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  /** null = shared (cafe + restaurant) */
  venueId: text("venue_id").references(() => venues.id),
  categoryId: integer("category_id")
    .notNull()
    .references(() => categories.id),
  name: text("name").notNull(),
  price: real("price").notNull(),
  kitchenPrinterId: integer("kitchen_printer_id").references(() => printers.id),
  /** Sale/stock unit for resale items; required when trackStock is on. */
  unitId: integer("unit_id").references(() => units.id),
  trackStock: integer("track_stock", { mode: "boolean" })
    .notNull()
    .default(false),
  /** Canonical base quantity: grams (weight) or pieces (count). */
  stockBase: integer("stock_base").notNull().default(0),
  lowStockBase: integer("low_stock_base").notNull().default(0),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
});

export const tables = sqliteTable("tables", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  venueId: text("venue_id")
    .notNull()
    .references(() => venues.id),
  name: text("name").notNull(),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
});

export const shifts = sqliteTable(
  "shifts",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    venueId: text("venue_id")
      .notNull()
      .references(() => venues.id),
    workDate: text("work_date").notNull(),
    shiftNumber: integer("shift_number").notNull(),
    status: text("status", { enum: ["open", "closed"] })
      .notNull()
      .default("open"),
    openedBy: integer("opened_by").references(() => users.id),
    openedAt: text("opened_at")
      .notNull()
      .default(sql`(datetime('now'))`),
    openingFloat: real("opening_float").notNull().default(0),
    closedBy: integer("closed_by").references(() => users.id),
    closedAt: text("closed_at"),
    expectedCash: real("expected_cash"),
    countedCash: real("counted_cash"),
    difference: real("difference"),
    xPrintedAt: text("x_printed_at"),
  },
  (table) => [
    uniqueIndex("shifts_venue_date_number_idx").on(
      table.venueId,
      table.workDate,
      table.shiftNumber,
    ),
  ],
);

export const shiftExpenses = sqliteTable(
  "shift_expenses",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    shiftId: integer("shift_id")
      .notNull()
      .references(() => shifts.id),
    /** Cash paid out of the drawer; deducted from expected cash. */
    amount: real("amount").notNull(),
    reason: text("reason").notNull(),
    createdBy: integer("created_by").references(() => users.id),
    createdByName: text("created_by_name").notNull(),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (table) => [index("shift_expenses_shift_idx").on(table.shiftId)],
);

export const customers = sqliteTable("customers", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  phone: text("phone"),
  notes: text("notes"),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(datetime('now'))`),
});

export const paymentMethods = sqliteTable(
  "payment_methods",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    /** Stable code stored on orders; generated for custom methods. */
    code: text("code").notNull(),
    name: text("name").notNull(),
    /** آجل: holds the order instead of collecting payment. */
    deferred: integer("deferred", { mode: "boolean" })
      .notNull()
      .default(false),
    /** Counts toward the cash drawer / expected cash. */
    cashDrawer: integer("cash_drawer", { mode: "boolean" })
      .notNull()
      .default(false),
    builtIn: integer("built_in", { mode: "boolean" }).notNull().default(false),
    active: integer("active", { mode: "boolean" }).notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (table) => [uniqueIndex("payment_methods_code_idx").on(table.code)],
);

export const orders = sqliteTable("orders", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  venueId: text("venue_id")
    .notNull()
    .references(() => venues.id),
  tableId: integer("table_id").references(() => tables.id),
  customerId: integer("customer_id").references(() => customers.id),
  waiterId: integer("waiter_id").references(() => users.id),
  cashierId: integer("cashier_id").references(() => users.id),
  shiftId: integer("shift_id").references(() => shifts.id),
  /** Invoice sequence inside the paying shift; resets to 1 on every shift. */
  orderNo: integer("order_no"),
  status: text("status", { enum: ["open", "paid", "cancelled"] })
    .notNull()
    .default("open"),
  /** Payment method code (built-in cash/card or a payment_methods row). */
  paymentMethod: text("payment_method"),
  /** Deferred (آجل) hold: order stays open until the customer settles. */
  heldAt: text("held_at"),
  heldBy: integer("held_by").references(() => users.id),
  total: real("total").notNull().default(0),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(datetime('now'))`),
  paidAt: text("paid_at"),
}, (table) => [
  uniqueIndex("orders_shift_order_no_idx").on(table.shiftId, table.orderNo),
]);

export const orderItems = sqliteTable("order_items", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  orderId: integer("order_id")
    .notNull()
    .references(() => orders.id),
  itemId: integer("item_id").references(() => items.id),
  itemName: text("item_name").notNull(),
  /** Snapshot at sale time — reports keep this after item/category delete. */
  categoryName: text("category_name"),
  unitPrice: real("unit_price").notNull(),
  qty: integer("qty").notNull().default(1),
  lineTotal: real("line_total").notNull(),
  kitchenSentQty: integer("kitchen_sent_qty").notNull().default(0),
  /** Prep note shown on kitchen tickets. */
  note: text("note"),
});

export const cancelledItems = sqliteTable("cancelled_items", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  orderId: integer("order_id")
    .notNull()
    .references(() => orders.id),
  orderItemId: integer("order_item_id"),
  itemId: integer("item_id").references(() => items.id),
  itemName: text("item_name").notNull(),
  unitPrice: real("unit_price").notNull(),
  qtyBefore: integer("qty_before").notNull(),
  qtyRemoved: integer("qty_removed").notNull(),
  qtyAfter: integer("qty_after").notNull(),
  lineTotalRemoved: real("line_total_removed").notNull(),
  remainingTotal: real("remaining_total").notNull(),
  remainingItemsJson: text("remaining_items_json").notNull(),
  reason: text("reason").notNull(),
  removedBy: integer("removed_by").references(() => users.id),
  removedByName: text("removed_by_name").notNull(),
  removedByRole: text("removed_by_role").notNull(),
  venueId: text("venue_id").references(() => venues.id),
  kitchenWasSent: integer("kitchen_was_sent", { mode: "boolean" })
    .notNull()
    .default(false),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(datetime('now'))`),
});

export const auditEvents = sqliteTable("audit_events", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(datetime('now'))`),
  userId: integer("user_id").references(() => users.id),
  userName: text("user_name").notNull(),
  role: text("role").notNull(),
  venueId: text("venue_id").references(() => venues.id),
  kind: text("kind").notNull(),
  orderId: integer("order_id").references(() => orders.id),
  printerName: text("printer_name"),
  success: integer("success", { mode: "boolean" }).notNull().default(true),
  detail: text("detail").notNull(),
});

export const ingredientMovements = sqliteTable(
  "ingredient_movements",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    ingredientId: integer("ingredient_id").references(() => ingredients.id),
    /** Snapshot — survives ingredient deletion attempts (deletes are blocked). */
    ingredientName: text("ingredient_name").notNull(),
    /** + in / − out, canonical base quantity (gram or piece). */
    deltaBase: integer("delta_base").notNull(),
    kind: text("kind", {
      enum: ["purchase", "purchase_edit", "sale", "adjust", "invoice_edit", "cancel_return"],
    }).notNull(),
    orderId: integer("order_id").references(() => orders.id),
    invoiceId: integer("invoice_id").references(() => purchaseInvoices.id),
    userId: integer("user_id").references(() => users.id),
    userName: text("user_name").notNull(),
    note: text("note"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (table) => [
    index("ingredient_movements_ingredient_idx").on(table.ingredientId),
    index("ingredient_movements_order_idx").on(table.orderId),
  ],
);

export const itemMovements = sqliteTable(
  "item_movements",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    itemId: integer("item_id").references(() => items.id),
    /** Snapshot — survives item deletion. */
    itemName: text("item_name").notNull(),
    deltaBase: integer("delta_base").notNull(),
    kind: text("kind", {
      enum: ["purchase", "purchase_edit", "sale", "adjust", "invoice_edit", "cancel_return"],
    }).notNull(),
    /** Snapshot of the unit used for this movement, when available. */
    unitName: text("unit_name"),
    unitKind: text("unit_kind", { enum: ["weight", "count"] }),
    factorToBase: integer("factor_to_base"),
    orderId: integer("order_id").references(() => orders.id),
    invoiceId: integer("invoice_id").references(() => purchaseInvoices.id),
    userId: integer("user_id").references(() => users.id),
    userName: text("user_name").notNull(),
    note: text("note"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (table) => [
    index("item_movements_item_idx").on(table.itemId),
    index("item_movements_order_idx").on(table.orderId),
  ],
);

export const ingredients = sqliteTable(
  "ingredients",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    name: text("name").notNull(),
    /** Display/purchase unit; defines the kind (weight/count). */
    preferredUnitId: integer("preferred_unit_id").references(() => units.id),
    /** Canonical base quantity. May go negative (D2). */
    stockBase: integer("stock_base").notNull().default(0),
    lowStockBase: integer("low_stock_base").notNull().default(0),
    active: integer("active", { mode: "boolean" }).notNull().default(true),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (table) => [uniqueIndex("ingredients_name_idx").on(table.name)],
);

export const suppliers = sqliteTable("suppliers", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  phone: text("phone"),
  notes: text("notes"),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(datetime('now'))`),
});

export const purchaseInvoices = sqliteTable("purchase_invoices", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  supplierId: integer("supplier_id").references(() => suppliers.id),
  invoiceNumber: text("invoice_number"),
  note: text("note"),
  totalCost: real("total_cost").notNull().default(0),
  createdBy: integer("created_by").references(() => users.id),
  createdByName: text("created_by_name").notNull(),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(datetime('now'))`),
  updatedBy: integer("updated_by").references(() => users.id),
  updatedByName: text("updated_by_name"),
  updatedAt: text("updated_at"),
});

export const purchaseInvoiceLines = sqliteTable("purchase_invoice_lines", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  invoiceId: integer("invoice_id")
    .notNull()
    .references(() => purchaseInvoices.id),
  /** Exactly one of ingredientId / itemId is set. */
  ingredientId: integer("ingredient_id").references(() => ingredients.id),
  itemId: integer("item_id").references(() => items.id),
  /** Snapshot at purchase time. */
  targetName: text("target_name").notNull(),
  /** Canonical base quantity received. */
  qtyBase: integer("qty_base").notNull(),
  /** Snapshot of the entered unit. */
  unitId: integer("unit_id").references(() => units.id),
  unitName: text("unit_name"),
  unitKind: text("unit_kind", { enum: ["weight", "count"] }),
  factorToBase: integer("factor_to_base"),
  /** Price per entered unit. */
  unitPrice: real("unit_price").notNull(),
  lineTotal: real("line_total").notNull(),
});

export const itemIngredients = sqliteTable(
  "item_ingredients",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    itemId: integer("item_id")
      .notNull()
      .references(() => items.id),
    ingredientId: integer("ingredient_id")
      .notNull()
      .references(() => ingredients.id),
    /** Base quantity consumed per one sold unit (gram or piece). */
    qtyBase: integer("qty_base").notNull(),
  },
  (table) => [
    uniqueIndex("item_ingredients_item_ingredient_idx").on(
      table.itemId,
      table.ingredientId,
    ),
  ],
);

export const venuesRelations = relations(venues, ({ many }) => ({
  users: many(users),
  categories: many(categories),
  items: many(items),
  tables: many(tables),
  orders: many(orders),
  printers: many(printers),
  cashierStations: many(cashierStations),
  shifts: many(shifts),
}));

export const usersRelations = relations(users, ({ one }) => ({
  venue: one(venues, {
    fields: [users.venueId],
    references: [venues.id],
  }),
}));

export const categoriesRelations = relations(categories, ({ one, many }) => ({
  venue: one(venues, {
    fields: [categories.venueId],
    references: [venues.id],
  }),
  kitchenPrinter: one(printers, {
    fields: [categories.kitchenPrinterId],
    references: [printers.id],
  }),
  items: many(items),
}));

export const printersRelations = relations(printers, ({ one, many }) => ({
  venue: one(venues, {
    fields: [printers.venueId],
    references: [venues.id],
  }),
  stations: many(cashierStations),
  kitchenCategories: many(categories),
  kitchenItems: many(items),
}));

export const cashierStationsRelations = relations(
  cashierStations,
  ({ one }) => ({
    venue: one(venues, {
      fields: [cashierStations.venueId],
      references: [venues.id],
    }),
    printer: one(printers, {
      fields: [cashierStations.printerId],
      references: [printers.id],
    }),
  }),
);

export const itemsRelations = relations(items, ({ one, many }) => ({
  venue: one(venues, {
    fields: [items.venueId],
    references: [venues.id],
  }),
  category: one(categories, {
    fields: [items.categoryId],
    references: [categories.id],
  }),
  kitchenPrinter: one(printers, {
    fields: [items.kitchenPrinterId],
    references: [printers.id],
  }),
  unit: one(units, {
    fields: [items.unitId],
    references: [units.id],
  }),
  movements: many(itemMovements),
}));

export const tablesRelations = relations(tables, ({ one }) => ({
  venue: one(venues, {
    fields: [tables.venueId],
    references: [venues.id],
  }),
}));

export const shiftsRelations = relations(shifts, ({ one, many }) => ({
  venue: one(venues, {
    fields: [shifts.venueId],
    references: [venues.id],
  }),
  openedByUser: one(users, {
    fields: [shifts.openedBy],
    references: [users.id],
  }),
  closedByUser: one(users, {
    fields: [shifts.closedBy],
    references: [users.id],
  }),
  orders: many(orders),
  expenses: many(shiftExpenses),
}));

export const ordersRelations = relations(orders, ({ one, many }) => ({
  venue: one(venues, {
    fields: [orders.venueId],
    references: [venues.id],
  }),
  table: one(tables, {
    fields: [orders.tableId],
    references: [tables.id],
  }),
  customer: one(customers, {
    fields: [orders.customerId],
    references: [customers.id],
  }),
  waiter: one(users, {
    fields: [orders.waiterId],
    references: [users.id],
  }),
  cashier: one(users, {
    fields: [orders.cashierId],
    references: [users.id],
  }),
  shift: one(shifts, {
    fields: [orders.shiftId],
    references: [shifts.id],
  }),
  items: many(orderItems),
  cancelledItems: many(cancelledItems),
}));

export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, {
    fields: [orderItems.orderId],
    references: [orders.id],
  }),
  item: one(items, {
    fields: [orderItems.itemId],
    references: [items.id],
  }),
}));

export const cancelledItemsRelations = relations(cancelledItems, ({ one }) => ({
  order: one(orders, {
    fields: [cancelledItems.orderId],
    references: [orders.id],
  }),
  removedByUser: one(users, {
    fields: [cancelledItems.removedBy],
    references: [users.id],
  }),
}));

export const unitsRelations = relations(units, ({ many }) => ({
  ingredients: many(ingredients),
  items: many(items),
  purchaseLines: many(purchaseInvoiceLines),
}));

export const ingredientsRelations = relations(
  ingredients,
  ({ one, many }) => ({
    preferredUnit: one(units, {
      fields: [ingredients.preferredUnitId],
      references: [units.id],
    }),
    bomLines: many(itemIngredients),
    movements: many(ingredientMovements),
    purchaseLines: many(purchaseInvoiceLines),
  }),
);

export const customersRelations = relations(customers, ({ many }) => ({
  orders: many(orders),
}));

export const suppliersRelations = relations(suppliers, ({ many }) => ({
  invoices: many(purchaseInvoices),
}));

export const purchaseInvoicesRelations = relations(
  purchaseInvoices,
  ({ one, many }) => ({
    supplier: one(suppliers, {
      fields: [purchaseInvoices.supplierId],
      references: [suppliers.id],
    }),
    createdByUser: one(users, {
      fields: [purchaseInvoices.createdBy],
      references: [users.id],
    }),
    lines: many(purchaseInvoiceLines),
    movements: many(ingredientMovements),
  }),
);

export const purchaseInvoiceLinesRelations = relations(
  purchaseInvoiceLines,
  ({ one }) => ({
    invoice: one(purchaseInvoices, {
      fields: [purchaseInvoiceLines.invoiceId],
      references: [purchaseInvoices.id],
    }),
    ingredient: one(ingredients, {
      fields: [purchaseInvoiceLines.ingredientId],
      references: [ingredients.id],
    }),
    item: one(items, {
      fields: [purchaseInvoiceLines.itemId],
      references: [items.id],
    }),
    unit: one(units, {
      fields: [purchaseInvoiceLines.unitId],
      references: [units.id],
    }),
  }),
);

export const itemIngredientsRelations = relations(
  itemIngredients,
  ({ one }) => ({
    item: one(items, {
      fields: [itemIngredients.itemId],
      references: [items.id],
    }),
    ingredient: one(ingredients, {
      fields: [itemIngredients.ingredientId],
      references: [ingredients.id],
    }),
  }),
);

export const itemMovementsRelations = relations(itemMovements, ({ one }) => ({
  item: one(items, {
    fields: [itemMovements.itemId],
    references: [items.id],
  }),
  order: one(orders, {
    fields: [itemMovements.orderId],
    references: [orders.id],
  }),
  invoice: one(purchaseInvoices, {
    fields: [itemMovements.invoiceId],
    references: [purchaseInvoices.id],
  }),
  user: one(users, {
    fields: [itemMovements.userId],
    references: [users.id],
  }),
}));

export const ingredientMovementsRelations = relations(
  ingredientMovements,
  ({ one }) => ({
    ingredient: one(ingredients, {
      fields: [ingredientMovements.ingredientId],
      references: [ingredients.id],
    }),
    order: one(orders, {
      fields: [ingredientMovements.orderId],
      references: [orders.id],
    }),
    invoice: one(purchaseInvoices, {
      fields: [ingredientMovements.invoiceId],
      references: [purchaseInvoices.id],
    }),
    user: one(users, {
      fields: [ingredientMovements.userId],
      references: [users.id],
    }),
  }),
);
