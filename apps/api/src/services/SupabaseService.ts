import { createClient, SupabaseClient, User as SupabaseUser } from '@supabase/supabase-js';
import { appConfig } from '@/config';

export class SupabaseService {
  private readonly client: SupabaseClient | null;

  constructor() {
    const key = appConfig.supabaseServiceKey || appConfig.supabaseAnonKey;
    if (appConfig.supabaseUrl && key) {
      this.client = createClient(appConfig.supabaseUrl, key, {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      });
    } else {
      this.client = null;
    }
  }

  public isConfigured(): boolean {
    return Boolean(this.client);
  }

  public async verifyAccessToken(accessToken: string): Promise<SupabaseUser> {
    if (!this.client) {
      throw new Error('Supabase is not configured on the server');
    }
    const { data, error } = await this.client.auth.getUser(accessToken);
    if (error || !data.user || !data.user.email) {
      throw new Error('Invalid or expired Supabase session token');
    }
    return data.user;
  }
}

export const supabaseService = new SupabaseService();
