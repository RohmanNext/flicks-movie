'use client';
import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useFormik } from 'formik';
import * as Yup from 'yup';
import { useAuthStore } from '../../store/feature/auth';
import connectApi from '../../lib/api';
import { supabaseAuth } from '../../lib/SupabaseAuth';
import { getApiErrorMessage } from '../../lib/utils';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LuEye,
  LuEyeOff,
  LuChevronDown,
  LuArrowLeft,
} from 'react-icons/lu';
import BrandMark, { GoogleMark } from '@/components/BrandMark';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import { toast } from 'sonner';

interface RegisterFormValues {
  email: string;
  username: string;
  password: string;
  confirmPassword: string;
  role: string;
  referralCode: string;
}

export default function RegisterPage() {
  const router = useRouter();
  const { registerUser, googleLogin, supabaseLogin } = useAuthStore();
  const [showPassword, setShowPassword] = React.useState(false);
  const [isRoleOpen, setIsRoleOpen] = React.useState(false);
  const [clientIds, setClientIds] = React.useState<{
    google: string;
    microsoft: string;
  }>({ google: '', microsoft: '' });
  const dropdownRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    connectApi
      .get('/config')
      .then((res) => {
        setClientIds({
          google: res.data.data.googleClientId,
          microsoft: res.data.data.microsoftClientId,
        });
      })
      .catch(() => {});

    if (supabaseAuth.isConfigured()) {
      supabaseAuth
        .getSessionToken()
        .then(async (accessToken) => {
          if (!accessToken) return;
          try {
            const result = await supabaseLogin(accessToken);
            if (result.success) {
              toast.success('Account created and signed in via Supabase!');
              router.push(
                ['admin', 'superadmin'].includes(result.data.user.role)
                  ? '/dashboard'
                  : '/',
              );
            }
          } catch (err: unknown) {
            toast.error(getApiErrorMessage(err, 'Supabase sign-up failed.'));
          }
        })
        .catch(() => {});
    }

    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsRoleOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [router, supabaseLogin]);

  const handleGoogleOAuth = async () => {
    if (supabaseAuth.isConfigured()) {
      try {
        await supabaseAuth.signInWithOAuth('google', '/register');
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
        'Google / Supabase OAuth is not configured yet. Please sign up with email and password.',
      );
      return;
    }

    const redirectUri = encodeURIComponent(
      window.location.origin + '/register',
    );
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
            googleLogin(idToken, true)
              .then((result) => {
                if (result.success) {
                  toast.success('Google account created and signed in!');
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
                  'Failed to sign up with Google.',
                );
                if (errorMsg.toLowerCase().includes('already registered')) {
                  toast.error(errorMsg);
                  setTimeout(() => {
                    router.push('/login');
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
        // Cross-origin access error is expected until it redirects back
      }
    }, 500);
  };

  const formik = useFormik<RegisterFormValues>({
    initialValues: {
      email: '',
      username: '',
      password: '',
      confirmPassword: '',
      role: 'user',
      referralCode: '',
    },
    validationSchema: Yup.object({
      email: Yup.string()
        .email('Invalid email address')
        .required('Email is required'),
      username: Yup.string().required('Username is required'),
      password: Yup.string()
        .min(6, 'Minimum 6 characters')
        .required('Password is required'),
      confirmPassword: Yup.string()
        .oneOf([Yup.ref('password')], 'Passwords do not match')
        .required('Confirm password is required'),
    }),
    onSubmit: async (values) => {
      try {
        const response = await registerUser({
          fullName: values.username,
          username: values.username,
          email: values.email,
          password: values.password,
          role: values.role,
          referralCode: values.referralCode,
        });

        if (response.success) {
          toast.success('Registration successful! Please sign in.');
          router.push('/login');
        }
      } catch (err: unknown) {
        toast.error(getApiErrorMessage(err, 'Registration failed'));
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

          {/* Fullscreen content grid — exact same coordinates as Sign In */}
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
                  Start your ultimate streaming experience
                </h1>
              </div>
            </div>

            {/* Sign up card */}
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
                    Sign Up
                  </h2>
                  <p className="text-gray-400/80 text-xs leading-relaxed">
                    Create your account to start watching on Flicks
                  </p>
                </div>
              </div>

              {/* Form */}
              <form onSubmit={formik.handleSubmit} className="space-y-2">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3.5 gap-y-1 items-start">
                  {/* Email */}
                  <div className="space-y-1.5">
                    <label
                      htmlFor="register-email"
                      className="block text-xs font-medium text-gray-300 ml-0.5"
                    >
                      Email
                    </label>
                    <input
                      id="register-email"
                      type="email"
                      name="email"
                      autoComplete="email"
                      placeholder="Enter email"
                      className="w-full px-3.5 py-2.5 bg-white/5 border border-white/10 rounded-xl text-xs text-white/90 focus:outline-none focus:ring-2 focus:ring-purple-600/50 transition-colors placeholder:text-gray-500"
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

                  {/* Username */}
                  <div className="space-y-1.5">
                    <label
                      htmlFor="register-username"
                      className="block text-xs font-medium text-gray-300 ml-0.5"
                    >
                      Username
                    </label>
                    <input
                      id="register-username"
                      type="text"
                      name="username"
                      autoComplete="username"
                      placeholder="Enter username"
                      className="w-full px-3.5 py-2.5 bg-white/5 border border-white/10 rounded-xl text-xs text-white/90 focus:outline-none focus:ring-2 focus:ring-purple-600/50 transition-colors placeholder:text-gray-500"
                      onChange={formik.handleChange}
                      onBlur={formik.handleBlur}
                      value={formik.values.username}
                    />
                    <p
                      className="h-4 leading-4 text-[11px] text-red-400/90 ml-0.5 truncate"
                      title={
                        formik.touched.username && formik.errors.username
                          ? formik.errors.username
                          : undefined
                      }
                    >
                      {formik.touched.username && formik.errors.username
                        ? formik.errors.username
                        : '\u00A0'}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3.5 gap-y-1 items-start">
                  {/* Password */}
                  <div className="space-y-1.5">
                    <label
                      htmlFor="register-password"
                      className="block text-xs font-medium text-gray-300 ml-0.5"
                    >
                      Password
                    </label>
                    <div className="relative">
                      <input
                        id="register-password"
                        type={showPassword ? 'text' : 'password'}
                        name="password"
                        autoComplete="new-password"
                        placeholder="Password"
                        className="w-full px-3.5 py-2.5 pr-9 bg-white/5 border border-white/10 rounded-xl text-xs text-white/90 focus:outline-none focus:ring-2 focus:ring-purple-600/50 transition-colors placeholder:text-gray-500"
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

                  {/* Confirm Password */}
                  <div className="space-y-1.5">
                    <label
                      htmlFor="register-confirm"
                      className="block text-xs font-medium text-gray-300 ml-0.5"
                    >
                      Confirm Password
                    </label>
                    <input
                      id="register-confirm"
                      type={showPassword ? 'text' : 'password'}
                      name="confirmPassword"
                      autoComplete="new-password"
                      placeholder="Confirm"
                      className="w-full px-3.5 py-2.5 bg-white/5 border border-white/10 rounded-xl text-xs text-white/90 focus:outline-none focus:ring-2 focus:ring-purple-600/50 transition-colors placeholder:text-gray-500"
                      onChange={formik.handleChange}
                      onBlur={formik.handleBlur}
                      value={formik.values.confirmPassword}
                    />
                    <p
                      className="h-4 leading-4 text-[11px] text-red-400/90 ml-0.5 truncate"
                      title={
                        formik.touched.confirmPassword &&
                        formik.errors.confirmPassword
                          ? formik.errors.confirmPassword
                          : undefined
                      }
                    >
                      {formik.touched.confirmPassword &&
                      formik.errors.confirmPassword
                        ? formik.errors.confirmPassword
                        : '\u00A0'}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3.5 gap-y-3 items-start pb-2">
                  {/* Referral Code */}
                  <div className="space-y-1.5">
                    <label
                      htmlFor="register-referral"
                      className="block text-xs font-medium text-gray-300 ml-0.5"
                    >
                      Referral (Optional)
                    </label>
                    <input
                      id="register-referral"
                      type="text"
                      name="referralCode"
                      placeholder="Referral code"
                      className="w-full px-3.5 py-2.5 bg-white/5 border border-white/10 rounded-xl text-xs text-white/90 focus:outline-none focus:ring-2 focus:ring-purple-600/50 transition-colors placeholder:text-gray-500"
                      onChange={formik.handleChange}
                      onBlur={formik.handleBlur}
                      value={formik.values.referralCode}
                    />
                  </div>

                  {/* Role */}
                  <div className="space-y-1.5">
                    <span className="block text-xs font-medium text-gray-300 ml-0.5">
                      Role
                    </span>
                    <div className="relative" ref={dropdownRef}>
                      <button
                        type="button"
                        onClick={() => setIsRoleOpen(!isRoleOpen)}
                        className="w-full px-3.5 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white/90 focus:outline-none focus:ring-2 focus:ring-purple-600/50 transition-colors cursor-pointer flex items-center justify-between"
                      >
                        <span className="text-xs font-medium whitespace-nowrap">
                          {formik.values.role === 'admin'
                            ? 'Admin'
                            : 'Standard User'}
                        </span>
                        <LuChevronDown
                          size={15}
                          className={`text-gray-400 transition-transform duration-200 ${isRoleOpen ? 'rotate-180' : ''}`}
                        />
                      </button>

                      <AnimatePresence>
                        {isRoleOpen && (
                          <motion.div
                            initial={{ opacity: 0, y: 8, scale: 0.96 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: 8, scale: 0.96 }}
                            className="absolute z-50 w-full mt-2 py-1.5 bg-[#1a1c23]/95 backdrop-blur-xl border border-white/10 rounded-xl shadow-2xl overflow-hidden"
                          >
                            {[
                              { label: 'Standard User', value: 'user' },
                              { label: 'Admin', value: 'admin' },
                            ].map((opt) => (
                              <button
                                key={opt.value}
                                type="button"
                                onClick={() => {
                                  formik.setFieldValue('role', opt.value);
                                  setIsRoleOpen(false);
                                }}
                                className={`w-full text-left px-4 py-2 text-xs cursor-pointer transition-colors ${
                                  formik.values.role === opt.value
                                    ? 'bg-purple-600/20 text-purple-300'
                                    : 'text-gray-300 hover:bg-white/5 hover:text-white'
                                }`}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </div>
                </div>

                {/* Actions with balanced breathing room */}
                <div className="pt-2 space-y-3.5">
                  <button
                    type="submit"
                    className="w-full cursor-pointer px-4 md:px-5 py-2 bg-purple-600 hover:bg-purple-700 text-white font-semibold rounded-full transition-colors active:scale-[0.98] text-xs shadow-lg shadow-purple-600/20 whitespace-nowrap"
                  >
                    Sign Up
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
                    Sign up with Google
                  </button>
                </div>

                {/* Login link */}
                <div className="pt-5 text-center text-xs text-gray-400">
                  Already have an account?{' '}
                  <Link
                    href="/login"
                    className="text-white font-semibold hover:underline whitespace-nowrap"
                  >
                    Sign In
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
