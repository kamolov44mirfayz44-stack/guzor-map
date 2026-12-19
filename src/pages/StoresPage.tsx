import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Loader2, LocateFixed, PlusCircle, Search, Sparkles, Store as StoreIcon, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { StoreCard } from '../components/StoreCard';
import { extractSmartSearchTokens, normalizeUzbekText } from '../data/guzorCatalog';
import { formatTodayHoursSummary } from '../lib/hours';

export function StoresPage() {
  const {
    stores,
    categories,
    loadingData,
    navigate,
    currentPath,
    userLocation,
    requestUserLocation,
    locating,
  } = useApp();

  const urlParams = new URLSearchParams(window.location.search);
  const initialQuery = urlParams.get('q') || '';
  const initialStatus = (urlParams.get('status') as 'all' | 'open' | 'closed' | 'unknown') || 'all';
  const initialCat = urlParams.get('cat') || 'all';

  const [searchTerm, setSearchTerm] = useState(initialQuery);
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'closed' | 'unknown'>(initialStatus);
  const [categoryFilter, setCategoryFilter] = useState<string>(initialCat);
  const [sortBy, setSortBy] = useState<'default' | 'name' | 'nearest'>('default');

  const [aiLoading, setAiLoading] = useState(false);
  const [aiSummary, setAiSummary] = useState<string | null>(null);
  const [aiMatchedIds, setAiMatchedIds] = useState<string[] | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(currentPath.split('?')[1] || '');
    const qParam = params.get('q');
    const stParam = params.get('status') as 'all' | 'open' | 'closed' | 'unknown' | null;
    const catParam = params.get('cat');
    if (qParam !== null) setSearchTerm(qParam);
    if (stParam) setStatusFilter(stParam);
    if (catParam) setCategoryFilter(catParam);
  }, [currentPath]);

  const handleRunAiSearch = async () => {
    const q = searchTerm.trim();
    if (!q || aiLoading) return;
    setAiLoading(true);
    setAiError(null);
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
        statusCode: s.computedStatus.code,
        hoursSummary: formatTodayHoursSummary(s, s.openingHours),
        distanceKm: s.distanceKm,
      }));
      const res = await fetch('/api/ai-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: q, stores: payloadStores }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'AI xizmati javob bermadi');
      setAiSummary(data.summary || '');
      setAiMatchedIds(Array.isArray(data.matchedStoreIds) ? data.matchedStoreIds : []);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Xatolik yuz berdi';
      setAiError(msg);
    } finally {
      setAiLoading(false);
    }
  };

  const clearAiMode = () => {
    setAiMatchedIds(null);
    setAiSummary(null);
    setAiError(null);
  };

  const filtered = useMemo(() => {
    const { tokens, wantsOpen, wantsNearest } = extractSmartSearchTokens(searchTerm);
    const normalizedRaw = normalizeUzbekText(searchTerm);

    const list = stores.filter((s) => {
      if (aiMatchedIds !== null) {
        return aiMatchedIds.includes(s.id);
      }
      if (categoryFilter !== 'all' && s.categoryId !== categoryFilter) return false;
      if (statusFilter !== 'all' && s.computedStatus.code !== statusFilter) return false;
      if (statusFilter === 'all' && wantsOpen && s.computedStatus.code !== 'open') return false;

      if (normalizedRaw) {
        const hay = normalizeUzbekText(
          `${s.name} ${s.address} ${s.categoryName} ${s.description} ${(s.services || []).join(' ')}`,
        );
        if (tokens.length > 0) {
          const allTokensMatch = tokens.every((tok) => hay.includes(tok));
          if (!allTokensMatch) return false;
        } else if (!wantsOpen && !wantsNearest) {
          if (!hay.includes(normalizedRaw)) return false;
        }
      }
      return true;
    });

    if (sortBy === 'name') {
      return [...list].sort((a, b) => a.name.localeCompare(b.name, 'uz'));
    }
    if ((sortBy === 'nearest' || wantsNearest) && userLocation) {
      return [...list].sort((a, b) => (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999));
    }
    return list;
  }, [stores, searchTerm, statusFilter, categoryFilter, sortBy, userLocation, aiMatchedIds]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6 pb-20">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Do‘konlar katalogi
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            G‘uzor tumanidagi tasdiqlangan do‘konlar va xizmat ko‘rsatish nuqtalari ({filtered.length} ta)
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/add-store')}
          className="self-start inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer"
        >
          <PlusCircle className="w-4 h-4" />
          Do‘kon qo‘shish
        </button>
      </div>

      {/* Filter Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 flex gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  if (aiMatchedIds !== null) clearAiMode();
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && searchTerm.trim()) {
                    void handleRunAiSearch();
                  }
                }}
                placeholder="Masalan: Ishonch, ochiq dorixona, kafe..."
                className="w-full min-h-[42px] pl-10 pr-8 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchTerm('');
                    clearAiMode();
                  }}
                  title="Tozalash"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => void handleRunAiSearch()}
              disabled={aiLoading || !searchTerm.trim()}
              title="Savolni AI orqali tushunib qidirish"
              className="min-h-[42px] px-3.5 rounded-xl bg-[#0F172A] hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              {aiLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4 text-emerald-400 dark:text-white" />
              )}
              <span className="hidden sm:inline">AI qidiruv</span>
            </button>
          </div>

          <div className="md:col-span-4">
            <select
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                clearAiMode();
              }}
              className="w-full min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-800 dark:text-slate-200"
            >
              <option value="all">Barcha kategoriyalar</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3 flex gap-2">
            <select
              value={sortBy}
              onChange={(e) => {
                const v = e.target.value as 'default' | 'name' | 'nearest';
                if (v === 'nearest' && !userLocation) {
                  requestUserLocation();
                }
                setSortBy(v);
              }}
              className="flex-1 min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-800 dark:text-slate-200"
            >
              <option value="default">Standart tartib</option>
              <option value="name">Nomi bo‘yicha (A–Z)</option>
              <option value="nearest">Eng yaqin joylar</option>
            </select>
            <button
              type="button"
              onClick={requestUserLocation}
              disabled={locating}
              title="Mening joylashuvim"
              className="min-h-[42px] min-w-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer"
            >
              <LocateFixed className={`w-4 h-4 ${userLocation ? 'text-emerald-600' : 'text-slate-500'}`} />
            </button>
          </div>
        </div>

        {/* Status Segmented Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl w-fit">
            {(
              [
                { id: 'all', label: 'Barchasi' },
                { id: 'open', label: 'Hozir ochiq' },
                { id: 'closed', label: 'Yopiq' },
                { id: 'unknown', label: "Ish vaqti ma'lum emas" },
              ] as const
            ).map((tab) => {
              const active = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setStatusFilter(tab.id);
                    clearAiMode();
                  }}
                  className={`relative px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'text-slate-900 dark:text-white'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="stores-status-tab"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-lg bg-white dark:bg-slate-900 shadow-sm"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {aiSummary && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 flex items-start justify-between gap-3 text-xs sm:text-sm text-emerald-900 dark:text-emerald-200"
          >
            <div className="flex items-start gap-2">
              <Sparkles className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <p>{aiSummary}</p>
            </div>
            <button
              type="button"
              onClick={clearAiMode}
              className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline shrink-0 cursor-pointer"
            >
              Bekor qilish
            </button>
          </motion.div>
        )}
        {aiError && (
          <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300">
            {aiError}
          </div>
        )}
      </div>

      {/* Results Grid */}
      {loadingData ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div
              key={i}
              className="h-80 rounded-2xl bg-slate-200/70 dark:bg-slate-800/70 animate-pulse"
            />
          ))}
        </div>
      ) : filtered.length > 0 ? (
        <motion.div layout className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((store, idx) => (
            <motion.div
              key={store.id}
              layout
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.34, delay: Math.min(idx * 0.035, 0.28), ease: [0.16, 1, 0.3, 1] }}
              className="h-full"
            >
              <StoreCard store={store} />
            </motion.div>
          ))}
        </motion.div>
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center space-y-3">
          <StoreIcon className="w-10 h-10 mx-auto text-slate-400" />
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            Do‘konlar topilmadi
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            {stores.length === 0
              ? 'Hozircha ma’lumotlar bazasida tasdiqlangan do‘konlar yo‘q. Admin panel yoki ariza formasi orqali yangi do‘kon qo‘shishingiz mumkin.'
              : 'Qidiruv yoki filtr shartlarini o‘zgartirib qayta urinib ko‘ring.'}
          </p>
          {(searchTerm || statusFilter !== 'all' || categoryFilter !== 'all' || aiMatchedIds !== null) && (
            <button
              type="button"
              onClick={() => {
                setSearchTerm('');
                setStatusFilter('all');
                setCategoryFilter('all');
                clearAiMode();
              }}
              className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer"
            >
              Barcha do‘konlarni ko‘rsatish
            </button>
          )}
        </div>
      )}
    </div>
  );
}
