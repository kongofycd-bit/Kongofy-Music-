import React, { useState } from 'react';
import { Disc3 } from 'lucide-react';
import { ArtworkTheme } from '../types/music';

interface CoverArtProps {
  artwork: ArtworkTheme;
  alt: string;
  className?: string;
  roundedClass?: string;
  sizeHint?: 'sm' | 'md' | 'lg';
}

export const CoverArt: React.FC<CoverArtProps> = ({
  artwork,
  alt,
  className = 'w-full h-full',
  roundedClass = 'rounded-2xl',
  sizeHint = 'md',
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const showImage = Boolean(artwork.imageUrl) && !imgFailed;

  return (
    <div
      className={`relative overflow-hidden select-none shrink-0 bg-[#191919] ${roundedClass} ${className}`}
      style={{
        background: `linear-gradient(135deg, ${artwork.gradientFrom} 0%, ${artwork.gradientTo} 100%)`,
      }}
    >
      {showImage ? (
        <img
          src={artwork.imageUrl}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
          loading="lazy"
        />
      ) : (
        <div className="w-full h-full relative flex items-center justify-center p-3">
          {/* Custom Geometric Kongo SVG Pattern */}
          <svg
            viewBox="0 0 120 120"
            className="absolute inset-0 w-full h-full opacity-35"
            aria-hidden="true"
          >
            {artwork.pattern === 'vinyl' && (
              <>
                <circle cx="60" cy="60" r="48" fill="none" stroke={artwork.accentColor} strokeWidth="1" />
                <circle cx="60" cy="60" r="36" fill="none" stroke="white" strokeOpacity="0.3" strokeWidth="0.8" />
                <circle cx="60" cy="60" r="22" fill="none" stroke={artwork.accentColor} strokeWidth="1" />
              </>
            )}
            {artwork.pattern === 'waves' && (
              <>
                <path d="M0 40 Q 30 20, 60 40 T 120 40" fill="none" stroke={artwork.accentColor} strokeWidth="1.5" />
                <path d="M0 60 Q 30 40, 60 60 T 120 60" fill="none" stroke="white" strokeOpacity="0.35" strokeWidth="1" />
                <path d="M0 80 Q 30 60, 60 80 T 120 80" fill="none" stroke={artwork.accentColor} strokeWidth="1.5" />
              </>
            )}
            {artwork.pattern === 'geometric' && (
              <>
                <polygon points="60,12 108,60 60,108 12,60" fill="none" stroke={artwork.accentColor} strokeWidth="1.2" />
                <polygon points="60,28 92,60 60,92 28,60" fill="none" stroke="white" strokeOpacity="0.3" strokeWidth="1" />
              </>
            )}
            {artwork.pattern === 'kongo' && (
              <>
                <rect x="18" y="18" width="84" height="84" rx="16" fill="none" stroke={artwork.accentColor} strokeWidth="1.2" />
                <path d="M18 60 H102 M60 18 V102" stroke="white" strokeOpacity="0.22" strokeWidth="1" />
              </>
            )}
            {artwork.pattern === 'pulse' && (
              <>
                <rect x="24" y="42" width="10" height="36" rx="5" fill={artwork.accentColor} fillOpacity="0.6" />
                <rect x="42" y="26" width="10" height="68" rx="5" fill="white" fillOpacity="0.35" />
                <rect x="60" y="34" width="10" height="52" rx="5" fill={artwork.accentColor} fillOpacity="0.7" />
                <rect x="78" y="20" width="10" height="80" rx="5" fill="white" fillOpacity="0.4" />
              </>
            )}
            {artwork.pattern === 'horizon' && (
              <>
                <circle cx="60" cy="54" r="24" fill={artwork.accentColor} fillOpacity="0.28" />
                <line x1="10" y1="74" x2="110" y2="74" stroke="white" strokeOpacity="0.35" strokeWidth="1.2" />
                <line x1="22" y1="84" x2="98" y2="84" stroke={artwork.accentColor} strokeWidth="1.2" />
              </>
            )}
          </svg>

          {sizeHint !== 'sm' ? (
            <span className="relative z-10 font-display font-bold tracking-tight text-white/90 text-xl sm:text-2xl drop-shadow">
              {artwork.monogram}
            </span>
          ) : (
            <Disc3 className="relative z-10 w-5 h-5 text-white/75" />
          )}
        </div>
      )}
    </div>
  );
};
