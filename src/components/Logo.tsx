export function Logo({ size = 40, withText = true, light = false }: { size?: number; withText?: boolean; light?: boolean }) {
  return (
    <span className={`logo ${light ? 'logo--light' : ''}`}>
      <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
        <rect width="64" height="64" rx="18" fill={light ? 'rgba(255,255,255,.14)' : '#F4EEE6'} />
        <path
          d="M22 16v32M22 33l15-17M27 28l12 20"
          fill="none"
          stroke={light ? '#FFFFFF' : '#2C4A66'}
          strokeWidth="4.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="46" cy="45" r="3.4" fill="#7FA9CF" />
      </svg>
      {withText && (
        <span className="logo__text">
          K<span className="logo__dot">.</span>Clinic
        </span>
      )}
    </span>
  );
}
