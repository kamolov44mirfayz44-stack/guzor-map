import React from 'react';
import { Heart, LogIn } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { StoreCard } from '../components/StoreCard';

export function FavoritesPage() {
  const { user, stores, favoriteIds, handleSignIn, navigate } = useApp();

  const favStores = stores.filter((s) => favoriteIds.has(s.id));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6 pb-20">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
          Sevimlilar ro‘yxati
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Siz saqlab qo‘ygan G‘uzor tumanidagi do‘konlar va xizmatlar
        </p>
      </div>

      {!user ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center space-y-4">
          <Heart className="w-10 h-10 mx-auto text-slate-400" />
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Sevimli do‘konlaringizni saqlash uchun kiring
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Google hisobingiz bilan kirganingizda saqlangan do‘konlaringiz barcha qurilmalarda saqlanadi.
          </p>
          <button
            type="button"
            onClick={() => void handleSignIn()}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            Google bilan kirish
          </button>
        </div>
      ) : favStores.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {favStores.map((store) => (
            <StoreCard key={store.id} store={store} />
          ))}
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center space-y-3">
          <Heart className="w-10 h-10 mx-auto text-slate-400" />
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Hozircha sevimlilar ro‘yxatingiz bo‘sh.
          </p>
          <button
            type="button"
            onClick={() => navigate('/stores')}
            className="px-5 py-2.5 rounded-xl bg-[#0F172A] hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
          >
            Do‘konlarni ko‘rish
          </button>
        </div>
      )}
    </div>
  );
}
