/**
 * Original cute Doraemon-inspired decorative SVG accents (no heavy overlays, subtle & minimal).
 */

export function DoraBellLogo({ className = 'w-9 h-9' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={className}
      aria-hidden="true"
      fill="none"
    >
      <circle cx="32" cy="32" r="28" fill="#62B6F5" />
      <circle cx="32" cy="36" r="20" fill="#FFFFFF" />
      <path d="M16 44 Q32 54 48 44" stroke="#FF8FB1" strokeWidth="4.5" strokeLinecap="round" />
      <circle cx="32" cy="46" r="7.5" fill="#FFD95A" stroke="#D97706" strokeWidth="1.6" />
      <line x1="25.5" y1="45" x2="38.5" y2="45" stroke="#D97706" strokeWidth="1.4" strokeLinecap="round" />
      <circle cx="32" cy="48.5" r="1.5" fill="#92400E" />
      <line x1="32" y1="49" x2="32" y2="52" stroke="#92400E" strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="32" cy="29" r="4" fill="#FF8FB1" />
      <ellipse cx="25.5" cy="23" rx="4" ry="5" fill="#FFFFFF" stroke="#62B6F5" strokeWidth="1.5" />
      <ellipse cx="38.5" cy="23" rx="4" ry="5" fill="#FFFFFF" stroke="#62B6F5" strokeWidth="1.5" />
      <circle cx="26.5" cy="23.5" r="1.7" fill="#1E293B" />
      <circle cx="37.5" cy="23.5" r="1.7" fill="#1E293B" />
    </svg>
  );
}

export function GoldenBellBadge({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true" fill="none">
      <circle cx="16" cy="16" r="13" fill="#FFD95A" stroke="#D97706" strokeWidth="1.8" />
      <path d="M5 14H27" stroke="#D97706" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="16" cy="19.5" r="2.2" fill="#92400E" />
      <path d="M16 21V26" stroke="#92400E" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="11.5" cy="10" r="2" fill="#FFFBEB" opacity="0.85" />
    </svg>
  );
}

export function PocketWaveAccent({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 240 28"
      className={className}
      aria-hidden="true"
      fill="none"
      preserveAspectRatio="none"
    >
      <path
        d="M0 4 H240 V10 C190 28 50 28 0 10 Z"
        fill="#EBF6FF"
      />
    </svg>
  );
}
