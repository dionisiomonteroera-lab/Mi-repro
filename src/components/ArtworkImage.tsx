import React, { useState } from 'react';

interface ArtworkImageProps {
  src: string;
  alt: string;
  className?: string;
  style?: React.CSSProperties;
  fallbackIcon?: string;
}

export const ArtworkImage: React.FC<ArtworkImageProps> = ({
  src,
  alt,
  className = '',
  style,
  fallbackIcon = 'album',
}) => {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        role="img"
        aria-label={alt}
        style={style}
        className={`${className} flex items-center justify-center bg-gradient-to-br from-primary-container via-surface-container-high to-oxford-blue text-on-surface-variant`}
      >
        <span className="material-symbols-outlined text-headline-md opacity-80" aria-hidden="true">
          {fallbackIcon}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      className={className}
      style={style}
      onError={() => setFailed(true)}
    />
  );
};
