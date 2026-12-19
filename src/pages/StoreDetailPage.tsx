import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import {
  AlertCircle,
  ArrowLeft,
  Clock,
  ExternalLink,
  Flag,
  Globe,
  Heart,
  MapPin,
  MessageSquare,
  Navigation,
  Phone,
  Send,
  Star,
  Store as StoreIcon,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  addReview,
  deleteReview,
  fetchReviews,
  fetchStoreById,
  fetchStoreImages,
  submitErrorReport,
} from '../lib/db';
import { computeStoreStatus, DAY_LABELS_UZ, DAY_ORDER, getTashkentNow } from '../lib/hours';
import type { Review, Store, StoreImage } from '../types';
import { StatusIndicator } from '../components/StoreCard';

export function StoreDetailPage({ storeId }: { storeId: string }) {
  const {
    stores,
    hoursMap,
    user,
    isAdmin,
    favoriteIds,
    handleSignIn,
    handleToggleFavorite,
    navigate,
  } = useApp();

  const [fallbackStore, setFallbackStore] = useState<Store | null>(null);
  const [loadingStore, setLoadingStore] = useState(false);
  const [gallery, setGallery] = useState<StoreImage[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [imgError, setImgError] = useState(false);

  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);

  const [reportOpen, setReportOpen] = useState(false);
  const [reportMessage, setReportMessage] = useState('');
  const [reportSuccess, setReportSuccess] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);

  const miniMapContainerRef = useRef<HTMLDivElement>(null);
  const miniMapRef = useRef<L.Map | null>(null);

  const contextStore = stores.find((s) => s.id === storeId) || null;

  useEffect(() => {
    let active = true;
    if (!contextStore) {
      setLoadingStore(true);
      fetchStoreById(storeId)
        .then((res) => {
          if (active) setFallbackStore(res);
        })
        .catch(() => {
          if (active) setFallbackStore(null);
        })
        .finally(() => {
          if (active) setLoadingStore(false);
        });
    }
    fetchStoreImages(storeId)
      .then((imgs) => {
        if (active) setGallery(imgs);
      })
      .catch(() => {});
    fetchReviews(storeId)
      .then((revs) => {
        if (active) setReviews(revs);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [storeId, contextStore]);

  const store =
    contextStore ||
    (fallbackStore
      ? {
          ...fallbackStore,
          openingHours: hoursMap[fallbackStore.id] || null,
          computedStatus: computeStoreStatus(fallbackStore, hoursMap[fallbackStore.id] || null),
          distanceKm: null,
        }
      : null);

  useEffect(() => {
    if (!store || !miniMapContainerRef.current) return;
    if (miniMapRef.current) {
      miniMapRef.current.remove();
      miniMapRef.current = null;
    }

    const map = L.map(miniMapContainerRef.current, {
      center: [store.lat, store.lng],
      zoom: 16,
      scrollWheelZoom: false,
    });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19,
    }).addTo(map);

    const icon = L.divIcon({
      className: 'guzor-custom-marker',
      html: `<div style="width:30px;height:30px;border-radius:50% 50% 50% 0;background:#16A34A;transform:rotate(-45deg);border:3px solid #fff;box-shadow:0 4px 12px rgba(0,0,0,0.3);"></div>`,
      iconSize: [30, 30],
      iconAnchor: [15, 30],
    });
    L.marker([store.lat, store.lng], { icon }).addTo(map);
    miniMapRef.current = map;

    return () => {
      map.remove();
      miniMapRef.current = null;
    };
  }, [store]);

  if (loadingStore) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 space-y-6">
        <div className="h-72 rounded-3xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
        <div className="h-40 rounded-2xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
      </div>
    );
  }

  if (!store) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <StoreIcon className="w-12 h-12 mx-auto text-slate-400" />
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          Do‘kon topilmadi
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Ushbu manzil o‘chirilgan yoki hali tasdiqlanmagan bo‘lishi mumkin.
        </p>
        <button
          type="button"
          onClick={() => navigate('/stores')}
          className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold cursor-pointer"
        >
          Do‘konlarga qaytish
        </button>
      </div>
    );
  }

  const isFav = favoriteIds.has(store.id);
  const hours = store.openingHours;
  const tashkentNow = getTashkentNow();

  const onSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      await handleSignIn();
      return;
    }
    if (comment.trim().length < 2) {
      setReviewError('Iltimos, kamida 2 ta belgidan iborat fikr yozing.');
      return;
    }
    setSubmittingReview(true);
    setReviewError(null);
    try {
      await addReview(
        user.uid,
        user.displayName || user.email?.split('@')[0] || 'Foydalanuvchi',
        store.id,
        rating,
        comment,
      );
      setComment('');
      const updated = await fetchReviews(store.id);
      setReviews(updated);
    } catch {
      setReviewError('Fikrni saqlashda xatolik yuz berdi.');
    } finally {
      setSubmittingReview(false);
    }
  };

  const onSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      await handleSignIn();
      return;
    }
    if (reportMessage.trim().length < 4) {
      setReportError('Xabar matnini batafsilroq yozing.');
      return;
    }
    setReportError(null);
    try {
      await submitErrorReport(user.uid, {
        storeId: store.id,
        storeName: store.name,
        message: reportMessage,
      });
      setReportMessage('');
      setReportSuccess(true);
    } catch {
      setReportError('Xabarni yuborishda xatolik yuz berdi.');
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-8 pb-24">
      <button
        type="button"
        onClick={() => navigate('/stores')}
        className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        Barcha do‘konlar
      </button>

      {/* Main Header & Cover */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 rounded-3xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 min-h-[280px] max-h-[420px]">
          {store.coverImageUrl && !imgError ? (
            <img
              src={store.coverImageUrl}
              alt={store.name}
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full min-h-[280px] flex flex-col items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200 dark:from-slate-800 dark:to-slate-900 text-slate-400">
              <StoreIcon className="w-12 h-12 mb-2" />
              <span className="text-sm font-medium">{store.name}</span>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 flex flex-col justify-between gap-6">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {store.categoryName}
              </span>
              <button
                type="button"
                onClick={() => void handleToggleFavorite(store.id)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Heart className={`w-4 h-4 ${isFav ? 'fill-rose-500 text-rose-500' : ''}`} />
                {isFav ? 'Sevimlida' : 'Saqlash'}
              </button>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white leading-tight">
              {store.name}
            </h1>

            <StatusIndicator store={store} />

            <div className="pt-2 space-y-2.5 text-sm text-slate-700 dark:text-slate-300">
              <p className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>{store.address}</span>
              </p>
              <p className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-emerald-600 shrink-0" />
                {/\d/.test(store.phone) ? (
                  <a
                    href={`tel:${store.phone.replace(/[^\d+]/g, '')}`}
                    className="font-mono-tabular font-semibold hover:text-emerald-600"
                  >
                    {store.phone}
                  </a>
                ) : (
                  <span className="text-slate-500 dark:text-slate-400">{store.phone}</span>
                )}
              </p>
              <p className="flex items-center gap-2.5">
                <Clock className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="text-xs font-mono-tabular text-slate-500 dark:text-slate-400">
                  Hozir Toshkentda: {tashkentNow.timeStr}
                </span>
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-4 border-t border-slate-100 dark:border-slate-800">
            {/\d/.test(store.phone) ? (
              <a
                href={`tel:${store.phone.replace(/[^\d+]/g, '')}`}
                className="min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-2"
              >
                <Phone className="w-4 h-4" />
                Qo‘ng‘iroq qilish
              </a>
            ) : (
              <span className="min-h-[44px] px-4 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 text-xs font-semibold inline-flex items-center justify-center gap-2">
                <Phone className="w-4 h-4" />
                Raqam aniqlanmoqda
              </span>
            )}
            <a
              href={`https://www.google.com/maps/dir/?api=1&destination=${store.lat},${store.lng}`}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] px-4 rounded-xl bg-[#0F172A] hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-2"
            >
              <Navigation className="w-4 h-4 text-emerald-400" />
              Yo‘nalish olish
              <ExternalLink className="w-3.5 h-3.5 opacity-70" />
            </a>
          </div>
        </div>
      </div>

      {/* Details Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: About, Services, Gallery, Reviews */}
        <div className="lg:col-span-7 space-y-6">
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-3">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Do‘kon haqida ma’lumot
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
              {store.description || 'Qo‘shimcha tavsif kiritilmagan.'}
            </p>

            {store.services && store.services.length > 0 && (
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Qo‘shimcha xizmatlar
                </h3>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-sm text-slate-600 dark:text-slate-300">
                  {store.services.map((srv, idx) => (
                    <li key={idx} className="flex items-center gap-2">
                      <span className="text-emerald-600 font-bold">·</span>
                      <span>{srv}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          {/* Gallery */}
          {gallery.length > 0 && (
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Rasmlar galereyasi
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {gallery.map((img) => (
                  <div
                    key={img.id}
                    className="aspect-[4/3] rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  >
                    <img
                      src={img.url}
                      alt={img.caption || store.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Reviews */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <MessageSquare className="w-5 h-5 text-emerald-600" />
              Foydalanuvchi fikrlari ({reviews.length})
            </h2>

            <form onSubmit={onSubmitReview} className="space-y-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-slate-500">Baho:</span>
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    className="p-1 cursor-pointer"
                  >
                    <Star
                      className={`w-5 h-5 ${
                        star <= rating
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-slate-300 dark:text-slate-600'
                      }`}
                    />
                  </button>
                ))}
              </div>
              <textarea
                rows={3}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder={
                  user
                    ? 'Xizmat sifati va narxlar haqida fikringizni yozing...'
                    : 'Fikr qoldirish uchun Google orqali kiring'
                }
                className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
              />
              {reviewError && <p className="text-xs text-red-600">{reviewError}</p>}
              <button
                type="submit"
                disabled={submittingReview}
                className="px-4 py-2 rounded-xl bg-[#0F172A] hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                {user ? 'Fikr yuborish' : 'Kirish va yuborish'}
              </button>
            </form>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {reviews.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400 pt-2">
                  Hozircha fikrlar qoldirilmagan.
                </p>
              ) : (
                reviews.map((rev) => (
                  <div key={rev.id} className="py-3.5 space-y-1">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900 dark:text-white">
                          {rev.userName}
                        </span>
                        <span className="text-xs text-amber-500 font-mono-tabular">
                          {'★'.repeat(rev.rating)}
                        </span>
                      </div>
                      {(isAdmin || user?.uid === rev.userId) && (
                        <button
                          type="button"
                          onClick={async () => {
                            await deleteReview(rev.id);
                            setReviews((prev) => prev.filter((r) => r.id !== rev.id));
                          }}
                          className="text-xs text-slate-400 hover:text-red-600 cursor-pointer"
                          title="O‘chirish"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <p className="text-sm text-slate-600 dark:text-slate-300">{rev.comment}</p>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>

        {/* Right Column: Weekly Schedule & Embedded Map */}
        <div className="lg:col-span-5 space-y-6">
          {/* Weekly Opening Hours */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Haftalik ish jadvali
            </h2>

            {hours?.is24_7 || store.manualStatus === 'always_open' ? (
              <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                24/7 — haftaning barcha kunlari tun-u kun ochiq.
              </p>
            ) : !hours || hours.isUnknown ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Ushbu do‘konning aniq ish vaqti hali kiritilmagan.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {DAY_ORDER.map((day) => {
                  const sched = hours.days?.[day];
                  const isToday = day === tashkentNow.dayKey;
                  return (
                    <div
                      key={day}
                      className={`py-2.5 flex items-center justify-between ${
                        isToday ? 'font-bold text-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <span>
                        {DAY_LABELS_UZ[day]}
                        {isToday ? ' (Bugun)' : ''}
                      </span>
                      <span className="font-mono-tabular">
                        {!sched || sched.closed ? 'Dam olish' : `${sched.open}–${sched.close}`}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {hours?.lunchBreakStart && hours?.lunchBreakEnd && (
              <p className="text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
                Tushlik vaqti:{' '}
                <span className="font-mono-tabular font-semibold">
                  {hours.lunchBreakStart}–{hours.lunchBreakEnd}
                </span>
              </p>
            )}
            {hours?.specialHolidayNote && (
              <p className="text-xs text-amber-700 dark:text-amber-400">
                Izoh: {hours.specialHolidayNote}
              </p>
            )}
          </section>

          {/* Mini Map */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Xaritadagi joylashuvi
            </h2>
            <div
              ref={miniMapContainerRef}
              className="w-full h-56 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800"
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => navigate(`/map?store=${encodeURIComponent(store.id)}`)}
                className="flex-1 min-h-[40px] px-3 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer"
              >
                Katta xaritada ko‘rish
              </button>
              <a
                href={`https://earth.google.com/web/@${store.lat},${store.lng},600a,1200d,35y,0h,45t,0r`}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5"
              >
                <Globe className="w-3.5 h-3.5 text-emerald-600" />
                Google Earth 3D
              </a>
            </div>
          </section>

          {/* Error report */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
            <button
              type="button"
              onClick={() => setReportOpen((v) => !v)}
              className="w-full flex items-center justify-between text-sm font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <Flag className="w-4 h-4 text-amber-600" />
                Xatolik haqida xabar yuborish
              </span>
              <span className="text-xs text-slate-400">{reportOpen ? 'Yopish' : 'Ochish'}</span>
            </button>

            {reportOpen && (
              <form onSubmit={onSubmitReport} className="space-y-3 pt-2">
                {reportSuccess ? (
                  <p className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">
                    Xabaringiz adminga yuborildi. Rahmat!
                  </p>
                ) : (
                  <>
                    <textarea
                      rows={2}
                      value={reportMessage}
                      onChange={(e) => setReportMessage(e.target.value)}
                      placeholder="Masalan: Telefon raqami yoki ish vaqti o‘zgargan..."
                      className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                    />
                    {reportError && (
                      <p className="text-xs text-red-600 flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5" /> {reportError}
                      </p>
                    )}
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold cursor-pointer"
                    >
                      {user ? 'Xabar yuborish' : 'Kirish va yuborish'}
                    </button>
                  </>
                )}
              </form>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
