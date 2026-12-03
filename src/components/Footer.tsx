import React from 'react';

interface FooterProps {
  leftText: string;
  rightText?: string;
}

export const Footer: React.FC<FooterProps> = ({ leftText, rightText }) => {
  return (
    <footer className="border-t border-light-outline-variant bg-light-surface-container-lowest mt-auto">
      <div className="max-w-5xl mx-auto px-gutter-md sm:px-gutter-lg py-gutter-md flex flex-col sm:flex-row items-start sm:items-center justify-between gap-gutter-sm">
        <p className="font-body text-body-sm text-light-on-surface-variant">{leftText}</p>
        {rightText ? (
          <p className="font-body text-body-sm text-light-on-surface-variant">{rightText}</p>
        ) : (
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Emergencies: Call <strong className="font-semibold text-light-on-surface">112</strong>
          </p>
        )}
      </div>
    </footer>
  );
};
