import { useEffect, useRef } from 'react'
import { turnOffMeaning, turnOnMeaning, useMeaning } from '../meaning/meaning'

interface MeaningToggleProps {
  /** Called when a first download finishes, so the page can compare again. */
  onReady?: () => void
  /** For places where the switch is only an offer. */
  hideWhenOn?: boolean
}

const BUTTON =
  'touch-manipulation min-h-[40px] shrink-0 rounded-full border px-4 py-1.5 text-sm font-semibold transition active:scale-95'

export function MeaningToggle({ onReady, hideWhenOn = false }: MeaningToggleProps) {
  const { status, progress } = useMeaning()
  const previousStatus = useRef(status)

  useEffect(() => {
    const finishedDownload = previousStatus.current === 'loading' && status === 'ready'
    previousStatus.current = status
    if (finishedDownload) onReady?.()
  }, [status, onReady])

  const isOn = status === 'ready' || status === 'idle'
  const percent = Math.round(progress * 100)
  if (isOn && hideWhenOn) return null

  return (
    <section
      aria-label="Match by meaning"
      className="rounded-xl border border-parchment-dark bg-white/80 px-4 py-3 text-left"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex-1 basis-56">
          <p className="text-sm font-semibold text-navy">
            {isOn ? 'Matching by meaning is on' : 'Match by meaning'}
          </p>
          <p className="mt-0.5 text-sm text-ink-muted" aria-live="polite">
            {status === 'off' &&
              'Finds themes even when the text never names them. Downloads about 20 MB once, then runs on this device.'}
            {status === 'loading' && (percent < 100 ? 'Downloading…' : 'Almost ready…')}
            {isOn && 'It runs on this device, and can still miss or misread a theme.'}
            {status === 'failed' && 'It could not be loaded. Matching by words still works.'}
          </p>
        </div>
        {isOn || status === 'loading' ? (
          <button
            type="button"
            onClick={turnOffMeaning}
            className={`${BUTTON} border-parchment-dark bg-white text-ink-muted hover:border-gold`}
          >
            {status === 'loading' ? 'Cancel' : 'Turn off'}
          </button>
        ) : (
          <button
            type="button"
            onClick={turnOnMeaning}
            className={`${BUTTON} border-navy bg-navy text-white hover:bg-navy/90`}
          >
            {status === 'failed' ? 'Try again' : 'Turn on'}
          </button>
        )}
      </div>
      {status === 'loading' && (
        <progress
          value={percent}
          max={100}
          aria-label="Download progress"
          className="mt-3 h-2 w-full accent-gold"
        />
      )}
    </section>
  )
}
