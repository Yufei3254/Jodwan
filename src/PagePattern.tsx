import { PageStyle } from './types';

interface PagePatternProps {
  style: PageStyle;
  ink: string;      // contrasting color for lines
  idSuffix?: string; // unique per page instance (e.g. 'l' / 'r') so pattern/filter ids never collide
}

export default function PagePattern({ style, ink, idSuffix = '' }: PagePatternProps) {
  if (style === 'blank') return null;

  const dotsId = `dots-${idSuffix}`;
  const gridId = `grid-${idSuffix}`;
  const kraftId = `kraft-${idSuffix}`;
  const wcId = `wc-${idSuffix}`;
  const wcDotsId = `wcDots-${idSuffix}`;

  if (style === 'lined') return (
    <svg className="absolute inset-0 w-full h-full pointer-events-none" style={{ opacity: 0.09 }}>
      {Array.from({ length: 24 }, (_, i) => (
        <line key={i} x1="0" y1={`${4 + i * 4}%`} x2="100%" y2={`${4 + i * 4}%`}
          stroke={ink} strokeWidth="0.6" />
      ))}
    </svg>
  );

  if (style === 'dotted') return (
    <svg className="absolute inset-0 w-full h-full pointer-events-none" style={{ opacity: 0.18 }}>
      <defs>
        <pattern id={dotsId} x="0" y="0" width="20" height="20" patternUnits="userSpaceOnUse">
          <circle cx="10" cy="10" r="1.1" fill={ink} />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${dotsId})`} />
    </svg>
  );

  if (style === 'grid') return (
    <svg className="absolute inset-0 w-full h-full pointer-events-none" style={{ opacity: 0.09 }}>
      <defs>
        <pattern id={gridId} x="0" y="0" width="20" height="20" patternUnits="userSpaceOnUse">
          <path d="M 20 0 L 0 0 0 20" fill="none" stroke={ink} strokeWidth="0.5" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${gridId})`} />
    </svg>
  );

  if (style === 'kraft') return (
    <svg className="absolute inset-0 w-full h-full pointer-events-none" style={{ opacity: 0.06 }}>
      <defs>
        <pattern id={kraftId} x="0" y="0" width="18" height="18" patternUnits="userSpaceOnUse">
          <line x1="-4" y1="4" x2="4" y2="-4" stroke={ink} strokeWidth="1.2" />
          <line x1="0" y1="18" x2="18" y2="0" stroke={ink} strokeWidth="1.2" />
          <line x1="14" y1="22" x2="22" y2="14" stroke={ink} strokeWidth="1.2" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${kraftId})`} />
    </svg>
  );

  if (style === 'watercolor') return (
    <svg className="absolute inset-0 w-full h-full pointer-events-none" style={{ opacity: 0.06 }}>
      <defs>
        <filter id={wcId}>
          <feTurbulence type="fractalNoise" baseFrequency="0.025" numOctaves="3" seed="5" />
          <feDisplacementMap in="SourceGraphic" scale="18" />
          <feGaussianBlur stdDeviation="3" />
        </filter>
        <pattern id={wcDotsId} x="0" y="0" width="50" height="50" patternUnits="userSpaceOnUse">
          <circle cx="25" cy="25" r="18" fill={ink} filter={`url(#${wcId})`} opacity="0.25" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${wcDotsId})`} />
    </svg>
  );

  return null;
}
