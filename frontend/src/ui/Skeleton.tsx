/** A block of shimmering lines for loading states. */
export function Skeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div aria-hidden="true" style={{ display: "grid", gap: 10, padding: 16 }}>
      {Array.from({ length: rows }, (_, index) => (
        <div
          key={index}
          className="skeleton"
          style={{ width: `${100 - (index % 3) * 12}%` }}
        />
      ))}
    </div>
  );
}
