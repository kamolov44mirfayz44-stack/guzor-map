import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  CheckCircle2,
  Clock,
  Heart,
  HelpCircle,
  MapPin,
  Phone,
  Store as StoreIcon,
  XCircle,
} from 'lucide-react';
import { useApp, type EnrichedStore } from '../context/AppContext';
import { formatTodayHoursSummary } from '../lib/hours';

export function StatusIndicator({
  store,
  compact = false,
}: {
  store: EnrichedStore;
  compact?: boolean;
}) {
  const { code, label, detail } = store.computedStatus;

  const styleMap = {
    open: {
      text: 'text-emerald-700 dark:text-emerald-400',
      Icon: CheckCircle2,
    },
    closed: {
      text: 'text-red-700 dark:text-red-400',
      Icon: XCircle,
    },
    unknown: {
      text: 'text-slate-600 dark:text-slate-400',
      Icon: HelpCircle,
    },
    pending_review: {
      text: 'text-amber-700 dark:text-amber-400',
      Icon: Clock,
    },
  }[code];

  const Icon = styleMap.Icon;

  return (
    <div className={`flex items-center gap-1.5 text-xs font-semibold ${styleMap.text}`}>
      <Icon className="w-4 h-4 shrink-0" />
      <span className="whitespace-nowrap">{label}</span>
      {!compact && detail && (
        <span className="font-normal text-slate-500 dark:text-slate-400 truncate">
          · {detail}
        </span>
      )}
    </div>
  );
}

export function StoreCard({ store }: { store: EnrichedStore }) {
  const { navigate, favoriteIds, handleToggleFavorite } = useApp();
  const [imgError, setImgError] = useState(false);
  const [favPending, setFavPending] = useState(false);

  const isFav = favoriteIds.has(store.id);
  const hoursSummary = formatTodayHoursSummary(store, store.openingHours);

  const onFavoriteClick = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (favPending) return;
    setFavPending(true);
    try {
      await handleToggleFavorite(store.id);
    } finally {
      setFavPending(false);
    }
  };

  return (
    <article className="group h-full flex flex-col bg-white dark:bg-[#0E1626] border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden transition-all duration-300 ease-out hover:-translate-y-1 hover:shadow-xl hover:shadow-slate-900/[0.07] dark:hover:shadow-black/35 hover:border-slate-300 dark:hover:border-slate-700">
      {/* Cover media with Zero-Broken-Image fallback */}
      <div
        onClick={() => navigate(`/store/${store.id}`)}
        className="relative aspect-[4/3] w-full bg-slate-100 dark:bg-slate-800 overflow-hidden cursor-pointer"
      >
        {store.coverImageUrl && !imgError ? (
          <img
            src={store.coverImageUrl}
            alt={store.name}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200 dark:from-slate-800 dark:to-slate-900 text-slate-400 dark:text-slate-500 p-4 text-center">
            <StoreIcon className="w-10 h-10 mb-2 opacity-70" />
            <span className="text-xs font-medium line-clamp-1">{store.name}</span>
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />

        <motion.button
          whileTap={{ scale: 0.85 }}
          whileHover={{ scale: 1.06 }}
          type="button"
          onClick={onFavoriteClick}
          disabled={favPending}
          aria-label={isFav ? 'Sevimlilardan olib tashlash' : 'Sevimlilarga qo‘shish'}
          className="absolute top-3 right-3 w-10 h-10 rounded-xl bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200/80 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:text-rose-600 transition-colors cursor-pointer shadow-sm"
        >
          <Heart
            className={`w-4 h-4 transition-transform duration-200 ${
              isFav ? 'fill-rose-500 text-rose-500 scale-110' : ''
            }`}
          />
        </motion.button>
      </div>

      {/* Card Body */}
      <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-4">
        <div className="space-y-2.5">
          {/* Unboxed metadata kicker */}
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="truncate">{store.categoryName}</span>
            {store.distanceKm !== null && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular whitespace-nowrap">
                  {store.distanceKm < 1
                    ? `${Math.round(store.distanceKm * 1000)} m`
                    : `${store.distanceKm.toFixed(1)} km`}
                </span>
              </>
            )}
          </div>

          <h3
            onClick={() => navigate(`/store/${store.id}`)}
            className="text-lg font-bold text-slate-900 dark:text-white line-clamp-1 cursor-pointer group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors"
          >
            {store.name}
          </h3>

          <StatusIndicator store={store} />

          <div className="pt-1 space-y-1.5 text-sm text-slate-600 dark:text-slate-300">
            <p className="flex items-start gap-2">
              <MapPin className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
              <span className="line-clamp-2">{store.address}</span>
            </p>
            <p className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-slate-400 shrink-0" />
              <span className="truncate font-mono-tabular text-xs">{hoursSummary}</span>
            </p>
            <p className="flex items-center gap-2">
              <Phone className="w-4 h-4 text-slate-400 shrink-0" />
              {/\d/.test(store.phone) ? (
                <a
                  href={`tel:${store.phone.replace(/[^\d+]/g, '')}`}
                  className="font-mono-tabular text-xs hover:text-emerald-600 dark:hover:text-emerald-400 underline-offset-2 hover:underline"
                >
                  {store.phone}
                </a>
              ) : (
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  {store.phone}
                </span>
              )}
            </p>
          </div>
        </div>

        {/* Action buttons */}
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigate(`/store/${store.id}`)}
            className="btn-sheen flex-1 min-h-[40px] px-3 py-2 rounded-xl bg-[#0F172A] hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
          >
            Batafsil ma’lumot
          </button>
          <button
            type="button"
            onClick={() => navigate(`/map?store=${encodeURIComponent(store.id)}`)}
            className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
          >
            Xaritada ko‘rish
          </button>
        </div>
      </div>
    </article>
  );
}
