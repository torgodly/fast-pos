import type Database from "better-sqlite3";
import { addColumnIfMissing } from "./helpers";

/** Edit provenance for purchase invoices (who last corrected it and when). */
export function migratePurchaseInvoices(sqlite: Database.Database) {
  addColumnIfMissing(sqlite, "purchase_invoices", "updated_by", "INTEGER");
  addColumnIfMissing(sqlite, "purchase_invoices", "updated_by_name", "TEXT");
  addColumnIfMissing(sqlite, "purchase_invoices", "updated_at", "TEXT");
}
