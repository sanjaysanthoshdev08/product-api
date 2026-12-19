import { useCallback, useEffect, useMemo, useState } from "react";
import { ApiError, deleteReview, fetchReviews, saveReview } from "./api";
import type { AuthResponse, Review } from "./api";
import Stars from "./Stars";
import "./reviews.css";

interface Props {
  session: AuthResponse;
  productId: number;
  onLogout: () => void;
}

function when(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString();
}

const WORDS = ["", "Poor", "Fair", "Good", "Very good", "Excellent"];

// Ratings and reviews of one product, with a form to write your own.
export default function Reviews({ session, productId, onLogout }: Props) {
  const [reviews, setReviews] = useState<Review[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const mine = reviews?.find((r) => r.username === session.username) ?? null;

  const fail = useCallback(
    (err: unknown, fallback: string, show: (m: string) => void) => {
      if (err instanceof ApiError && err.status === 401) return onLogout();
      show(
        err instanceof ApiError
          ? err.message
          : err instanceof TypeError
            ? "Cannot reach the API. Is the backend running on port 8081?"
            : fallback,
      );
    },
    [onLogout],
  );

  useEffect(() => {
    const controller = new AbortController();
    setReviews(null);
    setError(null);
    fetchReviews(session.token, productId, controller.signal)
      .then(setReviews)
      .catch((err: unknown) => {
        if (!controller.signal.aborted) fail(err, "Could not load reviews.", setError);
      });
    return () => controller.abort();
  }, [session.token, productId, fail]);

  // Start the form from the user's existing review, if any
  useEffect(() => {
    setRating(mine?.rating ?? 0);
    setComment(mine?.comment ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mine?.id]);

  const stats = useMemo(() => {
    const list = reviews ?? [];
    const counts = [0, 0, 0, 0, 0, 0];
    list.forEach((r) => (counts[r.rating] += 1));
    const avg = list.length ? list.reduce((s, r) => s + r.rating, 0) / list.length : 0;
    return { counts, avg, total: list.length };
  }, [reviews]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (rating < 1) {
      setFormError("Choose 1 to 5 stars.");
      return;
    }
    setBusy(true);
    setFormError(null);
    setNotice(null);
    try {
      const saved = await saveReview(session.token, productId, rating, comment);
      setReviews((old) => [saved, ...(old ?? []).filter((r) => r.id !== saved.id && r.username !== saved.username)]);
      setNotice(mine ? "Your review was updated." : "Thank you for your review!");
    } catch (err) {
      fail(err, "Could not save your review.", setFormError);
    } finally {
      setBusy(false);
    }
  }

  async function remove(r: Review) {
    if (!window.confirm("Delete this review?")) return;
    setNotice(null);
    try {
      await deleteReview(session.token, r.id);
      setReviews((old) => (old ?? []).filter((x) => x.id !== r.id));
      if (r.username === session.username) {
        setRating(0);
        setComment("");
      }
    } catch (err) {
      fail(err, "Could not delete the review.", setError);
    }
  }

  return (
    <section className="rv card" aria-label="Customer reviews">
      <h2>Customer reviews</h2>

      {error ? (
        <p className="state error" role="alert">
          {error}
        </p>
      ) : reviews === null ? (
        <p className="state">Loading reviews…</p>
      ) : (
        <>
          <div className="rv-top">
            <div className="rv-avg">
              <strong>{stats.total ? stats.avg.toFixed(1) : "–"}</strong>
              <Stars value={stats.avg} />
              <span>
                {stats.total} review{stats.total === 1 ? "" : "s"}
              </span>
            </div>
            <ul className="rv-bars" aria-label="Rating breakdown">
              {[5, 4, 3, 2, 1].map((n) => (
                <li key={n}>
                  <span>{n}★</span>
                  <span className="rv-bar">
                    <i style={{ width: `${stats.total ? (stats.counts[n] / stats.total) * 100 : 0}%` }} />
                  </span>
                  <span>{stats.counts[n]}</span>
                </li>
              ))}
            </ul>
          </div>

          <form className="rv-form" onSubmit={submit}>
            <h3>{mine ? "Your review" : "Write a review"}</h3>
            <div className="rv-pick" role="radiogroup" aria-label="Your rating">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={rating === n}
                  aria-label={`${n} star${n === 1 ? "" : "s"}`}
                  className={n <= rating ? "rv-star on" : "rv-star"}
                  onClick={() => setRating(n)}
                >
                  ★
                </button>
              ))}
              <span className="rv-word">{WORDS[rating]}</span>
            </div>
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={3}
              maxLength={1000}
              placeholder="What did you like or dislike? (optional)"
              aria-label="Your comment"
            />
            <div className="rv-actions">
              <button type="submit" className="rv-btn" disabled={busy}>
                {busy ? "Saving…" : mine ? "Update review" : "Post review"}
              </button>
              {formError && (
                <span className="rv-err" role="alert">
                  {formError}
                </span>
              )}
              {notice && <span className="rv-ok">{notice}</span>}
            </div>
          </form>

          {reviews.length === 0 ? (
            <p className="state">No reviews yet. Be the first to review this product.</p>
          ) : (
            <ul className="rv-list">
              {reviews.map((r) => (
                <li key={r.id}>
                  <div className="rv-head">
                    <Stars value={r.rating} />
                    <strong>{r.username}</strong>
                    {r.verified && <span className="rv-badge">Verified buyer</span>}
                    <span className="rv-date">{when(r.createdAt)}</span>
                    {(r.username === session.username || session.role === "ADMIN") && (
                      <button type="button" className="rv-link" onClick={() => remove(r)}>
                        Delete
                      </button>
                    )}
                  </div>
                  {r.comment && <p>{r.comment}</p>}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
