export type UserRole = 'user' | 'admin' | 'superadmin';

export interface ProfileRecord {
  id: number;
  userId: number;
  fullName: string | null;
  phoneNumber: string | null;
  avatar: string | null;
  city: string | null;
  country: string | null;
}

export interface GenreRecord {
  id: number;
  name: string;
}

export interface PackageRecord {
  id: number;
  name: string;
  price: number;
  durationDays: number;
  features: string | null;
  isActive: boolean;
  createdAt: Date;
}

export interface SubscriptionRecord {
  id: number;
  userId: number;
  packageId: number;
  startDate: Date;
  endDate: Date;
  isActive: boolean;
  paymentId: number | null;
  createdAt: Date;
  package?: PackageRecord;
}

export interface BalanceRecord {
  id: number;
  userId: number;
  balance: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface TransactionRecord {
  id: number;
  userId: number;
  amount: number;
  type: string;
  status: string;
  createdAt: Date;
  description: string | null;
}

export interface CommissionRecord {
  id: number;
  referrerId: number;
  refereeId: number;
  amount: number;
  createdAt: Date;
}

export interface UserRecord {
  id: number;
  username: string;
  email: string;
  password: string;
  isVerified: boolean;
  token: string | null;
  verifyTokenExpiry: Date | null;
  resetToken: string | null;
  resetTokenExpiry: Date | null;
  loginAttempts: number;
  lockedUntil: Date | null;
  role: UserRole;
  googleId: string | null;
  microsoftId: string | null;
  referralCode: string | null;
  referredById: number | null;
  createdAt: Date;
  updatedAt: Date;
  profile?: ProfileRecord | null;
  balance?: BalanceRecord | null;
  subscriptions?: SubscriptionRecord[];
  commissionsEarned?: CommissionRecord[];
}

export interface MovieRecord {
  id: number;
  title: string;
  description: string | null;
  fullDescription: string | null;
  image: string | null;
  rating: number | null;
  year: number | null;
  category: string | null;
  isNewEpisode: boolean;
  trailerId: string | null;
  imdbLink: string | null;
  tomatoLink: string | null;
  genreId: number | null;
  authorId: number | null;
  createdAt: Date;
  updatedAt: Date;
  genre?: GenreRecord | null;
  author?: { role: string } | null;
}

export interface MovieViewRecord {
  id: number;
  movieId: number;
  viewedAt: Date;
}

export interface WishlistRecord {
  id: number;
  userId: number;
  movieId: number;
  movie?: MovieRecord;
}

export interface MovieViewGroupResult {
  movieId: number;
  _count: { movieId: number };
}

export interface QueryFilter {
  where?: Record<string, unknown>;
  include?: Record<string, unknown>;
  orderBy?: Record<string, unknown>;
  skip?: number;
  take?: number;
}

export interface DatabaseAdapter {
  user: {
    findFirst: (args?: QueryFilter) => Promise<UserRecord | null>;
    findUnique: (args: QueryFilter) => Promise<UserRecord | null>;
    create: (args: {
      data: Record<string, unknown>;
      include?: Record<string, unknown>;
    }) => Promise<UserRecord>;
    update: (args: {
      where: Record<string, unknown>;
      data: Record<string, unknown>;
      include?: Record<string, unknown>;
    }) => Promise<UserRecord>;
    delete: (args: { where: Record<string, unknown> }) => Promise<UserRecord>;
  };
  genre: {
    findMany: (args?: QueryFilter) => Promise<GenreRecord[]>;
    create: (args: { data: { name: string } }) => Promise<GenreRecord>;
  };
  movie: {
    findMany: (args?: QueryFilter) => Promise<MovieRecord[]>;
    findUnique: (args: QueryFilter) => Promise<MovieRecord | null>;
    count: (args?: QueryFilter) => Promise<number>;
    create: (args: {
      data: Record<string, unknown>;
      include?: Record<string, unknown>;
    }) => Promise<MovieRecord>;
    update: (args: {
      where: Record<string, unknown>;
      data: Record<string, unknown>;
      include?: Record<string, unknown>;
    }) => Promise<MovieRecord>;
    delete: (args: { where: Record<string, unknown> }) => Promise<MovieRecord>;
  };
  movieView: {
    create: (args: { data: { movieId: number } }) => Promise<MovieViewRecord>;
    groupBy: (args: Record<string, unknown>) => Promise<MovieViewGroupResult[]>;
  };
  wishlist: {
    findMany: (args?: QueryFilter) => Promise<WishlistRecord[]>;
    findFirst: (args?: QueryFilter) => Promise<WishlistRecord | null>;
    findUnique: (args: QueryFilter) => Promise<WishlistRecord | null>;
    create: (args: {
      data: { userId: number; movieId: number };
      include?: Record<string, unknown>;
    }) => Promise<WishlistRecord>;
    delete: (args: { where: Record<string, unknown> }) => Promise<WishlistRecord>;
  };
  package: {
    findMany: (args?: QueryFilter) => Promise<PackageRecord[]>;
    findUnique: (args: QueryFilter) => Promise<PackageRecord | null>;
    create: (args: { data: Record<string, unknown> }) => Promise<PackageRecord>;
  };
  userSubscription: {
    updateMany: (args: {
      where: Record<string, unknown>;
      data: Record<string, unknown>;
    }) => Promise<{ count: number }>;
    create: (args: { data: Record<string, unknown> }) => Promise<SubscriptionRecord>;
  };
  userBalance: {
    findUnique: (args: QueryFilter) => Promise<BalanceRecord | null>;
    update: (args: {
      where: Record<string, unknown>;
      data: Record<string, unknown>;
    }) => Promise<BalanceRecord>;
    updateMany: (args: {
      where: Record<string, unknown>;
      data: Record<string, unknown>;
    }) => Promise<{ count: number }>;
    upsert: (args: {
      where: Record<string, unknown>;
      update: Record<string, unknown>;
      create: Record<string, unknown>;
    }) => Promise<BalanceRecord>;
  };
  transactionHistory: {
    count: (args?: QueryFilter) => Promise<number>;
    findMany: (args?: QueryFilter) => Promise<TransactionRecord[]>;
    create: (args: { data: Record<string, unknown> }) => Promise<TransactionRecord>;
  };
  referralCommission: {
    create: (args: { data: Record<string, unknown> }) => Promise<CommissionRecord>;
  };
  $transaction: <T>(fn: (tx: DatabaseAdapter) => Promise<T>) => Promise<T>;
}
