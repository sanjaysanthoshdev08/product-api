import { useCallback, useEffect, useMemo, useState } from "react";
import { ApiError, fetchAllOrders, setOrderStatus } from "./api";
import type { AuthResponse, Order } from "./api";
import { money } from "./fashion";
import "./bag.css";
import "./adminorders.css";

const STATUSES = ["PLACED", "SHIPPED", "DELIVERED", "CANCELLED"];

interface Props {
  session: AuthResponse;
  onBack: () => void;
  onLogout: () => void;
}

function when(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString();
}

// Admin page: every customer's orders, with a way to move them along.
export default function AdminOrdersPage({ session, onBack, onLogout }: Props) {
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState("ALL");
  const [query, setQuery] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const fail = useCallback(
    (err: unknown, fallback: string) => {
      if (err instanceof ApiError && err.status === 401) return onLogout();
      return setError(
        err instanceof ApiError
          ? err.message
          : err instanceof TypeError
            ? "Cannot reach the API. Is the backend running on port 8081?"
            : fallback,
      );
    },
    [onLogout],
  );

  const load = useCallback(() => {
    const controller = new AbortController();
    setError(null);
    fetchAllOrders(session.token, controller.signal)
      .then(setOrders)
      .catch((err: unknown) => {
        if (!controller.signal.aborted) fail(err, "Could not load orders.");
      });
    return () => controller.abort();
  }, [session.token, fail]);

  useEffect(() => load(), [load]);

  const counts = useMemo(() => {
    const c: Record<string, number> = { ALL: 0 };
    STATUSES.forEach((s) => (c[s] = 0));
    for (const o of orders ?? []) {
      c.ALL += 1;
      c[o.status] = (c[o.status] ?? 0) + 1;
    }
    return c;
  }, [orders]);

  const revenue = useMemo(
    () =>
      (orders ?? [])
        .filter((o) => o.status !== "CANCELLED")
        .reduce((s, o) => s + Number(o.total), 0),
    [orders],
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (orders ?? []).filter((o) => {
      if (filter !== "ALL" && o.status !== filter) return false;
      if (!q) return true;
      return (
        String(o.id) === q.replace("#", "") ||
        o.username.toLowerCase().includes(q) ||
        o.fullName.toLowerCase().includes(q) ||
        o.phone.includes(q)
      );
    });
  }, [orders, filter, query]);

  async function change(o: Order, status: string) {
    if (status === o.status || busyId !== null) return;
    if (
      status === "CANCELLED" &&
      !window.confirm(`Cancel order #${o.id}? The items go back into stock and it cannot be changed again.`)
    ) {
      return;
    }
    setBusyId(o.id);
    setError(null);
    setNotice(null);
    try {
      const updated = await setOrderStatus(session.token, o.id, status);
      setOrders((old) => (old ?? []).map((x) => (x.id === updated.id ? updated : x)));
      setNotice(`Order #${o.id} is now ${updated.status.toLowerCase()}.`);
    } catch (err) {
      fail(err, "Could not change the order.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="shop bag-page admin-orders">
      <div className="layout">
        <header className="topbar">
          <h1>Orders</h1>
          <div className="user">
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

        <main className="card bag-orders">
          <div className="ao-stats">
            <div>
              <span>Orders</span>
              <strong>{counts.ALL}</strong>
            </div>
            <div>
              <span>To ship</span>
              <strong>{counts.PLACED}</strong>
            </div>
            <div>
              <span>Sales (not cancelled)</span>
              <strong>{money(revenue)}</strong>
            </div>
          </div>

          <div className="ao-bar">
            <div className="bag-tabs" role="group" aria-label="Status">
              {["ALL", ...STATUSES].map((s) => (
                <button
                  key={s}
                  type="button"
                  className={filter === s ? "bag-tab on" : "bag-tab"}
                  aria-pressed={filter === s}
                  onClick={() => setFilter(s)}
                >
                  {s === "ALL" ? "All" : s.charAt(0) + s.slice(1).toLowerCase()} ({counts[s] ?? 0})
                </button>
              ))}
            </div>
            <input
              type="search"
              className="ao-search"
              placeholder="Search order #, name, phone…"
              aria-label="Search orders"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <button type="button" className="bag-tab" onClick={load}>
              Refresh
            </button>
          </div>

          {error && (
            <p className="state error" role="alert">
              {error}
            </p>
          )}
          {notice && (
            <p className="ao-notice" role="status">
              {notice}
            </p>
          )}

          {orders === null && !error ? (
            <p className="state">Loading orders…</p>
          ) : visible.length === 0 ? (
            <p className="state">{orders?.length ? "No orders match." : "No orders yet."}</p>
          ) : (
            <ul className="bag-order-list">
              {visible.map((o) => (
                <li key={o.id}>
                  <div className="bag-order-head">
                    <strong>Order #{o.id}</strong>
                    <span className={`bag-status st-${o.status.toLowerCase()}`}>{o.status}</span>
                    <span>{when(o.createdAt)}</span>
                    <span>
                      by <strong>{o.username}</strong>
                    </span>
                    <strong className="ao-total">{money(o.total)}</strong>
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
                    Deliver to {o.fullName} · {o.phone} · {o.address}, {o.city} {o.postcode}
                  </p>
                  <label className="ao-status">
                    Status
                    <select
                      value={o.status}
                      disabled={busyId !== null || o.status === "CANCELLED"}
                      onChange={(e) => change(o, e.target.value)}
                      aria-label={`Status of order ${o.id}`}
                    >
                      {STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s.charAt(0) + s.slice(1).toLowerCase()}
                        </option>
                      ))}
                    </select>
                    {o.status === "CANCELLED" && <small>Cancelled orders cannot be changed.</small>}
                  </label>
                </li>
              ))}
            </ul>
          )}
        </main>
      </div>
    </div>
  );
}
