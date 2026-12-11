// Invite admins, after devl.dev "Admin Users": type or paste emails, each becomes a chip that is
// checked as you go. Students who already have an account are promoted straight away. Once the
// server accepts them, the carrier bird flies the envelope off and the dialog says what happened.
import { CheckIcon, CopyIcon, SendIcon, XIcon } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogDescription, DialogFooter, DialogHeader, DialogPanel, DialogPopup, DialogTitle } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import { CarrierBird } from './CarrierBird'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export function InviteDialog({ open, onOpenChange, admins, students, onSend }) {
  const [emails, setEmails] = useState([])
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(null) // what the server did, e.g. "1 promoted now, 1 invited"
  const [copied, setCopied] = useState(false)
  const link = `${window.location.origin}/login?invite`
  const copyLink = async () => {
    await navigator.clipboard?.writeText(link)
    setCopied(true)
  }
  const again = () => {
    setSent(null)
    setCopied(false)
  }
  const close = (next) => {
    onOpenChange(next)
    if (!next) again()
  }

  const commit = (raw) => {
    const parts = [
      ...new Set(
        raw
          .split(/[\s,;]+/)
          .map((p) => p.trim().toLowerCase())
          .filter(Boolean),
      ),
    ] // no repeats within a paste either
    if (parts.length) setEmails((e) => [...e, ...parts.filter((p) => !e.includes(p))])
    setDraft('')
  }
  const problem = (e) => (!EMAIL.test(e) ? 'format' : admins.includes(e) ? 'taken' : null)
  // A complete address still in the box counts too, so typing one email and pressing Invite works.
  // A half-typed one isn't judged until it's finished (it becomes a chip on comma, Enter or blur).
  const typed = draft.trim().toLowerCase()
  const typedOk = EMAIL.test(typed)
  const all = typedOk && !emails.includes(typed) ? [...emails, typed] : emails
  const invalid = all.filter((e) => problem(e) === 'format')
  const taken = all.filter((e) => problem(e) === 'taken')
  const promote = all.filter((e) => !problem(e) && students.includes(e))
  const valid = all.length - invalid.length - taken.length
  const canSend = all.length > 0 && valid === all.length && (!typed || typedOk) && !busy

  const help = invalid.length
    ? `${invalid.length === 1 ? `“${invalid[0]}” doesn't look like an email` : `${invalid.length} addresses don't look right`}. Remove or fix ${invalid.length === 1 ? 'it' : 'them'}.`
    : taken.length
      ? `${taken.length === 1 ? `${taken[0]} is` : `${taken.length} addresses are`} already an admin or invited.`
      : promote.length
        ? `${promote.length === 1 ? `${promote[0]} already has an account and becomes` : `${promote.length} people already have accounts and become`} admin right away.`
        : 'Separate addresses with commas or paste a list. Invited people become admin when they first sign in.'

  async function send() {
    setBusy(true)
    try {
      setSent((await onSend(all)) || 'Invites sent')
      setDraft('')
      setEmails([])
    } catch {
      // The page already told the admin why; keep the dialog and the addresses to try again.
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogPopup className="sm:max-w-lg">
        {sent ? (
          <>
            <DialogPanel className="flex flex-col items-center gap-3 pt-6 text-center">
              <CarrierBird />
              <div role="status">
                <DialogTitle className="text-base">Invites sent</DialogTitle>
                <DialogDescription className="mt-1">{sent}. CampusCare doesn't email them: send them this link, and they sign in with the address you invited.
                </DialogDescription>
              </div>
              <div className="flex w-full max-w-sm items-center gap-2 rounded-lg border bg-muted/40 p-1 ps-3 text-left">
                <span className="min-w-0 flex-1 truncate font-mono text-xs" title={link}>
                  {link}
                </span>
                <Button size="sm" variant="outline" onClick={copyLink}>
                  {copied ? <CheckIcon aria-hidden="true" /> : <CopyIcon aria-hidden="true" />}
                  {copied ? 'Copied' : 'Copy invite link'}
                </Button>
              </div>
            </DialogPanel>
            <DialogFooter>
              <Button variant="ghost" onClick={again}>
                Invite more
              </Button>
              <Button autoFocus onClick={() => close(false)}>
                Done
              </Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Invite admins</DialogTitle>
              <DialogDescription>Admins can assign issues, mark them fixed, remove posts and ban students.</DialogDescription>
            </DialogHeader>
            <DialogPanel className="flex flex-col gap-2">
              <label className="font-medium text-xs" htmlFor="invite-emails">
                Email addresses
              </label>
              <div className="flex min-h-10 cursor-text flex-wrap items-center gap-1.5 rounded-lg border border-input bg-background p-1.5 shadow-xs/5 has-focus-visible:border-ring has-focus-visible:ring-[3px] has-focus-visible:ring-ring/24 dark:bg-input/32">
                {emails.map((e) => (
                  <span
                    key={e}
                    className={cn(
                      'flex h-7 items-center gap-1 rounded-md ps-2 pe-1 text-xs',
                      problem(e) ? 'bg-destructive/10 text-destructive-foreground ring-1 ring-destructive/30 ring-inset' : 'bg-muted text-foreground',
                    )}
                  >
                    {e}
                    <button
                      type="button"
                      aria-label={`Remove ${e}`}
                      onClick={() => setEmails((all) => all.filter((x) => x !== e))}
                      className="flex size-5 cursor-pointer items-center justify-center rounded outline-none hover:bg-foreground/10 focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <XIcon className="size-3" />
                    </button>
                  </span>
                ))}
                <input
                  id="invite-emails"
                  autoComplete="off"
                  aria-describedby="invite-help"
                  value={draft}
                  placeholder={emails.length ? 'Add another' : 'warden@kletech.ac.in'}
                  className="h-7 min-w-40 flex-1 bg-transparent px-1 text-sm outline-none placeholder:text-muted-foreground/72"
                  onBlur={() => commit(draft)}
                  onChange={(e) => (/[,;\s]$/.test(e.target.value) ? commit(e.target.value) : setDraft(e.target.value))}
                  onPaste={(e) => {
                    e.preventDefault()
                    commit(e.clipboardData.getData('text'))
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      if (draft.trim()) commit(draft)
                      else if (canSend) send()
                    } else if (e.key === 'Backspace' && !draft && emails.length) {
                      setEmails((all) => all.slice(0, -1))
                    }
                  }}
                />
              </div>
              <p id="invite-help" className={cn('text-xs', invalid.length || taken.length ? 'text-destructive-foreground' : 'text-muted-foreground')}>
                {help}
              </p>
            </DialogPanel>
            <DialogFooter>
              <Button variant="ghost" onClick={() => close(false)}>
                Cancel
              </Button>
              <Button disabled={!canSend} loading={busy} onClick={send}>
                <SendIcon aria-hidden="true" />
                {valid > 1 ? `Invite ${valid} admins` : 'Invite admin'}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogPopup>
    </Dialog>
  )
}
