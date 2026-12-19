import React, { useState, useRef, useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Compass,
  Grid2x2,
  Heart,
  Home,
  LayoutDashboard,
  LogIn,
  LogOut,
  Map as MapIcon,
  Menu,
  Moon,
  PlusCircle,
  Store as StoreIcon,
  Sun,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { EASE_OUT_EXPO, ScrollProgressBar } from './MotionPrimitives';

const NAV_LINKS = [
  { label: 'Bosh sahifa', path: '/' },
  { label: 'Xarita', path: '/map' },
  { label: 'Do‘konlar', path: '/stores' },
  { label: 'Kategoriyalar', path: '/categories' },
  { label: 'Biz haqimizda', path: '/about' },
];

export function Navbar() {
  const {
    currentPath,
    navigate,
    user,
    isAdmin,
    theme,
    toggleTheme,
    handleSignIn,
    handleSignOut,
    favoriteIds,
  } = useApp();

  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const basePath = currentPath.split('?')[0] || '/';

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const handleNav = (path: string) => {
    navigate(path);
    setMenuOpen(false);
    setMobileDrawerOpen(false);
  };

  return (
    <>
      <ScrollProgressBar />
      <header
        className={`sticky top-0 z-40 w-full backdrop-blur-xl transition-all duration-200 ${
          scrolled
            ? 'bg-white/88 dark:bg-[#080E1C]/88 border-b border-slate-200/80 dark:border-slate-800/80 shadow-sm shadow-slate-900/[0.04]'
            : 'bg-white/75 dark:bg-[#060A13]/75 border-b border-transparent'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand wordmark (single text element, whitespace-nowrap) */}
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              handleNav('/');
            }}
            className="text-lg sm:text-xl font-extrabold tracking-tight text-[#0F172A] dark:text-white whitespace-nowrap shrink-0 transition-opacity hover:opacity-80"
          >
            GUZOR MAP
          </a>

          {/* Zone 2: Clean single-line text nav links with sliding layoutId underline */}
          <nav
            aria-label="Asosiy navigatsiya"
            className="hidden lg:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300"
          >
            {NAV_LINKS.map((link) => {
              const active =
                link.path === '/'
                  ? basePath === '/'
                  : basePath.startsWith(link.path);
              return (
                <a
                  key={link.path}
                  href={link.path}
                  onClick={(e) => {
                    e.preventDefault();
                    handleNav(link.path);
                  }}
                  className={`relative whitespace-nowrap shrink-0 py-2 transition-colors ${
                    active
                      ? 'text-slate-950 dark:text-white font-semibold'
                      : 'hover:text-slate-950 dark:hover:text-white'
                  }`}
                >
                  {link.label}
                  {active && (
                    <motion.span
                      layoutId="nav-active-underline"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute left-0 right-0 -bottom-[1px] h-[2px] rounded-full bg-emerald-600 dark:bg-emerald-400"
                    />
                  )}
                </a>
              );
            })}
          </nav>

          {/* Zone 3: Single primary action / account trigger */}
          <div className="flex items-center gap-2 shrink-0" ref={menuRef}>
            <div className="relative">
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={() => setMenuOpen((v) => !v)}
                className="btn-sheen inline-flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-xl bg-[#0F172A] hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-sm"
                aria-expanded={menuOpen}
              >
                {user ? (
                  <>
                    <UserIcon className="w-4 h-4 shrink-0" />
                    <span className="max-w-[110px] truncate">
                      {user.displayName?.split(' ')[0] || 'Kabinet'}
                    </span>
                  </>
                ) : (
                  <>
                    <Menu className="w-4 h-4 shrink-0" />
                    <span>Kabinet</span>
                  </>
                )}
              </motion.button>

              <AnimatePresence>
                {menuOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.97 }}
                    transition={{ duration: 0.18, ease: EASE_OUT_EXPO }}
                    className="absolute right-0 mt-2 w-64 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl shadow-slate-900/15 p-2 z-50 origin-top-right"
                  >
                    {user ? (
                      <div className="px-3 py-2.5 border-b border-slate-100 dark:border-slate-800 mb-1">
                        <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {user.displayName || 'Foydalanuvchi'}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {user.email}
                        </p>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          void handleSignIn();
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-semibold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors cursor-pointer"
                      >
                        <LogIn className="w-4 h-4" />
                        Google bilan kirish
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleNav('/add-store')}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      <PlusCircle className="w-4 h-4 text-emerald-600" />
                      Do‘kon qo‘shish
                    </button>

                    <button
                      type="button"
                      onClick={() => handleNav('/favorites')}
                      className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5">
                        <Heart className="w-4 h-4 text-rose-500" />
                        Sevimlilar
                      </span>
                      <span className="text-xs font-mono-tabular text-slate-500">
                        {favoriteIds.size}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleTheme()}
                      className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5">
                        {theme === 'dark' ? (
                          <Sun className="w-4 h-4 text-amber-500" />
                        ) : (
                          <Moon className="w-4 h-4 text-slate-500" />
                        )}
                        {theme === 'dark' ? 'Kunduzgi rejim' : 'Tungi rejim'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleNav('/admin')}
                      className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5">
                        <LayoutDashboard className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                        Admin Panel
                      </span>
                      {isAdmin && (
                        <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                          Faol
                        </span>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleNav('/contact')}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      <Compass className="w-4 h-4 text-slate-500" />
                      Aloqa
                    </button>

                    <div className="lg:hidden border-t border-slate-100 dark:border-slate-800 mt-1 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          setMobileDrawerOpen(true);
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Grid2x2 className="w-4 h-4" />
                        Barcha sahifalar
                      </button>
                    </div>

                    {user && (
                      <div className="border-t border-slate-100 dark:border-slate-800 mt-1 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            setMenuOpen(false);
                            void handleSignOut();
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer"
                        >
                          <LogOut className="w-4 h-4" />
                          Chiqish
                        </button>
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </header>

      {/* Spring-animated Mobile Drawer */}
      <AnimatePresence>
        {mobileDrawerOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setMobileDrawerOpen(false)}
            className="fixed inset-0 z-50 lg:hidden bg-black/50 backdrop-blur-sm flex justify-end"
          >
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
              onClick={(e) => e.stopPropagation()}
              className="w-72 bg-white dark:bg-slate-900 h-full p-5 flex flex-col justify-between border-l border-slate-200 dark:border-slate-800 shadow-2xl"
            >
              <div>
                <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
                  <span className="font-extrabold text-lg text-slate-900 dark:text-white">
                    GUZOR MAP
                  </span>
                  <button
                    type="button"
                    onClick={() => setMobileDrawerOpen(false)}
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800"
                    aria-label="Yopish"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <div className="mt-4 flex flex-col gap-1">
                  {[...NAV_LINKS, { label: 'Aloqa', path: '/contact' }].map((link) => (
                    <button
                      key={link.path}
                      type="button"
                      onClick={() => handleNav(link.path)}
                      className={`w-full text-left px-3 py-3 rounded-xl text-sm font-medium transition-colors ${
                        basePath === link.path
                          ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 font-semibold'
                          : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {link.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => handleNav('/add-store')}
                    className="w-full text-left px-3 py-3 rounded-xl text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    Do‘kon qo‘shish
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNav('/favorites')}
                    className="w-full text-left px-3 py-3 rounded-xl text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    Sevimlilar ({favoriteIds.size})
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNav('/admin')}
                    className="w-full text-left px-3 py-3 rounded-xl text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    Admin Panel
                  </button>
                </div>
              </div>
              <button
                type="button"
                onClick={toggleTheme}
                className="w-full flex items-center justify-center gap-2 py-3 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                {theme === 'dark' ? 'Kunduzgi rejim' : 'Tungi rejim'}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile Bottom Navigation (compact <= 56px to respect 15% aggregate sticky cap) */}
      <nav
        aria-label="Mobil navigatsiya"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-14 bg-white/95 dark:bg-[#080E1C]/95 backdrop-blur-xl border-t border-slate-200/80 dark:border-slate-800/80 grid grid-cols-5 items-center"
      >
        {[
          { label: 'Bosh', path: '/', icon: Home },
          { label: 'Xarita', path: '/map', icon: MapIcon },
          { label: 'Do‘konlar', path: '/stores', icon: StoreIcon },
          { label: 'Turlar', path: '/categories', icon: Grid2x2 },
          { label: 'Sevimli', path: '/favorites', icon: Heart },
        ].map((item) => {
          const Icon = item.icon;
          const active =
            item.path === '/' ? basePath === '/' : basePath.startsWith(item.path);
          return (
            <button
              key={item.path}
              type="button"
              onClick={() => handleNav(item.path)}
              className={`relative flex flex-col items-center justify-center h-full text-[10px] font-medium transition-colors ${
                active
                  ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="mobile-nav-indicator"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute top-0 left-3 right-3 h-[2px] rounded-full bg-emerald-600 dark:bg-emerald-400"
                />
              )}
              <Icon className="w-5 h-5 mb-0.5" />
              <span className="truncate max-w-full px-1">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
