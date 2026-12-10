// How each issue status looks wherever it appears (feed chips, later the admin queue).
export const STATUS = {
  open: { label: 'Open', dot: 'bg-info' },
  assigned: { label: 'Assigned', dot: 'bg-foreground/60' },
  in_progress: { label: 'In progress', dot: 'bg-success' },
  reopened: { label: 'Reopened', dot: 'bg-warning' },
  fixed: { label: 'Fixed', dot: 'bg-success' },
  closed: { label: 'Closed', dot: 'bg-muted-foreground' },
}

// One stable colour per category, used for sidebar dots and feed chips.
const TONES = ['bg-amber-500', 'bg-sky-500', 'bg-emerald-500', 'bg-violet-500', 'bg-rose-500', 'bg-orange-500', 'bg-teal-500']
export const categoryTone = (id) => TONES[(id - 1) % TONES.length]
