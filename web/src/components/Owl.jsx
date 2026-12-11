import { useId } from 'react'

// Ollie the owl, drawn by hand in SVG. Real owl features (facial disc, brow V,
// hooked beak, spotted wings, barred chest, talons) with cute proportions.
// Fixed colours so he looks the same in light and dark mode.
//   wave  -> flaps his right wing (used when he says hi)
//   blink -> blinks every few seconds
//   perch -> sits on a branch (the big welcome-screen Ollie)
export default function Owl({ size = 28, wave = false, blink = true, perch = false, className = '' }) {
  const id = useId().replace(/:/g, '')
  const g = (n) => `${n}-${id}`
  const height = perch ? 230 : 200
  return (
    <svg width={size} height={size * (height / 200)} viewBox={`0 0 200 ${height}`} aria-hidden="true"
         className={`owl ${blink ? 'owl-blink' : ''} ${wave ? 'owl-wave' : ''} ${className}`}>
      <defs>
        <linearGradient id={g('body')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8b5a34" />
          <stop offset="1" stopColor="#6a4022" />
        </linearGradient>
        <linearGradient id={g('wing')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6e4425" />
          <stop offset="1" stopColor="#4e2e17" />
        </linearGradient>
        <radialGradient id={g('disc')} cx="0.5" cy="0.45" r="0.6">
          <stop offset="0.55" stopColor="#f7e6cf" />
          <stop offset="1" stopColor="#e3c19a" />
        </radialGradient>
        <radialGradient id={g('iris')} cx="0.45" cy="0.4" r="0.6">
          <stop offset="0" stopColor="#ffc35c" />
          <stop offset="0.7" stopColor="#f0901f" />
          <stop offset="1" stopColor="#c96a0c" />
        </radialGradient>
        <linearGradient id={g('chest')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f6e2c6" />
          <stop offset="1" stopColor="#e9cba3" />
        </linearGradient>
      </defs>

      {perch && (
        <g>
          <path d="M8 204 C60 196 140 198 192 190 L194 200 C140 208 60 208 10 214 Z" fill="#7a5233" />
          <path d="M20 206 C70 200 130 201 186 194" stroke="#5c3b22" strokeWidth="1.5" fill="none" opacity="0.6" />
          <path d="M168 196 c10 -14 24 -16 30 -12 c-8 2 -18 8 -30 12z" fill="#7aa35a" />
        </g>
      )}

      {/* ear tufts: three feathers each */}
      <g fill="#5e3a1f">
        <path d="M52 52 C46 36 44 22 48 12 C56 24 64 36 70 46 Z" />
        <path d="M60 48 C58 34 60 24 66 16 C68 30 72 40 76 46 Z" fill="#6d4426" />
        <path d="M148 52 C154 36 156 22 152 12 C144 24 136 36 130 46 Z" />
        <path d="M140 48 C142 34 140 24 134 16 C132 30 128 40 124 46 Z" fill="#6d4426" />
      </g>

      {/* left wing */}
      <g>
        <path d="M44 96 C26 110 22 146 34 172 C42 186 56 186 62 176 C58 146 58 118 60 100 Z" fill={`url(#${g('wing')})`} />
        <g fill="#c99a6a" opacity="0.85">
          <circle cx="40" cy="128" r="2.6" /><circle cx="46" cy="144" r="2.6" /><circle cx="38" cy="156" r="2.4" />
          <circle cx="50" cy="162" r="2.2" /><circle cx="47" cy="116" r="2.2" />
        </g>
      </g>

      {/* right wing: waves */}
      <g className="owl-wing-r">
        <path d="M156 96 C174 110 178 146 166 172 C158 186 144 186 138 176 C142 146 142 118 140 100 Z" fill={`url(#${g('wing')})`} />
        <g fill="#c99a6a" opacity="0.85">
          <circle cx="160" cy="128" r="2.6" /><circle cx="154" cy="144" r="2.6" /><circle cx="162" cy="156" r="2.4" />
          <circle cx="150" cy="162" r="2.2" /><circle cx="153" cy="116" r="2.2" />
        </g>
      </g>

      {/* body and head */}
      <path d="M100 30 C142 30 160 62 160 98 C160 150 136 188 100 188 C64 188 40 150 40 98 C40 62 58 30 100 30 Z"
            fill={`url(#${g('body')})`} />

      {/* chest with bars */}
      <path d="M100 104 C126 104 138 126 136 152 C134 172 120 184 100 184 C80 184 66 172 64 152 C62 126 74 104 100 104 Z"
            fill={`url(#${g('chest')})`} />
      <g stroke="#a8724a" strokeWidth="2.2" fill="none" strokeLinecap="round" opacity="0.75">
        <path d="M84 122 q4 4 8 0" /><path d="M108 122 q4 4 8 0" />
        <path d="M76 138 q4 4 8 0" /><path d="M96 138 q4 4 8 0" /><path d="M116 138 q4 4 8 0" />
        <path d="M84 154 q4 4 8 0" /><path d="M106 154 q4 4 8 0" />
        <path d="M94 168 q4 4 8 0" />
      </g>

      {/* facial disc with a darker ruff */}
      <path d="M100 58 C112 46 140 44 150 62 C160 82 148 106 124 108 C114 108 106 104 100 98 C94 104 86 108 76 108 C52 106 40 82 50 62 C60 44 88 46 100 58 Z"
            fill={`url(#${g('disc')})`} stroke="#7a4b2a" strokeWidth="2.5" />

      {/* brow V */}
      <path d="M100 92 C96 78 86 64 66 60 C82 58 94 64 100 72 C106 64 118 58 134 60 C114 64 104 78 100 92 Z" fill="#fff6ea" opacity="0.9" />

      {/* eyes */}
      <g>
        <circle cx="76" cy="82" r="19" fill="#2b1a10" />
        <circle cx="124" cy="82" r="19" fill="#2b1a10" />
        <circle cx="76" cy="82" r="16" fill={`url(#${g('iris')})`} />
        <circle cx="124" cy="82" r="16" fill={`url(#${g('iris')})`} />
        <circle cx="77" cy="83" r="8.5" fill="#1a0f08" />
        <circle cx="123" cy="83" r="8.5" fill="#1a0f08" />
        <circle cx="81" cy="77" r="4.2" fill="#fff" />
        <circle cx="127" cy="77" r="4.2" fill="#fff" />
        <circle cx="72" cy="88" r="1.8" fill="#fff" opacity="0.8" />
        <circle cx="118" cy="88" r="1.8" fill="#fff" opacity="0.8" />
      </g>

      {/* eyelids for blinking */}
      <g className="owl-lids" fill="#8b5a34">
        <circle cx="76" cy="82" r="19.5" />
        <circle cx="124" cy="82" r="19.5" />
      </g>

      {/* hooked beak */}
      <path d="M100 94 C106 94 109 99 106 106 C104 110 101 114 100 116 C99 114 96 110 94 106 C91 99 94 94 100 94 Z" fill="#e3922f" />
      <path d="M100 108 C101 112 100 115 100 116 C99 114 98 112 98 110 Z" fill="#a8620f" />

      {/* soft blush */}
      <ellipse cx="58" cy="102" rx="7" ry="4" fill="#f3a06a" opacity="0.45" />
      <ellipse cx="142" cy="102" rx="7" ry="4" fill="#f3a06a" opacity="0.45" />

      {/* talons */}
      <g fill="#e9a23b" stroke="#b9741c" strokeWidth="1">
        <path d="M80 182 q-4 12 -8 16 q6 0 10 -8 q2 8 6 10 q2 -8 0 -16 Z" />
        <path d="M120 182 q4 12 8 16 q-6 0 -10 -8 q-2 8 -6 10 q-2 -8 0 -16 Z" />
      </g>
    </svg>
  )
}
