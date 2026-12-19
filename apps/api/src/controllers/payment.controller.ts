import { Request, Response } from 'express';
import type { AuthRequest } from '@/middlewares/auth.middleware';
import { SecurityGuard } from '@/middlewares/SecurityGuard';
import prisma from '@/prisma';
import type { DatabaseAdapter, PackageRecord } from '@/types/BackendTypes';

export class PaymentController {
  private readonly db: DatabaseAdapter;

  constructor(db: DatabaseAdapter = prisma) {
    this.db = db;
  }

  public async payWithBalance(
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
      if (req.user?.role === 'admin' || req.user?.role === 'superadmin') {
        return res.status(403).send({
          success: false,
          message: 'Only standard User accounts can subscribe to plans.',
        });
      }

      const body = req.body as Record<string, unknown>;
      const packageId = SecurityGuard.parsePositiveInt(
        body.packageId,
        1,
        1_000_000,
      );
      if (packageId === null) {
        return res
          .status(400)
          .send({ success: false, message: 'Valid packageId is required' });
      }

      const pkg: PackageRecord | null = await this.db.package.findUnique({
        where: { id: packageId },
      });

      if (!pkg) {
        return res
          .status(404)
          .send({ success: false, message: 'Package not found' });
      }

      const selectedPkg = pkg;

      const result = await this.db.$transaction(async (tx) => {
        const activePkgId = selectedPkg.id;

        const debit = await tx.userBalance.updateMany({
          where: { userId, balance: { gte: selectedPkg.price } },
          data: { balance: { decrement: selectedPkg.price } },
        });
        if (debit.count !== 1) {
          throw new Error('INSUFFICIENT_BALANCE');
        }

        const updatedBalance = await tx.userBalance.findUnique({
          where: { userId },
        });
        if (!updatedBalance) {
          throw new Error('INSUFFICIENT_BALANCE');
        }

        await tx.transactionHistory.create({
          data: {
            userId,
            amount: selectedPkg.price,
            type: 'SUBSCRIBE',
            status: 'SUCCESS',
            description: `Purchased ${selectedPkg.name} plan`,
          },
        });

        await tx.userSubscription.updateMany({
          where: { userId, isActive: true },
          data: { isActive: false },
        });

        const startDate = new Date();
        const endDate = new Date(startDate);
        endDate.setMonth(endDate.getMonth() + 1);

        const subscription = await tx.userSubscription.create({
          data: {
            userId,
            packageId: activePkgId,
            startDate,
            endDate,
            isActive: true,
          },
        });

        const user = await tx.user.findUnique({ where: { id: userId } });
        if (user?.referredById) {
          const referrer = await tx.user.findUnique({
            where: { id: user.referredById },
          });
          if (referrer && referrer.role === 'user') {
            const commissionAmount = selectedPkg.price * 0.1;

            await tx.referralCommission.create({
              data: {
                referrerId: user.referredById,
                refereeId: userId,
                amount: commissionAmount,
              },
            });

            await tx.userBalance.upsert({
              where: { userId: user.referredById },
              update: { balance: { increment: commissionAmount } },
              create: { userId: user.referredById, balance: commissionAmount },
            });

            await tx.transactionHistory.create({
              data: {
                userId: user.referredById,
                amount: commissionAmount,
                type: 'REFERRAL_COMMISSION',
                status: 'SUCCESS',
                description: `Referral commission from ${user.username}`,
              },
            });
          }
        }

        return { updatedBalance, subscription };
      });

      return res.status(200).send({
        success: true,
        message: 'Subscription purchase successful',
        data: {
          balance: result.updatedBalance.balance,
          subscription: result.subscription,
        },
      });
    } catch (err) {
      if (err instanceof Error && err.message === 'INSUFFICIENT_BALANCE') {
        return res.status(400).send({
          success: false,
          message: 'Insufficient balance. Please top up first.',
        });
      }
      console.error('Pay With Balance Error:', err);
      return res
        .status(500)
        .send({ success: false, message: 'Failed to process payment' });
    }
  }

  public async topup(req: AuthRequest, res: Response): Promise<Response> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res
          .status(401)
          .send({ success: false, message: 'Unauthorized' });
      }

      const body = req.body as Record<string, unknown>;
      const MIN_TOPUP = 10_000;
      const MAX_TOPUP = 10_000_000;
      const MAX_BALANCE = 10_000_000_000;
      const APP_FEE = 2500;
      const TAX_RATE = 0.11;

      const parsedAmount = SecurityGuard.parseBoundedNumber(
        body.amount,
        MIN_TOPUP,
        MAX_TOPUP,
      );
      if (parsedAmount === null) {
        return res.status(400).send({
          success: false,
          message: `Top-up amount must be between Rp ${MIN_TOPUP.toLocaleString('en-US')} and Rp ${MAX_TOPUP.toLocaleString('en-US')}`,
        });
      }

      const taxFee = Math.round(parsedAmount * TAX_RATE);

      const result = await this.db.$transaction(async (tx) => {
        const currentBalanceObj = await tx.userBalance.findUnique({
          where: { userId },
        });
        const currentBalance = currentBalanceObj?.balance || 0;

        if (currentBalance + parsedAmount > MAX_BALANCE) {
          throw new Error(
            `Maximum balance limit is Rp ${MAX_BALANCE.toLocaleString('en-US')}`,
          );
        }

        const updatedBalance = await tx.userBalance.upsert({
          where: { userId },
          update: { balance: { increment: parsedAmount } },
          create: { userId, balance: parsedAmount },
        });

        await tx.transactionHistory.create({
          data: {
            userId,
            amount: parsedAmount,
            type: 'TOPUP',
            status: 'SUCCESS',
            description: `Balance top-up (Principal: Rp ${parsedAmount.toLocaleString('en-US')}, Fee: Rp ${APP_FEE.toLocaleString('en-US')}, Tax: Rp ${taxFee.toLocaleString('en-US')})`,
          },
        });

        return updatedBalance;
      });

      return res.status(200).send({
        success: true,
        message: 'Top-up successful',
        data: { balance: result.balance },
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.startsWith('Maximum balance')) {
        return res.status(400).send({ success: false, message: msg });
      }
      console.error('Topup Error:', err);
      return res
        .status(500)
        .send({ success: false, message: 'Failed to process top-up' });
    }
  }

  public async getTransactions(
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

      const { page, limit, skip } = SecurityGuard.clampPagination(
        req.query.page,
        req.query.limit,
        6,
        50,
      );

      const total = await this.db.transactionHistory.count({
        where: { userId },
      });

      const transactions = await this.db.transactionHistory.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      });

      const totalPages = Math.ceil(total / limit);

      return res.status(200).send({
        success: true,
        data: transactions,
        meta: { total, page, limit, totalPages },
        message: 'success',
      });
    } catch (err) {
      console.error('Get transactions error:', err);
      return res
        .status(500)
        .send({ success: false, message: 'Failed to fetch transactions' });
    }
  }

  public async getPackages(_req: Request, res: Response): Promise<Response> {
    try {
      const packages = await this.db.package.findMany({
        where: { isActive: true },
        orderBy: { price: 'asc' },
      });
      return res
        .status(200)
        .send({ success: true, data: packages, message: 'success' });
    } catch (err) {
      console.error('Get packages error:', err);
      return res
        .status(500)
        .send({ success: false, message: 'Failed to fetch packages' });
    }
  }

  public async withdraw(req: AuthRequest, res: Response): Promise<Response> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res
          .status(401)
          .send({ success: false, message: 'Unauthorized' });
      }

      const body = req.body as Record<string, unknown>;
      const MIN_WITHDRAW = 10_000;
      const MAX_WITHDRAW = 10_000_000;

      const amount = SecurityGuard.parseBoundedNumber(
        body.amount,
        MIN_WITHDRAW,
        MAX_WITHDRAW,
      );
      if (amount === null) {
        return res.status(400).send({
          success: false,
          message: `Withdrawal amount must be between Rp ${MIN_WITHDRAW.toLocaleString('en-US')} and Rp ${MAX_WITHDRAW.toLocaleString('en-US')}`,
        });
      }

      await this.db.$transaction(async (tx) => {
        const balanceRecord = await tx.userBalance.findUnique({
          where: { userId },
        });
        if (!balanceRecord) {
          throw new Error('BALANCE_NOT_FOUND');
        }

        const debit = await tx.userBalance.updateMany({
          where: { userId, balance: { gte: amount } },
          data: { balance: { decrement: amount } },
        });
        if (debit.count !== 1) {
          throw new Error('INSUFFICIENT_BALANCE');
        }

        await tx.transactionHistory.create({
          data: {
            userId,
            amount,
            type: 'WITHDRAW',
            status: 'SUCCESS',
            description: `Balance withdrawal Rp ${amount.toLocaleString('en-US')}`,
          },
        });
      });

      return res
        .status(200)
        .send({ success: true, message: 'Withdrawal successful' });
    } catch (err) {
      if (err instanceof Error && err.message === 'BALANCE_NOT_FOUND') {
        return res
          .status(400)
          .send({ success: false, message: 'Balance account not found' });
      }
      if (err instanceof Error && err.message === 'INSUFFICIENT_BALANCE') {
        return res
          .status(400)
          .send({ success: false, message: 'Insufficient balance' });
      }
      console.error('Withdraw error:', err);
      return res
        .status(500)
        .send({ success: false, message: 'Failed to process withdrawal' });
    }
  }
}
