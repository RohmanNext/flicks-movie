import type {
  BalanceRecord,
  CommissionRecord,
  DatabaseAdapter,
  GenreRecord,
  MovieRecord,
  MovieViewGroupResult,
  MovieViewRecord,
  PackageRecord,
  ProfileRecord,
  QueryFilter,
  SubscriptionRecord,
  TransactionRecord,
  UserRecord,
  UserRole,
  WishlistRecord,
} from '@/types/BackendTypes';

export class MemoryStore implements DatabaseAdapter {
  private users: UserRecord[] = [];
  private profiles: ProfileRecord[] = [];
  private genres: GenreRecord[] = [];
  private movies: MovieRecord[] = [];
  private packages: PackageRecord[] = [];
  private wishlists: WishlistRecord[] = [];
  private subscriptions: SubscriptionRecord[] = [];
  private balances: BalanceRecord[] = [];
  private transactions: TransactionRecord[] = [];
  private commissions: CommissionRecord[] = [];
  private views: MovieViewRecord[] = [];

  private nextIds = {
    user: 1,
    profile: 1,
    genre: 1,
    movie: 1,
    package: 1,
    wishlist: 1,
    subscription: 1,
    balance: 1,
    transaction: 1,
    commission: 1,
    view: 1,
  };
  private txChain: Promise<void> = Promise.resolve();

  constructor() {}

  private avatarForUser(userId: number): string {
    return `/img/notion-avatar-${(userId % 6) + 1}.png`;
  }

  private hydrateUser(user: UserRecord): UserRecord {
    const profile = this.profiles.find((p) => p.userId === user.id) ?? null;
    const balance = this.balances.find((b) => b.userId === user.id) ?? null;
    const subscriptions = this.subscriptions
      .filter((s) => s.userId === user.id && s.isActive)
      .map((s) => ({
        ...s,
        package: this.packages.find((p) => p.id === s.packageId),
      }));
    const commissionsEarned = this.commissions.filter(
      (c) => c.referrerId === user.id,
    );
    return {
      ...user,
      profile,
      balance,
      subscriptions,
      commissionsEarned,
    };
  }

  private hydrateMovie(movie: MovieRecord): MovieRecord {
    const genre =
      movie.genreId !== null
        ? this.genres.find((g) => g.id === movie.genreId) ?? null
        : null;
    const authorUser =
      movie.authorId !== null
        ? this.users.find((u) => u.id === movie.authorId) ?? null
        : null;
    return {
      ...movie,
      genre,
      author: authorUser ? { role: authorUser.role } : null,
    };
  }

  private matchUserWhere(
    user: UserRecord,
    where: Record<string, unknown>,
  ): boolean {
    if (where.id !== undefined && user.id !== Number(where.id)) return false;
    if (where.email !== undefined && user.email !== where.email) return false;
    if (where.username !== undefined && user.username !== where.username)
      return false;
    if (where.token !== undefined && user.token !== where.token) return false;
    if (
      where.referralCode !== undefined &&
      user.referralCode !== where.referralCode
    )
      return false;
    if (where.resetToken !== undefined && user.resetToken !== where.resetToken)
      return false;
    if (where.resetTokenExpiry && typeof where.resetTokenExpiry === 'object') {
      const gt = (where.resetTokenExpiry as { gt?: Date }).gt;
      if (gt && (!user.resetTokenExpiry || user.resetTokenExpiry <= gt)) {
        return false;
      }
    }
    if (where.NOT && typeof where.NOT === 'object') {
      const notId = (where.NOT as { id?: number }).id;
      if (notId !== undefined && user.id === notId) return false;
    }
    if (Array.isArray(where.OR)) {
      const matchedOr = (where.OR as Array<Record<string, unknown>>).some(
        (clause) =>
          Object.keys(clause).length > 0 && this.matchUserWhere(user, clause),
      );
      if (!matchedOr) return false;
    }
    return true;
  }

