import { Request, Response } from 'express';
import type { AuthRequest } from '@/middlewares/auth.middleware';
import { SecurityGuard } from '@/middlewares/SecurityGuard';
import prisma from '@/prisma';
import {
  MovieQueryInput,
  MovieService,
  movieService,
} from '@/services/movie.service';
import type { DatabaseAdapter, MovieRecord } from '@/types/BackendTypes';

export class MovieController {
  private readonly db: DatabaseAdapter;
  private readonly service: MovieService;
  private readonly dataCache = new Map<
    string,
    { expiresAt: number; payload: unknown }
  >();
  private readonly cacheTtl = 60_000;

  constructor(
    db: DatabaseAdapter = prisma,
    service: MovieService = movieService,
  ) {
    this.db = db;
    this.service = service;
  }

  private readCache<T>(key: string): T | null {
    const entry = this.dataCache.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.dataCache.delete(key);
      return null;
    }
    return entry.payload as T;
  }

  private writeCache(key: string, payload: unknown): void {
    this.dataCache.set(key, {
      expiresAt: Date.now() + this.cacheTtl,
      payload,
    });
  }

  private clearCache(): void {
    this.dataCache.clear();
  }

  private sanitizeSafeUrl(
    raw: unknown,
    allowRelative = false,
  ): { ok: true; value: string | null } | { ok: false } {
    if (raw === undefined || raw === null || raw === '') {
      return { ok: true, value: null };
    }
    if (typeof raw !== 'string') {
      return { ok: false };
    }
    const trimmed = raw.trim();
    if (!trimmed) {
      return { ok: true, value: null };
    }
    if (allowRelative && trimmed.startsWith('/') && !trimmed.startsWith('//')) {
      return { ok: true, value: trimmed };
    }
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'https:') {
        return { ok: true, value: parsed.toString() };
      }
      return { ok: false };
    } catch {
      return { ok: false };
    }
  }

  public async getMovies(req: Request, res: Response): Promise<Response> {
    try {
      const cacheKey = `movies:${req.originalUrl}`;
      const cached = this.readCache<{
        movies: MovieRecord[];
        meta: unknown;
      }>(cacheKey);
      res.set('Cache-Control', 'public, max-age=30, stale-while-revalidate=300');
      if (cached) {
        return res.status(200).send({
          success: true,
          data: cached.movies,
          meta: cached.meta,
          message: 'success',
        });
      }

      const { movies, meta } = await this.service.getMovies(
        req.query as MovieQueryInput,
      );
      this.writeCache(cacheKey, { movies, meta });

      return res.status(200).send({
        success: true,
        data: movies,
        meta,
        message: 'success',
      });
    } catch (err) {
      console.error('Get movies error:', err);
      return res
        .status(500)
        .send({ success: false, message: 'Failed to fetch movies' });
    }
  }

  public async getMovieById(req: Request, res: Response): Promise<Response> {
    try {
      const movieId = SecurityGuard.parsePositiveInt(
        req.params.id,
        1,
        1_000_000_000,
      );
      if (movieId === null) {
        return res
          .status(400)
          .send({ success: false, message: 'Invalid movie ID' });
      }

      const cacheKey = `movie:${movieId}`;
      const cached = this.readCache<MovieRecord & { related: MovieRecord[] }>(
        cacheKey,
      );
      res.set('Cache-Control', 'public, max-age=30, stale-while-revalidate=300');
      if (cached) {
        return res.status(200).send({
          success: true,
          data: cached,
          message: 'success',
        });
      }

      const movie = await this.db.movie.findUnique({
        where: { id: movieId },
        include: { genre: true },
      });

      if (!movie) {
        return res
          .status(404)
          .send({ success: false, message: 'Movie not found' });
      }

      let related: MovieRecord[] = [];
      if (movie.genreId) {
        related = await this.db.movie.findMany({
          where: {
            genreId: movie.genreId,
            id: { not: movie.id },
          },
          take: 12,
          include: { genre: true },
          orderBy: { rating: 'desc' },
        });
      }

      const payload = { ...movie, related };
      this.writeCache(cacheKey, payload);

      return res.status(200).send({
        success: true,
        data: payload,
        message: 'success',
      });
    } catch (err) {
      console.error('Get movie by id error:', err);
      return res
        .status(500)
        .send({ success: false, message: 'Failed to fetch movie details' });
    }
  }

  public async createMovie(req: AuthRequest, res: Response): Promise<Response> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res
          .status(401)
          .send({ success: false, message: 'Unauthorized' });
      }

      const body = req.body as Record<string, unknown>;
      const title = typeof body.title === 'string' ? body.title.trim() : '';
      if (!title) {
        return res
          .status(400)
          .send({ success: false, message: 'Movie title is required' });
      }

      if (req.user?.role === 'superadmin') {
        const count = await this.db.movie.count({ where: { authorId: userId } });
        if (count >= 6) {
          return res.status(400).json({
            success: false,
            message:
              'Superadmin can manage at most 6 hero movies. Delete an existing one before adding more.',
          });
        }
      }

      const parsedRating =
        body.rating !== undefined && body.rating !== ''
          ? SecurityGuard.parseFloatInRange(body.rating, 0, 10)
          : null;
      if (
        body.rating !== undefined &&
        body.rating !== '' &&
        parsedRating === null
      ) {
        return res.status(400).send({
          success: false,
          message: 'Rating must be between 0 and 10',
        });
      }

      const parsedYear =
        body.year !== undefined && body.year !== ''
          ? SecurityGuard.parsePositiveInt(body.year, 1888, 2100)
          : null;
      if (
        body.year !== undefined &&
        body.year !== '' &&
        parsedYear === null
      ) {
        return res.status(400).send({
          success: false,
          message: 'Year must be between 1888 and 2100',
        });
      }

      const parsedGenreId =
        body.genreId !== undefined && body.genreId !== ''
          ? SecurityGuard.parsePositiveInt(body.genreId, 1, 1_000_000)
          : null;

      const imageCheck = req.file
        ? { ok: true as const, value: `/uploads/${req.file.filename}` }
        : this.sanitizeSafeUrl(body.image, true);
      if (!imageCheck.ok) {
        return res.status(400).send({
          success: false,
          message: 'Image URL must use HTTPS or a valid local path',
        });
      }

      const imdbCheck = this.sanitizeSafeUrl(body.imdbLink, false);
      const tomatoCheck = this.sanitizeSafeUrl(body.tomatoLink, false);
      if (!imdbCheck.ok || !tomatoCheck.ok) {
        return res.status(400).send({
          success: false,
          message: 'External links must use valid HTTPS URLs',
        });
      }

      const safeCategory =
        typeof body.category === 'string' ? body.category.trim().slice(0, 60) : null;
      const safeTrailerId =
        typeof body.trailerId === 'string'
          ? body.trailerId.trim().slice(0, 120)
          : null;

      const movie = await this.db.movie.create({
        data: {
          title: title.slice(0, 200),
          description:
            typeof body.description === 'string'
              ? body.description.slice(0, 1000)
              : null,
          fullDescription:
            typeof body.fullDescription === 'string'
              ? body.fullDescription.slice(0, 4000)
              : null,
          image: imageCheck.value,
          rating: parsedRating,
          year: parsedYear,
          category: safeCategory,
          isNewEpisode:
            body.isNewEpisode === true || body.isNewEpisode === 'true',
          trailerId: safeTrailerId,
          imdbLink: imdbCheck.value,
          tomatoLink: tomatoCheck.value,
          genreId: parsedGenreId,
          authorId: userId,
        },
        include: { genre: true },
      });

      this.clearCache();
      return res.status(201).send({
        success: true,
        data: movie,
        message: 'Movie created successfully',
      });
    } catch (err) {
      console.error('Create movie error:', err);
      return res
        .status(500)
        .send({ success: false, message: 'Failed to create movie' });
    }
  }

  public async updateMovie(req: AuthRequest, res: Response): Promise<Response> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res
          .status(401)
          .send({ success: false, message: 'Unauthorized' });
      }

      const movieId = SecurityGuard.parsePositiveInt(
        req.params.id,
        1,
        1_000_000_000,
      );
      if (movieId === null) {
        return res
          .status(400)
          .send({ success: false, message: 'Invalid movie ID' });
      }

      const existing = await this.db.movie.findUnique({
        where: { id: movieId },
      });
      if (!existing) {
        return res
          .status(404)
          .send({ success: false, message: 'Movie not found' });
      }

      if (existing.authorId !== userId && req.user?.role !== 'superadmin') {
        return res.status(403).send({
          success: false,
          message: 'You do not have permission to edit this movie',
        });
      }

      const body = req.body as Record<string, unknown>;
      const data: Record<string, unknown> = {};

      if (typeof body.title === 'string') data.title = body.title.trim();
      if (body.description !== undefined)
        data.description =
          typeof body.description === 'string' ? body.description : null;
      if (body.fullDescription !== undefined)
        data.fullDescription =
          typeof body.fullDescription === 'string'
            ? body.fullDescription
            : null;
      if (req.file) {
        data.image = `/uploads/${req.file.filename}`;
      } else if (body.image !== undefined) {
        const imageCheck = this.sanitizeSafeUrl(body.image, true);
        if (!imageCheck.ok) {
          return res.status(400).send({
            success: false,
            message: 'Image URL must use HTTPS or a valid local path',
          });
        }
        data.image = imageCheck.value;
      }

      if (body.rating !== undefined) {
        if (body.rating === '' || body.rating === null) {
          data.rating = null;
        } else {
          const parsedRating = SecurityGuard.parseFloatInRange(
            body.rating,
            0,
            10,
          );
          if (parsedRating === null) {
            return res.status(400).send({
              success: false,
              message: 'Rating must be between 0 and 10',
            });
          }
          data.rating = parsedRating;
        }
      }

      if (body.year !== undefined) {
        if (body.year === '' || body.year === null) {
          data.year = null;
        } else {
          const parsedYear = SecurityGuard.parsePositiveInt(
            body.year,
            1888,
            2100,
          );
          if (parsedYear === null) {
            return res.status(400).send({
              success: false,
              message: 'Year must be between 1888 and 2100',
            });
          }
          data.year = parsedYear;
        }
      }

      if (body.category !== undefined) {
        data.category =
          typeof body.category === 'string'
            ? body.category.trim().slice(0, 60)
            : null;
      }
      if (body.isNewEpisode !== undefined) {
        data.isNewEpisode =
          body.isNewEpisode === true || body.isNewEpisode === 'true';
      }
      if (body.trailerId !== undefined) {
        data.trailerId =
          typeof body.trailerId === 'string'
            ? body.trailerId.trim().slice(0, 120)
            : null;
      }
      if (body.imdbLink !== undefined) {
        const imdbCheck = this.sanitizeSafeUrl(body.imdbLink, false);
        if (!imdbCheck.ok) {
          return res.status(400).send({
            success: false,
            message: 'IMDb link must use a valid HTTPS URL',
          });
        }
        data.imdbLink = imdbCheck.value;
      }
      if (body.tomatoLink !== undefined) {
        const tomatoCheck = this.sanitizeSafeUrl(body.tomatoLink, false);
        if (!tomatoCheck.ok) {
          return res.status(400).send({
            success: false,
            message: 'Rotten Tomatoes link must use a valid HTTPS URL',
          });
        }
        data.tomatoLink = tomatoCheck.value;
      }
      if (body.genreId !== undefined) {
        data.genreId = body.genreId
          ? SecurityGuard.parsePositiveInt(body.genreId, 1, 1_000_000)
          : null;
      }

      const movie = await this.db.movie.update({
        where: { id: movieId },
        data,
        include: { genre: true },
      });

      this.clearCache();
      return res.status(200).send({
        success: true,
        data: movie,
        message: 'Movie updated successfully',
      });
    } catch (err) {
      console.error('Update movie error:', err);
      return res
        .status(500)
        .send({ success: false, message: 'Failed to update movie' });
    }
  }

  public async deleteMovie(req: AuthRequest, res: Response): Promise<Response> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res
          .status(401)
          .send({ success: false, message: 'Unauthorized' });
      }

      const movieId = SecurityGuard.parsePositiveInt(
        req.params.id,
        1,
        1_000_000_000,
      );
      if (movieId === null) {
        return res
          .status(400)
          .send({ success: false, message: 'Invalid movie ID' });
      }

      const existing = await this.db.movie.findUnique({
        where: { id: movieId },
      });
      if (!existing) {
        return res
          .status(404)
          .send({ success: false, message: 'Movie not found' });
      }

      if (existing.authorId !== userId && req.user?.role !== 'superadmin') {
        return res.status(403).send({
          success: false,
          message: 'You do not have permission to delete this movie',
        });
      }

      await this.db.movie.delete({ where: { id: movieId } });

      this.clearCache();
      return res.status(200).send({
        success: true,
        data: null,
        message: 'Movie deleted successfully',
      });
    } catch (err) {
      console.error('Delete movie error:', err);
      return res
        .status(500)
        .send({ success: false, message: 'Failed to delete movie' });
    }
  }

  public async getGenres(_req: Request, res: Response): Promise<Response> {
    try {
      const cacheKey = 'genres:all';
      const cached = this.readCache<unknown[]>(cacheKey);
      res.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
      if (cached) {
        return res
          .status(200)
          .send({ success: true, data: cached, message: 'success' });
      }

      const genres = await this.db.genre.findMany({
        orderBy: { name: 'asc' },
      });
      this.writeCache(cacheKey, genres);
      return res
        .status(200)
        .send({ success: true, data: genres, message: 'success' });
    } catch (err) {
      console.error('Get genres error:', err);
      return res
        .status(500)
        .send({ success: false, message: 'Failed to fetch genres' });
    }
  }

  public async createGenre(req: Request, res: Response): Promise<Response> {
    try {
      const body = req.body as Record<string, unknown>;
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      if (!name) {
        return res
          .status(400)
          .send({ success: false, message: 'Genre name is required' });
      }

      const genre = await this.db.genre.create({ data: { name } });
      this.clearCache();
      return res.status(201).send({
        success: true,
        data: genre,
        message: 'Genre added successfully',
      });
    } catch (err) {
      const prismaErr = err as { code?: string };
      if (prismaErr?.code === 'P2002') {
        return res
          .status(409)
          .send({ success: false, message: 'Genre already exists' });
      }
      console.error('Create genre error:', err);
      return res
        .status(500)
        .send({ success: false, message: 'Failed to add genre' });
    }
  }

  public async recordView(req: Request, res: Response): Promise<Response> {
    try {
      const movieId = SecurityGuard.parsePositiveInt(
        req.params.id,
        1,
        1_000_000_000,
      );
      if (movieId === null) {
        return res
          .status(400)
          .send({ success: false, message: 'Invalid movie ID' });
      }

      const movie = await this.db.movie.findUnique({ where: { id: movieId } });
      if (!movie) {
        return res
          .status(404)
          .send({ success: false, message: 'Movie not found' });
      }

      await this.db.movieView.create({ data: { movieId } });
      this.dataCache.delete('movies:trending');
      return res.status(201).send({ success: true, message: 'View recorded' });
    } catch (err) {
      console.error('Record view error:', err);
      return res
        .status(500)
        .send({ success: false, message: 'Failed to record view' });
    }
  }

  public async getTrending(_req: Request, res: Response): Promise<Response> {
    try {
      const cacheKey = 'movies:trending';
      const cached = this.readCache<MovieRecord[]>(cacheKey);
      res.set('Cache-Control', 'public, max-age=30, stale-while-revalidate=300');
      if (cached) {
        return res.status(200).send({
          success: true,
          data: cached,
          message:
            cached.length === 0 ? 'No trending movies yet' : 'success',
        });
      }

      const twoMonthsAgo = new Date();
      twoMonthsAgo.setMonth(twoMonthsAgo.getMonth() - 2);

      const viewCounts = await this.db.movieView.groupBy({
        by: ['movieId'],
        where: { viewedAt: { gte: twoMonthsAgo } },
        _count: { movieId: true },
        having: { movieId: { _count: { gte: 20 } } },
        orderBy: { _count: { movieId: 'desc' } },
      });

      if (viewCounts.length === 0) {
        this.writeCache(cacheKey, []);
        return res.status(200).send({
          success: true,
          data: [],
          message: 'No trending movies yet',
        });
      }

      const movieIds = viewCounts.map((v) => v.movieId);
      const movies = await this.db.movie.findMany({
        where: { id: { in: movieIds } },
        include: {
          genre: true,
          author: { select: { role: true } },
        },
      });

      const viewCountMap = new Map<number, number>(
        viewCounts.map((v) => [v.movieId, v._count.movieId]),
      );
      const sortedMovies = movies
        .map((m) => ({ ...m, viewCount: viewCountMap.get(m.id) || 0 }))
        .sort((a, b) => b.viewCount - a.viewCount);

      this.writeCache(cacheKey, sortedMovies);
      return res
        .status(200)
        .send({ success: true, data: sortedMovies, message: 'success' });
    } catch (err) {
      console.error('Get trending error:', err);
      return res
        .status(500)
        .send({ success: false, message: 'Failed to fetch trending movies' });
    }
  }
}
