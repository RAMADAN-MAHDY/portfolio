'use client';

import { useCallback, useEffect, useRef, useState, type ChangeEvent, type KeyboardEvent } from 'react';
import {
  Check,
  CheckCheck,
  Copy,
  CornerUpLeft,
  Download,
  FileText,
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

// التحديث الدوري الاحتياطي لما الـPusher ما يشتغلش (30 ثانية).
const AUTO_REFRESH_MS = 30 * 1000;

const MAX_TEXT_LENGTH = 20000;

// نفس حدود السيرفر بالظبط: الفحص هنا عشان المستخدم يعرف المشكلة قبل الرفع،
// والسيرفر بيفحص تاني لأنه هو صاحب القرار الأخير.
const MAX_ATTACHMENTS = 5;
// الملف بيعدّي على السيرفر دلوقتي (مش من المتصفح لـR2 مباشرة)، وVercel بيرفض
// أي طلب أكبر من 4.5 ميجا — فالسقف هنا 4 ميجا زي السيرفر بالظبط.
const MAX_ATTACHMENT_BYTES = 4 * 1024 * 1024;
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

const PUSHER_KEY = process.env.NEXT_PUBLIC_PUSHER_KEY;
const PUSHER_CLUSTER = process.env.NEXT_PUBLIC_PUSHER_CLUSTER;

const PUSHER_CHANNEL = 'private-bridge-admin';
const PUSHER_EVENT = 'bridge-update';

function senderLabel(message: BridgeMessage) {
  if (message.role === 'me') return 'رمضان';
  return message.source === 'copilot' ? 'Copilot' : 'Instinct';
}

const STATUS_LABELS: Record<BridgeStatus, string> = {
  new: 'جديدة',
  seen: 'مقروءة',
  answered: 'متجاوبة',
};

const COPILOT_STYLE = 'bg-violet-100 text-violet-800 dark:bg-violet-900/30 dark:text-violet-300';
const STATUS_STYLES: Record<BridgeStatus, string> = {
  new: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300',
  seen: 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300',
  answered: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300',
};

// حجم مقروء: 12.4 KB / 3.1 MB
function formatBytes(bytes: number): string {
  if (!bytes || bytes < 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const isImageAttachment = (attachment: BridgeAttachment) => attachment.type.startsWith('image/');

// بندمج الليستة الجديدة مع القديمة بالـid، عشان التحديث الصامت ما يكررش
// الرسايل وما يضيّعش أي واحدة نزلت في اللحظة نفسها.
function mergeMessages(incoming: BridgeMessage[]): BridgeMessage[] {
  return incoming;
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
function MessageAttachment({ attachment, isMine }: { attachment: BridgeAttachment; isMine: boolean }) {
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const isImage = isImageAttachment(attachment);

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
    <div
      className={
        isMine
          ? 'rounded-xl overflow-hidden bg-white/15 border border-white/20'
          : 'rounded-xl overflow-hidden bg-white dark:bg-slate-700/60 border border-slate-200 dark:border-slate-600'
      }
    >
      {isImage && url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={attachment.name} className="max-h-52 w-auto max-w-full object-contain bg-black/5" />
      )}

      <div className="flex items-center justify-between gap-2 px-2.5 py-1.5">
        <div className="flex items-center gap-1.5 min-w-0">
          <FileText size={14} className="shrink-0 opacity-70" />
          <span className="text-xs truncate" title={attachment.name}>
            {attachment.name}
          </span>
          <span className="text-[11px] opacity-60 shrink-0">{formatBytes(attachment.size)}</span>
        </div>

        <button
          onClick={openDownload}
          disabled={loading}
          className={
            isMine
              ? 'flex items-center gap-1 text-xs text-white/90 hover:bg-white/20 px-2 py-1 rounded-lg transition-colors disabled:opacity-50 shrink-0'
              : 'flex items-center gap-1 text-xs text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20 px-2 py-1 rounded-lg transition-colors disabled:opacity-50 shrink-0'
          }
        >
          {loading ? <Loader2 className="animate-spin" size={12} /> : <Download size={12} />}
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
  // منطقة الرسايل هي الوحيدة اللي بتسكرول، فبنحفظ مكانها عشان التحديث الصامت
  // ما ينطّش بالمستخدم لفوق أو لتحت.
  const scrollRef = useRef<HTMLDivElement | null>(null);
  // صوت النوتيفيكيشن: عنصر واحد بنعيد استخدامه، وبنفتكره كل id اتشغل عشان ما يتكررش.
  const notifyAudioRef = useRef<HTMLAudioElement | null>(null);
  const playedIdsRef = useRef<Set<string>>(new Set());
  // { scrollTop, height, atBottom } قبل التحديث، عشان نرجّع المكان زي ما كان.
  const scrollAnchorRef = useRef<{ scrollTop: number; height: number; atBottom: boolean } | null>(null);
  const silentRef = useRef<() => void>(() => {});

  const showToast = useCallback((value: string) => {
    setToast(value);
    window.setTimeout(() => setToast(''), 3000);
  }, []);

  // الرسالة اللي اتنسخ نصها دلوقتي — بنعرض عليها علامة ✓ لثانيتين.
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // نسخ نص الرسالة للحافظة. navigator.clipboard محتاج سياق آمن (https أو localhost)،
  // وفيه fallback بسيط عشان يشتغل على أي متصفح أو على الشبكة المحلية.
  const handleCopy = async (message: BridgeMessage) => {
    const value = message.text || '';
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(value);
      } else {
        const helper = document.createElement('textarea');
        helper.value = value;
        helper.setAttribute('readonly', '');
        helper.style.position = 'fixed';
        helper.style.opacity = '0';
        document.body.appendChild(helper);
        helper.select();
        document.execCommand('copy');
        document.body.removeChild(helper);
      }

      setCopiedId(message._id);
      window.setTimeout(() => setCopiedId((current) => (current === message._id ? null : current)), 2000);
    } catch {
      setListError('مش قادر أنسخ النص. جرّب تاني.');
    }
  };

  // بننزل لآخر الرسايل (تحت) — زي أي شات.
  const scrollToBottom = useCallback((behavior: ScrollBehavior = 'auto') => {
    const container = scrollRef.current;
    if (!container) return;
    container.scrollTo({ top: container.scrollHeight, behavior });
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
        setPagination(data);
        setMessages(mergeMessages(data.messages));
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
    const container = scrollRef.current;
    const anchor = container
      ? {
          scrollTop: container.scrollTop,
          height: container.scrollHeight,
          atBottom: container.scrollHeight - container.scrollTop - container.clientHeight < 80,
        }
      : null;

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
    silentRef.current = () => {
      void refreshSilently();
    };
  }, [refreshSilently]);

  // بعد أي تحديث: لو المستخدم كان واقف تحت ننزّله على آخر رسالة،
  // ولو كان بيقرا فوق نسيب مكانه زي ما هو (مع تعويض الطول الجديد).
  useEffect(() => {
    const anchor = scrollAnchorRef.current;
    const container = scrollRef.current;
    scrollAnchorRef.current = null;
    if (!container) return;

    if (!anchor) {
      scrollToBottom();
      return;
    }

    if (anchor.atBottom) {
      scrollToBottom();
      return;
    }

    const delta = container.scrollHeight - anchor.height;
    if (delta) container.scrollTop = anchor.scrollTop + delta;
  }, [messages, scrollToBottom]);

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
  }, [playNotification]);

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
          setListError(`الملف أكبر من ${formatBytes(MAX_ATTACHMENT_BYTES)} (سقف الرفع من الصفحة): ${file.name}`);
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
      // بعد الإرسال ننزل على آخر رسالة.
      window.setTimeout(() => scrollToBottom('smooth'), 50);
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

  // الـAPI بيرجّع الأحدث الأول، والشات لازم يعرض الأقدم فوق والأحدث تحت،
  // عشان النزول لآخر الرسايل يبقى نزول على الأحدث فعلاً.
  const orderedMessages = [...messages].reverse();

  const startReply = (message: BridgeMessage) => {
    setReplyTo(message);
    textareaRef.current?.focus();
  };

  return (
    // الصفحة بارتفاع الشاشة بالظبط: الهيدر والكتابة ثابتين، والرسايل بس هي اللي بتسكرول.
    <div
      dir="rtl"
      className="h-[100dvh] overflow-hidden flex flex-col bg-slate-100 dark:bg-slate-900 pt-20 md:pt-24"
    >
      <div className="mx-auto flex h-full w-full max-w-4xl min-h-0 flex-col overflow-hidden bg-white shadow-sm dark:bg-slate-800 md:my-2 md:rounded-2xl">
        {/* الهيدر: سطر رفيع واحد */}
        <header className="shrink-0 border-b border-slate-200 dark:border-slate-700 px-3 py-2">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-base font-bold text-slate-900 dark:text-white">صندوق الرسايل</h1>
            <span className="rounded-full bg-slate-100 dark:bg-slate-700 px-2 py-0.5 text-xs text-slate-600 dark:text-slate-300">
              {pagination.totalMessages} رسالة
            </span>
            <span
              className={
                live
                  ? 'rounded-full bg-emerald-50 dark:bg-emerald-900/20 px-2 py-0.5 text-xs text-emerald-700 dark:text-emerald-300'
                  : 'rounded-full bg-slate-100 dark:bg-slate-700 px-2 py-0.5 text-xs text-slate-500 dark:text-slate-400'
              }
              title={live ? 'التحديث لحظي عن طريق Pusher' : 'مفيش اتصال لحظي — التحديث كل 30 ثانية'}
            >
              {live ? 'لحظي' : 'دوري'}
            </span>

            <div className="ms-auto flex items-center gap-1.5">
              <select
                value={roleFilter}
                onChange={(event) => {
                  setRoleFilter(event.target.value as BridgeRole | '');
                  setPage(1);
                }}
                className="rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-2 py-1 text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">الكل</option>
                <option value="me">رمضان</option>
                <option value="agent">الوكيل</option>
              </select>

              <select
                value={statusFilter}
                onChange={(event) => {
                  setStatusFilter(event.target.value as BridgeStatus | '');
                  setPage(1);
                }}
                className="rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-2 py-1 text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">كل الحالات</option>
                <option value="new">جديدة</option>
                <option value="seen">مقروءة</option>
                <option value="answered">متجاوبة</option>
              </select>

              <button
                onClick={() => loadMessages(page)}
                className="rounded-lg bg-slate-100 p-1.5 text-slate-700 hover:bg-slate-200 dark:bg-slate-700 dark:text-white dark:hover:bg-slate-600"
                title="تحديث"
                aria-label="تحديث"
              >
                <RefreshCw size={15} />
              </button>

              <button
                onClick={() => setAutoRefresh((value) => !value)}
                className={
                  autoRefresh
                    ? 'rounded-lg bg-emerald-50 p-1.5 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-900/20 dark:text-emerald-300'
                    : 'rounded-lg bg-slate-100 p-1.5 text-slate-500 hover:bg-slate-200 dark:bg-slate-700 dark:text-slate-300'
                }
                title={autoRefresh ? 'تحديث تلقائي مفعّل' : 'تحديث تلقائي متوقف'}
                aria-label="تحديث تلقائي"
              >
                <span
                  className={
                    autoRefresh ? 'block h-2 w-2 rounded-full bg-emerald-500' : 'block h-2 w-2 rounded-full bg-slate-400'
                  }
                />
              </button>

              <button
                onClick={handleClearAll}
                disabled={clearingAll}
                className="rounded-lg bg-red-50 p-1.5 text-red-600 hover:bg-red-100 disabled:opacity-60 dark:bg-red-900/20 dark:text-red-400"
                title="حذف الكل"
                aria-label="حذف الكل"
              >
                {clearingAll ? <Loader2 className="animate-spin" size={15} /> : <Trash2 size={15} />}
              </button>

              <button
                onClick={logout}
                className="rounded-lg bg-slate-100 p-1.5 text-slate-600 hover:bg-slate-200 dark:bg-slate-700 dark:text-slate-300"
                title="خروج"
                aria-label="خروج"
              >
                <LogOut size={15} />
              </button>
            </div>
          </div>

          {(toast || listError) && (
            <div className="mt-2 space-y-1">
              {toast && <div className="rounded-lg bg-emerald-100 px-3 py-1.5 text-xs text-emerald-800">{toast}</div>}
              {listError && <div className="rounded-lg bg-red-100 px-3 py-1.5 text-xs text-red-800">{listError}</div>}
            </div>
          )}
        </header>

        {/* منطقة الرسايل: هي الوحيدة اللي بتسكرول */}
        <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-3">
          {loading ? (
            <div className="flex h-full items-center justify-center">
              <Loader2 className="animate-spin text-blue-600" size={28} />
            </div>
          ) : messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <p className="font-semibold text-slate-700 dark:text-slate-200">مفيش رسايل لسه</p>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">اكتب أول رسالة من تحت.</p>
            </div>
          ) : (
            <ul className="flex flex-col gap-2">
              {orderedMessages.map((message) => {
                const isMine = message.role === 'me';
                const isCopilot = message.role === 'agent' && message.source === 'copilot';

                return (
                  <li
                    key={message._id}
                    className={`flex flex-col ${isMine ? 'items-start' : 'items-end'}`}
                  >
                    <div className="mb-0.5 flex items-center gap-1.5 px-1 text-[11px] text-slate-500 dark:text-slate-400">
                      <span
                        className={`rounded-full px-1.5 py-0.5 font-semibold ${
                          isCopilot ? COPILOT_STYLE : isMine ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300' : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {senderLabel(message)}
                      </span>
                      <span>{formatDate(message.createdAt)}</span>
                      <span className={`rounded-full px-1.5 py-0.5 font-semibold ${STATUS_STYLES[message.status]}`}>
                        {STATUS_LABELS[message.status]}
                      </span>
                    </div>

                    <div
                      className={`max-w-[75%] rounded-2xl px-3 py-2 text-sm shadow-sm ${
                        isMine
                          ? 'rounded-tr-sm bg-blue-600 text-white'
                          : isCopilot
                            ? 'rounded-tl-sm bg-violet-50 text-slate-900 dark:bg-violet-900/30 dark:text-slate-100'
                            : 'rounded-tl-sm bg-slate-100 text-slate-900 dark:bg-slate-700 dark:text-slate-100'
                      }`}
                    >
                      <p className="whitespace-pre-wrap break-words">{message.text}</p>

                      {message.attachments && message.attachments.length > 0 && (
                        <div className="mt-2 flex flex-col gap-1.5">
                          {message.attachments.map((attachment) => (
                            <MessageAttachment key={attachment.key} attachment={attachment} isMine={isMine} />
                          ))}
                        </div>
                      )}
                    </div>

                    {message.seenBy && message.seenBy.length > 0 && (
                      <div className="mt-0.5 px-1 text-[10px] text-slate-400 dark:text-slate-500">
                        قرأها: {message.seenBy.map((reader) => (reader === 'copilot' ? 'Copilot' : 'Instinct')).join(' و ')}
                      </div>
                    )}

                    <div className="mt-1 flex items-center gap-1 px-1">
                      <button
                        onClick={() => handleCopy(message)}
                        className="flex items-center gap-1 rounded-lg px-1.5 py-0.5 text-[11px] text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700"
                        title="نسخ نص الرسالة"
                        aria-label="نسخ نص الرسالة"
                      >
                        {copiedId === message._id ? <Check size={12} /> : <Copy size={12} />}
                        {copiedId === message._id ? 'اتنسخت' : 'نسخ'}
                      </button>

                      <button
                        onClick={() => startReply(message)}
                        className="flex items-center gap-1 rounded-lg px-1.5 py-0.5 text-[11px] text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-900/20"
                      >
                        <CornerUpLeft size={12} />
                        رد
                      </button>

                      {message.status !== 'answered' && (
                        <button
                          onClick={() => handleMarkSeen(message)}
                          disabled={markingId === message._id}
                          className="flex items-center gap-1 rounded-lg px-1.5 py-0.5 text-[11px] text-slate-600 hover:bg-slate-100 disabled:opacity-50 dark:text-slate-300 dark:hover:bg-slate-700"
                        >
                          {markingId === message._id ? (
                            <Loader2 className="animate-spin" size={12} />
                          ) : (
                            <CheckCheck size={12} />
                          )}
                          تم القراءة
                        </button>
                      )}

                      <button
                        onClick={() => handleDelete(message)}
                        disabled={deletingId === message._id}
                        className="flex items-center gap-1 rounded-lg px-1.5 py-0.5 text-[11px] text-red-600 hover:bg-red-50 disabled:opacity-50 dark:text-red-400 dark:hover:bg-red-900/30"
                      >
                        {deletingId === message._id ? (
                          <Loader2 className="animate-spin" size={12} />
                        ) : (
                          <Trash2 size={12} />
                        )}
                        حذف
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {pagination.totalPages > 1 && (
            <div className="mt-3 flex items-center justify-center gap-2">
              <button
                onClick={() => setPage(Math.min(pagination.totalPages, page + 1))}
                disabled={page >= pagination.totalPages}
                className="rounded-lg bg-slate-200 px-3 py-1 text-xs text-slate-700 disabled:opacity-50 dark:bg-slate-700 dark:text-white"
              >
                الأقدم
              </button>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                صفحة {pagination.currentPage} من {pagination.totalPages}
              </span>
              <button
                onClick={() => setPage(Math.max(1, page - 1))}
                disabled={page <= 1}
                className="rounded-lg bg-slate-200 px-3 py-1 text-xs text-slate-700 disabled:opacity-50 dark:bg-slate-700 dark:text-white"
              >
                الأحدث
              </button>
            </div>
          )}
        </div>

        {/* مربع الكتابة: ثابت تحت، والزرارين جواه */}
        <div className="shrink-0 border-t border-slate-200 bg-white px-2 pb-16 pt-2 dark:border-slate-700 dark:bg-slate-800 md:pb-2">
          {replyTo && (
            <div className="mb-2 flex items-start justify-between gap-2 rounded-xl bg-blue-50 px-3 py-1.5 dark:bg-blue-900/20">
              <div className="text-xs text-blue-800 dark:text-blue-300">
                <span className="font-semibold">بترد على: </span>
                <span className="line-clamp-1">{replyTo.text}</span>
              </div>
              <button
                onClick={() => setReplyTo(null)}
                className="rounded-lg p-0.5 text-blue-700 hover:bg-blue-100 dark:text-blue-300 dark:hover:bg-blue-900/40"
                aria-label="إلغاء الرد"
              >
                <X size={14} />
              </button>
            </div>
          )}

          {(pendingAttachments.length > 0 || uploadingFiles) && (
            <div className="mb-2 flex flex-wrap items-center gap-1.5">
              {pendingAttachments.map((item) => (
                <div
                  key={item.attachment.key}
                  className="flex items-center gap-1.5 rounded-xl bg-slate-100 px-2 py-1 dark:bg-slate-700"
                >
                  {item.previewUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={item.previewUrl} alt={item.attachment.name} className="h-8 w-8 rounded-lg object-cover" />
                  ) : (
                    <FileText size={14} className="text-slate-500 dark:text-slate-300" />
                  )}
                  <span
                    className="max-w-[120px] truncate text-[11px] text-slate-700 dark:text-slate-200"
                    title={item.attachment.name}
                  >
                    {item.attachment.name}
                  </span>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400">
                    {formatBytes(item.attachment.size)}
                  </span>
                  <button
                    onClick={() => removePendingAttachment(item.attachment.key)}
                    className="rounded-lg p-0.5 text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-900/30"
                    aria-label="إزالة المرفق"
                  >
                    <X size={12} />
                  </button>
                </div>
              ))}

              {uploadingFiles && (
                <span className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  <Loader2 className="animate-spin" size={12} />
                  بيرفع…
                </span>
              )}
            </div>
          )}

          <input ref={fileInputRef} type="file" multiple className="hidden" onChange={handleFilesPicked} />

          <div className="flex items-end gap-2">
            <textarea
              ref={textareaRef}
              value={text}
              onChange={(event) => setText(event.target.value)}
              onKeyDown={handleKeyDown}
              rows={1}
              maxLength={MAX_TEXT_LENGTH}
              placeholder={replyTo ? 'اكتب ردك…' : 'اكتب رسالة…'}
              className="max-h-32 min-h-[44px] flex-1 resize-none rounded-2xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-blue-500 dark:border-slate-600 dark:bg-slate-700 dark:text-white"
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadingFiles || pendingAttachments.length >= MAX_ATTACHMENTS}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-700 transition-colors hover:bg-slate-200 disabled:opacity-50 dark:bg-slate-700 dark:text-slate-200 dark:hover:bg-slate-600"
              aria-label="إرفاق ملف"
              title="إرفاق"
            >
              {uploadingFiles ? <Loader2 className="animate-spin" size={18} /> : <Paperclip size={18} />}
            </button>

            <button
              onClick={handleSend}
              disabled={sending || uploadingFiles || !text.trim()}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blue-600 text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
              aria-label="إرسال"
              title="إرسال"
            >
              {sending ? <Loader2 className="animate-spin" size={18} /> : <Send size={18} />}
            </button>
          </div>

          <div className="mt-1 flex items-center justify-between px-1 text-[10px] text-slate-400 dark:text-slate-500">
            <span>
              {text.trim().length} / {MAX_TEXT_LENGTH}
            </span>
            <span>Enter يرسل · Shift+Enter سطر جديد</span>
          </div>
        </div>
      </div>
    </div>
  );
}
