import React, { useState } from 'react';

interface ResilientImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  iconName?: string;
}

export const ResilientImage: React.FC<ResilientImageProps> = ({
  src,
  alt,
  className = 'w-full h-44 object-cover rounded border border-light-outline-variant',
  fallbackLabel = 'Photograph attached privately',
  iconName = 'photo_camera',
}) => {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`${className} bg-light-surface-container-low flex flex-col items-center justify-center gap-gutter-xs p-gutter-md text-center`}
      >
        <span
          className="material-symbols-outlined text-headline-md text-light-primary"
          aria-hidden="true"
        >
          {iconName}
        </span>
        <span className="font-label text-label-sm text-light-on-surface-variant">
          {fallbackLabel}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};
