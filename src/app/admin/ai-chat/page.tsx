'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Bot,
  ChevronLeft,
  ChevronRight,
  Loader2,
  LogOut,
  MessageSquare,
  RefreshCw,
  Trash2,
  User,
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
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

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

  // أول ما جلسة تتفتح، ننزل على آخر رسالة من غير ما المستخدم يعمل سكرول
  useEffect(() => {
    if (loadingMessages || !activeSession) return;
    const target = messagesEndRef.current;
    if (target) target.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, loadingMessages, activeSession]);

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
        setActiveSession(null);
        setMessages([]);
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
      <div className="max-w-7xl mx-auto">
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

        <div className="grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-6 items-stretch lg:h-[calc(100vh-13rem)]">
          {/* قائمة الجلسات */}
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-lg overflow-hidden flex flex-col max-h-[45vh] lg:max-h-none lg:h-full">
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
              <ul className="divide-y divide-slate-100 dark:divide-slate-700 flex-1 overflow-y-auto">
                {sessions.map((session) => (
                  <li
                    key={session._id}
                    className={`flex items-start gap-2 px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors ${
                      activeSession?._id === session._id ? 'bg-blue-50 dark:bg-blue-900/20' : ''
                    }`}
                  >
                    <button
                      onClick={() => openSession(session)}
                      className="flex-1 text-right"
                    >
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

          {/* الرسائل */}
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-lg overflow-hidden flex flex-col h-[60vh] lg:h-full">
            {!activeSession ? (
              <div className="flex-1 flex flex-col items-center justify-center text-slate-500 dark:text-slate-400 gap-3 p-6 text-center">
                <MessageSquare size={40} />
                اختر محادثة من القائمة لعرض رسائلها
              </div>
            ) : (
              <>
                <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between gap-3">
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white">
                      {activeSession.title || 'بدون عنوان'}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      {messages.length} رسالة · {formatDate(activeSession.lastMessageAt)}
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      setActiveSession(null);
                      setMessages([]);
                    }}
                    className="flex items-center gap-1 text-sm text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    <ArrowRight size={16} />
                    إغلاق
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto p-5 space-y-4">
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
                  <div ref={messagesEndRef} />
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
