'use client';

import React, { useEffect } from 'react';
import Navbar from '@/components/Navbar';
import Hero from '@/components/Hero';
import MovieRow from '@/components/movie-ui/MovieRow';
import Footer from '@/components/Footer';
import { useMovieStore } from '@/store/feature/movie';
import type { Movie } from '@/store/feature/movie';

type HomeViewProps = {
  initialMovies: Movie[];
  initialTrending: Movie[];
};

const HomeView: React.FC<HomeViewProps> = ({
  initialMovies,
  initialTrending,
}) => {
  const { movies, myList, trending, getData, getTrending, seedHome } =
    useMovieStore();

  const activeMovies = movies.length > 0 ? movies : initialMovies;
  const activeTrending = trending.length > 0 ? trending : initialTrending;
  const myMovies = activeMovies.filter((m: Movie) => myList.includes(m.id));

  useEffect(() => {
    if (initialMovies.length > 0 || initialTrending.length > 0) {
      seedHome(initialMovies, initialTrending);
    }
    if (initialMovies.length === 0) {
      getData();
    }
    if (initialTrending.length === 0) {
      getTrending();
    }
  }, [initialMovies, initialTrending, getData, getTrending, seedHome]);

  const heroMovies = activeMovies
    .filter((m: Movie) => m.author?.role === 'superadmin')
    .slice(0, 6);
  const regularMovies = activeMovies.filter(
    (m: Movie) => m.author?.role !== 'superadmin',
  );

  return (
    <main className="min-h-screen">
      <Navbar />
      <Hero movies={heroMovies} />

      <div className="relative mt-24 md:mt-32 z-10 space-y-6 md:space-y-10">
        <MovieRow title="Popular Series" movies={regularMovies.slice(0, 10)} />

        <div id="rilis-baru" className="scroll-mt-24">
          <MovieRow
            title="New Releases"
            movies={regularMovies
              .filter((m: Movie) => m.isNewEpisode)
              .slice(0, 8)}
          />
        </div>

        {myMovies.length > 0 && (
          <div id="daftar-saya" className="scroll-mt-24">
            <MovieRow title="My List" movies={myMovies} />
          </div>
        )}

        <MovieRow
          title="Trending Now"
          movies={activeTrending.filter(
            (m: Movie) => m.author?.role !== 'superadmin',
          )}
        />
      </div>

      <Footer />
    </main>
  );
};

export default HomeView;
