import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { siteCopy } from '../data/siteCopy';
import { formatDisplayDate } from '../lib/gallery';
import type { PhotoItem } from '../data/photos';
import { ProgressivePhoto } from './ProgressivePhoto';

type MobileGalleryProps = {
  photos: PhotoItem[];
  onSelect: (photo: PhotoItem) => void;
};

export function MobileGallery({ photos, onSelect }: MobileGalleryProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [dragOffset, setDragOffset] = useState(0);
  const pointerStartXRef = useRef<number | null>(null);
  const pointerStartPhotoIdRef = useRef<string | null>(null);
  const movedDistanceRef = useRef(0);
  const isSwipingRef = useRef(false);
  const activePointerIdRef = useRef<number | null>(null);
  const dragOffsetFrameRef = useRef<number | null>(null);
  const pendingDragOffsetRef = useRef(0);
  const tapThreshold = 8;
  const swipeThreshold = 54;

  const activePhoto = photos[activeIndex];

  const glowPalette = useMemo(
    () => [
      'rgba(207, 175, 146, 0.26)',
      'rgba(196, 168, 151, 0.22)',
      'rgba(158, 128, 107, 0.18)',
      'rgba(180, 150, 122, 0.2)',
      'rgba(132, 102, 88, 0.16)',
    ],
    [],
  );

  const currentGlow = glowPalette[activeIndex % glowPalette.length];

  const getPhotoIdFromTarget = (target: EventTarget | null) => {
    if (!(target instanceof Element)) {
      return null;
    }

    return target.closest<HTMLButtonElement>('[data-mobile-photo-id]')?.dataset.mobilePhotoId ?? null;
  };

  const photoById = useMemo(() => new Map(photos.map((photo) => [photo.id, photo])), [photos]);

  const earliestPhotoIndex = useMemo(() => {
    if (photos.length === 0) {
      return 0;
    }

    return photos.reduce((earliestIndex, photo, index) => {
      return photo.date < photos[earliestIndex].date ? index : earliestIndex;
    }, 0);
  }, [photos]);

  const clampIndex = (nextIndex: number) => Math.max(0, Math.min(photos.length - 1, nextIndex));

  const updateDragOffset = (nextOffset: number) => {
    pendingDragOffsetRef.current = nextOffset;

    if (dragOffsetFrameRef.current !== null) {
      return;
    }

    dragOffsetFrameRef.current = requestAnimationFrame(() => {
      dragOffsetFrameRef.current = null;
      setDragOffset(pendingDragOffsetRef.current);
    });
  };

  useEffect(() => {
    return () => {
      if (dragOffsetFrameRef.current !== null) {
        cancelAnimationFrame(dragOffsetFrameRef.current);
      }
    };
  }, []);

  return (
    <div className="album-panel album-panel--mobile mx-auto max-w-xl overflow-hidden px-4 py-6 sm:px-5">
      <div className="text-center">
        <p className="text-sm tracking-[0.2em] text-stone-500">{siteCopy.mobileGallery.eyebrow}</p>
        <h2 className="mt-3 font-serif text-3xl text-stone-800">{siteCopy.mobileGallery.title}</h2>
        <p className="mt-4 text-sm leading-7 text-stone-600">{siteCopy.mobileGallery.description}</p>
      </div>

      <div className="relative mt-8">
        <div
          className="pointer-events-none absolute inset-x-10 top-12 h-36 rounded-full opacity-70 blur-2xl transition-colors duration-500"
          style={{
            background: `radial-gradient(circle, ${currentGlow} 0%, rgba(255,250,245,0) 72%)`,
          }}
        />

        <div
          className="no-native-drag relative isolate h-[25rem] touch-pan-y overflow-hidden"
          onDragStartCapture={(event) => {
            event.preventDefault();
          }}
          onPointerDownCapture={(event) => {
            pointerStartXRef.current = event.clientX;
            pointerStartPhotoIdRef.current = getPhotoIdFromTarget(event.target);
            movedDistanceRef.current = 0;
            isSwipingRef.current = false;
            activePointerIdRef.current = event.pointerId;
          }}
          onPointerMoveCapture={(event) => {
            if (pointerStartXRef.current === null || activePointerIdRef.current !== event.pointerId) {
              return;
            }

            const delta = event.clientX - pointerStartXRef.current;
            movedDistanceRef.current = Math.abs(delta);

            if (!isSwipingRef.current && movedDistanceRef.current < tapThreshold) {
              return;
            }

            isSwipingRef.current = true;
            updateDragOffset(delta);
          }}
          onPointerUpCapture={(event) => {
            if (pointerStartXRef.current === null || activePointerIdRef.current !== event.pointerId) {
              return;
            }

            const delta = event.clientX - pointerStartXRef.current;
            const releasedPhotoId = getPhotoIdFromTarget(event.target);

            if (isSwipingRef.current && Math.abs(delta) >= swipeThreshold) {
              setActiveIndex((current) => clampIndex(current + (delta < 0 ? 1 : -1)));
            } else if (
              !isSwipingRef.current &&
              movedDistanceRef.current < tapThreshold &&
              pointerStartPhotoIdRef.current &&
              pointerStartPhotoIdRef.current === releasedPhotoId
            ) {
              const selectedPhoto = photoById.get(pointerStartPhotoIdRef.current);

              if (selectedPhoto) {
                onSelect(selectedPhoto);
              }
            }

            pointerStartXRef.current = null;
            pointerStartPhotoIdRef.current = null;
            movedDistanceRef.current = 0;
            isSwipingRef.current = false;
            activePointerIdRef.current = null;
            updateDragOffset(0);
          }}
          onPointerCancelCapture={() => {
            pointerStartXRef.current = null;
            pointerStartPhotoIdRef.current = null;
            movedDistanceRef.current = 0;
            isSwipingRef.current = false;
            activePointerIdRef.current = null;
            updateDragOffset(0);
          }}
        >
          {photos.map((photo, index) => {
            const relative = index - activeIndex;
            const absRelative = Math.abs(relative);
            const direction = relative === 0 ? 0 : relative > 0 ? 1 : -1;
            const dragInfluence = dragOffset * Math.max(0.4, 1 - absRelative * 0.22);
            const baseX = relative * 116;
            const x = baseX + dragInfluence;
            const y = absRelative * 5 + (relative === 0 ? 0 : 2);
            const scale = 1 - absRelative * 0.03;
            const opacity = 1 - absRelative * 0.16;
            const rotate = direction * -0.5;
            const zIndex = 100 - absRelative * 10;
            const isInteractable = absRelative <= 2;
            const shouldMountCard = absRelative <= 2;

            if (!shouldMountCard) {
              return null;
            }

            return (
              <motion.button
                key={photo.id}
                type="button"
                draggable={false}
                data-mobile-photo-id={photo.id}
                onDragStart={(event) => event.preventDefault()}
                className="absolute left-1/2 top-0 h-[21rem] w-[15.25rem] -translate-x-1/2 touch-pan-y cursor-grab overflow-hidden rounded-[2rem] border border-white/75 bg-white/82 p-2 text-left shadow-[0_14px_34px_rgba(96,67,51,0.14)] active:cursor-grabbing"
                animate={{
                  x,
                  y,
                  scale,
                  opacity,
                  rotate,
                  visibility: isInteractable ? 'visible' : 'hidden',
                }}
                transition={{
                  duration: 0.24,
                  ease: [0.25, 0.9, 0.3, 1],
                }}
                style={{
                  zIndex,
                  pointerEvents: isInteractable ? 'auto' : 'none',
                  willChange: 'transform, opacity',
                  backfaceVisibility: 'hidden',
                  WebkitBackfaceVisibility: 'hidden',
                  contain: 'layout paint style',
                }}
                whileTap={{ scale: Math.max(scale - 0.01, 0.96) }}
              >
                <div className="pointer-events-none absolute inset-0 rounded-[1.7rem] bg-[linear-gradient(180deg,rgba(255,255,255,0)_38%,rgba(60,38,29,0.45)_100%)]" />
                <div className="h-full w-full overflow-hidden rounded-[1.55rem] bg-stone-200/70">
                  <ProgressivePhoto
                    carouselSrc={photo.carouselSrc}
                    fallbackSrc={photo.modalSrc}
                    alt={photo.alt}
                    loading={absRelative === 0 ? 'eager' : 'lazy'}
                    fetchPriority={absRelative === 0 ? 'high' : 'auto'}
                    width={610}
                    height={840}
                    className="no-image-drag pointer-events-none h-full w-full rounded-[1.55rem] object-cover"
                  />
                </div>
                <div className="pointer-events-none absolute inset-0 rounded-[1.7rem] ring-1 ring-inset ring-white/35" />
              </motion.button>
            );
          })}
        </div>

        <div className="mt-5 flex justify-center">
          <button
            type="button"
            onClick={() => setActiveIndex(earliestPhotoIndex)}
            className="album-chip album-chip-action px-5 py-2 text-sm text-stone-700 transition"
          >
            처음으로
          </button>
        </div>

        <div className="mt-5 flex justify-center gap-2">
          {photos.map((photo, index) => (
            <motion.button
              key={photo.id}
              type="button"
              draggable={false}
              aria-label={`${index + 1}번째 사진으로 이동`}
              onDragStart={(event) => event.preventDefault()}
              onClick={() => setActiveIndex(index)}
              className="h-2 rounded-full bg-stone-400/35"
              animate={{
                width: index === activeIndex ? 18 : 6,
                opacity: index === activeIndex ? 0.9 : 0.42,
                backgroundColor: index === activeIndex ? '#8a6a58' : '#bda999',
              }}
              transition={{ type: 'spring', stiffness: 260, damping: 20 }}
            />
          ))}
        </div>

        <motion.div
          key={activePhoto.id}
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: 'easeOut' }}
          className="album-note album-note--current mx-auto mt-5 max-w-sm rounded-[1.8rem] px-5 py-4 text-center"
        >
          <p className="text-xs tracking-[0.22em] text-stone-500">{siteCopy.mobileGallery.currentLabel}</p>
          <p className="mt-3 font-serif text-2xl text-stone-800">{activePhoto.title}</p>
          <p className="album-detail-date mt-1 text-xs tracking-[0.18em]">
            {formatDisplayDate(activePhoto.date)}
          </p>
          <p className="mt-3 text-sm leading-6 text-stone-600">{activePhoto.description}</p>
        </motion.div>
      </div>
    </div>
  );
}
