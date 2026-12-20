import { PrismaClient } from '@prisma/client';
import { appConfig } from '@/config';
import { MemoryStore } from '@/services/MemoryStore';
import { SupabaseStore } from '@/services/SupabaseStore';
import type { DatabaseAdapter } from '@/types/BackendTypes';

const globalForPrisma = globalThis as unknown as {
  __flicksPrismaClient?: PrismaClient;
};

export class PrismaManager {
  private readonly adapter: DatabaseAdapter;
  private readonly mode: 'prisma' | 'supabase' | 'empty';

  constructor() {
    const initialized = this.initializeAdapter();
    this.adapter = initialized.adapter;
    this.mode = initialized.mode;
  }

  private hasRealDatabaseUrl(): boolean {
    const url = appConfig.databaseUrl.trim();
    if (!url) return false;
    if (url.includes('user:password@localhost')) return false;
    return url.startsWith('postgres://') || url.startsWith('postgresql://');
  }

  private hasSupabaseRest(): boolean {
    return Boolean(
      appConfig.supabaseUrl &&
        (appConfig.supabaseServiceKey || appConfig.supabaseAnonKey),
    );
  }

  private initializeAdapter(): {
    adapter: DatabaseAdapter;
    mode: 'prisma' | 'supabase' | 'empty';
  } {
    if (this.hasRealDatabaseUrl()) {
      try {
        const client =
          globalForPrisma.__flicksPrismaClient ??
          new PrismaClient({
            log:
              appConfig.nodeEnv === 'development'
                ? ['warn', 'error']
                : ['error'],
          });
        globalForPrisma.__flicksPrismaClient = client;
        return {
          adapter: client as unknown as DatabaseAdapter,
          mode: 'prisma',
        };
      } catch (err) {
        console.warn('[Database] Failed to initialize PrismaClient:', err);
      }
    }

    if (this.hasSupabaseRest()) {
      const key = appConfig.supabaseServiceKey || appConfig.supabaseAnonKey;
      return {
        adapter: new SupabaseStore(appConfig.supabaseUrl, key),
        mode: 'supabase',
      };
    }

    console.warn(
      '[Database] DATABASE_URL and Supabase credentials are not configured. Returning empty live store with no fake data.',
    );
    return { adapter: new MemoryStore(), mode: 'empty' };
  }

  public getClient(): DatabaseAdapter {
    return this.adapter;
  }

  public getMode(): 'prisma' | 'supabase' | 'empty' {
    return this.mode;
  }
}

export const prismaManager = new PrismaManager();
const prisma: DatabaseAdapter = prismaManager.getClient();
export default prisma;
