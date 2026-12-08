// Grey placeholder blocks in the shape of the content that is loading (no shimmer).
// They appear only after 200ms, so a fast load never flashes them.
// <Skeleton lines={3} /> for text, <Skeleton height={180} /> for one block (a card).
export default function Skeleton({ lines = 3, height }) {
  if (height) return <div className="skeleton" style={{ height }} aria-hidden="true" />;
  return (
    <div className="skeleton-lines" aria-hidden="true">
      {Array.from({ length: lines }, (_, index) => (
        <div key={index} className="skeleton skeleton-line" />
      ))}
    </div>
  );
}
