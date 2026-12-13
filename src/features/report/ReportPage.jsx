// Report an issue as a three-step flow, after devl.dev "Step Flow" (MIT):
//   1 Where  (location + category; "already reported here" appears before any writing)
//   2 What   (title, details, photo; the photo uploads in the background)
//   3 Post   (review, anonymity, post)  ->  success card
// Validation shows on blur or Continue and clears on edit; the draft is kept in this browser.
// A QR sticker opens /report?spot=ID: that spot (building, floor, spot) is filled in for them.
import { ArrowBigUpIcon, ArrowLeftIcon, ArrowRightIcon, CheckIcon, PlusIcon } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { StepIndicator } from '@/components/step-indicator'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { SimpleSelect } from '@/components/ui/simple-select'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { useAuth } from '@/features/auth/AuthProvider'
import { PageHeader, PageTitle } from '@/features/shell/PageHeader'
import { api } from '@/lib/api'
import { floorLabel, timeAgo } from '@/lib/format'
import { MAX_PHOTO_INPUT } from '@/lib/image'
import { useApi } from '@/lib/use-api'
import { uploadIssuePhoto } from './photo'
import { PhotoTray } from './PhotoTray'

const STEPS = ['Where', 'What', 'Post']
const DRAFT_KEY = 'campuscare:report-draft'
const EMPTY = { buildingId: '', floor: '', spotId: '', categoryId: '', title: '', description: '', landmark: '', isAnonymous: false }
const STEP_FIELDS = [['location', 'categoryId'], ['title'], []]

// An abandoned draft (someone starts an anonymous complaint and leaves) shouldn't linger on a
// shared device, so a draft expires 2 hours after its last edit.
const DRAFT_TTL = 2 * 60 * 60 * 1000

function loadDraft() {
  try {
    const saved = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? '{}')
    if (!saved.savedAt || Date.now() - saved.savedAt > DRAFT_TTL) {
      localStorage.removeItem(DRAFT_KEY)
      return EMPTY
    }
    const { savedAt: _savedAt, ...form } = saved
    return { ...EMPTY, ...form }
  } catch {
    return EMPTY
  }
}

function saveDraft(value) {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify({ ...value, savedAt: Date.now() }))
  } catch {
    // storage blocked: the form still works, it just isn't remembered
  }
}

function Heading({ children, sub }) {
  return (
    <div className="grid gap-1">
      <h2 className="font-heading font-semibold text-base">{children}</h2>
      <p className="text-muted-foreground text-sm">{sub}</p>
    </div>
  )
}

function Label({ htmlFor, children, optional }) {
  return (
    <label htmlFor={htmlFor} className="font-medium text-sm">
      {children}
      {optional && <span className="font-normal text-muted-foreground"> (optional)</span>}
    </label>
  )
}

