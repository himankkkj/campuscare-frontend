// Admin > People, after devl.dev "Admin Users": who uses CampusCare, who can manage it, and who
// is banned. Stats on top, segmented filters, search, a sortable table with a menu per person,
// and an invite dialog for new admins. Every change that takes something away asks first.
import { EllipsisIcon, SearchIcon, ShieldCheckIcon, ShieldIcon, UserPlusIcon, UserRoundCheckIcon, UserRoundXIcon, UsersIcon } from 'lucide-react'
import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import { Menu, MenuItem, MenuPopup, MenuSeparator, MenuTrigger } from '@/components/ui/menu'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { toastManager } from '@/components/ui/toast'
import { useAuth } from '@/features/auth/AuthProvider'
import { initials } from '@/features/shell/AccountMenu'
import { PAGE, PageHeader, PageTitle } from '@/features/shell/PageHeader'
import { api } from '@/lib/api'
import { timeAgo } from '@/lib/format'
import { useApi } from '@/lib/use-api'
import { cn } from '@/lib/utils'
import { InviteDialog } from './InviteDialog'
import { SortHeader, Segmented, StatStrip } from './parts'

const TABS = [
  { id: 'all', label: 'All' },
  { id: 'students', label: 'Students' },
  { id: 'admins', label: 'Admins' },
  { id: 'banned', label: 'Banned' },
  { id: 'invited', label: 'Invited' },
]
const IN_TAB = {
  all: () => true,
  students: (p) => p.role === 'student' && !p.invite,
  admins: (p) => p.role === 'admin' && !p.invite,
  banned: (p) => p.banned,
  invited: (p) => p.invite,
}
const SORTERS = {
  name: (a, b) => (a.name || a.email).localeCompare(b.name || b.email),
  strikes: (a, b) => a.strikes - b.strikes,
  last_post: (a, b) => new Date(a.last_post_at ?? 0) - new Date(b.last_post_at ?? 0),
}

function Person({ person, me }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <Avatar className={cn('size-8 shrink-0', person.banned && 'opacity-70 grayscale')}>
        <AvatarFallback className={cn('text-xs', person.role === 'admin' ? 'bg-brand/20 text-brand-ink' : 'bg-muted')}>
          {initials(person.name || person.email)}
        </AvatarFallback>
      </Avatar>
      <div className="flex min-w-0 flex-col">
        <span className="flex items-center gap-1.5 truncate font-medium">
          <span className="truncate">{person.name || person.email}</span>
          {me && <span className="font-normal text-muted-foreground text-xs">you</span>}
        </span>
        <span className="truncate text-muted-foreground text-xs">{person.invite ? "Hasn't signed in yet" : person.email}</span>
      </div>
    </div>
  )
}

function RolePill({ role }) {
  return (
    <span
      className={cn(
        'inline-flex h-6 items-center gap-1 rounded-full px-2.5 font-medium text-xs',
        role === 'admin' ? 'bg-brand/16 text-brand-ink' : 'bg-muted text-foreground/80',
      )}
    >
      {role === 'admin' && <ShieldIcon className="size-3" aria-hidden="true" />}
      {role === 'admin' ? 'Admin' : 'Student'}
    </span>
  )
}

function StatusTag({ person }) {
  const [dot, label, text] = person.invite
    ? ['bg-info', `Invited ${timeAgo(person.invited_at)}`, 'text-info-foreground']
    : person.banned
      ? ['bg-destructive', 'Banned', 'text-destructive-foreground']
      : ['bg-success', 'Active', 'text-foreground']
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-xs', text)}>
      <span className={cn('size-1.5 shrink-0 rounded-full', dot)} aria-hidden="true" />
      {label}
    </span>
  )
}

