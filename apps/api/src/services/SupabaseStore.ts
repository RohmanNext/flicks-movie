import { createClient, SupabaseClient } from '@supabase/supabase-js';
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

type RawRow = Record<string, unknown>;

export class SupabaseStore implements DatabaseAdapter {
  private readonly client: SupabaseClient;

  constructor(supabaseUrl: string, supabaseKey: string) {
    this.client = createClient(supabaseUrl, supabaseKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });
  }

  private toDate(value: unknown): Date {
    if (value instanceof Date) return value;
    if (typeof value === 'string' || typeof value === 'number') {
      const parsed = new Date(value);
      if (!Number.isNaN(parsed.getTime())) return parsed;
    }
    return new Date();
  }

  private toDateOrNull(value: unknown): Date | null {
    if (value === null || value === undefined) return null;
    if (value instanceof Date) return value;
    if (typeof value === 'string' || typeof value === 'number') {
      const parsed = new Date(value);
      return Number.isNaN(parsed.getTime()) ? null : parsed;
    }
    return null;
  }

  private mapProfile(row: RawRow | null | undefined): ProfileRecord | null {
    if (!row) return null;
    return {
      id: Number(row.id),
      userId: Number(row.userId),
      fullName: typeof row.fullName === 'string' ? row.fullName : null,
      phoneNumber: typeof row.phoneNumber === 'string' ? row.phoneNumber : null,
      avatar: typeof row.avatar === 'string' ? row.avatar : null,
      city: typeof row.city === 'string' ? row.city : null,
      country: typeof row.country === 'string' ? row.country : null,
    };
  }

  private mapBalance(row: RawRow | null | undefined): BalanceRecord | null {
    if (!row) return null;
    return {
      id: Number(row.id),
      userId: Number(row.userId),
      balance: Number(row.balance ?? 0),
      createdAt: this.toDate(row.createdAt),
      updatedAt: this.toDate(row.updatedAt),
    };
  }

  private mapPackage(row: RawRow): PackageRecord {
    return {
      id: Number(row.id),
      name: String(row.name ?? ''),
      price: Number(row.price ?? 0),
      durationDays: Number(row.durationDays ?? 30),
      features: typeof row.features === 'string' ? row.features : null,
      isActive: Boolean(row.isActive ?? true),
      createdAt: this.toDate(row.createdAt),
    };
  }

  private mapSubscription(row: RawRow): SubscriptionRecord {
    const pkgRaw = Array.isArray(row.package) ? row.package[0] : row.package;
    return {
      id: Number(row.id),
      userId: Number(row.userId),
      packageId: Number(row.packageId),
      startDate: this.toDate(row.startDate),
      endDate: this.toDate(row.endDate),
      isActive: Boolean(row.isActive),
      paymentId:
        row.paymentId === null || row.paymentId === undefined
          ? null
          : Number(row.paymentId),
      createdAt: this.toDate(row.createdAt),
      package:
        pkgRaw && typeof pkgRaw === 'object'
          ? this.mapPackage(pkgRaw as RawRow)
          : undefined,
    };
  }

  private mapCommission(row: RawRow): CommissionRecord {
    return {
      id: Number(row.id),
      referrerId: Number(row.referrerId),
      refereeId: Number(row.refereeId),
      amount: Number(row.amount ?? 0),
      createdAt: this.toDate(row.createdAt),
    };
  }

  private mapTransaction(row: RawRow): TransactionRecord {
    return {
      id: Number(row.id),
      userId: Number(row.userId),
      amount: Number(row.amount ?? 0),
      type: String(row.type ?? ''),
      status: String(row.status ?? 'PENDING'),
      createdAt: this.toDate(row.createdAt),
      description: typeof row.description === 'string' ? row.description : null,
    };
  }

  private mapGenre(row: RawRow | null | undefined): GenreRecord | null {
    if (!row) return null;
    return {
      id: Number(row.id),
      name: String(row.name ?? ''),
    };
  }

  private mapMovie(row: RawRow): MovieRecord {
    const genreRaw = Array.isArray(row.genre) ? row.genre[0] : row.genre;
    const authorRaw = Array.isArray(row.author) ? row.author[0] : row.author;
    return {
      id: Number(row.id),
      title: String(row.title ?? ''),
      description: typeof row.description === 'string' ? row.description : null,
      fullDescription:
        typeof row.fullDescription === 'string' ? row.fullDescription : null,
      image: typeof row.image === 'string' ? row.image : null,
      rating:
        row.rating === null || row.rating === undefined
          ? null
          : Number(row.rating),
      year:
        row.year === null || row.year === undefined ? null : Number(row.year),
      category: typeof row.category === 'string' ? row.category : null,
      isNewEpisode: Boolean(row.isNewEpisode),
      trailerId: typeof row.trailerId === 'string' ? row.trailerId : null,
      imdbLink: typeof row.imdbLink === 'string' ? row.imdbLink : null,
      tomatoLink: typeof row.tomatoLink === 'string' ? row.tomatoLink : null,
      genreId:
        row.genreId === null || row.genreId === undefined
          ? null
          : Number(row.genreId),
      authorId:
        row.authorId === null || row.authorId === undefined
          ? null
          : Number(row.authorId),
      createdAt: this.toDate(row.createdAt),
      updatedAt: this.toDate(row.updatedAt),
      genre:
        genreRaw && typeof genreRaw === 'object'
          ? this.mapGenre(genreRaw as RawRow)
          : null,
      author:
        authorRaw &&
        typeof authorRaw === 'object' &&
        typeof (authorRaw as RawRow).role === 'string'
          ? { role: String((authorRaw as RawRow).role) }
          : null,
    };
  }

  private async hydrateUser(
    row: RawRow,
    include?: Record<string, unknown>,
  ): Promise<UserRecord> {
    const userId = Number(row.id);
    const shouldProfile = Boolean(include?.profile);
    const shouldBalance = Boolean(include?.balance);
    const shouldSubs = Boolean(include?.subscriptions);
    const shouldCommissions = Boolean(include?.commissionsEarned);

    const [profileRes, balanceRes, subsRes, commRes] = await Promise.all([
      shouldProfile
        ? this.client
            .from('user_profiles')
            .select('*')
            .eq('userId', userId)
            .maybeSingle()
        : Promise.resolve({ data: null, error: null }),
      shouldBalance
        ? this.client
            .from('user_balances')
            .select('*')
            .eq('userId', userId)
            .maybeSingle()
        : Promise.resolve({ data: null, error: null }),
      shouldSubs
        ? this.client
            .from('user_subscriptions')
            .select('*, package:packages(*)')
            .eq('userId', userId)
            .eq('isActive', true)
            .order('createdAt', { ascending: false })
            .limit(1)
        : Promise.resolve({ data: null, error: null }),
      shouldCommissions
        ? this.client
            .from('referral_commissions')
            .select('*')
            .eq('referrerId', userId)
            .order('createdAt', { ascending: false })
        : Promise.resolve({ data: null, error: null }),
    ]);

    return {
      id: userId,
      username: String(row.username ?? ''),
      email: String(row.email ?? ''),
      password: String(row.password ?? ''),
      isVerified: Boolean(row.isVerified),
      token: typeof row.token === 'string' ? row.token : null,
      verifyTokenExpiry: this.toDateOrNull(row.verifyTokenExpiry),
      resetToken: typeof row.resetToken === 'string' ? row.resetToken : null,
      resetTokenExpiry: this.toDateOrNull(row.resetTokenExpiry),
      loginAttempts: Number(row.loginAttempts ?? 0),
      lockedUntil: this.toDateOrNull(row.lockedUntil),
      role: (row.role as UserRole) || 'user',
      googleId: typeof row.googleId === 'string' ? row.googleId : null,
      microsoftId: typeof row.microsoftId === 'string' ? row.microsoftId : null,
      referralCode:
        typeof row.referralCode === 'string' ? row.referralCode : null,
      referredById:
        row.referredById === null || row.referredById === undefined
          ? null
          : Number(row.referredById),
      createdAt: this.toDate(row.createdAt),
      updatedAt: this.toDate(row.updatedAt),
      profile: shouldProfile
        ? this.mapProfile(profileRes.data as RawRow | null)
        : undefined,
      balance: shouldBalance
        ? this.mapBalance(balanceRes.data as RawRow | null)
        : undefined,
      subscriptions: shouldSubs
        ? ((subsRes.data as RawRow[] | null) || []).map((s) =>
            this.mapSubscription(s),
          )
        : undefined,
      commissionsEarned: shouldCommissions
        ? ((commRes.data as RawRow[] | null) || []).map((c) =>
            this.mapCommission(c),
          )
        : undefined,
    };
  }

  private async findUserRow(
    where: Record<string, unknown>,
  ): Promise<RawRow | null> {
    if (Array.isArray(where.OR) && where.OR.length > 0) {
      const notId =
        where.NOT && typeof where.NOT === 'object'
          ? (where.NOT as { id?: number }).id
          : undefined;
      for (const clause of where.OR as Array<Record<string, unknown>>) {
        if (Object.keys(clause).length === 0) continue;
        const merged: Record<string, unknown> = { ...clause };
        if (notId !== undefined) merged.NOT = { id: notId };
        const found = await this.findUserRow(merged);
        if (found) return found;
      }
      return null;
    }

    let query = this.client.from('users').select('*');
    if (where.id !== undefined) query = query.eq('id', Number(where.id));
    if (typeof where.email === 'string') query = query.eq('email', where.email);
    if (typeof where.username === 'string')
      query = query.eq('username', where.username);
    if (typeof where.token === 'string') query = query.eq('token', where.token);
    if (typeof where.googleId === 'string')
      query = query.eq('googleId', where.googleId);
    if (typeof where.referralCode === 'string')
      query = query.eq('referralCode', where.referralCode);
    if (typeof where.resetToken === 'string')
      query = query.eq('resetToken', where.resetToken);
    if (where.resetTokenExpiry && typeof where.resetTokenExpiry === 'object') {
      const gt = (where.resetTokenExpiry as { gt?: Date }).gt;
      if (gt instanceof Date) {
        query = query.gt('resetTokenExpiry', gt.toISOString());
      }
    }
    if (where.NOT && typeof where.NOT === 'object') {
      const notId = (where.NOT as { id?: number }).id;
      if (notId !== undefined) query = query.neq('id', Number(notId));
    }

    const { data, error } = await query.limit(1).maybeSingle();
    if (error) throw new Error(error.message);
    return (data as RawRow | null) ?? null;
  }

  private async resolveGenreIds(nameQuery: string): Promise<number[]> {
    const { data, error } = await this.client
      .from('genres')
      .select('id')
      .ilike('name', `%${nameQuery}%`);
    if (error) throw new Error(error.message);
    return ((data as RawRow[] | null) || []).map((g) => Number(g.id));
  }

  private async resolveMovieGenreIds(
    where: Record<string, unknown>,
  ): Promise<number[] | null> {
    if (where.genre && typeof where.genre === 'object') {
      const genreCond = where.genre as { name?: { contains?: string } };
      const q = genreCond.name?.contains;
      if (q) {
        return this.resolveGenreIds(q);
      }
    }
    return null;
  }

  private buildMovieQuery(
    where: Record<string, unknown>,
    selectClause: string,
    genreIds: number[] | null,
    headOnly = false,
  ) {
    let query = headOnly
      ? this.client
          .from('movies')
          .select('id', { count: 'exact', head: true })
      : this.client.from('movies').select(selectClause);

    if (where.id !== undefined) {
      if (typeof where.id === 'number') {
        query = query.eq('id', where.id);
      } else if (typeof where.id === 'object' && where.id !== null) {
        const cond = where.id as { not?: number; in?: number[] };
        if (cond.not !== undefined) query = query.neq('id', Number(cond.not));
        if (Array.isArray(cond.in)) {
          if (cond.in.length === 0) return null;
          query = query.in('id', cond.in.map(Number));
        }
      }
    }

    if (where.genreId !== undefined)
      query = query.eq('genreId', Number(where.genreId));
    if (where.authorId !== undefined)
      query = query.eq('authorId', Number(where.authorId));
    if (typeof where.category === 'string')
      query = query.eq('category', where.category);
    if (typeof where.isNewEpisode === 'boolean')
      query = query.eq('isNewEpisode', where.isNewEpisode);
    if (where.year !== undefined) query = query.eq('year', Number(where.year));

    if (where.title && typeof where.title === 'object') {
      const contains = (where.title as { contains?: string }).contains;
      if (contains) query = query.ilike('title', `%${contains}%`);
    }

    if (genreIds !== null) {
      if (genreIds.length === 0) return null;
      query = query.in('genreId', genreIds);
    }

    return query;
  }

  public user = {
    findFirst: async (args?: QueryFilter): Promise<UserRecord | null> => {
      const row = await this.findUserRow(args?.where || {});
      return row ? this.hydrateUser(row, args?.include) : null;
    },
    findUnique: async (args: QueryFilter): Promise<UserRecord | null> => {
      const row = await this.findUserRow(args.where || {});
      return row ? this.hydrateUser(row, args.include) : null;
    },
    create: async (args: {
      data: Record<string, unknown>;
      include?: Record<string, unknown>;
    }): Promise<UserRecord> => {
      const d = args.data;
      const nowIso = new Date().toISOString();
      const userPayload: Record<string, unknown> = {
        username: String(d.username || ''),
        email: String(d.email || ''),
        password: String(d.password || ''),
        isVerified: Boolean(d.isVerified ?? false),
        token: typeof d.token === 'string' ? d.token : null,
        verifyTokenExpiry:
          d.verifyTokenExpiry instanceof Date
            ? d.verifyTokenExpiry.toISOString()
            : null,
        role: (d.role as UserRole) || 'user',
        googleId: typeof d.googleId === 'string' ? d.googleId : null,
        referralCode:
          typeof d.referralCode === 'string' ? d.referralCode : null,
        referredById:
          typeof d.referredById === 'number' ? d.referredById : null,
        updatedAt: nowIso,
      };

      const { data: created, error } = await this.client
        .from('users')
        .insert(userPayload)
        .select('*')
        .single();
      if (error || !created) {
        throw new Error(error?.message || 'Failed to create user');
      }

      const userId = Number((created as RawRow).id);
      const profileCreate = (
        d.profile as { create?: Record<string, unknown> } | undefined
      )?.create;
      if (profileCreate) {
        const { error: profileErr } = await this.client
          .from('user_profiles')
          .insert({
            userId,
            fullName:
              typeof profileCreate.fullName === 'string'
                ? profileCreate.fullName
                : null,
            avatar:
              typeof profileCreate.avatar === 'string'
                ? profileCreate.avatar
                : null,
          });
        if (profileErr) throw new Error(profileErr.message);
      }

      const balanceCreate = (
        d.balance as { create?: { balance?: number } } | undefined
      )?.create;
      if (balanceCreate) {
        const { error: balanceErr } = await this.client
          .from('user_balances')
          .insert({
            userId,
            balance: Number(balanceCreate.balance ?? 0),
            updatedAt: nowIso,
          });
        if (balanceErr) throw new Error(balanceErr.message);
      }

      return this.hydrateUser(created as RawRow, args.include);
    },
    update: async (args: {
      where: Record<string, unknown>;
      data: Record<string, unknown>;
      include?: Record<string, unknown>;
    }): Promise<UserRecord> => {
      const target = await this.findUserRow(args.where);
      if (!target) throw new Error('User not found');
      const userId = Number(target.id);
      const d = args.data;

      const patch: Record<string, unknown> = {
        updatedAt: new Date().toISOString(),
      };
      if (typeof d.username === 'string') patch.username = d.username;
      if (typeof d.email === 'string') patch.email = d.email;
      if (typeof d.password === 'string') patch.password = d.password;
      if (d.isVerified !== undefined) patch.isVerified = Boolean(d.isVerified);
      if (d.token !== undefined)
        patch.token = typeof d.token === 'string' ? d.token : null;
      if (d.verifyTokenExpiry !== undefined) {
        patch.verifyTokenExpiry =
          d.verifyTokenExpiry instanceof Date
            ? d.verifyTokenExpiry.toISOString()
            : null;
      }
      if (d.resetToken !== undefined)
        patch.resetToken =
          typeof d.resetToken === 'string' ? d.resetToken : null;
      if (d.resetTokenExpiry !== undefined) {
        patch.resetTokenExpiry =
          d.resetTokenExpiry instanceof Date
            ? d.resetTokenExpiry.toISOString()
            : null;
      }
      if (typeof d.loginAttempts === 'number')
        patch.loginAttempts = d.loginAttempts;
      if (d.lockedUntil !== undefined) {
        patch.lockedUntil =
          d.lockedUntil instanceof Date ? d.lockedUntil.toISOString() : null;
      }
      if (typeof d.googleId === 'string') patch.googleId = d.googleId;

      const { data: updated, error } = await this.client
        .from('users')
        .update(patch)
        .eq('id', userId)
        .select('*')
        .single();
      if (error || !updated) {
        throw new Error(error?.message || 'Failed to update user');
      }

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
        const rawPayload = profileOp.upsert?.update || profileOp.update || {};
        const profilePatch: Record<string, unknown> = {};
        if (rawPayload.fullName !== undefined)
          profilePatch.fullName = rawPayload.fullName;
        if (rawPayload.city !== undefined) profilePatch.city = rawPayload.city;
        if (rawPayload.country !== undefined)
          profilePatch.country = rawPayload.country;
        if (rawPayload.phoneNumber !== undefined)
          profilePatch.phoneNumber = rawPayload.phoneNumber;
        if (rawPayload.avatar !== undefined)
          profilePatch.avatar = rawPayload.avatar;

        if (Object.keys(profilePatch).length > 0) {
          const { error: upsertErr } = await this.client
            .from('user_profiles')
            .upsert({ userId, ...profilePatch }, { onConflict: 'userId' });
          if (upsertErr) throw new Error(upsertErr.message);
        }
      }

      return this.hydrateUser(updated as RawRow, args.include);
    },
    delete: async (args: {
      where: Record<string, unknown>;
    }): Promise<UserRecord> => {
      const target = await this.findUserRow(args.where);
      if (!target) throw new Error('User not found');
      const { error } = await this.client
        .from('users')
        .delete()
        .eq('id', Number(target.id));
      if (error) throw new Error(error.message);
      return this.hydrateUser(target);
    },
  };

  public genre = {
    findMany: async (): Promise<GenreRecord[]> => {
      const { data, error } = await this.client
        .from('genres')
        .select('*')
        .order('name', { ascending: true });
      if (error) throw new Error(error.message);
      return ((data as RawRow[] | null) || []).map((g) => ({
        id: Number(g.id),
        name: String(g.name),
      }));
    },
    create: async (args: {
      data: { name: string };
    }): Promise<GenreRecord> => {
      const { data, error } = await this.client
        .from('genres')
        .insert({ name: args.data.name })
        .select('*')
        .single();
      if (error || !data) {
        if (error?.code === '23505') {
          const dupErr = new Error('Unique constraint failed') as Error & {
            code?: string;
          };
          dupErr.code = 'P2002';
          throw dupErr;
        }
        throw new Error(error?.message || 'Failed to create genre');
      }
      return { id: Number(data.id), name: String(data.name) };
    },
  };

  public movie = {
    findMany: async (args?: QueryFilter): Promise<MovieRecord[]> => {
      const where = args?.where || {};
      const wantsAuthor = Boolean(args?.include?.author);
      const selectWithAuthor = wantsAuthor
        ? '*, genre:genres(*), author:users!movies_authorId_fkey(role)'
        : '*, genre:genres(*)';

      const genreIds = await this.resolveMovieGenreIds(where);

      const runQuery = async (selectClause: string) => {
        let query = this.buildMovieQuery(where, selectClause, genreIds);
        if (!query) return { empty: true as const, data: null, error: null };

        const orderBy = args?.orderBy || {};
        if (orderBy.title === 'asc' || orderBy.title === 'desc') {
          query = query.order('title', { ascending: orderBy.title === 'asc' });
        } else if (orderBy.rating === 'desc' || orderBy.rating === 'asc') {
          query = query.order('rating', {
            ascending: orderBy.rating === 'asc',
          });
        } else {
          query = query.order('createdAt', { ascending: false });
        }

        const skip = args?.skip || 0;
        const take = args?.take;
        if (take !== undefined && take > 0) {
          query = query.range(skip, skip + take - 1);
        } else if (skip > 0) {
          query = query.range(skip, skip + 999);
        }

        const res = await query;
        return { empty: false as const, data: res.data, error: res.error };
      };

      const initial = await runQuery(selectWithAuthor);
      if (initial.empty) return [];

      let data = initial.data;
      let error = initial.error;
      if (error && wantsAuthor) {
        const retry = await runQuery('*, genre:genres(*)');
        if (retry.empty) return [];
        data = retry.data;
        error = retry.error;
      }

      if (error) throw new Error(error.message);
      return ((data as unknown as RawRow[] | null) || []).map((row) =>
        this.mapMovie(row),
      );
    },
    findUnique: async (args: QueryFilter): Promise<MovieRecord | null> => {
      const id = Number(args.where?.id);
      if (!Number.isFinite(id)) return null;
      const { data, error } = await this.client
        .from('movies')
        .select('*, genre:genres(*), author:users!movies_authorId_fkey(role)')
        .eq('id', id)
        .maybeSingle();

      if (error) {
        const retry = await this.client
          .from('movies')
          .select('*, genre:genres(*)')
          .eq('id', id)
          .maybeSingle();
        if (retry.error) throw new Error(retry.error.message);
        return retry.data ? this.mapMovie(retry.data as unknown as RawRow) : null;
      }

      return data ? this.mapMovie(data as unknown as RawRow) : null;
    },
    count: async (args?: QueryFilter): Promise<number> => {
      const where = args?.where || {};
      const genreIds = await this.resolveMovieGenreIds(where);
      const query = this.buildMovieQuery(where, 'id', genreIds, true);
      if (!query) return 0;
      const { count, error } = await query;
      if (error) throw new Error(error.message);
      return count ?? 0;
    },
    create: async (args: {
      data: Record<string, unknown>;
    }): Promise<MovieRecord> => {
      const d = args.data;
      const payload = {
        title: String(d.title || ''),
        description: typeof d.description === 'string' ? d.description : null,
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
        updatedAt: new Date().toISOString(),
      };
      const { data, error } = await this.client
        .from('movies')
        .insert(payload)
        .select('*, genre:genres(*)')
        .single();
      if (error || !data) {
        throw new Error(error?.message || 'Failed to create movie');
      }
      return this.mapMovie(data as unknown as RawRow);
    },
    update: async (args: {
      where: Record<string, unknown>;
      data: Record<string, unknown>;
    }): Promise<MovieRecord> => {
      const id = Number(args.where.id);
      const { data, error } = await this.client
        .from('movies')
        .update({ ...args.data, updatedAt: new Date().toISOString() })
        .eq('id', id)
        .select('*, genre:genres(*)')
        .single();
      if (error || !data) {
        throw new Error(error?.message || 'Failed to update movie');
      }
      return this.mapMovie(data as unknown as RawRow);
    },
    delete: async (args: {
      where: Record<string, unknown>;
    }): Promise<MovieRecord> => {
      const id = Number(args.where.id);
      const { data, error } = await this.client
        .from('movies')
        .delete()
        .eq('id', id)
        .select('*')
        .single();
      if (error || !data) {
        throw new Error(error?.message || 'Failed to delete movie');
      }
      return this.mapMovie(data as unknown as RawRow);
    },
  };

  public movieView = {
    create: async (args: {
      data: { movieId: number };
    }): Promise<MovieViewRecord> => {
      const { data, error } = await this.client
        .from('movie_views')
        .insert({ movieId: args.data.movieId })
        .select('*')
        .single();
      if (error || !data) {
        throw new Error(error?.message || 'Failed to record view');
      }
      return {
        id: Number(data.id),
        movieId: Number(data.movieId),
        viewedAt: this.toDate(data.viewedAt),
      };
    },
    groupBy: async (
      args: Record<string, unknown>,
    ): Promise<MovieViewGroupResult[]> => {
      const where = args.where as { viewedAt?: { gte?: Date } } | undefined;
      let query = this.client.from('movie_views').select('movieId, viewedAt');
      if (where?.viewedAt?.gte instanceof Date) {
        query = query.gte('viewedAt', where.viewedAt.gte.toISOString());
      }
      const { data, error } = await query;
      if (error) throw new Error(error.message);

      const counts = new Map<number, number>();
      for (const row of (data as RawRow[] | null) || []) {
        const movieId = Number(row.movieId);
        counts.set(movieId, (counts.get(movieId) || 0) + 1);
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
      const { data, error } = await this.client
        .from('wishlists')
        .select('*, movie:movies(*, genre:genres(*))')
        .eq('userId', userId)
        .order('id', { ascending: false });
      if (error) throw new Error(error.message);
      return ((data as unknown as RawRow[] | null) || []).map((row) => ({
        id: Number(row.id),
        userId: Number(row.userId),
        movieId: Number(row.movieId),
        movie:
          row.movie && typeof row.movie === 'object'
            ? this.mapMovie(row.movie as RawRow)
            : undefined,
      }));
    },
    findFirst: async (args?: QueryFilter): Promise<WishlistRecord | null> => {
      const where = args?.where || {};
      let query = this.client.from('wishlists').select('*');
      if (where.userId !== undefined)
        query = query.eq('userId', Number(where.userId));
      if (where.movieId !== undefined)
        query = query.eq('movieId', Number(where.movieId));
      const { data, error } = await query.limit(1).maybeSingle();
      if (error) throw new Error(error.message);
      if (!data) return null;
      return {
        id: Number(data.id),
        userId: Number(data.userId),
        movieId: Number(data.movieId),
      };
    },
    findUnique: async (args: QueryFilter): Promise<WishlistRecord | null> => {
      const pair = args.where?.userId_movieId as
        | { userId: number; movieId: number }
        | undefined;
      if (!pair) return null;
      const { data, error } = await this.client
        .from('wishlists')
        .select('*')
        .eq('userId', pair.userId)
        .eq('movieId', pair.movieId)
        .maybeSingle();
      if (error) throw new Error(error.message);
      if (!data) return null;
      return {
        id: Number(data.id),
        userId: Number(data.userId),
        movieId: Number(data.movieId),
      };
    },
    create: async (args: {
      data: { userId: number; movieId: number };
    }): Promise<WishlistRecord> => {
      const { data, error } = await this.client
        .from('wishlists')
        .insert({
          userId: args.data.userId,
          movieId: args.data.movieId,
        })
        .select('*, movie:movies(*, genre:genres(*))')
        .single();
      if (error || !data) {
        throw new Error(error?.message || 'Failed to add wishlist');
      }
      const row = data as unknown as RawRow;
      return {
        id: Number(row.id),
        userId: Number(row.userId),
        movieId: Number(row.movieId),
        movie:
          row.movie && typeof row.movie === 'object'
            ? this.mapMovie(row.movie as RawRow)
            : undefined,
      };
    },
    delete: async (args: {
      where: Record<string, unknown>;
    }): Promise<WishlistRecord> => {
      const id = Number(args.where.id);
      const { data, error } = await this.client
        .from('wishlists')
        .delete()
        .eq('id', id)
        .select('*')
        .single();
      if (error || !data) {
        throw new Error(error?.message || 'Failed to delete wishlist');
      }
      return {
        id: Number(data.id),
        userId: Number(data.userId),
        movieId: Number(data.movieId),
      };
    },
  };

  public package = {
    findMany: async (): Promise<PackageRecord[]> => {
      const { data, error } = await this.client
        .from('packages')
        .select('*')
        .eq('isActive', true)
        .order('price', { ascending: true });
      if (error) throw new Error(error.message);
      return ((data as RawRow[] | null) || []).map((row) =>
        this.mapPackage(row),
      );
    },
    findUnique: async (args: QueryFilter): Promise<PackageRecord | null> => {
      const id = Number(args.where?.id);
      if (!Number.isFinite(id)) return null;
      const { data, error } = await this.client
        .from('packages')
        .select('*')
        .eq('id', id)
        .maybeSingle();
      if (error) throw new Error(error.message);
      return data ? this.mapPackage(data as RawRow) : null;
    },
    create: async (args: {
      data: Record<string, unknown>;
    }): Promise<PackageRecord> => {
      const { data, error } = await this.client
        .from('packages')
        .insert(args.data)
        .select('*')
        .single();
      if (error || !data) {
        throw new Error(error?.message || 'Failed to create package');
      }
      return this.mapPackage(data as RawRow);
    },
  };

  public userSubscription = {
    updateMany: async (args: {
      where: Record<string, unknown>;
      data: Record<string, unknown>;
    }): Promise<{ count: number }> => {
      const userId = Number(args.where.userId);
      const { data, error } = await this.client
        .from('user_subscriptions')
        .update({ isActive: Boolean(args.data.isActive) })
        .eq('userId', userId)
        .eq('isActive', true)
        .select('id');
      if (error) throw new Error(error.message);
      return { count: (data || []).length };
    },
    create: async (args: {
      data: Record<string, unknown>;
    }): Promise<SubscriptionRecord> => {
      const d = args.data;
      const payload = {
        userId: Number(d.userId),
        packageId: Number(d.packageId),
        startDate:
          d.startDate instanceof Date
            ? d.startDate.toISOString()
            : new Date().toISOString(),
        endDate:
          d.endDate instanceof Date
            ? d.endDate.toISOString()
            : new Date().toISOString(),
        isActive: Boolean(d.isActive ?? true),
      };
      const { data, error } = await this.client
        .from('user_subscriptions')
        .insert(payload)
        .select('*')
        .single();
      if (error || !data) {
        throw new Error(error?.message || 'Failed to create subscription');
      }
      return this.mapSubscription(data as RawRow);
    },
  };

  public userBalance = {
    findUnique: async (args: QueryFilter): Promise<BalanceRecord | null> => {
      const userId = Number(args.where?.userId);
      const { data, error } = await this.client
        .from('user_balances')
        .select('*')
        .eq('userId', userId)
        .maybeSingle();
      if (error) throw new Error(error.message);
      return this.mapBalance(data as RawRow | null);
    },
    update: async (args: {
      where: Record<string, unknown>;
      data: Record<string, unknown>;
    }): Promise<BalanceRecord> => {
      const userId = Number(args.where.userId);
      const op = args.data.balance as
        | { decrement?: number; increment?: number }
        | undefined;
      for (let attempt = 0; attempt < 5; attempt++) {
        const current = await this.userBalance.findUnique({ where: { userId } });
        if (!current) throw new Error('User balance not found');
        let nextBalance = current.balance;
        if (op?.decrement) nextBalance -= op.decrement;
        if (op?.increment) nextBalance += op.increment;

        const { data, error } = await this.client
          .from('user_balances')
          .update({
            balance: nextBalance,
            updatedAt: new Date().toISOString(),
          })
          .eq('userId', userId)
          .eq('balance', current.balance)
          .select('*')
          .maybeSingle();
        if (error) throw new Error(error.message);
        if (data) return this.mapBalance(data as RawRow) as BalanceRecord;
      }
      throw new Error('Balance update conflict, please retry');
    },
    updateMany: async (args: {
      where: Record<string, unknown>;
      data: Record<string, unknown>;
    }): Promise<{ count: number }> => {
      const userId = Number(args.where.userId);
      const balanceCond = args.where.balance as { gte?: number } | undefined;
      const minRequired =
        typeof balanceCond?.gte === 'number' ? balanceCond.gte : undefined;
      const op = args.data.balance as
        | { decrement?: number; increment?: number }
        | undefined;

      for (let attempt = 0; attempt < 5; attempt++) {
        const current = await this.userBalance.findUnique({ where: { userId } });
        if (!current) return { count: 0 };
        if (minRequired !== undefined && current.balance < minRequired) {
          return { count: 0 };
        }
        let nextBalance = current.balance;
        if (op?.decrement) nextBalance -= op.decrement;
        if (op?.increment) nextBalance += op.increment;

        const { data, error } = await this.client
          .from('user_balances')
          .update({
            balance: nextBalance,
            updatedAt: new Date().toISOString(),
          })
          .eq('userId', userId)
          .eq('balance', current.balance)
          .select('id');
        if (error) throw new Error(error.message);
        if ((data || []).length > 0) return { count: 1 };
      }
      return { count: 0 };
    },
    upsert: async (args: {
      where: Record<string, unknown>;
      update: Record<string, unknown>;
      create: Record<string, unknown>;
    }): Promise<BalanceRecord> => {
      const userId = Number(args.where.userId);
      const existing = await this.userBalance.findUnique({ where: { userId } });
      if (existing) {
        return this.userBalance.update({ where: args.where, data: args.update });
      }
      const { data, error } = await this.client
        .from('user_balances')
        .insert({
          userId,
          balance: Number(args.create.balance || 0),
          updatedAt: new Date().toISOString(),
        })
        .select('*')
        .single();
      if (error || !data) {
        throw new Error(error?.message || 'Failed to create balance');
      }
      return this.mapBalance(data as RawRow) as BalanceRecord;
    },
  };

  public transactionHistory = {
    count: async (args?: QueryFilter): Promise<number> => {
      const userId = Number(args?.where?.userId);
      const { count, error } = await this.client
        .from('transaction_histories')
        .select('id', { count: 'exact', head: true })
        .eq('userId', userId);
      if (error) throw new Error(error.message);
      return count ?? 0;
    },
    findMany: async (args?: QueryFilter): Promise<TransactionRecord[]> => {
      const userId = Number(args?.where?.userId);
      const skip = args?.skip || 0;
      const take = args?.take;
      let query = this.client
        .from('transaction_histories')
        .select('*')
        .eq('userId', userId)
        .order('createdAt', { ascending: false });
      if (take !== undefined && take > 0) {
        query = query.range(skip, skip + take - 1);
      }
      const { data, error } = await query;
      if (error) throw new Error(error.message);
      return ((data as RawRow[] | null) || []).map((row) =>
        this.mapTransaction(row),
      );
    },
    create: async (args: {
      data: Record<string, unknown>;
    }): Promise<TransactionRecord> => {
      const d = args.data;
      const { data, error } = await this.client
        .from('transaction_histories')
        .insert({
          userId: Number(d.userId),
          amount: Number(d.amount || 0),
          type: String(d.type || ''),
          status: String(d.status || 'SUCCESS'),
          description:
            typeof d.description === 'string' ? d.description : null,
        })
        .select('*')
        .single();
      if (error || !data) {
        throw new Error(error?.message || 'Failed to create transaction');
      }
      return this.mapTransaction(data as RawRow);
    },
  };

  public referralCommission = {
    create: async (args: {
      data: Record<string, unknown>;
    }): Promise<CommissionRecord> => {
      const d = args.data;
      const { data, error } = await this.client
        .from('referral_commissions')
        .insert({
          referrerId: Number(d.referrerId),
          refereeId: Number(d.refereeId),
          amount: Number(d.amount || 0),
        })
        .select('*')
        .single();
      if (error || !data) {
        throw new Error(error?.message || 'Failed to create commission');
      }
      return this.mapCommission(data as RawRow);
    },
  };

  public async $transaction<T>(
    fn: (tx: DatabaseAdapter) => Promise<T>,
  ): Promise<T> {
    return fn(this);
  }
}
