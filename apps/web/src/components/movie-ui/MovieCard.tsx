import React from 'react';
import Link from 'next/link';
import { LuStar } from 'react-icons/lu';
import { motion } from 'framer-motion';
import Image from 'next/image';
import { getImageUrl } from '@/lib/utils';

type MovieCardProps = {
  movie: {
    id: string | number;
    title: string;
    image: string | null;
    rating: number | null;
    category?: string | null;
    isNewEpisode?: boolean;
    genre?: { name: string } | null;
  };
  isWide?: boolean;
};

const MovieCard: React.FC<MovieCardProps> = ({ movie, isWide }) => {
  const [imgSrc, setImgSrc] = React.useState(getImageUrl(movie.image) || '');

  React.useEffect(() => {
    setImgSrc(getImageUrl(movie.image) || '');
  }, [movie.image]);

  return (
    <Link href={`/movie/${movie.id}`}>
      <motion.div
        whileHover={{ scale: 1.05 }}
        className={`relative group cursor-pointer ${
          isWide ? 'aspect-video' : 'aspect-2/3'
        } rounded-2xl overflow-hidden isolate transform-gpu apple-shadow`}
      >
        {imgSrc ? (
          <Image
            src={imgSrc}
            alt={movie.title}
            fill
            sizes="(max-width:768px) 100vw, 33vw"
            loading="eager"
            decoding="sync"
            className="object-cover rounded-2xl transition-transform duration-500 group-hover:scale-110"
            referrerPolicy="no-referrer"
            unoptimized
            onError={() => setImgSrc('')}
          />
        ) : (
          <div className="w-full h-full bg-white/5 rounded-2xl flex items-center justify-center text-gray-600 text-xs">
            No Image
          </div>
        )}
        <div className="absolute inset-0 rounded-2xl bg-linear-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

        <div className="absolute bottom-0 left-0 right-0 p-4 translate-y-4 group-hover:translate-y-0 transition-transform duration-300 opacity-0 group-hover:opacity-100">
          <h3 className="text-white/80 font-semibold text-sm mb-1">
            {movie.title}
          </h3>
          <div className="flex items-center gap-1 text-yellow-400">
            <LuStar size={12} fill="currentColor" />
            <span className="text-xs font-medium text-white">
              {movie.rating ?? 0}/5
            </span>
          </div>
        </div>

        {movie.isNewEpisode && (
          <div className="absolute top-3 left-3 px-2 py-1 bg-purple-600 text-[10px] font-semibold text-white/80 rounded-md uppercase tracking-wider">
            New Episode
          </div>
        )}
      </motion.div>
    </Link>
  );
};

export default MovieCard;
