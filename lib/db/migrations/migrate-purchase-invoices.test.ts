import Database from "better-sqlite3";
import { describe, expect, it } from "vitest";
import { migratePurchaseInvoices } from "./migrate-purchase-invoices";

function createLegacyPurchaseInvoices(sqlite: Database.Database) {
  sqlite.exec(`
    CREATE TABLE purchase_invoices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      supplier_id INTEGER,
      invoice_number TEXT,
      note TEXT,
      total_cost REAL NOT NULL DEFAULT 0,
      created_by INTEGER,
      created_by_name TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    INSERT INTO purchase_invoices (invoice_number, total_cost, created_by_name)
    VALUES ('INV-1', 60, 'مدير');
  `);
}

function invoiceColumns(sqlite: Database.Database) {
  return sqlite.prepare(`PRAGMA table_info(purchase_invoices)`).all() as Array<{
    name: string;
  }>;
}

describe("migratePurchaseInvoices", () => {
  it("adds edit provenance columns without losing existing invoices", () => {
    const sqlite = new Database(":memory:");
    createLegacyPurchaseInvoices(sqlite);

    migratePurchaseInvoices(sqlite);

    expect(invoiceColumns(sqlite).map((column) => column.name)).toEqual(
      expect.arrayContaining(["updated_by", "updated_by_name", "updated_at"]),
    );
    expect(
      sqlite
        .prepare(
          `SELECT invoice_number, total_cost, created_by_name, updated_by, updated_by_name, updated_at
           FROM purchase_invoices WHERE id = 1`,
        )
        .get(),
    ).toEqual({
      invoice_number: "INV-1",
      total_cost: 60,
      created_by_name: "مدير",
      updated_by: null,
      updated_by_name: null,
      updated_at: null,
    });
  });

  it("can run again safely", () => {
    const sqlite = new Database(":memory:");
    createLegacyPurchaseInvoices(sqlite);

    migratePurchaseInvoices(sqlite);
    migratePurchaseInvoices(sqlite);

    expect(invoiceColumns(sqlite).map((column) => column.name)).toEqual(
      expect.arrayContaining(["updated_by", "updated_by_name", "updated_at"]),
    );
  });
});
