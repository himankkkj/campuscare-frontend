// Admin priority queue, after devl.dev "Admin Users": headline stats, segmented filters with
// counts, search, a sortable table you can select rows in, and a floating bar to change many
// issues at once. Clicking a row opens the slide-over to act on one issue.
import { BuildingIcon, CircleDotIcon, ClockAlertIcon, ListOrderedIcon, MessageSquareWarningIcon, SearchIcon, XIcon } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { Checkbox } from '@/components/ui/checkbox'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import { Menu, MenuGroup, MenuGroupLabel, MenuItem, MenuPopup, MenuTrigger } from '@/components/ui/menu'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { toastManager } from '@/components/ui/toast'
import { STATUS } from '@/features/feed/status'
import { PAGE, PageHeader, PageTitle } from '@/features/shell/PageHeader'
import { api } from '@/lib/api'
import { floorLabel, hoursLabel, timeAgo } from '@/lib/format'
import { useApi } from '@/lib/use-api'
import { cn } from '@/lib/utils'
import { ManagePanel } from './ManagePanel'
import { SetupChecklist } from './SetupChecklist'
import { SortHeader, Segmented, StatStrip, barButton, barSurface } from './parts'
import { SkeletonSweep } from '@/components/skeleton-sweep'

// The whole queue is fetched once; each tab is a filter in the browser, so switching tabs
// needs no request and the table never blanks. `test` matches the server's own tab rules.
const TABS = [
  { id: 'open', label: 'Open', test: (i) => i.status !== 'fixed' },
  { id: 'unassigned', label: 'Unassigned', test: (i) => !i.department_id && i.status !== 'fixed' },
  { id: 'overdue', label: 'Overdue', test: (i) => i.is_overdue },
  { id: 'flagged', label: 'Flagged', test: (i) => i.report_count > 0 },
  { id: 'fixed', label: 'Awaiting confirmation', short: 'To confirm', test: (i) => i.status === 'fixed' },
]
const STEPS = ['assigned', 'in_progress', 'fixed']

// Priority bands: the higher the score, the stronger the colour.
const band = (p) =>
  p >= 40 ? 'bg-destructive/12 text-destructive-foreground' : p >= 20 ? 'bg-warning/14 text-amber-800 dark:text-warning-foreground' : 'bg-muted text-muted-foreground'

const SORTERS = {
  priority: (a, b) => a.priority - b.priority,
  age: (a, b) => new Date(b.created_at) - new Date(a.created_at), // ascending = newest first
  department: (a, b) => (a.department ?? '￿').localeCompare(b.department ?? '￿'),
}

const hit = "relative after:absolute after:-inset-3 after:content-['']"

function Priority({ value }) {
  return (
    <span title="Priority" className={cn('flex h-7 w-12 shrink-0 items-center justify-center self-start rounded-md font-medium font-mono text-sm tabular-nums', band(value))}>
      {value}
    </span>
  )
}

function Chips({ issue, overdue = true }) {
  const status = STATUS[issue.status] ?? STATUS.open
  const chip = 'inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full border bg-background px-2 text-xs dark:bg-input/32'
  return (
    <>
      {overdue && issue.is_overdue &&<span className={cn(chip, 'border-warning/40 bg-warning/10 font-medium text-amber-800 dark:text-warning-foreground')}>Overdue</span>}
      {issue.report_count > 0 && (
        <span className={cn(chip, 'border-destructive/40 text-destructive-foreground')} title={`Flagged by ${issue.report_count}`}>
          <MessageSquareWarningIcon className="size-3" aria-hidden="true" />
          {issue.report_count}
        </span>
      )}
      <span className={chip}>
        <span className={cn('size-1.5 rounded-full', status.dot)} aria-hidden="true" />
        {status.label}
      </span>
    </>
  )
}

const where = (i) => `${[i.building, floorLabel(i.floor), i.spot].join(' · ')} · ${i.category} · ▲ ${i.upvotes}`

