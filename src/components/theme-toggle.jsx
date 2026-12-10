import { MonitorIcon, MoonIcon, SunIcon } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipPopup, TooltipTrigger } from '@/components/ui/tooltip'
import { applyTheme, readTheme } from '@/lib/theme'
import { cn } from '@/lib/utils'

const OPTIONS = [
  { value: 'light', label: 'Use light theme', Icon: SunIcon },
  { value: 'dark', label: 'Use dark theme', Icon: MoonIcon },
  { value: 'system', label: 'Match device theme', Icon: MonitorIcon },
]

export function ThemeToggle({ className }) {
  const [theme, setTheme] = useState(readTheme)

  const choose = (value) => {
    applyTheme(value)
    setTheme(value)
  }

  return (
    <div role="group" aria-label="Theme" className={cn('flex items-center gap-0.5 rounded-full border bg-background p-0.5', className)}>
      {OPTIONS.map(({ value, label, Icon }) => (
        <Tooltip key={value}>
          <TooltipTrigger
            render={
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={label}
                aria-pressed={theme === value}
                onClick={() => choose(value)}
                className={cn(theme === value ? 'bg-accent text-foreground' : 'text-muted-foreground')}
              >
                <Icon />
              </Button>
            }
          />
          <TooltipPopup>{label}</TooltipPopup>
        </Tooltip>
      ))}
    </div>
  )
}
