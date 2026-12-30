import Skeleton from "../components/ui/Skeleton";

export default function Loading() {
  return (
    <main
      aria-busy="true"
      aria-label="Loading page"
      className="mx-auto w-full max-w-[1120px] px-4 py-8 pb-12 sm:px-6 sm:py-10"
    >
      <div className="rounded-2xl border border-white/[0.08] bg-[#121215]/92 shadow-[0_12px_36px_-12px_rgba(0,0,0,0.65)]">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] bg-amber-400/[0.03] px-5 py-3 sm:px-8">
          <div className="flex items-center gap-2.5">
            <Skeleton className="h-5 w-24 rounded-full" />
            <Skeleton className="h-4 w-72 max-w-[60vw]" />
          </div>
          <Skeleton className="h-4 w-32" />
        </div>

        <section className="grid gap-8 border-b border-white/[0.08] p-5 sm:p-8 lg:grid-cols-[minmax(0,1.35fr)_minmax(280px,0.9fr)] lg:gap-10">
          <div className="flex flex-col justify-between">
            <div>
              <Skeleton className="h-4 w-48" />
              <Skeleton className="mt-4 h-12 w-full max-w-[420px]" />
              <Skeleton className="mt-2 h-12 w-4/5 max-w-[340px]" />
              <Skeleton className="mt-5 h-5 w-full max-w-[440px]" />
            </div>
            <div className="mt-8 flex flex-wrap gap-3">
              <Skeleton className="h-10 w-36 rounded-xl" />
              <Skeleton className="h-10 w-36 rounded-xl" />
            </div>
          </div>

          <div className="border-t border-white/[0.08] pt-6 lg:border-t-0 lg:pt-0">
            <Skeleton className="h-6 w-44" />
            <Skeleton className="mt-4 aspect-[16/9] w-full rounded-xl" />
            <div className="mt-4 divide-y divide-white/[0.08]">
              {Array.from({ length: 5 }).map((_, index) => (
                <div
                  key={index}
                  className="flex items-center justify-between gap-4 py-2.5"
                >
                  <Skeleton className="h-4 w-36" />
                  <Skeleton className="h-4 w-24" />
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="border-b border-white/[0.08] p-5 sm:p-8">
          <Skeleton className="h-6 w-28" />
          <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-3">
            {Array.from({ length: 3 }).map((_, colIndex) => (
              <div key={colIndex}>
                <Skeleton className="h-4 w-20" />
                <div className="mt-3 divide-y divide-white/[0.08] border-t border-white/[0.08]">
                  {Array.from({ length: 4 }).map((_, rowIndex) => (
                    <div key={rowIndex} className="py-3">
                      <Skeleton className="h-4 w-32" />
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="p-5 sm:p-8">
          <Skeleton className="h-6 w-32" />
          <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-3">
            {Array.from({ length: 3 }).map((_, index) => (
              <div key={index} className="space-y-2">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-3.5 w-full" />
                <Skeleton className="h-3.5 w-5/6" />
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
