// The shopping bag: the items a user wants to buy, kept in localStorage.
const BAG_ITEMS_KEY = "product-api-bag-items";

export const MAX_PER_LINE = 20;

export interface BagItem {
  productId: number;
  size: string | null;
  color: string | null;
  quantity: number;
}

export function loadBagItems(): BagItem[] {
  try {
    const raw = JSON.parse(localStorage.getItem(BAG_ITEMS_KEY) ?? "[]");
    if (!Array.isArray(raw)) return [];
    return raw
      .filter(
        (i) =>
          i &&
          Number.isInteger(i.productId) &&
          Number.isInteger(i.quantity) &&
          i.quantity > 0,
      )
      .map((i) => ({
        productId: i.productId as number,
        size: typeof i.size === "string" ? i.size : null,
        color: typeof i.color === "string" ? i.color : null,
        quantity: Math.min(MAX_PER_LINE, i.quantity as number),
      }));
  } catch {
    return [];
  }
}

export function saveBagItems(items: BagItem[]): void {
  try {
    localStorage.setItem(BAG_ITEMS_KEY, JSON.stringify(items));
  } catch {
    // storage unavailable: the bag lasts until reload
  }
}

export function sameLine(a: BagItem, b: Pick<BagItem, "productId" | "size" | "color">): boolean {
  return a.productId === b.productId && a.size === b.size && a.color === b.color;
}

// Adding the same product, size and colour again raises its quantity
export function addToItems(items: BagItem[], add: Omit<BagItem, "quantity">): BagItem[] {
  const found = items.find((i) => sameLine(i, add));
  if (!found) return [...items, { ...add, quantity: 1 }];
  return items.map((i) =>
    i === found ? { ...i, quantity: Math.min(MAX_PER_LINE, i.quantity + 1) } : i,
  );
}

export function totalQuantity(items: BagItem[]): number {
  return items.reduce((n, i) => n + i.quantity, 0);
}

export type BagAdd = Omit<BagItem, "quantity">;
