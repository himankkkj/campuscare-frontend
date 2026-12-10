import { MenuIcon } from 'lucide-react'
import { useOutletContext } from 'react-router'
import { Button } from '@/components/ui/button'

// Page header, after devl.dev "Team Chat": h-13, icon + title + muted topic, actions on the right.
// On phones it carries the menu button that opens the sidebar drawer.
export function PageHeader({ icon, title, topic, children }) {
  const { openNav } = useOutletContext() ?? {}
  return (
    <header className="flex h-13 shrink-0 items-center gap-1.5 border-b px-3 md:px-4">
      {openNav && (
        <Button aria-label="Open menu" className="md:hidden" onClick={openNav} size="icon-sm" variant="ghost">
          <MenuIcon />
        </Button>
      )}
      {icon}
      <div className="ms-0.5 flex min-w-0 flex-1 items-baseline gap-2">
        <h1 className="truncate font-semibold">{title}</h1>
        {topic && <span className="hidden truncate text-muted-foreground text-xs lg:block">{topic}</span>}
      </div>
      {children}
    </header>
  )
}
