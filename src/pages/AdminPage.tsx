import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Crown,
  Edit3,
  Eye,
  EyeOff,
  FileCheck2,
  Flag,
  FolderKanban,
  KeyRound,
  LayoutDashboard,
  LayoutTemplate,
  Lock,
  LogIn,
  LogOut,
  Megaphone,
  Menu,
  Plus,
  RefreshCw,
  Rocket,
  Search,
  Settings,
  ShieldCheck,
  Store as StoreIcon,
  Trash2,
  Trophy,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  adminAddStoreImage,
  adminApproveStoreRequest,
  adminAssignRole,
  adminCreateAnnouncement,
  adminDeleteAnnouncement,
  adminDeleteCategory,
  adminDeleteStore,
  adminDeleteStoreImage,
  adminFetchErrorReports,
  adminFetchRoles,
  adminFetchStoreRequests,
  adminFetchUsers,
  adminRejectStoreRequest,
  adminResolveErrorReport,
  adminSaveCategory,
  adminSaveSiteSettings,
  adminSaveStore,
  adminSeedDefaultCategories,
  adminSeedInitialCatalog,
  fetchAllStoresAdmin,
  fetchStoreImages,
} from '../lib/db';
import { computeStoreStatus, createDefaultWeekDays, DAY_LABELS_UZ, DAY_ORDER } from '../lib/hours';
import {
  GENERATED_ASSETS,
  GUZOR_CENTER,
  type AdminRole,
  type DayKey,
  type DaySchedule,
  type ErrorReport,
  type OpeningHours,
  type SiteSetting,
  type Store,
  type StoreImage,
  type StoreRequest,
  type UserProfile,
} from '../types';
import { CoordinatePickerMap } from '../components/CoordinatePickerMap';
import { AdminAnalyticsChart, type ChartPoint } from '../components/AdminAnalyticsChart';

type AdminTab =
  | 'dashboard'
  | 'stores'
  | 'categories'
  | 'requests'
  | 'announcements'
  | 'reports'
  | 'users'
  | 'homepage'
  | 'settings';

const PRESET_IMAGES = [
  { label: 'Supermarket', url: GENERATED_ASSETS.supermarket },
  { label: 'Dorixona', url: GENERATED_ASSETS.pharmacy },
  { label: 'Kafe', url: GENERATED_ASSETS.cafe },
  { label: 'Elektronika', url: GENERATED_ASSETS.electronics },
  { label: 'G‘uzor shahar', url: GENERATED_ASSETS.heroCity },
];

const UZ_MONTHS = [
  'Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'Iyun',
  'Iyul', 'Avgust', 'Sentabr', 'Oktabr', 'Noyabr', 'Dekabr',
];
const UZ_DAYS = ['Yakshanba', 'Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba'];

function getCurrentUzDate() {
  const now = new Date();
  const dateStr = `${now.getDate()} ${UZ_MONTHS[now.getMonth()]}, ${now.getFullYear()}`;
  const dayStr = UZ_DAYS[now.getDay()];
  return { dateStr, dayStr };
}

function countOpenAtHour(stores: Store[], hoursMap: Record<string, OpeningHours>, targetHour: number): number {
  const dayKey = DAY_ORDER[(new Date().getDay() + 6) % 7];
  let count = 0;
  for (const s of stores) {
    if (s.manualStatus === 'temporarily_closed') continue;
    if (s.manualStatus === 'always_open') {
      count++;
      continue;
    }
    const h = hoursMap[s.id];
    if (!h || h.isUnknown) continue;
    if (h.is24_7) {
      count++;
      continue;
    }
    const sched = h.days?.[dayKey];
    if (!sched || sched.closed || !sched.open || !sched.close) continue;
    const [oh, om] = sched.open.split(':').map(Number);
    const [ch, cm] = sched.close.split(':').map(Number);
    if (Number.isNaN(oh) || Number.isNaN(ch)) continue;
    const startMin = oh * 60 + (om || 0);
    const endMin = ch * 60 + (cm || 0);
    const curMin = targetHour * 60;
    if (endMin > startMin) {
      if (curMin >= startMin && curMin < endMin) count++;
    } else if (endMin < startMin) {
      if (curMin >= startMin || curMin < endMin) count++;
    }
  }
  return count;
}

