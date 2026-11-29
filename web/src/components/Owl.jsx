// Ollie's logo mark (original geometric owl)
export default function Owl({ size = 36 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id="owlg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FBBF24" />
          <stop offset="1" stopColor="#EA580C" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#owlg)" />
      <path d="M14 20l8 5h20l8-5v22c0 8-8 14-18 14S14 50 14 42z" fill="#1C1917" />
      <circle cx="24" cy="34" r="7" fill="#FEF3C7" />
      <circle cx="40" cy="34" r="7" fill="#FEF3C7" />
      <circle cx="24" cy="34" r="3" fill="#1C1917" />
      <circle cx="40" cy="34" r="3" fill="#1C1917" />
      <path d="M29 42l3 4 3-4z" fill="#F59E0B" />
    </svg>
  )
}
