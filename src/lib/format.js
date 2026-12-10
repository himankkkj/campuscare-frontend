// "just now", "12m", "3h", "4d", then a date. Short, like Reddit and Slack.
export function timeAgo(date, now = Date.now()) {
  const s = Math.max(0, (now - new Date(date).getTime()) / 1000)
  if (s < 60) return 'just now'
  if (s < 3600) return `${Math.floor(s / 60)}m`
  if (s < 86400) return `${Math.floor(s / 3600)}h`
  if (s < 86400 * 30) return `${Math.floor(s / 86400)}d`
  return new Date(date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
}

// Day separator label for the feed: Today, Yesterday, or "12 Dec".
export function dayLabel(date, now = new Date()) {
  const d = new Date(date)
  const days = Math.round((new Date(now).setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / 86400000)
  if (days === 0) return 'Today'
  if (days === 1) return 'Yesterday'
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
}

export const floorLabel = (floor) => (floor === 0 ? 'Ground floor' : `Floor ${floor}`)

// A length of time in hours, as "5h" or "3d"; "—" when there is nothing to measure yet.
export const hoursLabel = (h) => (h == null ? '—' : h < 48 ? `${h}h` : `${Math.round(h / 24)}d`)

// "Asha Kulkarni" -> "AK"; a single word such as a roll number "01fe25bcs385" -> "01".
export const initials = (name) => {
  const words = name.split(/[\s._-]+/).filter(Boolean)
  return (words.length > 1 ? words.map((w) => w[0]).join('') : name).slice(0, 2).toUpperCase()
}

// timeAgo as a phrase: "just now", "5m ago", or a date once it's older than a month.
export const ago = (date, now) => {
  const t = timeAgo(date, now)
  return t === 'just now' || !/^\d+[mhd]$/.test(t) ? t : `${t} ago`
}
