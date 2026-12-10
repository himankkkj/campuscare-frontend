// Report an issue. Page pattern: Form (page): ~640px column, labels above fields,
// sticky Cancel / Post. Validation shows on blur and clears on edit; the draft is kept
// in this browser so a refresh or accidental back never loses what was typed.
import { ArrowBigUpIcon, CheckIcon, ImagePlusIcon, XIcon } from 'lucide-react'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { toastManager } from '@/components/ui/toast'
import { useAuth } from '@/features/auth/AuthProvider'
import { PageHeader } from '@/features/shell/PageHeader'
import { api } from '@/lib/api'
import { floorLabel, timeAgo } from '@/lib/format'
import { MAX_PHOTO_INPUT } from '@/lib/image'
import { useApi } from '@/lib/use-api'
import { cn } from '@/lib/utils'
import { uploadIssuePhoto } from './photo'

const DRAFT_KEY = 'campuscare:report-draft'
const EMPTY = { buildingId: '', floor: '', spotId: '', categoryId: '', title: '', description: '', landmark: '', isAnonymous: false }

function loadDraft() {
  try {
    return { ...EMPTY, ...JSON.parse(localStorage.getItem(DRAFT_KEY) ?? '{}') }
  } catch {
    return EMPTY
  }
}

const selectClass =
  'h-9 w-full cursor-pointer rounded-lg border border-input bg-background px-2.5 text-base shadow-xs/5 outline-none ring-ring/24 transition-shadow focus-visible:border-ring focus-visible:ring-[3px] aria-invalid:border-destructive/60 disabled:cursor-not-allowed disabled:opacity-64 sm:h-8 sm:text-sm dark:bg-input/32'

function Label({ htmlFor, children, optional }) {
  return (
    <label htmlFor={htmlFor} className="font-medium text-sm">
      {children}
      {optional && <span className="font-normal text-muted-foreground"> (optional)</span>}
    </label>
  )
}

function FieldError({ id, children }) {
  return children ? (
    <p id={id} className="text-destructive-foreground text-xs">
      {children}
    </p>
  ) : null
}

function PhotoField({ photo, onChange, error, onError }) {
  const input = useRef(null)
  const preview = useMemo(() => (photo ? URL.createObjectURL(photo) : null), [photo])
  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview])

  function pick(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) return onError('Choose a photo (JPG, PNG or HEIC from your camera).')
    if (file.size > MAX_PHOTO_INPUT) return onError('That photo is over 15 MB. Choose a smaller one.')
    onError(null)
    onChange(file)
  }

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor="report-photo" optional>
        Photo
      </Label>
      <input ref={input} id="report-photo" type="file" accept="image/*" className="sr-only" onChange={pick} />
      {preview ? (
        <div className="relative w-full max-w-sm overflow-hidden rounded-xl border bg-card p-1 shadow-xs/5">
          <img src={preview} alt="Selected photo of the issue" className="aspect-video w-full rounded-lg object-cover" />
          <Button
            aria-label="Remove photo"
            size="icon-sm"
            variant="outline"
            className="absolute top-3 right-3"
            onClick={() => onChange(null)}
          >
            <XIcon />
          </Button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => input.current?.click()}
          className="flex w-full max-w-sm cursor-pointer flex-col items-center gap-2 rounded-xl border border-dashed bg-card px-4 py-6 text-center outline-none transition-colors hover:bg-accent/50 focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="flex size-10 items-center justify-center rounded-xl border bg-background text-muted-foreground shadow-xs/5">
            <ImagePlusIcon className="size-5" aria-hidden="true" />
          </span>
          <span className="font-medium text-sm">Add a photo</span>
          <span className="text-muted-foreground text-xs">Take one or choose from your gallery. It helps get it fixed faster.</span>
        </button>
      )}
      <FieldError>{error}</FieldError>
    </div>
  )
}

