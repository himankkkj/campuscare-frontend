// Admin: the buildings (and the spots inside them) and the categories students pick from when they
// report. Names are edited in place; "Remove" archives, so old issues keep their building and
// category and a removed one can be restored. Changes show on the report form straight away.
import { ArchiveRestoreIcon, BuildingIcon, ChevronRightIcon, MapPinnedIcon, PlusIcon, QrCodeIcon, Trash2Icon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Popover, PopoverPopup, PopoverTrigger } from '@/components/ui/popover'
import { SimpleSelect } from '@/components/ui/simple-select'
import { Skeleton } from '@/components/ui/skeleton'
import { toastManager } from '@/components/ui/toast'
import { CATEGORY_COLORS, categoryColor } from '@/features/feed/status'
import { PAGE, PageHeader, PageTitle } from '@/features/shell/PageHeader'
import { api } from '@/lib/api'
import { floorLabel } from '@/lib/format'
import { useApi } from '@/lib/use-api'
import { cn } from '@/lib/utils'
import { Segmented } from './parts'
import { markSetup } from './SetupChecklist'
import { SkeletonSweep } from '@/components/skeleton-sweep'

const TABS = [
  { id: 'buildings', label: 'Buildings' },
  { id: 'categories', label: 'Categories' },
]
const FLOORS = Array.from({ length: 11 }, (_, f) => ({ value: String(f), label: floorLabel(f) }))
const SEVERITIES = Array.from({ length: 11 }, (_, s) => ({ value: String(s), label: `Urgency ${s}` }))
const issues = (n) => `${n} ${n === 1 ? 'issue' : 'issues'}`

// Sends a change; says what happened, or why it didn't, in a toast. Returns true when it saved.
async function send(path, method, body, success, reload) {
  try {
    await api(path, { method, body: JSON.stringify(body) })
    toastManager.add({ type: 'success', title: success })
    reload()
    window.dispatchEvent(new Event('cc:places-changed')) // the sidebar lists them too
    return true
  } catch (err) {
    toastManager.add({ type: 'error', title: "That didn't save", description: err.message })
    return false
  }
}

// A name that turns into a text box when clicked. Enter or leaving the box saves; Escape cancels.
// The box is the same height as the text row, so nothing below it moves.
function InlineName({ value, label, onSave, className }) {
  const [draft, setDraft] = useState(null)
  if (draft === null) {
    return (
      <button
        type="button"
        aria-label={`Rename ${label}`}
        onClick={() => setDraft(value)}
        className={cn('h-9 min-w-0 cursor-text sm:h-8 truncate rounded-md px-1.5 text-left outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring', className)}
      >
        {value}
      </button>
    )
  }
  const commit = async () => {
    const next = draft.trim()
    setDraft(null)
    if (next && next !== value) await onSave(next)
  }
  return (
    <Input
      autoFocus
      aria-label={`New name for ${label}`}
      value={draft}
      maxLength={60}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur()
        if (e.key === 'Escape') setDraft(null)
      }}
      className="min-w-0 flex-1"
    />
  )
}

// Remove (asks first, saying how many issues use it) or, once removed, Restore.
function ArchiveButton({ archived, what, name, count, onChange }) {
  const [asking, setAsking] = useState(false)
  if (archived) {
    return (
      <Button size="xs" variant="ghost" onClick={() => onChange(false)}>
        <ArchiveRestoreIcon aria-hidden="true" />
        Restore
      </Button>
    )
  }
  return (
    <>
      <Button size="icon-xs" variant="ghost" aria-label={`Remove ${name}`} onClick={() => setAsking(true)}>
        <Trash2Icon aria-hidden="true" />
      </Button>
      <ConfirmDialog
        open={asking}
        onOpenChange={setAsking}
        title={`Remove ${name}?`}
        description={`Students won't be able to pick this ${what} when they report.${count ? ` The ${issues(count)} already filed here keep it.` : ''} You can restore it later.`}
        confirmLabel={`Remove ${what}`}
        onConfirm={() => onChange(true)}
      />
    </>
  )
}

