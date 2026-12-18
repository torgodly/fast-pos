"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Pencil } from "lucide-react";
import { updatePurchaseInvoice } from "@/app/actions/inventory";
import {
  PurchaseInvoiceModal,
  type PurchaseInvoiceDraft,
  type PurchaseSupplierOption,
  type PurchaseTargetOption,
  type PurchaseUnitOption,
} from "@/components/admin/PurchaseInvoiceForm";

export function EditPurchaseInvoiceButton({
  invoiceId,
  initial,
  suppliers,
  ingredients,
  trackedItems,
  units,
}: {
  invoiceId: number;
  initial: PurchaseInvoiceDraft;
  suppliers: PurchaseSupplierOption[];
  ingredients: PurchaseTargetOption[];
  trackedItems: PurchaseTargetOption[];
  units: PurchaseUnitOption[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        className="btn btn-primary btn-sm gap-1.5 rounded-xl"
        onClick={() => setOpen(true)}
      >
        <Pencil className="size-4" />
        تعديل الفاتورة
      </button>

      {open ? (
        <PurchaseInvoiceModal
          open
          title="تعديل فاتورة مشتريات"
          submitLabel="حفظ التعديلات"
          initial={initial}
          suppliers={suppliers}
          ingredients={ingredients}
          trackedItems={trackedItems}
          units={units}
          onSubmit={(payload) => updatePurchaseInvoice(invoiceId, payload)}
          onSaved={() => {
            setOpen(false);
            router.refresh();
          }}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </>
  );
}
