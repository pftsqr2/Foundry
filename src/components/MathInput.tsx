import { MathfieldElement } from 'mathlive'
import { useEffect, useLayoutEffect, useRef } from 'react'

MathfieldElement.fontsDirectory = `${import.meta.env.BASE_URL}mathlive-fonts/`
MathfieldElement.soundsDirectory = null

/**
 * Keeps the answer area (input + Submit) above the on-screen keypad.
 * The keypad is fixed to the bottom of the viewport, so we pad the page by its
 * height and scroll the active answer area into the space that is left.
 */
function keepAnswerAreaVisible(anchor: Element | null) {
  const kb = window.mathVirtualKeyboard
  const h = kb.visible ? kb.boundingRect.height : 0
  document.body.style.paddingBottom = h ? `${h + 16}px` : ''
  if (!h || !anchor) return
  const area = anchor.closest('[data-answer-area]') ?? anchor
  const r = area.getBoundingClientRect()
  const limit = window.innerHeight - h - 12
  if (r.bottom > limit) window.scrollBy({ top: r.bottom - limit, behavior: 'auto' })
  else if (r.top < 0) window.scrollBy({ top: r.top - 12, behavior: 'auto' })
}

interface Props {
  value: string
  onChange(latex: string): void
  onSubmit?(): void
  label: string
  disabled?: boolean
  autoFocus?: boolean
}

/**
 * MathLive input. The on-screen keypad (fractions, exponents, parentheses,
 * variables) opens automatically on touch devices (iPad) and from the
 * keypad button on Chromebooks; physical keyboards type directly.
 */
export function MathInput({ value, onChange, onSubmit, label, disabled, autoFocus }: Props) {
  const host = useRef<HTMLDivElement>(null)
  const mfRef = useRef<MathfieldElement | null>(null)
  const changeRef = useRef(onChange)
  const submitRef = useRef(onSubmit)
  const valueRef = useRef(value)
  const disabledRef = useRef(disabled)
  useLayoutEffect(() => {
    changeRef.current = onChange
    submitRef.current = onSubmit
    valueRef.current = value
    disabledRef.current = disabled
  })

  useEffect(() => {
    const mf = new MathfieldElement()
    mf.setAttribute('aria-label', label)
    mf.setAttribute('math-virtual-keyboard-policy', 'auto')
    mf.addEventListener('input', () => changeRef.current(mf.value))
    mf.addEventListener(
      'keydown',
      (e) => {
        if (e.key === 'Enter') {
          e.preventDefault()
          submitRef.current?.()
        }
      },
      { capture: true },
    )
    host.current?.appendChild(mf)
    mfRef.current = mf
    // Properties that need a mounted mathfield.
    requestAnimationFrame(() => {
      if (!mf.isConnected) return
      mf.smartFence = true
      mf.menuItems = []
      if (valueRef.current) mf.value = valueRef.current
      mf.disabled = !!disabledRef.current
    })
    if (autoFocus) setTimeout(() => mf.focus(), 50)
    const onGeometry = () => {
      if (mf.isConnected && (document.activeElement === mf || mf.contains(document.activeElement))) keepAnswerAreaVisible(mf)
      else if (!window.mathVirtualKeyboard.visible) document.body.style.paddingBottom = ''
    }
    window.mathVirtualKeyboard.addEventListener('geometrychange', onGeometry)
    return () => {
      window.mathVirtualKeyboard.removeEventListener('geometrychange', onGeometry)
      document.body.style.paddingBottom = ''
      mf.remove()
      mfRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const mf = mfRef.current
    if (mf?.isConnected && mf.value !== value) mf.value = value
  }, [value])

  useEffect(() => {
    const mf = mfRef.current
    if (mf?.isConnected) mf.disabled = !!disabled
  }, [disabled])

  useEffect(() => {
    if (mfRef.current) mfRef.current.setAttribute('aria-label', label)
  }, [label])

  const toggleKeypad = () => {
    const mf = mfRef.current
    if (!mf) return
    mf.focus()
    const kb = window.mathVirtualKeyboard
    if (kb.visible) kb.hide()
    else kb.show()
    requestAnimationFrame(() => keepAnswerAreaVisible(mf))
  }

  return (
    <div className="flex items-stretch gap-2">
      <div ref={host} className="flex-1" />
      <button type="button" onClick={toggleKeypad} className="tap rounded-lg border-2 border-slate-400 bg-white px-3 text-sm font-medium hover:bg-slate-100" aria-label="Show or hide the math keypad" disabled={disabled}>
        <span aria-hidden="true">⌨︎</span> Keypad
      </button>
    </div>
  )
}
