import { Link } from 'react-router'
import { Button } from '@/components/ui/button'

// Placeholder until the priority queue (Step 4). Reachable only by admins.
export function AdminPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-lg flex-col gap-4 px-4 py-10">
      <h1 className="font-semibold text-xl">Admin dashboard</h1>
      <p className="text-muted-foreground">The priority queue arrives in Step 4.</p>
      <Button render={<Link to="/" />} variant="outline" className="self-start">Back</Button>
    </main>
  )
}
