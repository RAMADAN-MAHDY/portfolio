'use client';

import { createContext, useContext, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowRight, Eye, EyeOff, Loader2, Lock } from 'lucide-react';
import {
  clearAdminPassword,
  getAdminPassword,
  setAdminPassword,
  verifyAdminPassword,
} from '@/lib/adminApi';

type AdminAuthValue = {
  password: string;
  logout: () => void;
};

const AdminAuthContext = createContext<AdminAuthValue>({
  password: '',
  logout: () => {},
});

// أي صفحة تحت /admin تقدر تقرأ الباسورد أو تعمل خروج من هنا
export function useAdminAuth() {
  return useContext(AdminAuthContext);
}

// زرار رجوع ثابت تحت الناف بار: من أي صفحة أدمن للوحة التحكم، ومن اللوحة للموقع
function AdminBackLink() {
  const pathname = usePathname() || '/admin';
  const isDashboard = pathname.replace(/\/+$/, '') === '/admin';
  const href = isDashboard ? '/' : '/admin';
  const label = isDashboard ? 'رجوع للموقع' : 'رجوع';

  return (
    <Link
      href={href}
      aria-label={label}
      className="fixed top-[80px] right-3 sm:right-6 z-[1500] inline-flex items-center gap-2 rounded-full border border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-slate-800/90 px-4 py-2 text-sm font-semibold text-slate-700 dark:text-slate-100 shadow-lg backdrop-blur transition-colors hover:bg-white dark:hover:bg-slate-700"
    >
      <ArrowRight size={18} />
      <span>{label}</span>
    </Link>
  );
}

export default function AdminGate({ children }: { children: ReactNode }) {
  const [password, setPasswordState] = useState('');
  const [status, setStatus] = useState<'checking' | 'locked' | 'unlocked'>('checking');
  const [input, setInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const stored = getAdminPassword();
    if (!stored) {
      setStatus('locked');
      return;
    }

    let cancelled = false;
    verifyAdminPassword(stored).then((result) => {
      if (cancelled) return;
      if (result === 'ok') {
        setPasswordState(stored);
        setStatus('unlocked');
        return;
      }
      clearAdminPassword();
      setStatus('locked');
      if (result === 'error') setError('تعذر الاتصال بالسيرفر، حاول تاني');
    });

    return () => {
      cancelled = true;
    };
  }, []);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = input.trim();
    if (!value || submitting) return;

    setSubmitting(true);
    setError('');
    const result = await verifyAdminPassword(value);

    if (result === 'ok') {
      setAdminPassword(value);
      setPasswordState(value);
      setInput('');
      setStatus('unlocked');
    } else if (result === 'unauthorized') {
      setError('كلمة المرور غير صحيحة');
    } else {
      setError('تعذر الاتصال بالسيرفر، حاول تاني');
    }
    setSubmitting(false);
  };

  const logout = () => {
    clearAdminPassword();
    setPasswordState('');
    setInput('');
    setError('');
    setStatus('locked');
  };

  if (status === 'checking') {
    return (
      <div className="min-h-screen pt-32 px-8 flex items-center justify-center">
        <Loader2 className="animate-spin text-blue-600" size={40} />
      </div>
    );
  }

  if (status === 'locked') {
    return (
      <div dir="rtl" className="min-h-screen pt-32 px-6 pb-16 flex items-center justify-center">
        <div className="w-full max-w-md bg-white dark:bg-slate-800 rounded-3xl p-8 shadow-xl border border-slate-100 dark:border-slate-700">
          <div className="flex flex-col items-center text-center mb-8">
            <div className="w-16 h-16 bg-gradient-to-r from-blue-500 to-indigo-600 rounded-2xl flex items-center justify-center mb-4">
              <Lock className="text-white" size={28} />
            </div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">لوحة التحكم</h1>
            <p className="text-slate-600 dark:text-slate-400 mt-2">أدخل كلمة مرور الأدمن للمتابعة</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="admin-password"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                كلمة المرور
              </label>
              <div className="relative">
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  value={input}
                  onChange={(event) => setInput(event.target.value)}
                  autoComplete="current-password"
                  autoFocus
                  className="w-full px-4 py-3 pl-12 border border-slate-300 dark:border-slate-600 rounded-xl bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-red-100 text-red-800 text-sm">{error}</div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white px-6 py-3 rounded-xl font-semibold transition-colors"
            >
              {submitting ? <Loader2 className="animate-spin" size={18} /> : <Lock size={18} />}
              دخول
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <AdminAuthContext.Provider value={{ password, logout }}>
      <AdminBackLink />
      {children}
    </AdminAuthContext.Provider>
  );
}
