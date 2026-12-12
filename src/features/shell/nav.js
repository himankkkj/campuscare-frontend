import { ChartColumnIcon, ClipboardListIcon, HouseIcon, ListOrderedIcon, MapPinnedIcon, UsersIcon } from 'lucide-react'

// One list drives the sidebar (desktop + drawer) and the bottom tab bar (phones).
export const NAV = [
  { to: '/', label: 'All issues', short: 'Feed', icon: HouseIcon, end: true },
  { to: '/my-issues', label: 'My issues', short: 'My issues', icon: ClipboardListIcon },
  { to: '/dashboard', label: 'Campus dashboard', short: 'Dashboard', icon: ChartColumnIcon },
]

export const ADMIN_NAV = [
  { to: '/admin', label: 'Priority queue', short: 'Queue', icon: ListOrderedIcon, end: true },
  { to: '/admin/people', label: 'People', short: 'People', icon: UsersIcon },
  { to: '/admin/places', label: 'Places & categories', short: 'Places', icon: MapPinnedIcon },
]
