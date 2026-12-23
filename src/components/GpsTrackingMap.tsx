import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AdvancedMarker,
  APIProvider,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useMap,
} from '@vis.gl/react-google-maps';
import {
  Crosshair,
  LocateFixed,
  Navigation,
  Play,
  Radio,
  ShieldAlert,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { FieldTask, GpsLog, LiveCoordinates, WorkerLocation } from '../types';
import {
  calculateDistanceMeters,
  captureCoordinatesWithFallback,
  formatTimestamp,
} from '../utils/validation';
import {
  DEFAULT_DEMO_LOCATIONS,
  recordWorkerGpsPing,
} from '../services/kaamproofService';

interface GpsTrackingMapProps {
  tasks: FieldTask[];
  workerLocations: WorkerLocation[];
  gpsLogs: GpsLog[];
  currentUserUid: string;
  currentUserName: string;
  onSelectTask?: (task: FieldTask) => void;
}

const DEMO_SITES: Array<{
  id: string;
  siteName: string;
  title: string;
  assignedToUid: string;
  assignedToName: string;
  lat: number;
  lng: number;
  geofenceMeters: number;
}> = [
  {
    id: 'demo_site_sushant',
    siteName: 'Sushant Lok Phase I · Block B',
    title: 'Split AC & Panel Audit',
    assignedToUid: 'pro_arjun_mehta',
    assignedToName: 'Arjun Mehta',
    lat: 28.464,
    lng: 77.082,
    geofenceMeters: 250,
  },
  {
    id: 'demo_site_sec56',
    siteName: 'Sector 56 Enclave',
    title: 'Deep Clean Verification',
    assignedToUid: 'pro_neha_yadav',
    assignedToName: 'Neha Yadav',
    lat: 28.4259,
    lng: 77.1012,
    geofenceMeters: 250,
  },
  {
    id: 'demo_site_cyberhub',
    siteName: 'DLF CyberHub Rooftop',
    title: 'Solar & Inverter Maintenance',
    assignedToUid: 'pro_priya_nair',
    assignedToName: 'Priya Nair',
    lat: 28.495,
    lng: 77.0894,
    geofenceMeters: 300,
  },
  {
    id: 'demo_site_golfcourse',
    siteName: 'Golf Course Rd Towers',
    title: 'MCB & Earth-Leakage Repair',
    assignedToUid: 'pro_vikram_sharma',
    assignedToName: 'Vikram Sharma',
    lat: 28.4459,
    lng: 77.0998,
    geofenceMeters: 250,
  },
];

interface MapsOverlayInstance {
  setMap: (map: unknown | null) => void;
}

interface GoogleMapsGlobal {
  maps?: {
    Circle: new (opts: Record<string, unknown>) => MapsOverlayInstance;
    Polyline: new (opts: Record<string, unknown>) => MapsOverlayInstance;
  };
}

// Native Google Maps Circle geofence + dashed worker route polyline overlay
function GeofenceAndRouteOverlay({
  sites,
  workers,
}: {
  sites: Array<{ id: string; lat: number; lng: number; geofenceMeters: number }>;
  workers: WorkerLocation[];
}) {
  const map = useMap();

  useEffect(() => {
    const gMaps = (globalThis as unknown as { google?: GoogleMapsGlobal }).google?.maps;
    if (!map || !gMaps) return;
    const overlays: MapsOverlayInstance[] = [];

    for (const site of sites) {
      const circle = new gMaps.Circle({
        map,
        center: { lat: site.lat, lng: site.lng },
        radius: Math.max(100, site.geofenceMeters || 250),
        strokeColor: '#115e4d',
        strokeOpacity: 0.75,
        strokeWeight: 1.5,
        fillColor: '#115e4d',
        fillOpacity: 0.12,
      });
      overlays.push(circle);
    }

    for (const w of workers) {
      const targetSite = sites.find((s) => s.id === w.activeTaskId);
      if (targetSite) {
        const line = new gMaps.Polyline({
          map,
          path: [
            { lat: w.lat, lng: w.lng },
            { lat: targetSite.lat, lng: targetSite.lng },
          ],
          geodesic: true,
          strokeColor: w.geofenceStatus === 'on_site' ? '#115e4d' : '#eb6a48',
          strokeOpacity: 0.85,
          strokeWeight: 2.5,
        });
        overlays.push(line);
      }
    }

    return () => {
      for (const item of overlays) item.setMap(null);
    };
  }, [map, sites, workers]);

  return null;
}

function WorkerMapPin({
  loc,
  onSelect,
  isSelected,
  onClose,
}: {
  loc: WorkerLocation;
  onSelect: () => void;
  isSelected: boolean;
  onClose: () => void;
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const bg =
    loc.geofenceStatus === 'on_site'
      ? '#115e4d'
      : loc.geofenceStatus === 'out_of_zone'
        ? '#c44d34'
        : '#eb6a48';

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: loc.lat, lng: loc.lng }}
        onClick={onSelect}
        title={`${loc.displayName} (${loc.geofenceStatus})`}
      >
        <Pin background={bg} borderColor="#14261e" glyphColor="#ffffff" scale={1.15} />
      </AdvancedMarker>
      {isSelected && marker && (
        <InfoWindow anchor={marker} onCloseClick={onClose} maxWidth={260}>
          <div className="p-1 space-y-1 text-[#14261e]">
            <div className="font-semibold text-sm">{loc.displayName}</div>
            <div className="text-xs text-[#5c665f]">
              {loc.activeSiteName || 'Active Field Beacon'}
            </div>
            <div className="text-[11px] font-mono text-[#5c665f]">
              {loc.lat.toFixed(5)}, {loc.lng.toFixed(5)} · ±{loc.accuracyMeters}m
            </div>
            {typeof loc.distanceToSiteMeters === 'number' && (
              <div className="text-xs font-medium text-[#115e4d]">
                {loc.distanceToSiteMeters}m from site · {loc.geofenceStatus.replace(/_/g, ' ')}
              </div>
            )}
          </div>
        </InfoWindow>
      )}
    </>
  );
}