function SimilarIssues({ spotId, categoryId }) {
  const similar = useApi(spotId && categoryId ? `/issues/similar?spot=${spotId}&category=${categoryId}` : null)
  const issues = similar.data ?? []
  if (!issues.length) return null

  async function vote(issue) {
    const result = await api(`/issues/${issue.id}/upvote`, { method: 'POST' })
    similar.setData((list) => list.map((i) => (i.id === issue.id ? { ...i, ...result } : i)))
  }

  return (
    <div role="region" aria-label="Already reported here" className="rounded-xl border bg-card p-3 shadow-xs/5">
      <p className="font-medium text-sm">Already reported here</p>
      <p className="mt-0.5 text-muted-foreground text-xs">If it's the same problem, add your vote instead of posting again.</p>
      <ul className="mt-3 flex flex-col gap-2">
        {issues.map((i) => (
          <li key={i.id} className="flex items-center gap-3">
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium text-sm">{i.title}</span>
              <span className="block text-muted-foreground text-xs tabular-nums">
                {i.code} · ▲ {i.upvotes} · {timeAgo(i.created_at)}
              </span>
            </span>
            {i.mine ? (
              <span className="text-muted-foreground text-xs">Your report</span>
            ) : (
              <Button size="sm" variant={i.voted ? 'secondary' : 'outline'} onClick={() => vote(i)} aria-pressed={i.voted}>
                {i.voted ? <CheckIcon aria-hidden="true" /> : <ArrowBigUpIcon aria-hidden="true" />}
                {i.voted ? 'Voted' : 'Me too'}
              </Button>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}

export function ReportPage() {
  const { profile } = useAuth()
  const navigate = useNavigate()
  const uid = useId()
  const [form, setForm] = useState(loadDraft)
  const [photo, setPhoto] = useState(null)
  const [photoError, setPhotoError] = useState(null)
  const [touched, setTouched] = useState({})
  const [submitted, setSubmitted] = useState(false)
  const [busy, setBusy] = useState(null) // null | "Uploading photo…" | "Posting…"
  const [formError, setFormError] = useState(null)

  const buildings = useApi('/lookups/locations').data ?? []
  const categories = useApi('/lookups/categories').data ?? []

  // Keep the draft in this browser (photo excluded: files can't be stored there).
  useEffect(() => {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(form))
    } catch {
      // storage blocked: the form still works, it just isn't remembered
    }
  }, [form])

  const building = buildings.find((b) => String(b.id) === form.buildingId)
  const floors = building ? [...new Set(building.spots.map((s) => s.floor))].sort((a, b) => a - b) : []
  const spots = building ? building.spots.filter((s) => String(s.floor) === form.floor) : []

  const errors = {
    location: !form.spotId ? 'Pick the building, floor and spot.' : null,
    categoryId: !form.categoryId ? 'Pick what kind of problem it is.' : null,
    title: form.title.trim().length < 3 ? 'Give it a short title, at least 3 characters.' : null,
  }
  const show = (field) => (touched[field] || submitted ? errors[field] : null)

  const set = (field, value) => {
    setForm((f) => ({ ...f, [field]: value }))
    setTouched((t) => ({ ...t, [field]: false })) // editing clears the error until the next blur
  }
  const blur = (field) => () => setTouched((t) => ({ ...t, [field]: true }))

  async function submit(e) {
    e.preventDefault()
    setSubmitted(true)
    setFormError(null)
    const firstInvalid = ['location', 'categoryId', 'title'].find((f) => errors[f])
    if (firstInvalid) {
      document.getElementById(`${uid}-${firstInvalid}`)?.focus()
      return
    }
    try {
      let photoPath
      if (photo) {
        setBusy('Uploading photo…')
        photoPath = await uploadIssuePhoto(photo, profile.id)
      }
      setBusy('Posting…')
      const created = await api('/issues', {
        method: 'POST',
        body: JSON.stringify({
          title: form.title,
          description: form.description,
          landmark: form.landmark,
          categoryId: Number(form.categoryId),
          spotId: Number(form.spotId),
          isAnonymous: form.isAnonymous,
          photoPath,
        }),
      })
      try {
        localStorage.setItem(DRAFT_KEY, JSON.stringify({ ...EMPTY, buildingId: form.buildingId })) // keep the building as next default
      } catch {
        // ignore
      }
      toastManager.add({ type: 'success', title: `Posted ${created.code}`, description: "It's on the campus board now." })
      navigate('/?sort=new')
    } catch (err) {
      setFormError(err.message)
    } finally {
      setBusy(null)
    }
  }

  return (
    <section aria-label="Report an issue" className="flex min-h-0 flex-1 flex-col">
      <PageHeader title="Report an issue" topic="Takes about a minute. Everyone on campus will see it." />

      <form noValidate onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
        <div className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:thin]">
          <div className="mx-auto flex w-full max-w-[640px] flex-col gap-6 px-4 py-6 md:px-6">
            <p className="text-muted-foreground text-xs">All fields are required unless marked optional.</p>

            <PhotoField photo={photo} onChange={setPhoto} error={photoError} onError={setPhotoError} />

            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 font-medium text-sm">Where is it?</legend>
              <div className="grid gap-2 sm:grid-cols-3">
                <select
                  id={`${uid}-location`}
                  aria-label="Building"
                  aria-invalid={show('location') ? true : undefined}
                  aria-describedby={show('location') ? `${uid}-location-error` : undefined}
                  className={selectClass}
                  value={form.buildingId}
                  onChange={(e) => setForm((f) => ({ ...f, buildingId: e.target.value, floor: '', spotId: '' }))}
                  onFocus={() => setTouched((t) => ({ ...t, location: false }))}
                >
                  <option value="">Building</option>
                  {buildings.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Floor"
                  className={selectClass}
                  disabled={!building}
                  value={form.floor}
                  onChange={(e) => setForm((f) => ({ ...f, floor: e.target.value, spotId: '' }))}
                >
                  <option value="">Floor</option>
                  {floors.map((fl) => (
                    <option key={fl} value={fl}>
                      {floorLabel(fl)}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Spot"
                  aria-invalid={show('location') ? true : undefined}
                  className={selectClass}
                  disabled={form.floor === ''}
                  value={form.spotId}
                  onChange={(e) => {
                    setForm((f) => ({ ...f, spotId: e.target.value }))
                    setTouched((t) => ({ ...t, location: false }))
                  }}
                  onBlur={blur('location')}
                >
                  <option value="">Spot</option>
                  {spots.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <FieldError id={`${uid}-location-error`}>{show('location')}</FieldError>
            </fieldset>

            <div className="flex flex-col gap-2">
              <Label htmlFor={`${uid}-landmark`} optional>
                Landmark
              </Label>
              <Input
                id={`${uid}-landmark`}
                value={form.landmark}
                maxLength={120}
                placeholder="next to Lab 104"
                onChange={(e) => set('landmark', e.target.value)}
              />
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor={`${uid}-categoryId`}>What kind of problem?</Label>
              <select
                id={`${uid}-categoryId`}
                aria-invalid={show('categoryId') ? true : undefined}
                aria-describedby={show('categoryId') ? `${uid}-categoryId-error` : undefined}
                className={cn(selectClass, 'sm:max-w-xs')}
                value={form.categoryId}
                onChange={(e) => set('categoryId', e.target.value)}
                onBlur={blur('categoryId')}
              >
                <option value="">Choose a category</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <FieldError id={`${uid}-categoryId-error`}>{show('categoryId')}</FieldError>
            </div>

            <SimilarIssues spotId={form.spotId} categoryId={form.categoryId} />

            <div className="flex flex-col gap-2">
              <div className="flex items-baseline justify-between gap-2">
                <Label htmlFor={`${uid}-title`}>Title</Label>
                <span className="text-muted-foreground text-xs tabular-nums">{form.title.length}/120</span>
              </div>
              <Input
                id={`${uid}-title`}
                value={form.title}
                maxLength={120}
                placeholder="Tap leaking in the washroom"
                aria-invalid={show('title') ? true : undefined}
                aria-describedby={show('title') ? `${uid}-title-error` : undefined}
                onChange={(e) => set('title', e.target.value)}
                onBlur={blur('title')}
              />
              <FieldError id={`${uid}-title-error`}>{show('title')}</FieldError>
            </div>

            <div className="flex flex-col gap-2">
              <div className="flex items-baseline justify-between gap-2">
                <Label htmlFor={`${uid}-description`} optional>
                  Details
                </Label>
                <span className="text-muted-foreground text-xs tabular-nums">{form.description.length}/2000</span>
              </div>
              <Textarea
                id={`${uid}-description`}
                value={form.description}
                maxLength={2000}
                rows={4}
                placeholder="Since this morning, water on the floor near the sinks"
                onChange={(e) => set('description', e.target.value)}
              />
            </div>

            <div className="flex items-start justify-between gap-4 rounded-xl border bg-card p-3">
              <span className="flex flex-col gap-0.5">
                <label htmlFor={`${uid}-anon`} className="font-medium text-sm">
                  Post anonymously
                </label>
                <span id={`${uid}-anon-hint`} className="text-muted-foreground text-xs">
                  Other students won't see your name. Admins can, so misuse can still be handled.
                </span>
              </span>
              <Switch
                id={`${uid}-anon`}
                aria-describedby={`${uid}-anon-hint`}
                checked={form.isAnonymous}
                onCheckedChange={(v) => set('isAnonymous', v)}
              />
            </div>

            {formError && (
              <Alert variant="error">
                <AlertDescription>{formError}</AlertDescription>
              </Alert>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center justify-end gap-2 border-t bg-background px-4 py-3 md:px-6">
          <Button render={<Link to="/" />} variant="ghost">
            Cancel
          </Button>
          <Button type="submit" loading={Boolean(busy)}>
            Post issue
          </Button>
          <span className="sr-only" aria-live="polite">
            {busy}
          </span>
        </div>
      </form>
    </section>
  )
}
