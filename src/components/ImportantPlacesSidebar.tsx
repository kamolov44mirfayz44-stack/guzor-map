import React from 'react';
import { ExternalLink, MapPin, Phone, ShieldAlert } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  EMERGENCY_NUMBERS,
  GUZOR_IMPORTANT_CONTACTS,
  TOURIST_HELPLINE,
} from '../data/importantPlaces';

export function ImportantPlacesSidebar() {
  const { navigate } = useApp();

  return (
    <aside
      id="muhim-manzillar"
      className="bg-white dark:bg-[#0E1626] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 space-y-5 lg:sticky lg:top-20 shadow-sm shadow-slate-900/[0.03]"
    >
      <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
        <ShieldAlert className="w-4 h-4 text-[#2563EB] shrink-0" />
        <h2 className="text-base font-bold text-slate-900 dark:text-white">
          Muhim manzillar
        </h2>
      </div>

      {/* Emergency numbers */}
      <div className="space-y-2">
        <p className="text-xs font-bold text-slate-900 dark:text-white">
          Favqulodda raqamlar
        </p>
        <div className="flex flex-wrap gap-x-3 gap-y-1.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
          {EMERGENCY_NUMBERS.map((num) => (
            <a
              key={num.code}
              href={`tel:${num.code}`}
              className="inline-flex items-baseline gap-1 hover:underline"
            >
              <span className="font-extrabold font-mono-tabular text-red-600 dark:text-red-400">
                {num.code}
              </span>
              <span>{num.label}</span>
            </a>
          ))}
        </div>
      </div>

      {/* Tourist helpline */}
      <div className="space-y-1 pt-3 border-t border-slate-100 dark:border-slate-800">
        <p className="text-xs font-bold text-slate-900 dark:text-white">
          Turistlar uchun yordam liniyasi
        </p>
        <a
          href={`tel:${TOURIST_HELPLINE.code}`}
          className="inline-block text-sm font-extrabold font-mono-tabular text-[#2563EB] dark:text-blue-400 hover:underline"
        >
          {TOURIST_HELPLINE.code}
        </a>
        <p className="text-[11px] leading-snug text-slate-500 dark:text-slate-400">
          {TOURIST_HELPLINE.description}
        </p>
      </div>

      {/* G'uzor key places */}
      <div className="space-y-4 pt-3 border-t border-slate-100 dark:border-slate-800">
        <p className="text-sm font-bold text-slate-900 dark:text-white">
          G‘uzor tumani
        </p>

        <div className="space-y-4">
          {GUZOR_IMPORTANT_CONTACTS.map((item) => (
            <div key={item.id} className="space-y-1 text-xs">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {item.groupLabel.charAt(0) + item.groupLabel.slice(1).toLowerCase()}
              </p>

              {item.storeId ? (
                <button
                  type="button"
                  onClick={() => navigate(`/store/${item.storeId}`)}
                  className="text-left font-bold text-[#2563EB] dark:text-blue-400 hover:underline cursor-pointer"
                >
                  {item.name}
                </button>
              ) : (
                <p className="font-bold text-[#2563EB] dark:text-blue-400">
                  {item.name}
                </p>
              )}

              <p className="text-slate-600 dark:text-slate-300 leading-snug">
                {item.address} · <span className="font-medium">{item.hoursNote}</span>
              </p>

              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 pt-0.5">
                {item.storeId ? (
                  <button
                    type="button"
                    onClick={() => navigate(`/map?store=${encodeURIComponent(item.storeId!)}`)}
                    className="inline-flex items-center gap-1 text-[#2563EB] dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    <MapPin className="w-3 h-3" />
                    Xarita
                  </button>
                ) : item.mapQuery ? (
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${item.mapQuery}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[#2563EB] dark:text-blue-400 hover:underline"
                  >
                    <MapPin className="w-3 h-3" />
                    Xarita
                    <ExternalLink className="w-2.5 h-2.5 opacity-70" />
                  </a>
                ) : null}

                {item.phone && item.telHref && (
                  <a
                    href={item.telHref}
                    className="inline-flex items-center gap-1 font-mono-tabular font-semibold text-slate-900 dark:text-white hover:text-emerald-600 dark:hover:text-emerald-400"
                  >
                    <Phone className="w-3 h-3 text-slate-400" />
                    {item.phone}
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </aside>
  );
}