  private matchMovieWhere(
    movie: MovieRecord,
    where: Record<string, unknown>,
  ): boolean {
    if (where.id !== undefined) {
      if (typeof where.id === 'number' && movie.id !== where.id) return false;
      if (typeof where.id === 'object' && where.id !== null) {
        const cond = where.id as { not?: number; in?: number[] };
        if (cond.not !== undefined && movie.id === cond.not) return false;
        if (Array.isArray(cond.in) && !cond.in.includes(movie.id)) return false;
      }
    }
    if (where.genreId !== undefined && movie.genreId !== Number(where.genreId))
      return false;
    if (where.authorId !== undefined && movie.authorId !== Number(where.authorId))
      return false;
    if (where.category !== undefined && movie.category !== where.category)
      return false;
    if (
      where.isNewEpisode !== undefined &&
      movie.isNewEpisode !== where.isNewEpisode
    )
      return false;
    if (where.year !== undefined && movie.year !== Number(where.year))
      return false;
    if (where.title && typeof where.title === 'object') {
      const q = ((where.title as { contains?: string }).contains || '').toLowerCase();
      if (q && !movie.title.toLowerCase().includes(q)) return false;
    }
    if (where.genre && typeof where.genre === 'object') {
      const genreCond = where.genre as { name?: { contains?: string } };
      const q = (genreCond.name?.contains || '').toLowerCase();
      const g = this.genres.find((item) => item.id === movie.genreId);
      if (q && (!g || !g.name.toLowerCase().includes(q))) return false;
    }
    return true;
  }

