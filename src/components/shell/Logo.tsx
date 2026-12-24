/** Logo tile: a sun rising over the horizon (matches public/icons/icon.svg). */
export function LogoTile({ size = 56 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 512 512" aria-hidden="true" className="shrink-0">
      <rect width="512" height="512" rx="112" fill="var(--primary)" />
      <g fill="none" stroke="var(--primary-contrast)" strokeWidth="30" strokeLinecap="round" strokeLinejoin="round">
        <path d="M256 120v52M162 190l30 30M350 190l-30 30M120 300h52M340 300h52" />
        <path d="M186 300a70 70 0 0 1 140 0" />
        <path d="M120 362h272" />
      </g>
    </svg>
  );
}
