import { useEffect, useRef, useState } from 'react'
import type { MisconceptionTag } from '../domain/types'
import { MISCONCEPTIONS } from '../engine/misconceptions'
import { MathText } from './MathText'

/**
 * "Why?" after a miss: the worked solution, one step per tap.
 * Starts closed so a student who already sees the slip can move on.
 */
export function WhyPanel({ steps, answer, tag, startOpen = false }: { steps: string[]; answer?: string; tag?: MisconceptionTag | null; startOpen?: boolean }) {
  const [shown, setShown] = useState(startOpen ? 1 : 0)
  const lastRef = useRef<HTMLLIElement>(null)
  const all = answer ? [...steps, `Answer: ${answer}`] : steps
  useEffect(() => {
    if (shown > 0) lastRef.current?.focus()
  }, [shown])

  if (shown === 0)
    return (
      <button
        type="button"
        onClick={() => setShown(1)}
        className="tap inline-flex items-center gap-2 rounded-xl border-2 border-blue-700 bg-white px-4 py-2 text-lg font-bold text-blue-800 hover:bg-blue-50"
      >
        <span aria-hidden="true">?</span> Why?
      </button>
    )

  return (
    <div className="rounded-2xl border border-blue-200 bg-blue-50/60 p-4">
      <h3 className="mb-2 font-bold text-blue-950">Step by step</h3>
      {tag && tag !== 'other' && (
        <p className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-amber-950">
          <strong>{MISCONCEPTIONS[tag].label}: </strong>
          {MISCONCEPTIONS[tag].tip}
        </p>
      )}
      <ol className="space-y-2 text-lg">
        {all.slice(0, shown).map((s, i) => (
          <li key={i} ref={i === shown - 1 ? lastRef : undefined} tabIndex={-1} className="flex gap-3 outline-none">
            <span aria-hidden="true" className="mt-0.5 flex h-7 w-7 flex-none items-center justify-center rounded-full bg-blue-700 text-sm font-bold text-white">
              {i + 1}
            </span>
            <span>
              <span className="sr-only">Step {i + 1}: </span>
              <MathText text={s} />
            </span>
          </li>
        ))}
      </ol>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        {shown < all.length ? (
          <>
            <button type="button" onClick={() => setShown((n) => n + 1)} className="tap rounded-xl bg-blue-700 px-4 py-2 font-semibold text-white hover:bg-blue-800">
              Next step ({shown + 1} of {all.length})
            </button>
            <button type="button" onClick={() => setShown(all.length)} className="tap text-blue-800 underline">
              Show all
            </button>
          </>
        ) : (
          <span className="text-slate-700">That’s every step.</span>
        )}
      </div>
    </div>
  )
}
