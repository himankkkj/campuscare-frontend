// How each issue status looks wherever it appears (feed chips, later the admin queue).
export const STATUS = {
  open: { label: 'Open', dot: 'bg-info' },
  assigned: { label: 'Assigned', dot: 'bg-foreground/60' },
  in_progress: { label: 'In progress', dot: 'bg-success' },
  reopened: { label: 'Reopened', dot: 'bg-warning' },
  fixed: { label: 'Fixed', dot: 'bg-success' },
  closed: { label: 'Closed', dot: 'bg-muted-foreground' },
}

// Category dot colours (sidebar, feed chips). Admins pick one per category; a category without
// one keeps the colour it always had, picked by its id. The names match the database check.
export const CATEGORY_COLORS = {
  amber: 'bg-amber-500',
  sky: 'bg-sky-500',
  emerald: 'bg-emerald-500',
  violet: 'bg-violet-500',
  rose: 'bg-rose-500',
  orange: 'bg-orange-500',
  teal: 'bg-teal-500',
  lime: 'bg-lime-500',
  pink: 'bg-pink-500',
  indigo: 'bg-indigo-500',
}
const BY_ID = ['amber', 'sky', 'emerald', 'violet', 'rose', 'orange', 'teal']
export const categoryColor = (id, color) => color ?? BY_ID[(id - 1) % BY_ID.length]
export const categoryTone = (id, color) => CATEGORY_COLORS[categoryColor(id, color)]
