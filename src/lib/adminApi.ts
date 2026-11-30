// عميل الطلبات الخاص بلوحة الأدمن: بيضيف هيدر x-admin-password لكل طلب.
// الباسورد بيتخزن في sessionStorage بس (مش في الكود ولا في متغيرات NEXT_PUBLIC).

export const API_ROOT = (
  process.env.NEXT_PUBLIC_URL || 'https://portfolio-api-production-452b.up.railway.app'
).replace(/\/+$/, '');

export const ADMIN_PASSWORD_KEY = 'admin_password';

export function getAdminPassword(): string {
  if (typeof window === 'undefined') return '';
  try {
    return window.sessionStorage.getItem(ADMIN_PASSWORD_KEY) || '';
  } catch {
    return '';
  }
}

export function setAdminPassword(password: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(ADMIN_PASSWORD_KEY, password);
  } catch {
    // sessionStorage ممكن يكون مقفول في بعض المتصفحات
  }
}

export function clearAdminPassword(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(ADMIN_PASSWORD_KEY);
  } catch {
    // تجاهل
  }
}

export async function adminFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers || {});
  const password = getAdminPassword();
  if (password) headers.set('x-admin-password', password);

  const response = await fetch(url, { ...init, headers });

  // لو الباسورد بقى غلط (اتغير من السيرفر) نرجع لصفحة الدخول
  if (response.status === 401 && typeof window !== 'undefined') {
    clearAdminPassword();
    window.location.reload();
  }

  return response;
}

export type AdminVerifyResult = 'ok' | 'unauthorized' | 'error';

// بنتأكد من الباسورد بنداء محمي على السيرفر قبل ما نفتح اللوحة.
export async function verifyAdminPassword(password: string): Promise<AdminVerifyResult> {
  try {
    const response = await fetch(`${API_ROOT}/admin/ai-chat/sessions?page=1&limit=1`, {
      method: 'GET',
      headers: { 'x-admin-password': password },
      cache: 'no-store',
    });
    if (response.ok) return 'ok';
    if (response.status === 401) return 'unauthorized';
    return 'error';
  } catch {
    return 'error';
  }
}
