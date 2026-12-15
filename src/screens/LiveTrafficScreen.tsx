import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  Map as GoogleMap,
  Pin,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  BellOff,
  Car,
  CheckCircle2,
  Compass,
  Crosshair,
  Navigation,
  Radar,
  RefreshCw,
  Route as RouteIcon,
  ShieldAlert,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  AppLanguage,
  BookingEntity,
  CorridorTrafficStatus,
  DriveTrafficPreferences,
  DriverPosition,
  EvaluatedRouteLane,
  TrafficAlertItem,
  TrafficSeverity,
} from '../types/carHisab';
import { TrafficAutocompleteInput } from '../components/TrafficAutocompleteInput';
import {
  PRESET_HUB_LOCATIONS,
  buildCorridorTrafficAlert,
  buildRouteEscapeAlert,
  computeTrafficAwareLanes,
  haversineKm,
  scan50kmCorridors,
} from '../services/trafficMonitor';
import {
  acquireDriveWakeLock,
  releaseDriveWakeLock,
  requestBrowserNotificationPermission,
  sendTrafficNotification,
  speakTrafficAdvice,
  stopSpeaking,
} from '../services/voiceAndAlertService';

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) ?? '';
const ALERT_COOLDOWN_MS = 90_000;
const DRIVE_RESCAN_DISTANCE_KM = 3.0;
const DRIVE_RESCAN_INTERVAL_MS = 180_000;

interface LiveTrafficScreenProps {
  language: AppLanguage;
  isDark: boolean;
  bookings: BookingEntity[];
  driveModeActive: boolean;
  onToggleDriveMode: (active: boolean) => void;
  preferences: DriveTrafficPreferences;
  onUpdatePreferences: (next: DriveTrafficPreferences) => void;
  onToast: (msg: string) => void;
  onBack: () => void;
}

function getSeverityMeta(severity: TrafficSeverity, isBn: boolean) {
  if (severity === 'HEAVY') {
    return {
      label: isBn ? 'ভারী জ্যাম' : 'Heavy Traffic',
      shortLabel: isBn ? 'ভারী' : 'Heavy',
      textClass: 'text-red-600 dark:text-red-400',
      surfaceClass: 'border-red-300 bg-red-50/70 dark:border-red-900/60 dark:bg-red-950/30',
      barClass: 'bg-red-500',
      pinBg: '#dc2626',
    };
  }
  if (severity === 'MODERATE') {
    return {
      label: isBn ? 'ধীর গতি' : 'Moderate',
      shortLabel: isBn ? 'ধীর' : 'Slow',
      textClass: 'text-amber-600 dark:text-amber-400',
      surfaceClass: 'border-amber-300 bg-amber-50/70 dark:border-amber-900/60 dark:bg-amber-950/30',
      barClass: 'bg-amber-500',
      pinBg: '#d97706',
    };
  }
  return {
    label: isBn ? 'রাস্তা ফাঁকা' : 'Low Traffic',
    shortLabel: isBn ? 'ফাঁকা' : 'Clear',
    textClass: 'text-emerald-600 dark:text-emerald-400',
    surfaceClass: 'border-emerald-300 bg-emerald-50/70 dark:border-emerald-900/60 dark:bg-emerald-950/30',
    barClass: 'bg-emerald-500',
    pinBg: '#059669',
  };
}

interface TrafficMapOverlaysProps {
  driverPos: DriverPosition;
  radiusKm: number;
  destination: { name: string; address: string; location: { lat: number; lng: number } } | null;
  corridors: CorridorTrafficStatus[];
  routeLanes: EvaluatedRouteLane[];
  selectedLaneIndex: number;
  showTrafficLayer: boolean;
  recenterSignal: number;
  onSelectLane: (routeIndex: number) => void;
  onMapPickLocation: (coords: { lat: number; lng: number }) => void;
  isBn: boolean;
}