function SiteMapPin({
  site,
  isSelected,
  onSelect,
  onClose,
  onInspect,
}: {
  site: {
    id: string;
    siteName: string;
    title: string;
    assignedToName: string;
    lat: number;
    lng: number;
    geofenceMeters: number;
  };
  isSelected: boolean;
  onSelect: () => void;
  onClose: () => void;
  onInspect?: () => void;
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: site.lat, lng: site.lng }}
        onClick={onSelect}
        title={site.siteName}
      >
        <Pin background="#14261e" borderColor="#115e4d" glyphColor="#fdfbf7" scale={0.95} />
      </AdvancedMarker>
      {isSelected && marker && (
        <InfoWindow anchor={marker} onCloseClick={onClose} maxWidth={270}>
          <div className="p-1 space-y-1.5 text-[#14261e]">
            <div className="text-xs font-medium text-[#5c665f]">{site.siteName}</div>
            <div className="font-semibold text-sm">{site.title}</div>
            <div className="text-xs text-[#49554d]">
              Pro: {site.assignedToName} · Geofence ±{site.geofenceMeters}m
            </div>
            {onInspect && (
              <button
                type="button"
                onClick={onInspect}
                className="mt-1 px-2.5 py-1 bg-[#14261e] text-white text-xs font-medium cursor-pointer"
              >
                Open Task &amp; Proofs
              </button>
            )}
          </div>
        </InfoWindow>
      )}
    </>
  );
}