  public user = {
    findFirst: async (args?: QueryFilter): Promise<UserRecord | null> => {
      const where = args?.where || {};
      const found = this.users.find((u) => this.matchUserWhere(u, where));
      return found ? this.hydrateUser(found) : null;
    },
    findUnique: async (args: QueryFilter): Promise<UserRecord | null> => {
      const where = args.where || {};
      const found = this.users.find((u) => this.matchUserWhere(u, where));
      return found ? this.hydrateUser(found) : null;
    },
    create: async (args: {
      data: Record<string, unknown>;
    }): Promise<UserRecord> => {
      const d = args.data;
      const now = new Date();
      const id = this.nextIds.user++;
      const newUser: UserRecord = {
        id,
        username: String(d.username || ''),
        email: String(d.email || ''),
        password: String(d.password || ''),
        isVerified: Boolean(d.isVerified ?? true),
        token: typeof d.token === 'string' ? d.token : null,
        verifyTokenExpiry:
          d.verifyTokenExpiry instanceof Date ? d.verifyTokenExpiry : null,
        resetToken: null,
        resetTokenExpiry: null,
        loginAttempts: 0,
        lockedUntil: null,
        role: (d.role as UserRole) || 'user',
        googleId: typeof d.googleId === 'string' ? d.googleId : null,
        microsoftId: null,
        referralCode: typeof d.referralCode === 'string' ? d.referralCode : null,
        referredById:
          typeof d.referredById === 'number' ? d.referredById : null,
        createdAt: now,
        updatedAt: now,
      };
      this.users.push(newUser);

      const profileCreate = (
        d.profile as { create?: Record<string, unknown> } | undefined
      )?.create;
      this.profiles.push({
        id: this.nextIds.profile++,
        userId: id,
        fullName:
          typeof profileCreate?.fullName === 'string'
            ? profileCreate.fullName
            : null,
        phoneNumber: null,
        avatar:
          typeof profileCreate?.avatar === 'string'
            ? profileCreate.avatar
            : this.avatarForUser(id),
        city: null,
        country: null,
      });

      const balanceCreate = (
        d.balance as { create?: { balance?: number } } | undefined
      )?.create;
      this.balances.push({
        id: this.nextIds.balance++,
        userId: id,
        balance: Number(balanceCreate?.balance ?? 0),
        createdAt: now,
        updatedAt: now,
      });

      return this.hydrateUser(newUser);
    },
    update: async (args: {
      where: Record<string, unknown>;
      data: Record<string, unknown>;
    }): Promise<UserRecord> => {
      const idx = this.users.findIndex((u) =>
        this.matchUserWhere(u, args.where),
      );
      if (idx === -1) throw new Error('User not found');
      const user = this.users[idx];
      const d = args.data;

      if (typeof d.username === 'string') user.username = d.username;
      if (typeof d.email === 'string') user.email = d.email;
      if (typeof d.password === 'string') user.password = d.password;
      if (d.isVerified !== undefined) user.isVerified = Boolean(d.isVerified);
      if (d.token !== undefined)
        user.token = typeof d.token === 'string' ? d.token : null;
      if (d.verifyTokenExpiry !== undefined)
        user.verifyTokenExpiry =
          d.verifyTokenExpiry instanceof Date ? d.verifyTokenExpiry : null;
      if (d.resetToken !== undefined)
        user.resetToken =
          typeof d.resetToken === 'string' ? d.resetToken : null;
      if (d.resetTokenExpiry !== undefined)
        user.resetTokenExpiry =
          d.resetTokenExpiry instanceof Date ? d.resetTokenExpiry : null;
      if (typeof d.loginAttempts === 'number')
        user.loginAttempts = d.loginAttempts;
      if (d.lockedUntil !== undefined)
        user.lockedUntil =
          d.lockedUntil instanceof Date ? d.lockedUntil : null;
      if (typeof d.googleId === 'string') user.googleId = d.googleId;
      user.updatedAt = new Date();

      const profileOp = d.profile as
        | {
            update?: Record<string, unknown>;
            upsert?: {
              create: Record<string, unknown>;
              update: Record<string, unknown>;
            };
          }
        | undefined;
      if (profileOp) {
        const payload = profileOp.upsert?.update || profileOp.update || {};
        let profile = this.profiles.find((p) => p.userId === user.id);
        if (!profile) {
          profile = {
            id: this.nextIds.profile++,
            userId: user.id,
            fullName: null,
            phoneNumber: null,
            avatar: this.avatarForUser(user.id),
            city: null,
            country: null,
          };
          this.profiles.push(profile);
        }
        if (payload.fullName !== undefined)
          profile.fullName = payload.fullName as string | null;
        if (payload.city !== undefined)
          profile.city = payload.city as string | null;
        if (payload.country !== undefined)
          profile.country = payload.country as string | null;
        if (payload.phoneNumber !== undefined)
          profile.phoneNumber = payload.phoneNumber as string | null;
        if (payload.avatar !== undefined)
          profile.avatar = payload.avatar as string | null;
      }

      return this.hydrateUser(user);
    },
    delete: async (args: {
      where: Record<string, unknown>;
    }): Promise<UserRecord> => {
      const idx = this.users.findIndex((u) =>
        this.matchUserWhere(u, args.where),
      );
      if (idx === -1) throw new Error('User not found');
      const [removed] = this.users.splice(idx, 1);
      this.profiles = this.profiles.filter((p) => p.userId !== removed.id);
      this.balances = this.balances.filter((b) => b.userId !== removed.id);
      this.wishlists = this.wishlists.filter((w) => w.userId !== removed.id);
      this.subscriptions = this.subscriptions.filter(
        (s) => s.userId !== removed.id,
      );
      this.transactions = this.transactions.filter(
        (t) => t.userId !== removed.id,
      );
      return removed;
    },
  };

  public genre = {
    findMany: async (): Promise<GenreRecord[]> =>
      [...this.genres].sort((a, b) => a.name.localeCompare(b.name)),
    create: async (args: {
      data: { name: string };
    }): Promise<GenreRecord> => {
      const duplicate = this.genres.find(
        (g) => g.name.toLowerCase() === args.data.name.toLowerCase(),
      );
      if (duplicate) {
        const err = new Error('Unique constraint failed') as Error & {
          code?: string;
        };
        err.code = 'P2002';
        throw err;
      }
      const created = { id: this.nextIds.genre++, name: args.data.name };
      this.genres.push(created);
      return created;
    },
  };

