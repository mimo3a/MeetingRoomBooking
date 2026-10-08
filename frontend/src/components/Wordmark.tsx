/** Marke: ein Tag als Zeitleiste, eine Zeile ist belegt. Das ist das Motiv der ganzen App. */
export function Wordmark({ className }: { className?: string }) {
  return (
    <svg className={className} width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
      <rect width="28" height="28" rx="8" className="fill-accent" />
      <rect x="6" y="7" width="16" height="3" rx="1.5" className="fill-on-accent" opacity="0.45" />
      <rect
        x="6"
        y="12.5"
        width="16"
        height="3"
        rx="1.5"
        className="fill-on-accent"
        opacity="0.45"
      />
      <rect x="6" y="18" width="10" height="3" rx="1.5" className="fill-on-accent" />
    </svg>
  );
}
