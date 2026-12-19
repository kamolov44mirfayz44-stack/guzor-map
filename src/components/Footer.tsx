import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { useApp } from '../context/AppContext';

export function Footer() {
  const { navigate, theme, toggleTheme } = useApp();

  return (
    <footer className="mt-16 pb-20 md:pb-10 border-t border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#080E1C]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-1.5">
          <span className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
            GUZOR MAP
          </span>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            G‘uzor — hammasi bir xaritada! Qashqadaryo viloyati, G‘uzor tumani.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-slate-600 dark:text-slate-400">
          {[
            { label: 'Bosh sahifa', path: '/' },
            { label: 'Xarita', path: '/map' },
            { label: 'Do‘konlar', path: '/stores' },
            { label: 'Kategoriyalar', path: '/categories' },
            { label: 'Do‘kon qo‘shish', path: '/add-store' },
            { label: 'Biz haqimizda', path: '/about' },
            { label: 'Aloqa', path: '/contact' },
            { label: 'Admin', path: '/admin' },
          ].map((item) => (
            <a
              key={item.path}
              href={item.path}
              onClick={(e) => {
                e.preventDefault();
                navigate(item.path);
              }}
              className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors whitespace-nowrap"
            >
              {item.label}
            </a>
          ))}

          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            {theme === 'dark' ? 'Kunduzgi' : 'Tungi'}
          </button>
        </div>
      </div>
    </footer>
  );
}