  public movie = {
    findMany: async (args?: QueryFilter): Promise<MovieRecord[]> => {
      const where = args?.where || {};
      let list = this.movies
        .filter((m) => this.matchMovieWhere(m, where))
        .map((m) => this.hydrateMovie(m));

      const orderBy = args?.orderBy || {};
      if (orderBy.title === 'asc') {
        list.sort((a, b) => a.title.localeCompare(b.title));
      } else if (orderBy.title === 'desc') {
        list.sort((a, b) => b.title.localeCompare(a.title));
      } else if (orderBy.rating === 'desc') {
        list.sort((a, b) => (b.rating || 0) - (a.rating || 0));
      } else {
        list.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
      }

      const skip = args?.skip || 0;
      const take = args?.take;
      if (take !== undefined) {
        list = list.slice(skip, skip + take);
      } else if (skip > 0) {
        list = list.slice(skip);
      }
      return list;
    },
    findUnique: async (args: QueryFilter): Promise<MovieRecord | null> => {
      const id = Number(args.where?.id);
      const found = this.movies.find((m) => m.id === id);
      return found ? this.hydrateMovie(found) : null;
    },
    count: async (args?: QueryFilter): Promise<number> => {
      const where = args?.where || {};
      return this.movies.filter((m) => this.matchMovieWhere(m, where)).length;
    },
    create: async (args: {
      data: Record<string, unknown>;
    }): Promise<MovieRecord> => {
      const d = args.data;
      const now = new Date();
      const created: MovieRecord = {
        id: this.nextIds.movie++,
        title: String(d.title || ''),
        description:
          typeof d.description === 'string' ? d.description : null,
        fullDescription:
          typeof d.fullDescription === 'string' ? d.fullDescription : null,
        image: typeof d.image === 'string' ? d.image : null,
        rating: typeof d.rating === 'number' ? d.rating : null,
        year: typeof d.year === 'number' ? d.year : null,
        category: typeof d.category === 'string' ? d.category : null,
        isNewEpisode: Boolean(d.isNewEpisode),
        trailerId: typeof d.trailerId === 'string' ? d.trailerId : null,
        imdbLink: typeof d.imdbLink === 'string' ? d.imdbLink : null,
        tomatoLink: typeof d.tomatoLink === 'string' ? d.tomatoLink : null,
        genreId: typeof d.genreId === 'number' ? d.genreId : null,
        authorId: typeof d.authorId === 'number' ? d.authorId : null,
        createdAt: now,
        updatedAt: now,
      };
      this.movies.push(created);
      return this.hydrateMovie(created);
    },
    update: async (args: {
      where: Record<string, unknown>;
      data: Record<string, unknown>;
    }): Promise<MovieRecord> => {
      const id = Number(args.where.id);
      const movie = this.movies.find((m) => m.id === id);
      if (!movie) throw new Error('Movie not found');
      const d = args.data;
      Object.assign(movie, d, { updatedAt: new Date() });
      return this.hydrateMovie(movie);
    },
    delete: async (args: {
      where: Record<string, unknown>;
    }): Promise<MovieRecord> => {
      const id = Number(args.where.id);
      const idx = this.movies.findIndex((m) => m.id === id);
      if (idx === -1) throw new Error('Movie not found');
      const [removed] = this.movies.splice(idx, 1);
      this.wishlists = this.wishlists.filter((w) => w.movieId !== id);
      this.views = this.views.filter((v) => v.movieId !== id);
      return removed;
    },
  };

  public movieView = {
    create: async (args: {
      data: { movieId: number };
    }): Promise<MovieViewRecord> => {
      const created: MovieViewRecord = {
        id: this.nextIds.view++,
        movieId: args.data.movieId,
        viewedAt: new Date(),
      };
      this.views.push(created);
      return created;
    },
    groupBy: async (
      args: Record<string, unknown>,
    ): Promise<MovieViewGroupResult[]> => {
      const where = args.where as { viewedAt?: { gte?: Date } } | undefined;
      const gte = where?.viewedAt?.gte;
      const counts = new Map<number, number>();
      for (const v of this.views) {
        if (gte && v.viewedAt < gte) continue;
        counts.set(v.movieId, (counts.get(v.movieId) || 0) + 1);
      }
      const minCount =
        ((args.having as { movieId?: { _count?: { gte?: number } } })?.movieId
          ?._count?.gte) ?? 0;

      return Array.from(counts.entries())
        .filter(([, count]) => count >= minCount)
        .sort((a, b) => b[1] - a[1])
        .map(([movieId, count]) => ({
          movieId,
          _count: { movieId: count },
        }));
    },
  };

