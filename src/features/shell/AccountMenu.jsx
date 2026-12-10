import { ChevronsUpDownIcon, LogOutIcon } from 'lucide-react'
import { ThemeToggle } from '@/components/theme-toggle'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Menu, MenuItem, MenuPopup, MenuSeparator, MenuTrigger } from '@/components/ui/menu'
import { useAuth } from '@/features/auth/AuthProvider'
import { cn } from '@/lib/utils'

// "Asha Kulkarni" -> "AK"; a single word such as a roll number "01fe25bcs385" -> "01".
const initials = (name) => {
  const words = name.split(/[\s._-]+/).filter(Boolean)
  return (words.length > 1 ? words.map((w) => w[0]).join('') : name).slice(0, 2).toUpperCase()
}

// Who is signed in, their role/batch, theme and sign out. `compact` = avatar only (phone top bar).
export function AccountMenu({ compact = false }) {
  const { profile, signOut } = useAuth()
  const detail = profile.role === 'admin' ? 'Admin' : profile.student ? `${profile.student.branch} · ${profile.student.batch}` : 'Student'

  return (
    <Menu>
      <MenuTrigger
        aria-label={`Account: ${profile.name}`}
        className={cn(
          'flex cursor-pointer items-center gap-2.5 rounded-xl text-left outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring',
          compact ? 'size-11 justify-center' : 'h-12 w-full px-1.5',
        )}
      >
        <Avatar className="size-7 shrink-0">
          <AvatarFallback className="bg-brand/20 text-brand-ink text-xs">{initials(profile.name)}</AvatarFallback>
        </Avatar>
        {!compact && (
          <>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate font-medium text-sm leading-tight">{profile.name}</span>
              <span className="truncate text-muted-foreground text-xs leading-tight">{detail}</span>
            </span>
            <ChevronsUpDownIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          </>
        )}
      </MenuTrigger>
      <MenuPopup align={compact ? 'end' : 'start'} side={compact ? 'bottom' : 'top'} className="w-64">
        <div className="flex flex-col gap-0.5 px-2 py-1.5">
          <span className="truncate font-medium text-sm">{profile.name}</span>
          <span className="truncate text-muted-foreground text-xs">{profile.email}</span>
          <span className="truncate text-muted-foreground text-xs">{detail}</span>
        </div>
        <MenuSeparator />
        <div className="flex items-center justify-between gap-2 px-2 py-1">
          <span className="text-muted-foreground text-sm">Theme</span>
          <ThemeToggle />
        </div>
        <MenuSeparator />
        <MenuItem onClick={signOut}>
          <LogOutIcon aria-hidden="true" />
          Sign out
        </MenuItem>
      </MenuPopup>
    </Menu>
  )
}
