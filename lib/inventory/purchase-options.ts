import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { ingredients, items, suppliers, units } from "@/lib/db/schema";
import type {
  PurchaseSupplierOption,
  PurchaseTargetOption,
  PurchaseUnitOption,
} from "@/components/admin/PurchaseInvoiceForm";
import type { UnitKind } from "@/lib/inventory/rules";

export function loadPurchaseFormOptions(): {
  suppliers: PurchaseSupplierOption[];
  ingredients: PurchaseTargetOption[];
  trackedItems: PurchaseTargetOption[];
  units: PurchaseUnitOption[];
} {
  const unitOptions: PurchaseUnitOption[] = db
    .select()
    .from(units)
    .orderBy(desc(units.builtIn), asc(units.kind), asc(units.factorToBase))
    .all()
    .map((unit) => ({
      id: unit.id,
      name: unit.name,
      kind: unit.kind,
      factorToBase: unit.factorToBase,
      active: unit.active,
    }));

  const ingredientOptions: PurchaseTargetOption[] = db
    .select({
      id: ingredients.id,
      name: ingredients.name,
      active: ingredients.active,
      unitId: ingredients.preferredUnitId,
      unitName: units.name,
      unitKind: units.kind,
      factorToBase: units.factorToBase,
    })
    .from(ingredients)
    .leftJoin(units, eq(ingredients.preferredUnitId, units.id))
    .orderBy(asc(ingredients.name), asc(ingredients.id))
    .all()
    .map((row) => ({
      ...row,
      unitName: row.unitName ?? "غرام",
      unitKind: (row.unitKind ?? "weight") as UnitKind,
      factorToBase: row.factorToBase ?? 1,
    }));

  const trackedItemOptions: PurchaseTargetOption[] = db
    .select({
      id: items.id,
      name: items.name,
      active: items.active,
      unitId: items.unitId,
      unitName: units.name,
      unitKind: units.kind,
      factorToBase: units.factorToBase,
    })
    .from(items)
    .leftJoin(units, eq(items.unitId, units.id))
    .where(eq(items.trackStock, true))
    .orderBy(asc(items.name), asc(items.id))
    .all()
    .map((row) => ({
      ...row,
      unitName: row.unitName ?? "حبة",
      unitKind: (row.unitKind ?? "count") as UnitKind,
      factorToBase: row.factorToBase ?? 1,
    }));

  const supplierOptions: PurchaseSupplierOption[] = db
    .select({ id: suppliers.id, name: suppliers.name, active: suppliers.active })
    .from(suppliers)
    .orderBy(asc(suppliers.name), asc(suppliers.id))
    .all();

  return {
    suppliers: supplierOptions,
    ingredients: ingredientOptions,
    trackedItems: trackedItemOptions,
    units: unitOptions,
  };
}
