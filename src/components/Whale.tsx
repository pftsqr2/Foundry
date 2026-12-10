import { BRAND } from '../config/brand'

/**
 * The Bluewhale mascot: one original, simple SVG drawn in the brand blues.
 * mood "cheer" adds a taller water spout and a closed happy eye.
 */
export function Whale({ size = 64, mood = 'happy', className = '', title }: { size?: number; mood?: 'happy' | 'cheer' | 'calm'; className?: string; title?: string }) {
  const cheer = mood === 'cheer'
  return (
    <svg
      viewBox="0 0 150 100"
      width={size}
      height={(size * 100) / 150}
      className={className}
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      {/* spout */}
      <g fill="none" stroke="#7fb8e5" strokeWidth="4" strokeLinecap="round">
        <path d={cheer ? 'M42 30 C42 20 42 12 42 4' : 'M42 30 C42 24 42 20 42 14'} />
        <path d={cheer ? 'M42 12 C35 4 29 5 25 8' : 'M42 20 C37 14 32 14 29 16'} />
        <path d={cheer ? 'M42 12 C49 4 55 5 59 8' : 'M42 20 C47 14 52 14 55 16'} />
      </g>
      {/* fluke: two horizontal lobes on an upturned tail stock */}
      <path d="M122 36 C114 26 104 22 96 24 C104 28 112 34 118 40 Z" fill="#10528c" />
      <path d="M122 36 C128 24 138 20 146 22 C140 28 132 36 126 42 Z" fill="#10528c" />
      <circle cx="122" cy="37" r="4.5" fill="#1764a6" />
      {/* body: big rounded head tapering to the tail */}
      <path d="M8 64 C8 42 26 32 50 32 C74 32 92 40 104 44 C112 46 118 42 122 34 C126 40 124 52 114 60 C100 72 76 84 50 84 C24 84 8 78 8 64 Z" fill="#1764a6" />
      {/* belly and throat grooves */}
      <path d="M12 70 C22 80 40 82 58 80 C74 78 88 72 98 66 C84 72 64 76 46 76 C32 76 20 74 12 70 Z" fill="#d8ebf8" />
      <g stroke="#b3d6f1" strokeWidth="1.6" strokeLinecap="round" fill="none">
        <path d="M22 76 C34 79 46 79 58 78" />
        <path d="M30 79 C40 81 50 81 60 80" />
      </g>
      {/* light edge on the back */}
      <path d="M20 44 C32 36 50 35 66 37" fill="none" stroke="#4795d3" strokeWidth="3" strokeLinecap="round" />
      {/* small dorsal fin and flipper */}
      <path d="M92 42 C95 36 99 34 102 34 C100 38 100 42 101 45 Z" fill="#10528c" />
      <path d="M52 72 C58 76 64 82 63 88 C56 86 50 80 48 74 Z" fill="#10528c" />
      {/* eye */}
      {cheer ? (
        <path d="M25 58 C27 53 33 53 35 58" fill="none" stroke="#06223d" strokeWidth="3" strokeLinecap="round" />
      ) : (
        <>
          <circle cx="30" cy="57" r="4" fill="#06223d" />
          <circle cx="31.4" cy="55.6" r="1.3" fill="#fff" />
        </>
      )}
      {/* smile and cheek */}
      <path d="M12 64 C20 70 32 70 40 66" fill="none" stroke="#06223d" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="42" cy="62" r="3.5" fill="#f4a6b8" opacity={mood === 'calm' ? 0.4 : 0.8} />
    </svg>
  )
}

export function BrandMark() {
  return (
    <span className="inline-flex items-center gap-2 text-xl font-extrabold tracking-tight text-blue-900">
      <Whale size={48} />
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
