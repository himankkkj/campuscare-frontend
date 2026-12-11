// The whole app's outline while CampusCare starts (first download, checking the sign-in):
// sidebar and feed in placeholder form, lit by one sweep, instead of a lone spinner.
import { SkeletonSweep } from '@/components/skeleton-sweep'
import { Skeleton } from '@/components/ui/skeleton'

const Post = () => (
  <div className="flex gap-3 px-4 py-3.5">
    <Skeleton className="size-10 shrink-0 rounded-full" />
    <div className="flex flex-1 flex-col gap-2 pt-1">
      <Skeleton className="h-4 w-40" />
      <Skeleton className="h-4 w-3/4" />
      <Skeleton className="aspect-[16/10] w-full max-w-xl rounded-2xl" />
    </div>
  </div>
)

export function AppSkeleton() {
  return (
    <SkeletonSweep aria-label="Loading CampusCare" className="flex h-dvh gap-2 overflow-hidden p-2">
      <div className="hidden w-60 shrink-0 flex-col gap-3 p-2 md:flex">
        <div className="flex items-center gap-2">
          <Skeleton className="size-8 rounded-lg" />
          <Skeleton className="h-4 w-24" />
        </div>
        <Skeleton className="h-9 rounded-full" />
        {[70, 55, 80, 60, 50].map((w) => (
          <Skeleton key={w} className="h-4" style={{ width: `${w}%` }} />
        ))}
        <div className="mt-auto flex items-center gap-2">
          <Skeleton className="size-8 rounded-full" />
          <Skeleton className="h-4 w-28" />
        </div>
      </div>
      <div className="flex min-w-0 flex-1 flex-col rounded-2xl border bg-card">
        <div className="flex h-12 items-center border-b px-4">
          <Skeleton className="h-4 w-32" />
        </div>
        <div className="mx-auto flex w-full max-w-2xl flex-col gap-2 pt-6">
          <div className="flex flex-col gap-2 px-4 pb-3">
            <Skeleton className="h-6 w-36" />
            <Skeleton className="h-4 w-64" />
          </div>
          <div className="divide-y">
            <Post />
            <Post />
          </div>
        </div>
      </div>
    </SkeletonSweep>
  )
}
