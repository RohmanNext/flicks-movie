import { create } from 'zustand';
import connectApi from '@/lib/api';
import { supabaseAuth } from '@/lib/SupabaseAuth';
import { getApiErrorMessage } from '@/lib/utils';
import type { ApiResponse, User } from './types';

export type { User };

export interface RegisterPayload {
  fullName: string;
  username: string;
  email: string;
  password: string;
  role?: string;
  referralCode?: string;
}

const getStoredUser = (): User | null => {
  if (typeof window === 'undefined') return null;
  const saved = localStorage.getItem('flicks_user_session');
  return saved ? (JSON.parse(saved) as User) : null;
};

const getStoredToken = (): string | null => {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('token');
};

const saveAuthToLocal = (user: User | null, token: string | null) => {
  if (typeof window !== 'undefined') {
    if (user && token) {
      localStorage.setItem('flicks_user_session', JSON.stringify(user));
      localStorage.setItem('token', token);
    } else {
      localStorage.removeItem('flicks_user_session');
      localStorage.removeItem('token');
    }
  }
};

interface AuthState {
  user: User | null;
  token: string | null;
  loading: boolean;
  error: string | null;
  setUser: (user: User) => void;
  logout: () => void;
  clearAuthError: () => void;
  registerUser: (formData: RegisterPayload) => Promise<ApiResponse>;
  loginUser: (credentials: {
    email: string;
    password: string;
  }) => Promise<ApiResponse<{ token: string; user: User }>>;
  forgotPassword: (email: string) => Promise<ApiResponse>;
  resetPassword: (token: string, password: string) => Promise<ApiResponse>;
  googleLogin: (
    idToken: string,
    isRegister?: boolean,
  ) => Promise<ApiResponse<{ token: string; user: User }>>;
  supabaseLogin: (
    accessToken: string,
  ) => Promise<ApiResponse<{ token: string; user: User }>>;
  fetchMe: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: getStoredUser(),
  token: getStoredToken(),
  loading: false,
  error: null,

  setUser: (user) => {
    set((state) => {
      saveAuthToLocal(user, state.token);
      return { user };
    });
  },

  logout: () => {
    saveAuthToLocal(null, null);
    void supabaseAuth.signOut();
    set({ user: null, token: null, error: null });
  },

  clearAuthError: () => set({ error: null }),

  registerUser: async (formData) => {
    set({ loading: true, error: null });
    try {
      const { data } = await connectApi.post<ApiResponse>(
        '/register',
        formData,
      );
      set({ loading: false });
      return data;
    } catch (err: unknown) {
      const msg = getApiErrorMessage(err, 'Registration failed');
      set({ error: msg, loading: false });
      throw err;
    }
  },

  loginUser: async (credentials) => {
    set({ loading: true, error: null });
    try {
      const { data } = await connectApi.post<
        ApiResponse<{ token: string; user: User }>
      >('/login', credentials);
      set({ user: data.data.user, token: data.data.token, loading: false });
      saveAuthToLocal(data.data.user, data.data.token);
      return data;
    } catch (err: unknown) {
      const msg = getApiErrorMessage(err, 'Login failed');
      set({ error: msg, loading: false });
      throw err;
    }
  },

  forgotPassword: async (email) => {
    set({ loading: true, error: null });
    try {
      const { data } = await connectApi.post<ApiResponse>('/forgot-password', {
        email,
      });
      set({ loading: false });
      return data;
    } catch (err: unknown) {
      const msg = getApiErrorMessage(err, 'Failed to send reset email');
      set({ error: msg, loading: false });
      throw err;
    }
  },

  resetPassword: async (token, password) => {
    set({ loading: true, error: null });
    try {
      const { data } = await connectApi.post<ApiResponse>('/reset-password', {
        token,
        password,
      });
      set({ loading: false });
      return data;
    } catch (err: unknown) {
      const msg = getApiErrorMessage(err, 'Failed to reset password');
      set({ error: msg, loading: false });
      throw err;
    }
  },

  googleLogin: async (idToken, isRegister = false) => {
    set({ loading: true, error: null });
    try {
      const { data } = await connectApi.post<
        ApiResponse<{ token: string; user: User }>
      >('/auth/google', { idToken, isRegister });
      set({ user: data.data.user, token: data.data.token, loading: false });
      saveAuthToLocal(data.data.user, data.data.token);
      return data;
    } catch (err: unknown) {
      const msg = getApiErrorMessage(err, 'Google sign-in failed');
      set({ error: msg, loading: false });
      throw err;
    }
  },

  supabaseLogin: async (accessToken) => {
    set({ loading: true, error: null });
    try {
      const { data } = await connectApi.post<
        ApiResponse<{ token: string; user: User }>
      >('/auth/supabase', { accessToken });
      set({ user: data.data.user, token: data.data.token, loading: false });
      saveAuthToLocal(data.data.user, data.data.token);
      return data;
    } catch (err: unknown) {
      const msg = getApiErrorMessage(err, 'Supabase sign-in failed');
      set({ error: msg, loading: false });
      throw err;
    }
  },

  fetchMe: async () => {
    try {
      const { data } = await connectApi.get<ApiResponse<User>>('/me');
      const current = useAuthStore.getState().user;
      if (JSON.stringify(current) !== JSON.stringify(data.data)) {
        set({ user: data.data });
      }
    } catch {
      // Silently ignore failed background refresh
    }
  },
}));
