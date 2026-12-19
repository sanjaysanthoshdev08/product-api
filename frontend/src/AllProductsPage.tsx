import { useEffect, useMemo, useState } from "react";
import { ApiError, fetchProducts, fetchReviewSummaries } from "./api";
import type { AuthResponse, Product, ReviewSummary } from "./api";
import { CATEGORY_TABS, colorHex, imageList, money, splitList } from "./fashion";
import type { CategoryKey } from "./fashion";
import NavMenu from "./NavMenu";
import ProductArt from "./ProductArt";
import "./shopfilters.css";
import "./reviews.css";
import Stars from "./Stars";
import { loadFavs, saveFavs } from "./favs";

const TYPES = [
  { key: "all", label: "All types", keys: [] as string[] },
  { key: "jacket", label: "Jackets", keys: ["jacket"] },
  { key: "jeans", label: "Trousers", keys: ["jeans", "shorts"] },
  { key: "tshirt", label: "T-shirts", keys: ["tshirt"] },
  { key: "shirt", label: "Shirts", keys: ["shirt"] },
];

const SORTS = [
  { key: "new", label: "Newest" },
  { key: "low", label: "Price: low to high" },
  { key: "high", label: "Price: high to low" },
  { key: "name", label: "Name A–Z" },
];

const FETCH_SIZE = 100;

interface Props {
  session: AuthResponse;
  bagCount: number;
  onOpenBag?: () => void;
  onSelectProduct: (id: number) => void;
  onLogout: () => void;
  onHome: () => void;
  onProducts: () => void;
  onFitting: () => void;
  onOutfit?: () => void;
}

