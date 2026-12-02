function Bar({ className }: { className: string }) {
  return <div className={`animate-pulse rounded-md bg-white/[0.06] ${className}`} />;
}

export default function BlogLoading() {
  return (
    <div className="min-h-screen bg-[#250000]">
      <div className="mx-auto max-w-7xl px-4 pb-24 pt-32 md:px-8 md:pt-36" aria-busy aria-label="Loading articles">
        <Bar className="mb-4 h-3 w-40" />
        <Bar className="mb-4 h-14 w-80 md:h-20" />
        <Bar className="mb-16 h-5 w-full max-w-xl" />
        <div className="mb-16 grid overflow-hidden rounded-3xl border border-white/[0.06] md:grid-cols-[1.15fr_1fr]">
          <Bar className="aspect-[16/9] rounded-none md:min-h-[360px]" />
          <div className="space-y-4 p-8 md:p-10">
            <Bar className="h-3 w-48" />
            <Bar className="h-8 w-full" />
            <Bar className="h-8 w-3/4" />
            <Bar className="h-4 w-full" />
            <Bar className="h-4 w-5/6" />
          </div>
        </div>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="overflow-hidden rounded-2xl border border-white/[0.06]">
              <Bar className="aspect-[16/9] rounded-none" />
              <div className="space-y-3 p-6">
                <Bar className="h-3 w-32" />
                <Bar className="h-5 w-full" />
                <Bar className="h-4 w-4/5" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