export function AdminPage() {
  const {
    user,
    isAdmin,
    isSuperAdmin,
    stores: publicStores,
    categories,
    hoursMap,
    announcements,
    siteSettings,
    handleSignIn,
    refreshPublicData,
    navigate,
  } = useApp();

  // Passcode authentication state (token held strictly in memory, never localStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [envConfigured, setEnvConfigured] = useState(false);
  const [passInput, setPassInput] = useState('');
  const [passConfirm, setPassConfirm] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // Navigation & UI state
  const [tab, setTab] = useState<AdminTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');

  // Admin data state
  const [allStores, setAllStores] = useState<Store[]>([]);
  const [requests, setRequests] = useState<StoreRequest[]>([]);
  const [usersList, setUsersList] = useState<UserProfile[]>([]);
  const [adminRoles, setAdminRoles] = useState<AdminRole[]>([]);
  const [errorReports, setErrorReports] = useState<ErrorReport[]>([]);
  const [loadingAdmin, setLoadingAdmin] = useState(false);
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Store Form Modal State
  const [editingStoreId, setEditingStoreId] = useState<string | null>(null);
  const [storeFormOpen, setStoreFormOpen] = useState(false);
  const [stName, setStName] = useState('');
  const [stCategoryId, setStCategoryId] = useState(categories[0]?.id || 'cat_oziq_ovqat');
  const [stAddress, setStAddress] = useState('');
  const [stPhone, setStPhone] = useState('+998 ');
  const [stOwnerName, setStOwnerName] = useState('');
  const [stDescription, setStDescription] = useState('');
  const [stServicesText, setStServicesText] = useState('');
  const [stImageUrl, setStImageUrl] = useState('');
  const [stLat, setStLat] = useState(GUZOR_CENTER.lat);
  const [stLng, setStLng] = useState(GUZOR_CENTER.lng);
  const [stStatus, setStStatus] = useState<'approved' | 'pending' | 'rejected'>('approved');
  const [stVerif, setStVerif] = useState<'verified' | 'pending_review'>('verified');
  const [stManualStatus, setStManualStatus] = useState<'auto' | 'temporarily_closed' | 'always_open'>('auto');
  const [stFeatured, setStFeatured] = useState(false);

  // Opening Hours Editor State
  const [hr247, setHr247] = useState(false);
  const [hrUnknown, setHrUnknown] = useState(false);
  const [hrLunchStart, setHrLunchStart] = useState('');
  const [hrLunchEnd, setHrLunchEnd] = useState('');
  const [hrHolidayNote, setHrHolidayNote] = useState('');
  const [hrDays, setHrDays] = useState<Record<DayKey, DaySchedule>>(() => createDefaultWeekDays());

  // Gallery inside store editor
  const [storeGallery, setStoreGallery] = useState<StoreImage[]>([]);
  const [newGalleryUrl, setNewGalleryUrl] = useState('');
  const [newGalleryCaption, setNewGalleryCaption] = useState('');

  // Category Form State
  const [catEditId, setCatEditId] = useState<string | null>(null);
  const [catName, setCatName] = useState('');
  const [catSlug, setCatSlug] = useState('');
  const [catIcon, setCatIcon] = useState('Store');
  const [catDesc, setCatDesc] = useState('');
  const [catOrder, setCatOrder] = useState(15);

  // Homepage Settings State
  const [homeDraft, setHomeDraft] = useState<SiteSetting>(siteSettings);
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [annStoreId, setAnnStoreId] = useState('');

  // Role Form State
  const [roleUid, setRoleUid] = useState('');
  const [roleEmail, setRoleEmail] = useState('');
  const [roleLevel, setRoleLevel] = useState<'moderator' | 'super_admin'>('moderator');

  // Password Change State
  const [newAdminPass, setNewAdminPass] = useState('');
  const [rejectNotes, setRejectNotes] = useState<Record<string, string>>({});

  useEffect(() => {
    setHomeDraft(siteSettings);
  }, [siteSettings]);

  // Check server admin passcode status
  useEffect(() => {
    let active = true;
    fetch('/api/admin/status')
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        setNeedsSetup(Boolean(data?.needsSetup));
        setEnvConfigured(Boolean(data?.envConfigured));
      })
      .catch(() => {
        if (active) setNeedsSetup(false);
      })
      .finally(() => {
        if (active) setAuthChecking(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const loadAdminData = useCallback(async () => {
    if (!adminToken) return;
    if (!isAdmin) {
      // Show live catalog stores even before Google write auth is linked
      setAllStores(publicStores);
      return;
    }
    setLoadingAdmin(true);
    setErrorMsg(null);
    try {
      const [storesRes, reqsRes, usersRes, rolesRes, repsRes] = await Promise.all([
        fetchAllStoresAdmin(),
        adminFetchStoreRequests(),
        adminFetchUsers(),
        adminFetchRoles(),
        adminFetchErrorReports(),
      ]);
      setAllStores(storesRes.length > 0 ? storesRes : publicStores);
      setRequests(reqsRes);
      setUsersList(usersRes);
      setAdminRoles(rolesRes);
      setErrorReports(repsRes);
    } catch (err) {
      console.error('Admin load error:', err);
      setAllStores(publicStores);
      setErrorMsg('Firestore ma’lumotlarini yuklashda xatolik yuz berdi. Google admin hisobingiz ulanganini tekshiring.');
    } finally {
      setLoadingAdmin(false);
    }
  }, [adminToken, isAdmin, publicStores]);

  useEffect(() => {
    if (adminToken) {
      void loadAdminData();
    }
  }, [adminToken, loadAdminData]);

  const effectiveStores = allStores.length > 0 ? allStores : publicStores;

  const filteredStores = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return effectiveStores;
    return effectiveStores.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.categoryName.toLowerCase().includes(q) ||
        s.address.toLowerCase().includes(q),
    );
  }, [effectiveStores, globalSearch]);

  const kpis = useMemo(() => {
    let openCount = 0;
    let closedCount = 0;
    let unknownCount = 0;
    let unverifiedCount = 0;
    for (const s of effectiveStores) {
      const comp = computeStoreStatus(s, hoursMap[s.id] || null);
      if (comp.code === 'open') openCount++;
      else if (comp.code === 'closed') closedCount++;
      else if (comp.code === 'unknown') unknownCount++;
      if (s.verificationStatus === 'pending_review' || s.status === 'pending') {
        unverifiedCount++;
      }
    }
    const pendingRequests = requests.filter((r) => r.status === 'pending').length;
    const openReports = errorReports.filter((r) => r.status === 'open').length;
    return {
      totalStores: effectiveStores.length,
      openCount,
      closedCount,
      unknownCount,
      unverifiedCount,
      totalUsers: usersList.length,
      pendingRequests,
      openReports,
      totalNotifs: pendingRequests + openReports,
    };
  }, [effectiveStores, hoursMap, requests, errorReports, usersList]);

  const topCategories = useMemo(() => {
    const counts = new Map<string, { id: string; name: string; count: number }>();
    for (const cat of categories) {
      counts.set(cat.id, { id: cat.id, name: cat.name, count: 0 });
    }
    for (const s of effectiveStores) {
      const prev = counts.get(s.categoryId) || {
        id: s.categoryId,
        name: s.categoryName,
        count: 0,
      };
      prev.count += 1;
      counts.set(s.categoryId, prev);
    }
    return [...counts.values()].sort((a, b) => b.count - a.count).slice(0, 5);
  }, [categories, effectiveStores]);

  const chartModes = useMemo(() => {
    const hours = [6, 8, 10, 12, 14, 16, 18, 20, 22];
    const hourlyPoints: ChartPoint[] = hours.map((h) => ({
      label: `${String(h).padStart(2, '0')}:00`,
      value: countOpenAtHour(effectiveStores, hoursMap, h),
    }));
    const catPoints: ChartPoint[] = topCategories.map((c) => ({
      label: c.name.split(' ')[0],
      value: c.count,
    }));
    const statusPoints: ChartPoint[] = [
      { label: 'Ochiq', value: kpis.openCount },
      { label: 'Yopiq', value: kpis.closedCount },
      { label: 'Noma’lum', value: kpis.unknownCount },
      { label: 'Tekshiruvda', value: kpis.unverifiedCount },
    ];
    return [
      { id: 'hourly', label: 'Soatlik jadval', points: hourlyPoints, unit: 'ta ochiq' },
      { id: 'cats', label: 'Kategoriyalar', points: catPoints, unit: 'ta obyekt' },
      { id: 'status', label: 'Holatlar', points: statusPoints, unit: 'ta' },
    ];
  }, [effectiveStores, hoursMap, topCategories, kpis]);

  const notify = (msg: string) => {
    setBannerMsg(msg);
    window.setTimeout(() => setBannerMsg(null), 4000);
  };

  const ensureGoogleWrite = (): boolean => {
    if (!user || !isAdmin) {
      setErrorMsg('Ma’lumotlar bazasiga yozish uchun yuqoridagi «Google bilan ulanish» tugmasi orqali admin hisobingizni ulang.');
      return false;
    }
    return true;
  };

  const handlePasscodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    const trimmed = passInput.trim();
    if (!trimmed) {
      setLoginError('Iltimos, parolni kiriting.');
      return;
    }
    if (needsSetup) {
      if (trimmed.length < 6) {
        setLoginError('Parol kamida 6 ta belgidan iborat bo‘lishi kerak.');
        return;
      }
      if (trimmed !== passConfirm.trim()) {
        setLoginError('Parollar bir xil emas.');
        return;
      }
    }

    setLoginBusy(true);
    try {
      const endpoint = needsSetup ? '/api/admin/setup' : '/api/admin/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data?.needsSetup) setNeedsSetup(true);
        throw new Error(data?.error || 'Kirishda xatolik yuz berdi.');
      }
      setNeedsSetup(false);
      setAdminToken(data.token);
      setPassInput('');
      setPassConfirm('');
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Xatolik yuz berdi.');
    } finally {
      setLoginBusy(false);
    }
  };

  const openNewStoreForm = () => {
    setEditingStoreId(null);
    setStName('');
    setStCategoryId(categories[0]?.id || 'cat_oziq_ovqat');
    setStAddress('');
    setStPhone('+998 ');
    setStOwnerName('');
    setStDescription('');
    setStServicesText('');
    setStImageUrl('');
    setStLat(GUZOR_CENTER.lat);
    setStLng(GUZOR_CENTER.lng);
    setStStatus('approved');
    setStVerif('verified');
    setStManualStatus('auto');
    setStFeatured(false);
    setHr247(false);
    setHrUnknown(false);
    setHrLunchStart('');
    setHrLunchEnd('');
    setHrHolidayNote('');
    setHrDays(createDefaultWeekDays());
    setStoreGallery([]);
    setStoreFormOpen(true);
  };

  const openEditStoreForm = async (store: Store) => {
    setEditingStoreId(store.id);
    setStName(store.name);
    setStCategoryId(store.categoryId);
    setStAddress(store.address);
    setStPhone(store.phone);
    setStOwnerName(store.ownerName || '');
    setStDescription(store.description || '');
    setStServicesText((store.services || []).join(', '));
    setStImageUrl(store.coverImageUrl || '');
    setStLat(store.lat);
    setStLng(store.lng);
    setStStatus(store.status);
    setStVerif(store.verificationStatus);
    setStManualStatus(store.manualStatus);
    setStFeatured(Boolean(store.featured));

    const h = hoursMap[store.id];
    setHr247(Boolean(h?.is24_7));
    setHrUnknown(Boolean(h?.isUnknown));
    setHrLunchStart(h?.lunchBreakStart || '');
    setHrLunchEnd(h?.lunchBreakEnd || '');
    setHrHolidayNote(h?.specialHolidayNote || '');
    setHrDays(h?.days || createDefaultWeekDays());
    setStoreFormOpen(true);

    try {
      const imgs = await fetchStoreImages(store.id);
      setStoreGallery(imgs);
    } catch {
      setStoreGallery([]);
    }
  };

  const handleSaveStore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ensureGoogleWrite() || !user) return;
    setErrorMsg(null);
    const cat = categories.find((c) => c.id === stCategoryId) || categories[0];
    try {
      await adminSaveStore(
        user.uid,
        {
          id: editingStoreId || undefined,
          name: stName,
          categoryId: cat.id,
          categoryName: cat.name,
          address: stAddress,
          phone: stPhone,
          description: stDescription,
          lat: Number(stLat),
          lng: Number(stLng),
          coverImageUrl: stImageUrl,
          services: stServicesText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          status: stStatus,
          verificationStatus: stVerif,
          manualStatus: stManualStatus,
          featured: stFeatured,
          ownerName: stOwnerName,
        },
        {
          is24_7: hr247,
          isUnknown: hrUnknown,
          lunchBreakStart: hrLunchStart,
          lunchBreakEnd: hrLunchEnd,
          specialHolidayNote: hrHolidayNote,
          days: hrDays,
        },
      );
      setStoreFormOpen(false);
      await Promise.all([loadAdminData(), refreshPublicData()]);
      notify(editingStoreId ? 'Do‘kon yangilandi.' : 'Yangi do‘kon saqlandi.');
    } catch {
      setErrorMsg('Do‘konni saqlashda xatolik yuz berdi. Maydonlarni tekshiring.');
    }
  };

  const uzDate = getCurrentUzDate();

  // --- PASSCODE LOCK SCREEN ---
  if (authChecking) {
    return (
      <div className="min-h-screen bg-[#070A1A] text-white flex items-center justify-center p-6">
        <div className="flex items-center gap-3 text-sm text-slate-300">
          <RefreshCw className="w-5 h-5 animate-spin text-violet-400" />
          Admin panel tekshirilmoqda...
        </div>
      </div>
    );
  }

  if (!adminToken) {
    return (
      <div className="min-h-screen bg-[#070A1A] text-white relative overflow-hidden flex items-center justify-center p-4">
        {/* Ambient radial lights */}
        <div className="pointer-events-none absolute -top-32 -left-24 w-[420px] h-[420px] rounded-full bg-violet-600/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 -right-24 w-[420px] h-[420px] rounded-full bg-emerald-500/15 blur-3xl" />

        <motion.div
          initial={{ opacity: 0, y: 18, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
          className="relative z-10 w-full max-w-md rounded-3xl bg-[#111530]/95 backdrop-blur-xl border border-white/10 p-7 sm:p-9 shadow-2xl shadow-black/50 space-y-6"
        >
          <div className="flex flex-col items-center text-center space-y-3">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-violet-600 to-fuchsia-500 flex items-center justify-center shadow-lg shadow-violet-600/35">
              <Crown className="w-8 h-8 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-white">
                GUZOR MAP
              </h1>
              <p className="text-xs font-medium text-violet-300 mt-0.5">
                Admin Panel · Xavfsiz kirish
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-white/[0.04] border border-white/[0.07] p-4 text-xs text-slate-300 leading-relaxed">
            {needsSetup ? (
              <p>
                Birinchi marta kirish: Admin panel uchun shaxsiy parol yarating. Parol serverda shifrlangan holda saqlanadi.
              </p>
            ) : (
              <p>
                Boshqaruv paneliga kirish uchun administrator parolini kiriting.
              </p>
            )}
          </div>

          <form onSubmit={handlePasscodeSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">
                {needsSetup ? 'Yangi admin paroli' : 'Admin paroli'}
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type={showPass ? 'text' : 'password'}
                  autoFocus
                  required
                  value={passInput}
                  onChange={(e) => setPassInput(e.target.value)}
                  placeholder="Parolni kiriting..."
                  className="w-full min-h-[48px] pl-10 pr-11 rounded-xl bg-[#090D22] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label="Parolni ko‘rsatish"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {needsSetup && (
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300">
                  Parolni tasdiqlang
                </label>
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  value={passConfirm}
                  onChange={(e) => setPassConfirm(e.target.value)}
                  placeholder="Parolni qayta kiriting..."
                  className="w-full min-h-[48px] px-4 rounded-xl bg-[#090D22] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500"
                />
              </div>
            )}

            {loginError && (
              <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/30 text-xs text-red-200">
                {loginError}
              </div>
            )}

            <button
              type="submit"
              disabled={loginBusy}
              className="btn-sheen w-full min-h-[48px] rounded-xl bg-gradient-to-r from-violet-600 to-indigo-500 hover:from-violet-500 hover:to-indigo-400 disabled:opacity-60 text-white text-sm font-bold shadow-lg shadow-violet-600/30 inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              <KeyRound className="w-4 h-4" />
              {loginBusy
                ? 'Tekshirilmoqda...'
                : needsSetup
                  ? 'Parolni o‘rnatish va kirish'
                  : 'Admin Panelga kirish'}
            </button>
          </form>

          <button
            type="button"
            onClick={() => navigate('/')}
            className="w-full flex items-center justify-center gap-1.5 text-xs text-slate-400 hover:text-white transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Asosiy saytga qaytish
          </button>
        </motion.div>
      </div>
    );
  }

  const navItems: { id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number }[] = [
    { id: 'dashboard', label: 'Boshqaruv Paneli', icon: LayoutDashboard },
    { id: 'stores', label: 'Do‘konlar', icon: StoreIcon, badge: kpis.totalStores },
    { id: 'categories', label: 'Kategoriyalar', icon: FolderKanban },
    { id: 'requests', label: 'Arizalar', icon: FileCheck2, badge: kpis.pendingRequests || undefined },
    { id: 'announcements', label: 'E’lonlar', icon: Megaphone },
    { id: 'reports', label: 'Xatolik xabarlari', icon: Flag, badge: kpis.openReports || undefined },
    { id: 'users', label: 'Foydalanuvchilar', icon: Users },
    { id: 'homepage', label: 'Bosh sahifa', icon: LayoutTemplate },
    { id: 'settings', label: 'Sozlamalar', icon: Settings },
  ];

  const handleSelectTab = (next: AdminTab) => {
    setTab(next);
    setMobileMenuOpen(false);
  };

  const sidebarContent = (
    <div className="h-full flex flex-col justify-between p-4 gap-6">
      <div className="space-y-6">
        {/* Brand */}
        <button
          type="button"
          onClick={() => handleSelectTab('dashboard')}
          className="w-full flex items-center gap-3 px-2 py-1 text-left cursor-pointer"
        >
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-fuchsia-500 via-violet-600 to-indigo-600 flex items-center justify-center shadow-lg shadow-violet-600/35 shrink-0">
            <Crown className="w-5 h-5 text-white" />
          </div>
          <div className="min-w-0">
            <p className="text-base font-extrabold text-white tracking-tight truncate">
              GUZOR MAP
            </p>
            <p className="text-[11px] text-slate-400 truncate">Admin Panel</p>
          </div>
        </button>

        {/* Nav Links */}
        <nav className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectTab(item.id)}
                className={`relative w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                  active ? 'text-white font-semibold' : 'text-slate-300/80 hover:text-white hover:bg-white/[0.04]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="admin-sidebar-active"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-500 shadow-lg shadow-violet-600/35"
                  />
                )}
                <span className="relative z-10 flex items-center gap-3 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span
                    className={`relative z-10 text-[11px] font-mono-tabular px-1.5 py-0.5 rounded-md ${
                      active ? 'bg-white/20 text-white' : 'bg-white/[0.07] text-slate-300'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => {
              setAdminToken(null);
              setMobileMenuOpen(false);
            }}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-rose-300/90 hover:text-rose-200 hover:bg-rose-500/10 transition-colors cursor-pointer mt-2"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Tizimdan Chiqish</span>
          </button>
        </nav>
      </div>

      {/* Bottom brand card */}
      <div className="rounded-2xl bg-gradient-to-b from-violet-600/20 to-indigo-950/60 border border-violet-500/25 p-4 text-center space-y-3">
        <div className="w-10 h-10 mx-auto rounded-xl bg-violet-500/20 flex items-center justify-center">
          <Rocket className="w-5 h-5 text-violet-300" />
        </div>
        <p className="text-[11px] leading-relaxed text-slate-300">
          G‘uzor tumanidagi barcha do‘kon va xizmatlar bir nazoratda!
        </p>
        <button
          type="button"
          onClick={() => navigate('/')}
          className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 text-white text-xs font-bold shadow-md shadow-violet-600/30 transition-all cursor-pointer"
        >
          GUZOR MAP v1.0
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#070A1A] text-white flex overflow-x-clip">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 bg-[#0C1024] border-r border-white/[0.06] sticky top-0 h-screen overflow-y-auto">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 z-50 lg:hidden bg-black/70 backdrop-blur-sm flex"
          >
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
              onClick={(e) => e.stopPropagation()}
              className="w-64 bg-[#0C1024] h-full border-r border-white/10 overflow-y-auto"
            >
              {sidebarContent}
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Utility Header */}
        <header className="sticky top-0 z-30 h-16 px-4 sm:px-6 bg-[#070A1A]/90 backdrop-blur-xl border-b border-white/[0.06] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-1 max-w-md">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Menyu"
              className="lg:hidden p-2 rounded-xl bg-white/[0.05] hover:bg-white/10 text-white cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (tab !== 'stores') setTab('stores');
              }}
              className="relative flex-1"
            >
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Do‘kon, kategoriya yoki manzil qidirish..."
                className="w-full h-10 pl-10 pr-4 rounded-xl bg-[#111530] border border-white/[0.08] text-xs sm:text-sm text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-500"
              />
            </form>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            {!isAdmin && (
              <button
                type="button"
                onClick={() => void handleSignIn()}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600/20 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-600/30 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                <LogIn className="w-3.5 h-3.5" />
                Google bilan ulanish
              </button>
            )}

            <button
              type="button"
              onClick={() => setTab(kpis.pendingRequests > 0 ? 'requests' : 'reports')}
              aria-label="Bildirishnomalar"
              className="relative w-10 h-10 rounded-xl bg-[#111530] border border-white/[0.08] hover:bg-white/[0.08] flex items-center justify-center transition-colors cursor-pointer"
            >
              <Bell className="w-4 h-4 text-slate-200" />
              {kpis.totalNotifs > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center font-mono-tabular">
                  {kpis.totalNotifs}
                </span>
              )}
            </button>

            <div className="flex items-center gap-2.5 pl-2 pr-3 py-1.5 rounded-xl bg-[#111530] border border-white/[0.08]">
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-violet-500 to-blue-500 flex items-center justify-center text-xs font-extrabold text-white shrink-0">
                A
              </div>
              <div className="hidden sm:block leading-tight">
                <p className="text-xs font-bold text-white">
                  {user?.displayName?.split(' ')[0] || 'Admin'}
                </p>
                <p className="text-[10px] text-emerald-400 font-medium">
                  Faol sessiya
                </p>
              </div>
            </div>
          </div>
        </header>

        {/* Main Workspace Body */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-6 max-w-[1440px] w-full mx-auto">
          {bannerMsg && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              className="p-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-500/35 text-sm text-emerald-200 flex items-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
              {bannerMsg}
            </motion.div>
          )}
          {errorMsg && (
            <div className="p-3.5 rounded-2xl bg-rose-500/15 border border-rose-500/35 text-sm text-rose-200 flex items-center justify-between gap-3">
              <span>{errorMsg}</span>
              <button
                type="button"
                onClick={() => setErrorMsg(null)}
                className="text-rose-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* TAB: DASHBOARD OVERVIEW */}
          {tab === 'dashboard' && (
            <div className="space-y-6">
              {/* Greeting Row */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                    Assalomu alaykum, Admin!
                  </h1>
                  <p className="text-sm text-slate-400 mt-1">
                    Bugungi kuningiz muvaffaqiyatli o‘tsin! GUZOR MAP nazorat markazi tayyor.
                  </p>
                </div>
                <div className="flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-[#111530] border border-white/[0.08] w-fit">
                  <div className="w-9 h-9 rounded-xl bg-violet-600/20 text-violet-300 flex items-center justify-center">
                    <Calendar className="w-4 h-4" />
                  </div>
                  <div className="leading-tight">
                    <p className="text-xs font-bold text-white font-mono-tabular">
                      {uzDate.dateStr}
                    </p>
                    <p className="text-[11px] text-slate-400">{uzDate.dayStr}</p>
                  </div>
                </div>
              </div>

              {/* 4 Vibrant Gradient KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                {[
                  {
                    title: 'Tasdiqlangan do‘konlar',
                    value: kpis.totalStores,
                    sub: 'Barcha obyektlar',
                    grad: 'from-blue-600/85 via-indigo-700/75 to-[#111530]',
                    iconBg: 'bg-blue-500/35',
                    Icon: StoreIcon,
                    onClick: () => setTab('stores'),
                  },
                  {
                    title: 'Hozir ochiq joylar',
                    value: kpis.openCount,
                    sub: 'Toshkent vaqti bo‘yicha',
                    grad: 'from-emerald-600/80 via-teal-800/70 to-[#0C1D25]',
                    iconBg: 'bg-emerald-500/35',
                    Icon: Clock,
                    onClick: () => setTab('stores'),
                  },
                  {
                    title: 'Kutilayotgan arizalar',
                    value: kpis.pendingRequests,
                    sub: 'Tasdiqlash kutilmoqda',
                    grad: 'from-amber-600/80 via-orange-800/65 to-[#1E1418]',
                    iconBg: 'bg-amber-500/35',
                    Icon: FileCheck2,
                    onClick: () => setTab('requests'),
                  },
                  {
                    title: 'Kategoriyalar soni',
                    value: categories.length,
                    sub: 'Faol yo‘nalishlar',
                    grad: 'from-pink-600/80 via-rose-800/65 to-[#211022]',
                    iconBg: 'bg-pink-500/35',
                    Icon: FolderKanban,
                    onClick: () => setTab('categories'),
                  },
                ].map((card, i) => {
                  const Icon = card.Icon;
                  return (
                    <motion.button
                      key={card.title}
                      type="button"
                      initial={{ opacity: 0, y: 14 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.35, delay: i * 0.05 }}
                      whileHover={{ y: -3, scale: 1.01 }}
                      onClick={card.onClick}
                      className={`relative overflow-hidden text-left rounded-3xl bg-gradient-to-br ${card.grad} border border-white/10 p-5 sm:p-6 shadow-xl shadow-black/25 cursor-pointer group`}
                    >
                      <Icon
                        aria-hidden="true"
                        className="absolute -right-3 -bottom-3 w-24 h-24 text-white/[0.08] transition-transform duration-300 group-hover:scale-110"
                      />
                      <div className="relative z-10 space-y-4">
                        <div className={`w-11 h-11 rounded-2xl ${card.iconBg} flex items-center justify-center backdrop-blur-sm`}>
                          <Icon className="w-5 h-5 text-white" />
                        </div>
                        <div>
                          <p className="text-3xl font-extrabold font-mono-tabular text-white">
                            {card.value}
                          </p>
                          <p className="text-xs font-semibold text-white/90 mt-1">
                            {card.title}
                          </p>
                          <p className="text-[11px] text-white/65 mt-0.5">
                            {card.sub}
                          </p>
                        </div>
                      </div>
                    </motion.button>
                  );
                })}
              </div>

              {/* Analytics Chart + Top Active Categories */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
                <div className="xl:col-span-8">
                  <AdminAnalyticsChart
                    title="Platforma Statistikasi"
                    subtitle="Real ish vaqti jadvali va kategoriya taqsimoti bo‘yicha"
                    modes={chartModes}
                  />
                </div>

                <div className="xl:col-span-4 rounded-3xl bg-[#111530] border border-white/[0.08] p-5 sm:p-6 shadow-xl shadow-black/25 space-y-5">
                  <div className="flex items-center gap-2.5">
                    <Trophy className="w-5 h-5 text-amber-400" />
                    <h3 className="text-base sm:text-lg font-bold text-white">
                      Eng Faol Kategoriyalar
                    </h3>
                  </div>

                  <div className="space-y-4">
                    {topCategories.slice(0, 4).map((cat, idx) => {
                      const maxCount = Math.max(1, topCategories[0]?.count || 1);
                      const pct = Math.round((cat.count / maxCount) * 100);
                      const barColors = [
                        'from-violet-500 to-indigo-400',
                        'from-blue-500 to-cyan-400',
                        'from-emerald-500 to-teal-400',
                        'from-pink-500 to-rose-400',
                      ][idx % 4];
                      const badgeColors = [
                        'bg-violet-600',
                        'bg-blue-600',
                        'bg-emerald-600',
                        'bg-pink-600',
                      ][idx % 4];
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setTab('categories')}
                          className="w-full text-left flex items-center gap-3 group cursor-pointer"
                        >
                          <span
                            className={`w-7 h-7 rounded-full ${badgeColors} text-white text-xs font-extrabold font-mono-tabular flex items-center justify-center shrink-0`}
                          >
                            {idx + 1}
                          </span>
                          <div className="flex-1 min-w-0 space-y-1.5">
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className="font-semibold text-white truncate group-hover:text-violet-300 transition-colors">
                                {cat.name}
                              </span>
                              <span className="font-mono-tabular text-slate-400 shrink-0">
                                {cat.count} ta
                              </span>
                            </div>
                            <div className="h-2 w-full rounded-full bg-white/[0.06] overflow-hidden">
                              <motion.div
                                initial={{ width: 0 }}
                                animate={{ width: `${pct}%` }}
                                transition={{ duration: 0.7, delay: idx * 0.08 }}
                                className={`h-full rounded-full bg-gradient-to-r ${barColors}`}
                              />
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Tez Boshqaruv — 5 vibrant quick-action cards */}
              <div className="space-y-3.5">
                <h3 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                  <Zap className="w-4 h-4 text-amber-400" />
                  Tez Boshqaruv
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
                  {[
                    {
                      label: 'Yangi Do‘kon Qo‘shish',
                      grad: 'from-blue-600 via-blue-700 to-indigo-900',
                      Icon: Plus,
                      onClick: openNewStoreForm,
                    },
                    {
                      label: 'Arizalarni Ko‘rish',
                      grad: 'from-emerald-600 via-teal-700 to-slate-900',
                      Icon: FileCheck2,
                      onClick: () => setTab('requests'),
                    },
                    {
                      label: 'Kategoriya Qo‘shish',
                      grad: 'from-violet-600 via-purple-700 to-indigo-950',
                      Icon: FolderKanban,
                      onClick: () => setTab('categories'),
                    },
                    {
                      label: 'E’lon Qo‘shish',
                      grad: 'from-amber-600 via-orange-700 to-stone-900',
                      Icon: Megaphone,
                      onClick: () => setTab('announcements'),
                    },
                    {
                      label: 'Sozlamalarni O‘zgartirish',
                      grad: 'from-pink-600 via-rose-700 to-slate-950',
                      Icon: Settings,
                      onClick: () => setTab('settings'),
                    },
                  ].map((act) => {
                    const Icon = act.Icon;
                    return (
                      <motion.button
                        key={act.label}
                        type="button"
                        whileHover={{ y: -3, scale: 1.02 }}
                        whileTap={{ scale: 0.97 }}
                        onClick={act.onClick}
                        className={`rounded-2xl bg-gradient-to-br ${act.grad} border border-white/10 p-4 text-left flex flex-col justify-between gap-4 min-h-[112px] shadow-lg shadow-black/20 cursor-pointer group`}
                      >
                        <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center">
                          <Icon className="w-4 h-4 text-white" />
                        </div>
                        <div className="flex items-end justify-between gap-2">
                          <span className="text-xs font-bold text-white leading-snug">
                            {act.label}
                          </span>
                          <span className="w-7 h-7 rounded-full bg-white/15 group-hover:bg-white/25 flex items-center justify-center shrink-0 transition-colors">
                            <ArrowRight className="w-3.5 h-3.5 text-white" />
                          </span>
                        </div>
                      </motion.button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB: STORES */}
          {tab === 'stores' && (
            <section className="rounded-3xl bg-[#111530] border border-white/[0.08] overflow-hidden">
              <div className="p-5 border-b border-white/[0.06] flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-white">
                    Barcha do‘konlar ({filteredStores.length})
                  </h2>
                  <p className="text-xs text-slate-400">
                    G‘uzor tumanidagi tasdiqlangan va tekshiruvdagi obyektlar
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={loadingAdmin}
                    onClick={async () => {
                      if (!ensureGoogleWrite() || !user) return;
                      setLoadingAdmin(true);
                      try {
                        const count = await adminSeedInitialCatalog(user.uid);
                        await Promise.all([loadAdminData(), refreshPublicData()]);
                        notify(
                          count > 0
                            ? `${count} ta G‘uzor do‘koni va 14 ta kategoriya bazaga saqlandi.`
                            : 'Boshlang‘ich do‘konlar bazada allaqachon mavjud.',
                        );
                      } catch {
                        setErrorMsg('Ma’lumotlarni bazaga saqlashda xatolik yuz berdi.');
                      } finally {
                        setLoadingAdmin(false);
                      }
                    }}
                    className="px-3.5 py-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20 text-xs font-semibold cursor-pointer"
                  >
                    16 ta obyektni bazaga saqlash
                  </button>
                  <button
                    type="button"
                    onClick={openNewStoreForm}
                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-500 hover:from-violet-500 hover:to-indigo-400 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Yangi do‘kon
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-white/[0.03] text-slate-400 border-b border-white/[0.06]">
                    <tr>
                      <th className="py-3.5 px-5 font-semibold">Nomi</th>
                      <th className="py-3.5 px-4 font-semibold">Kategoriya</th>
                      <th className="py-3.5 px-4 font-semibold">Telefon</th>
                      <th className="py-3.5 px-4 font-semibold">Holati</th>
                      <th className="py-3.5 px-5 font-semibold text-right">Amallar</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.05]">
                    {filteredStores.map((s) => {
                      const comp = computeStoreStatus(s, hoursMap[s.id] || null);
                      return (
                        <tr key={s.id} className="hover:bg-white/[0.03] transition-colors">
                          <td className="py-3.5 px-5">
                            <p className="font-semibold text-white">{s.name}</p>
                            <p className="text-[11px] text-slate-400 truncate max-w-[260px]">
                              {s.address}
                            </p>
                          </td>
                          <td className="py-3.5 px-4 text-slate-300">{s.categoryName}</td>
                          <td className="py-3.5 px-4 font-mono-tabular text-slate-300">{s.phone}</td>
                          <td className="py-3.5 px-4 font-semibold">
                            <span
                              className={
                                comp.code === 'open'
                                  ? 'text-emerald-400'
                                  : comp.code === 'closed'
                                    ? 'text-rose-400'
                                    : comp.code === 'pending_review'
                                      ? 'text-amber-400'
                                      : 'text-slate-400'
                              }
                            >
                              {comp.label}
                            </span>
                          </td>
                          <td className="py-3.5 px-5 text-right space-x-2 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => void openEditStoreForm(s)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/10 text-slate-200 cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              Tahrirlash
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                if (!ensureGoogleWrite()) return;
                                await adminDeleteStore(s.id);
                                await Promise.all([loadAdminData(), refreshPublicData()]);
                                notify('Do‘kon o‘chirildi.');
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-rose-300 hover:bg-rose-500/15 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              O‘chirish
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* TAB: CATEGORIES */}
          {tab === 'categories' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-5 rounded-3xl bg-[#111530] border border-white/[0.08] p-6 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-bold text-white">
                    {catEditId ? 'Kategoriyani tahrirlash' : 'Yangi kategoriya'}
                  </h2>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!ensureGoogleWrite()) return;
                      await adminSeedDefaultCategories();
                      await refreshPublicData();
                      notify('14 ta standart kategoriya bazaga yuklandi.');
                    }}
                    className="text-xs font-semibold text-emerald-400 hover:underline cursor-pointer"
                  >
                    14 ta standartni yuklash
                  </button>
                </div>

                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!ensureGoogleWrite()) return;
                    await adminSaveCategory({
                      id: catEditId || undefined,
                      name: catName,
                      slug: catSlug || catName,
                      icon: catIcon,
                      description: catDesc,
                      order: Number(catOrder),
                    });
                    setCatEditId(null);
                    setCatName('');
                    setCatSlug('');
                    setCatDesc('');
                    await refreshPublicData();
                    notify('Kategoriya saqlandi.');
                  }}
                  className="space-y-3"
                >
                  <input
                    type="text"
                    required
                    value={catName}
                    onChange={(e) => setCatName(e.target.value)}
                    placeholder="Kategoriya nomi"
                    className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#090D22] border border-white/10 text-sm text-white placeholder:text-slate-500"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={catSlug}
                      onChange={(e) => setCatSlug(e.target.value)}
                      placeholder="slug (masalan: dorixona)"
                      className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#090D22] border border-white/10 text-sm text-white placeholder:text-slate-500"
                    />
                    <input
                      type="number"
                      value={catOrder}
                      onChange={(e) => setCatOrder(Number(e.target.value))}
                      placeholder="Tartib"
                      className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#090D22] border border-white/10 text-sm text-white font-mono-tabular"
                    />
                  </div>
                  <select
                    value={catIcon}
                    onChange={(e) => setCatIcon(e.target.value)}
                    className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#090D22] border border-white/10 text-sm text-white"
                  >
                    {[
                      'ShoppingBag', 'ShoppingCart', 'Cross', 'Shirt', 'Smartphone',
                      'Coffee', 'Utensils', 'ChefHat', 'Hammer', 'Car', 'Scissors',
                      'Wrench', 'Landmark', 'Briefcase', 'Store',
                    ].map((ic) => (
                      <option key={ic} value={ic}>{ic}</option>
                    ))}
                  </select>
                  <textarea
                    rows={2}
                    value={catDesc}
                    onChange={(e) => setCatDesc(e.target.value)}
                    placeholder="Qisqacha tavsif"
                    className="w-full p-3.5 rounded-xl bg-[#090D22] border border-white/10 text-sm text-white placeholder:text-slate-500"
                  />
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-500 text-white text-xs font-semibold cursor-pointer"
                    >
                      Saqlash
                    </button>
                    {catEditId && (
                      <button
                        type="button"
                        onClick={() => {
                          setCatEditId(null);
                          setCatName('');
                          setCatSlug('');
                          setCatDesc('');
                        }}
                        className="px-4 py-2.5 rounded-xl border border-white/15 text-xs text-slate-300 cursor-pointer"
                      >
                        Bekor qilish
                      </button>
                    )}
                  </div>
                </form>
              </div>

              <div className="lg:col-span-7 rounded-3xl bg-[#111530] border border-white/[0.08] divide-y divide-white/[0.06]">
                {categories.map((cat) => (
                  <div key={cat.id} className="p-4 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold text-white">
                        {cat.order}. {cat.name}
                      </p>
                      <p className="text-xs text-slate-400">{cat.description}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setCatEditId(cat.id);
                          setCatName(cat.name);
                          setCatSlug(cat.slug);
                          setCatIcon(cat.icon);
                          setCatDesc(cat.description);
                          setCatOrder(cat.order);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/10 text-xs text-slate-200 cursor-pointer"
                      >
                        Tahrirlash
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          if (!ensureGoogleWrite()) return;
                          await adminDeleteCategory(cat.id);
                          await refreshPublicData();
                          notify('Kategoriya o‘chirildi.');
                        }}
                        className="px-2.5 py-1.5 rounded-lg text-rose-300 hover:bg-rose-500/15 text-xs cursor-pointer"
                      >
                        O‘chirish
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB: REQUESTS */}
          {tab === 'requests' && (
            <section className="rounded-3xl bg-[#111530] border border-white/[0.08] divide-y divide-white/[0.06]">
              <div className="p-5 border-b border-white/[0.06]">
                <h2 className="text-lg font-bold text-white">Do‘kon qo‘shish arizalari</h2>
              </div>
              {requests.length === 0 ? (
                <div className="p-10 text-center text-sm text-slate-400">
                  {isAdmin
                    ? 'Hozircha yangi do‘kon qo‘shish arizalari yo‘q.'
                    : 'Arizalarni ko‘rish uchun yuqoridan Google admin hisobingizni ulang.'}
                </div>
              ) : (
                requests.map((reqItem) => (
                  <div key={reqItem.id} className="p-5 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <h3 className="text-base font-bold text-white">{reqItem.storeName}</h3>
                        <p className="text-xs text-slate-400">
                          Egasi: {reqItem.ownerName} · Tel: {reqItem.phone} · Kategoriya: {reqItem.categoryName}
                        </p>
                      </div>
                      <span
                        className={`text-xs font-bold ${
                          reqItem.status === 'approved'
                            ? 'text-emerald-400'
                            : reqItem.status === 'rejected'
                              ? 'text-rose-400'
                              : 'text-amber-400'
                        }`}
                      >
                        {reqItem.status === 'approved'
                          ? 'Tasdiqlangan'
                          : reqItem.status === 'rejected'
                            ? 'Rad etilgan'
                            : 'Kutilmoqda'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-300">Manzil: {reqItem.address} · Ish vaqti: {reqItem.workingHoursSummary}</p>
                    {reqItem.status === 'pending' && (
                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2">
                        <input
                          type="text"
                          value={rejectNotes[reqItem.id] || ''}
                          onChange={(e) => setRejectNotes((prev) => ({ ...prev, [reqItem.id]: e.target.value }))}
                          placeholder="Izoh (ixtiyoriy)"
                          className="flex-1 min-h-[38px] px-3 rounded-xl bg-[#090D22] border border-white/10 text-xs text-white"
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            if (!ensureGoogleWrite() || !user) return;
                            await adminApproveStoreRequest(user.uid, reqItem, rejectNotes[reqItem.id] || 'Tasdiqlandi');
                            await Promise.all([loadAdminData(), refreshPublicData()]);
                            notify(`${reqItem.storeName} tasdiqlandi.`);
                          }}
                          className="min-h-[38px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" /> Tasdiqlash
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            if (!ensureGoogleWrite()) return;
                            await adminRejectStoreRequest(reqItem.id, rejectNotes[reqItem.id] || 'Rad etildi');
                            await loadAdminData();
                            notify('Ariza rad etildi.');
                          }}
                          className="min-h-[38px] px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" /> Rad etish
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </section>
          )}

          {/* TAB: ANNOUNCEMENTS */}
          {tab === 'announcements' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!ensureGoogleWrite() || !user) return;
                  await adminCreateAnnouncement(user.uid, {
                    title: annTitle,
                    body: annBody,
                    storeId: annStoreId,
                  });
                  setAnnTitle('');
                  setAnnBody('');
                  setAnnStoreId('');
                  await refreshPublicData();
                  notify('Yangi e’lon chop etildi.');
                }}
                className="lg:col-span-5 rounded-3xl bg-[#111530] border border-white/[0.08] p-6 space-y-3"
              >
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <Megaphone className="w-4 h-4 text-amber-400" />
                  Yangi e’lon qo‘shish
                </h2>
                <input
                  type="text"
                  required
                  value={annTitle}
                  onChange={(e) => setAnnTitle(e.target.value)}
                  placeholder="E’lon sarlavhasi"
                  className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#090D22] border border-white/10 text-sm text-white"
                />
                <textarea
                  rows={3}
                  required
                  value={annBody}
                  onChange={(e) => setAnnBody(e.target.value)}
                  placeholder="E’lon matni..."
                  className="w-full p-3.5 rounded-xl bg-[#090D22] border border-white/10 text-sm text-white"
                />
                <select
                  value={annStoreId}
                  onChange={(e) => setAnnStoreId(e.target.value)}
                  className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#090D22] border border-white/10 text-sm text-white"
                >
                  <option value="">Bog‘langan do‘kon (ixtiyoriy)</option>
                  {effectiveStores.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-600 to-orange-500 text-white text-xs font-semibold cursor-pointer"
                >
                  E’lonni chop etish
                </button>
              </form>

              <div className="lg:col-span-7 rounded-3xl bg-[#111530] border border-white/[0.08] divide-y divide-white/[0.06]">
                {announcements.length === 0 ? (
                  <p className="p-8 text-sm text-slate-400">Hozircha e’lonlar yo‘q.</p>
                ) : (
                  announcements.map((a) => (
                    <div key={a.id} className="p-5 flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-bold text-white">{a.title}</p>
                        <p className="text-xs text-slate-400 mt-1">{a.body}</p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          if (!ensureGoogleWrite()) return;
                          await adminDeleteAnnouncement(a.id);
                          await refreshPublicData();
                          notify('E’lon o‘chirildi.');
                        }}
                        className="text-rose-300 hover:underline text-xs shrink-0 cursor-pointer"
                      >
                        O‘chirish
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* TAB: REPORTS */}
          {tab === 'reports' && (
            <section className="rounded-3xl bg-[#111530] border border-white/[0.08] p-6 space-y-4">
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <Flag className="w-4 h-4 text-amber-400" />
                Xatolik haqida xabarlar ({errorReports.length})
              </h2>
              {errorReports.length === 0 ? (
                <p className="text-sm text-slate-400">
                  {isAdmin ? 'Hozircha xabarlar yo‘q.' : 'Xabarlarni ko‘rish uchun Google admin hisobingizni ulang.'}
                </p>
              ) : (
                <div className="divide-y divide-white/[0.06]">
                  {errorReports.map((rep) => (
                    <div key={rep.id} className="py-3.5 flex items-start justify-between gap-3 text-xs">
                      <div>
                        <p className="font-bold text-white">{rep.storeName}</p>
                        <p className="text-slate-300 mt-0.5">{rep.message}</p>
                      </div>
                      {rep.status === 'open' ? (
                        <button
                          type="button"
                          onClick={async () => {
                            if (!ensureGoogleWrite()) return;
                            await adminResolveErrorReport(rep.id);
                            await loadAdminData();
                            notify('Xabar hal qilingan deb belgilandi.');
                          }}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white shrink-0 cursor-pointer"
                        >
                          Hal qilindi
                        </button>
                      ) : (
                        <span className="text-emerald-400 font-semibold shrink-0">Yopilgan</span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* TAB: USERS & ROLES */}
          {tab === 'users' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 rounded-3xl bg-[#111530] border border-white/[0.08] p-6 space-y-4">
                <h2 className="text-base font-bold text-white">
                  Ro‘yxatdan o‘tgan foydalanuvchilar ({usersList.length})
                </h2>
                {usersList.length === 0 ? (
                  <p className="text-sm text-slate-400">
                    {isAdmin ? 'Foydalanuvchilar ro‘yxati bo‘sh.' : 'Foydalanuvchilarni ko‘rish uchun Google admin hisobingizni ulang.'}
                  </p>
                ) : (
                  <div className="divide-y divide-white/[0.06]">
                    {usersList.map((u) => (
                      <div key={u.uid} className="py-3 flex items-center justify-between gap-3 text-xs">
                        <div>
                          <p className="font-semibold text-white">{u.displayName}</p>
                          <p className="text-slate-400">{u.email}</p>
                        </div>
                        <span className="font-mono-tabular text-[11px] text-slate-500">
                          {u.uid.slice(0, 8)}…
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="lg:col-span-5 rounded-3xl bg-[#111530] border border-white/[0.08] p-6 space-y-4">
                <h2 className="text-base font-bold text-white">Admin rollari</h2>
                {isSuperAdmin && user ? (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      await adminAssignRole(user.uid, roleUid, roleEmail, roleLevel, true);
                      setRoleUid('');
                      setRoleEmail('');
                      await loadAdminData();
                      notify('Admin roli saqlandi.');
                    }}
                    className="space-y-3"
                  >
                    <select
                      value={roleUid}
                      onChange={(e) => {
                        const selected = usersList.find((u) => u.uid === e.target.value);
                        setRoleUid(e.target.value);
                        setRoleEmail(selected?.email || '');
                      }}
                      required
                      className="w-full min-h-[40px] px-3 rounded-xl bg-[#090D22] border border-white/10 text-xs text-white"
                    >
                      <option value="">Foydalanuvchini tanlang...</option>
                      {usersList.map((u) => (
                        <option key={u.uid} value={u.uid}>{u.displayName} ({u.email})</option>
                      ))}
                    </select>
                    <select
                      value={roleLevel}
                      onChange={(e) => setRoleLevel(e.target.value as 'moderator' | 'super_admin')}
                      className="w-full min-h-[40px] px-3 rounded-xl bg-[#090D22] border border-white/10 text-xs text-white"
                    >
                      <option value="moderator">Moderator</option>
                      <option value="super_admin">Super Admin</option>
                    </select>
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
                    >
                      Admin huquqini berish
                    </button>
                  </form>
                ) : (
                  <p className="text-xs text-slate-400">
                    Faqat Super Admin (Google hisobi ulanganda) rollarni boshqara oladi.
                  </p>
                )}

                <div className="divide-y divide-white/[0.06] pt-2">
                  {adminRoles.map((r) => (
                    <div key={r.uid} className="py-2.5 flex items-center justify-between text-xs">
                      <div>
                        <p className="font-semibold text-white">{r.email}</p>
                        <p className="text-slate-400">{r.role} · {r.active ? 'Faol' : 'Nofaol'}</p>
                      </div>
                      {isSuperAdmin && user && (
                        <button
                          type="button"
                          onClick={async () => {
                            await adminAssignRole(user.uid, r.uid, r.email, r.role, !r.active);
                            await loadAdminData();
                            notify('Rol holati yangilandi.');
                          }}
                          className="px-2.5 py-1 rounded-lg border border-white/15 text-slate-200 cursor-pointer"
                        >
                          {r.active ? 'To‘xtatish' : 'Faollashtirish'}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB: HOMEPAGE SETTINGS */}
          {tab === 'homepage' && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!ensureGoogleWrite() || !user) return;
                await adminSaveSiteSettings(user.uid, homeDraft);
                await refreshPublicData();
                notify('Bosh sahifa sozlamalari saqlandi.');
              }}
              className="max-w-2xl rounded-3xl bg-[#111530] border border-white/[0.08] p-6 space-y-4"
            >
              <h2 className="text-lg font-bold text-white">Bosh sahifa boshqaruvi</h2>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300">Asosiy sarlavha</label>
                <input
                  type="text"
                  required
                  value={homeDraft.heroTitle}
                  onChange={(e) => setHomeDraft({ ...homeDraft, heroTitle: e.target.value })}
                  className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#090D22] border border-white/10 text-sm text-white"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300">Taglavha</label>
                <textarea
                  rows={2}
                  required
                  value={homeDraft.heroSubtitle}
                  onChange={(e) => setHomeDraft({ ...homeDraft, heroSubtitle: e.target.value })}
                  className="w-full p-3.5 rounded-xl bg-[#090D22] border border-white/10 text-sm text-white"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300">Banner rasmi URL</label>
                <input
                  type="text"
                  value={homeDraft.heroBannerUrl}
                  onChange={(e) => setHomeDraft({ ...homeDraft, heroBannerUrl: e.target.value })}
                  className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#090D22] border border-white/10 text-sm text-white"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300">Reklama banner matni</label>
                <input
                  type="text"
                  value={homeDraft.promoBannerText}
                  onChange={(e) => setHomeDraft({ ...homeDraft, promoBannerText: e.target.value })}
                  className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#090D22] border border-white/10 text-sm text-white"
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={homeDraft.promoBannerActive}
                  onChange={(e) => setHomeDraft({ ...homeDraft, promoBannerActive: e.target.checked })}
                />
                Reklama bannerini sayt tepasida ko‘rsatish
              </label>
              <button
                type="submit"
                className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-500 text-white text-xs font-semibold cursor-pointer"
              >
                Saqlash
              </button>
            </form>
          )}

          {/* TAB: SETTINGS */}
          {tab === 'settings' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="rounded-3xl bg-[#111530] border border-white/[0.08] p-6 space-y-4">
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-violet-400" />
                  Admin paroli va xavfsizlik
                </h2>
                <p className="text-xs text-slate-400 leading-relaxed">
                  {envConfigured
                    ? 'Admin paroli server muhitida (ADMIN_PASSWORD) sozlangan. Uni o‘zgartirish uchun AI Studio → Settings → Secrets bo‘limidan foydalaning.'
                    : 'Admin paroli serverda shifrlangan holda (scrypt) saqlangan. Doimiy saqlash uchun Settings → Secrets bo‘limida ADMIN_PASSWORD qiymatini kiriting.'}
                </p>

                {!envConfigured && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      setErrorMsg(null);
                      const res = await fetch('/api/admin/change-password', {
                        method: 'POST',
                        headers: {
                          'Content-Type': 'application/json',
                          Authorization: `Bearer ${adminToken}`,
                        },
                        body: JSON.stringify({ newPassword: newAdminPass }),
                      });
                      const data = await res.json();
                      if (!res.ok) {
                        setErrorMsg(data?.error || 'Parolni o‘zgartirib bo‘lmadi.');
                        return;
                      }
                      setNewAdminPass('');
                      notify('Admin paroli muvaffaqiyatli yangilandi.');
                    }}
                    className="space-y-3"
                  >
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={newAdminPass}
                      onChange={(e) => setNewAdminPass(e.target.value)}
                      placeholder="Yangi parol (kamida 6 belgi)"
                      className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#090D22] border border-white/10 text-sm text-white"
                    />
                    <button
                      type="submit"
                      className="px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold cursor-pointer"
                    >
                      Parolni yangilash
                    </button>
                  </form>
                )}
              </div>

              <div className="rounded-3xl bg-[#111530] border border-white/[0.08] p-6 space-y-4">
                <h2 className="text-base font-bold text-white">Firestore bazasiga ulanish</h2>
                <p className="text-xs text-slate-400 leading-relaxed">
                  {isAdmin
                    ? `Google admin hisobingiz (${user?.email}) ulangan. Barcha o‘zgarishlar to‘g‘ridan-to‘g‘ri bazaga saqlanadi.`
                    : 'Do‘konlarni tahrirlash, arizalarni tasdiqlash va e’lonlarni boshqarish uchun Google admin hisobingizni ulang.'}
                </p>
                <div className="flex flex-wrap gap-2">
                  {!isAdmin && (
                    <button
                      type="button"
                      onClick={() => void handleSignIn()}
                      className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                    >
                      <LogIn className="w-4 h-4" />
                      Google bilan ulanish
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void loadAdminData()}
                    className="px-4 py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/10 text-slate-200 text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <RefreshCw className={`w-4 h-4 ${loadingAdmin ? 'animate-spin' : ''}`} />
                    Ma’lumotlarni yangilash
                  </button>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* STORE CREATE / EDIT MODAL */}
      {storeFormOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-start justify-center p-4 overflow-y-auto">
          <div className="my-6 w-full max-w-3xl bg-[#111530] border border-white/10 rounded-3xl p-6 sm:p-8 space-y-6 text-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
              <h2 className="text-xl font-bold">
                {editingStoreId ? 'Do‘konni tahrirlash' : 'Yangi do‘kon qo‘shish'}
              </h2>
              <button
                type="button"
                onClick={() => setStoreFormOpen(false)}
                className="p-2 rounded-xl hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveStore} className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-300">Do‘kon nomi *</label>
                  <input
                    type="text"
                    required
                    value={stName}
                    onChange={(e) => setStName(e.target.value)}
                    className="w-full min-h-[40px] px-3 rounded-xl bg-[#090D22] border border-white/10 text-sm text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-300">Kategoriya *</label>
                  <select
                    value={stCategoryId}
                    onChange={(e) => setStCategoryId(e.target.value)}
                    className="w-full min-h-[40px] px-3 rounded-xl bg-[#090D22] border border-white/10 text-sm text-white"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-300">Manzil *</label>
                  <input
                    type="text"
                    required
                    value={stAddress}
                    onChange={(e) => setStAddress(e.target.value)}
                    className="w-full min-h-[40px] px-3 rounded-xl bg-[#090D22] border border-white/10 text-sm text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-300">Telefon raqami *</label>
                  <input
                    type="text"
                    required
                    value={stPhone}
                    onChange={(e) => setStPhone(e.target.value)}
                    className="w-full min-h-[40px] px-3 rounded-xl bg-[#090D22] border border-white/10 text-sm font-mono-tabular text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-300">Egasi ismi</label>
                  <input
                    type="text"
                    value={stOwnerName}
                    onChange={(e) => setStOwnerName(e.target.value)}
                    className="w-full min-h-[40px] px-3 rounded-xl bg-[#090D22] border border-white/10 text-sm text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-300">Xizmatlar (vergul bilan)</label>
                  <input
                    type="text"
                    value={stServicesText}
                    onChange={(e) => setStServicesText(e.target.value)}
                    className="w-full min-h-[40px] px-3 rounded-xl bg-[#090D22] border border-white/10 text-sm text-white"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300">Asosiy rasm URL</label>
                <input
                  type="text"
                  value={stImageUrl}
                  onChange={(e) => setStImageUrl(e.target.value)}
                  className="w-full min-h-[40px] px-3 rounded-xl bg-[#090D22] border border-white/10 text-sm text-white"
                />
                <div className="flex flex-wrap gap-1.5">
                  {PRESET_IMAGES.map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => setStImageUrl(p.url)}
                      className="px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-white/15 text-[11px] font-medium cursor-pointer"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-300">Tavsif</label>
                <textarea
                  rows={2}
                  value={stDescription}
                  onChange={(e) => setStDescription(e.target.value)}
                  className="w-full p-3 rounded-xl bg-[#090D22] border border-white/10 text-sm text-white"
                />
              </div>

              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="number"
                    step="0.000001"
                    value={stLat}
                    onChange={(e) => setStLat(Number(e.target.value))}
                    className="w-full min-h-[38px] px-3 rounded-xl bg-[#090D22] border border-white/10 text-xs font-mono-tabular text-white"
                  />
                  <input
                    type="number"
                    step="0.000001"
                    value={stLng}
                    onChange={(e) => setStLng(Number(e.target.value))}
                    className="w-full min-h-[38px] px-3 rounded-xl bg-[#090D22] border border-white/10 text-xs font-mono-tabular text-white"
                  />
                </div>
                <CoordinatePickerMap
                  lat={stLat}
                  lng={stLng}
                  onChange={(la, ln) => {
                    setStLat(la);
                    setStLng(ln);
                  }}
                  heightClass="h-48"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select
                  value={stStatus}
                  onChange={(e) => setStStatus(e.target.value as 'approved' | 'pending' | 'rejected')}
                  className="min-h-[38px] px-3 rounded-xl bg-[#090D22] border border-white/10 text-xs text-white"
                >
                  <option value="approved">Tasdiqlangan</option>
                  <option value="pending">Kutilmoqda</option>
                  <option value="rejected">Rad etilgan</option>
                </select>
                <select
                  value={stVerif}
                  onChange={(e) => setStVerif(e.target.value as 'verified' | 'pending_review')}
                  className="min-h-[38px] px-3 rounded-xl bg-[#090D22] border border-white/10 text-xs text-white"
                >
                  <option value="verified">Tekshirilgan</option>
                  <option value="pending_review">Tekshirilmoqda</option>
                </select>
                <select
                  value={stManualStatus}
                  onChange={(e) => setStManualStatus(e.target.value as 'auto' | 'temporarily_closed' | 'always_open')}
                  className="min-h-[38px] px-3 rounded-xl bg-[#090D22] border border-white/10 text-xs text-white"
                >
                  <option value="auto">Jadval bo‘yicha</option>
                  <option value="temporarily_closed">Vaqtinchalik yopiq</option>
                  <option value="always_open">Doim ochiq (24/7)</option>
                </select>
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input type="checkbox" checked={stFeatured} onChange={(e) => setStFeatured(e.target.checked)} />
                Bosh sahifada «Mashhur do‘konlar» qatorida ko‘rsatish
              </label>

              <div className="pt-3 border-t border-white/[0.08] space-y-2.5">
                <h3 className="text-sm font-bold">Ish vaqti jadvali</h3>
                <div className="flex flex-wrap gap-4 text-xs text-slate-300">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={hr247} onChange={(e) => setHr247(e.target.checked)} /> 24/7 ishlaydi
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={hrUnknown} onChange={(e) => setHrUnknown(e.target.checked)} /> Ish vaqti noma’lum
                  </label>
                </div>
                {!hr247 && !hrUnknown && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {DAY_ORDER.map((day) => {
                      const row = hrDays[day];
                      return (
                        <div key={day} className="flex items-center justify-between gap-2 p-2 rounded-xl bg-[#090D22] text-xs">
                          <span className="w-20">{DAY_LABELS_UZ[day]}</span>
                          <label className="flex items-center gap-1 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={row.closed}
                              onChange={(e) => setHrDays((p) => ({ ...p, [day]: { ...p[day], closed: e.target.checked } }))}
                            />
                            Dam
                          </label>
                          {!row.closed && (
                            <div className="flex items-center gap-1">
                              <input
                                type="time"
                                value={row.open}
                                onChange={(e) => setHrDays((p) => ({ ...p, [day]: { ...p[day], open: e.target.value } }))}
                                className="px-1.5 py-0.5 rounded bg-[#111530] border border-white/10 font-mono-tabular"
                              />
                              <span>–</span>
                              <input
                                type="time"
                                value={row.close}
                                onChange={(e) => setHrDays((p) => ({ ...p, [day]: { ...p[day], close: e.target.value } }))}
                                className="px-1.5 py-0.5 rounded bg-[#111530] border border-white/10 font-mono-tabular"
                              />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {editingStoreId && (
                <div className="pt-3 border-t border-white/[0.08] space-y-2">
                  <h3 className="text-sm font-bold">Galereya ({storeGallery.length})</h3>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={newGalleryUrl}
                      onChange={(e) => setNewGalleryUrl(e.target.value)}
                      placeholder="Rasm URL..."
                      className="flex-1 min-h-[36px] px-3 rounded-xl bg-[#090D22] border border-white/10 text-xs text-white"
                    />
                    <input
                      type="text"
                      value={newGalleryCaption}
                      onChange={(e) => setNewGalleryCaption(e.target.value)}
                      placeholder="Izoh"
                      className="sm:w-40 min-h-[36px] px-3 rounded-xl bg-[#090D22] border border-white/10 text-xs text-white"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        if (!ensureGoogleWrite() || !user || !newGalleryUrl.trim()) return;
                        await adminAddStoreImage(user.uid, editingStoreId, newGalleryUrl, newGalleryCaption);
                        setNewGalleryUrl('');
                        setNewGalleryCaption('');
                        setStoreGallery(await fetchStoreImages(editingStoreId));
                      }}
                      className="px-4 py-2 rounded-xl bg-violet-600 text-xs font-semibold cursor-pointer"
                    >
                      Qo‘shish
                    </button>
                  </div>
                  {storeGallery.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {storeGallery.map((img) => (
                        <div key={img.id} className="relative w-20 h-14 rounded-lg overflow-hidden border border-white/15">
                          <img src={img.url} alt={img.caption} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                          <button
                            type="button"
                            onClick={async () => {
                              if (!ensureGoogleWrite()) return;
                              await adminDeleteStoreImage(img.id);
                              setStoreGallery((p) => p.filter((x) => x.id !== img.id));
                            }}
                            className="absolute top-0.5 right-0.5 w-5 h-5 rounded bg-black/70 text-white text-[10px] cursor-pointer"
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setStoreFormOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-white/15 text-xs font-semibold text-slate-300 cursor-pointer"
                >
                  Bekor qilish
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 text-white text-xs font-semibold cursor-pointer"
                >
                  Saqlash
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