// High-craft Gurugram Coordinate Radar Map when Google Maps JS tiles aren't configured
function GurugramVectorRadarMap({
  sites,
  workers,
  selectedKey,
  onSelectKey,
}: {
  sites: typeof DEMO_SITES;
  workers: WorkerLocation[];
  selectedKey: string | null;
  onSelectKey: (k: string | null) => void;
}) {
  const [zoom, setZoom] = useState(1);

  // Geographic projection bounds covering Gurugram service belt
  const bounds = useMemo(() => {
    const lats = [...sites.map((s) => s.lat), ...workers.map((w) => w.lat), 28.42, 28.50];
    const lngs = [...sites.map((s) => s.lng), ...workers.map((w) => w.lng), 77.065, 77.115];
    const minLat = Math.min(...lats) - 0.012;
    const maxLat = Math.max(...lats) + 0.012;
    const minLng = Math.min(...lngs) - 0.015;
    const maxLng = Math.max(...lngs) + 0.015;
    return { minLat, maxLat, minLng, maxLng };
  }, [sites, workers]);

  const project = useCallback(
    (lat: number, lng: number) => {
      const W = 800;
      const H = 460;
      const nx = (lng - bounds.minLng) / Math.max(0.01, bounds.maxLng - bounds.minLng);
      const ny = 1 - (lat - bounds.minLat) / Math.max(0.01, bounds.maxLat - bounds.minLat);
      const cx = W / 2 + (nx * W - W / 2) * zoom;
      const cy = H / 2 + (ny * H - H / 2) * zoom;
      return { x: cx, y: cy };
    },
    [bounds, zoom],
  );

  const selectedWorker = selectedKey?.startsWith('worker_')
    ? workers.find((w) => `worker_${w.uid}` === selectedKey)
    : null;
  const selectedSite = selectedKey?.startsWith('site_')
    ? sites.find((s) => `site_${s.id}` === selectedKey)
    : null;

  return (
    <div className="relative h-[460px] bg-[#0f2f27] overflow-hidden select-none">
      {/* Top-Left Live Coordinate HUD */}
      <div className="absolute top-3 left-3 z-10 bg-[#14261e]/92 border border-[#2b5446] px-3 py-2 text-[11px] font-mono text-[#fdfbf7] space-y-0.5">
        <div className="flex items-center gap-2 text-[#eb6a48] font-semibold">
          <LocateFixed className="w-3.5 h-3.5" />
          <span>GURUGRAM TELEMETRY GRID · LIVE</span>
        </div>
        <div className="text-[#b4d6cd] text-[10px]">
          {workers.length} beacons active · {sites.length} geofenced sites
        </div>
      </div>

      {/* Top-Right Zoom Controls */}
      <div className="absolute top-3 right-3 z-10 flex items-center gap-1 bg-[#14261e]/92 border border-[#2b5446] p-1">
        <button
          type="button"
          onClick={() => setZoom((z) => Math.max(0.85, Number((z - 0.25).toFixed(2))))}
          aria-label="Zoom out GPS grid"
          className="p-1.5 text-[#fdfbf7] hover:bg-[#1f4438] cursor-pointer"
        >
          <ZoomOut className="w-3.5 h-3.5" />
        </button>
        <span className="px-2 font-mono text-[10px] text-[#b4d6cd] tabular-nums">
          {zoom.toFixed(1)}x
        </span>
        <button
          type="button"
          onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.25).toFixed(2))))}
          aria-label="Zoom in GPS grid"
          className="p-1.5 text-[#fdfbf7] hover:bg-[#1f4438] cursor-pointer"
        >
          <ZoomIn className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* SVG Tactical Road & Coordinate Layer */}
      <svg viewBox="0 0 800 460" className="w-full h-full">
        {/* Lat/Lng coordinate graticule lines */}
        {[80, 160, 240, 320, 400].map((y) => (
          <line
            key={`h_${y}`}
            x1="0"
            y1={y}
            x2="800"
            y2={y}
            stroke="rgba(180,214,205,0.08)"
            strokeWidth="1"
          />
        ))}
        {[120, 240, 360, 480, 600, 720].map((x) => (
          <line
            key={`v_${x}`}
            x1={x}
            y1="0"
            x2={x}
            y2="460"
            stroke="rgba(180,214,205,0.08)"
            strokeWidth="1"
          />
        ))}

        {/* Representative Gurugram Arterial Corridors */}
        <path
          d="M 80 430 L 320 230 L 580 55"
          fill="none"
          stroke="rgba(247,244,238,0.16)"
          strokeWidth="4"
        />
        <path
          d="M 220 40 L 360 155 L 620 140"
          fill="none"
          stroke="rgba(247,244,238,0.14)"
          strokeWidth="3"
        />
        <path
          d="M 480 60 L 520 260 L 560 440"
          fill="none"
          stroke="rgba(247,244,238,0.15)"
          strokeWidth="3"
        />
        <text x="155" y="345" fill="rgba(180,214,205,0.4)" fontSize="9" fontFamily="monospace">
          NH-48 EXPRESSWAY
        </text>
        <text x="415" y="132" fill="rgba(180,214,205,0.4)" fontSize="9" fontFamily="monospace">
          MG ROAD
        </text>
        <text x="530" y="310" fill="rgba(180,214,205,0.4)" fontSize="9" fontFamily="monospace">
          GOLF COURSE RD
        </text>

        {/* Geofence Perimeter Circles + Route Polylines */}
        {sites.map((site) => {
          const pt = project(site.lat, site.lng);
          const rPx = Math.min(54, Math.max(22, (site.geofenceMeters / 10) * zoom));
          return (
            <g
              key={`site_${site.id}`}
              onClick={() => onSelectKey(`site_${site.id}`)}
              className="cursor-pointer"
            >
              <circle
                cx={pt.x}
                cy={pt.y}
                r={rPx}
                fill="rgba(29, 138, 126, 0.18)"
                stroke="#2dd4bf"
                strokeDasharray="4 4"
                strokeWidth="1.5"
              />
              <rect
                x={pt.x - 5}
                y={pt.y - 5}
                width="10"
                height="10"
                fill="#f7f4ee"
                stroke="#14261e"
                strokeWidth="2"
              />
              <text
                x={pt.x + 10}
                y={pt.y - 8}
                fill="#b4d6cd"
                fontSize="10"
                fontFamily="monospace"
              >
                {site.siteName.split('·')[0].trim()}
              </text>
            </g>
          );
        })}

        {/* Worker-to-Site Dashed Trajectories */}
        {workers.map((w) => {
          const site = sites.find((s) => s.id === w.activeTaskId);
          if (!site) return null;
          const p1 = project(w.lat, w.lng);
          const p2 = project(site.lat, site.lng);
          return (
            <line
              key={`route_${w.uid}`}
              x1={p1.x}
              y1={p1.y}
              x2={p2.x}
              y2={p2.y}
              stroke={w.geofenceStatus === 'on_site' ? '#34d399' : '#eb6a48'}
              strokeWidth="2"
              strokeDasharray="5 4"
            />
          );
        })}

        {/* Worker Live Beacons */}
        {workers.map((w) => {
          const pt = project(w.lat, w.lng);
          const color =
            w.geofenceStatus === 'on_site'
              ? '#10b981'
              : w.geofenceStatus === 'out_of_zone'
                ? '#ef4444'
                : '#eb6a48';
          const selected = selectedKey === `worker_${w.uid}`;
          return (
            <g
              key={`w_${w.uid}`}
              onClick={() => onSelectKey(`worker_${w.uid}`)}
              className="cursor-pointer"
            >
              <circle cx={pt.x} cy={pt.y} r={selected ? 18 : 13} fill={color} opacity="0.24" />
              <circle
                cx={pt.x}
                cy={pt.y}
                r={7}
                fill={color}
                stroke="#fdfbf7"
                strokeWidth="2.5"
              />
              <rect
                x={pt.x + 10}
                y={pt.y + 4}
                width={Math.max(82, w.displayName.length * 6.5)}
                height="18"
                rx="2"
                fill="rgba(20, 38, 30, 0.9)"
              />
              <text
                x={pt.x + 15}
                y={pt.y + 16}
                fill="#fdfbf7"
                fontSize="10"
                fontFamily="sans-serif"
                fontWeight="600"
              >
                {w.displayName}
              </text>
            </g>
          );
        })}
      </svg>

      {/* Bottom Selected Beacon/Site Card */}
      {(selectedWorker || selectedSite) && (
        <div className="absolute bottom-3 left-3 right-3 sm:right-auto sm:w-80 bg-[#fdfbf7] border border-[#e5e0d5] p-3.5 shadow-lg text-xs space-y-1">
          <div className="flex items-center justify-between">
            <span className="font-bold text-[#14261e]">
              {selectedWorker ? selectedWorker.displayName : selectedSite?.siteName}
            </span>
            <button
              type="button"
              onClick={() => onSelectKey(null)}
              className="font-mono text-[10px] uppercase text-[#5c665f] hover:text-[#14261e] cursor-pointer"
            >
              Close
            </button>
          </div>
          {selectedWorker ? (
            <>
              <div className="text-[#49554d]">
                {selectedWorker.activeSiteName || 'Active Beacon'}
              </div>
              <div className="font-mono text-[11px] text-[#115e4d]">
                {selectedWorker.lat.toFixed(5)}, {selectedWorker.lng.toFixed(5)} · ±
                {selectedWorker.accuracyMeters}m · {selectedWorker.distanceToSiteMeters ?? 0}m offset
              </div>
            </>
          ) : (
            selectedSite && (
              <>
                <div className="text-[#49554d]">
                  {selectedSite.title} · Assigned: {selectedSite.assignedToName}
                </div>
                <div className="font-mono text-[11px] text-[#115e4d]">
                  {selectedSite.lat.toFixed(5)}, {selectedSite.lng.toFixed(5)} · Geofence ±
                  {selectedSite.geofenceMeters}m
                </div>
              </>
            )
          )}
        </div>
      )}
    </div>
  );
}

