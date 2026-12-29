import { endOfDay, startOfDay } from "date-fns";
import type { PickerItem, PickerProduct } from "@/components/bars";
import { catalogProducts } from "@/data/mockCatalog";

/** Fixed sample dates, so the page reads the same whenever it is opened or exported. */
export const day = (m: number, d: number, y = 2026) => startOfDay(new Date(y, m - 1, d));
export const RANGE = { from: day(12, 1), to: endOfDay(day(12, 14)) };
export const PREVIOUS = { from: day(11, 17), to: endOfDay(day(11, 30)) };

export const noop = () => undefined;

export const PICKER_PRODUCTS: PickerProduct[] = catalogProducts.slice(0, 6).map((p) => ({ id: p.id, name: p.name, image: p.image, code: p.itemId, sku: p.sku, price: p.price }));

export const PRODUCT_ITEMS: PickerItem[] = catalogProducts.slice(0, 6).map((p) => ({
  id: p.id,
  name: p.name,
  image: p.image,
  meta: [{ label: "SKU", value: p.sku }],
}));
