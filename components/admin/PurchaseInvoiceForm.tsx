"use client";

import { useState, useTransition } from "react";
import { LoaderCircle, Plus, Trash2 } from "lucide-react";
import { AdminModal } from "@/components/admin/AdminModal";
import { ActionFeedback } from "@/components/ActionFeedback";
import { formatMoney } from "@/lib/venues";
import type { UnitKind } from "@/lib/inventory/rules";

export type PurchaseSupplierOption = {
  id: number;
  name: string;
  active: boolean;
};

export type PurchaseTargetOption = {
  id: number;
  name: string;
  active: boolean;
  unitId: number | null;
  unitName: string;
  unitKind: UnitKind;
  factorToBase: number;
};

export type PurchaseUnitOption = {
  id: number;
  name: string;
  kind: UnitKind;
  factorToBase: number;
  active: boolean;
};

export type PurchaseDraftLine = {
  targetKey: string;
  qty: string;
  unitId: string;
  unitPrice: string;
};

export type PurchaseInvoiceDraft = {
  supplierId: string;
  invoiceNumber: string;
  note: string;
  lines: PurchaseDraftLine[];
};

type SaveResult = { ok: true; invoiceId: number } | { error: string };

function blankLine(): PurchaseDraftLine {
  return { targetKey: "", qty: "", unitId: "", unitPrice: "" };
}