export function AdminQueuePage() {
  const [params, setParams] = useSearchParams()
  const tab = TABS.find((t) => t.id === params.get('filter')) ?? TABS[0]
  const filter = tab.id
  const queue = useApi('/admin/queue?filter=all')
  const departments = useApi('/lookups/departments').data ?? []
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState({ key: 'priority', dir: -1 })
  const [selected, setSelected] = useState([])
  const [openId, setOpenId] = useState(null)

  const items = queue.data?.items ?? []
  const counts = queue.data?.counts
  const stats = queue.data?.stats
  const q = query.trim().toLowerCase()
  const shown = items
    .filter(tab.test)
    .filter((i) => !q ||`${i.title} ${i.code} ${i.building} ${i.spot} ${i.department ?? ''}`.toLowerCase().includes(q))
    .sort((a, b) => SORTERS[sort.key](a, b) * sort.dir || a.id - b.id)
  const open = items.find((i) => i.id === openId) ?? null

  const visible = shown.map((i) => i.id)
  const picked = selected.filter((id) => visible.includes(id))
  const allChecked = visible.length > 0 && picked.length === visible.length
  const toggle = (id, on) => setSelected((s) => (on ? [...s, id] : s.filter((x) => x !== id)))
  const setFilter = (id) => {
    setSelected([])
    setParams({ filter: id }, { replace: true })
  }

  async function bulk(change, label) {
    try {
      const { updated, skipped } = await api('/admin/issues/bulk', { method: 'POST', body: JSON.stringify({ ids: picked, ...change }) })
      toastManager.add({
        type: skipped.length ? 'warning' : 'success',
        title: `${label}: ${updated.length} ${updated.length === 1 ? 'issue' : 'issues'}`,
        description: skipped.length ? `${skipped.length} skipped. ${skipped[0].error}` : undefined,
      })
      setSelected([])
      queue.reload()
    } catch (err) {
      toastManager.add({ type: 'error', title: "That didn't save", description: err.message })
    }
  }

  const checkbox = (issue) => (
    <Checkbox
      aria-label={`Select ${issue.code} ${issue.title}`}
      checked={picked.includes(issue.id)}
      onCheckedChange={(on) => toggle(issue.id, on)}
      className={hit}
    />
  )
  const selectAll = (
    <Checkbox
      aria-label="Select all shown issues"
      checked={allChecked}
      indeterminate={picked.length > 0 && !allChecked}
      onCheckedChange={(on) => setSelected(on ? visible : [])}
      className={hit}
    />
  )

  return (
    <section aria-label="Priority queue" className="relative flex min-h-0 flex-1 flex-col">
      <PageHeader title="Priority queue" crumbs={[{ label: 'Admin' }]} />

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className={cn(PAGE, 'max-w-5xl gap-5 pb-28')}>
          <PageTitle
            icon={<ListOrderedIcon className="size-4" aria-hidden="true" />}
            title="Priority queue"
            intro="Ranked by votes, days open and how serious the category is."
          />
          <SetupChecklist />

          <StatStrip
            stats={[
              {
                label: 'Open',
                value: counts?.open ?? '–',
                note: counts ? `${counts.unassigned} without a department` : '',
                onClick: () => setFilter('unassigned'),
              },
              {
                label: 'Overdue',
                value: counts?.overdue ?? '–',
                tone: counts?.overdue ? 'text-amber-800 dark:text-warning-foreground' : undefined,
                note: stats?.oldest_open_days != null ? `Oldest open for ${stats.oldest_open_days} days` : 'Nothing open',
                onClick: () => setFilter('overdue'),
              },
              { label: 'Average fix time', short: 'Fix time', value: hoursLabel(stats?.avg_fix_hours), note: 'Fixes in the last 30 days' },
            ]}
          />

          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <Segmented
              id="queue-tab"
              label="Filter issues"
              value={filter}
              onChange={setFilter}
              tabs={TABS.map((t) => ({ ...t, count: counts?.[t.id] }))}
            />
            <InputGroup className="lg:ms-auto lg:w-60">
              <InputGroupAddon>
                <SearchIcon />
              </InputGroupAddon>
              <InputGroupInput aria-label="Search issues" type="search" placeholder="Title, CC-0123, building" value={query} onChange={(e) => setQuery(e.target.value)} />
            </InputGroup>
          </div>

          <div className="overflow-hidden rounded-xl border bg-card">
            {queue.loading && (
              <SkeletonSweep aria-label="Loading queue" className="divide-y">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="flex gap-3 px-4 py-3">
                    <Skeleton className="h-7 w-12" />
                    <div className="flex flex-1 flex-col gap-1.5">
                      <Skeleton className="h-4 w-2/3" />
                      <Skeleton className="h-3 w-1/2" />
                    </div>
                  </div>
                ))}
              </SkeletonSweep>
            )}

            {queue.error && <p className="px-4 py-6 text-destructive-foreground text-sm">Couldn't load the queue. Check your connection and refresh.</p>}

            {!queue.loading && !queue.error && shown.length === 0 && (
              <p className="px-4 py-12 text-center text-muted-foreground text-sm">
                {q ? `Nothing matches “${query.trim()}”.` : 'Nothing here. The queue is clear.'}
              </p>
            )}

            {shown.length > 0 && (
              <>
                {/* Phones: a list */}
                <div className="md:hidden">
                  <div className="flex items-center gap-3 border-b px-4 py-2.5 text-muted-foreground text-xs">
                    {selectAll}
                    <span className="flex-1 font-medium tabular-nums">{shown.length} issues</span>
                    <SortHeader id="priority" label="Priority" sort={sort} onSort={setSort} />
                  </div>
                  <ul aria-label="Issues" className="divide-y">
                    {shown.map((issue) => (
                      <li key={issue.id} className={cn('flex items-start gap-3 px-4 py-3', picked.includes(issue.id) && 'bg-accent/60')}>
                        <span className="flex h-7 items-center">{checkbox(issue)}</span>
                        <button type="button" onClick={() => setOpenId(issue.id)} className="flex min-w-0 flex-1 cursor-pointer gap-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring">
                          <Priority value={issue.priority} />
                          <span className="min-w-0 flex-1">
                            <span className="line-clamp-2 font-medium leading-snug">{issue.title}</span>
                            <span className="mt-0.5 block truncate text-muted-foreground text-xs">
                              {issue.code} · {issue.department ?? 'Unassigned'} · {timeAgo(issue.created_at)}
                            </span>
                            <span className="mt-1.5 flex flex-wrap gap-1">
                              <Chips issue={issue} />
                            </span>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Tablets and up: a table */}
                <Table aria-label="Issues" className="table-fixed" render={<div className="relative hidden w-full overflow-x-auto md:block" />}>
                  <TableHeader>
                    <TableRow className="bg-muted/30 hover:bg-muted/30 [&_th]:h-9 [&_th]:font-medium [&_th]:text-muted-foreground [&_th]:text-xs">
                      <TableHead className="ps-4 has-[[role=checkbox]]:w-11">{selectAll}</TableHead>
                      <TableHead className="w-20">
                        <SortHeader id="priority" label="Priority" sort={sort} onSort={setSort} />
                      </TableHead>
                      <TableHead>Issue</TableHead>
                      <TableHead className="w-44">
                        <SortHeader id="department" label="Department" asc sort={sort} onSort={setSort} />
                      </TableHead>
                      <TableHead className="w-44">Status</TableHead>
                      <TableHead className="w-20 pe-4">
                        <div className="flex justify-end">
                          <SortHeader id="age" label="Age" align="end" sort={sort} onSort={setSort} />
                        </div>
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {shown.map((issue) => (
                      <TableRow
                        key={issue.id}
                        data-state={picked.includes(issue.id) ? 'selected' : undefined}
                        className="cursor-pointer"
                        onClick={(e) => !e.target.closest('button, [role=checkbox]') && setOpenId(issue.id)}
                      >
                        <TableCell className="ps-4 has-[[role=checkbox]]:w-11">{checkbox(issue)}</TableCell>
                        <TableCell>
                          <Priority value={issue.priority} />
                        </TableCell>
                        <TableCell>
                          <button
                            type="button"
                            onClick={() => setOpenId(issue.id)}
                            className="flex max-w-full cursor-pointer items-baseline gap-2 rounded text-left outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            <span className="truncate font-medium">{issue.title}</span>
                            <span className="shrink-0 font-mono text-muted-foreground text-xs">{issue.code}</span>
                          </button>
                          <span className="block truncate text-muted-foreground text-xs">{where(issue)}</span>
                        </TableCell>
                        <TableCell className={cn('truncate', !issue.department && 'text-muted-foreground')}>{issue.department ?? 'Unassigned'}</TableCell>
                        <TableCell>
                          {/* One line per row: flags + status. Overdue shows in the Age column. */}
                          <span className="flex gap-1">
                            <Chips issue={issue} overdue={false} />
                          </span>
                        </TableCell>
                        <TableCell className="pe-4 text-right text-xs tabular-nums">
                          {issue.is_overdue ? (
                            <span title="Overdue: open for more than 14 days" className="inline-flex items-center gap-1 font-medium text-amber-800 dark:text-warning-foreground">
                              <ClockAlertIcon className="size-3.5" aria-hidden="true" />
                              {timeAgo(issue.created_at)}
                              <span className="sr-only">, overdue</span>
                            </span>
                          ) : (
                            <span className="text-muted-foreground">{timeAgo(issue.created_at)}</span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Bulk actions for the selected rows */}
      <div className="pointer-events-none absolute inset-x-0 bottom-4 z-30 flex justify-center px-3">
        <AnimatePresence>
          {picked.length > 0 && !open && (
            <motion.div
              role="toolbar"
              aria-label="Bulk actions"
              initial={{ y: 16, opacity: 0, scale: 0.96 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: 8, opacity: 0, scale: 0.97, transition: { duration: 0.12 } }}
              transition={{ type: 'spring', stiffness: 520, damping: 46 }}
              className={barSurface}
            >
              <span className="flex h-8 shrink-0 items-center gap-2 ps-2.5 pe-1.5 font-medium">
                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary-foreground px-1.5 text-primary text-xs tabular-nums dark:bg-primary dark:text-primary-foreground">
                  {picked.length}
                </span>
                <span className="hidden sm:inline">selected</span>
              </span>
              <span aria-hidden="true" className="h-5 w-px shrink-0 bg-primary-foreground/20 dark:bg-border" />
              <Menu>
                <MenuTrigger className={barButton}>
                  <BuildingIcon className="size-3.5 opacity-80" aria-hidden="true" />
                  Department
                </MenuTrigger>
                <MenuPopup side="top" sideOffset={8} align="center">
                  <MenuGroup>
                    <MenuGroupLabel>Assign to</MenuGroupLabel>
                    {departments.map((d) => (
                      <MenuItem key={d.id} onClick={() => bulk({ departmentId: d.id }, `Assigned to ${d.name}`)}>
                        {d.name}
                      </MenuItem>
                    ))}
                  </MenuGroup>
                </MenuPopup>
              </Menu>
              <Menu>
                <MenuTrigger className={barButton}>
                  <CircleDotIcon className="size-3.5 opacity-80" aria-hidden="true" />
                  Status
                </MenuTrigger>
                <MenuPopup side="top" sideOffset={8} align="center">
                  <MenuGroup>
                    <MenuGroupLabel>Mark as</MenuGroupLabel>
                    {STEPS.map((s) => (
                      <MenuItem key={s} onClick={() => bulk({ status: s }, `Marked ${STATUS[s].label.toLowerCase()}`)}>
                        <span className={cn('size-1.5 rounded-full', STATUS[s].dot)} aria-hidden="true" />
                        {STATUS[s].label}
                      </MenuItem>
                    ))}
                  </MenuGroup>
                </MenuPopup>
              </Menu>
              <span aria-hidden="true" className="h-5 w-px shrink-0 bg-primary-foreground/20 dark:bg-border" />
              <button type="button" aria-label="Clear selection" onClick={() => setSelected([])} className={cn(barButton, 'px-2')}>
                <XIcon className="size-4" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <ManagePanel issue={open} onClose={() => setOpenId(null)} onChanged={queue.reload} />
    </section>
  )
}
