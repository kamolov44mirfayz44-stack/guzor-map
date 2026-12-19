import React, { useMemo, useRef, useState } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';
import {
  ArrowRight,
  Clock,
  LocateFixed,
  Map as MapIcon,
  Megaphone,
  MessageSquare,
  PlusCircle,
  Search,
  Store as StoreIcon,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getTashkentNow } from '../lib/hours';
import { AISearchPanel } from '../components/AISearchPanel';
import { CategoryIcon } from '../components/CategoryIcon';
import { StoreCard } from '../components/StoreCard';
import { ImportantPlacesSidebar } from '../components/ImportantPlacesSidebar';
import {
  AnimatedCounter,
  EASE_OUT_EXPO,
  Reveal,
  SpotlightCard,
  StaggerGrid,
  StaggerItem,
} from '../components/MotionPrimitives';

export function HomePage() {
  const {
    stores,
    categories,
    announcements,
    siteSettings,
    loadingData,
    dataError,
    navigate,
    userLocation,
    locating,
    requestUserLocation,
  } = useApp();

  const [quickQuery, setQuickQuery] = useState('');
  const [heroImgError, setHeroImgError] = useState(false);

  const heroVisualRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress: heroProgress } = useScroll({
    target: heroVisualRef,
    offset: ['start end', 'end start'],
  });
  const heroImgY = useTransform(heroProgress, [0, 1], ['-5%', '8%']);
  const heroImgScale = useTransform(heroProgress, [0, 1], [1.08, 1.14]);

  const openStores = useMemo(
    () => stores.filter((s) => s.computedStatus.code === 'open'),
    [stores],
  );

  const featuredStores = useMemo(
    () => stores.filter((s) => s.featured).slice(0, 6),
    [stores],
  );

  const newestStores = useMemo(() => stores.slice(0, 6), [stores]);

  const nearbyStores = useMemo(() => {
    if (!userLocation) return [];
    return [...stores]
      .sort((a, b) => (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999))
      .slice(0, 3);
  }, [stores, userLocation]);

  const activeAnnouncements = useMemo(
    () => announcements.filter((a) => a.active).slice(0, 4),
    [announcements],
  );

  const tashkentTime = getTashkentNow();

  const handleQuickSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = quickQuery.trim();
    navigate(q ? `/stores?q=${encodeURIComponent(q)}` : '/stores');
  };

  return (
    <div className="space-y-14 pb-16 overflow-x-clip">
      {/* Optional Admin Promo Banner */}
      {siteSettings.promoBannerActive && siteSettings.promoBannerText && (
        <div className="bg-[#0B1221] dark:bg-emerald-950 text-white py-2.5 px-4 text-center text-xs sm:text-sm font-medium border-b border-slate-800">
          {siteSettings.promoBannerText}
        </div>
      )}

      {/* Atmospheric Hero Wrapper */}
      <div className="relative guzor-hero-aura">
        <div
          aria-hidden="true"
          className="absolute inset-0 guzor-topo-grid opacity-70 pointer-events-none [mask-image:linear-gradient(to_bottom,black_55%,transparent_100%)]"
        />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 pt-6 sm:pt-10 pb-2 space-y-6">
          {dataError && (
            <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-sm text-red-700 dark:text-red-300">
              {dataError}
            </div>
          )}

          {/* HERO SECTION */}
          <section className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              <SpotlightCard className="lg:col-span-7 bg-white/95 dark:bg-[#0E1626]/95 backdrop-blur-sm border border-slate-200/90 dark:border-slate-800 rounded-3xl p-6 sm:p-10 flex flex-col justify-between gap-7 shadow-sm shadow-slate-900/[0.03]">
                <div className="relative z-10 space-y-5">
                  <motion.div
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.45, ease: EASE_OUT_EXPO }}
                    className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-emerald-700 dark:text-emerald-400"
                  >
                    <span>G‘uzor tumani, Qashqadaryo</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">
                      Toshkent vaqti: {tashkentTime.timeStr}
                    </span>
                  </motion.div>

                  <motion.h1
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.55, delay: 0.08, ease: EASE_OUT_EXPO }}
                    className="text-3xl sm:text-4xl lg:text-[46px] font-extrabold tracking-tight text-slate-900 dark:text-white leading-[1.12] [text-wrap:balance]"
                  >
                    {siteSettings.heroTitle}
                  </motion.h1>

                  <motion.p
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5, delay: 0.16, ease: EASE_OUT_EXPO }}
                    className="text-base sm:text-lg text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed"
                  >
                    {siteSettings.heroSubtitle}
                  </motion.p>
                </div>

                <motion.div
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 0.24, ease: EASE_OUT_EXPO }}
                  className="relative z-10 space-y-4"
                >
                  {/* Quick Search Bar */}
                  <form onSubmit={handleQuickSearch} className="flex flex-col sm:flex-row gap-2.5">
                    <div className="relative flex-1">
                      <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={quickQuery}
                        onChange={(e) => setQuickQuery(e.target.value)}
                        placeholder="Do‘kon, dorixona, kafe yoki manzilni kiriting..."
                        className="w-full min-h-[50px] pl-11 pr-4 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600 transition-shadow"
                      />
                    </div>
                    <motion.button
                      whileHover={{ y: -1 }}
                      whileTap={{ scale: 0.97 }}
                      type="submit"
                      className="btn-sheen min-h-[50px] px-6 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-sm shadow-emerald-600/20"
                    >
                      <Search className="w-4 h-4" />
                      Do‘konlarni qidirish
                    </motion.button>
                  </form>

                  {/* Primary CTA pair */}
                  <div className="flex flex-wrap items-center gap-3">
                    <motion.button
                      whileHover={{ y: -1 }}
                      whileTap={{ scale: 0.97 }}
                      type="button"
                      onClick={() => navigate('/map')}
                      className="btn-sheen min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0F172A] hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <MapIcon className="w-4 h-4 text-emerald-400" />
                      Xaritani ochish
                    </motion.button>
                    <motion.button
                      whileHover={{ y: -1 }}
                      whileTap={{ scale: 0.97 }}
                      type="button"
                      onClick={() => navigate('/add-store')}
                      className="min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <PlusCircle className="w-4 h-4 text-emerald-600" />
                      Do‘koningizni qo‘shing
                    </motion.button>
                  </div>
                </motion.div>
              </SpotlightCard>

              {/* Hero Visual Carrier with scroll-linked parallax */}
              <motion.div
                ref={heroVisualRef}
                initial={{ opacity: 0, scale: 0.96, y: 18 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ duration: 0.65, delay: 0.12, ease: EASE_OUT_EXPO }}
                className="lg:col-span-5 relative rounded-3xl overflow-hidden border border-slate-200/80 dark:border-slate-800 min-h-[300px] lg:min-h-[400px] bg-slate-900 shadow-lg shadow-slate-900/10"
              >
                {siteSettings.heroBannerUrl && !heroImgError ? (
                  <motion.img
                    style={{ y: heroImgY, scale: heroImgScale }}
                    src={siteSettings.heroBannerUrl}
                    alt="G‘uzor tumani savdo va xizmatlar markazi"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgError(true)}
                    className="w-full h-full object-cover will-change-transform"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-[#0F172A] to-emerald-950 flex items-center justify-center p-8 text-center text-white">
                    <div>
                      <p className="text-xl font-bold">GUZOR MAP</p>
                      <p className="text-sm text-slate-300 mt-1">G‘uzor — hammasi bir xaritada!</p>
                    </div>
                  </div>
                )}

                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-black/10 flex flex-col justify-between p-6 text-white">
                  {/* Subtle floating glass live info strip */}
                  <div className="self-end animate-float-subtle rounded-xl bg-white/15 backdrop-blur-md border border-white/20 px-3.5 py-2 text-right">
                    <p className="text-[11px] text-white/80">Hozir ochiq</p>
                    <p className="text-sm font-extrabold font-mono-tabular text-white">
                      {loadingData ? '—' : `${openStores.length} / ${stores.length}`}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs font-medium text-emerald-300">
                      G‘uzor — hammasi bir xaritada!
                    </p>
                    <p className="text-lg font-bold mt-1 leading-snug">
                      Real vaqtda ochiq va yopiq joylarni aniqlang
                    </p>
                  </div>
                </div>
              </motion.div>
            </div>

            {/* 4-column Platform Statistics (Real Firestore counts with animated counters) */}
            <StaggerGrid className="grid grid-cols-2 lg:grid-cols-4 gap-4" stagger={0.07}>
              {[
                {
                  label: 'Tasdiqlangan do‘konlar',
                  value: loadingData ? null : stores.length,
                  accent: 'text-slate-900 dark:text-white',
                },
                {
                  label: 'Hozir ochiq joylar',
                  value: loadingData ? null : openStores.length,
                  accent: 'text-emerald-600 dark:text-emerald-400',
                },
                {
                  label: 'Kategoriyalar soni',
                  value: categories.length,
                  accent: 'text-slate-900 dark:text-white',
                },
                {
                  label: 'Faol e’lonlar',
                  value: loadingData ? null : activeAnnouncements.length,
                  accent: 'text-slate-900 dark:text-white',
                },
              ].map((stat) => (
                <StaggerItem key={stat.label}>
                  <SpotlightCard className="bg-white/95 dark:bg-[#0E1626] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-300 dark:hover:border-emerald-800">
                    <div className="relative z-10">
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {stat.label}
                      </p>
                      <p className={`mt-1.5 text-3xl sm:text-[34px] font-extrabold font-mono-tabular ${stat.accent}`}>
                        <AnimatedCounter value={stat.value} />
                      </p>
                    </div>
                  </SpotlightCard>
                </StaggerItem>
              ))}
            </StaggerGrid>
          </section>
        </div>
      </div>

      {/* Main Content Container */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-16">
        {/* AI SMART SEARCH */}
        <Reveal>
          <AISearchPanel />
        </Reveal>

        {/* HOZIR OCHIQ DO'KONLAR */}
        <section className="space-y-6">
          <Reveal className="flex items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                Hozir ochiq do‘konlar
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                O‘zbekiston vaqti (Asia/Tashkent) bo‘yicha ayni damda ishlayotgan manzillar
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/stores?status=open')}
              className="group text-sm font-semibold text-emerald-600 hover:text-emerald-700 inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              Barchasi{' '}
              <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
            </button>
          </Reveal>

          {loadingData ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-80 rounded-2xl bg-slate-200/70 dark:bg-slate-800/70 animate-pulse"
                />
              ))}
            </div>
          ) : openStores.length > 0 ? (
            <StaggerGrid className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {openStores.slice(0, 6).map((store) => (
                <StaggerItem key={store.id} className="h-full">
                  <StoreCard store={store} />
                </StaggerItem>
              ))}
            </StaggerGrid>
          ) : (
            <Reveal className="bg-white dark:bg-[#0E1626] border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center space-y-3">
              <Clock className="w-8 h-8 mx-auto text-slate-400" />
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                Hozircha ma’lumotlar bazasida ochiq do‘konlar mavjud emas.
              </p>
              <button
                type="button"
                onClick={() => navigate('/add-store')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
              >
                <PlusCircle className="w-4 h-4" />
                Birinchi do‘konni qo‘shish
              </button>
            </Reveal>
          )}
        </section>

        {/* ENG MASHHUR JOYLAR + MUHIM MANZILLAR SIDEBAR */}
        <section className="space-y-5">
          {/* Quick inline links strip */}
          <Reveal className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm font-semibold text-slate-700 dark:text-slate-300 pb-3 border-b border-slate-200 dark:border-slate-800">
            {[
              { label: 'Dorixonalar', path: '/stores?cat=cat_dorixonalar' },
              { label: 'Supermarketlar', path: '/stores?cat=cat_supermarketlar' },
              { label: 'Banklar', path: '/stores?cat=cat_banklar' },
              { label: 'Restoranlar', path: '/stores?cat=cat_restoranlar' },
            ].map((item, idx) => (
              <React.Fragment key={item.path}>
                {idx > 0 && (
                  <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                    ·
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => navigate(item.path)}
                  className="hover:text-[#2563EB] dark:hover:text-blue-400 transition-colors cursor-pointer"
                >
                  {item.label}
                </button>
              </React.Fragment>
            ))}
            <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
              ·
            </span>
            <a
              href="#muhim-manzillar"
              className="hover:text-[#2563EB] dark:hover:text-blue-400 transition-colors"
            >
              Muhim raqamlar
            </a>
          </Reveal>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left 8 cols: Eng mashhur joylar numbered editorial cards */}
            <div className="lg:col-span-8 space-y-5">
              <Reveal className="flex items-end justify-between gap-4">
                <div>
                  <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                    Eng mashhur joylar
                  </h2>
                  <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                    Borib ko‘rgan joyingiz haqida sharh qoldiring: har bir joy ostidagi sharh tugmasini bosing.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/stores')}
                  className="group text-sm font-semibold text-emerald-600 hover:text-emerald-700 inline-flex items-center gap-1 whitespace-nowrap cursor-pointer shrink-0"
                >
                  Barchasi{' '}
                  <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                </button>
              </Reveal>

              <StaggerGrid className="grid grid-cols-1 sm:grid-cols-2 gap-5" stagger={0.06}>
                {(featuredStores.length > 0 ? featuredStores : stores.slice(0, 6)).map(
                  (store, idx) => (
                    <StaggerItem key={store.id}>
                      <article className="group bg-white dark:bg-[#0E1626] border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden flex flex-col h-full transition-all duration-300 hover:-translate-y-1 hover:shadow-lg hover:shadow-slate-900/[0.06] dark:hover:shadow-black/30 hover:border-slate-300 dark:hover:border-slate-700">
                        <button
                          type="button"
                          onClick={() => navigate(`/store/${store.id}`)}
                          className="relative w-full aspect-[16/10] bg-slate-100 dark:bg-slate-800 overflow-hidden cursor-pointer"
                        >
                          {store.coverImageUrl ? (
                            <img
                              src={store.coverImageUrl}
                              alt={store.name}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-slate-400">
                              <StoreIcon className="w-8 h-8" />
                            </div>
                          )}
                          <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />
                        </button>

                        <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-3">
                          <div className="space-y-1.5">
                            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                              {idx + 1} · {store.categoryName}
                            </p>
                            <button
                              type="button"
                              onClick={() => navigate(`/store/${store.id}`)}
                              className="text-left text-base font-bold text-slate-900 dark:text-white group-hover:text-[#2563EB] dark:group-hover:text-blue-400 transition-colors cursor-pointer line-clamp-1"
                            >
                              {store.name}
                            </button>
                            <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                              {store.description || store.address}
                            </p>
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                            <button
                              type="button"
                              onClick={() => navigate(`/store/${store.id}`)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
                              title="Sharh qoldirish va batafsil ko‘rish"
                            >
                              <MessageSquare className="w-3.5 h-3.5 text-slate-500" />
                              Sharhlar
                            </button>
                            <button
                              type="button"
                              onClick={() => navigate(`/map?store=${encodeURIComponent(store.id)}`)}
                              className="text-xs font-semibold text-[#2563EB] dark:text-blue-400 hover:underline cursor-pointer"
                            >
                              Xaritada ko‘rish
                            </button>
                          </div>
                        </div>
                      </article>
                    </StaggerItem>
                  ),
                )}
              </StaggerGrid>
            </div>

            {/* Right 4 cols: Muhim manzillar sidebar */}
            <div className="lg:col-span-4">
              <Reveal delay={0.1}>
                <ImportantPlacesSidebar />
              </Reveal>
            </div>
          </div>
        </section>

        {/* KATEGORIYALAR */}
        <section className="space-y-6">
          <Reveal className="flex items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                Kategoriyalar
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                Yo‘nalish bo‘yicha G‘uzordagi tashkilotlarni tez toping
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/categories')}
              className="group text-sm font-semibold text-emerald-600 hover:text-emerald-700 inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              Barchasi{' '}
              <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
            </button>
          </Reveal>

          <StaggerGrid className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5" stagger={0.04}>
            {categories.slice(0, 10).map((cat) => {
              const count = stores.filter((s) => s.categoryId === cat.id).length;
              return (
                <StaggerItem key={cat.id}>
                  <motion.button
                    whileHover={{ y: -3 }}
                    whileTap={{ scale: 0.98 }}
                    type="button"
                    onClick={() => navigate(`/categories?cat=${encodeURIComponent(cat.id)}`)}
                    className="group w-full text-left p-4 rounded-2xl bg-white dark:bg-[#0E1626] border border-slate-200/90 dark:border-slate-800 hover:border-emerald-500 dark:hover:border-emerald-500 hover:shadow-md hover:shadow-emerald-900/[0.06] transition-all cursor-pointer space-y-3"
                  >
                    <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 flex items-center justify-center transition-transform duration-200 group-hover:scale-110">
                      <CategoryIcon name={cat.icon} className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-slate-900 dark:text-white line-clamp-1">
                        {cat.name}
                      </p>
                      <p className="text-xs font-mono-tabular text-slate-500 dark:text-slate-400 mt-0.5">
                        {count} ta joy
                      </p>
                    </div>
                  </motion.button>
                </StaggerItem>
              );
            })}
          </StaggerGrid>
        </section>

        {/* YAQIN ATROFDAGI JOYLAR */}
        <Reveal>
          <section className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                  Yaqin atrofdagi joylar
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                  Sizning joriy GPS joylashuvingizga eng yaqin do‘konlar
                </p>
              </div>
              <motion.button
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.97 }}
                type="button"
                onClick={requestUserLocation}
                disabled={locating}
                className="btn-sheen self-start inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F172A] hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
              >
                <LocateFixed className="w-4 h-4" />
                {locating
                  ? 'Aniqlanmoqda...'
                  : userLocation
                    ? 'Joylashuvni yangilash'
                    : 'Joylashuvimni aniqlash'}
              </motion.button>
            </div>

            {!userLocation ? (
              <div className="bg-white dark:bg-[#0E1626] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  Eng yaqin supermarket, dorixona yoki kafeni masofa bo‘yicha ko‘rish uchun joylashuvga ruxsat bering.
                </p>
                <button
                  type="button"
                  onClick={() => navigate('/map')}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap transition-colors cursor-pointer"
                >
                  Xaritada ko‘rish
                </button>
              </div>
            ) : nearbyStores.length > 0 ? (
              <StaggerGrid className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {nearbyStores.map((store) => (
                  <StaggerItem key={store.id} className="h-full">
                    <StoreCard store={store} />
                  </StaggerItem>
                ))}
              </StaggerGrid>
            ) : (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Hozircha yaqin atrofda tasdiqlangan do‘konlar kiritilmagan.
              </p>
            )}
          </section>
        </Reveal>

        {/* YANGI QO'SHILGAN DO'KONLAR & E'LONLAR */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 space-y-5">
            <Reveal>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                Yangi qo‘shilgan do‘konlar
              </h2>
            </Reveal>
            {newestStores.length > 0 ? (
              <StaggerGrid className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                {newestStores.slice(0, 4).map((store) => (
                  <StaggerItem key={store.id} className="h-full">
                    <StoreCard store={store} />
                  </StaggerItem>
                ))}
              </StaggerGrid>
            ) : (
              <div className="bg-white dark:bg-[#0E1626] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex items-center gap-3 text-sm text-slate-500 dark:text-slate-400">
                <StoreIcon className="w-5 h-5 shrink-0" />
                Hozircha yangi do‘konlar qo‘shilmagan.
              </div>
            )}
          </div>

          <Reveal delay={0.1} className="lg:col-span-4 space-y-5">
            <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
              <Megaphone className="w-5 h-5 text-emerald-600" />
              E’lonlar
            </h2>
            <div className="bg-white dark:bg-[#0E1626] border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-100 dark:divide-slate-800">
              {activeAnnouncements.length > 0 ? (
                activeAnnouncements.map((ann) => (
                  <div key={ann.id} className="p-4 sm:p-5 space-y-1.5 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      {ann.title}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      {ann.body}
                    </p>
                    {ann.storeId && (
                      <button
                        type="button"
                        onClick={() => navigate(`/store/${ann.storeId}`)}
                        className="text-xs font-semibold text-emerald-600 hover:underline cursor-pointer"
                      >
                        Do‘konni ko‘rish
                      </button>
                    )}
                  </div>
                ))
              ) : (
                <div className="p-6 text-sm text-slate-500 dark:text-slate-400">
                  Hozircha faol e’lonlar yo‘q.
                </div>
              )}
            </div>
          </Reveal>
        </section>

        {/* STORE OWNER CTA */}
        <Reveal>
          <section className="relative overflow-hidden rounded-3xl bg-[#0B1221] text-white p-8 sm:p-12 flex flex-col md:flex-row items-start md:items-center justify-between gap-8 border border-slate-800">
            <svg
              aria-hidden="true"
              className="absolute inset-0 w-full h-full opacity-20 pointer-events-none"
              viewBox="0 0 900 280"
              preserveAspectRatio="xMidYMid slice"
            >
              <path
                d="M -20 220 C 180 120, 320 240, 520 110 S 780 60, 940 140"
                fill="none"
                stroke="#10B981"
                strokeWidth="2"
                strokeDasharray="8 8"
                className="animate-route-drift"
              />
              <circle cx="520" cy="110" r="5" fill="#34D399" />
              <circle cx="240" cy="175" r="4" fill="#60A5FA" />
            </svg>
            <div className="relative z-10 space-y-2.5 max-w-xl">
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight [text-wrap:balance]">
                Do‘koningizni GUZOR MAP ga qo‘shing
              </h2>
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                G‘uzor tumanidagi do‘kon, dorixona, kafe yoki xizmat ko‘rsatish shoxobchangiz haqida ariza yuboring — admin tekshiruvidan so‘ng barcha xaritalarda ko‘rinadi.
              </p>
            </div>
            <motion.button
              whileHover={{ y: -2, scale: 1.02 }}
              whileTap={{ scale: 0.97 }}
              type="button"
              onClick={() => navigate('/add-store')}
              className="btn-sheen relative z-10 min-h-[50px] px-7 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-lg shadow-emerald-950/50"
            >
              <PlusCircle className="w-5 h-5" />
              Ariza yuborish
            </motion.button>
          </section>
        </Reveal>
      </div>
    </div>
  );
}
