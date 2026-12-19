'use client';
import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useFormik } from 'formik';
import * as Yup from 'yup';
import { useAuthStore } from '@/store/feature/auth';
import connectApi from '@/lib/api';
import { supabaseAuth } from '@/lib/SupabaseAuth';
import { getApiErrorMessage } from '@/lib/utils';
import { LuEye, LuEyeOff, LuArrowLeft } from 'react-icons/lu';
import BrandMark, { GoogleMark } from '@/components/BrandMark';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import { toast } from 'sonner';

interface GoogleAccountsConfig {
  client_id: string;
  callback: (response: { credential?: string }) => void;
}

interface GoogleButtonConfig {
  theme?: string;
  size?: string;
}

interface LoginFormValues {
  email: string;
  password: string;
}

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: GoogleAccountsConfig) => void;
          renderButton: (el: HTMLElement, config: GoogleButtonConfig) => void;
          prompt: () => void;
        };
      };
    };
  }
}

export default function LoginPage() {
  const router = useRouter();
  const { loginUser, googleLogin, supabaseLogin } = useAuthStore();
  const [showPassword, setShowPassword] = React.useState(false);
  const [clientIds, setClientIds] = React.useState<{
    google: string;
    microsoft: string;
  }>({ google: '', microsoft: '' });

  // Load OAuth config & check active Supabase redirect session
  React.useEffect(() => {
    connectApi
      .get('/config')
      .then((res) => {
        const { googleClientId, microsoftClientId } = res.data.data;
        setClientIds({ google: googleClientId, microsoft: microsoftClientId });
      })
      .catch(() => toast.error('Failed to load server configuration.'));

    if (supabaseAuth.isConfigured()) {
      supabaseAuth
        .getSessionToken()
        .then(async (accessToken) => {
          if (!accessToken) return;
          try {
            const result = await supabaseLogin(accessToken);
            if (result.success) {
              toast.success('Signed in with Supabase!');
              router.push(
                ['admin', 'superadmin'].includes(result.data.user.role)
                  ? '/dashboard'
                  : '/',
              );
            }
          } catch (err: unknown) {
            toast.error(getApiErrorMessage(err, 'Supabase sign-in failed.'));
          }
        })
        .catch(() => {});
    }
  }, [router, supabaseLogin]);

  const handleGoogleOAuth = async () => {
    if (supabaseAuth.isConfigured()) {
      try {
        await supabaseAuth.signInWithOAuth('google', '/login');
        return;
      } catch (err: unknown) {
        toast.error(getApiErrorMessage(err, 'Failed to start Supabase OAuth.'));
        return;
      }
    }

    const clientId =
      clientIds.google || process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || '';
    if (!clientId) {
      toast.error(
        'Google / Supabase OAuth is not configured yet. Please sign in with email and password.',
      );
      return;
    }

    const redirectUri = encodeURIComponent(window.location.origin + '/login');
    const nonce = Math.random().toString(36).substring(2);
    const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${clientId}&redirect_uri=${redirectUri}&response_type=id_token&scope=openid%20profile%20email&nonce=${nonce}`;

    const popup = window.open(
      authUrl,
      'Google Login',
      'width=500,height=700,top=100,left=100',
    );

    const timer = setInterval(() => {
      try {
        if (!popup || popup.closed) {
          clearInterval(timer);
          return;
        }
        const url = popup.location.href;
        if (url.includes('id_token=')) {
          const hash = popup.location.hash;
          const params = new URLSearchParams(hash.substring(1));
          const idToken = params.get('id_token');
          if (idToken) {
            googleLogin(idToken, false)
              .then((result) => {
                if (result.success) {
                  toast.success('Google sign-in successful!');
                  router.push(
                    ['admin', 'superadmin'].includes(result.data.user.role)
                      ? '/dashboard'
                      : '/',
                  );
                }
              })
              .catch((err: unknown) => {
                const errorMsg = getApiErrorMessage(
                  err,
                  'Failed to sign in with Google.',
                );
                if (errorMsg.toLowerCase().includes('not registered')) {
                  toast.error(errorMsg);
                  setTimeout(() => {
                    router.push('/register');
                  }, 1500);
                } else {
                  toast.error(errorMsg);
                }
              });
          }
          popup.close();
          clearInterval(timer);
        }
      } catch {
        // Cross-origin access error is expected until the popup redirects back
      }
    }, 500);
  };

  const formik = useFormik<LoginFormValues>({
    initialValues: {
      email: '',
      password: '',
    },
    validationSchema: Yup.object({
      email: Yup.string()
        .email('Invalid email address')
        .required('Email is required'),
      password: Yup.string()
        .min(6, 'Minimum 6 characters')
        .required('Password is required'),
    }),
    onSubmit: async (values) => {
      try {
        const response = await loginUser({
          email: values.email,
          password: values.password,
        });
        if (response.success) {
          toast.success(
            response.message || `Welcome back, ${response.data.user.username}!`,
          );
          if (['admin', 'superadmin'].includes(response.data.user.role)) {
            router.push('/dashboard');
          } else {
            router.push('/');
          }
        }
      } catch (err: unknown) {
        toast.error(
          getApiErrorMessage(
            err,
            'Sign in failed. Please check your email and password.',
          ),
        );
      }
    },
  });

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />

      <main className="relative min-h-screen w-full px-6 sm:px-10 md:px-16 lg:px-24 xl:px-32 pt-28 lg:pt-32 pb-24">
        <div className="relative z-10 w-full max-w-6xl mx-auto">
          {/* Back navigation */}
          <div className="mb-10 lg:mb-14">
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-xs font-medium text-gray-400 hover:text-white transition-colors group whitespace-nowrap shrink-0"
            >
              <LuArrowLeft
                size={15}
                className="transition-transform duration-200 group-hover:-translate-x-1"
              />
              Back
            </Link>
          </div>

          {/* Fullscreen content grid — top-anchored to match Sign Up exactly */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
            {/* Brand introduction */}
            <div className="hidden lg:flex lg:col-span-6 flex-col items-start space-y-6 lg:pt-8 pr-6">
              <Link
                href="/"
                className="inline-flex items-center gap-3 text-4xl font-semibold tracking-tighter text-white/90 transition-colors hover:text-white"
              >
                <BrandMark size="lg" />
                Flicks
              </Link>

              <div className="max-w-md">
                <h1 className="text-4xl font-semibold tracking-tight text-white/90 leading-tight text-balance">
                  Welcome back to your watchlist
                </h1>
              </div>
            </div>

            {/* Sign in card */}
            <div className="lg:col-span-6 w-full max-w-[420px] mx-auto lg:ml-auto lg:mr-0 glass-dark p-7 sm:p-8 rounded-2xl apple-shadow">
              {/* Header */}
              <div className="text-center lg:text-left mb-6">
                <Link
                  href="/"
                  className="inline-flex lg:hidden items-center gap-2.5 text-2xl font-semibold tracking-tighter text-white/90 mb-4 transition-colors hover:text-white"
                >
                  <BrandMark size="sm" />
                  Flicks
                </Link>

                <div className="space-y-1">
                  <h2 className="text-lg md:text-xl font-semibold text-white/90 tracking-tight">
                    Sign In
                  </h2>
                  <p className="text-gray-400/80 text-xs leading-relaxed">
                    Welcome back to Flicks
                  </p>
                </div>
              </div>

              {/* Form */}
              <form onSubmit={formik.handleSubmit} className="space-y-2">
                {/* Email */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="login-email"
                    className="block text-xs font-medium text-gray-300 ml-0.5"
                  >
                    Email
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    name="email"
                    autoComplete="email"
                    placeholder="Enter email"
                    className="w-full px-3.5 py-2.5 bg-white/5 border border-white/10 rounded-xl text-xs text-white focus:outline-none focus:ring-2 focus:ring-purple-600/50 placeholder:text-gray-500 transition-colors"
                    onChange={formik.handleChange}
                    onBlur={formik.handleBlur}
                    value={formik.values.email}
                  />
                  <p
                    className="h-4 leading-4 text-[11px] text-red-400/90 ml-0.5 truncate"
                    title={
                      formik.touched.email && formik.errors.email
                        ? formik.errors.email
                        : undefined
                    }
                  >
                    {formik.touched.email && formik.errors.email
                      ? formik.errors.email
                      : '\u00A0'}
                  </p>
                </div>

                {/* Password */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between ml-0.5">
                    <label
                      htmlFor="login-password"
                      className="text-xs font-medium text-gray-300"
                    >
                      Password
                    </label>
                    <Link
                      href="/forgot-password"
                      className="text-xs text-gray-400 hover:text-white transition-colors whitespace-nowrap shrink-0"
                    >
                      Forgot password?
                    </Link>
                  </div>
                  <div className="relative">
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      name="password"
                      autoComplete="current-password"
                      placeholder="Enter password"
                      className="w-full px-3.5 py-2.5 pr-10 bg-white/5 border border-white/10 rounded-xl text-xs text-white focus:outline-none focus:ring-2 focus:ring-purple-600/50 placeholder:text-gray-500 transition-colors"
                      onChange={formik.handleChange}
                      onBlur={formik.handleBlur}
                      value={formik.values.password}
                    />
                    <button
                      type="button"
                      aria-label={
                        showPassword ? 'Hide password' : 'Show password'
                      }
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white cursor-pointer transition-colors"
                    >
                      {showPassword ? (
                        <LuEyeOff size={15} />
                      ) : (
                        <LuEye size={15} />
                      )}
                    </button>
                  </div>
                  <p
                    className="h-4 leading-4 text-[11px] text-red-400/90 ml-0.5 truncate"
                    title={
                      formik.touched.password && formik.errors.password
                        ? formik.errors.password
                        : undefined
                    }
                  >
                    {formik.touched.password && formik.errors.password
                      ? formik.errors.password
                      : '\u00A0'}
                  </p>
                </div>

                {/* Actions with balanced breathing room */}
                <div className="pt-2 space-y-3.5">
                  <button
                    type="submit"
                    className="w-full cursor-pointer px-4 md:px-5 py-2 bg-purple-600 hover:bg-purple-700 text-white font-semibold rounded-full transition-colors active:scale-[0.98] text-xs shadow-lg shadow-purple-600/20 whitespace-nowrap"
                  >
                    Sign In
                  </button>

                  <div className="text-center text-xs text-gray-500 py-0.5">
                    Or
                  </div>

                  <button
                    type="button"
                    onClick={handleGoogleOAuth}
                    className="w-full cursor-pointer px-4 md:px-5 py-2 glass hover:bg-white/10 text-white font-semibold rounded-full transition-colors flex items-center justify-center gap-2 active:scale-[0.98] text-xs whitespace-nowrap"
                  >
                    <GoogleMark />
                    Sign in with Google
                  </button>
                </div>

                {/* Register link */}
                <div className="pt-5 text-center text-xs text-gray-400">
                  Don&apos;t have an account?{' '}
                  <Link
                    href="/register"
                    className="text-white font-semibold hover:underline whitespace-nowrap"
                  >
                    Sign Up
                  </Link>
                </div>
              </form>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
