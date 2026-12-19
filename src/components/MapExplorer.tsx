import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import {
  Box,
  Compass,
  ExternalLink,
  Globe,
  Layers,
  LocateFixed,
  MapPin,
  Navigation,
  Phone,
  Route,
  Store as StoreIcon,
  X,
} from 'lucide-react';
import { useApp, type EnrichedStore } from '../context/AppContext';
import { formatTodayHoursSummary, haversineDistanceKm } from '../lib/hours';
import { GUZOR_CENTER } from '../types';
import { StatusIndicator } from './StoreCard';

type MapLayerMode = 'street' | 'satellite' | 'terrain';

const LAYER_CONFIG: Record<
  MapLayerMode,
  { label: string; url: string; attribution: string }
> = {
  street: {
    label: 'Xarita',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap',
  },
  satellite: {
    label: 'Sun’iy yo‘ldosh',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: '&copy; Esri World Imagery',
  },
  terrain: {
    label: 'Rel’yef',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',
    attribution: '&copy; Esri Topo',
  },
};

function markerColorForStatus(code: EnrichedStore['computedStatus']['code']): string {
  if (code === 'open') return '#16A34A';
  if (code === 'closed') return '#DC2626';
  if (code === 'pending_review') return '#D97706';
  return '#64748B';
}

