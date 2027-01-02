export default function AdminLoading() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading owner command center"
      className="mx-auto w-full max-w-7xl space-y-6 px-gutter py-10"
    >
      <div className="h-8 w-64 animate-pulse bg-surface-raised" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((slot) => (
          <div key={slot} className="h-28 animate-pulse border border-line bg-surface-raised" />
        ))}
      </div>
      <div className="h-96 animate-pulse border border-line bg-surface-raised" />
    </div>
  );
}