export function PeoplePage() {
  const { profile } = useAuth()
  const people = useApi('/admin/people')
  const [params, setParams] = useSearchParams()
  const tab = TABS.some((t) => t.id === params.get('show')) ? params.get('show') : 'all'
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState({ key: 'name', dir: 1 })
  const [inviting, setInviting] = useState(false)
  const [confirm, setConfirm] = useState(null) // { kind, person }; kept while the dialog animates out
  const [confirmOpen, setConfirmOpen] = useState(false)

  const everyone = [
    ...(people.data?.people ?? []),
    ...(people.data?.invites ?? []).map((i) => ({ ...i, id: `invite:${i.email}`, name: '', role: 'admin', invite: true, strikes: 0, posts: 0 })),
  ]
  const counts = Object.fromEntries(TABS.map((t) => [t.id, everyone.filter(IN_TAB[t.id]).length]))
  const q = query.trim().toLowerCase()
  const shown = everyone
    .filter(IN_TAB[tab])
    .filter((p) => !q || `${p.name} ${p.email}`.toLowerCase().includes(q))
    .sort((a, b) => SORTERS[sort.key](a, b) * sort.dir || SORTERS.name(a, b))
  const showTab = (id) => setParams(id === 'all' ? {} : { show: id })

  const accounts = people.data?.people ?? []
  const withStrikes = accounts.filter((p) => p.role === 'student' && p.strikes > 0).length

  async function run(request, success) {
    try {
      await request()
      toastManager.add({ type: 'success', title: success })
      people.reload()
    } catch (err) {
      toastManager.add({ type: 'error', title: "That didn't save", description: err.message })
    }
  }

  async function invite(emails) {
    try {
      const r = await api('/admin/invites', { method: 'POST', body: JSON.stringify({ emails }) })
      const parts = [
        r.promoted.length && `${r.promoted.length} promoted now`,
        r.invited.length && `${r.invited.length} invited`,
        r.already.length && `${r.already.length} already admin`,
      ].filter(Boolean)
      toastManager.add({ type: 'success', title: parts.join(', ') })
      people.reload()
    } catch (err) {
      toastManager.add({ type: 'error', title: "Invites weren't sent", description: err.message })
      throw err
    }
  }

  const ACTIONS = {
    promote: (p) => ({
      title: `Make ${p.name} an admin?`,
      description: 'They will be able to assign issues, mark them fixed, remove posts and ban students.',
      confirmLabel: 'Make admin',
      destructive: false,
      onConfirm: () => run(() => api(`/admin/users/${p.id}/role`, { method: 'POST', body: JSON.stringify({ role: 'admin' }) }), `${p.name} is now an admin`),
    }),
    demote: (p) => ({
      title: `Remove admin access for ${p.name}?`,
      description: 'They keep their account as a student and lose access to the priority queue and this page.',
      confirmLabel: 'Remove admin access',
      onConfirm: () => run(() => api(`/admin/users/${p.id}/role`, { method: 'POST', body: JSON.stringify({ role: 'student' }) }), `${p.name} is no longer an admin`),
    }),
    ban: (p) => ({
      title: `Ban ${p.name}?`,
      description: 'They will no longer be able to post issues or comment. Their existing posts stay up.',
      confirmLabel: 'Ban student',
      onConfirm: () => run(() => api(`/admin/users/${p.id}/ban`, { method: 'POST', body: JSON.stringify({ banned: true }) }), `${p.name} banned`),
    }),
    unban: (p) => ({
      title: `Unban ${p.name}?`,
      description: 'They will be able to post and comment again. Their strikes stay on record.',
      confirmLabel: 'Unban',
      destructive: false,
      onConfirm: () => run(() => api(`/admin/users/${p.id}/ban`, { method: 'POST', body: JSON.stringify({ banned: false }) }), `${p.name} unbanned`),
    }),
    revoke: (p) => ({
      title: `Revoke the invite for ${p.email}?`,
      description: "They won't become an admin when they sign in. You can invite them again later.",
      confirmLabel: 'Revoke invite',
      onConfirm: () => run(() => api(`/admin/invites/${encodeURIComponent(p.email)}`, { method: 'DELETE' }), 'Invite revoked'),
    }),
  }

  const actionsFor = (p) =>
    p.invite ? ['revoke'] : p.role === 'admin' ? ['demote'] : ['promote', p.banned ? 'unban' : 'ban']

  const rowMenu = (p) =>
    p.id === profile.id ? (
      <span className="block size-8" />
    ) : (
      <Menu>
        <MenuTrigger aria-label={`Actions for ${p.name || p.email}`} render={<Button size="icon-sm" variant="ghost" />}>
          <EllipsisIcon />
        </MenuTrigger>
        <MenuPopup align="end" className="w-52">
          {actionsFor(p).map((kind, i) => {
            const Icon = { promote: ShieldCheckIcon, demote: ShieldIcon, ban: UserRoundXIcon, unban: UserRoundCheckIcon, revoke: UserRoundXIcon }[kind]
            const label = { promote: 'Make admin', demote: 'Remove admin access', ban: 'Ban student', unban: 'Unban', revoke: 'Revoke invite' }[kind]
            const destructive = ['demote', 'ban', 'revoke'].includes(kind)
            return [
              i > 0 && destructive && <MenuSeparator key={`sep-${kind}`} />,
              <MenuItem key={kind} variant={destructive ? 'destructive' : undefined} onClick={() => {
                  setConfirm({ kind, person: p })
                  setConfirmOpen(true)
                }}>
                <Icon aria-hidden="true" />
                {label}
              </MenuItem>,
            ]
          })}
        </MenuPopup>
      </Menu>
    )

  const dialog = confirm && ACTIONS[confirm.kind](confirm.person)

  return (
    <section aria-label="People" className="flex min-h-0 flex-1 flex-col">
      <PageHeader title="People" crumbs={[{ label: 'Admin' }]} />

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className={cn(PAGE, 'max-w-5xl gap-5')}>
          <PageTitle icon={<UsersIcon className="size-4" aria-hidden="true" />} title="People" intro="Who uses CampusCare, who can manage it, and who is banned.">
            <Button onClick={() => setInviting(true)}>
              <UserPlusIcon aria-hidden="true" />
              Invite admins
            </Button>
          </PageTitle>

          <StatStrip
            stats={[
              { label: 'Students', value: people.data ? counts.students : '–', note: `${withStrikes} with strikes`, onClick: () => showTab('students') },
              {
                label: 'Admins',
                value: people.data ? counts.admins : '–',
                note: counts.invited ? `${counts.invited} ${counts.invited === 1 ? 'invite' : 'invites'} pending` : 'No invites pending',
                onClick: () => showTab(counts.invited ? 'invited' : 'admins'),
              },
              {
                label: 'Banned',
                value: people.data ? counts.banned : '–',
                tone: counts.banned ? 'text-destructive-foreground' : undefined,
                note: 'Cannot post or comment',
                onClick: () => showTab('banned'),
              },
            ]}
          />

          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <Segmented id="people-tab" label="Show" value={tab} onChange={showTab} tabs={TABS.map((t) => ({ ...t, count: people.data ? counts[t.id] : undefined }))} />
            <InputGroup className="lg:ms-auto lg:w-60">
              <InputGroupAddon>
                <SearchIcon />
              </InputGroupAddon>
              <InputGroupInput aria-label="Search people" type="search" placeholder="Name or email" value={query} onChange={(e) => setQuery(e.target.value)} />
            </InputGroup>
          </div>

          <div className="overflow-hidden rounded-xl border bg-card">
            {people.loading && (
              <div aria-busy="true" aria-label="Loading people" className="divide-y">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="flex items-center gap-3 px-4 py-3">
                    <Skeleton className="size-8 rounded-full" />
                    <div className="flex flex-1 flex-col gap-1.5">
                      <Skeleton className="h-4 w-40" />
                      <Skeleton className="h-3 w-56" />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {people.error && <p className="px-4 py-6 text-destructive-foreground text-sm">Couldn't load people. Check your connection and refresh.</p>}

            {!people.loading && !people.error && shown.length === 0 && (
              <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
                <p className="font-medium">{q ? `Nobody matches “${query.trim()}”` : tab === 'banned' ? 'Nobody is banned' : tab === 'invited' ? 'No invites pending' : 'Nobody here yet'}</p>
                {(q || tab !== 'all') && (
                  <Button size="sm" variant="outline" onClick={() => {
                      setQuery('')
                      showTab('all')
                    }}>
                    Show everyone
                  </Button>
                )}
              </div>
            )}

            {shown.length > 0 && (
              <>
                {/* Phones: a list */}
                <ul aria-label="People" className="divide-y md:hidden">
                  {shown.map((p) => (
                    <li key={p.id} className="flex items-center gap-3 px-4 py-3">
                      <div className="min-w-0 flex-1">
                        <Person person={p} me={p.id === profile.id} />
                        <div className="mt-1.5 flex flex-wrap items-center gap-2 ps-11">
                          <RolePill role={p.role} />
                          <StatusTag person={p} />
                          {p.strikes > 0 && <span className="text-muted-foreground text-xs">{p.strikes} strikes</span>}
                        </div>
                      </div>
                      {rowMenu(p)}
                    </li>
                  ))}
                </ul>

                {/* Tablets and up: a table */}
                <Table aria-label="People" className="table-fixed" render={<div className="relative hidden w-full overflow-x-auto md:block" />}>
                  <TableHeader>
                    <TableRow className="bg-muted/30 hover:bg-muted/30 [&_th]:h-9 [&_th]:font-medium [&_th]:text-muted-foreground [&_th]:text-xs">
                      <TableHead className="ps-4">
                        <SortHeader id="name" label="Person" sort={sort} onSort={setSort} />
                      </TableHead>
                      <TableHead className="w-28">Role</TableHead>
                      <TableHead className="w-36">Status</TableHead>
                      <TableHead className="w-24">
                        <SortHeader id="strikes" label="Strikes" sort={sort} onSort={setSort} />
                      </TableHead>
                      <TableHead className="w-20">Posts</TableHead>
                      <TableHead className="w-28">
                        <SortHeader id="last_post" label="Last post" sort={sort} onSort={setSort} />
                      </TableHead>
                      <TableHead className="w-14 pe-3" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {shown.map((p) => (
                      <TableRow key={p.id}>
                        <TableCell className="py-2.5 ps-4">
                          <Person person={p} me={p.id === profile.id} />
                        </TableCell>
                        <TableCell>
                          <RolePill role={p.role} />
                        </TableCell>
                        <TableCell>
                          <StatusTag person={p} />
                        </TableCell>
                        <TableCell className={cn('tabular-nums', p.strikes >= 2 ? 'font-medium text-destructive-foreground' : p.strikes ? '' : 'text-muted-foreground')}>
                          {p.role === 'admin' ? '—' : `${p.strikes} of 3`}
                        </TableCell>
                        <TableCell className="text-muted-foreground tabular-nums">{p.invite ? '—' : p.posts}</TableCell>
                        <TableCell className="text-muted-foreground text-xs tabular-nums">{p.last_post_at ? timeAgo(p.last_post_at) : 'Never'}</TableCell>
                        <TableCell className="pe-3 text-right">{rowMenu(p)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </>
            )}
          </div>
        </div>
      </div>

      <InviteDialog
        open={inviting}
        onOpenChange={setInviting}
        onSend={invite}
        admins={everyone.filter((p) => p.role === 'admin').map((p) => p.email)}
        students={accounts.filter((p) => p.role === 'student').map((p) => p.email)}
      />
      {dialog && <ConfirmDialog open={confirmOpen} onOpenChange={setConfirmOpen} {...dialog} />}
    </section>
  )
}
