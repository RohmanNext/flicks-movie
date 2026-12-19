"use client";
import React from 'react';
import Link from "next/link";
import { useFormik } from 'formik';
import * as Yup from 'yup';
import { LuArrowLeft, LuMail } from 'react-icons/lu';
import BrandMark from '@/components/BrandMark';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import { toast } from 'sonner';
import { useAuthStore } from '@/store/feature/auth';

export default function ForgotPasswordPage() {
  const { forgotPassword } = useAuthStore();
  const [isSubmitted, setIsSubmitted] = React.useState(false);
  const [isLoading, setIsLoading] = React.useState(false);

  const formik = useFormik({
    initialValues: { email: '' },
    validationSchema: Yup.object({
      email: Yup.string().email('Invalid email address').required('Email is required'),
    }),
    onSubmit: async (values) => {
      setIsLoading(true);
      try {
        await forgotPassword(values.email);
        setIsSubmitted(true);
        toast.success('Reset instructions sent.');
      } catch {
        toast.error('Failed to send reset email.');
      } finally {
        setIsLoading(false);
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
              href="/login"
              className="inline-flex items-center gap-2 text-xs font-medium text-gray-400 hover:text-white transition-colors group whitespace-nowrap shrink-0"
            >
              <LuArrowLeft
                size={15}
                className="transition-transform duration-200 group-hover:-translate-x-1"
              />
              Back to Sign In
            </Link>
          </div>

          {/* Fullscreen content grid */}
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
                  Recover your account access
                </h1>
              </div>
            </div>

            {/* Forgot password card */}
            <div className="lg:col-span-6 w-full max-w-[420px] mx-auto lg:ml-auto lg:mr-0 glass-dark p-7 sm:p-8 rounded-2xl apple-shadow">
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
                    Reset Password
                  </h2>
                  <p className="text-gray-400/80 text-xs leading-relaxed">
                    {isSubmitted ? 'Recovery link sent' : 'Enter email for link'}
                  </p>
                </div>
              </div>

              {!isSubmitted ? (
                <form onSubmit={formik.handleSubmit} className="space-y-2">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="forgot-email"
                      className="block text-xs font-medium text-gray-300 ml-0.5"
                    >
                      Email
                    </label>
                    <input
                      id="forgot-email"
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

                  <div className="pt-2 space-y-3.5">
                    <button
                      type="submit"
                      disabled={isLoading}
                    className="w-full cursor-pointer px-4 md:px-5 py-2 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white font-semibold rounded-full transition-colors active:scale-[0.98] text-xs shadow-lg shadow-purple-600/20 whitespace-nowrap"
                    >
                      {isLoading ? 'Sending...' : 'Send Instructions'}
                    </button>
                  </div>

                  <div className="pt-5 text-center text-xs text-gray-400">
                    Remember password?{' '}
                    <Link
                      href="/login"
                      className="text-white font-semibold hover:underline whitespace-nowrap"
                    >
                      Sign In
                    </Link>
                  </div>
                </form>
              ) : (
                <div className="space-y-5 text-center">
                  <div className="flex justify-center py-2">
                    <div className="w-14 h-14 bg-purple-600/20 rounded-full flex items-center justify-center text-purple-400">
                      <LuMail size={24} />
                    </div>
                  </div>
                  <p className="text-xs text-gray-300 leading-relaxed">
                    Recovery instructions sent to your email.
                  </p>
                  <button
                    type="button"
                    onClick={() => setIsSubmitted(false)}
                    className="w-full cursor-pointer px-4 md:px-5 py-2 glass hover:bg-white/10 text-white font-semibold rounded-full transition-colors text-xs whitespace-nowrap"
                  >
                    Resend Email
                  </button>
                  <div className="pt-3 text-center text-xs text-gray-400">
                    <Link
                      href="/login"
                      className="text-white font-semibold hover:underline whitespace-nowrap"
                    >
                      Back to Sign In
                    </Link>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}