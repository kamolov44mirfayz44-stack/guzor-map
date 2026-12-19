import React from 'react';
import { MapExplorer } from '../components/MapExplorer';

export function MapPage() {
  const params = new URLSearchParams(window.location.search);
  const storeId = params.get('store');

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-5 pb-20">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
          G‘uzor tumani interaktiv xaritasi
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Do‘konlar, dorixonalar va xizmatlarni ko‘cha, sun’iy yo‘ldosh yoki 3D ko‘rinishda ko‘ring hamda marshrut oling.
        </p>
      </div>
      <MapExplorer initialStoreId={storeId} />
    </div>
  );
}