function ErrorText({ id, children }) {
  return (
    <AnimatePresence initial={false}>
      {children && (
        <motion.p
          id={id}
          role="alert"
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 500, damping: 40 }}
          className="overflow-hidden text-destructive-foreground text-xs"
        >
          <span className="block pt-1.5">{children}</span>
        </motion.p>
      )}
    </AnimatePresence>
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
    <div role="region" aria-label="Already reported here" className="rounded-xl border bg-background p-3 dark:bg-input/32">
      <p className="font-medium text-sm">Already reported here</p>
      <p className="mt-0.5 text-muted-foreground text-xs">If it's the same problem, add your vote instead of posting again.</p>
      <ul className="mt-3 flex flex-col gap-2">
        {issues.map((i) => (
          <li key={i.id} className="flex items-center gap-3">
            <span className="min-w-0 flex-1">
              <Link to={`/issues/${i.id}`} className="block truncate font-medium text-sm hover:underline">
                {i.title}
              </Link>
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

function Summary({ rows, onEdit }) {
  return (
    <dl className="divide-y rounded-xl border">
      {rows.map(({ label, value, step }) => (
        <div key={label} className="flex items-start gap-3 px-3 py-2.5">
          <dt className="w-20 shrink-0 text-muted-foreground text-sm">{label}</dt>
          <dd className="min-w-0 flex-1 text-pretty text-sm [overflow-wrap:anywhere]">{value}</dd>
          <button
            type="button"
            onClick={() => onEdit(step)}
            aria-label={`Change ${label.toLowerCase()}`}
            className="relative shrink-0 cursor-pointer rounded font-medium text-sm underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:after:absolute pointer-coarse:after:-inset-3"
          >
            Change
          </button>
        </div>
      ))}
    </dl>
  )
}

function Success({ created, onAnother }) {
  return (
    <div className="grid justify-items-center gap-4 py-6 text-center md:p-6">
      <motion.span
        initial={{ scale: 0.6, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 380, damping: 24 }}
        className="flex size-14 items-center justify-center rounded-full bg-success text-white"
      >
        <CheckIcon className="size-7" strokeWidth={3} aria-hidden="true" />
      </motion.span>
      <div className="grid gap-1">
        <h2 className="font-heading font-semibold text-base">Posted {created.code}</h2>
        <p className="text-pretty text-muted-foreground text-sm">It's on the campus board now. Follow its progress in My issues.</p>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        <Button render={<Link to={`/issues/${created.id}`} />}>View issue</Button>
        <Button variant="outline" onClick={onAnother}>
          <PlusIcon aria-hidden="true" />
          Report another
        </Button>
      </div>
    </div>
  )
}

export function ReportPage() {
  const reduce = useReducedMotion()
  const uid = useId()
  const [step, setStep] = useState(0)
  const [direction, setDirection] = useState(1)
  const [form, setForm] = useState(loadDraft)
  const [touched, setTouched] = useState({})
  const [photo, setPhoto] = useState(null) // { file, status, path }
  const [photoError, setPhotoError] = useState(null)
  const [posting, setPosting] = useState(false)
  const [formError, setFormError] = useState(null)
  const [created, setCreated] = useState(null)
  const upload = useRef(null) // { file, promise } for the photo currently uploading

  const locations = useApi('/lookups/locations')
  const buildings = locations.data ?? []
  const [params, setParams] = useSearchParams()
  const sticker = params.get('spot')
  const [stickerNote, setStickerNote] = useState(null)
  const categories = useApi('/lookups/categories').data ?? []
  const banned = Boolean(useAuth()?.profile?.banned) // suspended: can't post, so show a notice not the form

  useEffect(() => saveDraft(form), [form])

  // Scanned a sticker: fill in its spot once the list has loaded, then tidy the address.
  useEffect(() => {
    if (!sticker || !locations.data) return
    const b = locations.data.find((x) => x.spots.some((s) => String(s.id) === sticker))
    const s = b?.spots.find((x) => String(x.id) === sticker)
    if (s) setForm((f) => ({ ...f, buildingId: String(b.id), floor: String(s.floor), spotId: String(s.id) }))
    setStickerNote(s ? null : "This sticker's spot isn't on the list any more. Pick where you are below.")
    setParams({}, { replace: true })
  }, [sticker, locations.data, setParams])

  const building = buildings.find((b) => String(b.id) === form.buildingId)
  const floors = building ? [...new Set(building.spots.map((s) => s.floor))].sort((a, b) => a - b) : []
  const spots = building ? building.spots.filter((s) => String(s.floor) === form.floor) : []
  const spot = spots.find((s) => String(s.id) === form.spotId)
  const category = categories.find((c) => String(c.id) === form.categoryId)

  const errors = {
    location: !form.spotId ? 'Pick the building, floor and spot.' : null,
    categoryId: !form.categoryId ? 'Pick what kind of problem it is.' : null,
    title: form.title.trim().length < 3 ? 'Give it a short title, at least 3 characters.' : null,
  }
  const show = (field) => (touched[field] ? errors[field] : null)
  const set = (field, value) => {
    setForm((f) => ({ ...f, [field]: value }))
    setTouched((t) => ({ ...t, [field]: false })) // editing clears the error until the next blur
  }
  const blur = (field) => () => setTouched((t) => ({ ...t, [field]: true }))

  // --- photo: uploads in the background as soon as it's picked -----------------------
  function startUpload(file) {
    setPhoto({ file, status: 'compressing' })
    const promise = uploadIssuePhoto(file, (stage) =>
      setPhoto((p) => (p?.file === file ? { ...p, status: stage } : p)),
    )
    upload.current = { file, promise }
    promise.then(
      (path) => setPhoto((p) => (p?.file === file ? { ...p, status: 'done', path } : p)),
      () => setPhoto((p) => (p?.file === file ? { ...p, status: 'error' } : p)),
    )
  }
  function pickPhoto(file) {
    if (!file.type.startsWith('image/')) return setPhotoError('Choose a photo (JPG, PNG or HEIC from your camera).')
    if (file.size > MAX_PHOTO_INPUT) return setPhotoError('That photo is over 15 MB. Choose a smaller one.')
    setPhotoError(null)
    startUpload(file)
  }
  function removePhoto() {
    upload.current = null
    setPhoto(null)
  }

  // --- steps -------------------------------------------------------------------------
  const go = (to) => {
    setDirection(to > step ? 1 : -1)
    setStep(to)
    setFormError(null)
  }

  async function submit(e) {
    e.preventDefault()
    const missing = STEP_FIELDS[step].filter((f) => errors[f])
    if (missing.length) {
      setTouched((t) => ({ ...t, ...Object.fromEntries(missing.map((f) => [f, true])) }))
      document.getElementById(`${uid}-${missing[0]}`)?.focus()
      return
    }
    if (step < STEPS.length - 1) return go(step + 1)
    await post()
  }

  async function post() {
    setPosting(true)
    setFormError(null)
    try {
      let photoPath
      if (photo) {
        photoPath = photo.path ?? (await upload.current?.promise.catch(() => null))
        if (!photoPath) throw new Error('The photo did not upload. Retry it in step 2, or remove it to post without a photo.')
      }
      const result = await api('/issues', {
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
      saveDraft({ ...EMPTY, buildingId: form.buildingId }) // keep the building as next default
      setDirection(1)
      setCreated(result)
    } catch (err) {
      setFormError(err.message)
    } finally {
      setPosting(false)
    }
  }

  function reportAnother() {
    setForm({ ...EMPTY, buildingId: form.buildingId })
    setTouched({})
    removePhoto()
    setCreated(null)
    setDirection(-1)
    setStep(0)
  }

  // Card grows or shrinks to fit the step (from Step Flow).
  const contentRef = useRef(null)
  const [height, setHeight] = useState('auto')
  useLayoutEffect(() => {
    const el = contentRef.current
    if (!el) return
    const observer = new ResizeObserver(() => setHeight(el.offsetHeight))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  // Move focus to the first field of a new step (keyboard and screen-reader users).
  const stepKey = created ? 'done' : `step-${step}`
  const shownKey = useRef(stepKey)
  useEffect(() => {
    if (shownKey.current === stepKey) return
    const t = window.setTimeout(() => {
      shownKey.current = stepKey
      contentRef.current?.querySelector(`[data-step="${stepKey}"]`)?.querySelector('select, input, textarea, button, a')?.focus({ preventScroll: true })
    }, 60)
    return () => clearTimeout(t)
  }, [stepKey])

  const slide = {
    enter: (d) => ({ x: reduce ? 0 : d * 48, opacity: 0, filter: reduce ? 'none' : 'blur(4px)' }),
    center: { x: 0, opacity: 1, filter: 'blur(0px)' },
    exit: (d) => ({ x: reduce ? 0 : d * -48, opacity: 0, filter: reduce ? 'none' : 'blur(4px)' }),
  }

  const where = building && spot ? [building.name, floorLabel(spot.floor), spot.name, form.landmark.trim()].filter(Boolean).join(' · ') : ''

  if (banned) {
    return (
      <section aria-label="Report an issue" className="flex min-h-0 flex-1 flex-col">
        <PageHeader title="Report an issue" />
        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto flex w-full max-w-xl flex-col px-4 py-8">
            <Alert variant="warning">
              <AlertDescription>
                Your account is suspended, so you can't report new issues right now. You can still read everything on campus. Contact an admin if you think this is a mistake.
              </AlertDescription>
            </Alert>
          </div>
        </div>
      </section>
    )
  }

  return (
    <section aria-label="Report an issue" className="flex min-h-0 flex-1 flex-col">
      <PageHeader title="Report an issue" />

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex w-full max-w-xl flex-col px-4 py-4 md:py-8">
          {/* Phones: the top bar already names the page, so the big title is for screen readers only */}
          <PageTitle title="Report an issue" intro="Three quick steps. Everyone on campus will see it." className="mb-5 max-md:sr-only" />
          {/* Card frame on wider screens only: on phones the form uses the full width */}
          <div className="w-full overflow-hidden md:rounded-2xl md:border md:bg-card md:shadow-xs/5">
            <div className="border-b pt-1 pb-4 md:px-6 md:pt-5">
              <StepIndicator steps={STEPS} current={created ? STEPS.length : step} />
            </div>

            <motion.div
              animate={{ height }}
              initial={false}
              transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 300, damping: 32 }}
              className="relative overflow-hidden"
            >
              <div ref={contentRef}>
                <AnimatePresence custom={direction} initial={false} mode="popLayout">
                  <motion.div
                    key={stepKey}
                    data-step={stepKey}
                    custom={direction}
                    variants={slide}
                    initial="enter"
                    animate="center"
                    exit="exit"
                    transition={{ type: 'spring', stiffness: 380, damping: 34 }}
                  >
                    {created ? (
                      <Success created={created} onAnother={reportAnother} />
                    ) : (
                      <form noValidate onSubmit={submit} className="grid gap-4 py-4 md:gap-5 md:p-6">
                        {step === 0 && (
                          <>
                            <Heading sub="Pick the exact spot so the right team can find it.">Where is the problem?</Heading>
                            {stickerNote && (
                              <Alert variant="warning">
                                <AlertDescription>{stickerNote}</AlertDescription>
                              </Alert>
                            )}
                            <fieldset className="grid gap-2">
                              <legend className="mb-2 font-medium text-sm">Location</legend>
                              <div className="grid gap-2 sm:grid-cols-3">
                                <SimpleSelect
                                  id={`${uid}-location`}
                                  aria-label="Building"
                                  aria-invalid={show('location') ? true : undefined}
                                  aria-describedby={show('location') ? `${uid}-location-error` : undefined}
                                  className="min-w-0"
                                  placeholder="Building"
                                  value={form.buildingId}
                                  onValueChange={(v) => setForm((f) => ({ ...f, buildingId: v, floor: '', spotId: '' }))}
                                  options={buildings.map((b) => ({ value: String(b.id), label: b.name }))}
                                />
                                <SimpleSelect
                                  aria-label="Floor"
                                  className="min-w-0"
                                  placeholder="Floor"
                                  disabled={!building}
                                  value={form.floor}
                                  onValueChange={(v) => setForm((f) => ({ ...f, floor: v, spotId: '' }))}
                                  options={floors.map((fl) => ({ value: String(fl), label: floorLabel(fl) }))}
                                />
                                <SimpleSelect
                                  aria-label="Spot"
                                  aria-invalid={show('location') ? true : undefined}
                                  className="min-w-0"
                                  placeholder="Spot"
                                  disabled={form.floor === ''}
                                  value={form.spotId}
                                  onValueChange={(v) => {
                                    setForm((f) => ({ ...f, spotId: v }))
                                    setTouched((t) => ({ ...t, location: false }))
                                  }}
                                  onClose={blur('location')}
                                  options={spots.map((s) => ({ value: String(s.id), label: s.name }))}
                                />
                              </div>
                              <ErrorText id={`${uid}-location-error`}>{show('location')}</ErrorText>
                            </fieldset>

                            <div className="grid gap-2">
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

                            <div className="grid gap-2">
                              <Label htmlFor={`${uid}-categoryId`}>What kind of problem?</Label>
                              <div>
                                <SimpleSelect
                                  id={`${uid}-categoryId`}
                                  aria-invalid={show('categoryId') ? true : undefined}
                                  aria-describedby={show('categoryId') ? `${uid}-categoryId-error` : undefined}
                                  placeholder="Choose a category"
                                  value={form.categoryId}
                                  onValueChange={(v) => set('categoryId', v)}
                                  onClose={blur('categoryId')}
                                  options={categories.map((c) => ({ value: String(c.id), label: c.name }))}
                                />
                                <ErrorText id={`${uid}-categoryId-error`}>{show('categoryId')}</ErrorText>
                              </div>
                            </div>

                            <SimilarIssues spotId={form.spotId} categoryId={form.categoryId} />
                          </>
                        )}

                        {step === 1 && (
                          <>
                            <Heading sub="A short title and a photo help it get fixed faster.">What's wrong?</Heading>
                            <div className="grid gap-2">
                              <div className="flex items-baseline justify-between gap-2">
                                <Label htmlFor={`${uid}-title`}>Title</Label>
                                <span className="text-muted-foreground text-xs tabular-nums">{form.title.length}/120</span>
                              </div>
                              <div>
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
                                <ErrorText id={`${uid}-title-error`}>{show('title')}</ErrorText>
                              </div>
                            </div>
                            <div className="grid gap-2">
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
                                rows={3}
                                placeholder="Since this morning, water on the floor near the sinks"
                                onChange={(e) => set('description', e.target.value)}
                              />
                            </div>
                            <div className="grid gap-2">
                              <span className="font-medium text-sm">
                                Photo <span className="font-normal text-muted-foreground">(optional)</span>
                              </span>
                              <PhotoTray
                                photo={photo}
                                error={photoError}
                                onPick={pickPhoto}
                                onRetry={() => photo && startUpload(photo.file)}
                                onRemove={removePhoto}
                              />
                            </div>
                          </>
                        )}

                        {step === 2 && (
                          <>
                            <Heading sub="Check it once. Students and staff will see this.">Ready to post</Heading>
                            <Summary
                              onEdit={go}
                              rows={[
                                { label: 'Where', value: where, step: 0 },
                                { label: 'Category', value: category?.name, step: 0 },
                                { label: 'Title', value: form.title.trim(), step: 1 },
                                { label: 'Details', value: form.description.trim() || <span className="text-muted-foreground">None</span>, step: 1 },
                                {
                                  label: 'Photo',
                                  value: photo ? (photo.status === 'error' ? <span className="text-destructive-foreground">Upload failed</span> : 'Added') : <span className="text-muted-foreground">None</span>,
                                  step: 1,
                                },
                              ]}
                            />
                            <div className="flex items-start justify-between gap-4 rounded-xl border bg-background p-3 dark:bg-input/32">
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
                          </>
                        )}

                        <div className="flex items-center justify-between pt-1">
                          {step > 0 ? (
                            <Button type="button" variant="ghost" onClick={() => go(step - 1)}>
                              <ArrowLeftIcon aria-hidden="true" />
                              Back
                            </Button>
                          ) : (
                            <span className="text-muted-foreground text-xs tabular-nums">
                              Step {step + 1} of {STEPS.length}
                            </span>
                          )}
                          <Button type="submit" loading={posting}>
                            {step === STEPS.length - 1 ? 'Post issue' : 'Next'}
                            {step < STEPS.length - 1 && <ArrowRightIcon aria-hidden="true" />}
                          </Button>
                        </div>
                      </form>
                    )}
                  </motion.div>
                </AnimatePresence>
              </div>
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  )
}
