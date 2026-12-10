// Slide-over for one issue in the queue: department, status, fix photo, flags, merge, reporter.
// Each change saves immediately; destructive ones (remove, ban, merge) ask first.
import { ExternalLinkIcon } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Sheet, SheetPopup } from '@/components/ui/sheet'
import { toastManager } from '@/components/ui/toast'
import { useAuth } from '@/features/auth/AuthProvider'
import { STATUS } from '@/features/feed/status'
import { PhotoTray } from '@/features/report/PhotoTray'
import { uploadIssuePhoto } from '@/features/report/photo'
import { api } from '@/lib/api'
import { floorLabel, timeAgo } from '@/lib/format'
import { useApi } from '@/lib/use-api'
import { cn } from '@/lib/utils'

const STEPS = ['assigned', 'in_progress', 'fixed']
const selectClass =
  'h-9 w-full cursor-pointer rounded-lg border border-input bg-background px-2.5 text-base shadow-xs/5 outline-none ring-ring/24 focus-visible:border-ring focus-visible:ring-[3px] sm:h-8 sm:text-sm dark:bg-input/32'

function Section({ title, children }) {
  return (
    <section className="grid gap-2 border-t px-5 py-4">
      <h3 className="font-medium text-sm">{title}</h3>
      {children}
    </section>
  )
}

