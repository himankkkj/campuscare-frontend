// A coss Select for a plain list of choices, replacing the browser's native <select> (which can't be
// styled): same trigger as the rest of the app, a styled popup with a check on the chosen item.
// Values are strings; '' means "nothing chosen" and shows the placeholder, unless '' is itself an
// option (e.g. "Not assigned"). `onClose` runs when the list closes: use it for blur-style
// validation, since focus moves into the list while it is open.
import { Select, SelectItem, SelectPopup, SelectTrigger, SelectValue } from '@/components/ui/select'

export function SimpleSelect({ value, onValueChange, options, placeholder, disabled, onClose, size, className, ...trigger }) {
  const empty = value === '' && !options.some((o) => o.value === '')
  return (
    <Select
      items={options}
      value={empty ? null : value}
      onValueChange={(v) => onValueChange(v ?? '')}
      onOpenChange={(open) => !open && onClose?.()}
      disabled={disabled}
    >
      <SelectTrigger size={size} className={className} {...trigger}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectPopup>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectPopup>
    </Select>
  )
}
