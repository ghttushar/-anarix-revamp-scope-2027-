import { useMemo } from "react";
import { MultiSearchPicker } from "./MultiSearchPicker";

export interface PickerProduct {
  id: string;
  name: string;
  image?: string;
  /** ASIN on Amazon, Item ID on Walmart. */
  code: string;
  sku: string;
  price: number;
}

/** The product flavour of MultiSearchPicker: finds by ASIN / Item ID, name or SKU, with each product's thumbnail. */
export function ProductSearchPicker({
  products,
  selected,
  onChange,
  codeLabel = "ASIN",
  placeholder,
}: {
  products: PickerProduct[];
  selected: string[];
  onChange: (ids: string[]) => void;
  codeLabel?: string;
  placeholder?: string;
}) {
  const items = useMemo(
    () =>
      products.map((p) => ({
        id: p.id,
        name: p.name,
        image: p.image,
        meta: [{ label: codeLabel, value: p.code }, { label: "SKU", value: p.sku }, { value: `$${p.price.toFixed(2)}` }],
      })),
    [products, codeLabel],
  );
  return (
    <MultiSearchPicker
      items={items}
      selected={selected}
      onChange={onChange}
      noun="products"
      ariaLabel="Search products"
      placeholder={placeholder ?? `Search by ${codeLabel} / Product name / SKU`}
    />
  );
}
