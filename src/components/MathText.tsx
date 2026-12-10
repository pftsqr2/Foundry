import katex from 'katex'
import 'katex/dist/katex.min.css'
import { memo } from 'react'

function renderMath(tex: string): string {
  return katex.renderToString(tex, { throwOnError: false, output: 'htmlAndMathml' })
}

/** Renders text with inline math between $...$ (KaTeX keeps MathML for screen readers). */
export const MathText = memo(function MathText({ text, className }: { text: string; className?: string }) {
  const parts = text.split('$')
  return (
    <span className={className}>
      {parts.map((part, i) =>
        i % 2 === 1 ? <span key={i} dangerouslySetInnerHTML={{ __html: renderMath(part) }} /> : <span key={i}>{part}</span>,
      )}
    </span>
  )
})

export function MathBlock({ tex, className }: { tex: string; className?: string }) {
  return <span className={className} dangerouslySetInnerHTML={{ __html: renderMath(tex) }} />
}
