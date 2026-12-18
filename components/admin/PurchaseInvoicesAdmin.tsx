"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ChevronLeft, Plus, ShoppingCart } from "lucide-react";
import { createPurchaseInvoice } from "@/app/actions/inventory";
import {
  PurchaseInvoiceModal,
  type PurchaseSupplierOption,
  type PurchaseTargetOption,
  type PurchaseUnitOption,
} from "@/components/admin/PurchaseInvoiceForm";
import { formatMoney } from "@/lib/venues";

export type PurchaseInvoiceRow = {
  id: number;
  supplierName: string | null;
  invoiceNumber: string | null;
  totalCost: number;
  createdByName: string;
  createdAt: string;
  lineCount: number;
};

export function PurchaseInvoicesAdmin({
  invoices,
  suppliers,
  ingredients,
  trackedItems,
  units,
}: {
  invoices: PurchaseInvoiceRow[];
  suppliers: PurchaseSupplierOption[];
  ingredients: PurchaseTargetOption[];
  trackedItems: PurchaseTargetOption[];
  units: PurchaseUnitOption[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  return (
    <>
      <section className="premium-card card">
        <div className="card-body gap-5 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary">
                <ShoppingCart className="size-5" />
              </span>
              <div>
                <h3 className="font-black">فواتير المشتريات</h3>
                <p className="text-xs text-base-content/45">
                  كل فاتورة تضيف الكميات لمخزون المكونات أو الأصناف المتتبعة
                </p>
              </div>
            </div>
            <button
              type="button"
              className="btn btn-primary gap-2"
              onClick={() => setOpen(true)}
            >
              <Plus className="size-4" />
              فاتورة جديدة
            </button>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-base-300/60">
            <table className="table table-zebra">
              <thead>
                <tr>
                  <th>#</th>
                  <th>المورد</th>
                  <th>رقم الفاتورة</th>
                  <th>التاريخ</th>
                  <th>البنود</th>
                  <th>الإجمالي</th>
                  <th>المستخدم</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {invoices.map((invoice) => (
                  <tr key={invoice.id}>
                    <td className="font-black">#{invoice.id}</td>
                    <td>{invoice.supplierName ?? "—"}</td>
                    <td className="font-mono text-sm">
                      {invoice.invoiceNumber ?? "—"}
                    </td>
                    <td className="whitespace-nowrap text-sm">
                      {invoice.createdAt}
                    </td>
                    <td>
                      <span className="badge badge-ghost badge-sm">
                        {invoice.lineCount}
                      </span>
                    </td>
                    <td className="font-black text-primary">
                      {formatMoney(invoice.totalCost)}
                    </td>
                    <td className="text-sm">{invoice.createdByName}</td>
                    <td>
                      <Link
                        href={`/admin/purchases/${invoice.id}`}
                        className="btn btn-square btn-ghost btn-sm"
                        title="فتح الفاتورة"
                      >
                        <ChevronLeft className="size-4" />
                      </Link>
                    </td>
                  </tr>
                ))}
                {invoices.length === 0 && (
                  <tr>
                    <td colSpan={8} className="text-center opacity-60">
                      لا فواتير مشتريات بعد
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {open ? (
        <PurchaseInvoiceModal
          open
          title="فاتورة مشتريات جديدة"
          submitLabel="حفظ الفاتورة"
          suppliers={suppliers}
          ingredients={ingredients}
          trackedItems={trackedItems}
          units={units}
          onSubmit={(payload) => createPurchaseInvoice(payload)}
          onSaved={(result) => {
            setOpen(false);
            router.push(`/admin/purchases/${result.invoiceId}`);
          }}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </>
  );
}
