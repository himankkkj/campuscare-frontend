import { SkeletonSweepBlock } from '@/components/skeleton-sweep'
import { cn } from '@/lib/utils'

// A placeholder block. Inside a <SkeletonSweep> it joins that group's sweep of light;
// on its own it is a plain, still block.
export function Skeleton({ className, ...props }) {
  return <SkeletonSweepBlock className={cn('h-auto rounded-sm', className)} data-slot="skeleton" {...props} />
}
