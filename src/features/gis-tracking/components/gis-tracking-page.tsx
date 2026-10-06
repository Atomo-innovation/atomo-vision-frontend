import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { leafletLayer } from 'protomaps-leaflet';
import { MapPin, WifiOff } from 'lucide-react';
import 'leaflet/dist/leaflet.css';

const INDIA_CENTER: L.LatLngExpression = [22.5, 79];
const INDIA_BOUNDS = L.latLngBounds(
  [6.5, 68],
  [37.5, 97.5],
);
const MAX_ZOOM = 12;

export const GisTrackingPage = () => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const [mapError, setMapError] = useState(false);

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: INDIA_CENTER,
      zoom: 5,
      minZoom: 4,
      maxZoom: MAX_ZOOM,
      maxBounds: INDIA_BOUNDS,
      maxBoundsViscosity: 0.9,
      zoomControl: true,
      attributionControl: true,
    });

    map.attributionControl.setPrefix(false);

    try {
      const vectorLayer = leafletLayer({
        url: '/maps/india.pmtiles',
        flavor: 'light',
        lang: 'en',
      });

      vectorLayer.addTo(map);

      map.attributionControl.addAttribution(
        '© OpenStreetMap contributors',
      );
    } catch {
      setMapError(true);
    }

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  return (
    <div className="flex h-full min-h-[calc(100vh-2rem)] flex-col gap-5 p-4 text-slate-900 sm:p-6 lg:p-8">
      <header>
        <div className="flex items-center gap-2">
          <MapPin className="size-5 text-emerald-600" />
          <h1 className="text-xl font-bold tracking-tight">GIS Tracking</h1>
        </div>
        <p className="mt-1 text-sm text-slate-500">
          Fully offline India map with roads, names, places and essential map detail.
        </p>
      </header>

      <section className="relative min-h-[620px] flex-1 overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 shadow-sm">
        <div ref={mapContainerRef} className="h-[620px] w-full" />

        {mapError ? (
          <div className="absolute bottom-4 left-4 z-10 max-w-md rounded-xl border border-amber-200 bg-amber-50/95 px-4 py-3 shadow-lg">
            <div className="flex items-start gap-2">
              <WifiOff className="mt-0.5 size-4 shrink-0 text-amber-700" />
              <div>
                <p className="text-xs font-semibold text-amber-900">
                  Offline India map data could not be loaded
                </p>
                <p className="mt-1 text-[11px] leading-4 text-amber-800">
                  Make sure <code>/maps/india.pmtiles</code> exists after running
                  the India offline map builder.
                </p>
              </div>
            </div>
          </div>
        ) : null}
      </section>

      <p className="text-[11px] text-slate-400">
        Offline India map data: © OpenStreetMap contributors. No live tile service is used.
      </p>
    </div>
  );
};
