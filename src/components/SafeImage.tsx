import { useState } from 'react';
import { Scissors } from 'lucide-react';

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
  aspectClass?: string;
  loading?: 'eager' | 'lazy';
}

interface BarberPhotoProps extends SafeImageProps {
  showPhoto?: boolean;
  placeholderClassName?: string;
}

export function BarberPhoto({
  src,
  alt,
  showPhoto = true,
  placeholderClassName = '',
  ...rest
}: BarberPhotoProps) {
  if (!showPhoto) {
    return (
      <div
        role="img"
        aria-label={`${alt} — photo hidden`}
        className={`flex flex-col items-center justify-center bg-[#EFECE4] text-[#625E57] ${placeholderClassName} ${rest.aspectClass || ''} ${rest.className || ''}`}
      >
        <Scissors className="mb-2 h-6 w-6 text-[#9E7C44]" strokeWidth={1.5} />
        <span className="px-3 text-center text-xs font-medium">{alt}</span>
      </div>
    );
  }

  return <SafeImage src={src} alt={alt} {...rest} />;
}

export function SafeImage({
  src,
  alt,
  className = '',
  aspectClass = '',
  loading = 'lazy',
}: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#EFECE4] text-[#625E57] ${aspectClass} ${className}`}
        role="img"
        aria-label={alt}
      >
        <Scissors className="h-6 w-6 text-[#9E7C44] mb-2" strokeWidth={1.5} />
        <span className="text-xs font-medium px-3 text-center">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={loading}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${aspectClass} ${className}`}
    />
  );
}
