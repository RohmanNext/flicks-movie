import { create } from 'zustand';
import connectApi from '@/lib/api';
import { useAuthStore } from './auth';
import type { ApiResponse, Genre, Movie, MovieState, Wishlist } from './types';

export type { Genre, Movie, MovieState };

export interface AddMoviePayload {
  title: string;
  description?: string;
  fullDescription?: string;
  image?: string;
  rating?: number;
  year?: number;
  category?: string;
  isNewEpisode?: boolean;
  trailerId?: string;
  imdbLink?: string;
  tomatoLink?: string;
  genreId?: number;
}

const getStoredMyList = (): number[] => {
  if (typeof window === 'undefined') return [];
  try {
    const saved = localStorage.getItem('flicks_myList');
    return saved ? (JSON.parse(saved) as number[]) : [];
  } catch {
    return [];
  }
};

const getStoredList = (key: string): Movie[] => {
  if (typeof window === 'undefined') return [];
  try {
    const saved = localStorage.getItem(key);
    return saved ? (JSON.parse(saved) as Movie[]) : [];
  } catch {
    return [];
  }
};

const setStoredList = (key: string, items: Movie[]): void => {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(key, JSON.stringify(items));
  } catch {
    return;
  }
};

interface MovieStore extends MovieState {
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  } | null;
  getData: (params?: {
    genre?: string;
    sort?: string;
    search?: string;
    authorId?: number;
    page?: number;
    limit?: number;
    year?: number | string;
  }) => Promise<void>;
  addMovie: (movieData: AddMoviePayload) => Promise<ApiResponse<Movie>>;
  editMovie: (
    id: number,
    movieData: Partial<Movie>,
  ) => Promise<ApiResponse<Movie>>;
  deleteMovie: (id: number) => Promise<void>;
  getGenres: () => Promise<void>;
  fetchWishlist: () => Promise<void>;
  toggleMyList: (movieId: number) => Promise<void>;
  getMovie: (id: string | number) => Promise<void>;
  clearCurrentMovie: () => void;
  recordMovieView: (id: string | number) => Promise<void>;
  getTrending: () => Promise<void>;
  seedHome: (movies: Movie[], trending: Movie[]) => void;
}

export const useMovieStore = create<MovieStore>((set, get) => ({
  movies: [],
  genres: [],
  myList: getStoredMyList(),
  trending: [],
  currentMovie: null,
  loading: false,
  error: null,
  meta: null,

  seedHome: (movies, trending) => {
    if (movies.length > 0) {
      set({ movies });
      setStoredList('flicks_movies_cache', movies);
    }
    if (trending.length > 0) {
      set({ trending });
      setStoredList('flicks_trending_cache', trending);
    }
  },

  getData: async (params) => {
    const isDefaultQuery = !params || Object.keys(params).length === 0;
    const cached = isDefaultQuery ? get().movies : [];
    if (cached.length === 0) {
      const stored = isDefaultQuery ? getStoredList('flicks_movies_cache') : [];
      if (stored.length > 0) {
        set({ movies: stored, error: null });
      } else {
        set({ loading: true, error: null });
      }
    } else {
      set({ error: null });
    }
    try {
      const { data } = await connectApi.get<ApiResponse<Movie[]>>('/movies', {
        params,
      });
      set({ movies: data.data, meta: data.meta ?? null, loading: false });
      if (isDefaultQuery) {
        setStoredList('flicks_movies_cache', data.data);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unknown error';
      set({ error: msg, loading: false });
    }
  },

  addMovie: async (movieData) => {
    const { data } = await connectApi.post<ApiResponse<Movie>>(
      '/movie',
      movieData,
    );
    set((state) => ({ movies: [data.data, ...state.movies] }));
    return data;
  },

  editMovie: async (id, movieData) => {
    const { data } = await connectApi.patch<ApiResponse<Movie>>(
      `/movie/${id}`,
      movieData,
    );
    set((state) => ({
      movies: state.movies.map((m) => (m.id === id ? data.data : m)),
    }));
    return data;
  },

  deleteMovie: async (id) => {
    await connectApi.delete(`/movie/${id}`);
    set((state) => ({
      movies: state.movies.filter((m) => m.id !== id),
    }));
  },

  getGenres: async () => {
    try {
      const { data } = await connectApi.get<ApiResponse<Genre[]>>('/genres');
      set({ genres: data.data });
    } catch (err) {
      console.error('Fetch genres error:', err);
    }
  },

  fetchWishlist: async () => {
    const token = useAuthStore.getState().token;
    const localStorageToken =
      typeof window !== 'undefined' ? localStorage.getItem('token') : null;

    if (!token || !localStorageToken) {
      return;
    }

    try {
      const { data } =
        await connectApi.get<ApiResponse<Wishlist[]>>('/wishlist');
      const movieIds = data.data.map((item) => item.movieId);
      set({ myList: movieIds });
      if (typeof window !== 'undefined') {
        localStorage.setItem('flicks_myList', JSON.stringify(movieIds));
      }
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } })?.response
        ?.status;
      if (status === 401) {
        useAuthStore.getState().logout();
        return;
      }
      console.error('Fetch wishlist error:', err);
    }
  },

  toggleMyList: async (movieId) => {
    const { myList } = get();
    const exists = myList.includes(movieId);
    const newList = exists
      ? myList.filter((id) => id !== movieId)
      : [...myList, movieId];

    set({ myList: newList });
    if (typeof window !== 'undefined') {
      localStorage.setItem('flicks_myList', JSON.stringify(newList));
    }

    const token = useAuthStore.getState().token;
    const localStorageToken =
      typeof window !== 'undefined' ? localStorage.getItem('token') : null;

    if (token && localStorageToken) {
      try {
        if (exists) {
          await connectApi.delete(`/wishlist/${movieId}`);
        } else {
          await connectApi.post('/wishlist', { movieId });
        }
      } catch (err: unknown) {
        console.error('Failed to sync watchlist:', err);
        const status = (err as { response?: { status?: number } })?.response
          ?.status;
        if (status === 401) {
          useAuthStore.getState().logout();
        }
        set({ myList });
        if (typeof window !== 'undefined') {
          localStorage.setItem('flicks_myList', JSON.stringify(myList));
        }
      }
    }
  },

  getMovie: async (id) => {
    set({ loading: true, error: null });
    try {
      const { data } = await connectApi.get<
        ApiResponse<Movie & { related: Movie[] }>
      >(`/movie/${id}`);
      set({ currentMovie: data.data, loading: false });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unknown error';
      set({ error: msg, loading: false });
    }
  },

  clearCurrentMovie: () => set({ currentMovie: null }),

  recordMovieView: async (id) => {
    try {
      await connectApi.post(`/movie/${id}/view`);
    } catch (err) {
      console.error('Record view error:', err);
    }
  },

  getTrending: async () => {
    if (get().trending.length === 0) {
      const stored = getStoredList('flicks_trending_cache');
      if (stored.length > 0) {
        set({ trending: stored });
      }
    }
    try {
      const { data } =
        await connectApi.get<ApiResponse<Movie[]>>('/movies/trending');
      set({ trending: data.data });
      setStoredList('flicks_trending_cache', data.data);
    } catch (err) {
      console.error('Fetch trending error:', err);
    }
  },
}));
