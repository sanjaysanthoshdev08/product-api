import { useEffect, useState } from "react";
import { ApiError, fetchProduct } from "./api";
import type { AuthResponse, Product } from "./api";
import {
  categoryLabel,
  colorHex,
  imageList,
  money,
  productRef,
  splitList,
} from "./fashion";
import ProductArt from "./ProductArt";
import Reviews from "./Reviews";
import type { BagAdd } from "./bag";

interface Props {
  session: AuthResponse;
  productId: number;
  bagCount: number;
  onAddToBag: (item: BagAdd) => void;
  onOpenBag?: () => void;
  onTryOn: (productId: number) => void;
  // My Outfit (optional so the page still works without it)
  inOutfit?: boolean;
  outfitFull?: boolean;
  onToggleOutfit?: () => void;
  onOpenOutfit?: () => void;
  onBack: () => void;
  onLogout: () => void;
}

export default function ProductDetailsPage({
  session,
  productId,
  bagCount,
  onAddToBag,
  onOpenBag,
  onTryOn,
  inOutfit = false,
  outfitFull = false,
  onToggleOutfit,
  onOpenOutfit,
  onBack,
  onLogout,
}: Props) {
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [color, setColor] = useState<string | null>(null);
  const [size, setSize] = useState<string | null>(null);
  const [added, setAdded] = useState(false);
  const [photoIdx, setPhotoIdx] = useState(0);
  const [failedPhotos, setFailedPhotos] = useState<string[]>([]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    fetchProduct(session.token, productId, controller.signal)
      .then((result) => {
        setProduct(result);
        setColor(splitList(result.colors)[0] ?? null);
        setSize(null);
        setPhotoIdx(0);
        setFailedPhotos([]);
        setLoading(false);
      })
      .catch((err: unknown) => {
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
              : "Failed to load product",
        );
        setLoading(false);
      });

    return () => controller.abort();
  }, [session.token, productId, reloadKey, onLogout]);

  const photos = imageList(product?.imageUrl).filter((u) => !failedPhotos.includes(u));
  const photoLabels = ["Front", "Back", "Detail", "Detail 2"];
  const shownPhoto = photos[Math.min(photoIdx, photos.length - 1)];
  const colors = splitList(product?.colors);
  const sizes = splitList(product?.sizes);
  const soldOut = (product?.quantity ?? 0) <= 0;
  const needsSize = sizes.length > 0 && size === null;

  function handleAdd() {
    if (needsSize || soldOut) return;
    if (!product) return;
    onAddToBag({ productId: product.id, size, color });
    setAdded(true);
    window.setTimeout(() => setAdded(false), 1800);
  }

  return (
    <div className="shop shop-detail">
      <div className="layout">
        <header className="topbar">
          <h1>Product details</h1>
          <div className="user">
            <span
              className="bag-pill"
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
          </div>
        </header>

        <div>
          <button className="secondary" onClick={onBack}>
            ← Back to products
          </button>
        </div>

        {loading ? (
          <main className="card">
            <p className="state">Loading product…</p>
          </main>
        ) : error ? (
          <main className="card">
            <div className="state error" role="alert">
              <p>{error}</p>
              <button onClick={() => setReloadKey((k) => k + 1)}>Retry</button>
            </div>
          </main>
        ) : product ? (
          <>
          <main className="detail-grid">
            <section className="detail-art">
              {shownPhoto ? (
                <img
                  className="product-photo"
                  src={shownPhoto}
                  alt={product.name}
                  onError={() => setFailedPhotos((f) => [...f, shownPhoto])}
                />
              ) : (
                <ProductArt imageKey={product.imageKey} color={color ?? undefined} />
              )}
              {photos.length > 1 && (
                <div className="photo-thumbs">
                  {photos.map((u, i) => (
                    <button
                      key={u}
                      type="button"
                      className={i === photoIdx ? "photo-thumb active" : "photo-thumb"}
                      onClick={() => setPhotoIdx(i)}
                      aria-label={photoLabels[i] ?? `Photo ${i + 1}`}
                      aria-pressed={i === photoIdx}
                    >
                      <img src={u} alt="" />
                      <span>{photoLabels[i] ?? `Photo ${i + 1}`}</span>
                    </button>
                  ))}
                </div>
              )}
            </section>

            <section className="detail-panel">
              {product.category && (
                <p className="detail-cat">{categoryLabel(product.category)}</p>
              )}
              <h2>{product.name}</h2>
              <p className="detail-price">
                <strong>{money(product.price)}</strong>
                <span className="detail-ref">{productRef(product)}</span>
              </p>
              {product.description && (
                <p className="detail-desc">{product.description}</p>
              )}

              {colors.length > 0 && (
                <div className="detail-group">
                  <h3>
                    Color{color ? <span className="picked"> · {color}</span> : null}
                  </h3>
                  <div className="swatches">
                    {colors.map((c) => (
                      <button
                        key={c}
                        type="button"
                        className={
                          color === c ? "shop-btn swatch active" : "shop-btn swatch"
                        }
                        onClick={() => setColor(c)}
                        aria-label={c}
                        aria-pressed={color === c}
                        title={c}
                      >
                        <i style={{ background: colorHex(c) }} />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {sizes.length > 0 && (
                <div className="detail-group">
                  <h3>Size</h3>
                  <div className="chips">
                    {sizes.map((s) => (
                      <button
                        key={s}
                        type="button"
                        className={size === s ? "shop-btn chip active" : "shop-btn chip"}
                        onClick={() => setSize(s)}
                        aria-pressed={size === s}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <p className={soldOut ? "stock out" : "stock in"}>
                {soldOut ? "Sold out" : `${product.quantity} in stock`}
              </p>

              <button
                type="button"
                className="shop-btn btn-yellow"
                onClick={handleAdd}
                disabled={soldOut}
              >
                {added ? "Added to bag ✓" : `Add to bag (${bagCount})`}
              </button>
              {product.imageKey && (
                <button
                  type="button"
                  className="shop-btn ghost"
                  onClick={() => onTryOn(product.id)}
                >
                  Try it on in the fitting room
                </button>
              )}
              {onToggleOutfit && (
                <button
                  type="button"
                  className="shop-btn ghost"
                  onClick={onToggleOutfit}
                  disabled={outfitFull && !inOutfit}
                >
                  {inOutfit
                    ? "Remove from my outfit"
                    : outfitFull
                      ? "Outfit is full (4 of 4)"
                      : "Add to my outfit"}
                </button>
              )}
              {inOutfit && onOpenOutfit && (
                <button type="button" className="shop-btn ghost" onClick={onOpenOutfit}>
                  View my outfit
                </button>
              )}
              {product.productUrl && (
                <a
                  className="shop-btn ghost view-link"
                  href={product.productUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  View Product
                </a>
              )}
              {needsSize && !soldOut && (
                <p className="detail-hint">Choose a size to add this to your bag.</p>
              )}
            </section>
          </main>
          <Reviews session={session} productId={product.id} onLogout={onLogout} />
          </>
        ) : null}
      </div>
    </div>
  );
}
