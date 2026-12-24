export function TitleLogoSvg({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 430 148"
      className={className}
      role="img"
      aria-label="Pinecrest Plow"
      fill="none"
    >
      {/* Alpine Crest Emblem */}
      <g transform="translate(8, 10)">
        <path
          d="M52 4 L96 28 L96 86 L52 114 L8 86 L8 28 Z"
          fill="#1b2a3c"
          stroke="#f3cf86"
          strokeWidth="4"
        />
        <path
          d="M52 12 L88 32 L88 81 L52 104 L16 81 L16 32 Z"
          fill="#263b52"
          stroke="#7594b3"
          strokeWidth="1.5"
        />
        {/* Mountain peak silhouette */}
        <path d="M22 72 L45 36 L60 58 L68 48 L82 72 Z" fill="#e8f1fa" />
        <path d="M45 36 L38 48 L46 46 L52 52 L60 58 Z" fill="#c7d8ea" />
        {/* Warm yellow plow blade stripe */}
        <path
          d="M22 72 Q52 60 82 72 L82 81 Q52 70 22 81 Z"
          fill="#f2b238"
          stroke="#7f4f0e"
          strokeWidth="1.5"
        />
        {/* Pine tree accent */}
        <path d="M52 44 L45 58 L59 58 Z" fill="#31684e" />
        <path d="M52 54 L42 68 L62 68 Z" fill="#25513d" />
      </g>

      {/* Bold Display Wordmark */}
      <g transform="translate(122, 0)">
        <text
          x="0"
          y="64"
          fill="#fffaf0"
          stroke="#182434"
          strokeWidth="10"
          strokeLinejoin="round"
          paintOrder="stroke fill"
          style={{
            fontFamily: "'Fraunces', Georgia, serif",
            fontWeight: 900,
            fontSize: '54px',
            letterSpacing: '-1.2px',
          }}
        >
          Pinecrest
        </text>
        <text
          x="2"
          y="114"
          fill="#f4bd4b"
          stroke="#182434"
          strokeWidth="10"
          strokeLinejoin="round"
          paintOrder="stroke fill"
          style={{
            fontFamily: "'Fraunces', Georgia, serif",
            fontWeight: 900,
            fontSize: '52px',
            letterSpacing: '0.5px',
          }}
        >
          Plow
        </text>
      </g>
    </svg>
  );
}

export function CoinIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="10" fill="#d98c1c" stroke="#231c10" strokeWidth="1.8" />
      <circle cx="12" cy="12" r="7" fill="#f7c852" stroke="#b97212" strokeWidth="1.2" />
      <path d="M12 7.5v9M9.8 10.1c0-1 1-1.7 2.2-1.7s2.2.7 2.2 1.7-1 1.5-2.2 1.8-2.2.8-2.2 1.8 1 1.7 2.2 1.7 2.2-.7 2.2-1.7" stroke="#7d4b08" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function SnowflakeIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path
        d="M12 2.5v19M4.2 7l15.6 10M19.8 7L4.2 17M12 5.5l-2-2M12 5.5l2-2M12 18.5l-2 2M12 18.5l2 2M6.7 8.6L4 8.2M6.7 8.6l-.4-2.7M17.3 15.4l2.7.4M17.3 15.4l.4 2.7"
        stroke="#cde8ff"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="12" r="2.2" fill="#f4fbff" />
    </svg>
  );
}

export function WrenchIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path
        d="M14.7 6.3a4 4 0 0 0 5 5l-2.3 2.3a4 4 0 0 1-5-5l-6.6 6.6a2.1 2.1 0 1 0 3 3l6.6-6.6"
        stroke="#f7d58b"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function VolumeIcon({ muted, className = 'w-5 h-5' }: { muted: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path
        d="M5 9.5h3.5L13 5.5v13l-4.5-4H5a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1Z"
        fill="#f2ede2"
        stroke="#1b2635"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      {muted ? (
        <path d="m16 9 5 6m0-6-5 6" stroke="#f07158" strokeWidth="2.2" strokeLinecap="round" />
      ) : (
        <path d="M16.2 8.6a4.8 4.8 0 0 1 0 6.8M18.8 6.2a8.2 8.2 0 0 1 0 11.6" stroke="#f7d58b" strokeWidth="2" strokeLinecap="round" />
      )}
    </svg>
  );
}

export function PauseIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <rect x="6" y="5" width="4.5" height="14" rx="1.2" fill="#f2ede2" />
      <rect x="13.5" y="5" width="4.5" height="14" rx="1.2" fill="#f2ede2" />
    </svg>
  );
}

export function RestartIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path
        d="M20 12a8 8 0 1 1-2.3-5.6L20 8.5M20 4.5v4h-4"
        stroke="#f2ede2"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
