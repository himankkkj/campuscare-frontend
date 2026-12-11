// First-day checklist for admins, on the priority queue: three things that get a campus ready.
// Each ticks itself: places once the Places page has been opened, colleagues once there is a second
// admin or an invite, stickers once a sheet has been printed. Gone when all are done or hidden.
// ponytail: "seen places" and "printed" are remembered per browser; move to the server if admins share devices.
import { CheckIcon, MapPinnedIcon, QrCodeIcon, UsersIcon, XIcon } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { useApi } from '@/lib/use-api'
import { cn } from '@/lib/utils'

const KEY = 'cc:setup'
const read = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY)) ?? {}
  } catch {
    return {}
  }
}
// Called by the Places page (places) and the sticker sheet's Print button (stickers).
export const markSetup = (step) => localStorage.setItem(KEY, JSON.stringify({ ...read(), [step]: true }))

export function SetupChecklist() {
  const [state, setState] = useState(read)
  const loaded = useApi(state.hidden ? null : '/admin/people').data
  const people = Array.isArray(loaded?.people) ? loaded : null // anything else: stay out of the way
  const colleagues = people && (people.people.filter((p) => p.role === 'admin').length > 1 || people.invites?.length > 0)

  const steps = [
    { id: 'places', done: state.places, icon: MapPinnedIcon, title: 'Check buildings and categories', hint: 'Make sure every spot students report from is listed.', to: '/admin/places', cta: 'Open places' },
    { id: 'colleagues', done: colleagues, icon: UsersIcon, title: 'Invite your colleagues', hint: 'Wardens, the estate office, department staff.', to: '/admin/people', cta: 'Invite admins' },
    { id: 'stickers', done: state.stickers, icon: QrCodeIcon, title: 'Print QR stickers', hint: "On Places, click a building's QR icon, then Print. One sticker per spot.", to: '/admin/places', cta: 'Open places' },
  ]
  const left = steps.filter((s) => !s.done).length
  if (state.hidden || !people || left === 0) return null

  return (
    <section aria-labelledby="setup-title" className="rounded-xl border bg-card p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="setup-title" className="font-semibold text-sm">
            Get CampusCare ready
          </h2>
          <p className="mt-0.5 text-muted-foreground text-xs">
            {3 - left} of 3 done. Each step ticks itself off once it's done.
          </p>
        </div>
        <Button
          size="icon-xs"
          variant="ghost"
          aria-label="Hide the setup checklist"
          onClick={() => {
            markSetup('hidden')
            setState(read())
          }}
        >
          <XIcon aria-hidden="true" />
        </Button>
      </div>
      <ol className="mt-3 grid gap-2 sm:grid-cols-3">
        {steps.map(({ id, done, icon: Icon, title, hint, to, cta }) => (
          <li key={id} className={cn('flex flex-col gap-2 rounded-lg border p-3', done && 'bg-muted/40')}>
            <div className="flex items-center gap-2">
              <span
                className={cn('flex size-6 shrink-0 items-center justify-center rounded-full', done ? 'bg-success text-white' : 'bg-muted text-muted-foreground')}
                aria-hidden="true"
              >
                {done ? <CheckIcon className="size-3.5" /> : <Icon className="size-3.5" />}
              </span>
              <span className={cn('font-medium text-sm', done && 'text-muted-foreground line-through')}>{title}</span>
              <span className="sr-only">{done ? '(done)' : '(to do)'}</span>
            </div>
            {!done && (
              <>
                <p className="text-muted-foreground text-xs">{hint}</p>
                <Button size="xs" variant="outline" className="self-start" render={<Link to={to} />}>
                  {cta}
                </Button>
              </>
            )}
          </li>
        ))}
      </ol>
    </section>
  )
}