// A dot that opens the palette; picking a colour closes it. The same colours as the sidebar dots.
function ColorPicker({ label, value, onChange }) {
  const [open, setOpen] = useState(false)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={<Button type="button" size="icon-sm" variant="ghost" aria-label={`${label}: ${value}`} />}>
        <span className={cn('size-3 rounded-full', CATEGORY_COLORS[value])} />
      </PopoverTrigger>
      <PopoverPopup className="w-auto p-2">
        <div role="radiogroup" aria-label={label} className="grid grid-cols-5 gap-1">
          {Object.entries(CATEGORY_COLORS).map(([name, tone]) => (
            <button
              key={name}
              type="button"
              role="radio"
              aria-checked={name === value}
              aria-label={name}
              onClick={() => {
                setOpen(false)
                if (name !== value) onChange(name)
              }}
              className={cn(
                'flex size-8 cursor-pointer items-center justify-center rounded-full outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring',
                name === value && 'ring-2 ring-foreground/50',
              )}
            >
              <span className={cn('size-4 rounded-full', tone)} />
            </button>
          ))}
        </div>
      </PopoverPopup>
    </Popover>
  )
}

const Removed = () => <span className="shrink-0 rounded-full bg-muted px-1.5 py-0.5 text-muted-foreground text-xs">Removed</span>

// A one-line "add" form: fields, then the button. Clears itself after a successful add.
function AddRow({ label, fields, onAdd, ready }) {
  const [busy, setBusy] = useState(false)
  return (
    <form
      className="flex flex-wrap items-center gap-2"
      onSubmit={async (e) => {
        e.preventDefault()
        if (!ready || busy) return
        setBusy(true)
        await onAdd()
        setBusy(false)
      }}
    >
      {fields}
      <Button type="submit" size="sm" variant="outline" disabled={!ready} loading={busy}>
        <PlusIcon aria-hidden="true" />
        {label}
      </Button>
    </form>
  )
}

