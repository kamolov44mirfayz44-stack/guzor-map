import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  DEFAULT_SITE_SETTINGS,
  OFFICIAL_CATEGORIES,
  type AdminRole,
  type Announcement,
  type Category,
  type ErrorReport,
  type Favorite,
  type OpeningHours,
  type Review,
  type SiteSetting,
  type Store,
  type StoreImage,
  type StoreRequest,
  type UserProfile,
} from '../types';
import { createDefaultWeekDays } from './hours';
import {
  INITIAL_ANNOUNCEMENTS,
  INITIAL_GUZOR_HOURS,
  INITIAL_GUZOR_STORES,
} from '../data/guzorCatalog';

export function slugify(input: string): string {
  const cleaned = input
    .toLowerCase()
    .replace(/[‘’'`ʻ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
  return cleaned.length >= 2 ? cleaned : `joy-${Date.now()}`;
}

export function generateSafeId(prefix = 'id'): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_\-]/g, '');
}

// --- Public Reads ---

export async function fetchApprovedStores(): Promise<Store[]> {
  const path = 'stores';
  try {
    const q = query(
      collection(db, path),
      where('status', '==', 'approved'),
      limit(200),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Store, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllStoresAdmin(): Promise<Store[]> {
  const path = 'stores';
  try {
    const q = query(collection(db, path), limit(250));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Store, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchStoreById(storeId: string): Promise<Store | null> {
  const path = `stores/${storeId}`;
  try {
    const snap = await getDoc(doc(db, 'stores', storeId));
    if (!snap.exists()) return null;
    return { id: snap.id, ...(snap.data() as Omit<Store, 'id'>) };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchCategories(): Promise<Category[]> {
  const path = 'categories';
  try {
    const q = query(collection(db, path), orderBy('order', 'asc'), limit(100));
    const snap = await getDocs(q);
    if (snap.empty) {
      return OFFICIAL_CATEGORIES.map((c) => ({ ...c }));
    }
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Category, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchOpeningHoursMap(): Promise<Record<string, OpeningHours>> {
  const path = 'opening_hours';
  try {
    const q = query(collection(db, path), limit(250));
    const snap = await getDocs(q);
    const map: Record<string, OpeningHours> = {};
    for (const d of snap.docs) {
      map[d.id] = { id: d.id, ...(d.data() as Omit<OpeningHours, 'id'>) };
    }
    return map;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchStoreImages(storeId: string): Promise<StoreImage[]> {
  const path = 'store_images';
  try {
    const q = query(
      collection(db, path),
      where('storeId', '==', storeId),
      limit(30),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<StoreImage, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAnnouncements(): Promise<Announcement[]> {
  const path = 'announcements';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(30));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Announcement, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchSiteSettings(): Promise<SiteSetting> {
  const path = 'site_settings/home';
  try {
    const snap = await getDoc(doc(db, 'site_settings', 'home'));
    if (!snap.exists()) return DEFAULT_SITE_SETTINGS;
    return { ...DEFAULT_SITE_SETTINGS, ...(snap.data() as Partial<SiteSetting>) };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchReviews(storeId: string): Promise<Review[]> {
  const path = 'reviews';
  try {
    const q = query(collection(db, path), where('storeId', '==', storeId), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Review, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// --- User Sync & Favorites ---

export async function syncUserProfile(user: User): Promise<void> {
  const path = `users/${user.uid}`;
  try {
    const ref = doc(db, 'users', user.uid);
    const existing = await getDoc(ref);
    const displayName = (user.displayName || user.email?.split('@')[0] || 'Foydalanuvchi').slice(0, 120);
    const email = (user.email || '').slice(0, 180);
    const photoURL = (user.photoURL || '').slice(0, 600);

    if (!existing.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        displayName,
        email,
        photoURL,
        createdAt: serverTimestamp(),
        lastLoginAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        displayName,
        email,
        photoURL,
        lastLoginAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function checkIsAdminRole(uid: string): Promise<boolean> {
  const path = `admin_roles/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'admin_roles', uid));
    if (!snap.exists()) return false;
    const data = snap.data() as AdminRole;
    return data.active === true;
  } catch {
    return false;
  }
}

export async function fetchFavorites(uid: string): Promise<Favorite[]> {
  const path = 'favorites';
  try {
    const q = query(collection(db, path), where('userId', '==', uid), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Favorite, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function toggleFavoriteStore(
  uid: string,
  storeId: string,
  currentlyFavorited: boolean,
): Promise<boolean> {
  const favId = `${uid}_${storeId}`.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 128);
  const path = `favorites/${favId}`;
  try {
    const ref = doc(db, 'favorites', favId);
    if (currentlyFavorited) {
      await deleteDoc(ref);
      return false;
    } else {
      await setDoc(ref, {
        userId: uid,
        storeId,
        createdAt: serverTimestamp(),
      });
      return true;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// --- User Submissions (Store Requests, Reviews, Error Reports) ---

export async function submitStoreRequest(
  uid: string,
  payload: {
    storeName: string;
    ownerName: string;
    phone: string;
    address: string;
    categoryId: string;
    categoryName: string;
    workingHoursSummary: string;
    imageUrl: string;
    lat: number;
    lng: number;
    description: string;
  },
): Promise<string> {
  const reqId = generateSafeId('req');
  const path = `store_requests/${reqId}`;
  try {
    await setDoc(doc(db, 'store_requests', reqId), {
      storeName: payload.storeName.trim().slice(0, 120),
      ownerName: payload.ownerName.trim().slice(0, 120),
      phone: payload.phone.trim().slice(0, 40),
      address: payload.address.trim().slice(0, 240),
      categoryId: payload.categoryId,
      categoryName: payload.categoryName.trim().slice(0, 80),
      workingHoursSummary: payload.workingHoursSummary.trim().slice(0, 240),
      imageUrl: payload.imageUrl.trim().slice(0, 600),
      lat: Number(payload.lat),
      lng: Number(payload.lng),
      description: payload.description.trim().slice(0, 1500),
      submittedByUid: uid,
      status: 'pending',
      adminNote: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return reqId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchMyStoreRequests(uid: string): Promise<StoreRequest[]> {
  const path = 'store_requests';
  try {
    const q = query(
      collection(db, path),
      where('submittedByUid', '==', uid),
      limit(50),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<StoreRequest, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addReview(
  uid: string,
  userName: string,
  storeId: string,
  rating: number,
  comment: string,
): Promise<void> {
  const reviewId = generateSafeId('rev');
  const path = `reviews/${reviewId}`;
  try {
    await setDoc(doc(db, 'reviews', reviewId), {
      storeId,
      userId: uid,
      userName: userName.trim().slice(0, 120) || 'Foydalanuvchi',
      rating: Math.max(1, Math.min(5, Math.round(rating))),
      comment: comment.trim().slice(0, 600),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteReview(reviewId: string): Promise<void> {
  const path = `reviews/${reviewId}`;
  try {
    await deleteDoc(doc(db, 'reviews', reviewId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function submitErrorReport(
  uid: string,
  payload: { storeId: string; storeName: string; message: string },
): Promise<void> {
  const reportId = generateSafeId('rep');
  const path = `error_reports/${reportId}`;
  try {
    await setDoc(doc(db, 'error_reports', reportId), {
      storeId: payload.storeId.slice(0, 128),
      storeName: payload.storeName.slice(0, 120),
      reporterUid: uid,
      message: payload.message.trim().slice(0, 1000),
      status: 'open',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// --- Admin Operations ---

export async function adminSeedDefaultCategories(): Promise<void> {
  const path = 'categories';
  try {
    const existingSnap = await getDocs(query(collection(db, path), limit(50)));
    const existingIds = new Set(existingSnap.docs.map((d) => d.id));
    const batch = writeBatch(db);
    let added = 0;
    for (const cat of OFFICIAL_CATEGORIES) {
      if (existingIds.has(cat.id)) continue;
      batch.set(doc(db, 'categories', cat.id), {
        name: cat.name,
        slug: cat.slug,
        icon: cat.icon,
        description: cat.description,
        order: cat.order,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      added++;
    }
    if (added > 0) {
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminSeedInitialCatalog(adminUid: string): Promise<number> {
  await adminSeedDefaultCategories();
  let createdCount = 0;

  for (const store of INITIAL_GUZOR_STORES) {
    const storeRef = doc(db, 'stores', store.id);
    const snap = await getDoc(storeRef);
    if (!snap.exists()) {
      await setDoc(storeRef, {
        name: store.name,
        slug: store.slug,
        categoryId: store.categoryId,
        categoryName: store.categoryName,
        address: store.address,
        phone: store.phone,
        description: store.description,
        lat: store.lat,
        lng: store.lng,
        coverImageUrl: store.coverImageUrl,
        services: store.services,
        status: store.status,
        verificationStatus: store.verificationStatus,
        manualStatus: store.manualStatus,
        featured: store.featured,
        ownerUid: adminUid,
        ownerName: store.ownerName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      createdCount++;
    }

    const hours = INITIAL_GUZOR_HOURS[store.id];
    if (hours) {
      const hoursRef = doc(db, 'opening_hours', store.id);
      const hoursSnap = await getDoc(hoursRef);
      if (!hoursSnap.exists()) {
        await setDoc(hoursRef, {
          storeId: store.id,
          is24_7: hours.is24_7,
          isUnknown: hours.isUnknown,
          lunchBreakStart: hours.lunchBreakStart,
          lunchBreakEnd: hours.lunchBreakEnd,
          specialHolidayNote: hours.specialHolidayNote,
          days: hours.days,
          updatedAt: serverTimestamp(),
        });
      }
    }
  }

  for (const ann of INITIAL_ANNOUNCEMENTS) {
    const annRef = doc(db, 'announcements', ann.id);
    const annSnap = await getDoc(annRef);
    if (!annSnap.exists()) {
      await setDoc(annRef, {
        title: ann.title,
        body: ann.body,
        storeId: ann.storeId || '',
        active: true,
        createdByUid: adminUid,
        createdAt: serverTimestamp(),
      });
    }
  }

  const settingsRef = doc(db, 'site_settings', 'home');
  const settingsSnap = await getDoc(settingsRef);
  if (!settingsSnap.exists()) {
    await setDoc(settingsRef, {
      ...DEFAULT_SITE_SETTINGS,
      updatedByUid: adminUid,
      updatedAt: serverTimestamp(),
    });
  }

  return createdCount;
}

export async function adminSaveCategory(
  category: { id?: string; name: string; slug: string; icon: string; description: string; order: number },
): Promise<void> {
  const id = category.id || generateSafeId('cat');
  const path = `categories/${id}`;
  try {
    const ref = doc(db, 'categories', id);
    const snap = await getDoc(ref);
    const cleanSlug = slugify(category.slug || category.name).slice(0, 80);
    if (!snap.exists()) {
      await setDoc(ref, {
        name: category.name.trim().slice(0, 80),
        slug: cleanSlug,
        icon: category.icon.trim().slice(0, 40) || 'Store',
        description: category.description.trim().slice(0, 300),
        order: Math.max(0, Math.min(999, Math.round(category.order))),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        name: category.name.trim().slice(0, 80),
        slug: cleanSlug,
        icon: category.icon.trim().slice(0, 40) || 'Store',
        description: category.description.trim().slice(0, 300),
        order: Math.max(0, Math.min(999, Math.round(category.order))),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminDeleteCategory(categoryId: string): Promise<void> {
  const path = `categories/${categoryId}`;
  try {
    await deleteDoc(doc(db, 'categories', categoryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function adminSaveStore(
  adminUid: string,
  storeData: {
    id?: string;
    name: string;
    categoryId: string;
    categoryName: string;
    address: string;
    phone: string;
    description: string;
    lat: number;
    lng: number;
    coverImageUrl: string;
    services: string[];
    status: 'approved' | 'pending' | 'rejected';
    verificationStatus: 'verified' | 'pending_review';
    manualStatus: 'auto' | 'temporarily_closed' | 'always_open';
    featured: boolean;
    ownerName: string;
  },
  hoursData: Omit<OpeningHours, 'id' | 'storeId' | 'updatedAt'>,
): Promise<string> {
  const storeId = storeData.id || generateSafeId('store');
  const path = `stores/${storeId}`;
  try {
    // Ensure category exists in Firestore before store creation
    const catRef = doc(db, 'categories', storeData.categoryId);
    const catSnap = await getDoc(catRef);
    if (!catSnap.exists()) {
      const fallbackCat = OFFICIAL_CATEGORIES.find((c) => c.id === storeData.categoryId);
      if (fallbackCat) {
        await setDoc(catRef, {
          name: fallbackCat.name,
          slug: fallbackCat.slug,
          icon: fallbackCat.icon,
          description: fallbackCat.description,
          order: fallbackCat.order,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }

    const storeRef = doc(db, 'stores', storeId);
    const existingStore = await getDoc(storeRef);
    const cleanServices = storeData.services
      .map((s) => s.trim().slice(0, 80))
      .filter(Boolean)
      .slice(0, 15);

    if (!existingStore.exists()) {
      await setDoc(storeRef, {
        name: storeData.name.trim().slice(0, 120),
        slug: slugify(storeData.name),
        categoryId: storeData.categoryId,
        categoryName: storeData.categoryName.trim().slice(0, 80),
        address: storeData.address.trim().slice(0, 240),
        phone: storeData.phone.trim().slice(0, 40),
        description: storeData.description.trim().slice(0, 2000),
        lat: Number(storeData.lat),
        lng: Number(storeData.lng),
        coverImageUrl: storeData.coverImageUrl.trim().slice(0, 600),
        services: cleanServices,
        status: storeData.status,
        verificationStatus: storeData.verificationStatus,
        manualStatus: storeData.manualStatus,
        featured: Boolean(storeData.featured),
        ownerUid: adminUid,
        ownerName: storeData.ownerName.trim().slice(0, 120),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(storeRef, {
        name: storeData.name.trim().slice(0, 120),
        slug: slugify(storeData.name),
        categoryId: storeData.categoryId,
        categoryName: storeData.categoryName.trim().slice(0, 80),
        address: storeData.address.trim().slice(0, 240),
        phone: storeData.phone.trim().slice(0, 40),
        description: storeData.description.trim().slice(0, 2000),
        lat: Number(storeData.lat),
        lng: Number(storeData.lng),
        coverImageUrl: storeData.coverImageUrl.trim().slice(0, 600),
        services: cleanServices,
        status: storeData.status,
        verificationStatus: storeData.verificationStatus,
        manualStatus: storeData.manualStatus,
        featured: Boolean(storeData.featured),
        ownerName: storeData.ownerName.trim().slice(0, 120),
        updatedAt: serverTimestamp(),
      });
    }

    const hoursRef = doc(db, 'opening_hours', storeId);
    const existingHours = await getDoc(hoursRef);
    const hoursPayload = {
      is24_7: Boolean(hoursData.is24_7),
      isUnknown: Boolean(hoursData.isUnknown),
      lunchBreakStart: (hoursData.lunchBreakStart || '').slice(0, 10),
      lunchBreakEnd: (hoursData.lunchBreakEnd || '').slice(0, 10),
      specialHolidayNote: (hoursData.specialHolidayNote || '').slice(0, 200),
      days: hoursData.days || createDefaultWeekDays(),
      updatedAt: serverTimestamp(),
    };

    if (!existingHours.exists()) {
      await setDoc(hoursRef, { storeId, ...hoursPayload });
    } else {
      await updateDoc(hoursRef, hoursPayload);
    }

    return storeId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminDeleteStore(storeId: string): Promise<void> {
  const path = `stores/${storeId}`;
  try {
    await deleteDoc(doc(db, 'stores', storeId));
    try {
      await deleteDoc(doc(db, 'opening_hours', storeId));
    } catch {
      // ignore if missing
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function adminAddStoreImage(
  adminUid: string,
  storeId: string,
  url: string,
  caption: string,
  isPrimary = false,
): Promise<void> {
  const imgId = generateSafeId('img');
  const path = `store_images/${imgId}`;
  try {
    await setDoc(doc(db, 'store_images', imgId), {
      storeId,
      url: url.trim().slice(0, 600),
      caption: caption.trim().slice(0, 160),
      isPrimary,
      uploadedByUid: adminUid,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function adminDeleteStoreImage(imageId: string): Promise<void> {
  const path = `store_images/${imageId}`;
  try {
    await deleteDoc(doc(db, 'store_images', imageId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function adminFetchStoreRequests(): Promise<StoreRequest[]> {
  const path = 'store_requests';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(150));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<StoreRequest, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminApproveStoreRequest(
  adminUid: string,
  reqItem: StoreRequest,
  adminNote = 'Tasdiqlandi',
): Promise<string> {
  const storeId = await adminSaveStore(
    adminUid,
    {
      name: reqItem.storeName,
      categoryId: reqItem.categoryId,
      categoryName: reqItem.categoryName,
      address: reqItem.address,
      phone: reqItem.phone,
      description: reqItem.description || `${reqItem.storeName} — ${reqItem.workingHoursSummary}`,
      lat: reqItem.lat,
      lng: reqItem.lng,
      coverImageUrl: reqItem.imageUrl,
      services: [],
      status: 'approved',
      verificationStatus: 'verified',
      manualStatus: 'auto',
      featured: false,
      ownerName: reqItem.ownerName,
    },
    {
      is24_7: reqItem.workingHoursSummary.includes('24/7'),
      isUnknown: false,
      lunchBreakStart: '',
      lunchBreakEnd: '',
      specialHolidayNote: reqItem.workingHoursSummary.slice(0, 200),
      days: createDefaultWeekDays('09:00', '21:00', false),
    },
  );

  const reqPath = `store_requests/${reqItem.id}`;
  try {
    await updateDoc(doc(db, 'store_requests', reqItem.id), {
      status: 'approved',
      adminNote: adminNote.slice(0, 400),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, reqPath);
  }
  return storeId;
}

export async function adminRejectStoreRequest(requestId: string, adminNote: string): Promise<void> {
  const path = `store_requests/${requestId}`;
  try {
    await updateDoc(doc(db, 'store_requests', requestId), {
      status: 'rejected',
      adminNote: (adminNote || 'Ma’lumotlar to‘liq emas').slice(0, 400),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminSaveSiteSettings(uid: string, settings: SiteSetting): Promise<void> {
  const path = 'site_settings/home';
  try {
    const ref = doc(db, 'site_settings', 'home');
    const payload = {
      heroTitle: settings.heroTitle.trim().slice(0, 180),
      heroSubtitle: settings.heroSubtitle.trim().slice(0, 300),
      heroBannerUrl: settings.heroBannerUrl.trim().slice(0, 600),
      promoBannerText: settings.promoBannerText.trim().slice(0, 200),
      promoBannerActive: Boolean(settings.promoBannerActive),
      updatedByUid: uid,
      updatedAt: serverTimestamp(),
    };
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, payload);
    } else {
      await updateDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminCreateAnnouncement(
  uid: string,
  payload: { title: string; body: string; storeId?: string },
): Promise<void> {
  const id = generateSafeId('ann');
  const path = `announcements/${id}`;
  try {
    await setDoc(doc(db, 'announcements', id), {
      title: payload.title.trim().slice(0, 140),
      body: payload.body.trim().slice(0, 1000),
      storeId: (payload.storeId || '').slice(0, 128),
      active: true,
      createdByUid: uid,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function adminDeleteAnnouncement(id: string): Promise<void> {
  const path = `announcements/${id}`;
  try {
    await deleteDoc(doc(db, 'announcements', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function adminFetchUsers(): Promise<UserProfile[]> {
  const path = 'users';
  try {
    const q = query(collection(db, path), orderBy('lastLoginAt', 'desc'), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminFetchRoles(): Promise<AdminRole[]> {
  const path = 'admin_roles';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as AdminRole);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminAssignRole(
  assignedByUid: string,
  targetUid: string,
  email: string,
  role: 'super_admin' | 'moderator',
  active: boolean,
): Promise<void> {
  const path = `admin_roles/${targetUid}`;
  try {
    const ref = doc(db, 'admin_roles', targetUid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: targetUid,
        email: email.trim().slice(0, 180),
        role,
        active,
        assignedByUid,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        role,
        active,
        assignedByUid,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminFetchErrorReports(): Promise<ErrorReport[]> {
  const path = 'error_reports';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ErrorReport, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminResolveErrorReport(reportId: string): Promise<void> {
  const path = `error_reports/${reportId}`;
  try {
    await updateDoc(doc(db, 'error_reports', reportId), { status: 'resolved' });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
