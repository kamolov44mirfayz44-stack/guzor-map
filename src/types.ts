export type StoreApprovalStatus = 'approved' | 'pending' | 'rejected';
export type StoreVerificationStatus = 'verified' | 'pending_review';
export type StoreManualStatus = 'auto' | 'temporarily_closed' | 'always_open';

export type ComputedStatusCode = 'open' | 'closed' | 'unknown' | 'pending_review';

export interface StoreComputedStatus {
  code: ComputedStatusCode;
  label: string;
  detail: string;
}

export interface DaySchedule {
  open: string; // HH:MM
  close: string; // HH:MM
  closed: boolean;
}

export type DayKey =
  | 'monday'
  | 'tuesday'
  | 'wednesday'
  | 'thursday'
  | 'friday'
  | 'saturday'
  | 'sunday';

export interface OpeningHours {
  id?: string;
  storeId: string;
  is24_7: boolean;
  isUnknown: boolean;
  lunchBreakStart: string;
  lunchBreakEnd: string;
  specialHolidayNote: string;
  days: Record<DayKey, DaySchedule>;
  updatedAt?: unknown;
}

export interface Store {
  id: string;
  name: string;
  slug: string;
  categoryId: string;
  categoryName: string;
  address: string;
  phone: string;
  description: string;
  lat: number;
  lng: number;
  coverImageUrl: string;
  services: string[];
  status: StoreApprovalStatus;
  verificationStatus: StoreVerificationStatus;
  manualStatus: StoreManualStatus;
  featured: boolean;
  ownerUid: string;
  ownerName: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  icon: string;
  description: string;
  order: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StoreImage {
  id: string;
  storeId: string;
  url: string;
  caption: string;
  isPrimary: boolean;
  uploadedByUid: string;
  createdAt?: unknown;
}

export interface StoreRequest {
  id: string;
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
  submittedByUid: string;
  status: 'pending' | 'approved' | 'rejected';
  adminNote: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
  createdAt?: unknown;
  lastLoginAt?: unknown;
}

export interface Favorite {
  id: string;
  userId: string;
  storeId: string;
  createdAt?: unknown;
}

export interface AdminRole {
  uid: string;
  email: string;
  role: 'super_admin' | 'moderator';
  active: boolean;
  assignedByUid: string;
  createdAt?: unknown;
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  storeId: string;
  active: boolean;
  createdByUid: string;
  createdAt?: unknown;
}

export interface SiteSetting {
  heroTitle: string;
  heroSubtitle: string;
  heroBannerUrl: string;
  promoBannerText: string;
  promoBannerActive: boolean;
  updatedByUid?: string;
  updatedAt?: unknown;
}

export interface Review {
  id: string;
  storeId: string;
  userId: string;
  userName: string;
  rating: number;
  comment: string;
  createdAt?: unknown;
}

export interface ErrorReport {
  id: string;
  storeId: string;
  storeName: string;
  reporterUid: string;
  message: string;
  status: 'open' | 'resolved';
  createdAt?: unknown;
}

export const GENERATED_ASSETS = {
  heroCity: '/src/assets/images/hero_guzor_city_1797593827227.jpg',
  supermarket: '/src/assets/images/cat_supermarket_1797593828448.jpg',
  pharmacy: '/src/assets/images/cat_pharmacy_1797593827113.jpg',
  cafe: '/src/assets/images/cat_cafe_1797593826970.jpg',
  electronics: '/src/assets/images/cat_electronics_1797593828193.jpg',
};

export const GUZOR_CENTER = {
  lat: 38.6214,
  lng: 66.2481,
};

export const OFFICIAL_CATEGORIES: Array<Omit<Category, 'createdAt' | 'updatedAt'>> = [
  {
    id: 'cat_oziq_ovqat',
    name: 'Oziq-ovqat do‘konlari',
    slug: 'oziq-ovqat',
    icon: 'ShoppingBag',
    description: 'Kundalik oziq-ovqat mahsulotlari va mahalliy do‘konlar',
    order: 1,
  },
  {
    id: 'cat_supermarketlar',
    name: 'Supermarketlar',
    slug: 'supermarketlar',
    icon: 'ShoppingCart',
    description: 'Katta savdo markazlari va zamonaviy supermarketlar',
    order: 2,
  },
  {
    id: 'cat_dorixonalar',
    name: 'Dorixonalar',
    slug: 'dorixonalar',
    icon: 'Cross',
    description: 'Dori-darmonlar, tibbiy buyumlar va navbatchi dorixonalar',
    order: 3,
  },
  {
    id: 'cat_kiyim',
    name: 'Kiyim do‘konlari',
    slug: 'kiyim-dokonlari',
    icon: 'Shirt',
    description: 'Erkaklar, ayollar va bolalar kiyimlari do‘konlari',
    order: 4,
  },
  {
    id: 'cat_elektronika',
    name: 'Elektronika do‘konlari',
    slug: 'elektronika',
    icon: 'Smartphone',
    description: 'Telefonlar, maishiy texnika va kompyuter jihozlari',
    order: 5,
  },
  {
    id: 'cat_kafelar',
    name: 'Kafelar',
    slug: 'kafelar',
    icon: 'Coffee',
    description: 'Qahvaxonalar, shirinliklar va oilaviy kafelar',
    order: 6,
  },
  {
    id: 'cat_restoranlar',
    name: 'Restoranlar',
    slug: 'restoranlar',
    icon: 'Utensils',
    description: 'Milliy va zamonaviy taomlar restoranlari',
    order: 7,
  },
  {
    id: 'cat_oshxonalar',
    name: 'Oshxonalar',
    slug: 'oshxonalar',
    icon: 'ChefHat',
    description: 'Milliy oshxonalar, choyxonalar va tezkor ovqatlanish joylari',
    order: 8,
  },
  {
    id: 'cat_qurilish',
    name: 'Qurilish mollari',
    slug: 'qurilish-mollari',
    icon: 'Hammer',
    description: 'Sement, yog‘och, santexnika va ta’mirlash materiallari',
    order: 9,
  },
  {
    id: 'cat_avto_ehtiyot',
    name: 'Avtomobil ehtiyot qismlari',
    slug: 'avto-ehtiyot-qismlari',
    icon: 'Car',
    description: 'Avto ehtiyot qismlar, moylar va shinalar do‘konlari',
    order: 10,
  },
  {
    id: 'cat_sartaroshxonalar',
    name: 'Sartaroshxonalar',
    slug: 'sartaroshxonalar',
    icon: 'Scissors',
    description: 'Erkaklar va ayollar go‘zallik salonlari hamda barbershop',
    order: 11,
  },
  {
    id: 'cat_avtoservislar',
    name: 'Avtoservislar',
    slug: 'avtoservislar',
    icon: 'Wrench',
    description: 'Avtomobil ta’mirlash, diagnostika va moy almashtirish',
    order: 12,
  },
  {
    id: 'cat_banklar',
    name: 'Banklar',
    slug: 'banklar',
    icon: 'Landmark',
    description: 'Bank filiallari, bankomatlar va to‘lov markazlari',
    order: 13,
  },
  {
    id: 'cat_boshqa',
    name: 'Boshqa xizmatlar',
    slug: 'boshqa-xizmatlar',
    icon: 'Briefcase',
    description: 'Turli maishiy, hujjat va tadbirkorlik xizmatlari',
    order: 14,
  },
];

export const DEFAULT_SITE_SETTINGS: SiteSetting = {
  heroTitle: 'Assalomu alaykum! GUZOR MAP platformasiga xush kelibsiz!',
  heroSubtitle:
    'Endi G‘uzordagi istalgan do‘konni topishingiz va uning hozir ochiq yoki yopiqligini bilishingiz mumkin!',
  heroBannerUrl: GENERATED_ASSETS.heroCity,
  promoBannerText: 'G‘uzor — hammasi bir xaritada!',
  promoBannerActive: false,
};
