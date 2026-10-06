import { useEffect, useRef, useState } from 'react';
import maplibregl, { type Map as MapLibreMap } from 'maplibre-gl';
import { Protocol } from 'pmtiles';
import { MapPin, WifiOff } from 'lucide-react';
import 'maplibre-gl/dist/maplibre-gl.css';

const MAP_STYLE = '/maps/world-map-style.json';
const DEFAULT_CENTER: [number, number] = [0, 20];
const DEFAULT_ZOOM = 1.5;
const MAX_ZOOM = 14;

export const GisTrackingPage = () => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const [mapError, setMapError] = useState(false);

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const protocol = new Protocol();
    maplibregl.addProtocol('pmtiles', protocol.tile);

    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      style: MAP_STYLE,
      center: DEFAULT_CENTER,
      zoom: DEFAULT_ZOOM,
      minZoom: 0,
      maxZoom: MAX_ZOOM,
      renderWorldCopies: true,
      attributionControl: false,
      dragRotate: false,
      touchPitch: false,
      maxPitch: 0,
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    map.addControl(
      new maplibregl.AttributionControl({ compact: true }),
      'bottom-right',
    );

    map.on('error', () => setMapError(true));
    mapRef.current = map;

    return () => {
      map.remove();
      maplibregl.removeProtocol('pmtiles');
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
          Fully offline worldwide map with streets, roads, buildings and place labels.
        </p>
      </header>

      <section className="relative min-h-[620px] flex-1 overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 shadow-sm">
        <div ref={mapContainerRef} className="h-[620px] w-full" />

        {mapError ? (
          <div className="absolute bottom-4 left-4 z-10 max-w-md rounded-xl border border-amber-200 bg-amber-50/95 px-4 py-3 shadow-lg">
            <div className="flex items-start gap-2">
              <WifiOff className="mt-0.5 size-4 shrink-0 text-amber-700" />
              <div>
                <p className="text-xs font-semibold text-amber-900">Offline map data could not be loaded</p>
                <p className="mt-1 text-[11px] leading-4 text-amber-800">
                  Make sure <code>public/maps/world-vector.pmtiles</code> and
                  <code> public/maps/world-map-style.json</code> exist.
                </p>
              </div>
            </div>
          </div>
        ) : null}
      </section>

      <p className="text-[11px] text-slate-400">
        Offline map data: © OpenStreetMap contributors. No live tile service is used.
      </p>
    </div>
  );
};
