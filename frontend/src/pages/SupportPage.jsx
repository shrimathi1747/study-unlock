import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Send,
  Headphones,
  Check,
  CheckCheck,
  Loader2,
  Phone,
  User,
  MessageCircle,
} from 'lucide-react';
import { useSession } from '../context/SessionContext';
import { useToast } from '../components/ToastProvider';
import { isFirebaseConfigured } from '../firebase/config';
import { randomHex64 } from '../lib/crypto';
import {
  sendUserSupportMessage,
  subscribeSupportMessages,
  subscribeSupportThread,
} from '../firebase/services';

const THREAD_STORAGE_KEY = 'study_unlock_support_thread_id_v1';

function getOrCreateThreadId() {
  try {
    const existing = window.localStorage.getItem(THREAD_STORAGE_KEY);
    if (existing && /^[a-f0-9]{64}$/.test(existing)) {
      return existing;
    }
    const created = randomHex64();
    window.localStorage.setItem(THREAD_STORAGE_KEY, created);
    return created;
  } catch {
    return randomHex64();
  }
}

function formatTime(ts) {
  if (!ts) return '';
  try {
    const date = ts.toDate ? ts.toDate() : new Date(ts);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export function SupportPage() {
  const { session } = useSession();
  const toast = useToast();

  const [threadId] = useState(() => getOrCreateThreadId());
  const [thread, setThread] = useState(null);
  const [messages, setMessages] = useState([]);
  const [userName, setUserName] = useState('');
  const [phone, setPhone] = useState(session.phone || '');
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => {
    if (session.phone && !phone) {
      setPhone(session.phone);
    }
  }, [session.phone, phone]);

  useEffect(() => {
    const unsubThread = subscribeSupportThread(threadId, (t) => {
      setThread(t);
      if (t?.userName && !userName) setUserName(t.userName);
      if (t?.phone && !phone) setPhone(t.phone);
    });
    const unsubMessages = subscribeSupportMessages(threadId, (msgs) => {
      setMessages(msgs);
    });
    return () => {
      unsubThread();
      unsubMessages();
    };
  }, [threadId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSend = async (e) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    if (!isFirebaseConfigured) {
      toast.error('Firebase is not configured yet.');
      return;
    }

    setSending(true);
    try {
      await sendUserSupportMessage({
        threadId,
        phone,
        userName,
        text: trimmed,
      });
      setText('');
    } catch (err) {
      toast.error(err.message || 'Could not send message. Please try again.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-2 sm:px-5 py-3 sm:py-5">
      <div className="flex flex-col h-[calc(100vh-120px)] min-h-[500px] max-h-[760px] rounded-3xl overflow-hidden bg-[#efeae2] border border-slate-200 shadow-xl">
        {/* WhatsApp-style Header */}
        <div className="flex items-center justify-between gap-3 bg-gradient-to-r from-emerald-700 to-teal-700 px-4 py-3 text-white shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              to="/"
              className="rounded-full p-1.5 hover:bg-white/15 transition-colors shrink-0"
              aria-label="Back to home"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/20">
              <Headphones className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-sm sm:text-base font-extrabold leading-tight truncate">
                Study Unlock Support
              </h2>
              <p className="text-[11px] text-emerald-100 truncate">
                {thread?.status === 'resolved'
                  ? 'Marked resolved • Send a message to reopen'
                  : 'Send your query — replies appear right here'}
              </p>
            </div>
          </div>
        </div>

        {/* Compact Optional Details Strip (only shown before first message or editable) */}
        <div className="grid grid-cols-2 gap-2 bg-white/95 border-b border-slate-200 px-3 py-2 shrink-0">
          <div className="relative">
            <User className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Your Name (optional)"
              maxLength={60}
              value={userName}
              onChange={(e) => setUserName(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-2.5 py-1.5 text-xs focus:border-emerald-500 focus:bg-white focus:outline-none"
            />
          </div>
          <div className="relative">
            <Phone className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="tel"
              inputMode="numeric"
              maxLength={10}
              placeholder="Mobile No. (optional)"
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-2.5 py-1.5 text-xs tabular-nums focus:border-emerald-500 focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        {/* Messages Area (WhatsApp Bubbles) */}
        <div className="flex-1 overflow-y-auto px-3 sm:px-4 py-4 space-y-2.5">
          {messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center px-6">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-white/85 text-emerald-600 shadow-sm mb-3">
                <MessageCircle className="w-7 h-7" />
              </div>
              <p className="rounded-2xl bg-[#fff8dc] border border-amber-200/70 px-4 py-3 text-xs sm:text-sm text-slate-700 max-w-sm shadow-xs">
                Hi! Have a doubt about study materials, exam links, or unlocking? Type your message below — our admin will see it and reply right here.
              </p>
            </div>
          ) : (
            messages.map((msg, idx) => {
              const isUser = msg.sender === 'user';
              // Show blue double tick ONLY after admin has replied after this message
              // or opened/marked the thread as read (unreadByAdmin === false).
              // Right after sending, show a single grey tick (sent, not yet read).
              const hasLaterAdminReply =
                isUser &&
                messages.slice(idx + 1).some((m) => m.sender === 'admin');
              const isSeenByAdmin =
                isUser && (hasLaterAdminReply || thread?.unreadByAdmin === false);

              return (
                <div
                  key={msg.id}
                  className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[82%] sm:max-w-[75%] rounded-2xl px-3.5 py-2 shadow-xs ${
                      isUser
                        ? 'bg-[#d9fdd3] text-slate-900 rounded-tr-xs'
                        : 'bg-white text-slate-900 rounded-tl-xs border border-slate-200/60'
                    }`}
                  >
                    {!isUser && (
                      <p className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700 mb-0.5">
                        Admin
                      </p>
                    )}
                    <p className="text-sm whitespace-pre-wrap break-words leading-snug">
                      {msg.text}
                    </p>
                    <div
                      className={`mt-1 flex items-center gap-1 text-[10px] text-slate-500 ${
                        isUser ? 'justify-end' : 'justify-start'
                      }`}
                    >
                      <span>{formatTime(msg.createdAt)}</span>
                      {isUser &&
                        (isSeenByAdmin ? (
                          <CheckCheck
                            className="w-3.5 h-3.5 text-sky-500"
                            aria-label="Seen by admin"
                          />
                        ) : (
                          <Check
                            className="w-3.5 h-3.5 text-slate-400"
                            aria-label="Sent"
                          />
                        ))}
                    </div>
                  </div>
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>

        {/* Bottom Message Composer */}
        <form
          onSubmit={handleSend}
          className="flex items-end gap-2 bg-[#f0f2f5] px-3 py-2.5 border-t border-slate-200 shrink-0"
        >
          <textarea
            rows={1}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend(e);
              }
            }}
            placeholder="Type your query message..."
            maxLength={1500}
            className="flex-1 resize-none rounded-2xl bg-white border border-slate-200 px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none max-h-28"
          />
          <button
            type="submit"
            disabled={sending || !text.trim()}
            aria-label="Send message"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white shadow-md hover:bg-emerald-700 disabled:opacity-50 active:scale-95 transition-all cursor-pointer"
          >
            {sending ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
          </button>
        </form>
      </div>
    </div>
  );
}
