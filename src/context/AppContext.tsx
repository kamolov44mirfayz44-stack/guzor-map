import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth, logOutUser, signInWithGoogle, SUPER_ADMIN_EMAIL } from '../lib/firebase';
import {
  checkIsAdminRole,
  fetchAnnouncements,
  fetchApprovedStores,
  fetchCategories,
  fetchFavorites,
  fetchOpeningHoursMap,
  fetchSiteSettings,
  syncUserProfile,
  toggleFavoriteStore,
} from '../lib/db';
import { computeStoreStatus, haversineDistanceKm } from '../lib/hours';
import {
  DEFAULT_SITE_SETTINGS,
  OFFICIAL_CATEGORIES,
  type Announcement,
  type Category,
  type Favorite,
  type OpeningHours,
  type SiteSetting,
  type Store,
  type StoreComputedStatus,
} from '../types';
import {
  INITIAL_ANNOUNCEMENTS,
  INITIAL_GUZOR_HOURS,
  INITIAL_GUZOR_STORES,
} from '../data/guzorCatalog';

export interface EnrichedStore extends Store {
  openingHours: OpeningHours | null;
  computedStatus: StoreComputedStatus;
  distanceKm: number | null;
}

interface AppContextValue {
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  currentPath: string;
  navigate: (to: string) => void;
  stores: EnrichedStore[];
  categories: Category[];
  hoursMap: Record<string, OpeningHours>;
  announcements: Announcement[];
  siteSettings: SiteSetting;
  favorites: Favorite[];
  favoriteIds: Set<string>;
  loadingData: boolean;
  dataError: string | null;
  userLocation: { lat: number; lng: number } | null;
  locating: boolean;
  locationError: string | null;
  requestUserLocation: () => void;
  refreshPublicData: () => Promise<void>;
  handleSignIn: () => Promise<void>;
  handleSignOut: () => Promise<void>;
  handleToggleFavorite: (storeId: string) => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = localStorage.getItem('guzor_theme');
      if (saved === 'dark' || saved === 'light') return saved;
    } catch {
      // ignore
    }
    return 'light';
  });

  const [currentPath, setCurrentPath] = useState<string>(() => {
    return window.location.pathname + window.location.search;
  });

  const [rawStores, setRawStores] = useState<Store[]>([]);
  const [categories, setCategories] = useState<Category[]>(
    OFFICIAL_CATEGORIES.map((c) => ({ ...c })),
  );
  const [hoursMap, setHoursMap] = useState<Record<string, OpeningHours>>({});
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [siteSettings, setSiteSettings] = useState<SiteSetting>(DEFAULT_SITE_SETTINGS);
  const [favorites, setFavorites] = useState<Favorite[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);

  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [clockTick, setClockTick] = useState(() => Date.now());

  // Re-evaluate Asia/Tashkent open/closed status every 60 seconds
  useEffect(() => {
    const id = window.setInterval(() => setClockTick(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  // Sync theme class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('guzor_theme', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  // SPA navigation
  useEffect(() => {
    const onPopState = () => {
      setCurrentPath(window.location.pathname + window.location.search);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((to: string) => {
    if (to === window.location.pathname + window.location.search) return;
    window.history.pushState({}, '', to);
    setCurrentPath(to);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const refreshPublicData = useCallback(async () => {
    setLoadingData(true);
    setDataError(null);
    try {
      const [storesRes, catsRes, hoursRes, annRes, settingsRes] = await Promise.all([
        fetchApprovedStores(),
        fetchCategories(),
        fetchOpeningHoursMap(),
        fetchAnnouncements(),
        fetchSiteSettings(),
      ]);
      const hasRemoteStores = storesRes.length > 0;
      setRawStores(hasRemoteStores ? storesRes : INITIAL_GUZOR_STORES);
      setCategories(catsRes);
      setHoursMap({ ...INITIAL_GUZOR_HOURS, ...hoursRes });
      setAnnouncements(
        annRes.length > 0 ? annRes : hasRemoteStores ? [] : INITIAL_ANNOUNCEMENTS,
      );
      setSiteSettings(settingsRes);
    } catch (err) {
      console.error('Failed to load directory data:', err);
      setRawStores((prev) => (prev.length > 0 ? prev : INITIAL_GUZOR_STORES));
      setHoursMap((prev) => (Object.keys(prev).length > 0 ? prev : INITIAL_GUZOR_HOURS));
      setDataError(
        'Ma’lumotlarni yuklashda xatolik yuz berdi. Internet aloqasini yoki bazani tekshiring.',
      );
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    void refreshPublicData();
  }, [refreshPublicData]);

  // Firebase Auth listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser && firebaseUser.emailVerified) {
        const superAdm =
          firebaseUser.email?.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase();
        setIsSuperAdmin(superAdm);
        try {
          await syncUserProfile(firebaseUser);
          const roleAdm = superAdm ? true : await checkIsAdminRole(firebaseUser.uid);
          setIsAdmin(roleAdm);
          const favs = await fetchFavorites(firebaseUser.uid);
          setFavorites(favs);
        } catch (err) {
          console.error('User sync error:', err);
        }
      } else {
        setIsSuperAdmin(false);
        setIsAdmin(false);
        setFavorites([]);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  const handleSignIn = useCallback(async () => {
    await signInWithGoogle();
  }, []);

  const handleSignOut = useCallback(async () => {
    await logOutUser();
  }, []);

  const handleToggleFavorite = useCallback(
    async (storeId: string) => {
      if (!user) {
        await signInWithGoogle();
        return;
      }
      const isFav = favorites.some((f) => f.storeId === storeId);
      const added = await toggleFavoriteStore(user.uid, storeId, isFav);
      if (added) {
        const updated = await fetchFavorites(user.uid);
        setFavorites(updated);
      } else {
        setFavorites((prev) => prev.filter((f) => f.storeId !== storeId));
      }
    },
    [user, favorites],
  );

  const requestUserLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setLocationError('Brauzeringiz joylashuvni aniqlashni qo‘llab-quvvatlamaydi.');
      return;
    }
    setLocating(true);
    setLocationError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLocation({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
        setLocating(false);
      },
      (err) => {
        setLocating(false);
        if (err.code === err.PERMISSION_DENIED) {
          setLocationError('Joylashuvga ruxsat berilmadi. Brauzer sozlamalaridan ruxsat bering.');
        } else {
          setLocationError('Joylashuvni aniqlab bo‘lmadi. Qayta urinib ko‘ring.');
        }
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }, []);

  const stores = useMemo<EnrichedStore[]>(() => {
    const now = new Date(clockTick);
    return rawStores.map((store) => {
      const openingHours = hoursMap[store.id] || null;
      const computedStatus = computeStoreStatus(store, openingHours, now);
      const distanceKm = userLocation
        ? haversineDistanceKm(userLocation.lat, userLocation.lng, store.lat, store.lng)
        : null;
      return {
        ...store,
        openingHours,
        computedStatus,
        distanceKm,
      };
    });
  }, [rawStores, hoursMap, userLocation, clockTick]);

  const favoriteIds = useMemo(
    () => new Set(favorites.map((f) => f.storeId)),
    [favorites],
  );

  const value: AppContextValue = {
    user,
    authReady,
    isAdmin,
    isSuperAdmin,
    theme,
    toggleTheme,
    currentPath,
    navigate,
    stores,
    categories,
    hoursMap,
    announcements,
    siteSettings,
    favorites,
    favoriteIds,
    loadingData,
    dataError,
    userLocation,
    locating,
    locationError,
    requestUserLocation,
    refreshPublicData,
    handleSignIn,
    handleSignOut,
    handleToggleFavorite,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
