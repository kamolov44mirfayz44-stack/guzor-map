import React, { useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { CategoryIcon } from '../components/CategoryIcon';
import { StoreCard } from '../components/StoreCard';

export function CategoriesPage() {
  const { categories, stores } = useApp();
  const params = new URLSearchParams(window.location.search);
  const initialCat = params.get('cat') || categories[0]?.id || '';

  const [selectedCatId, setSelectedCatId] = useState<string>(initialCat);

  const activeCategory = useMemo(
    () => categories.find((c) => c.id === selectedCatId) || categories[0],
    [categories, selectedCatId],
  );

  const categoryStores = useMemo(
    () => (activeCategory ? stores.filter((s) => s.categoryId === activeCategory.id) : []),
    [stores, activeCategory],
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8 pb-20">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
          Kategoriyalar
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          G‘uzor tumanidagi barcha savdo va xizmat ko‘rsatish yo‘nalishlari
        </p>
      </div>

      {/* Category Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
        {categories.map((cat) => {
          const count = stores.filter((s) => s.categoryId === cat.id).length;
          const isSelected = activeCategory?.id === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCatId(cat.id)}
              className={`text-left p-4 rounded-2xl border transition-colors cursor-pointer flex items-start gap-3.5 ${
                isSelected
                  ? 'bg-[#0F172A] text-white border-[#0F172A] dark:bg-emerald-600 dark:border-emerald-600'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-emerald-500 text-slate-900 dark:text-white'
              }`}
            >
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  isSelected
                    ? 'bg-white/15 text-white'
                    : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400'
                }`}
              >
                <CategoryIcon name={cat.icon} className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold truncate">{cat.name}</p>
                <p
                  className={`text-xs font-mono-tabular mt-0.5 ${
                    isSelected ? 'text-slate-300 dark:text-emerald-100' : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {count} ta do‘kon
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Category Stores */}
      {activeCategory && (
        <section className="space-y-4 pt-4 border-t border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
              {activeCategory.name}
            </h2>
            {activeCategory.description && (
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                {activeCategory.description}
              </p>
            )}
          </div>

          {categoryStores.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {categoryStores.map((store) => (
                <StoreCard key={store.id} store={store} />
              ))}
            </div>
          ) : (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              Ushbu kategoriyada hozircha tasdiqlangan do‘konlar mavjud emas.
            </div>
          )}
        </section>
      )}
    </div>
  );
}
