import { Response } from 'express';
import type { AuthRequest } from '@/middlewares/auth.middleware';
import prisma from '@/prisma';
import type { DatabaseAdapter } from '@/types/BackendTypes';
import { cryptoHelper } from '@/utils/crypto';

export class ProfileController {
  private readonly db: DatabaseAdapter;

  constructor(db: DatabaseAdapter = prisma) {
    this.db = db;
  }

  public async getProfile(req: AuthRequest, res: Response): Promise<Response> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res
          .status(401)
          .send({ success: false, message: 'Unauthorized' });
      }

      const user = await this.db.user.findUnique({
        where: { id: userId },
        include: { profile: true },
      });

      if (!user) {
        return res
          .status(404)
          .send({ success: false, message: 'User not found' });
      }

      const data = {
        id: user.id,
        username: user.username,
        email: user.email,
        fullName: user.profile?.fullName ?? null,
        city: user.profile?.city ?? null,
        country: user.profile?.country ?? null,
        phoneNumber: user.profile?.phoneNumber ?? null,
        avatar: user.profile?.avatar ?? null,
        role: user.role,
      };

      return res
        .status(200)
        .send({ success: true, data, message: 'success' });
    } catch (err) {
      console.error('Get profile error:', err);
      return res
        .status(500)
        .send({ success: false, message: 'Failed to fetch profile' });
    }
  }

  public async updateProfile(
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
      const fullName =
        typeof body.fullName === 'string' ? body.fullName : undefined;
      const username =
        typeof body.username === 'string' ? body.username.trim() : undefined;
      const city = typeof body.city === 'string' ? body.city : undefined;
      const country =
        typeof body.country === 'string' ? body.country : undefined;
      const email =
        typeof body.email === 'string'
          ? body.email.trim().toLowerCase()
          : undefined;
      const avatar = typeof body.avatar === 'string' ? body.avatar : undefined;
      const phoneNumber =
        typeof body.phoneNumber === 'string' ? body.phoneNumber : undefined;
      const password =
        typeof body.password === 'string' ? body.password : undefined;

      const avatarPath = req.file ? `/uploads/${req.file.filename}` : avatar;

      if (username || email) {
        const existing = await this.db.user.findFirst({
          where: {
            OR: [username ? { username } : {}, email ? { email } : {}],
            NOT: { id: userId },
          },
        });

        if (existing) {
          return res.status(409).send({
            success: false,
            message: 'Username or email is already in use',
          });
        }
      }

      const userData: Record<string, unknown> = {
        profile: {
          upsert: {
            create: {
              fullName,
              city,
              country,
              avatar: avatarPath,
              phoneNumber,
            },
            update: {
              fullName,
              city,
              country,
              avatar: avatarPath,
              phoneNumber,
            },
          },
        },
      };
      if (username) userData.username = username;
      if (email) userData.email = email;
      if (password && password.length >= 6) {
        userData.password = cryptoHelper.hashPassword(password);
      }

      const updated = await this.db.user.update({
        where: { id: userId },
        data: userData,
        include: { profile: true },
      });

      const data = {
        id: updated.id,
        username: updated.username,
        email: updated.email,
        fullName: updated.profile?.fullName ?? null,
        city: updated.profile?.city ?? null,
        country: updated.profile?.country ?? null,
        phoneNumber: updated.profile?.phoneNumber ?? null,
        avatar: updated.profile?.avatar ?? null,
        role: updated.role,
      };

      return res.status(200).send({
        success: true,
        data,
        message: 'Profile updated successfully',
      });
    } catch (err) {
      console.error('Update profile error:', err);
      return res
        .status(500)
        .send({ success: false, message: 'Failed to update profile' });
    }
  }
}
