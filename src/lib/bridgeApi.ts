// عميل طلبات صندوق الرسايل (bridge) بين رمضان والوكيل.
// بيعيد استخدام adminFetch و API_ROOT من adminApi عشان هيدر x-admin-password
// والتعامل مع 401 يفضلوا في مكان واحد ومتكرروش هنا.
// ملاحظة مهمة: مسارات /bridge مركّبة على جذر الـAPI (زي /ai و /admin/ai-chat)،
// مش تحت /api زي الكتب والفئات — فبنستخدم API_ROOT من غير أي إضافة.
import { API_ROOT, adminFetch } from './adminApi';

export type BridgeRole = 'me' | 'agent';
// مصدر الرسالة من ناحية الوكيل: Instinct (المساعد الأساسي) أو Copilot (أداة الترمينال).
export type BridgeSource = 'instinct' | 'copilot';
export type BridgeStatus = 'new' | 'seen' | 'answered';

export interface BridgeMessage {
  _id: string;
  role: BridgeRole;
  source?: BridgeSource;
  text: string;
  status: BridgeStatus;
  replyTo: string | null;
  createdAt: string;
  updatedAt?: string;
}

export interface BridgeListResponse {
  message: string;
  messages: BridgeMessage[];
  currentPage: number;
  totalPages: number;
  totalMessages: number;
}

export interface BridgeListParams {
  page?: number;
  limit?: number;
  role?: BridgeRole | '';
  status?: BridgeStatus | '';
}

// الردود بترجع { message } بالعربي، فبنطلّع رسالة السيرفر نفسها لو الطلب فشل
// بدل ما الصفحة تعرض "فشل الطلب" وهي مش عارفة السبب.
async function readJson<T>(response: Response): Promise<T> {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const serverMessage = (data as { message?: string }).message;
    throw new Error(serverMessage || 'فشل الطلب، حاول تاني');
  }
  return data as T;
}

// ليستة الرسايل مرقّمة (page/limit) وبتقبل فلتر الجهة والحالة.
export async function fetchBridgeMessages(params: BridgeListParams = {}): Promise<BridgeListResponse> {
  const query = new URLSearchParams();
  query.set('page', String(params.page ?? 1));
  query.set('limit', String(params.limit ?? 20));
  if (params.role) query.set('role', params.role);
  if (params.status) query.set('status', params.status);

  const response = await adminFetch(`${API_ROOT}/bridge/messages?${query.toString()}`, {
    cache: 'no-store',
  });

  return readJson<BridgeListResponse>(response);
}

// رمضان بيبعت رسالة للوكيل. replyTo اختياري، ولو موجود لازم يكون id رسالة موجودة.
export async function sendBridgeMessage(payload: {
  text: string;
  replyTo?: string | null;
}): Promise<BridgeMessage> {
  const body: { text: string; replyTo?: string } = { text: payload.text };
  if (payload.replyTo) body.replyTo = payload.replyTo;

  const response = await adminFetch(`${API_ROOT}/bridge/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  const data = await readJson<{ message: string; bridgeMessage: BridgeMessage }>(response);
  return data.bridgeMessage;
}

// تعليم رسالة الوكيل إن رمضان شافها.
export async function markBridgeMessageSeen(id: string): Promise<BridgeMessage> {
  const response = await adminFetch(`${API_ROOT}/bridge/messages/${id}/seen`, {
    method: 'POST',
  });

  const data = await readJson<{ message: string; bridgeMessage: BridgeMessage }>(response);
  return data.bridgeMessage;
}

// حذف كل رسايل الجسر. بيرجّع عدد الرسايل اللي اتمسحت.
export async function deleteAllBridgeMessages(): Promise<number> {
  const response = await adminFetch(`${API_ROOT}/bridge/messages`, {
    method: 'DELETE',
  });

  const data = await readJson<{ message: string; deletedCount: number }>(response);
  return data.deletedCount;
}

// حذف رسالة واحدة (تنضيف رسايل تجريبية أو رسالة اتبعتت بالغلط).
export async function deleteBridgeMessage(id: string): Promise<void> {
  const response = await adminFetch(`${API_ROOT}/bridge/messages/${id}`, {
    method: 'DELETE',
  });

  await readJson<{ message: string }>(response);
}