export function PurchaseInvoiceModal({
  open,
  title,
  submitLabel,
  initial,
  suppliers,
  ingredients,
  trackedItems,
  units,
  onSubmit,
  onSaved,
  onClose,
}: {
  open: boolean;
  title: string;
  submitLabel: string;
  initial?: PurchaseInvoiceDraft;
  suppliers: PurchaseSupplierOption[];
  ingredients: PurchaseTargetOption[];
  trackedItems: PurchaseTargetOption[];
  units: PurchaseUnitOption[];
  onSubmit: (payload: {
    supplierId: number | null;
    invoiceNumber: string | null;
    note: string | null;
    lines: Array<{
      targetType: "ingredient" | "item";
      targetId: number;
      qty: number;
      unitId: number;
      unitPrice: number;
    }>;
  }) => Promise<SaveResult>;
  onSaved: (result: { ok: true; invoiceId: number }) => void;
  onClose: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [supplierId, setSupplierId] = useState(initial?.supplierId ?? "");
  const [invoiceNumber, setInvoiceNumber] = useState(
    initial?.invoiceNumber ?? "",
  );
  const [note, setNote] = useState(initial?.note ?? "");
  const [lines, setLines] = useState<PurchaseDraftLine[]>(
    initial?.lines.length ? initial.lines : [blankLine()],
  );

  const targets = [
    ...ingredients.map((target) => ({
      ...target,
      targetType: "ingredient" as const,
    })),
    ...trackedItems.map((target) => ({
      ...target,
      targetType: "item" as const,
    })),
  ];
  const targetsByKey = new Map(
    targets.map((target) => [`${target.targetType}:${target.id}`, target]),
  );

  const grandTotal = lines.reduce((sum, line) => {
    const qty = Number(line.qty);
    const price = Number(line.unitPrice);
    if (!Number.isFinite(qty) || !Number.isFinite(price)) return sum;
    return sum + qty * price;
  }, 0);

  function targetFor(line: PurchaseDraftLine) {
    return line.targetKey ? targetsByKey.get(line.targetKey) : undefined;
  }

  function unitsFor(line: PurchaseDraftLine) {
    const target = targetFor(line);
    if (!target) return [];
    const selectedId = Number(line.unitId);
    return units.filter(
      (unit) =>
        unit.kind === target.unitKind &&
        (unit.active || unit.id === selectedId),
    );
  }

  function closeModal() {
    if (pending) return;
    onClose();
  }

  function updateLine(index: number, patch: Partial<PurchaseDraftLine>) {
    setLines((rows) =>
      rows.map((row, i) => (i === index ? { ...row, ...patch } : row)),
    );
  }

  function updateTarget(index: number, targetKey: string) {
    const target = targetKey ? targetsByKey.get(targetKey) : undefined;
    const preferredUnit = target
      ? (units.find((unit) => unit.id === target.unitId && unit.active) ??
        units.find((unit) => unit.kind === target.unitKind && unit.active))
      : undefined;
    setLines((rows) =>
      rows.map((row, i) =>
        i === index
          ? {
              ...row,
              targetKey,
              unitId: preferredUnit ? String(preferredUnit.id) : "",
            }
          : row,
      ),
    );
  }

  function removeLine(index: number) {
    setLines((rows) => rows.filter((_, i) => i !== index));
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const payloadLines: Array<{
      targetType: "ingredient" | "item";
      targetId: number;
      qty: number;
      unitId: number;
      unitPrice: number;
    }> = [];

    const activeLines = lines.filter(
      (line) => line.targetKey || line.qty.trim() || line.unitPrice.trim(),
    );
    if (activeLines.length === 0) {
      setError("أضف بنداً واحداً على الأقل");
      return;
    }

    for (const line of activeLines) {
      const target = targetFor(line);
      const qty = Number(line.qty);
      const unitId = Number(line.unitId);
      const unitPrice = Number(line.unitPrice);
      if (
        !target ||
        !Number.isFinite(qty) ||
        qty <= 0 ||
        !Number.isInteger(unitId) ||
        unitId <= 0 ||
        !Number.isFinite(unitPrice) ||
        unitPrice < 0
      ) {
        setError("أكمل بيانات كل بند: الهدف، الكمية، الوحدة، وسعر الوحدة");
        return;
      }
      payloadLines.push({
        targetType: target.targetType,
        targetId: target.id,
        qty,
        unitId,
        unitPrice,
      });
    }

    startTransition(async () => {
      setError(null);
      const result = await onSubmit({
        supplierId: supplierId ? Number(supplierId) : null,
        invoiceNumber: invoiceNumber.trim() || null,
        note: note.trim() || null,
        lines: payloadLines,
      });
      if ("error" in result) {
        setError(result.error);
        return;
      }
      onSaved(result);
    });
  }

  return (
    <AdminModal
      open={open}
      title={title}
      onClose={closeModal}
      pending={pending}
      wide
    >
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="form-control w-full">
            <span className="label-text mb-2 font-bold">المورد</span>
            <select
              className="select select-bordered w-full"
              value={supplierId}
              onChange={(event) => setSupplierId(event.target.value)}
            >
              <option value="">بدون مورد</option>
              {suppliers
                .filter(
                  (supplier) =>
                    supplier.active || String(supplier.id) === supplierId,
                )
                .map((supplier) => (
                  <option key={supplier.id} value={supplier.id}>
                    {supplier.name}
                    {supplier.active ? "" : " (معطّل)"}
                  </option>
                ))}
            </select>
          </label>
          <label className="form-control w-full">
            <span className="label-text mb-2 font-bold">
              رقم فاتورة المورد
            </span>
            <input
              value={invoiceNumber}
              onChange={(event) => setInvoiceNumber(event.target.value)}
              className="input input-bordered w-full font-mono"
              placeholder="INV-1234"
            />
          </label>
          <label className="form-control w-full">
            <span className="label-text mb-2 font-bold">ملاحظة</span>
            <input
              value={note}
              onChange={(event) => setNote(event.target.value)}
              className="input input-bordered w-full"
            />
          </label>
        </div>

        <div className="rounded-2xl border border-base-300/70 p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-black">البنود</p>
            <button
              type="button"
              className="btn btn-ghost btn-xs gap-1 rounded-lg"
              onClick={() => setLines((rows) => [...rows, blankLine()])}
            >
              <Plus className="size-3.5" />
              إضافة بند
            </button>
          </div>

          {targets.length === 0 ? (
            <p className="mt-3 rounded-xl bg-base-200/60 px-3 py-2 text-xs text-base-content/55">
              أضف مكونات من صفحة المخزون أو فعّل تتبع المخزون لصنف من صفحة
              الأصناف لتتمكن من تسجيل المشتريات.
            </p>
          ) : (
            <div className="mt-3 space-y-2">
              {lines.map((line, index) => {
                const lineTotal =
                  Number(line.qty) * Number(line.unitPrice) || 0;
                const target = targetFor(line);
                const lineUnits = unitsFor(line);
                return (
                  <div
                    key={index}
                    className="grid grid-cols-2 items-end gap-2 rounded-xl bg-base-200/40 p-2 sm:grid-cols-12"
                  >
                    <label className="form-control col-span-2 sm:col-span-4">
                      <span className="label-text mb-1 text-[11px] font-bold">
                        المكوّن / الصنف
                      </span>
                      <select
                        className="select select-bordered select-sm w-full"
                        value={line.targetKey}
                        onChange={(event) =>
                          updateTarget(index, event.target.value)
                        }
                      >
                        <option value="">اختر الهدف</option>
                        {ingredients.length > 0 ? (
                          <optgroup label="المكونات">
                            {ingredients
                              .filter(
                                (ingredient) =>
                                  ingredient.active ||
                                  line.targetKey ===
                                    `ingredient:${ingredient.id}`,
                              )
                              .map((ingredient) => (
                                <option
                                  key={`ingredient-${ingredient.id}`}
                                  value={`ingredient:${ingredient.id}`}
                                >
                                  {ingredient.name}
                                  {ingredient.active ? "" : " (معطّل)"}
                                </option>
                              ))}
                          </optgroup>
                        ) : null}
                        {trackedItems.length > 0 ? (
                          <optgroup label="أصناف متتبعة">
                            {trackedItems
                              .filter(
                                (item) =>
                                  item.active ||
                                  line.targetKey === `item:${item.id}`,
                              )
                              .map((item) => (
                                <option
                                  key={`item-${item.id}`}
                                  value={`item:${item.id}`}
                                >
                                  {item.name}
                                  {item.active ? "" : " (معطّل)"}
                                </option>
                              ))}
                          </optgroup>
                        ) : null}
                      </select>
                    </label>
                    <label className="form-control sm:col-span-2">
                      <span className="label-text mb-1 text-[11px] font-bold">
                        الكمية
                      </span>
                      <input
                        type="number"
                        min="0.001"
                        step="0.001"
                        value={line.qty}
                        onChange={(event) =>
                          updateLine(index, { qty: event.target.value })
                        }
                        className="input input-bordered input-sm w-full"
                      />
                    </label>
                    <label className="form-control sm:col-span-2">
                      <span className="label-text mb-1 text-[11px] font-bold">
                        الوحدة
                      </span>
                      <select
                        className="select select-bordered select-sm w-full"
                        value={line.unitId}
                        onChange={(event) =>
                          updateLine(index, { unitId: event.target.value })
                        }
                        disabled={!target}
                        required
                      >
                        {!target ? (
                          <option value="">اختر الهدف أولاً</option>
                        ) : null}
                        {lineUnits.map((unit) => (
                          <option key={unit.id} value={unit.id}>
                            {unit.name}
                            {unit.active ? "" : " (معطّلة)"}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="form-control sm:col-span-2">
                      <span className="label-text mb-1 text-[11px] font-bold">
                        سعر الوحدة
                      </span>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={line.unitPrice}
                        onChange={(event) =>
                          updateLine(index, {
                            unitPrice: event.target.value,
                          })
                        }
                        className="input input-bordered input-sm w-full"
                      />
                    </label>
                    <div className="sm:col-span-1">
                      <span className="label-text mb-1 block text-[11px] font-bold">
                        الإجمالي
                      </span>
                      <p className="font-mono text-sm font-black text-primary">
                        {formatMoney(lineTotal)}
                      </p>
                    </div>
                    <button
                      type="button"
                      className="btn btn-square btn-ghost btn-sm text-error sm:col-span-1"
                      onClick={() => removeLine(index)}
                      disabled={lines.length === 1}
                      title="حذف البند"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          <div className="mt-4 flex items-center justify-between border-t border-base-300/60 pt-3">
            <span className="text-sm font-bold text-base-content/55">
              إجمالي الفاتورة
            </span>
            <span className="text-xl font-black text-primary">
              {formatMoney(grandTotal)}
            </span>
          </div>
        </div>

        <ActionFeedback tone="error" message={error} />
        <div className="modal-action mt-2">
          <button
            type="button"
            className="btn btn-ghost"
            onClick={closeModal}
            disabled={pending}
          >
            إلغاء
          </button>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={pending || targets.length === 0}
          >
            {pending ? (
              <>
                <LoaderCircle className="size-4 animate-spin" />
                جاري الحفظ...
              </>
            ) : (
              submitLabel
            )}
          </button>
        </div>
      </form>
    </AdminModal>
  );
}