export function ManagePanel({ issue, onClose, onChanged }) {
  const { profile } = useAuth()
  const departments = useApi('/lookups/departments').data ?? []
  const [confirm, setConfirm] = useState(null) // 'remove' | 'ban' | 'merge'
  const [mergeCode, setMergeCode] = useState('')
  const [photo, setPhoto] = useState(null)

  async function run(fn, success) {
    try {
      const result = await fn()
      if (success) toastManager.add({ type: 'success', title: success })
      onChanged()
      return result
    } catch (err) {
      toastManager.add({ type: 'error', title: "That didn't save", description: err.message })
      throw err
    }
  }

  const patch = (body, success) =>
    run(() => api(`/admin/issues/${issue.id}`, { method: 'PATCH', body: JSON.stringify(body) }), success).catch(() => {})

  async function addFixPhoto(file) {
    setPhoto({ file, status: 'compressing' })
    try {
      const path = await uploadIssuePhoto(file, profile.id, (s) => setPhoto({ file, status: s }))
      await run(() => api(`/admin/issues/${issue.id}/photos`, { method: 'POST', body: JSON.stringify({ path }) }), 'Fix photo added')
      setPhoto({ file, status: 'done' })
    } catch {
      setPhoto({ file, status: 'error' })
    }
  }

  const mergeId = Number(mergeCode.replace(/\D/g, ''))
  const current = STATUS[issue?.status] ?? STATUS.open

  return (
    <Sheet open={Boolean(issue)} onOpenChange={(open) => !open && onClose()}>
      <SheetPopup side="right" aria-label="Manage issue" className="text-sm">
        {issue && (
          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
            <header className="grid gap-1 px-5 pt-5 pr-12 pb-4">
              <span className="font-mono text-muted-foreground text-xs">
                {issue.code} · priority {issue.priority}
              </span>
              <h2 className="text-pretty font-semibold text-base leading-snug">{issue.title}</h2>
              <p className="text-muted-foreground text-xs">
                {[issue.building, floorLabel(issue.floor), issue.spot].join(' · ')} · {issue.category} · ▲ {issue.upvotes} ·{' '}
                {timeAgo(issue.created_at)}
              </p>
              <Link to={`/issues/${issue.id}`} className="mt-1 inline-flex w-fit items-center gap-1 font-medium text-xs underline-offset-4 hover:underline">
                Open issue page
                <ExternalLinkIcon className="size-3" aria-hidden="true" />
              </Link>
            </header>

            <Section title="Department">
              <select
                aria-label="Department"
                className={selectClass}
                value={issue.department_id ?? ''}
                onChange={(e) => patch({ departmentId: e.target.value ? Number(e.target.value) : null }, 'Department updated')}
              >
                <option value="">Not assigned</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </Section>

            <Section title="Status">
              <p className="text-muted-foreground text-xs">
                Now: <span className="font-medium text-foreground">{current.label}</span>
              </p>
              <div role="group" aria-label="Set status" className="grid grid-cols-3 gap-1">
                {STEPS.map((s) => (
                  <Button
                    key={s}
                    size="sm"
                    variant={issue.status === s ? 'default' : 'outline'}
                    aria-pressed={issue.status === s}
                    disabled={issue.status === s || (s !== 'fixed' && !issue.department_id)}
                    onClick={() => patch({ status: s }, `Marked ${STATUS[s].label.toLowerCase()}`)}
                  >
                    {STATUS[s].label}
                  </Button>
                ))}
              </div>
              {!issue.department_id && <p className="text-muted-foreground text-xs">Pick a department to assign it.</p>}
            </Section>

            <Section title="Fix photo">
              <p className="text-muted-foreground text-xs">Shown to students as proof of the fix.</p>
              <PhotoTray photo={photo} onPick={addFixPhoto} onRetry={() => photo && addFixPhoto(photo.file)} onRemove={() => setPhoto(null)} />
            </Section>

            {issue.report_count > 0 && (
              <Section title={`Flagged by ${issue.report_count} ${issue.report_count === 1 ? 'student' : 'students'}`}>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" onClick={() => run(() => api(`/admin/issues/${issue.id}/dismiss-flags`, { method: 'POST' }), 'Flags dismissed').catch(() => {})}>
                    Keep post
                  </Button>
                  <Button size="sm" variant="destructive-outline" onClick={() => setConfirm('remove')}>
                    Remove post
                  </Button>
                </div>
              </Section>
            )}

            <Section title="Duplicate of another issue?">
              <div className="flex gap-2">
                <Input
                  aria-label="Main issue number"
                  placeholder="CC-0123"
                  value={mergeCode}
                  onChange={(e) => setMergeCode(e.target.value)}
                  className="font-mono"
                />
                <Button size="sm" variant="outline" disabled={!mergeId || mergeId === issue.id} onClick={() => setConfirm('merge')}>
                  Merge
                </Button>
              </div>
            </Section>

            <Section title="Reporter">
              <p className={cn('text-xs', issue.reporter_banned ? 'text-destructive-foreground' : 'text-muted-foreground')}>
                {issue.reporter}
                {issue.is_anonymous && ' (posted anonymously)'} · {issue.reporter_strikes}{' '}
                {issue.reporter_strikes === 1 ? 'strike' : 'strikes'}
                {issue.reporter_banned && ' · banned'}
              </p>
              <div className="flex flex-wrap gap-2">
                {issue.report_count === 0 && (
                  <Button size="sm" variant="destructive-outline" onClick={() => setConfirm('remove')}>
                    Remove post
                  </Button>
                )}
                <Button size="sm" variant={issue.reporter_banned ? 'outline' : 'destructive-outline'} onClick={() => setConfirm('ban')}>
                  {issue.reporter_banned ? 'Unban reporter' : 'Ban reporter'}
                </Button>
              </div>
            </Section>
          </div>
        )}

        {issue && (
          <>
            <ConfirmDialog
              open={confirm === 'remove'}
              onOpenChange={(o) => !o && setConfirm(null)}
              title={`Remove ${issue.code} “${issue.title}”?`}
              description={`It disappears for everyone and counts as a strike for ${issue.reporter} (${issue.reporter_strikes + 1} of 3; at 3 they can no longer post).`}
              confirmLabel="Remove post"
              onConfirm={() =>
                run(async () => {
                  await api(`/admin/issues/${issue.id}/remove`, { method: 'POST' })
                  onClose()
                }, `Removed ${issue.code}`)
              }
            />
            <ConfirmDialog
              open={confirm === 'ban'}
              onOpenChange={(o) => !o && setConfirm(null)}
              title={issue.reporter_banned ? `Unban ${issue.reporter}?` : `Ban ${issue.reporter}?`}
              description={
                issue.reporter_banned
                  ? 'They will be able to post and comment again.'
                  : 'They will no longer be able to post issues or comment. Their existing posts stay up.'
              }
              confirmLabel={issue.reporter_banned ? 'Unban' : 'Ban reporter'}
              destructive={!issue.reporter_banned}
              onConfirm={() =>
                run(
                  () => api(`/admin/users/${issue.reporter_id}/ban`, { method: 'POST', body: JSON.stringify({ banned: !issue.reporter_banned }) }),
                  issue.reporter_banned ? `${issue.reporter} unbanned` : `${issue.reporter} banned`,
                )
              }
            />
            <ConfirmDialog
              open={confirm === 'merge'}
              onOpenChange={(o) => !o && setConfirm(null)}
              title={`Merge ${issue.code} into CC-${String(mergeId).padStart(4, '0')}?`}
              description={`${issue.code} disappears from the feed. Its ${issue.upvotes} votes and its comments move to CC-${String(mergeId).padStart(4, '0')}.`}
              confirmLabel="Merge issues"
              onConfirm={() =>
                run(async () => {
                  await api(`/admin/issues/${issue.id}/merge`, { method: 'POST', body: JSON.stringify({ intoId: mergeId }) })
                  onClose()
                }, `Merged ${issue.code}`)
              }
            />
          </>
        )}
      </SheetPopup>
    </Sheet>
  )
}