export default function AllProductsPage({
  session,
  bagCount,
  onOpenBag,
  onSelectProduct,
  onLogout,
  onHome,
  onProducts,
  onFitting,
  onOutfit,
}: Props) {
  const [products, setProducts] = useState<Product[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<CategoryKey>("ALL");
  const [type, setType] = useState("all");
  const [sort, setSort] = useState("new");
  const [maxPrice, setMaxPrice] = useState<number | null>(null);
  const [inStock, setInStock] = useState(false);
  const [ratings, setRatings] = useState<Record<number, ReviewSummary>>({});
  const [favs, setFavs] = useState<number[]>(loadFavs);
  const [onlyFavs, setOnlyFavs] = useState(false);

  function toggleFav(id: number) {
    setFavs((old) => {
      const next = old.includes(id) ? old.filter((x) => x !== id) : [...old, id];
      saveFavs(next);
      return next;
    });
  }

  useEffect(() => {
    const controller = new AbortController();
    setError(null);
    setProducts(null);

    // The API is paginated, so collect every page.
    (async () => {
      const all: Product[] = [];
      let page = 0;
      for (;;) {
        const result = await fetchProducts(
          session.token,
          page,
          FETCH_SIZE,
          controller.signal,
        );
        all.push(...result.content);
        if (result.last || result.content.length === 0) break;
        page += 1;
      }
      setProducts(all);
    })().catch((err: unknown) => {
      if (controller.signal.aborted) return;
      if (err instanceof ApiError && err.status === 401) {
        onLogout();
        return;
      }
      setError(
        err instanceof TypeError
          ? "Cannot reach the API. Is the backend running on port 8081?"
          : err instanceof Error
            ? err.message
            : "Failed to load products",
      );
    });

    return () => controller.abort();
  }, [session.token, reloadKey, onLogout]);

  // Star ratings are a bonus: if they cannot load, the shop still works
  useEffect(() => {
    const controller = new AbortController();
    fetchReviewSummaries(session.token, controller.signal)
      .then((list) => setRatings(Object.fromEntries(list.map((s) => [s.productId, s]))))
      .catch(() => {});
    return () => controller.abort();
  }, [session.token]);

  const counts = useMemo(() => {
    const c: Record<CategoryKey, number> = { ALL: 0, MEN: 0, WOMEN: 0, KIDS: 0 };
    for (const p of products ?? []) {
      c.ALL += 1;
      if (p.category === "MEN" || p.category === "WOMEN" || p.category === "KIDS") {
        c[p.category] += 1;
      }
    }
    return c;
  }, [products]);

  // highest price in the shop, used as the top of the price slider
  const priceTop = useMemo(
    () => Math.ceil(Math.max(0, ...(products ?? []).map((p) => Number(p.price)))),
    [products],
  );
  const limit = maxPrice ?? priceTop;

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const keys = TYPES.find((t) => t.key === type)?.keys ?? [];
    const list = (products ?? []).filter((p) => {
      if (category !== "ALL" && p.category !== category) return false;
      if (keys.length && !keys.includes(p.imageKey ?? "")) return false;
      if (Number(p.price) > limit) return false;
      if (inStock && p.quantity <= 0) return false;
      if (onlyFavs && !favs.includes(p.id)) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.description ?? "").toLowerCase().includes(q)
      );
    });
    if (sort === "low") list.sort((a, b) => Number(a.price) - Number(b.price));
    else if (sort === "high") list.sort((a, b) => Number(b.price) - Number(a.price));
    else if (sort === "name") list.sort((a, b) => a.name.localeCompare(b.name));
    else list.sort((a, b) => b.id - a.id);
    return list;
  }, [products, query, category, type, sort, limit, inStock, onlyFavs, favs]);

  const filtered = type !== "all" || inStock || onlyFavs || query !== "" || limit < priceTop;
  function clearFilters() {
    setQuery("");
    setType("all");
    setInStock(false);
    setOnlyFavs(false);
    setMaxPrice(null);
  }

  return (
    <div className="page-products shop">
      <div className="layout">
        <header className="topbar">
          <NavMenu
            brandClassName="title"
            brand={
              <>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={onHome}
                  aria-label="Home"
                  title="Home"
                >
                  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M3 11l9-8 9 8" />
                    <path d="M5 10v10h5v-6h4v6h5V10" />
                  </svg>
                </button>
                <h1>Shop</h1>
              </>
            }
            navClassName="page-nav"
            extraClassName="user"
            extra={
              <>
                <span
                  className="bag-pill"
                  aria-label={`Bag, ${bagCount} items`}
                  role={onOpenBag ? "button" : undefined}
                  tabIndex={onOpenBag ? 0 : undefined}
                  style={onOpenBag ? { cursor: "pointer" } : undefined}
                  title={onOpenBag ? "Open your bag" : undefined}
                  onClick={onOpenBag}
                  onKeyDown={(e) => {
                    if (onOpenBag && (e.key === "Enter" || e.key === " ")) {
                      e.preventDefault();
                      onOpenBag();
                    }
                  }}
                >
                  Bag ({bagCount})
                </span>
                <span>
                  {session.username} <small>({session.role})</small>
                </span>
                <button className="secondary" onClick={onLogout}>
                  Log out
                </button>
              </>
            }
          >
            <button type="button" className="nav-link" onClick={onHome}>
              Home
            </button>
            <button type="button" className="nav-link" onClick={onProducts}>
              Products
            </button>
            <button
              type="button"
              className="nav-link active"
              aria-current="page"
            >
              All Products
            </button>
            <button type="button" className="nav-link" onClick={onFitting}>
              Fitting Room
            </button>
            {onOutfit && (
              <button type="button" className="nav-link" onClick={onOutfit}>
                My Outfit
              </button>
            )}
          </NavMenu>
        </header>

        <main className="shop-main">
          <div className="shop-tabs" role="tablist" aria-label="Category">
            {CATEGORY_TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={category === t.key}
                className={
                  category === t.key ? "shop-btn tab active" : "shop-btn tab"
                }
                onClick={() => setCategory(t.key)}
              >
                {t.label}
                {products && <span className="tab-count">{counts[t.key]}</span>}
              </button>
            ))}
          </div>

          {error ? (
            <div className="state error" role="alert">
              <p>{error}</p>
              <button onClick={() => setReloadKey((k) => k + 1)}>Retry</button>
            </div>
          ) : products === null ? (
            <p className="state">Loading products…</p>
          ) : (
            <>
              <div className="all-toolbar">
                <input
                  type="search"
                  placeholder="Search clothes…"
                  aria-label="Search products"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
                <label className="sf-sort">
                  Sort
                  <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort products">
                    {SORTS.map((o) => (
                      <option key={o.key} value={o.key}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>
                <span className="all-count">
                  {visible.length} item{visible.length === 1 ? "" : "s"}
                </span>
              </div>
              <div className="sf-filters">
                <div className="sf-chips" role="group" aria-label="Type">
                  {TYPES.map((t) => (
                    <button
                      key={t.key}
                      type="button"
                      className={type === t.key ? "shop-btn tab active" : "shop-btn tab"}
                      aria-pressed={type === t.key}
                      onClick={() => setType(t.key)}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
                <label className="sf-price">
                  Up to <strong>{money(limit)}</strong>
                  <input
                    type="range"
                    min={0}
                    max={priceTop}
                    step={5}
                    value={limit}
                    aria-label="Maximum price"
                    onChange={(e) => setMaxPrice(Number(e.target.value))}
                  />
                </label>
                <label className="sf-stock">
                  <input type="checkbox" checked={inStock} onChange={(e) => setInStock(e.target.checked)} />
                  In stock only
                </label>
                <label className="sf-stock">
                  <input type="checkbox" checked={onlyFavs} onChange={(e) => setOnlyFavs(e.target.checked)} />
                  Favourites ({favs.length})
                </label>
                {filtered && (
                  <button type="button" className="shop-btn sf-clear" onClick={clearFilters}>
                    Clear filters
                  </button>
                )}
              </div>
              {visible.length === 0 ? (
                <p className="state">
                  {onlyFavs && favs.length === 0
                    ? "No favourites yet. Tap the heart on a product to save it."
                    : "Nothing found. Try clearing the filters."}
                </p>
              ) : (
                <ul className="product-grid">
                  {visible.map((p) => {
                    const colors = splitList(p.colors);
                    const out = p.quantity <= 0;
                    return (
                      <li key={p.id} className="sf-card">
                        <button
                          type="button"
                          className={favs.includes(p.id) ? "shop-btn sf-heart on" : "shop-btn sf-heart"}
                          aria-pressed={favs.includes(p.id)}
                          aria-label={favs.includes(p.id) ? `Remove ${p.name} from favourites` : `Add ${p.name} to favourites`}
                          title={favs.includes(p.id) ? "Remove from favourites" : "Save to favourites"}
                          onClick={() => toggleFav(p.id)}
                        >
                          {favs.includes(p.id) ? "♥" : "♡"}
                        </button>
                        <button
                          type="button"
                          className="product-card"
                          onClick={() => onSelectProduct(p.id)}
                        >
                          <span className="product-card-art">
                            <ProductArt
                              imageKey={p.imageKey}
                              imageUrl={p.imageUrl}
                              color={colors[0]}
                            />
                            {imageList(p.imageUrl)[1] && (
                              <img
                                className="product-photo photo-back"
                                src={imageList(p.imageUrl)[1]}
                                alt=""
                                loading="lazy"
                                onError={(e) => e.currentTarget.remove()}
                              />
                            )}
                            {out && <span className="sold-out">Sold out</span>}
                          </span>
                          <span className="product-card-name">{p.name}</span>
                          {ratings[p.id] && (
                            <span className="card-rating">
                              <Stars value={ratings[p.id].average} />
                              {ratings[p.id].average.toFixed(1)} ({ratings[p.id].count})
                            </span>
                          )}
                          <span className="product-card-foot">
                            <strong>{money(p.price)}</strong>
                            <span className="dots" aria-hidden="true">
                              {colors.map((c) => (
                                <i key={c} style={{ background: colorHex(c) }} />
                              ))}
                            </span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
