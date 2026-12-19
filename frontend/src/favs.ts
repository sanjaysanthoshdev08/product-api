// Favourite products: ids saved in localStorage so they survive a refresh.
const FAV_KEY = "product-api-favourites";

export function loadFavs(): number[] {
  try {
    const raw = JSON.parse(localStorage.getItem(FAV_KEY) ?? "[]");
    return Array.isArray(raw) ? raw.filter((n): n is number => Number.isInteger(n)) : [];
  } catch {
    return [];
  }
}

export function saveFavs(ids: number[]): void {
  try {
    localStorage.setItem(FAV_KEY, JSON.stringify(ids));
  } catch {
    // ignore (private mode etc.)
  }
}
