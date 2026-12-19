import { Response } from 'express';
import type { AuthRequest } from '@/middlewares/auth.middleware';
import { SecurityGuard } from '@/middlewares/SecurityGuard';
import prisma from '@/prisma';
import type { DatabaseAdapter } from '@/types/BackendTypes';

export class WishlistController {
  private readonly db: DatabaseAdapter;

  constructor(db: DatabaseAdapter = prisma) {
    this.db = db;
  }

  public async addWishlist(
    req: AuthRequest,
    res: Response,
  ): Promise<Response> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res
          .status(401)
          .send({ success: false, message: 'Unauthorized' });
      }

      const body = req.body as Record<string, unknown>;
      const movieId = SecurityGuard.parsePositiveInt(
        body.movieId,
        1,
        1_000_000_000,
      );
      if (movieId === null) {
        return res
          .status(400)
          .send({ success: false, message: 'Valid movieId is required' });
      }

      const movie = await this.db.movie.findUnique({ where: { id: movieId } });
      if (!movie) {
        return res
          .status(404)
          .send({ success: false, message: 'Movie not found' });
      }

      const existing = await this.db.wishlist.findUnique({
        where: { userId_movieId: { userId, movieId } },
      });
      if (existing) {
        return res.status(409).send({
          success: false,
          message: 'Movie is already in your watchlist',
        });
      }

      const wishlist = await this.db.wishlist.create({
        data: { userId, movieId },
        include: { movie: { include: { genre: true } } },
      });

      return res.status(201).send({
        success: true,
        data: wishlist,
        message: 'Added to watchlist',
      });
    } catch (err) {
      console.error('Add wishlist error:', err);
      return res
        .status(500)
        .send({ success: false, message: 'Failed to add to watchlist' });
    }
  }

  public async getWishlist(
    req: AuthRequest,
    res: Response,
  ): Promise<Response> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res
          .status(401)
          .send({ success: false, message: 'Unauthorized' });
      }

      const wishlists = await this.db.wishlist.findMany({
        where: { userId },
        include: { movie: { include: { genre: true } } },
        orderBy: { id: 'desc' },
      });

      return res
        .status(200)
        .send({ success: true, data: wishlists, message: 'success' });
    } catch (err) {
      console.error('Get wishlist error:', err);
      return res
        .status(500)
        .send({ success: false, message: 'Failed to fetch watchlist' });
    }
  }

  public async removeWishlist(
    req: AuthRequest,
    res: Response,
  ): Promise<Response> {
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

      const wishlist = await this.db.wishlist.findFirst({
        where: { movieId, userId },
      });

      if (!wishlist) {
        return res
          .status(404)
          .send({ success: false, message: 'Watchlist entry not found' });
      }

      await this.db.wishlist.delete({ where: { id: wishlist.id } });

      return res.status(200).send({
        success: true,
        data: null,
        message: 'Removed from watchlist',
      });
    } catch (err) {
      console.error('Remove wishlist error:', err);
      return res
        .status(500)
        .send({ success: false, message: 'Failed to remove from watchlist' });
    }
  }
}
