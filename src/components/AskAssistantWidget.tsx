import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  MessageSquareText,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { useApp, type EnrichedStore } from '../context/AppContext';
import { formatTodayHoursSummary } from '../lib/hours';
import { buildImportantContextForAI } from '../data/importantPlaces';
import { EASE_OUT_EXPO } from './MotionPrimitives';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  matchedStoreIds?: string[];
}

const STARTER_QUESTIONS = [
  'Hozir qaysi dorixonalar ochiq?',
  'Ishonch do‘koni qayerda joylashgan?',
  'G‘uzor shifoxonasi va IIB raqamlari',
  'Eng yaxshi restoran va choyxonalar',
];

export function AskAssistantWidget() {
  const { stores, navigate } = useApp();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Assalomu alaykum! G‘uzor tumanidagi do‘konlar, dorixonalar, banklar, ish vaqtlari yoki favqulodda raqamlar haqida istagan savolingizni bering.',
    },
  ]);

  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      window.setTimeout(() => inputRef.current?.focus(), 140);
    }
  }, [open]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading]);

  const sendQuestion = async (rawText: string) => {
    const question = rawText.trim();
    if (!question || loading) return;

    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: question,
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setError(null);
    setLoading(true);

    try {
      const payloadStores = stores.map((s) => ({
        id: s.id,
        name: s.name,
        categoryName: s.categoryName,
        address: s.address,
        phone: s.phone,
        description: s.description,
        services: s.services || [],
        statusLabel: s.computedStatus.label,
        hoursSummary: formatTodayHoursSummary(s, s.openingHours),
        distanceKm: s.distanceKm,
      }));

      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 28_000);
      let res: Response;
      try {
        res = await fetch('/api/ask', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            question,
            history: nextHistory
              .filter((m) => m.id !== 'welcome')
              .slice(-4)
              .map((m) => ({ role: m.role, text: m.text })),
            stores: payloadStores,
            importantContext: buildImportantContextForAI(stores),
          }),
        });
      } finally {
        window.clearTimeout(timeoutId);
      }

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Savolga javob olishda xatolik yuz berdi.');
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          text:
            typeof data.answer === 'string' && data.answer.trim()
              ? data.answer.trim()
              : 'Kechirasiz, javobni shakllantirib bo‘lmadi.',
          matchedStoreIds: Array.isArray(data.matchedStoreIds)
            ? data.matchedStoreIds
            : [],
        },
      ]);
    } catch (err: unknown) {
      const msg =
        err instanceof Error && err.name === 'AbortError'
          ? 'Javob kutish vaqti tugadi. Iltimos, qayta urinib ko‘ring.'
          : err instanceof Error
            ? err.message
            : 'AI yordamchi bilan bog‘lanib bo‘lmadi.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const resetChat = () => {
    setError(null);
    setMessages([
      {
        id: 'welcome',
        role: 'assistant',
        text: 'Assalomu alaykum! G‘uzor tumanidagi do‘konlar, dorixonalar, banklar, ish vaqtlari yoki favqulodda raqamlar haqida istagan savolingizni bering.',
      },
    ]);
  };

  return (
    <>
      {/* Floating blue "Savol bering" button with soft halo */}
      <AnimatePresence>
        {!open && (
          <motion.div
            initial={{ scale: 0.8, opacity: 0, y: 16 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.8, opacity: 0, y: 12 }}
            transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
            className="fixed bottom-16 md:bottom-6 right-5 z-40"
          >
            <span
              aria-hidden="true"
              className="absolute inset-0 rounded-full bg-blue-500/40 animate-assistant-ring pointer-events-none"
            />
            <motion.button
              type="button"
              whileHover={{ scale: 1.04, y: -2 }}
              whileTap={{ scale: 0.96 }}
              onClick={() => setOpen(true)}
              aria-label="Savol bering"
              className="btn-sheen relative inline-flex items-center gap-2 px-5 py-3 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-bold shadow-xl shadow-blue-600/35 cursor-pointer"
            >
              <MessageSquareText className="w-4 h-4 shrink-0" />
              Savol bering
            </motion.button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Spring-animated Chat Panel */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.94 }}
            transition={{ type: 'spring', stiffness: 360, damping: 30 }}
            role="dialog"
            aria-label="GUZOR MAP yordamchisi — Savol bering"
            className="fixed bottom-4 right-4 left-4 sm:left-auto sm:w-[410px] h-[545px] max-h-[82vh] z-50 flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl shadow-slate-900/25 overflow-hidden origin-bottom-right"
          >
            {/* Header */}
            <div className="px-4 py-3.5 bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] text-white flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                  <MessageSquareText className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold leading-tight truncate">
                    Savol bering
                  </h3>
                  <p className="text-[11px] text-blue-100 truncate">
                    GUZOR MAP — Tezkor yordamchi
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={resetChat}
                  title="Suhbatni tozalash"
                  className="p-2 rounded-lg hover:bg-white/15 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  title="Yopish"
                  className="p-2 rounded-lg hover:bg-white/15 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Messages */}
            <div
              ref={scrollRef}
              className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/80 dark:bg-slate-950/60"
            >
              {messages.map((msg) => {
                const linkedStores: EnrichedStore[] = (msg.matchedStoreIds || [])
                  .map((id) => stores.find((s) => s.id === id))
                  .filter((s): s is EnrichedStore => Boolean(s));

                return (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, y: 10, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ duration: 0.24, ease: EASE_OUT_EXPO }}
                    className={`flex flex-col ${
                      msg.role === 'user' ? 'items-end' : 'items-start'
                    }`}
                  >
                    <div
                      className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-line shadow-sm ${
                        msg.role === 'user'
                          ? 'bg-[#2563EB] text-white rounded-br-sm'
                          : 'bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-slate-800 dark:text-slate-100 rounded-bl-sm'
                      }`}
                    >
                      {msg.text}
                    </div>

                    {linkedStores.length > 0 && (
                      <div className="mt-2 flex flex-col gap-1.5 w-full max-w-[90%]">
                        {linkedStores.map((st) => (
                          <motion.button
                            key={st.id}
                            whileHover={{ x: 2 }}
                            type="button"
                            onClick={() => {
                              setOpen(false);
                              navigate(`/store/${st.id}`);
                            }}
                            className="text-left px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-[#2563EB] dark:hover:border-blue-500 transition-colors flex items-center justify-between gap-2 cursor-pointer"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                {st.name}
                              </p>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                {st.computedStatus.label} · {st.address}
                              </p>
                            </div>
                            <ArrowRight className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
                          </motion.button>
                        ))}
                      </div>
                    )}
                  </motion.div>
                );
              })}

              {messages.length === 1 && !loading && (
                <div className="pt-1 flex flex-wrap gap-1.5">
                  {STARTER_QUESTIONS.map((q) => (
                    <motion.button
                      key={q}
                      type="button"
                      whileHover={{ y: -1 }}
                      whileTap={{ scale: 0.97 }}
                      onClick={() => void sendQuestion(q)}
                      className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-[#2563EB] text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                    >
                      {q}
                    </motion.button>
                  ))}
                </div>
              )}

              {loading && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-500 dark:text-slate-400"
                >
                  <span className="flex items-center gap-1" aria-hidden="true">
                    {[0, 0.16, 0.32].map((d, i) => (
                      <motion.span
                        key={i}
                        className="w-1.5 h-1.5 rounded-full bg-[#2563EB]"
                        animate={{ opacity: [0.35, 1, 0.35], y: [0, -3, 0] }}
                        transition={{
                          duration: 0.9,
                          repeat: Infinity,
                          delay: d,
                          ease: 'easeInOut',
                        }}
                      />
                    ))}
                  </span>
                  Javob tayyorlanmoqda...
                </motion.div>
              )}

              {error && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300"
                >
                  {error}
                </motion.div>
              )}
            </div>

            {/* Input Bar */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendQuestion(input);
              }}
              className="p-3 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2 shrink-0"
            >
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Savolingizni yozing..."
                maxLength={500}
                className="flex-1 min-h-[42px] px-3.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2563EB] transition-shadow"
              />
              <motion.button
                type="submit"
                whileTap={{ scale: 0.92 }}
                disabled={loading || !input.trim()}
                aria-label="Yuborish"
                className="min-h-[42px] min-w-[42px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <Send className="w-4 h-4" />
              </motion.button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
