export function LogoMark({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden>
      <defs>
        <linearGradient id="dfx-lg1" x1="4" y1="34" x2="36" y2="6" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FF7A18" />
          <stop offset="0.5" stopColor="#FF3D00" />
          <stop offset="1" stopColor="#FF006E" />
        </linearGradient>
        <filter id="dfx-glow1">
          <feGaussianBlur stdDeviation="1.6" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <path
        d="M4 30 L14 18 L20 24 L36 6"
        stroke="url(#dfx-lg1)"
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        filter="url(#dfx-glow1)"
      />
      <circle cx="36" cy="6" r="3.4" fill="#FF006E" filter="url(#dfx-glow1)" />
    </svg>
  );
}

export function Logo({
  size = 30,
  to,
  href = "https://dfxtrading.vercel.app/",
  label = "DFX Trading",
}: {
  size?: number;
  to?: string;
  href?: string;
  label?: string;
}) {
  return (
    <a href={href} className="logo" aria-label="DFX Trading">
      <LogoMark size={size} />
      <span className="logo-word">{label}</span>
    </a>
  );
}
