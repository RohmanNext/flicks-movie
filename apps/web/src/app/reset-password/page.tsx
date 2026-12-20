"use client";
import React from 'react';
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useFormik } from 'formik';
import * as Yup from 'yup';
import { LuEye, LuEyeOff, LuLock, LuCircleCheck } from 'react-icons/lu';
import BrandMark from '@/components/BrandMark';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { useAuthStore } from '@/store/feature/auth';

export default function ResetPasswordPage() {
  const { resetPassword } = useAuthStore();
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams?.get('token') || '';
  const [showPassword, setShowPassword] = React.useState(false);
  const [isLoading, setIsLoading] = React.useState(false);
  const [isSuccess, setIsSuccess] = React.useState(false);

  const formik = useFormik({
    initialValues: { password: '', confirmPassword: '' },
    validationSchema: Yup.object({
      password: Yup.string().min(6, 'Minimum 6 characters').required('New password is required'),
      confirmPassword: Yup.string()
        .oneOf([Yup.ref('password')], 'Passwords do not match')
        .required('Confirm password is required'),
    }),
    onSubmit: async (values) => {
      if (!token) {
        toast.error('Reset token not found.');
        return;
      }
      setIsLoading(true);
      try {
        await resetPassword(token, values.password);
        setIsSuccess(true);
        toast.success('Password reset successfully!');
        setTimeout(() => router.push('/login'), 3000);
      } catch {
        toast.error('Failed to reset password. The token may have expired.');
      } finally {
        setIsLoading(false);
      }
    },
  });

  if (!token) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 text-white">
        <div className="text-center space-y-4">
          <h1 className="text-2xl font-semibold">Token Not Found</h1>
          <p className="text-gray-400">The reset link is invalid or has expired.</p>
          <Link href="/forgot-password" className="text-purple-400 hover:underline">Request a new reset link</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 sm:p-6 relative">

      <motion.div 
        initial={false}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-md glass-dark p-6 sm:p-8 md:p-10 rounded-3xl md:rounded-[2.5rem] apple-shadow space-y-8 z-10"
      >
        <div className="text-center space-y-6 pb-2">
          <Link href="/" className="inline-flex items-center gap-3 text-3xl md:text-4xl font-semibold tracking-tighter text-white/90 transition-transform hover:scale-105">
            <BrandMark size="lg" />
            Flicks
          </Link>
          <div className="space-y-2">
            <h2 className="text-xl md:text-2xl font-semibold text-white/90 tracking-tight">
              {isSuccess ? 'Success!' : 'Reset Password'}
            </h2>
            <p className="text-gray-400/70 text-sm leading-relaxed max-w-[280px] mx-auto">
              {isSuccess ? 'Your password has been reset. Redirecting to sign in...' : 'Create a new password for your account.'}
            </p>
          </div>
        </div>

        {isSuccess ? (
          <div className="flex justify-center py-8">
            <div className="w-20 h-20 bg-green-500/20 rounded-full flex items-center justify-center text-green-400">
              <LuCircleCheck size={48} />
            </div>
          </div>
        ) : (
          <form onSubmit={formik.handleSubmit} className="space-y-2.5">
            <div className="space-y-1">
              <label className="text-xs font-medium text-gray-300 ml-0.5 flex items-center gap-1.5">
                <LuLock size={14} /> New Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  placeholder="Enter new password"
                  className="w-full px-3.5 py-2.5 pr-10 bg-white/5 border border-white/10 rounded-xl text-xs sm:text-sm text-white/90 focus:outline-none focus:ring-2 focus:ring-purple-600/50 transition-colors placeholder:text-gray-500"
                  onChange={formik.handleChange}
                  onBlur={formik.handleBlur}
                  value={formik.values.password}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white cursor-pointer transition-colors"
                >
                  {showPassword ? <LuEyeOff size={16} /> : <LuEye size={16} />}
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

            <div className="space-y-1">
              <label className="block text-xs font-medium text-gray-300 ml-0.5">
                Confirm Password
              </label>
              <input
                type={showPassword ? 'text' : 'password'}
                name="confirmPassword"
                placeholder="Repeat new password"
                className="w-full px-3.5 py-2.5 bg-white/5 border border-white/10 rounded-xl text-xs sm:text-sm text-white/90 focus:outline-none focus:ring-2 focus:ring-purple-600/50 transition-colors placeholder:text-gray-500"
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
                {formik.touched.confirmPassword && formik.errors.confirmPassword
                  ? formik.errors.confirmPassword
                  : '\u00A0'}
              </p>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full cursor-pointer px-4 md:px-5 py-2 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white font-semibold rounded-full transition-colors active:scale-[0.98] text-xs shadow-lg shadow-purple-600/20 whitespace-nowrap"
            >
              {isLoading ? 'Saving...' : 'Reset Password'}
            </button>
          </form>
        )}
      </motion.div>
    </div>
  );
}
