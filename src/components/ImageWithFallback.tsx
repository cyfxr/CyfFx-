import React from 'react';
import { BarChart2 } from 'lucide-react';

interface ImageWithFallbackProps {
  src?: string | null;
  alt: string;
  className?: string;
  aspectClassName?: string;
  fallbackTitle?: string;
}

export const ImageWithFallback: React.FC<ImageWithFallbackProps> = ({
  src,
  alt,
  className = 'w-full h-full object-cover',
  aspectClassName = 'aspect-[4/3]',
  fallbackTitle,
}) => {
  const [failed, setFailed] = React.useState(false);

  React.useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        className={`relative w-full ${aspectClassName} overflow-hidden bg-gradient-to-br from-[#191D25] via-[#12151B] to-[#0B0C0E] flex flex-col items-center justify-center p-6 text-center`}
      >
        <div className="cyf-grid-bg absolute inset-0 opacity-60" />
        <BarChart2 className="relative z-10 w-8 h-8 text-[#C8A96A]/70 mb-3" strokeWidth={1.5} />
        {fallbackTitle && (
          <p className="relative z-10 text-xs font-medium text-[#A1A7B3] max-w-[200px] truncate">
            {fallbackTitle}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className={`relative w-full ${aspectClassName} overflow-hidden bg-[#12151B]`}>
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={className}
      />
    </div>
  );
};