function TrafficMapOverlays({
  driverPos,
  radiusKm,
  destination,
  corridors,
  routeLanes,
  selectedLaneIndex,
  showTrafficLayer,
  recenterSignal,
  onSelectLane,
  onMapPickLocation,
  isBn,
}: TrafficMapOverlaysProps) {
  const map = useMap();
  const mapsLib = useMapsLibrary('maps');

  const trafficLayerRef = useRef<google.maps.TrafficLayer | null>(null);
  const circleRef = useRef<google.maps.Circle | null>(null);
  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const onSelectLaneRef = useRef(onSelectLane);
  const onMapPickRef = useRef(onMapPickLocation);

  useEffect(() => {
    onSelectLaneRef.current = onSelectLane;
    onMapPickRef.current = onMapPickLocation;
  });

  // Live Google TrafficLayer
  useEffect(() => {
    if (!map || !mapsLib) return;
    if (!trafficLayerRef.current) {
      trafficLayerRef.current = new mapsLib.TrafficLayer();
    }
    trafficLayerRef.current.setMap(showTrafficLayer ? map : null);
    return () => {
      trafficLayerRef.current?.setMap(null);
    };
  }, [map, mapsLib, showTrafficLayer]);

  // 50 km Radar Circle
  useEffect(() => {
    if (!map || !mapsLib) return;
    if (!circleRef.current) {
      circleRef.current = new mapsLib.Circle({
        strokeColor: '#10b981',
        strokeOpacity: 0.55,
        strokeWeight: 1.5,
        fillColor: '#10b981',
        fillOpacity: 0.05,
        clickable: false,
      });
    }
    circleRef.current.setCenter({ lat: driverPos.lat, lng: driverPos.lng });
    circleRef.current.setRadius(radiusKm * 1000);
    circleRef.current.setMap(map);
  }, [map, mapsLib, driverPos.lat, driverPos.lng, radiusKm]);

  useEffect(() => {
    return () => {
      circleRef.current?.setMap(null);
      circleRef.current = null;
    };
  }, []);

  const lastFittedDestKeyRef = useRef<string | null>(null);
  const destKey = destination ? `${destination.location.lat},${destination.location.lng}` : 'none';

  // Recenter camera on explicit request or first fix
  useEffect(() => {
    if (!map) return;
    if (recenterSignal > 0) {
      map.panTo({ lat: driverPos.lat, lng: driverPos.lng });
      map.setZoom(13);
    }
  }, [map, recenterSignal, driverPos.lat, driverPos.lng]);

  // Allow tapping map to reposition 50km center when testing or planning
  useEffect(() => {
    if (!map) return;
    const listener = map.addListener('dblclick', (e: google.maps.MapMouseEvent) => {
      if (e.latLng) {
        onMapPickRef.current({ lat: e.latLng.lat(), lng: e.latLng.lng() });
      }
    });
    return () => listener.remove();
  }, [map]);

  // Render traffic-aware polylines (active + alternatives) in useRef (allowing free zoom/pan)
  useEffect(() => {
    polylinesRef.current.forEach((p) => p.setMap(null));
    polylinesRef.current = [];
    if (!map || routeLanes.length === 0) return;

    const created: google.maps.Polyline[] = [];

    // Draw non-selected lanes first underneath
    for (const lane of routeLanes) {
      if (lane.routeIndex === selectedLaneIndex) continue;
      const altPolys = lane.routeObj.createPolylines({
        polylineOptions: {
          strokeColor: lane.isRecommendedEscape ? '#10b981' : '#737373',
          strokeOpacity: 0.55,
          strokeWeight: 5,
        },
      });
      altPolys.forEach((poly) => {
        poly.setOptions({ zIndex: 10, clickable: true });
        poly.addListener('click', () => {
          onSelectLaneRef.current(lane.routeIndex);
        });
        poly.setMap(map);
        created.push(poly);
      });
    }

    // Draw selected lane on top with speed-aware TRAFFIC_ON_POLYLINE styling
    const selectedLane =
      routeLanes.find((l) => l.routeIndex === selectedLaneIndex) ?? routeLanes[0];
    if (selectedLane) {
      const activePolys = selectedLane.routeObj.createPolylines({
        polylineOptions: (defaultOpts) => ({
          ...defaultOpts,
          strokeWeight: 7,
          strokeOpacity: 0.95,
          zIndex: 25,
        }),
      });
      activePolys.forEach((poly) => {
        poly.setMap(map);
        created.push(poly);
      });

      // Only fit bounds once per destination so user can freely zoom/pan/rotate map
      if (selectedLane.routeObj.viewport && lastFittedDestKeyRef.current !== destKey) {
        lastFittedDestKeyRef.current = destKey;
        map.fitBounds(selectedLane.routeObj.viewport, { top: 48, right: 40, bottom: 48, left: 40 });
      }
    }

    polylinesRef.current = created;

    return () => {
      created.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, [map, routeLanes, selectedLaneIndex, destKey]);

  return (
    <>
      {/* Driver Live Position Marker */}
      <AdvancedMarker
        position={{ lat: driverPos.lat, lng: driverPos.lng }}
        title={isBn ? 'আপনার বর্তমান অবস্থান' : 'Your Live Position'}
      >
        <div className="flex flex-col items-center">
          <div className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-white bg-black text-white shadow-lg dark:border-black dark:bg-white dark:text-black">
            <Car className="h-5 w-5" />
          </div>
          <span className="mt-1 rounded bg-black/85 px-1.5 py-0.5 text-[10px] font-bold text-white">
            {isBn ? 'আপনি' : 'YOU'}
          </span>
        </div>
      </AdvancedMarker>

      {/* 50 km Corridor Directional Pins */}
      {corridors.map((c) => {
        const meta = getSeverityMeta(c.severity, isBn);
        return (
          <AdvancedMarker
            key={c.id}
            position={c.targetLatLng}
            title={`${isBn ? c.directionLabelBn : c.directionLabelEn}: +${c.delayMinutes}m`}
          >
            <div className="flex items-center gap-1 rounded-lg border border-black/15 bg-white/95 px-2 py-1 text-[10px] font-bold text-black shadow-md dark:border-white/20 dark:bg-neutral-950/95 dark:text-white">
              <span className={`inline-block h-2 w-2 rounded-full ${meta.barClass}`} />
              <span>{isBn ? c.directionLabelBn : c.directionLabelEn.replace(' Corridor', '').replace(' Highway', '')}</span>
              <span className={`font-mono tabular-nums ${meta.textClass}`}>+{c.delayMinutes}m</span>
            </div>
          </AdvancedMarker>
        );
      })}

      {/* Destination Marker */}
      {destination && (
        <AdvancedMarker position={destination.location} title={destination.name}>
          <Pin background="#000000" borderColor="#ffffff" glyphColor="#ffffff" />
        </AdvancedMarker>
      )}
    </>
  );
}

interface InnerCockpitProps extends LiveTrafficScreenProps {
  onSelectManualDestination?: () => void;
}

function LiveTrafficCockpit({
  language,
  isDark,
  bookings,
  driveModeActive,
  onToggleDriveMode,
  preferences,
  onUpdatePreferences,
  onToast,
  onBack,
}: InnerCockpitProps) {
  const isBn = language === 'BANGLA';
  const routesLib = useMapsLibrary('routes');
  const placesLib = useMapsLibrary('places');

  const [driverPos, setDriverPos] = useState<DriverPosition>({
    lat: PRESET_HUB_LOCATIONS[0].lat,
    lng: PRESET_HUB_LOCATIONS[0].lng,
    label: isBn ? PRESET_HUB_LOCATIONS[0].labelBn : PRESET_HUB_LOCATIONS[0].label,
  });
  const [gpsEnabled, setGpsEnabled] = useState(false);
  const [gpsStatusText, setGpsStatusText] = useState<string>(
    isBn ? 'হাব লোকেশন সক্রিয় (লাইভ GPS চালু করুন)' : 'Hub origin active (tap GPS for live tracking)',
  );
  const [recenterSignal, setRecenterSignal] = useState(0);

  const [destination, setDestination] = useState<{
    name: string;
    address: string;
    location: { lat: number; lng: number };
  } | null>(null);
  const [showTrafficLayer, setShowTrafficLayer] = useState(true);

  const [corridors, setCorridors] = useState<CorridorTrafficStatus[]>([]);
  const [isScanningCorridors, setIsScanningCorridors] = useState(false);
  const [corridorError, setCorridorError] = useState<string | null>(null);
  const [lastScanTime, setLastScanTime] = useState<number | null>(null);

  const [routeLanes, setRouteLanes] = useState<EvaluatedRouteLane[]>([]);
  const [selectedLaneIndex, setSelectedLaneIndex] = useState(0);
  const [isComputingRoutes, setIsComputingRoutes] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);

  const [alerts, setAlerts] = useState<TrafficAlertItem[]>([]);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [notificationPerm, setNotificationPerm] = useState<NotificationPermission | 'unsupported'>(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported',
  );

  // Deduplication, cooldown, and loop-prevention refs
  const lastAlertSentRef = useRef<Record<string, number>>({});
  const lastCorridorScanKeyRef = useRef<string | null>(null);
  const lastCorridorScanOriginRef = useRef<{ lat: number; lng: number; time: number } | null>(null);
  const lastRouteKeyRef = useRef<string | null>(null);
  const routeRequestSeqRef = useRef(0);
  const gpsWatchIdRef = useRef<number | null>(null);

  const upcomingBookings = useMemo(
    () =>
      bookings
        .filter((b) => b.status === 'CONFIRMED' || b.status === 'PENDING')
        .slice(0, 3),
    [bookings],
  );

  const emitDriveAlert = useCallback(
    (alert: TrafficAlertItem, forceSpeak = false) => {
      const now = Date.now();
      const prevTime = lastAlertSentRef.current[alert.signature] ?? 0;
      if (!forceSpeak && now - prevTime < ALERT_COOLDOWN_MS) {
        return;
      }
      lastAlertSentRef.current[alert.signature] = now;

      setAlerts((prev) => [alert, ...prev].slice(0, 20));

      if (preferences.notificationsEnabled) {
        sendTrafficNotification(alert.headline, alert.escapeAdvice, alert.signature);
      }

      if ((driveModeActive || forceSpeak) && preferences.voiceEnabled) {
        speakTrafficAdvice(alert.spokenText, language, {
          withChime: true,
          isHeavyAlert: alert.severity === 'HEAVY',
          onSpeakingChange: setIsSpeaking,
        });
      }
    },
    [driveModeActive, language, preferences.notificationsEnabled, preferences.voiceEnabled],
  );

  // Manage GPS Watch Lifecycle (explicit consent)
  const stopGpsWatch = useCallback(() => {
    if (gpsWatchIdRef.current !== null && 'geolocation' in navigator) {
      navigator.geolocation.clearWatch(gpsWatchIdRef.current);
      gpsWatchIdRef.current = null;
    }
    setGpsEnabled(false);
    setGpsStatusText(isBn ? 'লাইভ GPS বন্ধ' : 'Live GPS paused');
  }, [isBn]);

  const startGpsWatch = useCallback(() => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setGpsStatusText(isBn ? 'ব্রাউজারে GPS সমর্থিত নয়' : 'GPS unavailable in browser');
      return;
    }
    if (gpsWatchIdRef.current !== null) {
      navigator.geolocation.clearWatch(gpsWatchIdRef.current);
    }
    setGpsEnabled(true);
    setGpsStatusText(isBn ? 'GPS অবস্থান খোঁজা হচ্ছে...' : 'Locating live GPS...');

    gpsWatchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const speedKmh =
          pos.coords.speed !== null && Number.isFinite(pos.coords.speed)
            ? Math.round(pos.coords.speed * 3.6)
            : null;
        setDriverPos({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          heading: pos.coords.heading,
          speedKmh,
          label: isBn ? 'লাইভ GPS' : 'Live GPS',
        });
        setGpsStatusText(
          isBn
            ? `লাইভ GPS সংযুক্ত${speedKmh !== null ? ` · ${speedKmh} কিমি/ঘণ্টা` : ''}`
            : `Live GPS locked${speedKmh !== null ? ` · ${speedKmh} km/h` : ''}`,
        );
      },
      (err) => {
        setGpsEnabled(false);
        setGpsStatusText(
          err.code === 1
            ? isBn
              ? 'GPS অনুমতি দেওয়া হয়নি — হাব লোকেশন ব্যবহৃত হচ্ছে'
              : 'GPS permission denied — using hub origin'
            : isBn
              ? 'GPS সংকেত পাওয়া যায়নি — হাব লোকেশন সক্রিয়'
              : 'GPS signal unavailable — using hub origin',
        );
      },
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 12000 },
    );
  }, [isBn]);

  useEffect(() => {
    return () => {
      if (gpsWatchIdRef.current !== null && typeof navigator !== 'undefined' && 'geolocation' in navigator) {
        navigator.geolocation.clearWatch(gpsWatchIdRef.current);
      }
      void releaseDriveWakeLock();
      stopSpeaking();
    };
  }, []);

  // 50km Corridor Matrix Scanner (deduplicated & non-retrying on errors)
  const runCorridorScan = useCallback(
    async (origin: { lat: number; lng: number }, force = false) => {
      if (!routesLib) return;
      const roundedKey = `${origin.lat.toFixed(2)},${origin.lng.toFixed(2)}`;
      if (!force && lastCorridorScanKeyRef.current === roundedKey) return;
      lastCorridorScanKeyRef.current = roundedKey;

      setIsScanningCorridors(true);
      setCorridorError(null);
      try {
        const list = await scan50kmCorridors(routesLib, origin);
        setCorridors(list);
        setLastScanTime(Date.now());
        lastCorridorScanOriginRef.current = { lat: origin.lat, lng: origin.lng, time: Date.now() };

        if (driveModeActive || force) {
          const alert = buildCorridorTrafficAlert(list, language);
          if (alert) {
            emitDriveAlert(alert, false);
          }
        }
      } catch (err) {
        // Latch lastCorridorScanKeyRef so failed requests never auto-retry
        setCorridorError(
          err instanceof Error
            ? err.message
            : isBn
              ? '৫০ কিমি ট্রাফিক স্ক্যান করা যায়নি।'
              : 'Could not scan 50 km corridors.',
        );
      } finally {
        setIsScanningCorridors(false);
      }
    },
    [driveModeActive, emitDriveAlert, isBn, language, routesLib],
  );

  // Trigger initial corridor scan once routesLib is ready
  useEffect(() => {
    if (!routesLib) return;
    void runCorridorScan({ lat: driverPos.lat, lng: driverPos.lng }, false);
  }, [routesLib, driverPos.lat, driverPos.lng, runCorridorScan]);

  // Periodic Drive Mode GPS-distance or interval scan (cooldown-protected)
  useEffect(() => {
    if (!driveModeActive || !routesLib) return;
    const prev = lastCorridorScanOriginRef.current;
    if (prev) {
      const movedKm = haversineKm(prev, driverPos);
      if (movedKm >= DRIVE_RESCAN_DISTANCE_KM) {
        void runCorridorScan({ lat: driverPos.lat, lng: driverPos.lng }, true);
      }
    }
  }, [driveModeActive, driverPos, routesLib, runCorridorScan]);

  useEffect(() => {
    if (!driveModeActive || !routesLib) return;
    const timer = window.setInterval(() => {
      void runCorridorScan({ lat: driverPos.lat, lng: driverPos.lng }, true);
    }, DRIVE_RESCAN_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [driveModeActive, driverPos.lat, driverPos.lng, routesLib, runCorridorScan]);

  // Compute traffic-aware routes & alternative lanes when destination is set
  const destLat = destination?.location.lat ?? null;
  const destLng = destination?.location.lng ?? null;
  const destName = destination?.name ?? '';

  const runDestinationRouteCheck = useCallback(
    async (force = false) => {
      if (!routesLib || destLat === null || destLng === null) {
        setRouteLanes([]);
        setRouteError(null);
        return;
      }

      const originKey = `${driverPos.lat.toFixed(3)},${driverPos.lng.toFixed(3)}`;
      const destKey = `${destLat.toFixed(4)},${destLng.toFixed(4)}`;
      const reqKey = `${originKey}->${destKey}::tolls:${preferences.avoidTolls}`;
      if (!force && lastRouteKeyRef.current === reqKey) return;
      lastRouteKeyRef.current = reqKey;

      const reqSeq = ++routeRequestSeqRef.current;
      setIsComputingRoutes(true);
      setRouteError(null);

      try {
        const lanes = await computeTrafficAwareLanes(
          routesLib,
          { lat: driverPos.lat, lng: driverPos.lng },
          { lat: destLat, lng: destLng },
          preferences.avoidTolls,
          language,
        );
        if (reqSeq !== routeRequestSeqRef.current) return;

        setRouteLanes(lanes);
        if (lanes.length > 0) {
          setSelectedLaneIndex(lanes[0].routeIndex);
          if (driveModeActive || force) {
            const routeAlert = buildRouteEscapeAlert(lanes, lanes[0].routeIndex, destName, language);
            if (routeAlert) {
              emitDriveAlert(routeAlert, false);
            }
          }
        } else {
          setRouteError(isBn ? 'কোনো রুট পাওয়া যায়নি।' : 'No driving route found.');
        }
      } catch (err) {
        if (reqSeq !== routeRequestSeqRef.current) return;
        setRouteError(
          err instanceof Error
            ? err.message
            : isBn
              ? 'ট্রাফিক রুট হিসাব করা যায়নি।'
              : 'Unable to calculate traffic-aware routes.',
        );
      } finally {
        if (reqSeq === routeRequestSeqRef.current) {
          setIsComputingRoutes(false);
        }
      }
    },
    [
      destLat,
      destLng,
      destName,
      driverPos.lat,
      driverPos.lng,
      driveModeActive,
      emitDriveAlert,
      isBn,
      language,
      preferences.avoidTolls,
      routesLib,
    ],
  );

  useEffect(() => {
    if (destLat === null || destLng === null) {
      setRouteLanes([]);
      setRouteError(null);
      lastRouteKeyRef.current = null;
      return;
    }
    void runDestinationRouteCheck(false);
  }, [destLat, destLng, runDestinationRouteCheck]);

  // Quick-select destination from an upcoming Car Hisab Booking
  const handleSelectBookingDestination = useCallback(
    async (booking: BookingEntity) => {
      if (!placesLib) {
        onToast(isBn ? 'ম্যাপ লোড হচ্ছে, একটু অপেক্ষা করুন...' : 'Maps loading, please wait...');
        return;
      }
      try {
        const { places } = await placesLib.Place.searchByText({
          textQuery: booking.dropLocation,
          fields: ['displayName', 'formattedAddress', 'location'],
          maxResultCount: 1,
          locationBias: {
            center: { lat: driverPos.lat, lng: driverPos.lng },
            radius: 50000,
          },
        });
        const first = places?.[0];
        if (!first?.location) {
          onToast(
            isBn
              ? `"${booking.dropLocation}"-এর ম্যাপ অবস্থান পাওয়া যায়নি`
              : `Could not locate "${booking.dropLocation}" on map`,
          );
          return;
        }
        const lat =
          typeof first.location.lat === 'function'
            ? first.location.lat()
            : Number(first.location.lat);
        const lng =
          typeof first.location.lng === 'function'
            ? first.location.lng()
            : Number(first.location.lng);
        setDestination({
          name: first.displayName || booking.dropLocation,
          address: first.formattedAddress || booking.dropLocation,
          location: { lat, lng },
        });
      } catch (err) {
        onToast(
          isBn ? 'বুকিং গন্তব্য খোঁজা যায়নি।' : 'Failed to look up booking destination.',
        );
        console.error(err);
      }
    },
    [driverPos.lat, driverPos.lng, isBn, onToast, placesLib],
  );

  // Derived 50km summaries
  const clearestCorridor = corridors[0] ?? null;
  const heaviestCorridor = corridors.length > 0 ? corridors[corridors.length - 1] : null;
  const heavyCount = corridors.filter((c) => c.severity === 'HEAVY').length;
  const clearCount = corridors.filter((c) => c.severity === 'LOW').length;

  const overallEscapeAdvice = useMemo(() => {
    if (routeLanes.length > 1) {
      const best = routeLanes[0];
      const worst = routeLanes[routeLanes.length - 1];
      const saved = Math.max(0, worst.durationMinutes - best.durationMinutes);
      if (isBn) {
        return saved > 0
          ? `${best.label} সবচেয়ে ফাঁকা লেন (${best.durationMinutes} মি.) — ${worst.label} থেকে ${saved} মিনিট সাশ্রয় হবে।`
          : `${best.label} দিয়ে চলাচল স্বাভাবিক আছে (${best.durationMinutes} মি.)।`;
      }
      return saved > 0
        ? `Take ${best.label} (${best.durationMinutes} min) to escape heavy traffic and save ${saved} mins vs ${worst.label}.`
        : `${best.label} is your fastest lane (${best.durationMinutes} min).`;
    }
    if (clearestCorridor && heaviestCorridor) {
      if (heaviestCorridor.severity === 'HEAVY') {
        return isBn
          ? `${heaviestCorridor.directionLabelBn}-এ ভারী জ্যাম (+${heaviestCorridor.delayMinutes} মি.)। জ্যাম এড়াতে ${clearestCorridor.directionLabelBn} দিয়ে যান (+${clearestCorridor.delayMinutes} মি.)।`
          : `Heavy congestion on ${heaviestCorridor.directionLabelEn} (+${heaviestCorridor.delayMinutes}m delay). Escape via ${clearestCorridor.directionLabelEn} (+${clearestCorridor.delayMinutes}m).`;
      }
      return isBn
        ? `৫০ কিমির মধ্যে ${clearestCorridor.directionLabelBn} সবচেয়ে ফাঁকা (${clearestCorridor.liveMinutes} মি.)।`
        : `${clearestCorridor.directionLabelEn} is the clearest lane within 50 km (${clearestCorridor.liveMinutes} min).`;
    }
    return isBn
      ? '৫০ কিমি এলাকার লাইভ ট্রাফিক বিশ্লেষণ হচ্ছে...'
      : 'Analyzing live 50 km traffic lanes...';
  }, [clearestCorridor, heaviestCorridor, isBn, routeLanes]);

  // Toggle Drive Mode ON / OFF (user gesture unlocks speech + notifications + wakeLock)
  const handleDriveModeToggle = useCallback(async () => {
    const nextActive = !driveModeActive;
    onToggleDriveMode(nextActive);

    if (nextActive) {
      startGpsWatch();
      await acquireDriveWakeLock();

      if (preferences.notificationsEnabled && notificationPerm === 'default') {
        const perm = await requestBrowserNotificationPermission();
        setNotificationPerm(perm);
      }

      if (preferences.voiceEnabled) {
        const intro = isBn
          ? `ড্রাইভ মোড চালু হয়েছে। ৫০ কিমি এলাকার লাইভ ট্রাফিক নজরদারি চলছে। ${overallEscapeAdvice}`
          : `Drive Mode active. Monitoring 50 kilometer live traffic lanes. ${overallEscapeAdvice}`;
        speakTrafficAdvice(intro, language, {
          withChime: true,
          isHeavyAlert: false,
          onSpeakingChange: setIsSpeaking,
        });
      }

      void runCorridorScan({ lat: driverPos.lat, lng: driverPos.lng }, true);
      if (destLat !== null && destLng !== null) {
        void runDestinationRouteCheck(true);
      }
    } else {
      stopSpeaking();
      setIsSpeaking(false);
      await releaseDriveWakeLock();
      onToast(isBn ? 'ড্রাইভ মোড বন্ধ করা হয়েছে' : 'Drive Mode turned off');
    }
  }, [
    destLat,
    destLng,
    driverPos.lat,
    driverPos.lng,
    driveModeActive,
    isBn,
    language,
    notificationPerm,
    onToast,
    onToggleDriveMode,
    overallEscapeAdvice,
    preferences.notificationsEnabled,
    preferences.voiceEnabled,
    runCorridorScan,
    runDestinationRouteCheck,
    startGpsWatch,
  ]);

  const handleSpeakNow = useCallback(() => {
    const spoken = speakTrafficAdvice(overallEscapeAdvice, language, {
      withChime: true,
      isHeavyAlert: heaviestCorridor?.severity === 'HEAVY',
      onSpeakingChange: setIsSpeaking,
    });
    if (!spoken) {
      onToast(
        isBn ? 'এই ব্রাউজারে ভয়েস রিডার সমর্থিত নয়' : 'Voice readback not supported in this browser',
      );
    }
  }, [heaviestCorridor?.severity, isBn, language, onToast, overallEscapeAdvice]);

  const handleToggleNotifications = useCallback(async () => {
    const nextVal = !preferences.notificationsEnabled;
    if (nextVal) {
      const perm = await requestBrowserNotificationPermission();
      setNotificationPerm(perm);
      if (perm === 'denied') {
        onToast(isBn ? 'ব্রাউজার নোটিফিকেশন অনুমতি ব্লক করা আছে' : 'Browser notifications are blocked in settings');
        return;
      }
    }
    onUpdatePreferences({ ...preferences, notificationsEnabled: nextVal });
    onToast(
      nextVal
        ? isBn ? 'ট্রাফিক অ্যালার্ট ও নোটিফিকেশন চালু হয়েছে' : 'Traffic notifications enabled'
        : isBn ? 'ট্রাফিক নোটিফিকেশন বন্ধ করা হয়েছে' : 'Traffic notifications disabled',
    );
    if (nextVal) {
      sendTrafficNotification(
        isBn ? 'ট্রাফিক অ্যালার্ট সক্রিয়' : 'Traffic Alerts Active',
        overallEscapeAdvice,
        'toggle-test',
      );
    }
  }, [isBn, onToast, onUpdatePreferences, overallEscapeAdvice, preferences]);

  return (
    <div className="mx-auto max-w-7xl space-y-4 px-4 pb-28 pt-4">
      {/* Header & Drive Mode Cockpit Bar */}
      <div className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              aria-label={isBn ? 'পেছনে যান' : 'Back'}
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-neutral-200 bg-neutral-50 hover:bg-neutral-100 dark:border-neutral-800 dark:bg-neutral-900 dark:hover:bg-neutral-800"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-lg font-extrabold tracking-tight">
                {isBn ? 'লাইভ ট্রাফিক ও ড্রাইভ মোড' : 'Live Traffic & Drive Mode'}
              </h1>
              <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
                <span>{gpsStatusText}</span>
                {lastScanTime && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {new Date(lastScanTime).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Voice Mute / Unmute */}
            <button
              type="button"
              onClick={() => {
                const nextVoice = !preferences.voiceEnabled;
                if (!nextVoice) stopSpeaking();
                onUpdatePreferences({ ...preferences, voiceEnabled: nextVoice });
              }}
              aria-label={isBn ? 'ভয়েস টগল' : 'Toggle Voice'}
              className={`flex min-h-[44px] items-center gap-2 rounded-xl border px-3.5 text-xs font-bold whitespace-nowrap shrink-0 transition ${
                preferences.voiceEnabled
                  ? 'border-neutral-300 bg-neutral-100 text-black dark:border-neutral-700 dark:bg-neutral-900 dark:text-white'
                  : 'border-neutral-200 text-neutral-500 dark:border-neutral-800 dark:text-neutral-400'
              }`}
            >
              {preferences.voiceEnabled ? (
                <Volume2 className={`h-4 w-4 ${isSpeaking ? 'text-emerald-500' : ''}`} />
              ) : (
                <VolumeX className="h-4 w-4" />
              )}
              <span>{preferences.voiceEnabled ? (isBn ? 'ভয়েস চালু' : 'Voice On') : isBn ? 'মিউট' : 'Muted'}</span>
            </button>

            {/* Notifications Toggle */}
            <button
              type="button"
              onClick={() => {
                void handleToggleNotifications();
              }}
              aria-label={isBn ? 'নোটিফিকেশন টগল' : 'Toggle Notifications'}
              className={`flex min-h-[44px] items-center gap-2 rounded-xl border px-3.5 text-xs font-bold whitespace-nowrap shrink-0 transition ${
                preferences.notificationsEnabled
                  ? 'border-neutral-300 bg-neutral-100 text-black dark:border-neutral-700 dark:bg-neutral-900 dark:text-white'
                  : 'border-neutral-200 text-neutral-500 dark:border-neutral-800 dark:text-neutral-400'
              }`}
            >
              {preferences.notificationsEnabled ? (
                <Bell className="h-4 w-4" />
              ) : (
                <BellOff className="h-4 w-4" />
              )}
              <span>{isBn ? 'অ্যালার্ট' : 'Alerts'}</span>
            </button>

            {/* Primary Drive Mode Toggle */}
            <button
              type="button"
              onClick={() => {
                void handleDriveModeToggle();
              }}
              className={`flex min-h-[44px] items-center gap-2 rounded-xl px-4 text-xs font-extrabold whitespace-nowrap shrink-0 transition ${
                driveModeActive
                  ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                  : 'bg-black text-white hover:bg-neutral-800 dark:bg-white dark:text-black dark:hover:bg-neutral-200'
              }`}
            >
              <Navigation className="h-4 w-4" />
              <span>
                {driveModeActive
                  ? isBn
                    ? 'ড্রাইভ মোড চালু'
                    : 'Drive Mode ON'
                  : isBn
                    ? 'ড্রাইভ মোড চালু করুন'
                    : 'Start Drive Mode'}
              </span>
            </button>
          </div>
        </div>

        {/* Active Escape Advice Banner */}
        <div
          className={`mt-3 flex flex-col gap-3 rounded-xl border p-3.5 sm:flex-row sm:items-center sm:justify-between ${
            heaviestCorridor?.severity === 'HEAVY' || routeLanes.some((r) => r.severity === 'HEAVY')
              ? 'border-red-300 bg-red-50/70 dark:border-red-900/60 dark:bg-red-950/30'
              : 'border-emerald-300 bg-emerald-50/70 dark:border-emerald-900/60 dark:bg-emerald-950/30'
          }`}
        >
          <div className="flex min-w-0 items-start gap-2.5">
            {heaviestCorridor?.severity === 'HEAVY' ? (
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-red-600 dark:text-red-400" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
            )}
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-black dark:text-white">
                {isBn ? 'লাইভ জ্যাম এড়ানোর পরামর্শ' : 'Live Escape Advice'}
              </div>
              <p className="mt-0.5 text-xs font-medium text-neutral-700 dark:text-neutral-200">
                {overallEscapeAdvice}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSpeakNow}
            className="flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl border border-black/15 bg-white px-3.5 text-xs font-bold text-black hover:bg-neutral-50 dark:border-white/20 dark:bg-black dark:text-white dark:hover:bg-neutral-900"
          >
            <Volume2 className="h-4 w-4" />
            <span>{isBn ? 'শুনুন' : 'Speak Advice'}</span>
          </button>
        </div>
      </div>

      {/* Main Split Grid: Left = Map Canvas, Right = 50km Corridor Radar & Lanes */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left Column: Destination Search + Interactive Google Map */}
        <div className="space-y-3 lg:col-span-7">
          {/* Destination Search & Booking Quick-Picks */}
          <div className="rounded-2xl border border-neutral-200 bg-white p-3.5 dark:border-neutral-800 dark:bg-neutral-950">
            <TrafficAutocompleteInput
              language={language}
              originBias={{ lat: driverPos.lat, lng: driverPos.lng }}
              selectedLabel={destination?.name ?? ''}
              onSelectDestination={(dest) => setDestination(dest)}
              onClearDestination={() => setDestination(null)}
            />

            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    if (gpsEnabled) stopGpsWatch();
                    else startGpsWatch();
                  }}
                  className={`flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3 text-xs font-bold transition ${
                    gpsEnabled
                      ? 'border-emerald-500 bg-emerald-600 text-white'
                      : 'border-neutral-200 bg-neutral-50 text-black hover:bg-neutral-100 dark:border-neutral-800 dark:bg-neutral-900 dark:text-white'
                  }`}
                >
                  <Crosshair className="h-3.5 w-3.5" />
                  <span>{gpsEnabled ? (isBn ? 'GPS চালু' : 'GPS Active') : isBn ? 'লাইভ GPS' : 'Live GPS'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setRecenterSignal((s) => s + 1)}
                  className="flex min-h-[40px] items-center gap-1.5 rounded-lg border border-neutral-200 bg-neutral-50 px-3 text-xs font-bold text-black hover:bg-neutral-100 dark:border-neutral-800 dark:bg-neutral-900 dark:text-white"
                >
                  <Compass className="h-3.5 w-3.5" />
                  <span>{isBn ? 'সেন্টার' : 'Recenter'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowTrafficLayer((v) => !v)}
                  className={`flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3 text-xs font-bold transition ${
                    showTrafficLayer
                      ? 'border-black bg-black text-white dark:border-white dark:bg-white dark:text-black'
                      : 'border-neutral-200 bg-neutral-50 text-neutral-600 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-400'
                  }`}
                >
                  <Radar className="h-3.5 w-3.5" />
                  <span>{isBn ? 'ট্রাফিক লেয়ার' : 'Traffic Layer'}</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  void runCorridorScan({ lat: driverPos.lat, lng: driverPos.lng }, true);
                  if (destination) void runDestinationRouteCheck(true);
                }}
                disabled={isScanningCorridors || isComputingRoutes}
                className="flex min-h-[40px] items-center gap-1.5 rounded-lg border border-neutral-200 bg-neutral-50 px-3 text-xs font-bold hover:bg-neutral-100 disabled:opacity-50 dark:border-neutral-800 dark:bg-neutral-900"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isScanningCorridors || isComputingRoutes ? 'animate-spin' : ''}`}
                />
                <span>{isBn ? 'স্ক্যান' : 'Refresh'}</span>
              </button>
            </div>

            {/* Preset Hub Origins + Upcoming Booking Destinations */}
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-neutral-100 pt-2.5 dark:border-neutral-900">
              <span className="text-[11px] font-semibold text-neutral-500">
                {isBn ? 'হাব:' : 'Hub:'}
              </span>
              {PRESET_HUB_LOCATIONS.map((hub) => (
                <button
                  key={hub.label}
                  type="button"
                  onClick={() => {
                    stopGpsWatch();
                    setDriverPos({
                      lat: hub.lat,
                      lng: hub.lng,
                      label: isBn ? hub.labelBn : hub.label,
                    });
                    setGpsStatusText(isBn ? hub.labelBn : hub.label);
                    setRecenterSignal((s) => s + 1);
                  }}
                  className="rounded-lg border border-neutral-200 px-2.5 py-1 text-[11px] font-semibold text-neutral-700 hover:border-black hover:text-black dark:border-neutral-800 dark:text-neutral-300 dark:hover:border-white dark:hover:text-white"
                >
                  {isBn ? hub.labelBn.split(' ')[0] : hub.label.split(' ')[0]}
                </button>
              ))}

              {upcomingBookings.length > 0 && (
                <>
                  <span className="ml-2 text-[11px] font-semibold text-neutral-500">
                    {isBn ? 'বুকিং:' : 'Bookings:'}
                  </span>
                  {upcomingBookings.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => {
                        void handleSelectBookingDestination(b);
                      }}
                      className="max-w-[140px] truncate rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-900 hover:bg-emerald-100 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300"
                    >
                      {b.dropLocation}
                    </button>
                  ))}
                </>
              )}
            </div>
          </div>

          {/* Interactive Google Map Viewport (Explicit height for CF2 + mapId for CF9) */}
          <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-neutral-100 dark:border-neutral-800 dark:bg-neutral-900">
            <div className="h-[380px] w-full sm:h-[460px] lg:h-[600px]">
              <GoogleMap
                defaultCenter={{ lat: driverPos.lat, lng: driverPos.lng }}
                defaultZoom={11}
                mapId="DEMO_MAP_ID"
                colorScheme={isDark ? 'DARK' : 'LIGHT'}
                gestureHandling="greedy"
                disableDefaultUI={false}
                streetViewControl={false}
                mapTypeControl={false}
                internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                className="h-full w-full"
              >
                <TrafficMapOverlays
                  driverPos={driverPos}
                  radiusKm={preferences.radiusKm}
                  destination={destination}
                  corridors={corridors}
                  routeLanes={routeLanes}
                  selectedLaneIndex={selectedLaneIndex}
                  showTrafficLayer={showTrafficLayer}
                  recenterSignal={recenterSignal}
                  onSelectLane={setSelectedLaneIndex}
                  onMapPickLocation={(coords) => {
                    stopGpsWatch();
                    setDriverPos({
                      lat: coords.lat,
                      lng: coords.lng,
                      label: isBn ? 'ম্যাপ পিন অবস্থান' : 'Pinned Map Location',
                    });
                    setGpsStatusText(
                      isBn
                        ? `পিন পজিশন (${coords.lat.toFixed(3)}, ${coords.lng.toFixed(3)})`
                        : `Pinned (${coords.lat.toFixed(3)}, ${coords.lng.toFixed(3)})`,
                    );
                  }}
                  isBn={isBn}
                />
              </GoogleMap>
            </div>

            {/* Map Legend Footer */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-neutral-200 bg-white px-3.5 py-2 text-[11px] text-neutral-600 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-400">
              <div className="flex flex-wrap items-center gap-3">
                <span className="flex items-center gap-1.5 font-semibold">
                  <span className="inline-block h-2.5 w-2.5 rounded-full bg-emerald-500" />
                  {isBn ? 'ফাঁকা লেন' : 'Clear'}
                </span>
                <span className="flex items-center gap-1.5 font-semibold">
                  <span className="inline-block h-2.5 w-2.5 rounded-full bg-amber-500" />
                  {isBn ? 'ধীর গতি' : 'Slow'}
                </span>
                <span className="flex items-center gap-1.5 font-semibold">
                  <span className="inline-block h-2.5 w-2.5 rounded-full bg-red-500" />
                  {isBn ? 'ভারী জ্যাম' : 'Heavy Jam'}
                </span>
              </div>
              <span className="font-mono tabular-nums">
                {isBn ? 'স্ক্যান ব্যাসার্ধ: ৫০ কিমি · ডাবল-ট্যাপে লোকেশন বদলান' : '50 km Radar · Double-tap map to reposition'}
              </span>
            </div>
          </div>
        </div>

        {/* Right Column: Visual 50km Traffic Information + Alternative Lanes + Notification Log */}
        <div className="space-y-4 lg:col-span-5">
          {/* 50 km Radar Overview Stats */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-2xl border border-neutral-200 bg-white p-3.5 dark:border-neutral-800 dark:bg-neutral-950">
              <div className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400">
                {isBn ? 'স্ক্যান এলাকা' : 'Radar Area'}
              </div>
              <div className="mt-1 font-mono text-xl font-black tabular-nums">50 km</div>
              <div className="mt-0.5 text-[11px] text-neutral-500">
                {corridors.length} {isBn ? 'করিডোর' : 'corridors'}
              </div>
            </div>

            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-3.5 dark:border-emerald-900/50 dark:bg-emerald-950/20">
              <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                {isBn ? 'ফাঁকা লেন' : 'Clear Lanes'}
              </div>
              <div className="mt-1 font-mono text-xl font-black tabular-nums text-emerald-700 dark:text-emerald-300">
                {clearCount}
              </div>
              <div className="mt-0.5 truncate text-[11px] text-emerald-700/80 dark:text-emerald-400/80">
                {clearestCorridor
                  ? isBn
                    ? clearestCorridor.directionLabelBn
                    : clearestCorridor.directionLabelEn.replace(' Corridor', '')
                  : '—'}
              </div>
            </div>

            <div className="rounded-2xl border border-red-200 bg-red-50/50 p-3.5 dark:border-red-900/50 dark:bg-red-950/20">
              <div className="text-[11px] font-semibold text-red-700 dark:text-red-400">
                {isBn ? 'ভারী জ্যাম' : 'Heavy Zones'}
              </div>
              <div className="mt-1 font-mono text-xl font-black tabular-nums text-red-700 dark:text-red-300">
                {heavyCount}
              </div>
              <div className="mt-0.5 truncate text-[11px] text-red-700/80 dark:text-red-400/80">
                {heaviestCorridor && heaviestCorridor.severity === 'HEAVY'
                  ? `+${heaviestCorridor.delayMinutes}m`
                  : isBn
                    ? 'স্বাভাবিক'
                    : 'Normal'}
              </div>
            </div>
          </div>

          {/* Destination Alternative Lanes Comparison (when destination chosen) */}
          {destination && (
            <div className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="truncate text-sm font-extrabold">
                    {isBn ? 'গন্তব্যের বিকল্প লেন বিশ্লেষণ' : 'Destination Lane Comparison'}
                  </h2>
                  <p className="truncate text-xs text-neutral-500 dark:text-neutral-400">
                    {destination.name}
                  </p>
                </div>
                <label className="flex min-h-[36px] cursor-pointer items-center gap-1.5 text-xs font-semibold text-neutral-600 dark:text-neutral-300">
                  <input
                    type="checkbox"
                    checked={preferences.avoidTolls}
                    onChange={(e) => {
                      lastRouteKeyRef.current = null;
                      onUpdatePreferences({ ...preferences, avoidTolls: e.target.checked });
                    }}
                    className="h-4 w-4 rounded accent-black dark:accent-white"
                  />
                  <span>{isBn ? 'টোল এড়ান' : 'Avoid Tolls'}</span>
                </label>
              </div>

              {isComputingRoutes && (
                <div className="mt-3 rounded-xl border border-neutral-200 bg-neutral-50 p-4 text-center text-xs font-semibold text-neutral-500 dark:border-neutral-800 dark:bg-neutral-900">
                  {isBn ? 'সবচেয়ে ফাঁকা লেন খোঁজা হচ্ছে...' : 'Finding lowest-traffic escape lanes...'}
                </div>
              )}

              {routeError && (
                <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-red-300 bg-red-50 p-3 text-xs font-medium text-red-800 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300">
                  <span>{routeError}</span>
                  <button
                    type="button"
                    onClick={() => void runDestinationRouteCheck(true)}
                    className="shrink-0 font-bold underline"
                  >
                    {isBn ? 'আবার চেষ্টা' : 'Retry'}
                  </button>
                </div>
              )}

              {!isComputingRoutes && routeLanes.length > 0 && (
                <div className="mt-3 space-y-2.5">
                  {routeLanes.map((lane) => {
                    const meta = getSeverityMeta(lane.severity, isBn);
                    const isSelected = lane.routeIndex === selectedLaneIndex;
                    return (
                      <button
                        key={lane.routeIndex}
                        type="button"
                        onClick={() => setSelectedLaneIndex(lane.routeIndex)}
                        className={`w-full rounded-xl border p-3 text-left transition ${
                          isSelected
                            ? 'border-black bg-neutral-50 ring-1 ring-black dark:border-white dark:bg-neutral-900 dark:ring-white'
                            : 'border-neutral-200 hover:border-neutral-400 dark:border-neutral-800 dark:hover:border-neutral-600'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <RouteIcon className={`h-4 w-4 shrink-0 ${meta.textClass}`} />
                              <span className="truncate text-sm font-extrabold">{lane.label}</span>
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-neutral-500 dark:text-neutral-400">
                              <span className={`font-bold ${meta.textClass}`}>{meta.label}</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">{lane.distanceKm} km</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">
                                +{lane.delayMinutes}m {isBn ? 'বিলম্ব' : 'delay'}
                              </span>
                            </div>
                          </div>

                          <div className="shrink-0 text-right">
                            <div className="font-mono text-base font-black tabular-nums">
                              {lane.durationMinutes} min
                            </div>
                            {lane.isRecommendedEscape ? (
                              <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                                {lane.minutesSavedVsWorst > 0
                                  ? isBn
                                    ? `${lane.minutesSavedVsWorst} মি. দ্রুত`
                                    : `Saves ${lane.minutesSavedVsWorst}m`
                                  : isBn
                                    ? 'সেরা লেন'
                                    : 'Fastest Lane'}
                              </span>
                            ) : (
                              <span className="text-[11px] font-semibold text-neutral-500">
                                {isSelected
                                  ? isBn
                                    ? 'নির্বাচিত'
                                    : 'Selected'
                                  : isBn
                                    ? 'বেছে নিন'
                                    : 'Switch'}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Visual Congestion Bar along this lane */}
                        <div className="mt-2.5 flex h-2 w-full overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-800">
                          <div
                            style={{ width: `${lane.clearPercent}%` }}
                            className="bg-emerald-500"
                            title={`Clear ${lane.clearPercent}%`}
                          />
                          <div
                            style={{ width: `${lane.slowPercent}%` }}
                            className="bg-amber-500"
                            title={`Slow ${lane.slowPercent}%`}
                          />
                          <div
                            style={{ width: `${lane.jamPercent}%` }}
                            className="bg-red-500"
                            title={`Heavy Jam ${lane.jamPercent}%`}
                          />
                        </div>
                        <div className="mt-1 flex justify-between text-[10px] font-mono tabular-nums text-neutral-500">
                          <span>
                            {isBn ? 'ফাঁকা' : 'Clear'} {lane.clearPercent}%
                          </span>
                          <span>
                            {isBn ? 'ধীর' : 'Slow'} {lane.slowPercent}%
                          </span>
                          <span>
                            {isBn ? 'জ্যাম' : 'Jam'} {lane.jamPercent}%
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* 50 km Corridor Traffic Matrix (Low Traffic vs Heavy Traffic around 50km) */}
          <div className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold">
                {isBn ? 'লেন ও করিডোর ট্রাফিক স্ট্যাটাস' : 'Corridor Traffic Radar'}
              </h2>
              <span className="text-xs font-semibold text-neutral-500">
                {isBn ? 'কম জ্যাম → বেশি জ্যাম' : 'Clearest → Heaviest'}
              </span>
            </div>

            {isScanningCorridors && corridors.length === 0 && (
              <div className="mt-3 py-6 text-center text-xs text-neutral-500">
                {isBn ? 'রাস্তা ও লেন স্ক্যান হচ্ছে...' : 'Scanning roads and lanes...'}
              </div>
            )}

            {corridorError && (
              <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-red-300 bg-red-50 p-3 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300">
                <span>{corridorError}</span>
                <button
                  type="button"
                  onClick={() => void runCorridorScan({ lat: driverPos.lat, lng: driverPos.lng }, true)}
                  className="shrink-0 font-bold underline"
                >
                  {isBn ? 'পুনরায় স্ক্যান' : 'Retry'}
                </button>
              </div>
            )}

            {corridors.length > 0 && (
              <div className="mt-3 space-y-2">
                {corridors.map((c) => {
                  const meta = getSeverityMeta(c.severity, isBn);
                  const congestionFill = Math.min(100, Math.max(12, Math.round((c.congestionRatio - 0.9) * 120)));
                  return (
                    <div
                      key={c.id}
                      className="rounded-xl border border-neutral-200 p-3 dark:border-neutral-800"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="truncate text-xs font-extrabold text-black dark:text-white">
                            {isBn ? c.directionLabelBn : c.directionLabelEn}
                          </div>
                          <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-neutral-500 dark:text-neutral-400">
                            <span className={`font-bold ${meta.textClass}`}>{meta.label}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">{c.distanceKm} km</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {c.liveMinutes} min ({isBn ? 'সাধারণত' : 'norm'} {c.normalMinutes}m)
                            </span>
                          </div>
                        </div>

                        <div className="shrink-0 text-right font-mono text-xs font-black tabular-nums">
                          <span className={meta.textClass}>+{c.delayMinutes}m</span>
                        </div>
                      </div>

                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-800">
                        <div style={{ width: `${congestionFill}%` }} className={`h-full ${meta.barClass}`} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Live Notifications & Spoken Advice Feed */}
          <div className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-neutral-500" />
                <h2 className="text-sm font-extrabold">
                  {isBn ? 'ট্রাফিক নোটিফিকেশন ও ভয়েস পরামর্শ' : 'Traffic Alerts & Escape Feed'}
                </h2>
              </div>
              {alerts.length > 0 && (
                <button
                  type="button"
                  onClick={() => setAlerts([])}
                  className="text-xs font-semibold text-neutral-500 hover:text-black dark:hover:text-white"
                >
                  {isBn ? 'পরিষ্কার করুন' : 'Clear'}
                </button>
              )}
            </div>

            {alerts.length === 0 ? (
              <p className="mt-3 py-4 text-center text-xs text-neutral-500">
                {driveModeActive
                  ? isBn
                    ? 'ভারী জ্যাম বা দ্রুততর লেন পাওয়া গেলে এখানে নোটিফিকেশন আসবে ও জোরে পড়ে শোনাবে।'
                    : 'Alerts will appear and speak aloud here whenever heavy traffic or a faster lane is found.'
                  : isBn
                    ? 'স্বয়ংক্রিয় নোটিফিকেশন ও ভয়েস পরামর্শের জন্য ড্রাইভ মোড চালু করুন।'
                    : 'Turn on Drive Mode for automatic traffic notifications and spoken escape advice.'}
              </p>
            ) : (
              <div className="mt-3 max-h-64 space-y-2 overflow-y-auto pr-1">
                {alerts.map((item) => {
                  const meta = getSeverityMeta(item.severity, isBn);
                  return (
                    <div
                      key={item.id}
                      className={`rounded-xl border p-3 ${meta.surfaceClass}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className={`text-xs font-extrabold ${meta.textClass}`}>
                            {item.headline}
                          </div>
                          <p className="mt-0.5 text-xs font-medium text-neutral-800 dark:text-neutral-200">
                            {item.escapeAdvice}
                          </p>
                          <div className="mt-1 font-mono text-[10px] tabular-nums text-neutral-500">
                            {new Date(item.createdAtMillis).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                              second: '2-digit',
                            })}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            speakTrafficAdvice(item.spokenText, language, {
                              withChime: false,
                              onSpeakingChange: setIsSpeaking,
                            });
                          }}
                          aria-label={isBn ? 'আবার শুনুন' : 'Replay voice alert'}
                          className="flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded-lg border border-black/10 bg-white/80 text-black hover:bg-white dark:border-white/15 dark:bg-black/60 dark:text-white"
                        >
                          <Volume2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function LiveTrafficScreen(props: LiveTrafficScreenProps) {
  const isBn = props.language === 'BANGLA';
  const apiLang = isBn ? 'bn' : 'en';

  if (!MAPS_API_KEY) {
    return (
      <div className="mx-auto max-w-2xl space-y-4 px-4 pb-24 pt-6">
        <button
          type="button"
          onClick={props.onBack}
          className="flex min-h-[44px] items-center gap-2 rounded-xl border border-neutral-200 px-4 text-xs font-bold dark:border-neutral-800"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{isBn ? 'ফিরে যান' : 'Back'}</span>
        </button>
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-5 text-sm text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
          <div className="font-extrabold">
            {isBn ? 'Google Maps API Key পাওয়া যায়নি' : 'Google Maps API Key Not Configured'}
          </div>
          <p className="mt-1 text-xs">
            {isBn
              ? 'লাইভ ট্রাফিক ম্যাপ ব্যবহার করতে VITE_GOOGLE_MAPS_API_KEY সেট করুন।'
              : 'Configure VITE_GOOGLE_MAPS_API_KEY to enable the 50 km live traffic map.'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <APIProvider
      apiKey={MAPS_API_KEY}
      language={apiLang}
      region="BD"
      libraries={['routes', 'places', 'marker', 'maps']}
    >
      <LiveTrafficCockpit {...props} />
    </APIProvider>
  );
}
