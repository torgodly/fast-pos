# Purchase invoice editing — 2026-11-08

## What shipped

Admins (the owner's login) can now correct a recorded purchase invoice from
`/admin/purchases/[id]` via «تعديل الفاتورة»:

- Editable: supplier, supplier invoice number, note, and every line (target, quantity,
  unit, unit price, add/remove lines).
- Read-only: invoice id, original creation date and creator.
- The detail page shows «آخر تعديل: name · timestamp» after the first edit.

Before this change the module had create + view only; no edit/delete path existed.

## Decisions

- **Permissions.** No separate owner role exists (`users.role` = admin/waiter/cashier).
  The owner signs in as admin. Editing sits behind the same `requireAdmin` page gate and
  `assertAdmin` action check as the rest of purchases.
- **Stock is corrected, not re-posted.** `updatePurchaseInvoice` runs one SQLite
  transaction: normalize the new lines with the exact creation rules, aggregate
  `oldQtyBase` and `newQtyBase` per ingredient/item, adjust stock by the net delta, replace
  the invoice lines, recompute `totalCost`, and update the header. The original `purchase`
  movement rows stay in history; the correction appears as a `purchase_edit` movement
  (label «تعديل مشتريات»).
- **Negative stock allowed.** Editing downward after goods were sold can push stock below
  zero; the system already permits negative stock and surfaces it in inventory. The edit
  movement makes the correction visible.
- **No-op edits still stamp provenance.** If the net quantity per target is unchanged,
  no stock movement is written, but the header and `updated_by/at` are still updated.
- **Date is immutable.** `created_at` remains the invoice date used by report filters.
- **Audit.** Each successful update writes an audit event with kind `purchase` and detail
  «تعديل فاتورة مشتريات #id — total»; failures are recorded best-effort.

## Implementation map

- `lib/inventory/core.ts` — extracted `normalizePurchaseLines` from creation; added
  `updatePurchaseInvoice` with delta application and `purchase_edit` movements.
- `lib/inventory/service.ts` — `updatePurchaseInvoice(invoiceId, input)` wrapper.
- `lib/db/schema.ts` / `lib/db/index.ts` — `purchase_invoices.updated_by`,
  `updated_by_name`, `updated_at`; `purchase_edit` added to both movement kind enums.
- `lib/db/migrations/migrate-purchase-invoices.ts` — idempotent ALTERs for existing DBs,
  wired into `createDb()` after `migrateOrderNumbers`.
- `app/actions/inventory.ts` — admin server action, supplier validation, audit, revalidate.
- `components/admin/PurchaseInvoiceForm.tsx` — shared create/edit line editor (extracted
  from the old create-only component).
- `components/admin/EditPurchaseInvoiceButton.tsx` — detail-page trigger and modal.
- `lib/inventory/purchase-options.ts` — shared option loader for the list and detail pages.
- `app/admin/(panel)/purchases/[id]/page.tsx` — prefill, edit button, last-edit line.
- `app/admin/(panel)/purchases/page.tsx` — uses the shared option loader.

## Verification

- TDD: new core tests failed first with `updatePurchaseInvoice is not a function`, then
  passed. New migration tests failed on missing module, then passed.
- Full gate: vitest **88 files / 560 tests** pass; `npx tsc --noEmit` clean; focused lint
  clean on all changed files (repo-wide lint still reports three pre-existing errors in
  unrelated files: two `.superpowers/sdd/...` scratch files and `windows-raw.test.ts`).
- Dev compile on a second port (`3001`, because `3000` was already owned by the running
  dev server): `/admin/purchases` and `/admin/purchases/1` compiled and returned the
  expected auth redirects; no build errors.
- Interactive flow verified on the production install (see the interactive test section
  below).

- **Interactive test on the production install** (2026-11-08, owner supplied credentials):
  - Note-only edit: saved, detail showed the note and «آخر تعديل: المدير · …», total and
    stock unchanged, no movement written.
  - Quantity edit 53 → 54: total became 189.00, كباب stock 54 → 55, `purchase_edit`
    movement +1 with note «تعديل فاتورة مشتريات».
  - Revert 54 → 53 and note cleared: stock back to 54, total 185.50, compensating
    `purchase_edit` −1, net zero; audit events recorded each edit under kind `purchase`.
  - **Bug found and fixed:** the edit initially stored `updated_at` with
    `datetime('now')` (UTC), so «آخر تعديل» showed 13:18 while the Tripoli clock read
    15:18. Now uses `nowSqlTripoli()` with a regression test in `core.test.ts`; rebuilt,
    reinstalled, and re-verified (shows 15:39 vs 15:40 local).
  - Test rows/movements by design: the +1/−1 corrections stay in movement history even
    after the revert; invoice 34's note, total and stock are back to the original values.

## Installer

- MSVC: the "Desktop development with C++" workload was added to Visual Studio 2022 via the
  Installer GUI, so node-gyp resolves the toolchain (verified by compiling a test addon).
- Full build 2026-11-08: `npm run installer:build` now runs end-to-end (`npm ci` → build →
  packaging) with no `-SkipNpm` workaround. Final BUILD_ID `GcfdZx6XRuYqmwdqKHhD4`;
  payload BUILD_ID matches.
- Artifact: `release/installer/Fast-POS-Setup-0.1.0.exe`, **75,713,754 bytes**, SHA-256
  `894a9f98efdfe8695728c9873efaa779177cf6093c2520be37467363b346ea75`.
- Installed silently over `C:\Program Files\Fast POS`; BUILD_ID matches, `FastPOS` service
  RUNNING, `http://127.0.0.1:3000/` → 200, `deployment.json` unchanged.
- Migration: the live table already had `updated_by`, `updated_by_name`, `updated_at`
  (applied by the earlier install), so the reinstall exercised the idempotent path: 25
  tables / 6,395 rows with identical row hashes before and after, schema unchanged. The
  ALTER path was tested on a copy of the live DB (columns dropped, migration run twice):
  columns restored, all 34 invoice rows unchanged, new columns NULL.

## Owner walk-through (pending)

1. Log in as admin and open an existing purchase invoice.
2. Press «تعديل الفاتورة», change a quantity and a price, save.
3. Confirm the detail totals change, «آخر تعديل» appears, and the invoice list totals
   update.
4. Open `/admin/inventory` movements and confirm a «تعديل مشتريات» row with the signed
   delta.
5. Try lowering a quantity below current stock usage to confirm the negative-stock path
   (expected: allowed, stock shows the negative balance).
