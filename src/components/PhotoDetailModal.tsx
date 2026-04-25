import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { siteCopy } from '../data/siteCopy';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { formatDisplayDate } from '../lib/gallery';
import type { PhotoItem } from '../data/photos';

type PhotoDetailModalProps = {
  photo: PhotoItem | null;
  onClose: () => void;
  onPrevious: () => void;
  onNext: () => void;
  canGoPrevious: boolean;
  canGoNext: boolean;
};

export function PhotoDetailModal({
  photo,
  onClose,
  onPrevious,
  onNext,
  canGoPrevious,
  canGoNext,
}: PhotoDetailModalProps) {
  const isMobile = useMediaQuery('(max-width: 1023px)');

  useEffect(() => {
    if (!photo) {
      document.body.classList.remove('modal-open');
      return;
    }

    const handleKeydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
        return;
      }

      if (event.key === 'ArrowLeft') {
        event.preventDefault();

        if (canGoPrevious) {
          onPrevious();
        }

        return;
      }

      if (event.key === 'ArrowRight') {
        event.preventDefault();

        if (canGoNext) {
          onNext();
        }
      }
    };

    document.body.classList.add('modal-open');
    window.addEventListener('keydown', handleKeydown);

    return () => {
      document.body.classList.remove('modal-open');
      window.removeEventListener('keydown', handleKeydown);
    };
  }, [canGoNext, canGoPrevious, onClose, onNext, onPrevious, photo]);

  return (
    <AnimatePresence>
      {photo ? (
        <motion.div
          className={`fixed inset-0 z-50 flex bg-stone-950/45 backdrop-blur-sm ${
            isMobile ? 'items-end justify-stretch p-0' : 'items-center justify-center p-4'
          }`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className={`album-page album-page--modal relative overflow-hidden ${
              isMobile
                ? 'max-h-[88vh] w-full rounded-t-[2rem] border-b-0'
                : 'w-full max-w-4xl rounded-[2rem]'
            }`}
            initial={isMobile ? { opacity: 0, y: 120 } : { opacity: 0, y: 24, scale: 0.96 }}
            animate={isMobile ? { opacity: 1, y: 0 } : { opacity: 1, y: 0, scale: 1 }}
            exit={isMobile ? { opacity: 0, y: 80 } : { opacity: 0, y: 18, scale: 0.97 }}
            transition={{ duration: 0.35, ease: 'easeOut' }}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="album-page-decor" aria-hidden="true" />
            <div className={`album-page-topbar ${isMobile ? 'px-4 pb-1 pt-3' : 'px-5 pb-1 pt-5'}`}>
              <button
                type="button"
                onClick={onClose}
                className="album-modal-close"
                aria-label={siteCopy.modal.closeButton}
              >
                <svg
                  className="album-modal-close__icon"
                  viewBox="0 0 12 12"
                  fill="none"
                  aria-hidden="true"
                >
                  <path d="M2 2L10 10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                  <path d="M10 2L2 10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
                <span>{siteCopy.modal.closeButton}</span>
              </button>
            </div>

            <div className={isMobile ? 'album-page-sheet overflow-y-auto' : 'album-page-sheet album-page-sheet--desktop grid'}>
              <div className={`album-photo-well ${isMobile ? 'px-4 pb-3 pt-1' : ''}`}>
                <div className="album-photo-board">
                  <div className="album-photo-stage">
                    <div className="album-photo-mat">
                      <img
                        src={photo.modalSrc}
                        alt={photo.alt}
                        loading="eager"
                        decoding="async"
                        draggable={false}
                        onDragStart={(event) => event.preventDefault()}
                        className={`w-full rounded-[1.35rem] object-cover ${
                          isMobile ? 'no-image-drag h-[20rem] object-center' : 'no-image-drag album-photo-image object-center'
                        }`}
                      />
                    </div>
                  </div>
                </div>
              </div>
              <div className={`album-page-copy flex flex-col ${isMobile ? 'px-4 pb-6 pt-2' : ''}`}>
                <div className="album-caption-stack">
                  <p className="text-[13px] tracking-[0.22em] text-stone-500">{siteCopy.modal.eyebrow}</p>
                  <h3 className="mt-3 font-serif text-[2rem] leading-tight text-stone-800 sm:text-[2.5rem]">{photo.title}</h3>
                  <p className="album-detail-date mt-5 text-sm tracking-[0.22em]">
                    {formatDisplayDate(photo.date)}
                  </p>
                  <p className={`text-stone-600 ${isMobile ? 'mt-5 text-[15px] leading-7' : 'mt-7 text-base leading-8'}`}>
                    {photo.description}
                  </p>
                  <div className="album-modal-nav mt-6">
                    <button
                      type="button"
                      onClick={onPrevious}
                      className="album-modal-nav-button"
                      aria-label="이전 사진 보기"
                      disabled={!canGoPrevious}
                    >
                      이전
                    </button>
                    <button
                      type="button"
                      onClick={onNext}
                      className="album-modal-nav-button"
                      aria-label="다음 사진 보기"
                      disabled={!canGoNext}
                    >
                      다음
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
