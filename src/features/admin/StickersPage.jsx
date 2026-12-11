// Printable QR stickers for one building: one per spot, each linking to the report form with that
// spot already picked. A4, 3 x 4 per page, black on white so any office printer does it well.
// The QR codes point at whatever address this page is open on, so print from the live site.
import { ArrowLeftIcon, PrinterIcon } from 'lucide-react'
import QRCode from 'qrcode'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { Button } from '@/components/ui/button'
import { floorLabel } from '@/lib/format'
import { useApi } from '@/lib/use-api'
import { markSetup } from './SetupChecklist'

export const reportLink = (spotId, origin = window.location.origin) => `${origin}/report?spot=${spotId}`

function Qr({ value }) {
  const [src, setSrc] = useState(null)
  useEffect(() => {
    let live = true
    QRCode.toString(value, { type: 'svg', margin: 0, errorCorrectionLevel: 'M' }).then((svg) => live && setSrc(`data:image/svg+xml;utf8,${encodeURIComponent(svg)}`))
    return () => (live = false)
  }, [value])
  return src ? <img src={src} alt="" className="size-[34mm]" /> : <div className="size-[34mm] bg-neutral-100" />
}

function Sticker({ building, spot }) {
  return (
    <article
      aria-label={`${spot.name}, ${floorLabel(spot.floor)}`}
      className="flex h-[66mm] break-inside-avoid flex-col items-center justify-between rounded-[4mm] border border-neutral-300 border-dashed p-[4mm] text-center text-black"
    >
      <div className="flex w-full items-center justify-between text-[8pt]">
        <span className="flex items-center gap-[1.5mm] font-semibold">
          <span className="size-[3mm] rounded-full bg-[#b8e62e] ring-[0.4mm] ring-black" />
          CampusCare
        </span>
        <span className="text-neutral-600">KLE Tech</span>
      </div>
      <p className="font-semibold text-[11pt] leading-tight">Something broken here?</p>
      <Qr value={reportLink(spot.id)} />
      <div className="leading-tight">
        <p className="font-semibold text-[9.5pt]">{spot.name}</p>
        <p className="text-[8pt] text-neutral-600">
          {building.name} · {floorLabel(spot.floor)}
        </p>
        <p className="mt-[1mm] text-[7.5pt] text-neutral-600">Scan with your phone camera to report it</p>
      </div>
    </article>
  )
}

export function StickersPage() {
  const { buildingId } = useParams()
  const places = useApi('/admin/places')
  const building = places.data?.buildings.find((b) => String(b.id) === buildingId)
  const spots = building ? building.spots.filter((s) => !s.archived).sort((a, b) => a.floor - b.floor || a.name.localeCompare(b.name)) : []
  const local = /^(localhost|127\.|\[::1\])/.test(window.location.hostname)

  return (
    <main className="min-h-dvh bg-neutral-100 print:bg-white">
      <div className="sticky top-0 z-10 flex flex-wrap items-center gap-3 border-b bg-background px-4 py-3 print:hidden">
        <Button variant="ghost" size="sm" render={<Link to="/admin/places" />}>
          <ArrowLeftIcon aria-hidden="true" />
          Places
        </Button>
        <h1 className="font-semibold text-sm">{building ? `Stickers for ${building.name}` : 'Stickers'}</h1>
        {building && <span className="text-muted-foreground text-xs">{spots.length} stickers · A4, 12 per page</span>}
        <Button size="sm" className="ms-auto" disabled={!spots.length} onClick={() => (markSetup('stickers'), window.print())}>
          <PrinterIcon aria-hidden="true" />
          Print
        </Button>
        {local && (
          <p role="note" className="w-full text-amber-800 text-xs dark:text-warning-foreground">
            These codes point at {window.location.origin}, which only works on this computer. Print them from the live site.
          </p>
        )}
      </div>

      {places.error && <p className="p-6 text-destructive-foreground text-sm">Couldn't load the building. Check your connection and refresh.</p>}
      {places.data && !building && <p className="p-6 text-sm">That building doesn't exist. Go back to Places and pick one.</p>}
      {building && !spots.length && <p className="p-6 text-sm">{building.name} has no spots yet. Add some on the Places page first.</p>}

      {spots.length > 0 && (
        <div className="mx-auto my-6 w-[210mm] bg-white p-[10mm] shadow-sm print:m-0 print:w-auto print:p-0 print:shadow-none">
          <div className="grid grid-cols-3 gap-[4mm]">
            {spots.map((s) => (
              <Sticker key={s.id} building={building} spot={s} />
            ))}
          </div>
        </div>
      )}
    </main>
  )
}
