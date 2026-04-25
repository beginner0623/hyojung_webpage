import { motion } from 'framer-motion';
import { formatDisplayDate } from '../lib/gallery';
import type { PhotoItem } from '../data/photos';
import { ProgressivePhoto } from './ProgressivePhoto';

type DialPhotoItemProps = {
  photo: PhotoItem;
  isActive: boolean;
  isNear: boolean;
  style: {
    distance: number;
    x: number;
    y: number;
    scale: number;
    opacity: number;
    zIndex: number;
  };
};

export function DialPhotoItem({
  photo,
  isActive,
  isNear,
  style,
}: DialPhotoItemProps) {
  return (
    <motion.div
      className="absolute left-1/2 top-1/2"
      animate={{
        x: style.x,
        y: style.y,
        scale: style.scale,
        opacity: style.opacity,
      }}
      transition={{
        duration: 0.24,
        ease: [0.25, 0.9, 0.3, 1],
      }}
      style={{ zIndex: style.zIndex }}
    >
      <motion.button
        type="button"
        draggable={false}
        data-photo-id={photo.id}
        onDragStart={(event) => event.preventDefault()}
        className={`group relative aspect-[11/15] w-[11rem] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-[1.8rem] border p-2 text-left touch-none select-none cursor-grab active:cursor-grabbing shadow-[0_16px_28px_rgba(84,57,39,0.12)] transition-colors ${
          isActive
            ? 'border-white/90 bg-white/90'
            : 'border-white/60 bg-white/75 hover:border-rose-200/80'
        }`}
        style={{ willChange: 'transform, opacity', contain: 'layout paint style' }}
        whileHover={isNear ? { y: -2, scale: 1.01 } : undefined}
        whileTap={{ scale: 0.992 }}
      >
        <div className="pointer-events-none absolute inset-0 rounded-[1.6rem] bg-[linear-gradient(180deg,rgba(255,255,255,0)_45%,rgba(61,39,30,0.42)_100%)]" />
        <div className="h-full w-full overflow-hidden rounded-[1.25rem] bg-stone-200/70">
          <ProgressivePhoto
            carouselSrc={photo.carouselSrc}
            fallbackSrc={photo.modalSrc}
            alt={photo.alt}
            loading={style.distance < 1.2 ? 'eager' : 'lazy'}
            fetchPriority={style.distance < 1.2 ? 'high' : 'low'}
            width={800}
            height={1091}
            className="no-image-drag pointer-events-none h-full w-full rounded-[1.25rem] object-cover"
          />
        </div>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 p-4 text-white">
          <p className="font-serif text-xl">{photo.title}</p>
          <p className="mt-1 text-xs tracking-[0.22em] text-white/80">
            {formatDisplayDate(photo.date)}
          </p>
        </div>
        <div className="pointer-events-none absolute inset-0 rounded-[1.6rem] ring-1 ring-inset ring-white/22" />
      </motion.button>
    </motion.div>
  );
}
