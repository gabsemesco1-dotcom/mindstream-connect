import React from 'react';

interface LuminousOrbProps {
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'hero';
  state?: 'idle' | 'thinking' | 'active';
  className?: string;
}

const SIZE_MAP: Record<NonNullable<LuminousOrbProps['size']>, string> = {
  xs: 'w-7 h-7',
  sm: 'w-10 h-10',
  md: 'w-24 h-24',
  lg: 'w-36 h-36',
  hero: 'w-48 h-48 md:w-56 md:h-56',
};

export const LuminousOrb: React.FC<LuminousOrbProps> = ({
  size = 'md',
  state = 'idle',
  className = '',
}) => {
  const isElevated = state === 'thinking' || state === 'active';
  const showDetailRings = size === 'md' || size === 'lg' || size === 'hero';

  return (
    <div
      className={`relative inline-flex items-center justify-center select-none shrink-0 ${SIZE_MAP[size]} ${className}`}
      aria-hidden="true"
    >
      {/* Atmospheric outer halo */}
      <div
        className={`absolute inset-[-28%] rounded-full pointer-events-none transition-all duration-700 ${
          isElevated ? 'opacity-95 scale-110' : 'opacity-75 scale-100'
        }`}
        style={{
          background:
            'radial-gradient(circle, rgba(59,130,246,0.42) 0%, rgba(37,99,235,0.18) 42%, rgba(56,189,248,0.04) 68%, transparent 78%)',
          filter: size === 'xs' || size === 'sm' ? 'blur(6px)' : 'blur(22px)',
        }}
      />

      {/* Precision orbital ring for larger hero / focal instances */}
      {showDetailRings && (
        <div
          className="absolute inset-[-10%] rounded-full border border-[#60a5fa]/20 animate-orb-ring pointer-events-none"
          style={{
            background:
              'conic-gradient(from 0deg, transparent 0deg, rgba(96,165,250,0.32) 70deg, transparent 150deg, rgba(56,189,248,0.18) 260deg, transparent 360deg)',
            maskImage: 'radial-gradient(circle, transparent 67%, black 68%, black 70%, transparent 71%)',
            WebkitMaskImage:
              'radial-gradient(circle, transparent 67%, black 68%, black 70%, transparent 71%)',
          }}
        />
      )}

      {/* Main fluid glass sphere */}
      <div
        className="relative w-full h-full rounded-full overflow-hidden shadow-[0_0_40px_rgba(37,99,235,0.45)] border border-white/25"
        style={{
          background:
            'radial-gradient(circle at 32% 28%, #e0f2fe 0%, #60a5fa 18%, #2563eb 50%, #0b1638 82%, #030712 100%)',
        }}
      >
        {/* Fluid internal current layer 1 */}
        <div
          className={`absolute inset-[-20%] rounded-full mix-blend-screen animate-orb-flow ${
            isElevated ? 'opacity-90' : 'opacity-75'
          }`}
          style={{
            background:
              'radial-gradient(circle at 68% 62%, rgba(56,189,248,0.85) 0%, rgba(37,99,235,0.35) 38%, transparent 65%)',
          }}
        />

        {/* Fluid internal current layer 2 */}
        <div
          className="absolute inset-[-15%] rounded-full mix-blend-screen animate-orb-breathe"
          style={{
            background:
              'conic-gradient(from 120deg at 50% 50%, rgba(147,197,253,0.45), rgba(37,99,235,0.05), rgba(56,189,248,0.6), rgba(30,58,138,0.1), rgba(147,197,253,0.45))',
            filter: size === 'xs' || size === 'sm' ? 'blur(2px)' : 'blur(8px)',
          }}
        />

        {/* Fluid SVG caustic waves */}
        {showDetailRings && (
          <svg
            viewBox="0 0 200 200"
            className="absolute inset-0 w-full h-full opacity-55 mix-blend-screen"
          >
            <defs>
              <linearGradient id="orb-wave-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#bae6fd" stopOpacity="0.8" />
                <stop offset="50%" stopColor="#3b82f6" stopOpacity="0.2" />
                <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.7" />
              </linearGradient>
            </defs>
            <path
              d="M25,110 C55,70 115,140 175,90"
              fill="none"
              stroke="url(#orb-wave-grad)"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <path
              d="M35,85 C75,125 130,65 170,115"
              fill="none"
              stroke="url(#orb-wave-grad)"
              strokeWidth="1.5"
              strokeLinecap="round"
              opacity="0.75"
            />
          </svg>
        )}

        {/* Specular highlight arc */}
        <div
          className="absolute top-[9%] left-[16%] w-[44%] h-[24%] rounded-full pointer-events-none"
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(255,255,255,0.62) 0%, rgba(255,255,255,0.12) 55%, transparent 80%)',
            transform: 'rotate(-22deg)',
          }}
        />

        {/* Inner dark rim for deep glass refraction */}
        <div
          className="absolute inset-0 rounded-full pointer-events-none"
          style={{
            boxShadow:
              'inset 0 -10px 24px rgba(2, 6, 23, 0.75), inset 0 2px 6px rgba(224, 242, 254, 0.45)',
          }}
        />
      </div>
    </div>
  );
};
