# 2026-12-03 — Inventory reset keeps only ingredients, recipes, and suppliers

## Decision
The advanced reset option «المخزون والمشتريات» clears all inventory transaction data but preserves master data: ingredients, recipes (`item_ingredients`), and suppliers.

## Behavior
`lib/db/reset.ts` (`applyPartialReset`, `options.inventory`):

- Deletes `item_movements` and `ingredient_movements` (the ledger).
- Deletes `purchase_invoice_lines` and `purchase_invoices`.
- Zeroes `ingredients.stock_base` and `items.stock_base`.
- Keeps `ingredients` rows, `item_ingredients` (recipes), `suppliers`, and the menu `items` rows.

## UI / docs
- `components/FactoryResetPanel.tsx`: hint now reads «يحذف الحركات وفواتير المشتريات ويصفّر الأرصدة — يبقى المكونات والوصفات والموردون».
- `README.md`: reset section describes the kept entities.

## Notes / edge cases
- Movement rows are deleted before invoices (FKs are disabled during the reset anyway).
- Ingredient deletion remains blocked by existing recipes/invoices; after the reset only recipes can still block it.
- `npx tsc --noEmit` passes.

## Production install verification (2026-12-03)
- Built `.next` (BUILD_ID `iDM2ePNNexChGF8AGl2GR`), packaged `release/installer/Fast-POS-Setup-0.1.0.exe`, silent-installed over `C:\Program Files\Fast POS` (owner approved UAC).
- Post-install: service `FastPOS` RUNNING, HTTP 200, installed BUILD_ID matches, `deployment.json` hash unchanged (`1d5d296f…`), DB fingerprint unchanged (`52abed41…`, 6,402 rows).
- Reset test on the installed DB (elevated, after sqlite online backup): ingredients 27→27, recipes 468→468, suppliers 6→6; purchase invoices 34→0, lines 34→0, item movements 231→0, ingredient movements 1,535→0; non-zero stock rows 3→0 (items) and 27→0 (ingredients); integrity_check ok.
- Pre-reset backup restored; fingerprint back to `52abed41…`; app HTTP 200. Scratch scripts removed.
