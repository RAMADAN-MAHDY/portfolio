'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bot,
  ChevronLeft,
  ChevronRight,
  Loader2,
  LogOut,
  MessageSquare,
  RefreshCw,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { API_ROOT, adminFetch } from '@/lib/adminApi';
import { useAdminAuth } from '../AdminGate';

interface AiSession {
  _id: string;
  title?: string;
  userId?: string | null;
  summary?: string;
  isArchived?: boolean;
  lastMessageAt?: string;
  createdAt?: string;
}

interface AiMessage {
  _id: string;
  role: 'user' | 'model';
  content: string;
  timestamp?: string;
  audioUrl?: string | null;
}

interface Pagination {
  total: number;
  page: number;
  limit: number;
  pages: number;
}

const PAGE_SIZE = 10;

function formatDate(value?: string) {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleString('ar-EG', {
    dateStyle: 'short',
    timeStyle: 'short',
  });
}

export default function AdminAiChatPage() {
  const { logout } = useAdminAuth();

  const [sessions, setSessions] = useState<AiSession[]>([]);
  const [pagination, setPagination] = useState<Pagination>({ total: 0, page: 1, limit: PAGE_SIZE, pages: 1 });
  const [page, setPage] = useState(1);
  const [loadingSessions, setLoadingSessions] = useState(true);
  const [listError, setListError] = useState('');

  const [activeSession, setActiveSession] = useState<AiSession | null>(null);
  const [messages, setMessages] = useState<AiMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [messagesError, setMessagesError] = useState('');

  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [navBottom, setNavBottom] = useState(0);
  const messagesContainerRef = useRef<HTMLDivElement | null>(null);

  const loadSessions = useCallback(async (targetPage: number) => {
    setLoadingSessions(true);
    setListError('');
    try {
      const response = await adminFetch(
        `${API_ROOT}/admin/ai-chat/sessions?page=${targetPage}&limit=${PAGE_SIZE}`,
        { cache: 'no-store' }
      );
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.message || 'فشل تحميل الجلسات');
      }
      setSessions(data?.data?.sessions || []);
      setPagination(
        data?.data?.pagination || { total: 0, page: targetPage, limit: PAGE_SIZE, pages: 1 }
      );
    } catch (error) {
      setSessions([]);
      setListError(error instanceof Error ? error.message : 'فشل تحميل الجلسات');
    } finally {
      setLoadingSessions(false);
    }
  }, []);

  useEffect(() => {
    loadSessions(page);
  }, [loadSessions, page]);

  const closeSession = useCallback(() => {
    setActiveSession(null);
    setMessages([]);
    setMessagesError('');
    setLoadingMessages(false);
  }, []);

  // أول ما الرسايل تتحمل، ننزل على آخر رسالة جوه النافذة بس
  useEffect(() => {
    const container = messagesContainerRef.current;
    if (!container) return;
    container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
  }, [messages, loadingMessages, activeSession]);

  // نقيس ارتفاع الناف بار عشان النافذة تبدأ من تحته والناف بار يفضل ظاهر
  useEffect(() => {
    if (!activeSession) return;

    const measure = () => {
      const nav = document.querySelector('nav');
      const bottom = nav ? Math.round(nav.getBoundingClientRect().bottom) : 0;
      setNavBottom(bottom > 0 ? bottom : 72);
    };

    measure();
    const timer = window.setTimeout(measure, 400);
    window.addEventListener('resize', measure);
    window.addEventListener('orientationchange', measure);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('resize', measure);
      window.removeEventListener('orientationchange', measure);
    };
  }, [activeSession]);

  // قفل سكرول الصفحة + الإغلاق بمفتاح Esc طول ما النافذة مفتوحة
  useEffect(() => {
    if (!activeSession) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeSession();
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [activeSession, closeSession]);

  const openSession = async (session: AiSession) => {
    setActiveSession(session);
    setMessages([]);
    setMessagesError('');
    setLoadingMessages(true);
    try {
      const response = await adminFetch(
        `${API_ROOT}/admin/ai-chat/sessions/${session._id}/messages`,
        { cache: 'no-store' }
      );
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.message || 'فشل تحميل الرسائل');
      }
      setActiveSession(data?.data?.session || session);
      setMessages(data?.data?.messages || []);
    } catch (error) {
      setMessagesError(error instanceof Error ? error.message : 'فشل تحميل الرسائل');
    } finally {
      setLoadingMessages(false);
    }
  };

  const deleteSession = async (session: AiSession) => {
    const confirmed = window.confirm(
      `هل أنت متأكد من حذف المحادثة "${session.title || 'بدون عنوان'}" وكل رسائلها؟ الحذف نهائي.`
    );
    if (!confirmed) return;

    setDeletingId(session._id);
    try {
      const response = await adminFetch(`${API_ROOT}/admin/ai-chat/sessions/${session._id}`, {
        method: 'DELETE',
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(data?.message || 'فشل حذف المحادثة');
      }

      if (activeSession?._id === session._id) {
        closeSession();
      }

      if (sessions.length === 1 && page > 1) {
        setPage(page - 1);
      } else {
        loadSessions(page);
      }
    } catch (error) {
      setListError(error instanceof Error ? error.message : 'فشل حذف المحادثة');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div dir="rtl" className="min-h-screen pt-32 px-4 md:px-8 pb-16">
      <div className="max-w-5xl mx-auto">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-gradient-to-r from-emerald-500 to-teal-600 rounded-2xl flex items-center justify-center">
              <MessageSquare className="text-white" size={24} />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-slate-900 dark:text-white">رسايل الـAI</h1>
              <p className="text-slate-600 dark:text-slate-400">
                كل محادثات المساعد الذكي مع الزوار ({pagination.total} محادثة)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => loadSessions(page)}
              className="flex items-center gap-2 bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-white px-4 py-2 rounded-xl transition-colors"
            >
              <RefreshCw size={16} />
              تحديث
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

        {listError && (
          <div className="mb-6 p-4 rounded-xl bg-red-100 text-red-800">{listError}</div>
        )}

        {/* قائمة الجلسات */}
        <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-700 font-semibold text-slate-900 dark:text-white">
            الجلسات
          </div>

          {loadingSessions ? (
            <div className="py-16 flex items-center justify-center">
              <Loader2 className="animate-spin text-blue-600" size={32} />
            </div>
          ) : sessions.length === 0 ? (
            <div className="py-16 text-center text-slate-500 dark:text-slate-400">
              لا توجد محادثات بعد
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-700">
              {sessions.map((session) => (
                <li key={session._id} className="flex items-center gap-2 px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors">
                  <button onClick={() => openSession(session)} className="flex-1 text-right">
                    <div className="font-semibold text-slate-900 dark:text-white truncate">
                      {session.title || 'بدون عنوان'}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      {formatDate(session.lastMessageAt || session.createdAt)}
                    </div>
                    {session.userId && (
                      <div className="text-xs text-slate-400 dark:text-slate-500 mt-1 truncate" dir="ltr">
                        {session.userId}
                      </div>
                    )}
                  </button>
                  <button
                    onClick={() => deleteSession(session)}
                    disabled={deletingId === session._id}
                    className="p-2 text-red-600 hover:bg-red-100 dark:hover:bg-red-900/30 rounded-lg transition-colors disabled:opacity-50"
                    aria-label="حذف المحادثة"
                  >
                    {deletingId === session._id ? (
                      <Loader2 className="animate-spin" size={16} />
                    ) : (
                      <Trash2 size={16} />
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}

          {pagination.pages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100 dark:border-slate-700">
              <button
                onClick={() => setPage(Math.max(1, page - 1))}
                disabled={page === 1}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-white disabled:opacity-50"
              >
                <ChevronRight size={16} />
                السابق
              </button>
              <span className="text-sm text-slate-600 dark:text-slate-300">
                {page} من {pagination.pages}
              </span>
              <button
                onClick={() => setPage(Math.min(pagination.pages, page + 1))}
                disabled={page === pagination.pages}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-white disabled:opacity-50"
              >
                التالي
                <ChevronLeft size={16} />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* نافذة المحادثة */}
      {activeSession && (
        <div
          className="fixed inset-x-0 bottom-0 z-[1900] flex items-end sm:items-center justify-center px-0 sm:px-6 pb-0 sm:pb-6"
          style={{ top: navBottom }}
        >
          <div
            className="absolute inset-0 bg-slate-900/70 backdrop-blur-sm"
            onClick={closeSession}
            aria-hidden="true"
          />

          <div
            role="dialog"
            aria-modal="true"
            aria-label={activeSession.title || 'محادثة'}
            className="relative z-10 w-full sm:w-[78%] sm:max-w-4xl h-full max-h-full bg-white dark:bg-slate-800 rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="sticky top-0 z-20 flex-shrink-0 flex items-start justify-between gap-3 px-4 sm:px-5 py-3 sm:py-4 border-b border-slate-100 dark:border-slate-700 bg-white dark:bg-slate-800">
              <div className="min-w-0">
                <div className="font-semibold text-slate-900 dark:text-white truncate">
                  {activeSession.title || 'بدون عنوان'}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {messages.length} رسالة · {formatDate(activeSession.lastMessageAt)}
                </div>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <button
                  onClick={() => deleteSession(activeSession)}
                  disabled={deletingId === activeSession._id}
                  className="flex items-center gap-1 px-3 py-2 text-red-600 hover:bg-red-100 dark:hover:bg-red-900/30 rounded-xl transition-colors disabled:opacity-50"
                >
                  {deletingId === activeSession._id ? (
                    <Loader2 className="animate-spin" size={16} />
                  ) : (
                    <Trash2 size={16} />
                  )}
                  <span className="text-sm">حذف</span>
                </button>
                <button
                  onClick={closeSession}
                  className="flex items-center justify-center w-11 h-11 sm:w-10 sm:h-10 flex-shrink-0 rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-700 dark:text-slate-200 dark:hover:bg-slate-600 transition-colors"
                  aria-label="إغلاق"
                >
                  <X size={22} />
                </button>
              </div>
            </div>

            <div ref={messagesContainerRef} className="flex-1 overflow-y-auto p-5 space-y-4">
              {loadingMessages ? (
                <div className="py-16 flex items-center justify-center">
                  <Loader2 className="animate-spin text-blue-600" size={32} />
                </div>
              ) : messagesError ? (
                <div className="p-4 rounded-xl bg-red-100 text-red-800">{messagesError}</div>
              ) : messages.length === 0 ? (
                <div className="py-16 text-center text-slate-500 dark:text-slate-400">
                  لا توجد رسائل في هذه المحادثة
                </div>
              ) : (
                messages.map((message) => {
                  const isUser = message.role === 'user';
                  return (
                    <div
                      key={message._id}
                      className={`flex gap-3 ${isUser ? 'justify-start' : 'justify-end'}`}
                    >
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${
                          isUser
                            ? 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                            : 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        {isUser ? <User size={18} /> : <Bot size={18} />}
                      </div>
                      <div
                        className={`max-w-[75%] rounded-2xl px-4 py-3 ${
                          isUser
                            ? 'bg-slate-100 dark:bg-slate-700 text-slate-900 dark:text-white'
                            : 'bg-emerald-50 dark:bg-emerald-900/20 text-slate-900 dark:text-white'
                        }`}
                      >
                        <div className="whitespace-pre-wrap break-words text-sm leading-relaxed">
                          {message.content}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-2">
                          {formatDate(message.timestamp)}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
