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

export interface BridgeAttachment {
  key: string;
  name: string;
  size: number;
  type: string;
}

export interface BridgeMessage {
  _id: string;
  role: BridgeRole;
  source?: BridgeSource;
  text: string;
  status: BridgeStatus;
  replyTo: string | null;
  attachments?: BridgeAttachment[];
  // مين قرأ الرسالة: instinct و/أو copilot
  seenBy?: BridgeSource[];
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
// المرفقات (لو فيه) بتيجي بعد ما ترفع على R2 وترجع { key, name, size, type }.
export async function sendBridgeMessage(payload: {
  text: string;
  replyTo?: string | null;
  attachments?: BridgeAttachment[];
}): Promise<BridgeMessage> {
  const body: { text: string; replyTo?: string; attachments?: BridgeAttachment[] } = { text: payload.text };
  if (payload.replyTo) body.replyTo = payload.replyTo;
  if (payload.attachments && payload.attachments.length) body.attachments = payload.attachments;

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

// ---------------------------------------------------------------------------
// المرفقات: الملف بيروح من المتصفح للسيرفر (multipart) والسيرفر بيرفعه على R2.
// ده بديل الرفع المباشر برابط موقّع: الرفع المباشر كان محتاج قاعدة CORS على
// الباكِت، وضبطها محتاج صلاحية إدارية على R2 مش موجودة. الثمن إن الملف بقى
// بيعدّي على الـfunction، فسقفه 4 ميجا (Vercel بيرفض أي طلب أكبر من 4.5).
// ---------------------------------------------------------------------------

// نفس الرقم اللي في middleware/bridgeUpload.js — أي تغيير لازم يكون في الاتنين.
export const MAX_SERVER_UPLOAD_BYTES = 4 * 1024 * 1024;

// بيرفع الملف فعليًا على R2 ويرجّع الوصف اللي بيتخزن مع الرسالة.
export async function uploadBridgeFile(file: File): Promise<BridgeAttachment> {
  const form = new FormData();
  form.append('file', file);

  // من غير Content-Type بإيدينا: المتصفح بيحط الـboundary بنفسه، ولو حطينا
  // الهيدر بنفسنا الطلب بيوصل مشوّه والسيرفر مش بيلاقي الملف.
  const response = await adminFetch(`${API_ROOT}/bridge/attachments/upload`, {
    method: 'POST',
    body: form,
  });

  const data = await readJson<{ message: string; attachment: BridgeAttachment }>(response);
  return data.attachment;
}

// رابط تنزيل موقّع مؤقت للمرفق.
export async function getBridgeAttachmentUrl(key: string, name?: string): Promise<string> {
  const query = new URLSearchParams({ key });
  if (name) query.set('name', name);

  const response = await adminFetch(`${API_ROOT}/bridge/attachments/admin-url?${query.toString()}`, {
    cache: 'no-store',
  });

  const data = await readJson<{ url: string }>(response);
  return data.url;
}
