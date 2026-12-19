import { createClient, SupabaseClient } from '@supabase/supabase-js';

class SupabaseAuthHelper {
  private client: SupabaseClient | null = null;

  public getClient(): SupabaseClient | null {
    if (this.client) return this.client;
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
    if (!url || !anonKey) return null;

    this.client = createClient(url, anonKey, {
      auth: {
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true,
      },
    });
    return this.client;
  }

  public isConfigured(): boolean {
    return Boolean(
      process.env.NEXT_PUBLIC_SUPABASE_URL &&
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    );
  }

  public async signInWithOAuth(
    provider: 'google' | 'github' | 'azure',
    redirectPath = '/login',
  ): Promise<boolean> {
    const client = this.getClient();
    if (!client || typeof window === 'undefined') {
      return false;
    }
    const { error } = await client.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: `${window.location.origin}${redirectPath}`,
      },
    });
    if (error) {
      throw new Error(error.message);
    }
    return true;
  }

  public async getSessionToken(): Promise<string | null> {
    const client = this.getClient();
    if (!client) return null;
    const { data } = await client.auth.getSession();
    return data.session?.access_token || null;
  }

  public async signOut(): Promise<void> {
    const client = this.getClient();
    if (client) {
      await client.auth.signOut();
    }
  }
}

export const supabaseAuth = new SupabaseAuthHelper();
