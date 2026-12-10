import { ConstructionIcon } from 'lucide-react'
import { PageHeader } from './PageHeader'

// Placeholder for pages not built yet; each is replaced in its own step.
export function ComingSoon({ title, description }) {
  return (
    <section aria-label={title} className="flex min-h-0 flex-1 flex-col">
      <PageHeader title={title} />
      <div className="flex flex-1 flex-col items-center justify-center px-8 pb-10 text-center">
        <span className="flex size-10 items-center justify-center rounded-xl border bg-card text-muted-foreground shadow-xs/5">
          <ConstructionIcon className="size-5" aria-hidden="true" />
        </span>
        <p className="mt-3 font-medium">Coming soon</p>
        <p className="mt-1 max-w-64 text-pretty text-muted-foreground text-xs">{description}</p>
      </div>
    </section>
  )
}
