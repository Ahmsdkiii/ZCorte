import Link from "next/link";

export default function NotFound() {
  return (
    <main
      id="main"
      className="flex min-h-[75vh] w-full flex-1 items-center justify-center bg-surface px-gutter py-20 text-ink"
    >
      <div className="w-full max-w-2xl border border-line bg-surface-raised p-8 md:p-14">
        <p className="eyebrow text-muted">ZCORTÉ / 404 NOT FOUND</p>
        <h1 className="mt-4 font-display text-[clamp(36px,5vw,64px)] leading-[0.95] font-bold tracking-[-0.04em] uppercase">
          ROUTE OUTSIDE
          <br />
          <span className="text-muted">THE SYSTEM.</span>
        </h1>
        <p className="mt-5 max-w-lg text-sm leading-relaxed text-muted">
          The page or archive you requested is unavailable or has moved. Return to the ZCorté
          catalog to continue exploring active releases.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            href="/shop"
            className="inline-flex min-h-12 items-center justify-center bg-button px-7 text-[11px] font-semibold tracking-[0.08em] text-button-text uppercase transition-colors hover:bg-button-hover"
          >
            BROWSE CATALOG
          </Link>
          <Link
            href="/"
            className="inline-flex min-h-12 items-center justify-center border border-line px-7 text-[11px] font-semibold tracking-[0.08em] text-ink uppercase transition-colors hover:border-ink"
          >
            BACK TO HOME
          </Link>
        </div>
      </div>
    </main>
  );
}
