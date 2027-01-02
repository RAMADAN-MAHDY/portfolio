'use client';

import { useCallback, useEffect, useRef, useState, type ChangeEvent, type KeyboardEvent } from 'react';
import {
  CheckCheck,
  CornerUpLeft,
  Download,
  FileText,
  Inbox,
  Loader2,
  LogOut,
  Paperclip,
  RefreshCw,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import Pusher from 'pusher-js';
import { useAdminAuth } from '../AdminGate';
import { API_ROOT, getAdminPassword } from '@/lib/adminApi';
import {
  deleteAllBridgeMessages,
  deleteBridgeMessage,
  fetchBridgeMessages,
  getBridgeAttachmentUrl,
  markBridgeMessageSeen,
  sendBridgeMessage,
  uploadBridgeFile,
  type BridgeAttachment,
  type BridgeListResponse,
  type BridgeMessage,
  type BridgeRole,
  type BridgeStatus,
} from '@/lib/bridgeApi';

const PAGE_SIZE = 20;
// التحديث التلقائي كل 30 ثانية: كفاية للردود، وأقل بكتير من حد السيرفر (60 طلب في الدقيقة).
const AUTO_REFRESH_MS = 30 * 1000;
// نفس حد الـschema في الباك اند، بنتحقق هنا كمان عشان الخطأ يبان قبل ما الطلب يتبعت.
const MAX_TEXT_LENGTH = 20000;

// نفس حدود السيرفر بالظبط: الفحص هنا عشان المستخدم يعرف المشكلة قبل الرفع،
// والسيرفر بيفحص تاني لأنه هو صاحب القرار الأخير.
const MAX_ATTACHMENTS = 5;
const MAX_ATTACHMENT_BYTES = 25 * 1024 * 1024;
const ALLOWED_ATTACHMENT_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'application/pdf',
  'text/plain',
  'text/markdown',
  'text/csv',
  'application/json',
  'application/zip',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
]);

