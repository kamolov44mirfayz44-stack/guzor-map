import type { Store } from '../types';

export interface ImportantContact {
  id: string;
  group: 'shifoxona' | 'politsiya' | 'hokimiyat' | 'dorixona';
  groupLabel: string;
  name: string;
  address: string;
  hoursNote: string;
  phone: string;
  telHref?: string;
  mapQuery?: string;
  storeId?: string;
}

export const EMERGENCY_NUMBERS = [
  { code: '112', label: 'barcha favqulodda holatlar' },
  { code: '103', label: 'tez yordam' },
  { code: '102', label: 'politsiya' },
  { code: '101', label: 'yong‘in' },
  { code: '104', label: 'gaz xizmati' },
];

export const TOURIST_HELPLINE = {
  code: '1173',
  description: 'Turistlar uchun ma’lumot va yordam (IIV Xavfsiz turizm boshqarmasi), 24 soat',
};

export const GUZOR_IMPORTANT_CONTACTS: ImportantContact[] = [
  {
    id: 'imp_iib_guzor',
    group: 'politsiya',
    groupLabel: 'POLITSIYA (IIB)',
    name: 'G‘uzor tuman IIB',
    address: 'G‘uzor shahri, Mustaqillik ko‘chasi, 1-uy (Hokimiyat yaqinida)',
    hoursNote: '24 soat',
    phone: '102',
    telHref: 'tel:102',
    mapQuery: 'Guzar+IIB+Mustaqillik+1+Qashqadaryo',
  },
  {
    id: 'imp_ttb_guzor',
    group: 'shifoxona',
    groupLabel: 'SHIFOXONA VA KLINIKALAR',
    name: 'G‘uzor tuman Tibbiyot birlashmasi',
    address: 'G‘uzor tumani, Xo‘jaguzar MFY, O‘zbekiston ko‘chasi, 87-uy',
    hoursNote: 'Markaziy shifoxona',
    phone: '+998 75 552 10 21',
    telHref: 'tel:+998755521021',
    mapQuery: 'Guzar+tuman+tibbiyot+birlashmasi+Ozbekiston+87',
  },
  {
    id: 'imp_hokimiyat_guzor',
    group: 'hokimiyat',
    groupLabel: 'TUMAN HOKIMIYATI',
    name: 'G‘uzor tumani hokimiyati',
    address: 'G‘uzor shahri, Mustaqillik ko‘chasi, 14-uy',
    hoursNote: 'Rasmiy idora',
    phone: '+998 75 552 13 60',
    telHref: 'tel:+998755521360',
    mapQuery: 'Guzar+tumani+hokimiyati+Mustaqillik+14',
  },
  {
    id: 'imp_mexronaxon',
    group: 'dorixona',
    groupLabel: 'DORIXONALAR',
    name: 'Mexronaxon Farm Dorixonasi',
    address: 'Yonqishloq MFY, Gulshan ko‘chasi, 234-uy (Eski bozor yonida)',
    hoursNote: '08:00–22:00',
    phone: '',
    storeId: 'store_mexronaxon_farm',
  },
  {
    id: 'imp_apteka_plus',
    group: 'dorixona',
    groupLabel: 'DORIXONALAR',
    name: 'Apteka Plus №3',
    address: 'Xo‘jaguzar MFY, O‘zbekiston ko‘chasi, 162-uy (DXM yonida)',
    hoursNote: '08:00–20:00',
    phone: '',
    storeId: 'store_apteka_plus_3',
  },
  {
    id: 'imp_exomed',
    group: 'dorixona',
    groupLabel: 'DORIXONALAR',
    name: 'Exomed Dorixonasi',
    address: 'G‘uzor tumani, O‘zbekiston ko‘chasi, 12-uy',
    hoursNote: '09:00 dan ochiladi',
    phone: '+998 75 552 14 76',
    telHref: 'tel:+998755521476',
    storeId: 'store_exomed_dorixona',
  },
];

export function buildImportantContextForAI(stores: Store[]): string {
  const emergency = EMERGENCY_NUMBERS.map((e) => `${e.code} (${e.label})`).join(', ');
  const contacts = GUZOR_IMPORTANT_CONTACTS.map(
    (c) =>
      `${c.name} [${c.groupLabel}] — ${c.address} (${c.hoursNote}${c.phone ? `, tel: ${c.phone}` : ''})`,
  ).join('\n');
  return `Favqulodda raqamlar: ${emergency}. Turistlar yordam liniyasi: ${TOURIST_HELPLINE.code} (${TOURIST_HELPLINE.description}).\nMuhim manzillar:\n${contacts}\nJami ro‘yxatdagi obyektlar: ${stores.length} ta.`;
}
