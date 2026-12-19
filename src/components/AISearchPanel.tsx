import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Loader2, Search, Send, Sparkles, X } from 'lucide-react';
import { useApp, type EnrichedStore } from '../context/AppContext';
import { formatTodayHoursSummary } from '../lib/hours';
import { StoreCard } from './StoreCard';
import { EASE_OUT_EXPO, SpotlightCard } from './MotionPrimitives';

const EXAMPLE_QUERIES = [
  'Ishonch do‘konini topib ber',
  'Hozir ochiq dorixonalarni ko‘rsat',
  'G‘uzordagi supermarket va bozorlarni top',
  'G‘uzordagi banklarni ko‘rsat',
];

interface AIResponse {
  summary: string;
  matchedStoreIds: string[];
  reasoning: string;
}

export function AISearchPanel() {
  const { stores } = useApp();
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AIResponse | null>(null);

  const runSearch = async (textToSearch: string) => {
    const trimmed = textToSearch.trim();
    if (!trimmed) return;
    setQuery(trimmed);
    setLoading(true);
    setError(null);

    try {
      const payloadStores = stores.map((s) => ({
        id: s.id,
        name: s.name,
        categoryName: s.categoryName,
        address: s.address,
        phone: s.phone,
        description: s.description,
        services: s.services,
        statusLabel: s.computedStatus.label,
        hoursSummary: formatTodayHoursSummary(s, s.openingHours),
        lat: s.lat,
        lng: s.lng,
        distanceKm: s.distanceKm,
      }));

      const res = await fetch('/api/ai-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: trimmed,
          stores: payloadStores,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'AI qidiruvda xatolik yuz berdi.');
      }
      setResult(data as AIResponse);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'AI xizmati bilan bog‘lanib bo‘lmadi.',
      );
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  const matchedStores: EnrichedStore[] = result
    ? result.matchedStoreIds
        .map((id) => stores.find((s) => s.id === id))
        .filter((s): s is EnrichedStore => Boolean(s))
    : [];

  return (
    <SpotlightCard className="bg-white dark:bg-[#0E1626] border border-slate-200/90 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-sm shadow-slate-900/[0.03]">
      <section id="ai-smart-search" className="relative z-10 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-emerald-600 shrink-0" />
              AI Aqlli Qidiruv
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Oddiy o‘zbek tilida so‘rang — tizim faqat bazadagi tasdiqlangan do‘konlar orasidan mos natijalarni topadi.
            </p>
          </div>
          {result && (
            <button
              type="button"
              onClick={() => {
                setResult(null);
                setError(null);
                setQuery('');
              }}
              className="self-start inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
              Natijani tozalash
            </button>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void runSearch(query);
          }}
          className="flex flex-col sm:flex-row gap-3"
        >
          <div className="relative flex-1">
            <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Masalan: Hozir ochiq dorixonalarni ko‘rsat..."
              className="w-full min-h-[50px] pl-11 pr-4 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600 transition-shadow"
            />
          </div>
          <motion.button
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.97 }}
            type="submit"
            disabled={loading || !query.trim()}
            className="btn-sheen min-h-[50px] px-6 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-sm shadow-emerald-600/20"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Qidirilmoqda...
              </>
            ) : (
              <>
                <Send className="w-4 h-4" />
                AI bilan topish
              </>
            )}
          </motion.button>
        </form>

        {/* Clickable Uzbek sample prompts */}
        <div className="flex flex-wrap gap-2">
          {EXAMPLE_QUERIES.map((example) => (
            <motion.button
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.97 }}
              key={example}
              type="button"
              onClick={() => void runSearch(example)}
              className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200/80 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
            >
              {example}
            </motion.button>
          ))}
        </div>

        <AnimatePresence mode="wait">
          {error && (
            <motion.div
              key="ai-error"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: EASE_OUT_EXPO }}
              className="p-4 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-sm text-red-700 dark:text-red-300"
            >
              {error}
            </motion.div>
          )}

          {result && (
            <motion.div
              key="ai-result"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.34, ease: EASE_OUT_EXPO }}
              className="pt-5 border-t border-slate-100 dark:border-slate-800 space-y-5"
            >
              <div className="p-4 rounded-2xl bg-emerald-50/75 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-900/60 space-y-1.5">
                <p className="text-sm font-medium text-slate-900 dark:text-white leading-relaxed">
                  {result.summary}
                </p>
                {result.reasoning && (
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    {result.reasoning}
                  </p>
                )}
              </div>

              {matchedStores.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {matchedStores.map((store, idx) => (
                    <motion.div
                      key={store.id}
                      initial={{ opacity: 0, y: 14 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.36, delay: idx * 0.05, ease: EASE_OUT_EXPO }}
                      className="h-full"
                    >
                      <StoreCard store={store} />
                    </motion.div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Ushbu so‘rov bo‘yicha tasdiqlangan do‘konlar topilmadi.
                </p>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </section>
    </SpotlightCard>
  );
}
