// Ollie's mark: a plain owl face. Cloudberry orange only in the eyes.
export default function Owl({ size = 28 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <path d="M6 7l5 3h10l5-3v13c0 5.5-4.5 9-10 9S6 25.5 6 20z" fill="var(--ink)" />
      <circle cx="11.5" cy="17" r="4" fill="var(--surface)" />
      <circle cx="20.5" cy="17" r="4" fill="var(--surface)" />
      <circle cx="11.5" cy="17" r="2" fill="var(--berry)" />
      <circle cx="20.5" cy="17" r="2" fill="var(--berry)" />
      <path d="M14.5 22h3L16 24z" fill="var(--berry)" />
    </svg>
  )
}
