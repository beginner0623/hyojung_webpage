import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { DialGallery } from './components/DialGallery';
import { MobileGallery } from './components/MobileGallery';
import { PhotoDetailModal } from './components/PhotoDetailModal';
import { SectionShell } from './components/SectionShell';
import { photos } from './data/photos';
import { siteCopy } from './data/siteCopy';
import { useMediaQuery } from './hooks/useMediaQuery';
import { formatDisplayDate } from './lib/gallery';

const bottomImages = [
  '/bottom_image/KakaoTalk_20260411_020006414.jpg',
  '/bottom_image/KakaoTalk_20260411_020006414_02.jpg',
  '/bottom_image/KakaoTalk_20260411_020006414_03.jpg',
];

export default function App() {
  const isDesktop = useMediaQuery('(min-width: 1024px)');
  const [selectedPhotoId, setSelectedPhotoId] = useState<string | null>(null);

  const sortedPhotos = useMemo(
    () => [...photos].sort((a, b) => a.date.localeCompare(b.date)),
    [],
  );

  const selectedPhotoIndex = useMemo(
    () => sortedPhotos.findIndex((photo) => photo.id === selectedPhotoId),
    [selectedPhotoId, sortedPhotos],
  );

  const selectedPhoto = selectedPhotoIndex >= 0 ? sortedPhotos[selectedPhotoIndex] : null;

  const heroDateRange = useMemo(() => {
    const first = sortedPhotos[0];
    const last = sortedPhotos[sortedPhotos.length - 1];

    if (!first || !last) {
      return '';
    }

    return `${formatDisplayDate(first.date)} - ${formatDisplayDate(last.date)}`;
  }, [sortedPhotos]);

  const handleSelectPhoto = (photoId: string) => {
    setSelectedPhotoId(photoId);
  };

  const handleCloseModal = () => {
    setSelectedPhotoId(null);
  };

  const handlePreviousPhoto = () => {
    if (selectedPhotoIndex <= 0) {
      return;
    }

    setSelectedPhotoId(sortedPhotos[selectedPhotoIndex - 1]?.id ?? null);
  };

  const handleNextPhoto = () => {
    if (selectedPhotoIndex < 0 || selectedPhotoIndex >= sortedPhotos.length - 1) {
      return;
    }

    setSelectedPhotoId(sortedPhotos[selectedPhotoIndex + 1]?.id ?? null);
  };

  return (
    <div className="wedding-canvas relative isolate min-h-screen overflow-x-hidden text-stone-800">
      <div className="wedding-backdrop pointer-events-none fixed inset-0 overflow-hidden">
        <div className="wedding-layer wedding-layer-base" />
        <div className="wedding-layer wedding-layer-paper" />
        <div className="wedding-layer wedding-layer-veil" />
        <div className="wedding-layer wedding-layer-pearls" />
        <div className="wedding-layer wedding-layer-lace" />
        <div className="wedding-layer wedding-layer-floral" />
      </div>

      <SectionShell className="relative z-10 pt-10 lg:pt-16">
        <motion.header
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: 'easeOut' }}
          className="hero-album relative mx-auto max-w-4xl text-center"
        >
          <div className="hero-wedding-ornament" aria-hidden="true" />
          <div className="hero-album-copy relative z-[1] mx-auto max-w-3xl">
            <p className="font-serif text-sm tracking-[0.24em] text-stone-500">
              {siteCopy.hero.eyebrow}
            </p>
            <h1 className="mt-4 font-serif text-4xl leading-tight text-stone-800 sm:text-5xl lg:text-7xl">
              {siteCopy.hero.title[0]}
              <br />
              {siteCopy.hero.title[1]}
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-sm leading-7 text-stone-600 sm:text-base">
              {siteCopy.hero.description}
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 text-sm text-stone-500 sm:flex-row">
              <span className="album-chip px-4 py-2">
                {sortedPhotos.length}
                {siteCopy.hero.memoryCountLabel}
              </span>
              <span className="album-chip px-4 py-2">
                {heroDateRange}
              </span>
            </div>
          </div>
        </motion.header>
      </SectionShell>

      <SectionShell className="relative z-10 pb-16 pt-8 lg:pb-24 lg:pt-10">
        <AnimatePresence mode="wait">
          {isDesktop ? (
            <motion.div
              key="desktop-gallery"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.45, ease: 'easeOut' }}
            >
              <DialGallery
                photos={sortedPhotos}
                onSelect={(photo) => handleSelectPhoto(photo.id)}
              />
            </motion.div>
          ) : (
            <motion.div
              key="mobile-gallery"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.45, ease: 'easeOut' }}
            >
              <MobileGallery
                photos={sortedPhotos}
                onSelect={(photo) => handleSelectPhoto(photo.id)}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </SectionShell>

      <SectionShell className="relative z-10 pb-12 lg:pb-20">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.4 }}
          transition={{ duration: 0.7, ease: 'easeOut' }}
          className="album-panel album-panel--summary mx-auto grid max-w-5xl gap-4 p-5 md:grid-cols-3"
        >
          {bottomImages.map((src, index) => (
            <div
              key={src}
              className="album-note album-note--summary overflow-hidden rounded-[1.5rem] p-2"
            >
              <div className="relative h-[16rem] overflow-hidden rounded-[1.1rem] sm:h-[18rem] lg:h-[19rem]">
                <img
                  src={src}
                  alt={`하단 포토 카드 ${index + 1}`}
                  className="h-full w-full object-cover object-center"
                  loading="lazy"
                />
                <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(255,255,255,0.04),rgba(70,45,35,0.14))]" />
              </div>
            </div>
          ))}
        </motion.div>
      </SectionShell>

      <PhotoDetailModal
        photo={selectedPhoto}
        onClose={handleCloseModal}
        onPrevious={handlePreviousPhoto}
        onNext={handleNextPhoto}
        canGoPrevious={selectedPhotoIndex > 0}
        canGoNext={selectedPhotoIndex >= 0 && selectedPhotoIndex < sortedPhotos.length - 1}
      />
    </div>
  );
}
