// Five stars: shows a rating, e.g. 3.6 fills three and a bit.
export default function Stars({ value, label }: { value: number; label?: string }) {
  const pct = Math.max(0, Math.min(5, value)) * 20;
  return (
    <span className="stars" role="img" aria-label={label ?? `${value.toFixed(1)} out of 5 stars`}>
      <span className="stars-back" aria-hidden="true">
        ★★★★★
      </span>
      <span className="stars-front" aria-hidden="true" style={{ width: `${pct}%` }}>
        ★★★★★
      </span>
    </span>
  );
}
