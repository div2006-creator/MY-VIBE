import React from 'react';

interface VibeWordmarkProps {
  isPlaying?: boolean;
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
  lightSurface?: boolean;
}

export const VibeWordmark: React.FC<VibeWordmarkProps> = ({
  isPlaying = false,
  size = 'md',
  showTagline = false,
  lightSurface = false,
}) => {
  const sizeClass =
    size === 'lg'
      ? 'text-2xl sm:text-3xl tracking-[-0.06em]'
      : size === 'sm'
        ? 'text-base tracking-[-0.05em]'
        : 'text-xl tracking-[-0.055em]';

  const inkColor = lightSurface ? 'text-[#0E0E0C]' : 'text-[#F5F0E6]';
  const mutedColor = lightSurface ? 'text-[#5C5850]' : 'text-[#8A8478]';

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      {/* Minimal Frequency Mark */}
      <span
        aria-hidden="true"
        className="inline-flex items-end gap-[2px] h-4 w-4 shrink-0"
      >
        <span
          className={`w-[2.5px] bg-[#E85D2A] rounded-full transition-all duration-300 ${
            isPlaying ? 'animate-eq-1' : 'h-[45%]'
          }`}
        />
        <span
          className={`w-[2.5px] bg-current ${inkColor} rounded-full transition-all duration-300 ${
            isPlaying ? 'animate-eq-2' : 'h-[95%]'
          }`}
        />
        <span
          className={`w-[2.5px] bg-[#E85D2A] rounded-full transition-all duration-300 ${
            isPlaying ? 'animate-eq-3' : 'h-[60%]'
          }`}
        />
      </span>

      <span className="flex flex-col leading-none">
        <span className={`font-display font-extrabold uppercase ${sizeClass} ${inkColor}`}>
          VI<span className="text-[#E85D2A] italic font-serif font-normal tracking-normal pr-0.5">B</span>E
        </span>
        {showTagline && (
          <span className={`text-[9px] font-mono-spec uppercase tracking-[0.18em] mt-0.5 ${mutedColor}`}>
            Music for every version of you.
          </span>
        )}
      </span>
    </span>
  );
};