function Building({ b, reload }) {
  const [open, setOpen] = useState(false)
  const [floor, setFloor] = useState('0')
  const [spotName, setSpotName] = useState('')
  const live = b.spots.filter((s) => !s.archived).length
  const floors = [...new Set(b.spots.map((s) => s.floor))]

  return (
    <li className={cn('rounded-xl border bg-card', b.archived && 'opacity-70')}>
      <div className="flex items-center gap-2 p-2 ps-1">
        <Button size="icon-sm" variant="ghost" aria-expanded={open} aria-label={`${open ? 'Hide' : 'Show'} spots in ${b.name}`} onClick={() => setOpen(!open)}>
          <ChevronRightIcon className={cn('transition-transform duration-150', open && 'rotate-90')} aria-hidden="true" />
        </Button>
        <BuildingIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <InlineName
          className="font-medium"
          value={b.name}
          label={b.name}
          onSave={(name) => send(`/admin/buildings/${b.id}`, 'PATCH', { name }, `Renamed to ${name}`, reload)}
        />
        {b.archived && <Removed />}
        {/* The spacer stays on phones (only its text hides) so the buttons keep to the right edge */}
        <span className="ms-auto shrink-0 text-muted-foreground text-xs tabular-nums">
          <span className="hidden sm:inline">
            {live} {live === 1 ? 'spot' : 'spots'} · {issues(b.issues)}
          </span>
        </span>
        {!b.archived && live > 0 && (
          <Button size="icon-xs" variant="ghost" aria-label={`Print QR stickers for ${b.name}`} render={<Link to={`/admin/stickers/${b.id}`} />}>
            <QrCodeIcon aria-hidden="true" />
          </Button>
        )}
        <ArchiveButton
          archived={b.archived}
          what="building"
          name={b.name}
          count={b.issues}
          onChange={(archived) => send(`/admin/buildings/${b.id}`, 'PATCH', { archived }, archived ? `${b.name} removed` : `${b.name} restored`, reload)}
        />
      </div>
      {!b.archived && live === 0 && (
        <p className="px-4 pb-3 text-amber-800 text-xs dark:text-warning-foreground">Add a spot so students can pick this building.</p>
      )}

      {open && (
        <div className="flex flex-col gap-3 border-t px-4 py-3">
          {floors.map((f) => (
            <section key={f} aria-label={floorLabel(f)}>
              <h3 className="mb-1 text-muted-foreground text-xs">{floorLabel(f)}</h3>
              <ul className="flex flex-col">
                {b.spots
                  .filter((s) => s.floor === f)
                  .map((s) => (
                    <li key={s.id} className={cn('flex items-center gap-2', s.archived && 'opacity-70')}>
                      <InlineName
                        className="text-sm"
                        value={s.name}
                        label={`${s.name}, ${floorLabel(f)}`}
                        onSave={(name) => send(`/admin/spots/${s.id}`, 'PATCH', { name }, `Renamed to ${name}`, reload)}
                      />
                      {s.archived && <Removed />}
                      <span className="ms-auto shrink-0 text-muted-foreground text-xs tabular-nums">{issues(s.issues)}</span>
                      <ArchiveButton
                        archived={s.archived}
                        what="spot"
                        name={`${s.name} (${b.name}, ${floorLabel(f)})`}
                        count={s.issues}
                        onChange={(archived) => send(`/admin/spots/${s.id}`, 'PATCH', { archived }, archived ? `${s.name} removed` : `${s.name} restored`, reload)}
                      />
                    </li>
                  ))}
              </ul>
            </section>
          ))}
          <AddRow
            label="Add spot"
            ready={spotName.trim().length >= 2}
            onAdd={async () => {
              const ok = await send(`/admin/buildings/${b.id}/spots`, 'POST', { floor: Number(floor), name: spotName.trim() }, `${spotName.trim()} added`, reload)
              if (ok) setSpotName('')
            }}
            fields={
              <>
                <SimpleSelect aria-label={`Floor for the new spot in ${b.name}`} size="sm" className="w-36 min-w-0" value={floor} onValueChange={setFloor} options={FLOORS} />
                <Input
                  size="sm"
                  aria-label={`New spot in ${b.name}`}
                  placeholder="e.g. Seminar hall"
                  maxLength={60}
                  value={spotName}
                  onChange={(e) => setSpotName(e.target.value)}
                  className="min-w-40 flex-1"
                />
              </>
            }
          />
        </div>
      )}
    </li>
  )
}

function Buildings({ buildings, reload }) {
  const [name, setName] = useState('')
  return (
    <div className="flex flex-col gap-3">
      <AddRow
        label="Add building"
        ready={name.trim().length >= 2}
        onAdd={async () => {
          if (await send('/admin/buildings', 'POST', { name: name.trim() }, `${name.trim()} added. Now add its spots.`, reload)) setName('')
        }}
        fields={
          <Input aria-label="New building name" placeholder="e.g. Architecture Block" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} className="min-w-48 flex-1 sm:max-w-80" />
        }
      />
      <ul aria-label="Buildings" className="flex flex-col gap-2">
        {buildings.map((b) => (
          <Building key={b.id} b={b} reload={reload} />
        ))}
      </ul>
    </div>
  )
}