export function GpsTrackingMap({
  tasks,
  workerLocations,
  gpsLogs,
  currentUserUid,
  currentUserName,
  onSelectTask,
}: GpsTrackingMapProps) {
  const mapsApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
  const [selectedMarkerKey, setSelectedMarkerKey] = useState<string | null>(null);
  const [liveCoords, setLiveCoords] = useState<LiveCoordinates | null>(null);
  const [gpsWatchActive, setGpsWatchActive] = useState(false);
  const [gpsStatusMsg, setGpsStatusMsg] = useState<string | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [selectedTaskIdForCheckIn, setSelectedTaskIdForCheckIn] = useState<string>('');
  const [simulatedDrift, setSimulatedDrift] = useState(0);

  const activeTasks = tasks.filter((t) => t.status !== 'approved_paid');
  const activeTask =
    activeTasks.find((t) => t.id === selectedTaskIdForCheckIn) || activeTasks[0] || null;

  // Merge live Firestore locations + curated active demo beacons for an immediately rich view
  const combinedLocations = useMemo(() => {
    const map: Record<string, WorkerLocation> = {};
    for (const demo of DEFAULT_DEMO_LOCATIONS) {
      map[demo.uid] = { ...demo };
    }
    for (const live of workerLocations) {
      map[live.uid] = live;
    }
    // Apply interactive simulation nudge to en-route Priya beacon if clicked
    if (simulatedDrift > 0 && map.pro_priya_nair && !workerLocations.some((w) => w.uid === 'pro_priya_nair')) {
      const factor = Math.min(1, simulatedDrift * 0.25);
      const nextLat = Number((28.4912 + (28.495 - 28.4912) * factor).toFixed(5));
      const nextLng = Number((77.0865 + (77.0894 - 77.0865) * factor).toFixed(5));
      const nextDist = calculateDistanceMeters(nextLat, nextLng, 28.495, 77.0894);
      map.pro_priya_nair = {
        ...map.pro_priya_nair,
        lat: nextLat,
        lng: nextLng,
        distanceToSiteMeters: nextDist,
        geofenceStatus: nextDist <= 300 ? 'on_site' : 'en_route',
      };
    }
    return Object.values(map);
  }, [workerLocations, simulatedDrift]);

  const combinedSites = useMemo(() => {
    if (tasks.length > 0) {
      return tasks.map((t) => ({
        id: t.id,
        siteName: t.siteName,
        title: t.title,
        assignedToUid: t.assignedToUid,
        assignedToName: t.assignedToName,
        lat: t.targetLat,
        lng: t.targetLng,
        geofenceMeters: t.geofenceMeters,
      }));
    }
    return DEMO_SITES;
  }, [tasks]);

  const defaultCenter = combinedLocations[0]
    ? { lat: combinedLocations[0].lat, lng: combinedLocations[0].lng }
    : { lat: 28.462, lng: 77.086 };

  const handleCaptureSinglePing = useCallback(async () => {
    setGpsError(null);
    setGpsStatusMsg('Acquiring GPS telemetry fix...');
    try {
      const coords = await captureCoordinatesWithFallback(
        activeTask?.targetLat ?? 28.464,
        activeTask?.targetLng ?? 77.082,
      );
      setLiveCoords(coords);
      const result = await recordWorkerGpsPing({
        uid: currentUserUid,
        displayName: currentUserName,
        coords,
        activeTask,
        eventType: 'check_in',
      });
      const sourceText = coords.source === 'device_gps' ? 'Device GPS' : 'Site-Pin GPS';
      setGpsStatusMsg(
        activeTask
          ? `${sourceText} Check-In logged (${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}) · ${result.distanceMeters}m from ${activeTask.siteName}`
          : `${sourceText} beacon published (${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)})`,
      );
    } catch (err) {
      setGpsError(err instanceof Error ? err.message : 'Unable to capture GPS location.');
      setGpsStatusMsg(null);
    }
  }, [currentUserUid, currentUserName, activeTask]);

  useEffect(() => {
    if (!gpsWatchActive || !navigator.geolocation) return;
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const coords: LiveCoordinates = {
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
          accuracyMeters: Math.round(pos.coords.accuracy || 15),
          capturedAt: new Date().toISOString(),
          source: 'device_gps',
        };
        setLiveCoords(coords);
        void recordWorkerGpsPing({
          uid: currentUserUid,
          displayName: currentUserName,
          coords,
          activeTask,
          eventType: 'periodic_ping',
        });
      },
      (err) => {
        setGpsError(err.message || 'Live browser GPS stream unavailable in this preview.');
        setGpsWatchActive(false);
      },
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 15000 },
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, [gpsWatchActive, currentUserUid, currentUserName, activeTask]);

  return (
    <div className="space-y-6">
      {/* Live GPS Controls Bar */}
      <div className="bg-[#fdfbf7] border border-[#e5e0d5] p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 font-serif-display text-lg font-bold text-[#14261e]">
            <Navigation className="w-4 h-4 text-[#115e4d]" />
            <span>Real-Time Field GPS Telemetry &amp; Geofencing</span>
          </div>
          <p className="text-xs text-[#5c665f] font-mono">
            {liveCoords
              ? `Fix: ${liveCoords.lat.toFixed(5)}, ${liveCoords.lng.toFixed(5)} (±${liveCoords.accuracyMeters}m · ${liveCoords.source === 'device_gps' ? 'Device GPS' : 'Site Fallback'})`
              : `${combinedLocations.length} live beacons tracked · Haversine geofence boundary ±250m`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {activeTasks.length > 0 && (
            <select
              value={activeTask?.id || ''}
              onChange={(e) => setSelectedTaskIdForCheckIn(e.target.value)}
              className="px-3 py-2 text-xs font-medium bg-white border border-[#ddd7ca] text-[#14261e] max-w-[200px] truncate"
            >
              {activeTasks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.siteName} — {t.title}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={() => void handleCaptureSinglePing()}
            className="inline-flex items-center gap-2 px-4 py-2.5 font-mono text-[11px] uppercase tracking-wider font-semibold text-white bg-[#115e4d] hover:bg-[#0d4a3c] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Crosshair className="w-3.5 h-3.5" />
            Capture GPS Check-In
          </button>

          <button
            type="button"
            onClick={() => setSimulatedDrift((d) => (d >= 4 ? 0 : d + 1))}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 font-mono text-[11px] uppercase tracking-wider font-semibold text-[#14261e] bg-white border border-[#ddd7ca] hover:border-[#14261e] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 text-[#eb6a48]" />
            Step En-Route Pro
          </button>

          <button
            type="button"
            onClick={() => setGpsWatchActive((prev) => !prev)}
            className={`inline-flex items-center gap-2 px-3.5 py-2.5 font-mono text-[11px] uppercase tracking-wider font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              gpsWatchActive
                ? 'bg-[#edf7f4] border-[#115e4d] text-[#115e4d]'
                : 'bg-white border-[#ddd7ca] text-[#14261e] hover:border-[#14261e]'
            }`}
          >
            <Radio className={`w-3.5 h-3.5 ${gpsWatchActive ? 'text-[#115e4d]' : ''}`} />
            {gpsWatchActive ? 'Live Beacon On' : 'Live Watch'}
          </button>
        </div>
      </div>

      {gpsStatusMsg && (
        <div className="bg-[#edf7f4] border border-[#b7dfd4] text-[#115e4d] text-xs px-4 py-3">
          {gpsStatusMsg}
        </div>
      )}
      {gpsError && (
        <div className="bg-red-50 border border-red-200 text-red-800 text-xs px-4 py-3 flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>{gpsError}</span>
        </div>
      )}

      {/* Map + Live Roster Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-[#fdfbf7] border border-[#e5e0d5] overflow-hidden">
          {mapsApiKey ? (
            <APIProvider apiKey={mapsApiKey} libraries={['marker']}>
              <GoogleMap
                mapId="DEMO_MAP_ID"
                defaultCenter={defaultCenter}
                defaultZoom={12}
                gestureHandling="greedy"
                internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                style={{ width: '100%', height: '460px' }}
              >
                <GeofenceAndRouteOverlay
                  sites={combinedSites}
                  workers={combinedLocations}
                />
                {combinedSites.map((site) => {
                  const matchedTask = tasks.find((t) => t.id === site.id);
                  return (
                    <SiteMapPin
                      key={`site_${site.id}`}
                      site={site}
                      isSelected={selectedMarkerKey === `site_${site.id}`}
                      onSelect={() => setSelectedMarkerKey(`site_${site.id}`)}
                      onClose={() => setSelectedMarkerKey(null)}
                      onInspect={
                        matchedTask && onSelectTask
                          ? () => onSelectTask(matchedTask)
                          : undefined
                      }
                    />
                  );
                })}
                {combinedLocations.map((loc) => (
                  <WorkerMapPin
                    key={`worker_${loc.uid}`}
                    loc={loc}
                    isSelected={selectedMarkerKey === `worker_${loc.uid}`}
                    onSelect={() => setSelectedMarkerKey(`worker_${loc.uid}`)}
                    onClose={() => setSelectedMarkerKey(null)}
                  />
                ))}
              </GoogleMap>
            </APIProvider>
          ) : (
            <GurugramVectorRadarMap
              sites={combinedSites}
              workers={combinedLocations}
              selectedKey={selectedMarkerKey}
              onSelectKey={setSelectedMarkerKey}
            />
          )}
        </div>

        {/* Active Beacons Panel */}
        <div className="lg:col-span-4 bg-[#fdfbf7] border border-[#e5e0d5] overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-[#e5e0d5]">
            <h3 className="font-serif-display text-base font-bold text-[#14261e]">
              Active Employee Beacons ({combinedLocations.length})
            </h3>
            <p className="text-xs text-[#5c665f] mt-0.5">
              Green = Inside geofence · Coral = En route · Red = Out of zone
            </p>
          </div>
          <div className="divide-y divide-[#e5e0d5] overflow-y-auto max-h-[400px]">
            {combinedLocations.map((loc) => {
              const statusColor =
                loc.geofenceStatus === 'on_site'
                  ? 'text-[#115e4d]'
                  : loc.geofenceStatus === 'out_of_zone'
                    ? 'text-[#c44d34]'
                    : 'text-[#eb6a48]';
              const isSelected = selectedMarkerKey === `worker_${loc.uid}`;

              return (
                <button
                  key={loc.uid}
                  type="button"
                  onClick={() => setSelectedMarkerKey(`worker_${loc.uid}`)}
                  className={`w-full text-left p-4 space-y-1.5 transition-colors cursor-pointer ${
                    isSelected ? 'bg-[#edf7f4]' : 'hover:bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[#14261e] truncate">
                      {loc.displayName}
                    </span>
                    <span
                      className={`font-mono text-[10px] uppercase tracking-wider font-semibold whitespace-nowrap ${statusColor}`}
                    >
                      {loc.geofenceStatus.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <div className="text-xs text-[#5c665f] truncate">
                    {loc.activeSiteName || 'No site linked'}
                  </div>
                  <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-[#5c665f]">
                    <span>
                      {loc.lat.toFixed(5)}, {loc.lng.toFixed(5)}
                    </span>
                    <span>
                      {typeof loc.distanceToSiteMeters === 'number'
                        ? `${loc.distanceToSiteMeters}m offset`
                        : `±${loc.accuracyMeters}m`}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Immutable GPS Audit Trail */}
      <div className="bg-[#fdfbf7] border border-[#e5e0d5] overflow-hidden">
        <div className="px-6 py-4 border-b border-[#e5e0d5] flex items-center justify-between">
          <div>
            <h3 className="font-serif-display text-lg font-bold text-[#14261e]">
              GPS Check-In &amp; Photo Geo-Tag Audit Trail
            </h3>
            <p className="text-xs text-[#5c665f]">
              Immutable coordinate log stamped during check-ins and Before/After photo uploads
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-[#5c665f]">
            {gpsLogs.length} events
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#e5e0d5] bg-[#f7f4ee] font-mono text-[10px] uppercase tracking-wider text-[#5c665f]">
                <th className="py-3 px-6">Employee</th>
                <th className="py-3 px-4">Event</th>
                <th className="py-3 px-4">Coordinates</th>
                <th className="py-3 px-4 text-right">Site Offset</th>
                <th className="py-3 px-4">Geofence</th>
                <th className="py-3 px-6 text-right">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e5e0d5] text-xs">
              {gpsLogs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-[#5c665f]">
                    Click &ldquo;Capture GPS Check-In&rdquo; above or upload a Before/After photo to
                    log immutable GPS events.
                  </td>
                </tr>
              ) : (
                gpsLogs.slice(0, 25).map((log) => (
                  <tr key={log.id} className="hover:bg-white/70">
                    <td className="py-3 px-6 font-medium text-[#14261e]">{log.workerName}</td>
                    <td className="py-3 px-4 text-[#49554d]">{log.eventType.replace(/_/g, ' ')}</td>
                    <td className="py-3 px-4 font-mono tabular-nums text-[#49554d]">
                      {log.lat.toFixed(5)}, {log.lng.toFixed(5)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#14261e]">
                      {log.distanceFromSiteMeters}m
                    </td>
                    <td
                      className={`py-3 px-4 font-medium ${
                        log.withinGeofence ? 'text-[#115e4d]' : 'text-[#c44d34]'
                      }`}
                    >
                      {log.withinGeofence ? 'Within Zone' : 'Out of Zone'}
                    </td>
                    <td className="py-3 px-6 text-right font-mono tabular-nums text-[#5c665f]">
                      {formatTimestamp(log.createdAt)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
