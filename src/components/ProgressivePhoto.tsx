import { useEffect, useState } from 'react';

type ProgressivePhotoProps = {
  carouselSrc: string;
  fallbackSrc: string;
  alt: string;
  className: string;
  width: number;
  height: number;
  loading: 'eager' | 'lazy';
  fetchPriority?: 'high' | 'low' | 'auto';
};

export function ProgressivePhoto({
  carouselSrc,
  fallbackSrc,
  alt,
  className,
  width,
  height,
  loading,
  fetchPriority = 'auto',
}: ProgressivePhotoProps) {
  const [currentSrc, setCurrentSrc] = useState(carouselSrc || fallbackSrc);

  useEffect(() => {
    setCurrentSrc(carouselSrc || fallbackSrc);
  }, [carouselSrc, fallbackSrc]);

  return (
    <img
      src={currentSrc}
      alt={alt}
      draggable={false}
      loading={loading}
      fetchPriority={fetchPriority}
      decoding="async"
      width={width}
      height={height}
      onError={() => {
        if (currentSrc !== fallbackSrc) {
          setCurrentSrc(fallbackSrc);
        }
      }}
      onDragStart={(event) => event.preventDefault()}
      className={className}
    />
  );
}