function Categories({ categories, departments, reload }) {
  const [name, setName] = useState('')
  const [severity, setSeverity] = useState('3')
  const [department, setDepartment] = useState('')
  const used = new Set(categories.filter((c) => !c.archived).map((c) => categoryColor(c.id, c.color)))
  const [color, setColor] = useState(() => Object.keys(CATEGORY_COLORS).find((k) => !used.has(k)) ?? 'sky')
  const deptOptions = departments.map((d) => ({ value: String(d.id), label: d.name }))
  const patch = (c, body, success) => send(`/admin/categories/${c.id}`, 'PATCH', body, success, reload)

  return (
    <div className="flex flex-col gap-3">
      <AddRow
        label="Add category"
        ready={name.trim().length >= 2 && department !== ''}
        onAdd={async () => {
          const ok = await send('/admin/categories', 'POST', { name: name.trim(), severity: Number(severity), departmentId: Number(department), color }, `${name.trim()} added`, reload)
          if (ok) setName('')
        }}
        fields={
          <>
            <ColorPicker label="Colour of the new category" value={color} onChange={setColor} />
            <Input aria-label="New category name" placeholder="e.g. Pests" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} className="min-w-40 flex-1 sm:max-w-60" />
            <SimpleSelect aria-label="Urgency of the new category" className="w-32 min-w-0" value={severity} onValueChange={setSeverity} options={SEVERITIES} />
            <SimpleSelect aria-label="Department for the new category" placeholder="Goes to…" className="w-52 min-w-0" value={department} onValueChange={setDepartment} options={deptOptions} />
          </>
        }
      />
      <p className="text-muted-foreground text-xs">
        Urgency (0 minor – 10 most urgent) raises its issues in the priority queue. New issues in a category are suggested to its department.
      </p>
      <ul aria-label="Categories" className="divide-y rounded-xl border bg-card">
        {categories.map((c) => (
          <li key={c.id} className={cn('flex flex-wrap items-center gap-2 p-2 ps-3', c.archived && 'opacity-70')}>
            <ColorPicker label={`Colour of ${c.name}`} value={categoryColor(c.id, c.color)} onChange={(v) => patch(c, { color: v }, `${c.name} is now ${v}`)} />
            <InlineName className="font-medium" value={c.name} label={c.name} onSave={(n) => patch(c, { name: n }, `Renamed to ${n}`)} />
            {c.archived && <Removed />}
            <span className="ms-auto flex flex-wrap items-center gap-2">
              <span className="hidden text-muted-foreground text-xs tabular-nums sm:block">{issues(c.issues)}</span>
              <SimpleSelect
                aria-label={`Urgency of ${c.name}`}
                size="sm"
                className="w-32 min-w-0"
                value={String(c.severity)}
                onValueChange={(v) => patch(c, { severity: Number(v) }, `${c.name}: urgency ${v}`)}
                options={SEVERITIES}
              />
              <SimpleSelect
                aria-label={`Department for ${c.name}`}
                size="sm"
                className="w-48 min-w-0"
                value={String(c.department_id)}
                onValueChange={(v) => patch(c, { departmentId: Number(v) }, `${c.name} now goes to ${deptOptions.find((d) => d.value === v)?.label}`)}
                options={deptOptions}
              />
              <ArchiveButton
                archived={c.archived}
                what="category"
                name={c.name}
                count={c.issues}
                onChange={(archived) => patch(c, { archived }, archived ? `${c.name} removed` : `${c.name} restored`)}
              />
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function PlacesPage() {
  const [tab, setTab] = useState('buildings')
  useEffect(() => markSetup('places'), [])
  const places = useApi('/admin/places', { keep: true })
  const departments = useApi('/lookups/departments').data ?? []
  const data = places.data

  return (
    <section aria-label="Places and categories" className="flex min-h-0 flex-1 flex-col">
      <PageHeader title="Places & categories" crumbs={[{ label: 'Admin' }]} />
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className={cn(PAGE, 'max-w-3xl gap-5')}>
          <PageTitle
            icon={<MapPinnedIcon className="size-4" aria-hidden="true" />}
            title="Places & categories"
            intro="What students pick from when they report. Click a name to rename it. Removing hides it from the report form; issues already filed keep it."
          />
          <Segmented
            label="Show"
            value={tab}
            onChange={setTab}
            tabs={TABS.map((t) => ({ ...t, count: data?.[t.id].filter((x) => !x.archived).length }))}
          />
          {places.error && <p className="text-destructive-foreground text-sm">Couldn't load the list. Check your connection and refresh.</p>}
          {!data && !places.error && (
            <SkeletonSweep aria-label="Loading" className="flex flex-col gap-2">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-12 rounded-xl" />
              ))}
            </SkeletonSweep>
          )}
          {data && tab === 'buildings' && <Buildings buildings={data.buildings} reload={places.reload} />}
          {data && tab === 'categories' && <Categories categories={data.categories} departments={departments} reload={places.reload} />}
        </div>
      </div>
    </section>
  )
}
