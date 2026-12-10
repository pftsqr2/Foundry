import { BRAND } from '../config/brand'

/**
 * The Bluewhale mascot: one original, simple SVG drawn in the brand blues.
 * mood "cheer" adds a taller water spout and a closed happy eye.
 */
export function Whale({ size = 64, mood = 'happy', className = '', title }: { size?: number; mood?: 'happy' | 'cheer' | 'calm'; className?: string; title?: string }) {
  const cheer = mood === 'cheer'
  return (
    <svg
      viewBox="0 0 120 96"
      width={size}
      height={(size * 96) / 120}
      className={className}
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      {/* spout */}
      <g fill="none" stroke="#7fb8e5" strokeWidth="4" strokeLinecap="round">
        <path d={cheer ? 'M52 30 C52 18 52 10 52 4' : 'M52 30 C52 24 52 20 52 16'} />
        <path d={cheer ? 'M52 12 C44 4 38 6 34 10' : 'M52 20 C47 15 43 16 40 18'} />
        <path d={cheer ? 'M52 12 C60 4 66 6 70 10' : 'M52 20 C57 15 61 16 64 18'} />
      </g>
      {/* tail */}
      <path d="M96 52 C104 44 112 38 117 40 C114 48 110 52 104 56 C110 58 114 64 116 72 C110 72 102 66 96 60 Z" fill="#10528c" />
      {/* body */}
      <path d="M8 60 C8 40 28 30 52 30 C78 30 100 42 100 58 C100 76 80 86 54 86 C28 86 8 78 8 60 Z" fill="#1764a6" />
      {/* belly with grooves */}
      <path d="M14 66 C24 80 44 84 62 82 C74 81 84 77 90 72 C78 76 60 78 44 76 C30 74 20 71 14 66 Z" fill="#d8ebf8" />
      <g stroke="#b3d6f1" strokeWidth="1.6" strokeLinecap="round">
        <path d="M30 76 L34 78" />
        <path d="M42 78 L46 80" />
        <path d="M54 79 L58 80" />
        <path d="M66 78 L70 79" />
      </g>
      {/* light edge */}
      <path d="M22 44 C32 36 46 34 58 35" fill="none" stroke="#4795d3" strokeWidth="3" strokeLinecap="round" />
      {/* flipper */}
      <path d="M50 70 C56 74 60 80 58 86 C52 82 48 78 46 72 Z" fill="#10528c" />
      {/* eye */}
      {cheer ? (
        <path d="M27 55 C29 51 34 51 36 55" fill="none" stroke="#06223d" strokeWidth="3" strokeLinecap="round" />
      ) : (
        <>
          <circle cx="31" cy="55" r="4" fill="#06223d" />
          <circle cx="32.4" cy="53.6" r="1.3" fill="#fff" />
        </>
      )}
      {/* smile and cheek */}
      <path d="M16 64 C22 69 30 69 36 65" fill="none" stroke="#06223d" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="40" cy="62" r="3.5" fill="#f4a6b8" opacity={mood === 'calm' ? 0.4 : 0.8} />
    </svg>
  )
}

export function BrandMark() {
  return (
    <span className="inline-flex items-center gap-2 text-xl font-extrabold tracking-tight text-blue-900">
      <Whale size={40} />
      <span>
        {BRAND.name}
        <span className="font-semibold text-blue-600"> {BRAND.subject}</span>
      </span>
    </span>
  )
}

/** A short note from the whale, used sparingly (greeting, set complete, empty states). */
export function WhaleSays({ children, mood = 'happy', size = 72 }: { children: React.ReactNode; mood?: 'happy' | 'cheer' | 'calm'; size?: number }) {
  return (
    <div className="flex items-end gap-3">
      <Whale size={size} mood={mood} className="flex-none" />
      <div className="relative rounded-2xl rounded-bl-sm bg-white px-4 py-2 text-lg text-blue-950 shadow-sm ring-1 ring-blue-100">{children}</div>
    </div>
  )
}
