'use client';

import React, { useEffect, useState } from 'react';
import Footer from '@/components/Footer';
import { useAuthStore } from '@/store/feature/auth';
import { useRouter } from 'next/navigation';
import connectApi from '@/lib/api';
import { getApiErrorMessage } from '@/lib/utils';
import type { ReferralCommission } from '@/store/feature/types';
import { toast } from 'sonner';
import { motion } from 'framer-motion';
import {
  LuWallet,
  LuArrowUpRight,
  LuClock,
  LuCheck,
  LuCopy,
  LuLoader,
  LuChevronLeft,
  LuChevronRight,
} from 'react-icons/lu';

interface Transaction {
  id: number;
  amount: number;
  type: string;
  status: string;
  description: string;
  createdAt: string;
}

const SaldoPage: React.FC = () => {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const token = useAuthStore((state) => state.token);
  const fetchMe = useAuthStore((state) => state.fetchMe);

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [topupAmount, setTopupAmount] = useState('');
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isWithdrawing, setIsWithdrawing] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [copied, setCopied] = useState(false);

  const amountVal = parseFloat(topupAmount.replace(/[.,]/g, '')) || 0;
  const appFeeVal = 2500;
  const taxFeeVal = Math.round(amountVal * 0.11);
  const totalPaymentVal = amountVal + appFeeVal + taxFeeVal;

  useEffect(() => {
    if (!token) {
      router.push('/login');
      return;
    }

    const fetchData = async () => {
      try {
        await fetchMe();
        const { data } = await connectApi.get(
          `/payment/transactions?page=${page}&limit=6`,
        );
        setTransactions(data.data);
        setTotalPages(data.meta.totalPages);
      } catch {
        toast.error('Failed to load balance data');
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [token, router, fetchMe, page]);

  const handleTopup = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = amountVal;
    if (amount < 10000) {
      toast.error('Minimum top-up is Rp 10,000');
      return;
    }

    if (amount > 10000000) {
      toast.error('Maximum top-up is Rp 10,000,000');
      return;
    }

    const currentBalance = user?.balance || 0;
    if (currentBalance + amount > 10000000000) {
      toast.error('Maximum balance is Rp 10,000,000,000');
      return;
    }

    setIsSubmitting(true);
    try {
      const { data } = await connectApi.post('/payment/topup', { amount });
      if (data.success) {
        toast.success('Top-up successful!');
        setTopupAmount('');
        fetchMe();
        const txRes = await connectApi.get('/payment/transactions');
        setTransactions(txRes.data.data);
      }
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, 'Failed to process top-up'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const processWithdraw = async (rawAmount: string) => {
    const amount = parseFloat(rawAmount.replace(/[.,]/g, '')) || 0;

    if (amount < 10000) {
      toast.error('Minimum withdrawal is Rp 10,000');
      return;
    }

    if (amount > 10000000) {
      toast.error('Maximum withdrawal is Rp 10,000,000');
      return;
    }

    const currentBalance = user?.balance || 0;
    if (currentBalance < amount) {
      toast.error('Insufficient balance');
      return;
    }

    setIsWithdrawing(true);
    try {
      const { data } = await connectApi.post('/payment/withdraw', { amount });
      if (data.success) {
        toast.success('Withdrawal successful!');
        setWithdrawAmount('');
        fetchMe();
        const txRes = await connectApi.get('/payment/transactions');
        setTransactions(txRes.data.data);
      }
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, 'Failed to process withdrawal'));
    } finally {
      setIsWithdrawing(false);
    }
  };

  const copyReferralCode = () => {
    if (user?.referralCode) {
      navigator.clipboard.writeText(user.referralCode);
      setCopied(true);
      toast.success('Referral code copied!');
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const totalReferralCommission =
    user?.commissions?.reduce(
      (acc: number, curr: ReferralCommission) => acc + curr.amount,
      0,
    ) || 0;

  return (
    <div className="min-h-screen flex flex-col">
      <main className="flex-1 px-6 md:px-16 lg:px-20 pt-24 md:pt-28 lg:pt-16 pb-32">
        {loading ? (
          <div
            className="flex items-center justify-center"
            style={{ minHeight: '600px' }}
          >
            <LuLoader className="text-purple-500 animate-spin" size={32} />
          </div>
        ) : (
          <div style={{ minHeight: '600px' }}>
            <motion.div
              initial={false}
              animate={{ opacity: 1, y: 0 }}
              className="max-w-6xl w-full mx-auto"
            >
              {/* Header */}
              <div className="mb-12">
                <h1 className="text-2xl font-semibold tracking-tight text-gray-400 mb-2">
                  {user?.role === 'admin' || user?.role === 'superadmin'
                    ? 'Balance'
                    : 'Balance & Referral'}
                </h1>
                <p className="text-gray-600 text-xs">
                  {user?.role === 'admin' || user?.role === 'superadmin'
                    ? 'Manage your balance.'
                    : 'Manage your balance and track referral commissions.'}
                </p>
              </div>

              {/* Grid Cards */}
              <div className="grid md:grid-cols-2 gap-6 mb-12">
                {/* Balance Card */}
                <div className="p-6 rounded-3xl bg-white/3 border border-white/5 space-y-5 backdrop-blur-xl">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-2xl bg-purple-600/20 flex items-center justify-center text-purple-400">
                      <LuWallet size={22} />
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-widest text-white/30">
                        Total Balance
                      </p>
                      <p className="text-2xl font-semibold text-white">
                        Rp {(user?.balance || 0).toLocaleString('id-ID')}
                      </p>
                    </div>
                  </div>

                  {/* Topup Form */}
                  <form
                    onSubmit={handleTopup}
                    className="pt-5 border-t border-white/5 space-y-4"
                  >
                    <div className="space-y-2">
                      <label className="text-[10px] font-semibold uppercase tracking-widest text-white/30 ml-1">
                        Top-Up Amount
                      </label>
                      <input
                        type="text"
                        placeholder="Enter top-up amount (Min. Rp 10,000)"
                        value={topupAmount}
                        onChange={(e) => {
                          const clean = e.target.value.replace(/[^\d]/g, '');
                          setTopupAmount(
                            clean
                              ? parseInt(clean, 10).toLocaleString('id-ID')
                              : '',
                          );
                        }}
                        className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-2xl text-white text-sm focus:outline-none focus:ring-2 focus:ring-purple-600/50 placeholder:text-gray-600"
                      />
                    </div>

                    {/* Fee Simulation */}
                    {amountVal >= 10000 && (
                      <div className="p-4 bg-white/2 rounded-2xl border border-white/5 space-y-2 text-xs">
                        <div className="flex justify-between text-white/50">
                          <span>Principal Amount</span>
                          <span>Rp {amountVal.toLocaleString('id-ID')}</span>
                        </div>
                        <div className="flex justify-between text-white/50">
                          <span>Application Fee</span>
                          <span>Rp {appFeeVal.toLocaleString('id-ID')}</span>
                        </div>
                        <div className="flex justify-between text-white/50">
                          <span>Tax (11%)</span>
                          <span>Rp {taxFeeVal.toLocaleString('id-ID')}</span>
                        </div>
                        <div className="border-t border-white/5 pt-2 flex justify-between font-semibold text-white">
                          <span>Total Payment</span>
                          <span>
                            Rp {totalPaymentVal.toLocaleString('id-ID')}
                          </span>
                        </div>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="w-full px-5 py-3 bg-purple-600 hover:bg-purple-500 text-white rounded-2xl text-sm font-semibold transition-all flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer shadow-lg shadow-purple-600/20"
                    >
                      {isSubmitting ? (
                        <LuLoader size={16} className="animate-spin" />
                      ) : (
                        <LuArrowUpRight size={16} />
                      )}
                      Top Up Now
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const amount =
                          withdrawAmount ||
                          prompt('Enter withdrawal amount (Min. Rp 10,000):');
                        if (amount) {
                          const cleanAmount = amount.replace(/[^\d]/g, '');
                          const formatted = cleanAmount
                            ? parseInt(cleanAmount, 10).toLocaleString('id-ID')
                            : '';
                          setWithdrawAmount(formatted);
                          void processWithdraw(cleanAmount);
                        }
                      }}
                      disabled={isWithdrawing}
                      className="w-full px-5 py-3 bg-white/5 hover:bg-white/10 text-white rounded-2xl text-sm font-semibold transition-all flex items-center justify-center gap-2 cursor-pointer border border-white/5 disabled:opacity-50"
                    >
                      {isWithdrawing ? (
                        <LuLoader size={16} className="animate-spin" />
                      ) : (
                        <LuArrowUpRight size={16} />
                      )}
                      Withdraw Funds
                    </button>
                  </form>
                </div>

                {/* Referral Card */}
                {user?.role !== 'admin' && user?.role !== 'superadmin' && (
                  <div className="p-6 rounded-3xl bg-white/3 border border-white/5 space-y-5 backdrop-blur-xl flex flex-col justify-between">
                    <div>
                      <div className="flex items-center gap-3 mb-5">
                        <div className="w-11 h-11 rounded-2xl bg-yellow-500/20 flex items-center justify-center text-yellow-400">
                          <LuWallet size={22} />
                        </div>
                        <div>
                          <p className="text-[10px] font-semibold uppercase tracking-widest text-white/30">
                            Referral Commission
                          </p>
                          <p className="text-2xl font-semibold text-white">
                            Rp {totalReferralCommission.toLocaleString('id-ID')}
                          </p>
                        </div>
                      </div>

                      <div className="p-4 bg-white/2 rounded-2xl border border-white/5 space-y-2">
                        <p className="text-[10px] font-semibold uppercase tracking-widest text-white/30">
                          Your Referral Code
                        </p>
                        <div className="flex items-center justify-between">
                          <p className="text-lg font-semibold text-purple-400">
                            {user?.referralCode || '-'}
                          </p>
                          <button
                            onClick={copyReferralCode}
                            className="p-2 hover:bg-white/5 rounded-lg text-gray-400 hover:text-white transition-colors cursor-pointer"
                            title="Copy Code"
                          >
                            {copied ? (
                              <motion.div
                                initial={{ scale: 0.5, opacity: 0 }}
                                animate={{ scale: 1, opacity: 1 }}
                                transition={{ duration: 0.2 }}
                              >
                                <LuCheck size={16} className="text-green-500" />
                              </motion.div>
                            ) : (
                              <LuCopy size={16} />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>

                    <p className="text-xs text-white/30 leading-relaxed mt-4">
                      Share your referral code with friends and earn a 10%
                      commission on every valid transaction they make.
                    </p>
                  </div>
                )}
              </div>

              {/* Transaction History */}
              <div className="bg-white/3 rounded-[3rem] border border-white/5 overflow-hidden backdrop-blur-xl shadow-2xl">
                <div className="px-10 py-6 border-b border-white/5">
                  <h2 className="text-base font-semibold text-white/80">
                    Transaction History
                  </h2>
                </div>
                <div className="overflow-x-auto md:h-[330px] custom-scrollbar">
                  <table className="min-w-[820px] w-full text-left border-collapse table-fixed">
                    <thead>
                      <tr className="bg-white/5 w-full border-b border-white/5">
                        <th className="w-[100px] px-6 py-2 text-xs font-semibold uppercase tracking-widest text-gray-500">
                          Date
                        </th>
                        <th className="w-[420px] px-6 py-2 text-xs font-semibold uppercase tracking-widest text-gray-500">
                          Description
                        </th>
                        <th className="w-[200px] px-6 py-2 text-xs font-semibold uppercase tracking-widest text-gray-500">
                          Type
                        </th>
                        <th className="w-[120px] px-6 py-2 text-xs font-semibold uppercase tracking-widest text-gray-500">
                          Amount
                        </th>
                        <th className="w-[120px] px-6 py-2 text-xs font-semibold uppercase tracking-widest text-gray-500">
                          Status
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {transactions.length === 0 ? (
                        <tr>
                          <td
                            colSpan={5}
                            className="px-6 py-10 text-center text-gray-500 font-medium text-xs"
                          >
                            No transactions yet.
                          </td>
                        </tr>
                      ) : (
                        transactions.map((tx) => {
                          const isIncome =
                            tx.type === 'TOPUP' ||
                            tx.type === 'REFERRAL_COMMISSION';
                          return (
                            <tr
                              key={tx.id}
                              className="hover:bg-white/2 transition-colors"
                            >
                              <td className="px-6 py-2 text-[11px] text-gray-400">
                                {new Date(tx.createdAt).toLocaleDateString(
                                  'en-US',
                                  {
                                    day: 'numeric',
                                    month: 'long',
                                    year: 'numeric',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  },
                                )}
                              </td>
                              <td
                                className="px-6 text-xs font-medium text-white/80 truncate"
                                title={tx.description}
                              >
                                {tx.description}
                              </td>
                              <td className="px-6 py-2">
                                <span
                                  className={`inline-flex items-center px-2 py-0.5 rounded-full text-[9px] font-semibold uppercase tracking-widest border ${
                                    isIncome
                                      ? 'bg-green-500/10 text-green-400 border-green-500/10'
                                      : 'bg-red-500/10 text-red-400 border-red-500/10'
                                  }`}
                                >
                                  {tx.type}
                                </span>
                              </td>
                              <td
                                className={`px-6 py-2 font-semibold text-xs truncate ${isIncome ? 'text-green-400' : 'text-red-400'}`}
                              >
                                {isIncome ? '+' : '-'} Rp{' '}
                                {tx.amount.toLocaleString('id-ID')}
                              </td>
                              <td className="px-6 py-2">
                                <span className="inline-flex items-center gap-1 text-[11px] text-green-400 font-medium">
                                  <LuCheck size={12} /> {tx.status}
                                </span>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Pagination Controls */}
                <div className="flex justify-center items-center gap-4 mt-2 px-6 py-4 border-t border-white/5">
                  <button
                    onClick={() => setPage((prev) => Math.max(prev - 1, 1))}
                    disabled={page === 1 || totalPages === 0}
                    className="w-10 h-10 flex items-center justify-center text-white bg-white/5 rounded-full hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition-all border border-white/10 cursor-pointer"
                    title="Previous Page"
                  >
                    <LuChevronLeft size={16} />
                  </button>

                  <div className="px-6 py-2 bg-white/5 border border-white/10 rounded-full flex items-center justify-center gap-2 text-sm font-semibold">
                    <span className="text-white font-semibold">
                      {totalPages === 0 ? 0 : page}
                    </span>
                    <span className="text-gray-500">/</span>
                    <span className="text-gray-400">{totalPages}</span>
                  </div>

                  <button
                    onClick={() =>
                      setPage((prev) => Math.min(prev + 1, totalPages))
                    }
                    disabled={page === totalPages || totalPages === 0}
                    className="w-10 h-10 flex items-center justify-center text-white bg-white/5 rounded-full hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition-all border border-white/10 cursor-pointer"
                    title="Next Page"
                  >
                    <LuChevronRight size={16} />
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
};

export default SaldoPage;
