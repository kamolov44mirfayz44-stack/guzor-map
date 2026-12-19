import React, { useEffect, useState } from 'react';
import { CheckCircle2, LogIn, PlusCircle, Send } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { fetchMyStoreRequests, submitStoreRequest } from '../lib/db';
import { GENERATED_ASSETS, GUZOR_CENTER, type StoreRequest } from '../types';
import { CoordinatePickerMap } from '../components/CoordinatePickerMap';

const PRESET_PHOTOS = [
  { label: 'Supermarket', url: GENERATED_ASSETS.supermarket },
  { label: 'Dorixona', url: GENERATED_ASSETS.pharmacy },
  { label: 'Kafe', url: GENERATED_ASSETS.cafe },
  { label: 'Elektronika', url: GENERATED_ASSETS.electronics },
];

export function AddStoreRequestPage() {
  const { user, categories, handleSignIn } = useApp();

  const [storeName, setStoreName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [phone, setPhone] = useState('+998 ');
  const [address, setAddress] = useState('');
  const [categoryId, setCategoryId] = useState(categories[0]?.id || 'cat_oziq_ovqat');
  const [workingHoursSummary, setWorkingHoursSummary] = useState('Dushanba–Shanba 09:00–21:00');
  const [imageUrl, setImageUrl] = useState('');
  const [description, setDescription] = useState('');
  const [lat, setLat] = useState(GUZOR_CENTER.lat);
  const [lng, setLng] = useState(GUZOR_CENTER.lng);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedId, setSubmittedId] = useState<string | null>(null);
  const [myRequests, setMyRequests] = useState<StoreRequest[]>([]);

  useEffect(() => {
    if (!user) {
      setMyRequests([]);
      return;
    }
    setOwnerName((prev) => prev || user.displayName || '');
    fetchMyStoreRequests(user.uid)
      .then(setMyRequests)
      .catch(() => {});
  }, [user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      await handleSignIn();
      return;
    }
    if (storeName.trim().length < 2 || ownerName.trim().length < 2 || address.trim().length < 3 || phone.trim().length < 5) {
      setError('Iltimos, do‘kon nomi, egasi ismi, telefon raqami va manzilini to‘liq kiriting.');
      return;
    }

    const cat = categories.find((c) => c.id === categoryId) || categories[0];
    setSubmitting(true);
    setError(null);

    try {
      const id = await submitStoreRequest(user.uid, {
        storeName,
        ownerName,
        phone,
        address,
        categoryId: cat.id,
        categoryName: cat.name,
        workingHoursSummary,
        imageUrl,
        lat,
        lng,
        description,
      });
      setSubmittedId(id);
      setStoreName('');
      setAddress('');
      setDescription('');
      const updated = await fetchMyStoreRequests(user.uid);
      setMyRequests(updated);
    } catch {
      setError('Ariza yuborishda xatolik yuz berdi. Qayta urinib ko‘ring.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8 pb-24">
      <div className="space-y-2">
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
          Do‘koningizni GUZOR MAP ga qo‘shing
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Do‘kon egasi sifatida ma’lumotlarni yuboring. Administrator tekshirib tasdiqlagandan so‘ng do‘kon ommaviy xaritada va qidiruvda paydo bo‘ladi.
        </p>
      </div>

      {!user && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Ariza yuborish uchun tizimga kiring
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Arizangiz holatini kuzatish va xavfsizlikni ta’minlash uchun Google hisobingiz bilan kiring.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleSignIn()}
            className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            Google bilan kirish
          </button>
        </div>
      )}

      {submittedId && (
        <div className="p-5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 flex items-start gap-3">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="text-sm font-bold text-emerald-900 dark:text-emerald-200">
              Arizangiz muvaffaqiyatli yuborildi!
            </p>
            <p className="text-xs text-emerald-700 dark:text-emerald-300">
              Admin tekshiruvidan so‘ng do‘koningiz GUZOR MAP katalogi va xaritasiga qo‘shiladi.
            </p>
          </div>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 space-y-5"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Do‘kon nomi *
            </label>
            <input
              type="text"
              required
              value={storeName}
              onChange={(e) => setStoreName(e.target.value)}
              placeholder="Masalan: Ishonch Market"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Egasi ismi *
            </label>
            <input
              type="text"
              required
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
              placeholder="Ism familiyangiz"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Telefon raqami *
            </label>
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+998 90 123 45 67"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono-tabular"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Kategoriya *
            </label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Aniq manzil *
          </label>
          <input
            type="text"
            required
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Masalan: G‘uzor tumani, Mustaqillik ko‘chasi, 14-uy"
            className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Ish vaqti *
          </label>
          <input
            type="text"
            required
            value={workingHoursSummary}
            onChange={(e) => setWorkingHoursSummary(e.target.value)}
            placeholder="Masalan: Dushanba–Shanba 09:00–21:00, Yakshanba dam olish"
            className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
          />
        </div>

        <div className="space-y-2">
          <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Do‘kon rasmi (URL yoki namunaviy rasm tanlang)
          </label>
          <input
            type="text"
            value={imageUrl}
            onChange={(e) => setImageUrl(e.target.value)}
            placeholder="https://... (ixtiyoriy)"
            className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
          />
          <div className="flex flex-wrap gap-2">
            {PRESET_PHOTOS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => setImageUrl(preset.url)}
                className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-medium cursor-pointer"
              >
                {preset.label} rasmi
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Qo‘shimcha ma’lumot
          </label>
          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Do‘koningizda qanday mahsulotlar yoki xizmatlar bor?"
            className="w-full p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
          />
        </div>

        <div className="space-y-2">
          <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Xaritada joylashuvni belgilang
          </label>
          <CoordinatePickerMap
            lat={lat}
            lng={lng}
            onChange={(nextLat, nextLng) => {
              setLat(nextLat);
              setLng(nextLng);
            }}
          />
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full sm:w-auto min-h-[48px] px-7 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          {user ? <Send className="w-4 h-4" /> : <PlusCircle className="w-4 h-4" />}
          {submitting
            ? 'Yuborilmoqda...'
            : user
              ? 'Arizani yuborish'
              : 'Kirish va yuborish'}
        </button>
      </form>

      {/* User's Submitted Requests */}
      {user && myRequests.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Siz yuborgan arizalar
          </h2>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-100 dark:divide-slate-800">
            {myRequests.map((r) => (
              <div key={r.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-slate-900 dark:text-white">
                    {r.storeName}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {r.categoryName} · {r.address}
                  </p>
                  {r.adminNote && (
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                      Admin izohi: {r.adminNote}
                    </p>
                  )}
                </div>
                <span
                  className={`text-xs font-bold whitespace-nowrap ${
                    r.status === 'approved'
                      ? 'text-emerald-600'
                      : r.status === 'rejected'
                        ? 'text-red-600'
                        : 'text-amber-600'
                  }`}
                >
                  {r.status === 'approved'
                    ? 'TASDIQLANDI'
                    : r.status === 'rejected'
                      ? 'RAD ETILDI'
                      : 'TEKSHIRILMOQDA'}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