export function MapExplorer({ initialStoreId }: { initialStoreId?: string | null }) {
  const {
    stores,
    categories,
    navigate,
    userLocation,
    locating,
    locationError,
    requestUserLocation,
  } = useApp();

  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const markersGroupRef = useRef<L.LayerGroup | null>(null);
  const userMarkerRef = useRef<L.CircleMarker | null>(null);
  const routeLineRef = useRef<L.Polyline | null>(null);

  const [layerMode, setLayerMode] = useState<MapLayerMode>('street');
  const [is3DTilt, setIs3DTilt] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'closed'>('all');
  const [selectedStoreId, setSelectedStoreId] = useState<string | null>(initialStoreId || null);
  const [routeTargetId, setRouteTargetId] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  const filteredStores = useMemo(() => {
    const list = stores.filter((s) => {
      if (selectedCategory !== 'all' && s.categoryId !== selectedCategory) return false;
      if (statusFilter === 'open' && s.computedStatus.code !== 'open') return false;
      if (statusFilter === 'closed' && s.computedStatus.code !== 'closed') return false;
      return true;
    });
    if (userLocation) {
      return [...list].sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999));
    }
    return list;
  }, [stores, selectedCategory, statusFilter, userLocation]);

  const selectedStore = useMemo(
    () => stores.find((s) => s.id === selectedStoreId) || null,
    [stores, selectedStoreId],
  );

  useEffect(() => {
    setImgFailed(false);
  }, [selectedStoreId]);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [GUZOR_CENTER.lat, GUZOR_CENTER.lng],
      zoom: 14,
      zoomControl: true,
    });

    const initialLayer = L.tileLayer(LAYER_CONFIG.street.url, {
      attribution: LAYER_CONFIG.street.attribution,
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);

    mapRef.current = map;
    tileLayerRef.current = initialLayer;
    markersGroupRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      markersGroupRef.current = null;
    };
  }, []);

  // Switch tile layers
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }
    const cfg = LAYER_CONFIG[layerMode];
    tileLayerRef.current = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      maxZoom: 19,
    }).addTo(map);
  }, [layerMode]);

  // Render store markers
  useEffect(() => {
    const group = markersGroupRef.current;
    const map = mapRef.current;
    if (!group || !map) return;
    group.clearLayers();

    for (const store of filteredStores) {
      const color = markerColorForStatus(store.computedStatus.code);
      const isSelected = store.id === selectedStoreId;
      const size = isSelected ? 34 : 28;

      const html = `
        <div style="
          width:${size}px;
          height:${size}px;
          border-radius:50% 50% 50% 0;
          background:${color};
          transform:rotate(-45deg);
          border:3px solid #ffffff;
          box-shadow:0 4px 12px rgba(15,23,42,0.35);
          display:flex;
          align-items:center;
          justify-content:center;
        ">
          <span style="
            width:${isSelected ? 10 : 8}px;
            height:${isSelected ? 10 : 8}px;
            background:#ffffff;
            border-radius:50%;
            transform:rotate(45deg);
          "></span>
        </div>
      `;

      const icon = L.divIcon({
        className: 'guzor-custom-marker',
        html,
        iconSize: [size, size],
        iconAnchor: [size / 2, size],
      });

      const marker = L.marker([store.lat, store.lng], { icon });
      marker.on('click', () => {
        setSelectedStoreId(store.id);
        map.panTo([store.lat, store.lng], { animate: true });
      });
      marker.bindTooltip(store.name, { direction: 'top', offset: [0, -size] });
      marker.addTo(group);
    }
  }, [filteredStores, selectedStoreId]);

  // Focus initial store if provided via URL
  useEffect(() => {
    if (!initialStoreId || !mapRef.current) return;
    const target = stores.find((s) => s.id === initialStoreId);
    if (target) {
      setSelectedStoreId(target.id);
      mapRef.current.setView([target.lat, target.lng], 16, { animate: true });
    }
  }, [initialStoreId, stores]);

  // Render user location marker
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (userMarkerRef.current) {
      map.removeLayer(userMarkerRef.current);
      userMarkerRef.current = null;
    }
    if (userLocation) {
      userMarkerRef.current = L.circleMarker([userLocation.lat, userLocation.lng], {
        radius: 9,
        color: '#ffffff',
        weight: 3,
        fillColor: '#2563EB',
        fillOpacity: 1,
      })
        .bindTooltip('Sizning joylashuvingiz')
        .addTo(map);
      if (!initialStoreId) {
        map.panTo([userLocation.lat, userLocation.lng], { animate: true });
      }
    }
  }, [userLocation, initialStoreId]);

  // Draw route line when routeTargetId is set
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (routeLineRef.current) {
      map.removeLayer(routeLineRef.current);
      routeLineRef.current = null;
    }
    if (!routeTargetId) return;
    const target = stores.find((s) => s.id === routeTargetId);
    if (!target) return;

    const origin = userLocation || GUZOR_CENTER;
    routeLineRef.current = L.polyline(
      [
        [origin.lat, origin.lng],
        [target.lat, target.lng],
      ],
      {
        color: '#16A34A',
        weight: 4,
        dashArray: '8 8',
        opacity: 0.9,
      },
    ).addTo(map);

    const bounds = L.latLngBounds([
      [origin.lat, origin.lng],
      [target.lat, target.lng],
    ]);
    map.fitBounds(bounds, { padding: [50, 50] });
  }, [routeTargetId, userLocation, stores]);

  const routeDistanceKm = useMemo(() => {
    if (!routeTargetId) return null;
    const target = stores.find((s) => s.id === routeTargetId);
    if (!target) return null;
    const origin = userLocation || GUZOR_CENTER;
    return haversineDistanceKm(origin.lat, origin.lng, target.lat, target.lng);
  }, [routeTargetId, userLocation, stores]);

  return (
    <div className="flex flex-col lg:grid lg:grid-cols-12 gap-5">
      {/* Left Sidebar: Filters & Nearest Stores */}
      <aside className="lg:col-span-4 space-y-4 order-2 lg:order-1">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Compass className="w-4 h-4 text-emerald-600" />
              G‘uzor xaritasi
            </h2>
            <button
              type="button"
              onClick={requestUserLocation}
              disabled={locating}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <LocateFixed className="w-3.5 h-3.5" />
              {locating ? 'Aniqlanmoqda...' : 'Joylashuvim'}
            </button>
          </div>

          {locationError && (
            <p className="text-xs text-red-600 dark:text-red-400">{locationError}</p>
          )}

          {/* Status filter segmented control */}
          <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
            {(
              [
                { id: 'all', label: 'Barchasi' },
                { id: 'open', label: 'Hozir ochiq' },
                { id: 'closed', label: 'Yopiq' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`py-1.5 px-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  statusFilter === tab.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Category dropdown */}
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="w-full min-h-[40px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-800 dark:text-slate-200"
          >
            <option value="all">Barcha kategoriyalar</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>

        {/* Store list on map */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3 max-h-[460px] overflow-y-auto">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {userLocation ? 'Eng yaqin do‘konlar' : 'Xaritadagi do‘konlar'}
            </h3>
            <span className="text-xs font-mono-tabular text-slate-500">
              {filteredStores.length} ta
            </span>
          </div>

          {filteredStores.length === 0 ? (
            <div className="py-8 text-center space-y-2">
              <MapPin className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-700" />
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Ushbu filtr bo‘yicha tasdiqlangan do‘konlar topilmadi.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredStores.map((store) => (
                <button
                  key={store.id}
                  type="button"
                  onClick={() => {
                    setSelectedStoreId(store.id);
                    mapRef.current?.setView([store.lat, store.lng], 16, { animate: true });
                  }}
                  className={`w-full text-left py-3 px-2 rounded-xl transition-colors cursor-pointer space-y-1 ${
                    selectedStoreId === store.id
                      ? 'bg-emerald-50/70 dark:bg-emerald-950/30'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {store.name}
                    </span>
                    {store.distanceKm !== null && (
                      <span className="text-xs font-mono-tabular text-emerald-700 dark:text-emerald-400 shrink-0">
                        {store.distanceKm < 1
                          ? `${Math.round(store.distanceKm * 1000)} m`
                          : `${store.distanceKm.toFixed(1)} km`}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {store.categoryName} · {store.address}
                  </p>
                  <StatusIndicator store={store} compact />
                </button>
              ))}
            </div>
          )}
        </div>
      </aside>

      {/* Right Main Map Viewport */}
      <div className="lg:col-span-8 space-y-3 order-1 lg:order-2">
        {/* Map toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-2.5">
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
            {(Object.keys(LAYER_CONFIG) as MapLayerMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setLayerMode(mode)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  layerMode === mode
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                {LAYER_CONFIG[mode].label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIs3DTilt((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                is3DTilt
                  ? 'bg-[#0F172A] text-white border-[#0F172A] dark:bg-emerald-600 dark:border-emerald-600'
                  : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <Box className="w-3.5 h-3.5" />
              3D Ko‘rinish
            </button>
            <a
              href={`https://earth.google.com/web/@${
                selectedStore ? selectedStore.lat : GUZOR_CENTER.lat
              },${
                selectedStore ? selectedStore.lng : GUZOR_CENTER.lng
              },700a,1400d,35y,0h,45t,0r`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              <Globe className="w-3.5 h-3.5 text-emerald-600" />
              Google Earth 3D
            </a>
          </div>
        </div>

        {/* Map Canvas with explicit height */}
        <div className="relative w-full h-[460px] sm:h-[540px] rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900">
          <div
            ref={mapContainerRef}
            className={`w-full h-full ${is3DTilt ? 'leaflet-map-3d-tilt' : ''}`}
          />

          {/* Selected Store Floating Preview Card */}
          {selectedStore && (
            <div className="absolute bottom-4 left-4 right-4 sm:left-4 sm:right-auto sm:w-96 z-[400] bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200 dark:border-slate-700 rounded-2xl p-4 shadow-xl space-y-3">
              <div className="flex items-start gap-3">
                <div className="w-16 h-16 rounded-xl bg-slate-100 dark:bg-slate-800 overflow-hidden shrink-0">
                  {selectedStore.coverImageUrl && !imgFailed ? (
                    <img
                      src={selectedStore.coverImageUrl}
                      alt={selectedStore.name}
                      referrerPolicy="no-referrer"
                      onError={() => setImgFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-slate-400">
                      <StoreIcon className="w-6 h-6" />
                    </div>
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      {selectedStore.name}
                    </h4>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedStoreId(null);
                        setRouteTargetId(null);
                      }}
                      className="text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                      aria-label="Yopish"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    {selectedStore.address}
                  </p>
                  <div className="mt-1.5">
                    <StatusIndicator store={selectedStore} compact />
                  </div>
                  <p className="text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400 mt-1">
                    {formatTodayHoursSummary(selectedStore, selectedStore.openingHours)}
                  </p>
                </div>
              </div>

              {routeTargetId === selectedStore.id && routeDistanceKm !== null && (
                <div className="px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-300 flex items-center justify-between">
                  <span>
                    {userLocation ? 'Sizdan masofa:' : 'G‘uzor markazidan:'}
                  </span>
                  <span className="font-mono-tabular font-semibold">
                    {routeDistanceKm.toFixed(2)} km (~
                    {Math.max(2, Math.round((routeDistanceKm / 30) * 60))} daqiqa)
                  </span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => navigate(`/store/${selectedStore.id}`)}
                  className="min-h-[38px] px-3 rounded-xl bg-[#0F172A] hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                >
                  Batafsil
                </button>
                <button
                  type="button"
                  onClick={() => setRouteTargetId(selectedStore.id)}
                  className="min-h-[38px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Route className="w-3.5 h-3.5 text-emerald-600" />
                  Marshrut
                </button>
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${selectedStore.lat},${selectedStore.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[36px] px-3 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-medium inline-flex items-center justify-center gap-1.5"
                >
                  <Navigation className="w-3.5 h-3.5 text-emerald-600" />
                  Google Maps
                  <ExternalLink className="w-3 h-3 opacity-60" />
                </a>
                {/\d/.test(selectedStore.phone) ? (
                  <a
                    href={`tel:${selectedStore.phone.replace(/[^\d+]/g, '')}`}
                    className="min-h-[36px] px-3 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-medium inline-flex items-center justify-center gap-1.5"
                  >
                    <Phone className="w-3.5 h-3.5 text-emerald-600" />
                    Qo‘ng‘iroq
                  </a>
                ) : (
                  <span className="min-h-[36px] px-3 rounded-xl bg-slate-100/70 dark:bg-slate-800/60 text-slate-400 text-xs font-medium inline-flex items-center justify-center gap-1.5">
                    <Phone className="w-3.5 h-3.5" />
                    Raqam yo‘q
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
