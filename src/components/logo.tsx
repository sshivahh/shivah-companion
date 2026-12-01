/** The "quatro" logo (public/logo_quatro.svg), drawn in the current text colour so it adapts to light/dark. */
export function Logo({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 164 164" fill="currentColor" aria-hidden className={className}>
      <path d="M82 82H164V82C164 127.287 127.287 164 82 164V164V82Z" />
      <path d="M0 164L0 82V82C45.2873 82 82 118.713 82 164V164H0Z" />
      <path d="M0 82.0001L0 0.00012207C45.2873 0.00012207 82 36.7128 82 82.0001L0 82.0001Z" />
      <path d="M164 82H82V82C82 36.7127 118.713 0 164 0V0V82Z" />
    </svg>
  );
}
