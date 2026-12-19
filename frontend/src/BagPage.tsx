import { useEffect, useMemo, useState } from "react";
import { ApiError, fetchMyOrders, fetchProducts, placeOrder } from "./api";
import type { AuthResponse, Order, Product } from "./api";
import { MAX_PER_LINE, sameLine } from "./bag";
import type { BagItem } from "./bag";
import { imageList, money } from "./fashion";
import ProductArt from "./ProductArt";
import "./bag.css";

interface Props {
  session: AuthResponse;
  items: BagItem[];
  onChange: (items: BagItem[]) => void;
  onBack: () => void;
  onHome: () => void;
  onSelectProduct: (id: number) => void;
  onLogout: () => void;
}

type Tab = "bag" | "orders";
type Step = "bag" | "checkout" | "done";

const EMPTY_FORM = { fullName: "", phone: "", address: "", city: "", postcode: "" };

function when(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString();
}

export default function BagPage({
  session,
  items,
  onChange,
  onBack,
  onHome,
  onSelectProduct,
  onLogout,
}: Props) {
  const [tab, setTab] = useState<Tab>("bag");
  const [step, setStep] = useState<Step>("bag");
  const [products, setProducts] = useState<Product[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [placed, setPlaced] = useState<Order | null>(null);
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [ordersError, setOrdersError] = useState<string | null>(null);

  // Current price, stock and photo for what is in the bag
  useEffect(() => {
    const controller = new AbortController();
    setLoadError(null);
    (async () => {
      const all: Product[] = [];
      for (let page = 0; ; page++) {
        const r = await fetchProducts(session.token, page, 100, controller.signal);
        all.push(...r.content);
        if (r.last || r.content.length === 0) break;
      }
      setProducts(all);
    })().catch((err: unknown) => {
      if (controller.signal.aborted) return;
      if (err instanceof ApiError && err.status === 401) return onLogout();
      setLoadError(
        err instanceof TypeError ? "Cannot reach the API. Is the backend running on port 8081?" : "Could not load your bag.",
      );
    });
    return () => controller.abort();
  }, [session.token, onLogout]);

  useEffect(() => {
    if (tab !== "orders") return;
    const controller = new AbortController();
    setOrdersError(null);
    fetchMyOrders(session.token, controller.signal)
      .then(setOrders)
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        if (err instanceof ApiError && err.status === 401) return onLogout();
        setOrdersError("Could not load your orders.");
      });
    return () => controller.abort();
  }, [tab, session.token, onLogout, placed]);

  const byId = useMemo(() => new Map((products ?? []).map((p) => [p.id, p])), [products]);

  // Lines whose product still exists
  const lines = items
    .map((item) => ({ item, product: byId.get(item.productId) }))
    .filter((l): l is { item: BagItem; product: Product } => l.product !== undefined);
  const missing = products !== null ? items.length - lines.length : 0;

  const total = lines.reduce((s, l) => s + Number(l.product.price) * l.item.quantity, 0);
  const count = lines.reduce((n, l) => n + l.item.quantity, 0);
  const problem = lines.find((l) => l.product.quantity < l.item.quantity);

  function setQty(item: BagItem, quantity: number) {
    onChange(
      items.map((i) => (sameLine(i, item) ? { ...i, quantity } : i)).filter((i) => i.quantity > 0),
    );
  }

  function removeLine(item: BagItem) {
    onChange(items.filter((i) => !sameLine(i, item)));
  }

  function dropMissing() {
    onChange(items.filter((i) => byId.has(i.productId)));
  }

  function field(name: keyof typeof EMPTY_FORM, label: string, autoComplete: string, wide = false) {
    return (
      <label className={wide ? "bag-field wide" : "bag-field"}>
        {label}
        <input
          value={form[name]}
          autoComplete={autoComplete}
          maxLength={name === "address" ? 300 : 100}
          onChange={(e) => setForm((f) => ({ ...f, [name]: e.target.value }))}
        />
      </label>
    );
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    const missingField = (Object.keys(form) as (keyof typeof form)[]).find((k) => !form[k].trim());
    if (missingField) {
      setFormError("Please fill in every field.");
      return;
    }
    setBusy(true);
    setFormError(null);
    try {
      const order = await placeOrder(session.token, {
        items: lines.map((l) => ({
          productId: l.item.productId,
          quantity: l.item.quantity,
          size: l.item.size,
          color: l.item.color,
        })),
        ...form,
      });
      setPlaced(order);
      onChange([]);
      setStep("done");
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return onLogout();
      setFormError(
        err instanceof ApiError
          ? err.message
          : "Could not reach the server. Is the backend running?",
      );
      // stock may have changed: refresh the numbers
      fetchProducts(session.token, 0, 100).then((r) => setProducts(r.content)).catch(() => {});
      setStep("bag");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="shop bag-page">
      <div className="layout">
        <header className="topbar">
          <h1>{tab === "orders" ? "My orders" : step === "done" ? "Order placed" : "Your bag"}</h1>
          <div className="user">
            <span>
              {session.username} <small>({session.role})</small>
            </span>
            <button className="secondary" onClick={onLogout}>
              Log out
            </button>
          </div>
        </header>

        <div className="bag-top">
          <button className="secondary" onClick={onBack}>
            ← Continue shopping
          </button>
          <div className="bag-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={tab === "bag"}
              className={tab === "bag" ? "bag-tab on" : "bag-tab"}
              onClick={() => setTab("bag")}
            >
              Bag ({items.reduce((n, i) => n + i.quantity, 0)})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "orders"}
              className={tab === "orders" ? "bag-tab on" : "bag-tab"}
              onClick={() => setTab("orders")}
            >
              My orders
            </button>
          </div>
        </div>

        {tab === "orders" ? (
          <main className="card bag-orders">
            <h2>My orders</h2>
            {ordersError ? (
              <p className="state error" role="alert">
                {ordersError}
              </p>
            ) : orders === null ? (
              <p className="state">Loading orders…</p>
            ) : orders.length === 0 ? (
              <p className="state">You have not placed any orders yet.</p>
            ) : (
              <ul className="bag-order-list">
                {orders.map((o) => (
                  <li key={o.id}>
                    <div className="bag-order-head">
                      <strong>Order #{o.id}</strong>
                      <span className="bag-status">{o.status}</span>
                      <span>{when(o.createdAt)}</span>
                      <strong>{money(o.total)}</strong>
                    </div>
                    <ul className="bag-order-items">
                      {o.items.map((i, n) => (
                        <li key={n}>
                          {i.quantity} × {i.productName}
                          {(i.size || i.color) && (
                            <span> ({[i.color, i.size].filter(Boolean).join(", ")})</span>
                          )}{" "}
                          — {money(i.unitPrice * i.quantity)}
                        </li>
                      ))}
                    </ul>
                    <p className="bag-order-to">
                      Deliver to {o.fullName}, {o.address}, {o.city} {o.postcode}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </main>
        ) : step === "done" && placed ? (
          <main className="card bag-done">
            <h2>Thank you, {placed.fullName}!</h2>
            <p>
              Your order <strong>#{placed.id}</strong> for <strong>{money(placed.total)}</strong> has
              been placed. We will deliver it to {placed.address}, {placed.city} {placed.postcode}.
            </p>
            <div className="bag-actions">
              <button className="bag-btn" onClick={() => setTab("orders")}>
                View my orders
              </button>
              <button className="bag-btn ghost" onClick={onBack}>
                Continue shopping
              </button>
            </div>
          </main>
        ) : loadError ? (
          <main className="card">
            <p className="state error" role="alert">
              {loadError}
            </p>
          </main>
        ) : products === null ? (
          <main className="card">
            <p className="state">Loading your bag…</p>
          </main>
        ) : lines.length === 0 ? (
          <main className="card bag-empty">
            <h2>Your bag is empty</h2>
            <p>Add something from the shop and it will show up here.</p>
            <div className="bag-actions">
              <button className="bag-btn" onClick={onBack}>
                Browse products
              </button>
              <button className="bag-btn ghost" onClick={onHome}>
                Home
              </button>
            </div>
          </main>
        ) : (
          <div className="bag-grid">
            <section className="card bag-lines" aria-label="Items in your bag">
              {missing > 0 && (
                <p className="bag-warn" role="alert">
                  {missing} item{missing === 1 ? " is" : "s are"} no longer sold.{" "}
                  <button type="button" className="bag-link" onClick={dropMissing}>
                    Remove {missing === 1 ? "it" : "them"}
                  </button>
                </p>
              )}
              <ul>
                {lines.map(({ item, product }) => {
                  const max = Math.min(MAX_PER_LINE, Math.max(product.quantity, 0));
                  const short = product.quantity < item.quantity;
                  return (
                    <li key={`${item.productId}|${item.size}|${item.color}`} className="bag-line">
                      <button
                        type="button"
                        className="bag-thumb"
                        onClick={() => onSelectProduct(product.id)}
                        aria-label={`Open ${product.name}`}
                      >
                        <ProductArt
                          imageKey={product.imageKey}
                          imageUrl={imageList(product.imageUrl)[0] ?? null}
                          color={item.color ?? undefined}
                        />
                      </button>
                      <div className="bag-info">
                        <strong>{product.name}</strong>
                        <span className="bag-meta">
                          {[item.color, item.size && `Size ${item.size}`].filter(Boolean).join(" · ") ||
                            "—"}
                        </span>
                        <span className="bag-meta">{money(product.price)} each</span>
                        {short && (
                          <span className="bag-warn-inline">
                            {product.quantity <= 0 ? "Sold out" : `Only ${product.quantity} left`}
                          </span>
                        )}
                        <button type="button" className="bag-link" onClick={() => removeLine(item)}>
                          Remove
                        </button>
                      </div>
                      <div className="bag-qty" aria-label="Quantity">
                        <button
                          type="button"
                          className="bag-step"
                          aria-label="Fewer"
                          onClick={() => setQty(item, item.quantity - 1)}
                        >
                          −
                        </button>
                        <span aria-live="polite">{item.quantity}</span>
                        <button
                          type="button"
                          className="bag-step"
                          aria-label="More"
                          disabled={item.quantity >= max}
                          onClick={() => setQty(item, item.quantity + 1)}
                        >
                          +
                        </button>
                      </div>
                      <strong className="bag-line-total">
                        {money(Number(product.price) * item.quantity)}
                      </strong>
                    </li>
                  );
                })}
              </ul>
            </section>

            <aside className="card bag-summary">
              <h2>Summary</h2>
              <dl>
                <div>
                  <dt>Items ({count})</dt>
                  <dd>{money(total)}</dd>
                </div>
                <div>
                  <dt>Delivery</dt>
                  <dd>Free</dd>
                </div>
                <div className="bag-total">
                  <dt>Total</dt>
                  <dd>{money(total)}</dd>
                </div>
              </dl>

              {formError && (
                <p className="bag-warn" role="alert">
                  {formError}
                </p>
              )}
              {problem && (
                <p className="bag-warn" role="alert">
                  {problem.product.quantity <= 0
                    ? `${problem.product.name} is sold out.`
                    : `Only ${problem.product.quantity} of ${problem.product.name} left.`}{" "}
                  Change the quantity or remove it to check out.
                </p>
              )}

              {step === "checkout" ? (
                <form className="bag-form" onSubmit={submit}>
                  <h3>Delivery details</h3>
                  {field("fullName", "Full name", "name", true)}
                  {field("phone", "Phone", "tel")}
                  {field("postcode", "Postcode", "postal-code")}
                  {field("address", "Address", "street-address", true)}
                  {field("city", "City", "address-level2", true)}
                  <p className="bag-note">Pay on delivery. No card details needed.</p>
                  <button className="bag-btn" type="submit" disabled={busy || !!problem || missing > 0}>
                    {busy ? "Placing order…" : `Place order · ${money(total)}`}
                  </button>
                  <button type="button" className="bag-btn ghost" onClick={() => setStep("bag")}>
                    Back to bag
                  </button>
                </form>
              ) : (
                <button
                  className="bag-btn"
                  disabled={!!problem || missing > 0}
                  onClick={() => {
                    setFormError(null);
                    setStep("checkout");
                  }}
                >
                  Checkout
                </button>
              )}
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}
