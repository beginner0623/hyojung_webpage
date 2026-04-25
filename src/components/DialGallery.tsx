import { useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { DialPhotoItem } from './DialPhotoItem';
import { siteCopy } from '../data/siteCopy';
import { getCircularDistance, getDialPhotoPosition } from '../lib/gallery';
import type { PhotoItem } from '../data/photos';

type DialGalleryProps = {
  photos: PhotoItem[];
  onSelect: (photo: PhotoItem) => void;
};

export function DialGallery({ photos, onSelect }: DialGalleryProps) {
  const [rotation, setRotation] = useState(0);
  const dragStartRef = useRef<number | null>(null);
  const dragRotationRef = useRef(0);
  const isDraggingRef = useRef(false);
  const activePointerIdRef = useRef<number | null>(null);
  const pointerDownPhotoIdRef = useRef<string | null>(null);
  const movedDistanceRef = useRef(0);
  const suppressClickRef = useRef(false);
  const rotationStep = 360 / photos.length;
  const dragSensitivity = 0.22;
  const dragThreshold = 7;

  const positions = useMemo(
    () => photos.map((_, index) => getDialPhotoPosition(index, photos.length, rotation)),
    [photos, rotation],
  );

  const frontPhotoIndex = useMemo(() => {
    let bestIndex = 0;
    let bestZIndex = -Infinity;

    positions.forEach((position, index) => {
      if (position.zIndex > bestZIndex) {
        bestZIndex = position.zIndex;
        bestIndex = index;
      }
    });

    return bestIndex;
  }, [positions]);

  const getPhotoIdFromTarget = (target: EventTarget | null) => {
    if (!(target instanceof Element)) {
      return null;
    }

    return target.closest<HTMLButtonElement>('[data-photo-id]')?.dataset.photoId ?? null;
  };

  const photoById = useMemo(() => {
    return new Map(photos.map((photo) => [photo.id, photo]));
  }, [photos]);

  const visiblePhotoIndices = useMemo(() => {
    return photos
      .map((_, index) => ({
        index,
        distance: getCircularDistance(index, frontPhotoIndex, photos.length),
      }))
      .filter((item) => item.distance <= 4)
      .map((item) => item.index);
  }, [frontPhotoIndex, photos]);

  const earliestPhotoIndex = useMemo(() => {
    if (photos.length === 0) {
      return 0;
    }

    return photos.reduce((earliestIndex, photo, index) => {
      return photo.date < photos[earliestIndex].date ? index : earliestIndex;
    }, 0);
  }, [photos]);

  const moveToEarliestPhoto = () => {
    setRotation(-(earliestPhotoIndex * rotationStep));
  };

  return (
    <div className="album-panel album-panel--gallery relative mx-auto min-h-[46rem] max-w-6xl overflow-hidden px-6 py-10">
      <div className="mx-auto max-w-2xl text-center">
        <p className="text-sm tracking-[0.2em] text-stone-500">{siteCopy.dialGallery.eyebrow}</p>
        <h2 className="mt-3 font-serif text-4xl text-stone-800">{siteCopy.dialGallery.title}</h2>
        <p className="mt-4 text-sm leading-7 text-stone-600">
          {siteCopy.dialGallery.description}
        </p>
      </div>

      <div className="mt-8 flex items-center justify-center gap-4">
        <button
          type="button"
          onClick={moveToEarliestPhoto}
          className="album-chip album-chip-action px-5 py-2 text-sm text-stone-700 transition"
        >
          처음으로
        </button>
        <button
          type="button"
          onClick={() => setRotation((current) => current + rotationStep)}
          className="album-chip album-chip-action px-5 py-2 text-sm text-stone-700 transition"
        >
          {siteCopy.dialGallery.prevButton}
        </button>
        <button
          type="button"
          onClick={() => setRotation((current) => current - rotationStep)}
          className="album-chip album-chip-action px-5 py-2 text-sm text-stone-700 transition"
        >
          {siteCopy.dialGallery.nextButton}
        </button>
      </div>

      <motion.div
        className="no-native-drag relative mt-10 h-[29rem] w-full touch-none cursor-grab active:cursor-grabbing"
        onDragStartCapture={(event) => {
          event.preventDefault();
        }}
        onPointerDownCapture={(event) => {
          dragStartRef.current = event.clientX;
          dragRotationRef.current = rotation;
          isDraggingRef.current = false;
          activePointerIdRef.current = event.pointerId;
          pointerDownPhotoIdRef.current = getPhotoIdFromTarget(event.target);
          movedDistanceRef.current = 0;
          suppressClickRef.current = false;
        }}
        onPointerMoveCapture={(event) => {
          if (dragStartRef.current === null || activePointerIdRef.current !== event.pointerId) {
            return;
          }

          const delta = event.clientX - dragStartRef.current;
          movedDistanceRef.current = Math.abs(delta);

          if (!isDraggingRef.current && movedDistanceRef.current < dragThreshold) {
            return;
          }

          if (!isDraggingRef.current) {
            isDraggingRef.current = true;
            suppressClickRef.current = true;
            event.currentTarget.setPointerCapture(event.pointerId);
          }

          setRotation(dragRotationRef.current - delta * dragSensitivity);
        }}
        onPointerUpCapture={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) {
            event.currentTarget.releasePointerCapture(event.pointerId);
          }

          const releasedPhotoId = getPhotoIdFromTarget(event.target);
          const shouldOpenModal =
            !isDraggingRef.current &&
            movedDistanceRef.current < dragThreshold &&
            pointerDownPhotoIdRef.current !== null &&
            pointerDownPhotoIdRef.current === releasedPhotoId;

          if (shouldOpenModal) {
            const selectedPhotoId = pointerDownPhotoIdRef.current;
            const selectedPhoto = selectedPhotoId ? photoById.get(selectedPhotoId) : undefined;

            if (selectedPhoto) {
              onSelect(selectedPhoto);
            }
          }

          dragStartRef.current = null;
          activePointerIdRef.current = null;
          isDraggingRef.current = false;
          pointerDownPhotoIdRef.current = null;
          movedDistanceRef.current = 0;
          requestAnimationFrame(() => {
            suppressClickRef.current = false;
          });
        }}
        onPointerCancelCapture={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) {
            event.currentTarget.releasePointerCapture(event.pointerId);
          }
          dragStartRef.current = null;
          activePointerIdRef.current = null;
          isDraggingRef.current = false;
          pointerDownPhotoIdRef.current = null;
          movedDistanceRef.current = 0;
          suppressClickRef.current = false;
        }}
        onPointerLeave={() => {
          if (!isDraggingRef.current) {
            dragStartRef.current = null;
            activePointerIdRef.current = null;
            pointerDownPhotoIdRef.current = null;
            movedDistanceRef.current = 0;
          }
        }}
        onClickCapture={(event) => {
          if (!suppressClickRef.current) {
            return;
          }

          event.preventDefault();
          event.stopPropagation();
        }}
      >
        <div className="absolute inset-x-16 top-1/2 h-px -translate-y-1/2 bg-[linear-gradient(90deg,rgba(221,204,192,0),rgba(221,204,192,0.75),rgba(221,204,192,0))]" />
        <div className="absolute inset-x-12 bottom-[5.2rem] h-[3.2rem] rounded-full bg-[radial-gradient(circle,rgba(117,84,65,0.16),rgba(117,84,65,0)_72%)] blur-2xl" />
        {visiblePhotoIndices.map((index) => {
          const photo = photos[index];
          const position = positions[index];
          const circularDistance = getCircularDistance(index, frontPhotoIndex, photos.length);
          return (
            <DialPhotoItem
              key={photo.id}
              photo={photo}
              style={position}
              isActive={index === frontPhotoIndex || position.isFront}
              isNear={position.isNear}
            />
          );
        })}
      </motion.div>

      <div className="album-note album-note--current mx-auto mt-6 max-w-3xl rounded-[1.8rem] p-5 text-center">
        <p className="text-sm tracking-[0.2em] text-stone-500">{siteCopy.dialGallery.currentLabel}</p>
        <p className="mt-3 font-serif text-3xl text-stone-800">{photos[frontPhotoIndex]?.title}</p>
        <p className="mt-2 text-sm leading-7 text-stone-600">
          {photos[frontPhotoIndex]?.description}
        </p>
      </div>
    </div>
  );
}
