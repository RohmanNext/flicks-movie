import Link from 'next/link';
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { LuFilm, LuPlay, LuVolume2, LuVolumeX } from 'react-icons/lu';
import { motion, AnimatePresence } from 'framer-motion';
import Modal from '@/components/Modal';
import { getImageUrl } from '@/lib/utils';

type Movie = {
  id: number;
  title: string;
  description: string | null;
  image: string | null;
  trailerId: string | null;
  genre?: { name: string } | null;
};

type HeroProps = {
  movies: Movie[];
};

const Hero: React.FC<HeroProps> = ({ movies }) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPreviewMode, setIsPreviewMode] = useState(false);
  const [isMuted, setIsMuted] = useState(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('hero-video-muted');
      return saved === 'true';
    }
    return true;
  });

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [isHeroVisible, setIsHeroVisible] = useState(true);

  const heroRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [loadedTrailer, setLoadedTrailer] = useState<string | null>(null);
  const [latchedMute, setLatchedMute] = useState(true);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      setMounted(true);
      setLatchedMute(isMuted);
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || movies.length === 0) return;
    movies.forEach((item) => {
      const url = getImageUrl(item.image);
      if (url) {
        const preloader = new window.Image();
        preloader.decoding = 'async';
        preloader.src = url;
      }
    });
  }, [movies]);

  useEffect(() => {
    const currentHero = heroRef.current;

    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsHeroVisible(entry.intersectionRatio >= 0.5);
      },
      { threshold: [0.5] },
    );

    if (currentHero) observer.observe(currentHero);

    return () => {
      if (currentHero) observer.unobserve(currentHero);
    };
  }, []);

  useEffect(() => {
    if (isModalOpen && isPreviewMode) {
      setIsPreviewMode(false);
    }
  }, [isModalOpen, isPreviewMode]);

  useEffect(() => {
    if (!isHeroVisible && isPreviewMode) {
      setIsPreviewMode(false);
    }
  }, [isHeroVisible, isPreviewMode]);

  const toggleMute = () => {
    const newMuted = !isMuted;

    setIsMuted(newMuted);
    localStorage.setItem('hero-video-muted', String(newMuted));

    if (iframeRef.current?.contentWindow) {
      iframeRef.current.contentWindow.postMessage(
        JSON.stringify({
          event: 'command',
          func: newMuted ? 'mute' : 'unMute',
          args: [],
        }),
        '*',
      );
    }
  };

  const movie = movies[currentIndex];

  const nextSlide = useCallback(() => {
    setCurrentIndex((prev) => (prev + 1) % movies.length);

    setIsPreviewMode(false);
  }, [movies.length]);

  const prevSlide = useCallback(() => {
    setCurrentIndex((prev) => (prev - 1 + movies.length) % movies.length);

    setIsPreviewMode(false);
  }, [movies.length]);

  useEffect(() => {
    if (!isHeroVisible || isDragging || isModalOpen) {
      return;
    }

    const previewTimeout = setTimeout(() => {
      setIsPreviewMode(true);

      const innerSlideTimeout = setTimeout(() => {
        nextSlide();
      }, 17000);

      return () => clearTimeout(innerSlideTimeout);
    }, 7000);

    return () => clearTimeout(previewTimeout);
  }, [currentIndex, isHeroVisible, isDragging, nextSlide, isModalOpen]);

  const handleDragEnd = (
    _event: MouseEvent | TouchEvent | PointerEvent,
    info: { offset: { x: number } },
  ) => {
    setIsDragging(false);

    const threshold = 100;

    if (info.offset.x < -threshold) {
      nextSlide();
    } else if (info.offset.x > threshold) {
      prevSlide();
    }
  };

  if (!movie) {
    return (
      <div className="relative h-[70vh] sm:h-[80vh] md:h-[90vh] lg:h-[96vh] w-full bg-white/2 flex flex-col items-center justify-center text-white/25 text-xs font-semibold uppercase tracking-widest border-b border-white/5 backdrop-blur-xl">
        <LuFilm size={28} className="mb-3 opacity-60" />
        No Data
      </div>
    );
  }

  return (
    <div
      ref={heroRef}
      className="relative h-[96vh] w-full overflow-hidden bg-transparent"
    >
      <div className="absolute inset-0 mask-[linear-gradient(to_bottom,black_65%,transparent_100%)]">
        <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={`image-${currentIndex}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.4 }}
          drag="x"
          dragConstraints={{
            left: 0,
            right: 0,
          }}
          onDragStart={() => setIsDragging(true)}
          onDragEnd={handleDragEnd}
          className="absolute inset-0 cursor-grab active:cursor-grabbing"
        >
          <div className="absolute inset-0 overflow-hidden pointer-events-none">
            {movie.image ? (
              <img
                src={getImageUrl(movie.image)}
                alt={movie.title}
                loading="eager"
                decoding="sync"
                fetchPriority="high"
                className="absolute inset-0 w-full h-full object-cover pointer-events-none select-none"
                onError={(e) => {
                  (e.target as HTMLImageElement).style.display = 'none';
                }}
              />
            ) : (
              <div className="w-full h-full bg-white/5" />
            )}
            {movie.trailerId && isHeroVisible && !isModalOpen && (
              <iframe
                key={movie.trailerId}
                ref={iframeRef}
                src={`https://www.youtube.com/embed/${movie.trailerId}?autoplay=1&mute=${
                  latchedMute ? 1 : 0
                }&controls=0&rel=0&modestbranding=1&iv_load_policy=3&disablekb=1&playsinline=1&fs=0&enablejsapi=1&loop=1&playlist=${
                  movie.trailerId
                }`}
                title={movie.title}
                tabIndex={-1}
                loading="eager"
                onLoad={() => setLoadedTrailer(movie.trailerId)}
                className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[max(100%,177.78vh)] h-[max(120%,56.25vw)] min-w-full min-h-[calc(100%+240px)] scale-[1.15] pointer-events-none transition-opacity duration-500 ${
                  isPreviewMode && loadedTrailer === movie.trailerId
                    ? 'opacity-100'
                    : 'opacity-0'
                }`}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              />
            )}
          </div>
        </motion.div>
        </AnimatePresence>
      </div>

      <div className="absolute inset-0 z-10 pointer-events-none">
        <div className="absolute inset-0 bg-linear-to-t from-brand-dark/40 via-transparent to-transparent" />
      </div>

      <div className="absolute bottom-20 md:bottom-28 left-6 md:left-12 lg:left-20 xl:left-28 right-6 md:right-auto max-w-2xl space-y-6 z-20">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={`content-${currentIndex}`}
            initial={{
              opacity: 0,
              y: 20,
            }}
            animate={{
              opacity: 1,
              y: 0,
            }}
            exit={{
              opacity: 0,
              y: -20,
            }}
            transition={{
              duration: 0.8,
            }}
          >
            <h1 className="text-2xl sm:text-3xl md:text-4xl font-semibold tracking-tight text-white/80 mb-5 leading-[1.1] drop-shadow-2xl">
              {movie.title}
            </h1>

            <p className="text-xs md:text-sm text-white/50 line-clamp-2 md:line-clamp-1 mb-6 leading-relaxed max-w-md md:max-w-lg drop-shadow-md font-medium">
              {movie.description || ''}
            </p>

            <div className="flex flex-row items-center gap-2.5">
              <button
                onClick={() => setIsModalOpen(true)}
                className="px-4 md:px-5 py-1.5 md:py-2 bg-white/90 text-black/80 hover:bg-white/90 rounded-full font-semibold flex items-center justify-center gap-1.5 transition-all text-xs shadow-xl active:scale-95 cursor-pointer whitespace-nowrap"
              >
                <LuPlay size={14} />
                Trailer
              </button>

              <Link
                href={`/movie/${movie.id}`}
                className="px-4 md:px-5 py-1.5 md:py-2 bg-white/10 backdrop-blur-3xl hover:bg-white/20 text-white/80 border border-white/20 rounded-full font-semibold flex items-center justify-center gap-1.5 transition-all text-xs active:scale-95 cursor-pointer whitespace-nowrap"
              >
                <LuFilm size={14} />
                Watch
              </Link>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-3 z-30">
        {movies.map((_, index) => (
          <button
            key={index}
            onClick={() => {
              setCurrentIndex(index);
              setIsPreviewMode(false);
            }}
            className={`w-2.5 h-2.5 transition-all duration-500 rounded-full cursor-pointer ${
              index === currentIndex
                ? 'bg-white/80 scale-110'
                : 'bg-white/20 hover:bg-white/40'
            }`}
          />
        ))}
      </div>

      <div className="absolute bottom-8 md:bottom-16 right-6 md:right-12 lg:right-20 xl:right-28 z-20">
        <button
          onClick={toggleMute}
          className="p-2 md:p-2.5 bg-white/10 backdrop-blur-2xl hover:bg-white/20 border border-white/10 rounded-full text-white/80 transition-all cursor-pointer"
        >
          {mounted ? (
            isMuted ? (
              <LuVolumeX size={18} />
            ) : (
              <LuVolume2 size={18} />
            )
          ) : (
            <LuVolume2 size={18} />
          )}
        </button>
      </div>

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={movie.title}
      >
        <div className="relative w-full aspect-video rounded-2xl overflow-hidden shadow-2xl border border-white/10 bg-black/40 flex items-center justify-center">
          {movie.trailerId ? (
            <iframe
              src={`https://www.youtube.com/embed/${movie.trailerId}?autoplay=1`}
              title={movie.title}
              className="w-full h-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          ) : (
            <div className="text-white/40 text-sm flex flex-col items-center gap-2">
              <LuFilm size={24} className="opacity-60" />

              <span>Trailer unavailable</span>
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
};

export default Hero;