// حجم مقروء: 12.4 KB / 3.1 MB
function formatBytes(bytes: number): string {
  if (!bytes || bytes < 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const isImageAttachment = (attachment: BridgeAttachment) => attachment.type.startsWith('image/');
// بيانات Pusher العامة (مش سر): المفتاح والكلاستر بيتحطوا في متغيرات NEXT_PUBLIC
// وقت البيلد. لو مش موجودين، الصفحة بتشتغل بالتحديث الدوري بس من غير ما تقع.
const PUSHER_KEY = process.env.NEXT_PUBLIC_PUSHER_KEY;
const PUSHER_CLUSTER = process.env.NEXT_PUBLIC_PUSHER_CLUSTER;
// نفس اسم القناة الخاصة في الباك اند (pusher/bridgePusher.js).
const PUSHER_CHANNEL = 'private-bridge-admin';
const PUSHER_EVENT = 'bridge-update';

// اسم المرسل: رسايل رمضان باسمه، ورسايل الوكيل باسم المصدر (Instinct أو Copilot).
function senderLabel(message: BridgeMessage) {
  if (message.role === 'me') return 'رمضان';
  return message.source === 'copilot' ? 'Copilot' : 'Instinct';
}
const STATUS_LABELS: Record<BridgeStatus, string> = {
  new: 'جديدة',
  seen: 'مقروءة',
  answered: 'متجاوبة',
};

// ألوان الشيبس: جهة الرسالة وحالتها، عشان الصف يتقري بسرعة من غير ما تقرا النص.
const ROLE_STYLES: Record<BridgeRole, string> = {
  me: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300',
  agent: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300',
};
// لون مختلف لرسايل Copilot عشان تتفرق عن Instinct بالعين قبل ما تقرا الاسم.
const COPILOT_STYLE = 'bg-violet-100 text-violet-800 dark:bg-violet-900/30 dark:text-violet-300';
const STATUS_STYLES: Record<BridgeStatus, string> = {
  new: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300',
  seen: 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300',
  answered: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300',
};

// دمج الليستة الجديدة مع القديمة بنفس الـid، عشان العناصر اللي مش متغيرة تفضل هي هي
// في الـDOM (مفيش unmount ولا رمشة) والجديد يتضاف في مكانه حسب الترتيب الزمني.
function mergeMessages(incoming: BridgeMessage[]): BridgeMessage[] {
  return [...incoming].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

const emptyPagination: BridgeListResponse = {
  message: '',
  messages: [],
  currentPage: 1,
  totalPages: 1,
  totalMessages: 0,
};

function formatDate(value?: string) {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleString('ar-EG', { dateStyle: 'short', timeStyle: 'short' });
}

// مرفق واحد جوه الرسالة: الصور بتظهر كمعاينة (بعد ما نجيب رابط موقّع)،
// وأي حاجة تانية بتظهر باسمها وحجمها مع زرار تنزيل بيجيب الرابط وقت الضغط.
function MessageAttachment({ attachment }: { attachment: BridgeAttachment }) {
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const isImage = isImageAttachment(attachment);

  // بنجيب الرابط الموقّع مرة واحدة عند الظهور للصور بس، عشان المعاينة تبان
  // من غير ما نضرب السيرفر مع كل رسالة في الليستة.
  useEffect(() => {
    if (!isImage) return;
    let cancelled = false;

    void (async () => {
      try {
        const signed = await getBridgeAttachmentUrl(attachment.key, attachment.name);
        if (!cancelled) setUrl(signed);
      } catch {
        // لو الرابط فشل، بنسيب المكان فاضي والزرار بيعيد المحاولة.
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [attachment.key, attachment.name, isImage]);

  const openDownload = async () => {
    setLoading(true);
    try {
      const signed = url || (await getBridgeAttachmentUrl(attachment.key, attachment.name));
      setUrl(signed);
      window.open(signed, '_blank', 'noopener,noreferrer');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-600 overflow-hidden bg-slate-50 dark:bg-slate-700/40">
      {isImage && url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={url}
          alt={attachment.name}
          className="max-h-64 w-auto max-w-full object-contain bg-white dark:bg-slate-800"
        />
      )}

      <div className="flex items-center justify-between gap-3 px-3 py-2">
        <div className="flex items-center gap-2 min-w-0">
          <FileText size={16} className="shrink-0 text-slate-500 dark:text-slate-400" />
          <span className="text-sm text-slate-700 dark:text-slate-200 truncate" title={attachment.name}>
            {attachment.name}
          </span>
          <span className="text-xs text-slate-500 dark:text-slate-400 shrink-0">
            {formatBytes(attachment.size)}
          </span>
        </div>

        <button
          onClick={openDownload}
          disabled={loading}
          className="flex items-center gap-1 text-sm text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20 px-2 py-1 rounded-lg transition-colors disabled:opacity-50 shrink-0"
        >
          {loading ? <Loader2 className="animate-spin" size={14} /> : <Download size={14} />}
          تنزيل
        </button>
      </div>
    </div>
  );
}

export default function AdminBridgePage() {
  const { logout } = useAdminAuth();

  const [messages, setMessages] = useState<BridgeMessage[]>([]);
  const [pagination, setPagination] = useState<BridgeListResponse>(emptyPagination);
  const [page, setPage] = useState(1);
  const [roleFilter, setRoleFilter] = useState<BridgeRole | ''>('');
  const [statusFilter, setStatusFilter] = useState<BridgeStatus | ''>('');
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState('');
  const [toast, setToast] = useState('');

  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [replyTo, setReplyTo] = useState<BridgeMessage | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [clearingAll, setClearingAll] = useState(false);
  const [markingId, setMarkingId] = useState<string | null>(null);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [live, setLive] = useState(false);

  // المرفقات المختارة قبل الإرسال: بنرفعها على طول ونسيب وصفها هنا،
  // فالإرسال نفسه بيبقى لحظي. previewUrl بتتبني من الملف نفسه للعرض بس.
  const [pendingAttachments, setPendingAttachments] = useState<
    { attachment: BridgeAttachment; previewUrl: string }[]
  >([]);
  const [uploadingFiles, setUploadingFiles] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLUListElement | null>(null);
  // صوت النوتيفيكيشن: عنصر واحد بنعيد استخدامه، وبنفتكره كل id اتشغل عشان ما يتكررش.
  const notifyAudioRef = useRef<HTMLAudioElement | null>(null);
  const playedIdsRef = useRef<Set<string>>(new Set());
  // بنحفظ مكان السكرول وطول الليستة قبل التحديث الصامت عشان نرجّع المكان زي ما كان.
  const scrollAnchorRef = useRef<{ top: number; height: number } | null>(null);
  // آخر نسخة من دالة الجلب، عشان الـinterval ما يشتغلش بنسخة قديمة من الـstate.
  const loadRef = useRef<() => void>(() => {});
  // نسخة الجلب الصامت (من غير سبينر) اللي بيستخدمها الـinterval وأحداث Pusher.
  const silentRef = useRef<() => void>(() => {});

  const showToast = useCallback((value: string) => {
    setToast(value);
    window.setTimeout(() => setToast(''), 3000);
  }, []);

  const loadMessages = useCallback(
    async (targetPage: number) => {
      setLoading(true);
      setListError('');
      try {
        const data = await fetchBridgeMessages({
          page: targetPage,
          limit: PAGE_SIZE,
          role: roleFilter,
          status: statusFilter,
        });
        setMessages(data.messages);
        setPagination(data);
      } catch (error) {
        setListError(error instanceof Error ? error.message : 'فشل تحميل الرسايل');
      } finally {
        setLoading(false);
      }
    },
    [roleFilter, statusFilter]
  );

  // صوت قصير (نص ثانية) لرسالة جديدة. المتصفح بيمنع التشغيل قبل أول تفاعل،
  // فبنعمل "فتح" للصوت على أول كليك أو كيبورد من غير ما نسمع حاجة.
  useEffect(() => {
    const audio = new Audio('/sounds/bridge-notify.mp3');
    audio.preload = 'auto';
    audio.volume = 0.5;
    notifyAudioRef.current = audio;

    let unlocked = false;
    const unlock = () => {
      if (unlocked) return;
      unlocked = true;
      const previousVolume = audio.volume;
      audio.volume = 0;
      audio
        .play()
        .then(() => {
          audio.pause();
          audio.currentTime = 0;
          audio.volume = previousVolume;
        })
        .catch(() => {
          audio.volume = previousVolume;
        });
    };

    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });

    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      audio.pause();
      notifyAudioRef.current = null;
    };
  }, []);

  const playNotification = useCallback(() => {
    // مفيش صوت والتاب مش قدامه، ومفيش صوت لو المتصفح رفض التشغيل.
    if (typeof document !== 'undefined' && document.hidden) return;
    const audio = notifyAudioRef.current;
    if (!audio) return;
    try {
      audio.currentTime = 0;
      void audio.play().catch(() => {});
    } catch {
      // تجاهل: الصوت رفاهية، مش لازم يكسر الصفحة.
    }
  }, []);

  // تحديث صامت: مفيش setLoading، مفيش مسح للّيستة، والفلاتر والصفحة زي ما هي.
  // بيستخدمه حدث Pusher والتحديث الدوري، عشان ما يحصلش "رمشة" كل 30 ثانية.
  const refreshSilently = useCallback(async () => {
    const list = listRef.current;
    const anchor = list ? { top: window.scrollY, height: list.scrollHeight } : null;
    try {
      const data = await fetchBridgeMessages({
        page,
        limit: PAGE_SIZE,
        role: roleFilter,
        status: statusFilter,
      });
      scrollAnchorRef.current = anchor;
      setPagination(data);
      setMessages(mergeMessages(data.messages));
    } catch {
      // صامت عن قصد: التحديث الدوري هيحاول تاني، ومش عايزين بانر خطأ يظهر لوحده.
    }
  }, [page, roleFilter, statusFilter]);

  useEffect(() => {
    loadRef.current = () => {
      void loadMessages(page);
    };
    silentRef.current = () => {
      void refreshSilently();
    };
  }, [loadMessages, page, refreshSilently]);

  // بعد ما الليستة تتغير، بنرجّع مكان السكرول لو المستخدم كان واقف تحت.
  // لو هو في أول الصفحة، سايبين الرسايل الجديدة تظهر فوق عادي.
  useEffect(() => {
    const anchor = scrollAnchorRef.current;
    const list = listRef.current;
    scrollAnchorRef.current = null;
    if (!anchor || !list) return;
    if (anchor.top <= 80) return;
    const delta = list.scrollHeight - anchor.height;
    if (delta) window.scrollBy(0, delta);
  }, [messages]);

  useEffect(() => {
    void loadMessages(page);
  }, [loadMessages, page]);

  // التحديث التلقائي: بيتوقف لما التاب يكون مخفي (document.hidden) ويرجع يحدّث
  // أول ما ترجع للتاب، عشان ما نضربش السيرفر من غير داعي وإحنا مش بنبص.
  useEffect(() => {
    if (!autoRefresh) return;

    const intervalId = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      silentRef.current();
    }, AUTO_REFRESH_MS);

    const onVisibilityChange = () => {
      if (typeof document !== 'undefined' && !document.hidden) silentRef.current();
    };

    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [autoRefresh]);

  // الاشتراك اللحظي: Pusher بيسأل الـauth endpoint اللي بيحميه باسورد الأدمن،
  // وأي حدث bridge-update بيعيد جلب الليستة على طول. التحديث كل 30 ثانية بيفضل شغال
  // كخطة احتياطية لو الاتصال فصل أو المتغيرات مش مضبوطة.
  useEffect(() => {
    if (!PUSHER_KEY || !PUSHER_CLUSTER) return;

    const client = new Pusher(PUSHER_KEY, {
      cluster: PUSHER_CLUSTER,
      forceTLS: true,
      channelAuthorization: {
        endpoint: `${API_ROOT}/bridge/pusher/auth`,
        transport: 'ajax',
        headers: { 'x-admin-password': getAdminPassword() },
      },
    });

    const channel = client.subscribe(PUSHER_CHANNEL);
    channel.bind('pusher:subscription_succeeded', () => setLive(true));
    channel.bind('pusher:subscription_error', () => setLive(false));
    channel.bind(PUSHER_EVENT, (payload?: { type?: string; role?: string; id?: string }) => {
      // ممنوع إعادة تحميل كاملة هنا: تحديث صامت بس، عشان الصفحة ما ترمشش.
      silentRef.current();

      if (!payload || payload.type !== 'created') return;
      // مفيش صوت لرسايل رمضان نفسه.
      if (payload.role === 'me') return;
      if (payload.id) {
        if (playedIdsRef.current.has(payload.id)) return;
        playedIdsRef.current.add(payload.id);
      }
      playNotification();
    });

    return () => {
      channel.unbind_all();
      client.unsubscribe(PUSHER_CHANNEL);
      client.disconnect();
      setLive(false);
    };
  }, []);

  // Enter لوحده = إرسال، Shift+Enter = سطر جديد.
  // على الموبايل (كيبورد لمسي) الإرسال يفضل بالزرار والـEnter ينزل سطر عادي.
  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== 'Enter' || event.shiftKey) return;
    if (typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches) return;

    event.preventDefault();
    if (!text.trim() || sending) return;
    void handleSend();
  };

  // اختيار ملفات للإرفاق: بنفحص النوع والحجم هنا الأول، وبعدها بنرفع على R2
  // برابط موقّع (مش عن طريق السيرفر) عشان الحجم الكبير يعدّي.
  const handleFilesPicked = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []);
    // بنفضّي الحقل عشان اختيار نفس الملف تاني يشتغل عادي.
    event.target.value = '';
    if (!files.length) return;

    const room = MAX_ATTACHMENTS - pendingAttachments.length;
    if (room <= 0) {
      setListError(`أقصى عدد مرفقات في الرسالة الواحدة ${MAX_ATTACHMENTS}.`);
      return;
    }

    const accepted = files.slice(0, room);
    if (files.length > room) {
      setListError(`الحد ${MAX_ATTACHMENTS} مرفقات — هيرفع أول ${room} بس.`);
    } else {
      setListError('');
    }

    setUploadingFiles(true);
    try {
      for (const file of accepted) {
        if (!ALLOWED_ATTACHMENT_TYPES.has(file.type)) {
          setListError(`نوع الملف غير مسموح: ${file.name}`);
          continue;
        }
        if (file.size > MAX_ATTACHMENT_BYTES) {
          setListError(`الملف أكبر من ${formatBytes(MAX_ATTACHMENT_BYTES)}: ${file.name}`);
          continue;
        }

        const attachment = await uploadBridgeFile(file);
        const previewUrl = file.type.startsWith('image/') ? URL.createObjectURL(file) : '';
        setPendingAttachments((current) => [...current, { attachment, previewUrl }]);
      }
    } catch (error) {
      setListError(error instanceof Error ? error.message : 'فشل رفع الملف');
    } finally {
      setUploadingFiles(false);
    }
  };

  const removePendingAttachment = (key: string) => {
    setPendingAttachments((current) => {
      const target = current.find((item) => item.attachment.key === key);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return current.filter((item) => item.attachment.key !== key);
    });
  };

  const handleSend = async () => {
    const value = text.trim();
    if (!value || sending) return;

    if (value.length > MAX_TEXT_LENGTH) {
      setListError(`النص أطول من الحد المسموح (${MAX_TEXT_LENGTH} حرف).`);
      return;
    }

    setSending(true);
    setListError('');
    try {
      await sendBridgeMessage({
        text: value,
        replyTo: replyTo?._id || null,
        attachments: pendingAttachments.map((item) => item.attachment),
      });
      setText('');
      setReplyTo(null);
      // بنفضّي المرفقات وبنحرّر روابط المعاينة من الذاكرة.
      setPendingAttachments((current) => {
        current.forEach((item) => {
          if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
        });
        return [];
      });
      showToast('تم إرسال الرسالة');
      // بنرجع لأول صفحة لأن الأحدث هو اللي بيظهر فوق.
      if (page === 1) {
        await loadMessages(1);
      } else {
        setPage(1);
      }
    } catch (error) {
      setListError(error instanceof Error ? error.message : 'فشل إرسال الرسالة');
    } finally {
      setSending(false);
    }
  };

  const handleMarkSeen = async (message: BridgeMessage) => {
    setMarkingId(message._id);
    setListError('');
    try {
      const updated = await markBridgeMessageSeen(message._id);
      setMessages((current) =>
        current.map((item) => (item._id === updated._id ? { ...item, status: updated.status } : item))
      );
      showToast('تم تعليم الرسالة كمقروءة');
    } catch (error) {
      setListError(error instanceof Error ? error.message : 'فشل تعليم الرسالة كمقروءة');
    } finally {
      setMarkingId(null);
    }
  };

  const handleDelete = async (message: BridgeMessage) => {
    if (!window.confirm('متأكد إنك عايز تحذف الرسالة دي؟')) return;

    setDeletingId(message._id);
    setListError('');
    try {
      await deleteBridgeMessage(message._id);
      if (replyTo?._id === message._id) setReplyTo(null);
      showToast('تم حذف الرسالة');
      // لو الصفحة فضيت بعد الحذف نرجع صفحة لورا بدل ما نعرض صفحة فاضية.
      if (messages.length === 1 && page > 1) {
        setPage(page - 1);
      } else {
        await loadMessages(page);
      }
    } catch (error) {
      setListError(error instanceof Error ? error.message : 'فشل حذف الرسالة');
    } finally {
      setDeletingId(null);
    }
  };

  // حذف كل الرسايل: تأكيد أول، وبعد الحذف الليستة بتفضى في مكانها من غير reload.
  const handleClearAll = async () => {
    if (!window.confirm('هتحذف كل رسايل الجسر نهائيًا. متأكد؟')) return;

    setClearingAll(true);
    setListError('');
    try {
      const deleted = await deleteAllBridgeMessages();
      setMessages([]);
      setReplyTo(null);
      setPagination({ ...emptyPagination });
      setPage(1);
      showToast(deleted > 0 ? `تم حذف كل الرسايل (${deleted})` : 'مفيش رسايل تتحذف');
    } catch (error) {
      setListError(error instanceof Error ? error.message : 'فشل حذف الرسايل');
    } finally {
      setClearingAll(false);
    }
  };

  const startReply = (message: BridgeMessage) => {
    setReplyTo(message);
    textareaRef.current?.focus();
  };

  return (
    <div dir="rtl" className="min-h-screen pt-32 px-4 md:px-8 pb-16">
      <div className="max-w-5xl mx-auto">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-gradient-to-r from-blue-500 to-indigo-600 rounded-2xl flex items-center justify-center">
              <Inbox className="text-white" size={24} />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-slate-900 dark:text-white">صندوق الرسايل</h1>
              <p className="text-slate-600 dark:text-slate-400">
                الرسايل بينك وبين الوكيل ({pagination.totalMessages} رسالة)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={
                live
                  ? 'flex items-center gap-2 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-300 px-3 py-2 rounded-xl text-sm'
                  : 'flex items-center gap-2 bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400 px-3 py-2 rounded-xl text-sm'
              }
              title={live ? 'التحديث لحظي عن طريق Pusher' : 'مفيش اتصال لحظي — التحديث كل 30 ثانية'}
            >
              <span className={live ? 'w-2 h-2 rounded-full bg-emerald-500' : 'w-2 h-2 rounded-full bg-slate-400'} />
              {live ? 'لحظي' : 'دوري'}
            </span>
            <button
              onClick={() => loadMessages(page)}
              className="flex items-center gap-2 bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-white px-4 py-2 rounded-xl transition-colors"
            >
              <RefreshCw size={16} />
              تحديث
            </button>
            <button
              onClick={handleClearAll}
              disabled={clearingAll}
              className="flex items-center gap-2 bg-red-50 hover:bg-red-100 dark:bg-red-900/20 dark:hover:bg-red-900/40 text-red-600 dark:text-red-400 px-4 py-2 rounded-xl transition-colors disabled:opacity-60"
            >
              {clearingAll ? <Loader2 className="animate-spin" size={16} /> : <Trash2 size={16} />}
              حذف الكل
            </button>
            <button
              onClick={() => setAutoRefresh((value) => !value)}
              className={
                autoRefresh
                  ? 'flex items-center gap-2 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-900/20 dark:hover:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 px-4 py-2 rounded-xl transition-colors'
                  : 'flex items-center gap-2 bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-600 dark:text-slate-300 px-4 py-2 rounded-xl transition-colors'
              }
            >
              <span
                className={
                  autoRefresh ? 'w-2 h-2 rounded-full bg-emerald-500' : 'w-2 h-2 rounded-full bg-slate-400'
                }
              />
              تحديث تلقائي
            </button>
            <button
              onClick={logout}
              className="flex items-center gap-2 bg-red-50 hover:bg-red-100 dark:bg-red-900/20 dark:hover:bg-red-900/40 text-red-600 dark:text-red-400 px-4 py-2 rounded-xl transition-colors"
            >
              <LogOut size={16} />
              خروج
            </button>
          </div>
        </div>

        {toast && <div className="mb-6 p-4 rounded-xl bg-emerald-100 text-emerald-800">{toast}</div>}

        {listError && <div className="mb-6 p-4 rounded-xl bg-red-100 text-red-800">{listError}</div>}

        {/* صندوق الكتابة: بيبعت رسالة جديدة، أو رد على الرسالة المختارة */}
        <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-lg p-5 mb-6">
          {replyTo && (
            <div className="mb-3 flex items-start justify-between gap-3 rounded-xl bg-blue-50 dark:bg-blue-900/20 px-4 py-3">
              <div className="text-sm text-blue-800 dark:text-blue-300">
                <span className="font-semibold">بترد على رسالة: </span>
                <span className="line-clamp-2">{replyTo.text}</span>
              </div>
              <button
                onClick={() => setReplyTo(null)}
                className="p-1 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/40 rounded-lg transition-colors"
                aria-label="إلغاء الرد"
              >
                <X size={16} />
              </button>
            </div>
          )}

          <textarea
            ref={textareaRef}
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={handleKeyDown}
            rows={4}
            maxLength={MAX_TEXT_LENGTH}
            placeholder={replyTo ? 'اكتب ردك على الرسالة دي…' : 'اكتب رسالة للوكيل…'}
            className="w-full px-4 py-3 border border-slate-300 dark:border-slate-600 rounded-xl bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none resize-y"
          />

          {/* المرفقات المختارة قبل الإرسال: معاينة سريعة وإمكانية الإزالة */}
          {(pendingAttachments.length > 0 || uploadingFiles) && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {pendingAttachments.map((item) => (
                <div
                  key={item.attachment.key}
                  className="flex items-center gap-2 bg-slate-100 dark:bg-slate-700 rounded-xl px-2 py-1.5"
                >
                  {item.previewUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.previewUrl}
                      alt={item.attachment.name}
                      className="w-9 h-9 rounded-lg object-cover"
                    />
                  ) : (
                    <FileText size={16} className="text-slate-500 dark:text-slate-300" />
                  )}
                  <span
                    className="text-xs text-slate-700 dark:text-slate-200 max-w-[160px] truncate"
                    title={item.attachment.name}
                  >
                    {item.attachment.name}
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    {formatBytes(item.attachment.size)}
                  </span>
                  <button
                    onClick={() => removePendingAttachment(item.attachment.key)}
                    className="p-1 rounded-lg text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/30"
                    aria-label="إزالة المرفق"
                  >
                    <X size={14} />
                  </button>
                </div>
              ))}

              {uploadingFiles && (
                <span className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <Loader2 className="animate-spin" size={14} />
                  بيرفع…
                </span>
              )}
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            multiple
            className="hidden"
            onChange={handleFilesPicked}
          />

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingFiles || pendingAttachments.length >= MAX_ATTACHMENTS}
                className="flex items-center gap-1.5 text-sm text-slate-700 dark:text-slate-200 bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 px-3 py-2 rounded-xl transition-colors disabled:opacity-50"
              >
                {uploadingFiles ? <Loader2 className="animate-spin" size={16} /> : <Paperclip size={16} />}
                إرفاق
              </button>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {text.trim().length} / {MAX_TEXT_LENGTH} حرف
              </span>
            </div>
            <button
              onClick={handleSend}
              disabled={sending || uploadingFiles || !text.trim()}
              className="flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white px-6 py-3 rounded-xl font-semibold transition-colors"
            >
              {sending ? <Loader2 className="animate-spin" size={18} /> : <Send size={18} />}
              إرسال
            </button>
          </div>
        </div>

        {/* الفلاتر */}
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <select
            value={roleFilter}
            onChange={(event) => {
              setRoleFilter(event.target.value as BridgeRole | '');
              setPage(1);
            }}
            className="px-4 py-2 border border-slate-300 dark:border-slate-600 rounded-xl bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none"
          >
            <option value="">كل الجهات</option>
            <option value="me">رمضان</option>
            <option value="agent">الوكيل</option>
          </select>

          <select
            value={statusFilter}
            onChange={(event) => {
              setStatusFilter(event.target.value as BridgeStatus | '');
              setPage(1);
            }}
            className="px-4 py-2 border border-slate-300 dark:border-slate-600 rounded-xl bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none"
          >
            <option value="">كل الحالات</option>
            <option value="new">جديدة</option>
            <option value="seen">مقروءة</option>
            <option value="answered">متجاوبة</option>
          </select>
        </div>

        {/* الليستة */}
        <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-700 font-semibold text-slate-900 dark:text-white">
            الرسايل
          </div>

          {loading ? (
            <div className="py-16 flex items-center justify-center">
              <Loader2 className="animate-spin text-blue-600" size={32} />
            </div>
          ) : messages.length === 0 ? (
            <div className="py-16 px-6 text-center">
              <div className="w-16 h-16 mx-auto mb-4 bg-slate-100 dark:bg-slate-700 rounded-2xl flex items-center justify-center">
                <Inbox className="text-slate-400 dark:text-slate-500" size={28} />
              </div>
              <p className="text-slate-700 dark:text-slate-200 font-semibold">مفيش رسايل لسه</p>
              <p className="text-slate-500 dark:text-slate-400 text-sm mt-2">
                اكتب أول رسالة من الصندوق اللي فوق وهتظهر هنا هي وردود الوكيل.
              </p>
            </div>
          ) : (
            <ul ref={listRef} className="divide-y divide-slate-100 dark:divide-slate-700">
              {messages.map((message) => (
                <li
                  key={message._id}
                  className="px-4 py-4 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors"
                >
                  <div className="flex flex-wrap items-center gap-2 mb-2">
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                        message.role === 'agent' && message.source === 'copilot'
                          ? COPILOT_STYLE
                          : ROLE_STYLES[message.role]
                      }`}
                    >
                      {senderLabel(message)}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-semibold ${STATUS_STYLES[message.status]}`}
                    >
                      {STATUS_LABELS[message.status]}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {formatDate(message.createdAt)}
                    </span>
                  </div>

                  <p className="text-slate-800 dark:text-slate-100 whitespace-pre-wrap break-words">
                    {message.text}
                  </p>

                  {message.attachments && message.attachments.length > 0 && (
                    <div className="mt-3 flex flex-col gap-2 sm:max-w-md">
                      {message.attachments.map((attachment) => (
                        <MessageAttachment key={attachment.key} attachment={attachment} />
                      ))}
                    </div>
                  )}

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => startReply(message)}
                      className="flex items-center gap-1 text-sm text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20 px-3 py-1.5 rounded-lg transition-colors"
                    >
                      <CornerUpLeft size={15} />
                      رد
                    </button>

                    {message.status !== 'answered' && (
                      <button
                        onClick={() => handleMarkSeen(message)}
                        disabled={markingId === message._id}
                        className="flex items-center gap-1 text-sm text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 px-3 py-1.5 rounded-lg transition-colors disabled:opacity-50"
                      >
                        {markingId === message._id ? (
                          <Loader2 className="animate-spin" size={15} />
                        ) : (
                          <CheckCheck size={15} />
                        )}
                        تم القراءة
                      </button>
                    )}

                    <button
                      onClick={() => handleDelete(message)}
                      disabled={deletingId === message._id}
                      className="flex items-center gap-1 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/30 px-3 py-1.5 rounded-lg transition-colors disabled:opacity-50"
                    >
                      {deletingId === message._id ? (
                        <Loader2 className="animate-spin" size={15} />
                      ) : (
                        <Trash2 size={15} />
                      )}
                      حذف
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100 dark:border-slate-700">
              <button
                onClick={() => setPage(Math.max(1, page - 1))}
                disabled={page <= 1}
                className="px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-white transition-colors disabled:opacity-50"
              >
                السابق
              </button>
              <span className="text-sm text-slate-600 dark:text-slate-400">
                صفحة {pagination.currentPage} من {pagination.totalPages}
              </span>
              <button
                onClick={() => setPage(Math.min(pagination.totalPages, page + 1))}
                disabled={page >= pagination.totalPages}
                className="px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-white transition-colors disabled:opacity-50"
              >
                التالي
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
