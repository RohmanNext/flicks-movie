import HomeView from '@/components/HomeView';
import { loadInitial } from '@/lib/loadMovies';
import { getImageUrl } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export default async function LandingPage() {
  const { movies, trending } = await loadInitial();
  const heroFirst = movies.find((m) => m.author?.role === 'superadmin');
  const heroImage = getImageUrl(heroFirst?.image);

  return (
    <>
      {heroImage ? (
        <link
          rel="preload"
          as="image"
          href={heroImage}
          fetchPriority="high"
        />
      ) : null}
      <HomeView initialMovies={movies} initialTrending={trending} />
    </>
  );
}