  public wishlist = {
    findMany: async (args?: QueryFilter): Promise<WishlistRecord[]> => {
      const userId = Number(args?.where?.userId);
      return this.wishlists
        .filter((w) => w.userId === userId)
        .sort((a, b) => b.id - a.id)
        .map((w) => {
          const movie = this.movies.find((m) => m.id === w.movieId);
          return {
            ...w,
            movie: movie ? this.hydrateMovie(movie) : undefined,
          };
        });
    },
    findFirst: async (args?: QueryFilter): Promise<WishlistRecord | null> => {
      const where = args?.where || {};
      const found = this.wishlists.find(
        (w) =>
          (where.userId === undefined || w.userId === Number(where.userId)) &&
          (where.movieId === undefined || w.movieId === Number(where.movieId)),
      );
      return found ?? null;
    },
    findUnique: async (args: QueryFilter): Promise<WishlistRecord | null> => {
      const pair = args.where?.userId_movieId as
        | { userId: number; movieId: number }
        | undefined;
      if (!pair) return null;
      return (
        this.wishlists.find(
          (w) => w.userId === pair.userId && w.movieId === pair.movieId,
        ) ?? null
      );
    },
    create: async (args: {
      data: { userId: number; movieId: number };
    }): Promise<WishlistRecord> => {
      const created: WishlistRecord = {
        id: this.nextIds.wishlist++,
        userId: args.data.userId,
        movieId: args.data.movieId,
      };
      this.wishlists.push(created);
      const movie = this.movies.find((m) => m.id === created.movieId);
      return {
        ...created,
        movie: movie ? this.hydrateMovie(movie) : undefined,
      };
    },
    delete: async (args: {
      where: Record<string, unknown>;
    }): Promise<WishlistRecord> => {
      const id = Number(args.where.id);
      const idx = this.wishlists.findIndex((w) => w.id === id);
      if (idx === -1) throw new Error('Wishlist not found');
      const [removed] = this.wishlists.splice(idx, 1);
      return removed;
    },
  };

  public package = {
    findMany: async (): Promise<PackageRecord[]> =>
      this.packages
        .filter((p) => p.isActive)
        .sort((a, b) => a.price - b.price),
    findUnique: async (args: QueryFilter): Promise<PackageRecord | null> => {
      const id = Number(args.where?.id);
      return this.packages.find((p) => p.id === id) ?? null;
    },
    create: async (args: {
      data: Record<string, unknown>;
    }): Promise<PackageRecord> => {
      const created: PackageRecord = {
        id: Number(args.data.id || this.nextIds.package++),
        name: String(args.data.name || ''),
        price: Number(args.data.price || 0),
        durationDays: Number(args.data.durationDays || 30),
        features:
          typeof args.data.features === 'string' ? args.data.features : null,
        isActive: Boolean(args.data.isActive ?? true),
        createdAt: new Date(),
      };
      this.packages.push(created);
      return created;
    },
  };

  public userSubscription = {
    updateMany: async (args: {
      where: Record<string, unknown>;
      data: Record<string, unknown>;
    }): Promise<{ count: number }> => {
      let count = 0;
      const userId = Number(args.where.userId);
      for (const sub of this.subscriptions) {
        if (sub.userId === userId && sub.isActive) {
          sub.isActive = Boolean(args.data.isActive);
          count++;
        }
      }
      return { count };
    },
    create: async (args: {
      data: Record<string, unknown>;
    }): Promise<SubscriptionRecord> => {
      const created: SubscriptionRecord = {
        id: this.nextIds.subscription++,
        userId: Number(args.data.userId),
        packageId: Number(args.data.packageId),
        startDate:
          args.data.startDate instanceof Date ? args.data.startDate : new Date(),
        endDate:
          args.data.endDate instanceof Date ? args.data.endDate : new Date(),
        isActive: Boolean(args.data.isActive ?? true),
        paymentId: null,
        createdAt: new Date(),
      };
      this.subscriptions.push(created);
      return created;
    },
  };

