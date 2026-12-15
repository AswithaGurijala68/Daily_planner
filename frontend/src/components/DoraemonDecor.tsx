/**
 * MissPravs Doraemon-inspired artwork & tasteful gadget accents
 * (Anywhere Door, Take-copter, Time Machine, 4D Pocket).
 */

export function MissPravsAvatar({
  character = 'doraemon',
  className = 'w-10 h-10',
}: {
  character?: 'doraemon' | 'dorami' | 'nobita' | 'shizuka' | 'gian' | 'suneo';
  className?: string;
}) {
  return (
    <img
      src={`/characters/${character}.jpg`}
      alt=""
      aria-hidden="true"
      className={`${className} rounded-full object-cover border-2 border-sky-200 shadow-xs bg-sky-50`}
    />
  );
}

export function MissPravsBrand({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <MissPravsAvatar
        character="doraemon"
        className={compact ? 'w-8 h-8' : 'w-10 h-10'}
      />
      <div className="leading-tight">
        <div className="flex items-center gap-1.5">
          <span
            className={`font-display font-bold tracking-tight bg-gradient-to-r from-[#1D74C7] via-[#3898EC] to-[#F472B6] bg-clip-text text-transparent ${
              compact ? 'text-base sm:text-lg' : 'text-xl'
            }`}
          >
            MissPravs
          </span>
        </div>
        <p className="text-[11px] font-bold text-pink-500 tracking-wide -mt-0.5">
          Me ❤️ Doraemon
        </p>
      </div>
    </div>
  );
}

export function AnywhereDoorIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
      <rect x="5" y="2" width="14" height="20" rx="2.5" fill="#FF9EC4" stroke="#DB2777" strokeWidth="1.6" />
      <rect x="7.5" y="4.5" width="9" height="7" rx="1" fill="#FFE4F0" stroke="#DB2777" strokeWidth="1.2" />
      <rect x="7.5" y="13" width="9" height="6.5" rx="1" fill="#FFE4F0" stroke="#DB2777" strokeWidth="1.2" />
      <circle cx="15" cy="12" r="1.1" fill="#FBBF24" />
    </svg>
  );
}

export function TakeCopterIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
      <ellipse cx="12" cy="5.5" rx="9" ry="2" fill="#FFD95A" stroke="#D97706" strokeWidth="1.5" />
      <line x1="12" y1="6.5" x2="12" y2="15" stroke="#D97706" strokeWidth="2" strokeLinecap="round" />
      <path d="M7.5 16.5 C7.5 14 16.5 14 16.5 16.5 L15.5 20 H8.5 Z" fill="#FBBF24" stroke="#B45309" strokeWidth="1.4" />
    </svg>
  );
}

export function TimeMachineIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
      <rect x="3" y="11" width="18" height="7" rx="2.5" fill="#93C5FD" stroke="#2563EB" strokeWidth="1.5" />
      <circle cx="12" cy="9" r="4" fill="#FFD95A" stroke="#D97706" strokeWidth="1.4" />
      <path d="M12 7 V9.2 L13.5 10.2" stroke="#92400E" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M6 18 L4 21 M18 18 L20 21" stroke="#2563EB" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function PocketBellIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
      <circle cx="12" cy="12" r="9.5" fill="#FFD95A" stroke="#D97706" strokeWidth="1.6" />
      <path d="M4.5 10.5 H19.5" stroke="#D97706" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="12" cy="14.5" r="1.7" fill="#92400E" />
      <path d="M12 16 V19.5" stroke="#92400E" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}
