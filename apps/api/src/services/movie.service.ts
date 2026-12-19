import { SecurityGuard } from '@/middlewares/SecurityGuard';
import prisma from '@/prisma';
import type { DatabaseAdapter, MovieRecord } from '@/types/BackendTypes';

export interface MovieQueryInput {
  genre?: string;
  sortBy?: string;
  search?: string;
  category?: string;
  isNewEpisode?: string;
  year?: string;
  authorId?: string;
  page?: string;
  limit?: string;
}

export interface MovieListResult {
  movies: MovieRecord[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export class MovieService {
  private readonly db: DatabaseAdapter;

  constructor(db: DatabaseAdapter = prisma) {
    this.db = db;
  }

  public async getMovies(query: MovieQueryInput): Promise<MovieListResult> {
    const {
      genre,
      sortBy,
      search,
      category,
      isNewEpisode,
      year,
      authorId,
    } = query;
    const where: Record<string, unknown> = {};

    if (genre && typeof genre === 'string') {
      where.genre = { name: { contains: genre, mode: 'insensitive' } };
    }

    if (category && typeof category === 'string') {
      where.category = category;
    }

    if (isNewEpisode === 'true') {
      where.isNewEpisode = true;
    }

    if (year && typeof year === 'string') {
      const parsedYear = SecurityGuard.parsePositiveInt(year, 1888, 2100);
      if (parsedYear !== null) {
        where.year = parsedYear;
      }
    }

    if (authorId && authorId !== 'undefined' && authorId !== 'null') {
      const parsedAuthorId = SecurityGuard.parsePositiveInt(authorId, 1, 1_000_000);
      if (parsedAuthorId !== null) {
        where.authorId = parsedAuthorId;
      }
    }

    if (search && typeof search === 'string') {
      where.title = { contains: search, mode: 'insensitive' };
    }

    const orderBy: Record<string, unknown> = {};
    if (sortBy === 'asc' || sortBy === 'desc') {
      orderBy.title = sortBy;
    } else {
      orderBy.createdAt = 'desc';
    }

    const { page, limit, skip } = SecurityGuard.clampPagination(
      query.page,
      query.limit,
      20,
      100,
    );

    const total = await this.db.movie.count({ where });
    const movies = await this.db.movie.findMany({
      where,
      orderBy,
      include: {
        genre: true,
        author: {
          select: { role: true },
        },
      },
      skip,
      take: limit,
    });

    const totalPages = Math.ceil(total / limit);

    return {
      movies,
      meta: {
        total,
        page,
        limit,
        totalPages,
      },
    };
  }
}

export const movieService = new MovieService();