  public userBalance = {
    findUnique: async (args: QueryFilter): Promise<BalanceRecord | null> => {
      const userId = Number(args.where?.userId);
      return this.balances.find((b) => b.userId === userId) ?? null;
    },
    update: async (args: {
      where: Record<string, unknown>;
      data: Record<string, unknown>;
    }): Promise<BalanceRecord> => {
      const userId = Number(args.where.userId);
      const record = this.balances.find((b) => b.userId === userId);
      if (!record) throw new Error('User balance not found');
      const op = args.data.balance as
        | { decrement?: number; increment?: number }
        | undefined;
      if (op?.decrement) record.balance -= op.decrement;
      if (op?.increment) record.balance += op.increment;
      record.updatedAt = new Date();
      return record;
    },
    updateMany: async (args: {
      where: Record<string, unknown>;
      data: Record<string, unknown>;
    }): Promise<{ count: number }> => {
      const userId = Number(args.where.userId);
      const balanceCond = args.where.balance as { gte?: number } | undefined;
      const minRequired =
        typeof balanceCond?.gte === 'number' ? balanceCond.gte : undefined;
      const record = this.balances.find((b) => b.userId === userId);
      if (!record) return { count: 0 };
      if (minRequired !== undefined && record.balance < minRequired) {
        return { count: 0 };
      }
      const op = args.data.balance as
        | { decrement?: number; increment?: number }
        | undefined;
      if (op?.decrement) record.balance -= op.decrement;
      if (op?.increment) record.balance += op.increment;
      record.updatedAt = new Date();
      return { count: 1 };
    },
    upsert: async (args: {
      where: Record<string, unknown>;
      update: Record<string, unknown>;
      create: Record<string, unknown>;
    }): Promise<BalanceRecord> => {
      const userId = Number(args.where.userId);
      const existing = this.balances.find((b) => b.userId === userId);
      if (existing) {
        return this.userBalance.update({ where: args.where, data: args.update });
      }
      const now = new Date();
      const created: BalanceRecord = {
        id: this.nextIds.balance++,
        userId,
        balance: Number(args.create.balance || 0),
        createdAt: now,
        updatedAt: now,
      };
      this.balances.push(created);
      return created;
    },
  };

  public transactionHistory = {
    count: async (args?: QueryFilter): Promise<number> => {
      const userId = Number(args?.where?.userId);
      return this.transactions.filter((t) => t.userId === userId).length;
    },
    findMany: async (args?: QueryFilter): Promise<TransactionRecord[]> => {
      const userId = Number(args?.where?.userId);
      const skip = args?.skip || 0;
      const take = args?.take;
      let list = this.transactions
        .filter((t) => t.userId === userId)
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
      if (take !== undefined) list = list.slice(skip, skip + take);
      return list;
    },
    create: async (args: {
      data: Record<string, unknown>;
    }): Promise<TransactionRecord> => {
      const created: TransactionRecord = {
        id: this.nextIds.transaction++,
        userId: Number(args.data.userId),
        amount: Number(args.data.amount || 0),
        type: String(args.data.type || ''),
        status: String(args.data.status || 'SUCCESS'),
        description:
          typeof args.data.description === 'string'
            ? args.data.description
            : null,
        createdAt: new Date(),
      };
      this.transactions.push(created);
      return created;
    },
  };

  public referralCommission = {
    create: async (args: {
      data: Record<string, unknown>;
    }): Promise<CommissionRecord> => {
      const created: CommissionRecord = {
        id: this.nextIds.commission++,
        referrerId: Number(args.data.referrerId),
        refereeId: Number(args.data.refereeId),
        amount: Number(args.data.amount || 0),
        createdAt: new Date(),
      };
      this.commissions.push(created);
      return created;
    },
  };

  public async $transaction<T>(
    fn: (tx: DatabaseAdapter) => Promise<T>,
  ): Promise<T> {
    const previous = this.txChain;
    let release!: () => void;
    this.txChain = new Promise<void>((resolve) => {
      release = resolve;
    });
    await previous;
    try {
      return await fn(this);
    } finally {
      release();
    }
  }
}
