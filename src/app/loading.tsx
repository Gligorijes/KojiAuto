export default function Loading() {
  return (
    <div className="min-h-screen">
      <div className="h-16 border-b border-line/70 bg-paper/90" />
      <main id="sadrzaj" className="mx-auto max-w-6xl animate-pulse px-5 py-10 sm:px-8">
        <div className="h-3 w-40 rounded-full bg-sand" />
        <div className="mt-4 h-10 w-2/3 max-w-xl rounded-2xl bg-sand" />
        <div className="mt-3 h-4 w-full max-w-2xl rounded-full bg-sand/70" />
        <div className="mt-8 h-56 rounded-[28px] border border-line bg-surface" />
        <div className="mt-6 space-y-4">
          <div className="h-48 rounded-[28px] border border-line bg-surface" />
          <div className="h-48 rounded-[28px] border border-line bg-surface" />
        </div>
        <p className="mt-6 text-center text-sm text-muted" role="status">
          Učitavanje sadržaja…
        </p>
      </main>
    </div>
  );
}
