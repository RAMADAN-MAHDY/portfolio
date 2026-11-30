import type { ReactNode } from 'react';
import AdminGate from './AdminGate';

export const metadata = {
  title: 'لوحة التحكم | Ramadan Mahdy',
  robots: { index: false, follow: false },
};

// كل راوت تحت /admin بيمر من البوابة: مفيش باسورد = مفيش وصول للصفحات
export default function AdminLayout({ children }: { children: ReactNode }) {
  return <AdminGate>{children}</AdminGate>;
}
