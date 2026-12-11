// Details for one person, after devl.dev "Admin Users" drawer: who they are, their numbers, and
// a timeline of what they posted (removed posts included), with the actions at the bottom.
import { CircleSlashIcon, FileTextIcon, MailIcon, ShieldCheckIcon, ShieldIcon, UserRoundCheckIcon, UserRoundXIcon } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { Sheet, SheetPopup } from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { STATUS } from '@/features/feed/status'
import { ago } from '@/lib/format'
import { useApi } from '@/lib/use-api'
import { cn } from '@/lib/utils'
import { PersonAvatar, press } from './parts'
import { SkeletonSweep } from '@/components/skeleton-sweep'

const ACTION = {
  promote: { label: 'Make admin', icon: ShieldCheckIcon, variant: 'outline' },
  demote: { label: 'Remove admin access', icon: ShieldIcon, variant: 'destructive-outline' },
  ban: { label: 'Ban', icon: UserRoundXIcon, variant: 'destructive-outline' },
  unban: { label: 'Unban', icon: UserRoundCheckIcon, variant: 'outline' },
  revoke: { label: 'Revoke invite', icon: UserRoundXIcon, variant: 'destructive-outline' },
}

function Fact({ label, children }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-medium tabular-nums">{children}</dd>
    </div>
  )
}

function Body({ person, me, actions, onAction, rolePill, statusTag }) {
  const details = useApi(person.invite ? null : `/admin/users/${person.id}`)
  const d = details.data

  // Timeline: each post (removed ones marked), and the ban, newest first.
  const timeline = d
    ? [
        ...(d.recent ?? []).map((p) => ({
          key: `p${p.id}`,
          icon: p.status === 'removed' ? CircleSlashIcon : FileTextIcon,
          text: (
            <>
              {p.status === 'removed' ? 'Post removed: ' : 'Posted '}
              <Link to={`/issues/${p.id}`} className="font-medium underline-offset-4 hover:underline">
                {p.title}
              </Link>
              {p.status !== 'removed' && <span className="text-muted-foreground"> · {STATUS[p.status]?.label ?? p.status}</span>}
            </>
          ),
          when: p.created_at,
        })),
        ...(d.banned_at ? [{ key: 'ban', icon: UserRoundXIcon, text: 'Banned from posting and commenting', when: d.banned_at }] : []),
      ].sort((a, b) => new Date(b.when) - new Date(a.when))
    : []

  return (
          <>
            <div className="flex h-12 shrink-0 items-center border-b px-5">
              <span className="font-medium text-muted-foreground text-xs">{person.invite ? 'Invite' : 'Person details'}</span>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto">
              <div className="flex flex-col gap-6 p-5">
                <div className="flex items-center gap-4">
                  <PersonAvatar person={person} size="size-14" />
                  <div className="flex min-w-0 flex-col gap-1">
                    <h2 className="truncate font-heading font-semibold text-lg">{person.name || person.email}</h2>
                    <span className="truncate text-muted-foreground">{person.invite ? `${person.invited_by ? `Invited by ${person.invited_by}` : 'Invited at setup'} · hasn't signed in yet` : person.email}</span>
                    <span className="flex items-center gap-2">
                      {rolePill}
                      {statusTag}
                    </span>
                  </div>
                </div>

                {person.invite ? (
                  <p className="flex items-start gap-2 rounded-xl border bg-card p-4 text-muted-foreground text-xs leading-5">
                    <MailIcon className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                    {person.email} becomes an admin the first time they sign in with Google. Invited {ago(person.invited_at)}.
                  </p>
                ) : (
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-xl border bg-card p-4 text-xs">
                    <Fact label="Posts">{person.posts}</Fact>
                    <Fact label="Strikes">{person.role === 'admin' ? '—' : `${person.strikes} of 3`}</Fact>
                    <Fact label="Last post">{person.last_post_at ? ago(person.last_post_at) : 'Never'}</Fact>
                    <Fact label="Banned">{d?.banned_at ? ago(d.banned_at) : 'No'}</Fact>
                  </dl>
                )}

                {!person.invite && (
                  <section className="flex flex-col gap-3">
                    <h3 className="font-medium text-muted-foreground text-xs">Activity</h3>
                    {details.loading && (
                      <SkeletonSweep aria-label="Loading activity" className="flex flex-col gap-3">
                        <Skeleton className="h-5 w-3/4" />
                        <Skeleton className="h-5 w-2/3" />
                      </SkeletonSweep>
                    )}
                    {d && timeline.length === 0 && <p className="text-muted-foreground text-xs">Hasn't posted anything yet.</p>}
                    {timeline.length > 0 && (
                      <ol className="relative flex flex-col gap-4">
                        <span aria-hidden="true" className="absolute top-3 bottom-3 left-[13px] w-px bg-border" />
                        {timeline.map((t) => (
                          <li key={t.key} className="relative flex gap-3">
                            <span
                              className={cn(
                                'relative flex size-7 shrink-0 items-center justify-center rounded-full border bg-background text-muted-foreground [&_svg]:size-3.5',
                                t.icon !== FileTextIcon && 'text-destructive-foreground',
                              )}
                            >
                              <t.icon aria-hidden="true" />
                            </span>
                            <span className="flex min-w-0 flex-col gap-0.5 pt-1">
                              <span className="text-pretty text-xs leading-5">{t.text}</span>
                              <span className="text-muted-foreground text-xs tabular-nums">{ago(t.when)}</span>
                            </span>
                          </li>
                        ))}
                      </ol>
                    )}
                  </section>
                )}
              </div>
            </div>
            {person.id !== me && (
              <div className="flex shrink-0 gap-2 border-t p-4">
                {actions.map((kind) => {
                  const a = ACTION[kind]
                  return (
                    <Button key={kind} variant={a.variant} className={cn('flex-1', press)} onClick={() => onAction(kind)}>
                      <a.icon aria-hidden="true" />
                      {a.label}
                    </Button>
                  )
                })}
              </div>
            )}
          </>
  )
}

// The body remounts (and refetches) when the person's role or ban changes, so the timeline
// stays true after acting from the drawer, without replaying the slide-in.
export function PersonDrawer({ person, open, onOpenChange, ...rest }) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetPopup side="right" aria-label={person ? `${person.name || person.email} details` : 'Details'} className="text-sm">
        {person && <Body key={`${person.id}:${person.role}:${person.banned}`} person={person} {...rest} />}
      </SheetPopup>
    </Sheet>
  )
}
