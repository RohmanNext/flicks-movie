import type { Movie } from '@/store/feature/movie';

const DEFAULT_TIMEOUT = 2500;

async function fetchJson<T>(url: string, headers?: Record<string, string>): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT);

  try {
    const res = await fetch(url, {
      headers,
      signal: controller.signal,
      next: { revalidate: 30 },
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function loadInitial(): Promise<{
  movies: Movie[];
  trending: Movie[];
}> {
  const backendBase = (
    process.env.BACKEND_URL ||
    process.env.NEXT_PUBLIC_BACKEND_URL ||
    (process.env.VERCEL ? '' : 'http://127.0.0.1:8001')
  ).replace(/\/$/, '');

  if (backendBase) {
    const [moviesRes, trendingRes] = await Promise.all([
      fetchJson<{ success?: boolean; data?: Movie[] }>(`${backendBase}/api/movies`),
      fetchJson<{ success?: boolean; data?: Movie[] }>(`${backendBase}/api/movies/trending`),
    ]);

    if (moviesRes?.data?.length) {
      return {
        movies: moviesRes.data,
        trending: trendingRes?.data ?? [],
      };
    }
  }

  return { movies: [], trending: [] };
}
