import type {
  AppLanguage,
  CorridorTrafficStatus,
  DriverPosition,
  EvaluatedRouteLane,
  TrafficAlertItem,
  TrafficSeverity,
} from '../types/carHisab';

const EARTH_RADIUS_KM = 6371;

interface CorridorProbeDef {
  id: string;
  bearingDeg: number;
  distanceKm: number;
  directionLabelBn: string;
  directionLabelEn: string;
}

const CORRIDOR_PROBES: CorridorProbeDef[] = [
  { id: 'north_express', bearingDeg: 0, distanceKm: 32, directionLabelBn: 'উত্তর ৪-লেন এক্সপ্রেসওয়ে', directionLabelEn: 'North 4-Lane Expressway' },
  { id: 'north_branch', bearingDeg: 25, distanceKm: 18, directionLabelBn: 'উত্তর শাখা সংযোগ সড়ক', directionLabelEn: 'North Branch Link Road' },
  { id: 'northeast_road', bearingDeg: 65, distanceKm: 28, directionLabelBn: 'উত্তর-পূর্ব বাইপাস লিংক', directionLabelEn: 'Northeast Bypass Link' },
  { id: 'east_highway', bearingDeg: 110, distanceKm: 32, directionLabelBn: 'পূর্ব ৪-লেন হাইওয়ে', directionLabelEn: 'East 4-Lane Highway' },
  { id: 'east_branch', bearingDeg: 140, distanceKm: 18, directionLabelBn: 'পূর্ব আঞ্চলিক শাখা রাস্তা', directionLabelEn: 'East Regional Branch Road' },
  { id: 'south_corridor', bearingDeg: 180, distanceKm: 32, directionLabelBn: 'দক্ষিণ ৪-লেন করিডোর', directionLabelEn: 'South 4-Lane Corridor' },
  { id: 'southwest_bypass', bearingDeg: 225, distanceKm: 24, directionLabelBn: 'দক্ষিণ-পশ্চিম বাইপাস রোড', directionLabelEn: 'Southwest Bypass Road' },
  { id: 'west_express', bearingDeg: 295, distanceKm: 32, directionLabelBn: 'পশ্চিম ৪-লেন এক্সপ্রেস', directionLabelEn: 'West 4-Lane Express' },
  { id: 'west_branch', bearingDeg: 330, distanceKm: 18, directionLabelBn: 'পশ্চিম শাখা বাইপাস সড়ক', directionLabelEn: 'West Branch Bypass' },
];

export const PRESET_HUB_LOCATIONS: Array<DriverPosition & { label: string; labelBn: string }> = [
  { lat: 23.8103, lng: 90.4125, label: 'Dhaka Center (Motijheel / Gulshan)', labelBn: 'ঢাকা কেন্দ্র (মতিঝিল / গুলশান)' },
  { lat: 23.8759, lng: 90.3795, label: 'Dhaka North (Uttara / Airport)', labelBn: 'ঢাকা উত্তর (উত্তরা / এয়ারপোর্ট)' },
  { lat: 22.3569, lng: 91.7832, label: 'Chattogram (GEC / Agrabad)', labelBn: 'চট্টগ্রাম (জিইসি / আগ্রাবাদ)' },
  { lat: 24.8949, lng: 91.8687, label: 'Sylhet Hub', labelBn: 'সিলেট কেন্দ্র' },
];

export function checkAndNotifyMapsQuotaError(error: unknown): boolean {
  const text = error instanceof Error ? `${error.name} ${error.message}` : String(error ?? '');
  const upper = text.toUpperCase();
  if (
    upper.includes('429') ||
    upper.includes('RESOURCE_EXHAUSTED') ||
    upper.includes('OVER_QUERY_LIMIT') ||
    upper.includes('OVERQUOTAMAPERROR') ||
    upper.includes('QUOTAEXCEEDED')
  ) {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    }
    return true;
  }
  return false;
}

export function offsetLatLngByBearing(
  origin: { lat: number; lng: number },
  distanceKm: number,
  bearingDeg: number,
): { lat: number; lng: number } {
  const lat1 = (origin.lat * Math.PI) / 180;
  const lng1 = (origin.lng * Math.PI) / 180;
  const brng = (bearingDeg * Math.PI) / 180;
  const angularDist = distanceKm / EARTH_RADIUS_KM;

  const lat2 = Math.asin(
    Math.sin(lat1) * Math.cos(angularDist) +
      Math.cos(lat1) * Math.sin(angularDist) * Math.cos(brng),
  );
  const lng2 =
    lng1 +
    Math.atan2(
      Math.sin(brng) * Math.sin(angularDist) * Math.cos(lat1),
      Math.cos(angularDist) - Math.sin(lat1) * Math.sin(lat2),
    );

  return {
    lat: Number(((lat2 * 180) / Math.PI).toFixed(5)),
    lng: Number(((lng2 * 180) / Math.PI).toFixed(5)),
  };
}

export function haversineKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

function classifyTrafficSeverity(delayMinutes: number, ratio: number): TrafficSeverity {
  if (delayMinutes >= 12 || ratio >= 1.38) return 'HEAVY';
  if (delayMinutes >= 5 || ratio >= 1.15) return 'MODERATE';
  return 'LOW';
}

export async function scan50kmCorridors(
  routesLib: google.maps.RoutesLibrary,
  origin: { lat: number; lng: number },
): Promise<CorridorTrafficStatus[]> {
  const destinations = CORRIDOR_PROBES.map((probe) =>
    offsetLatLngByBearing(origin, probe.distanceKm, probe.bearingDeg),
  );

  try {
    const { matrix } = await routesLib.RouteMatrix.computeRouteMatrix({
      origins: [{ lat: origin.lat, lng: origin.lng }],
      destinations,
      travelMode: 'DRIVING',
      routingPreference: 'TRAFFIC_AWARE',
      fields: ['condition', 'distanceMeters', 'durationMillis', 'staticDurationMillis'],
    });

    const row = matrix.rows?.[0];
    if (!row || !row.items) return [];

    const results: CorridorTrafficStatus[] = [];
    row.items.forEach((item, index) => {
      const probe = CORRIDOR_PROBES[index];
      const targetLatLng = destinations[index];
      if (!probe || !targetLatLng) return;
      if (item.condition !== 'ROUTE_EXISTS') return;

      const distKm = Math.round(((item.distanceMeters ?? probe.distanceKm * 1000) / 1000) * 10) / 10;
      const liveMin = Math.max(1, Math.round((item.durationMillis ?? 0) / 60000));
      const normalMin = Math.max(1, Math.round((item.staticDurationMillis ?? item.durationMillis ?? 0) / 60000));
      const delayMin = Math.max(0, liveMin - normalMin);
      const ratio = normalMin > 0 ? liveMin / normalMin : 1;

      results.push({
        id: probe.id,
        bearingDeg: probe.bearingDeg,
        directionLabelBn: probe.directionLabelBn,
        directionLabelEn: probe.directionLabelEn,
        targetLatLng,
        distanceKm: distKm,
        normalMinutes: normalMin,
        liveMinutes: liveMin,
        delayMinutes: delayMin,
        congestionRatio: Number(ratio.toFixed(2)),
        severity: classifyTrafficSeverity(delayMin, ratio),
      });
    });

    return results.sort((a, b) => a.delayMinutes - b.delayMinutes);
  } catch (err) {
    checkAndNotifyMapsQuotaError(err);
    throw err;
  }
}

export async function computeTrafficAwareLanes(
  routesLib: google.maps.RoutesLibrary,
  origin: { lat: number; lng: number },
  destination: { lat: number; lng: number },
  avoidTolls: boolean,
  language: AppLanguage,
): Promise<EvaluatedRouteLane[]> {
  try {
    const { routes } = await routesLib.Route.computeRoutes({
      origin: { lat: origin.lat, lng: origin.lng },
      destination: { lat: destination.lat, lng: destination.lng },
      travelMode: 'DRIVING',
      routingPreference: 'TRAFFIC_AWARE_OPTIMAL',
      computeAlternativeRoutes: true,
      extraComputations: ['TRAFFIC_ON_POLYLINE'],
      routeModifiers: avoidTolls ? { avoidTolls: true } : undefined,
      fields: [
        'path',
        'speedPaths',
        'travelAdvisory',
        'distanceMeters',
        'durationMillis',
        'staticDurationMillis',
        'routeLabels',
        'viewport',
        'description',
        'warnings',
      ],
    });

    if (!routes || routes.length === 0) return [];

    const rawParsed = routes.map((route, idx) => {
      const distKm = Math.round(((route.distanceMeters ?? 0) / 1000) * 10) / 10;
      const liveMin = Math.max(1, Math.round((route.durationMillis ?? 0) / 60000));
      const staticMin = Math.max(
        1,
        Math.round((route.staticDurationMillis ?? route.durationMillis ?? 0) / 60000),
      );
      const delayMin = Math.max(0, liveMin - staticMin);
      const ratio = staticMin > 0 ? liveMin / staticMin : 1;

      const intervals = route.travelAdvisory?.speedReadingIntervals ?? [];
      let totalSpan = 0;
      let normalSpan = 0;
      let slowSpan = 0;
      let jamSpan = 0;

      for (const seg of intervals) {
        const start = seg.startPolylinePointIndex ?? 0;
        const end = seg.endPolylinePointIndex ?? start;
        const span = Math.max(1, end - start);
        totalSpan += span;
        if (seg.speed === 'TRAFFIC_JAM') {
          jamSpan += span;
        } else if (seg.speed === 'SLOW') {
          slowSpan += span;
        } else {
          normalSpan += span;
        }
      }

      const jamPercent =
        totalSpan > 0 ? Math.round((jamSpan / totalSpan) * 100) : delayMin >= 12 ? 30 : 0;
      const slowPercent =
        totalSpan > 0
          ? Math.min(100 - jamPercent, Math.round((slowSpan / totalSpan) * 100))
          : delayMin >= 4 && delayMin < 12
            ? 35
            : 15;
      const clearPercent =
        totalSpan > 0
          ? Math.max(
              0,
              Math.min(100 - jamPercent - slowPercent, Math.round((normalSpan / totalSpan) * 100)),
            )
          : Math.max(0, 100 - jamPercent - slowPercent);

      let severity = classifyTrafficSeverity(delayMin, ratio);
      if (jamPercent >= 22) severity = 'HEAVY';
      else if (slowPercent >= 30 && severity === 'LOW') severity = 'MODERATE';

      const isBn = language === 'BANGLA';
      const fallbackName = isBn ? `রুট ${idx + 1}` : `Lane ${idx + 1}`;
      const description = (route.description || '').trim() || fallbackName;

      return {
        routeIndex: idx,
        label: description,
        description,
        distanceKm: distKm,
        durationMinutes: liveMin,
        staticMinutes: staticMin,
        delayMinutes: delayMin,
        severity,
        clearPercent,
        slowPercent,
        jamPercent,
        warnings: route.warnings ?? [],
        routeObj: route,
      };
    });

    const maxDuration = Math.max(...rawParsed.map((r) => r.durationMinutes));
    const minDuration = Math.min(...rawParsed.map((r) => r.durationMinutes));

    return rawParsed
      .map((r) => ({
        ...r,
        minutesSavedVsWorst: Math.max(0, maxDuration - r.durationMinutes),
        isRecommendedEscape: r.durationMinutes === minDuration,
      }))
      .sort((a, b) => a.durationMinutes - b.durationMinutes);
  } catch (err) {
    checkAndNotifyMapsQuotaError(err);
    throw err;
  }
}

export function buildCorridorTrafficAlert(
  corridors: CorridorTrafficStatus[],
  language: AppLanguage,
): TrafficAlertItem | null {
  if (corridors.length === 0) return null;
  const isBn = language === 'BANGLA';
  const sortedByDelay = [...corridors].sort((a, b) => a.delayMinutes - b.delayMinutes);
  const clearest = sortedByDelay[0];
  const heaviest = sortedByDelay[sortedByDelay.length - 1];
  const heavyList = sortedByDelay.filter((c) => c.severity === 'HEAVY');

  if (heavyList.length > 0 && clearest.id !== heaviest.id) {
    const signature = `corridor:heavy:${heaviest.id}:${clearest.id}`;
    if (isBn) {
      const headline = `সামনের পথে সতর্কতা: ${heaviest.directionLabelBn}-এ ভারী জ্যাম (+${heaviest.delayMinutes} মি.)`;
      const escapeAdvice = `আপনার সামনের রাস্তায় ${heaviest.directionLabelBn}-এ জ্যাম রয়েছে। তবে একই এলাকার ${clearest.directionLabelBn}-এ ট্রাফিক কম (+${clearest.delayMinutes} মি. বিলম্ব)। জ্যাম এড়াতে ফাঁকা লেন বা বিকল্প পথ ধরুন।`;
      return {
        id: `${Date.now()}-${signature}`,
        signature,
        severity: 'HEAVY',
        headline,
        escapeAdvice,
        spokenText: `সতর্কতা! সামনের রাস্তায় ট্রাফিক জ্যাম। ${headline}। পরামর্শ: ${escapeAdvice}`,
        createdAtMillis: Date.now(),
      };
    }
    const headline = `Alert Ahead: Heavy traffic on ${heaviest.directionLabelEn} (+${heaviest.delayMinutes}m delay)`;
    const escapeAdvice = `Congestion is ahead on ${heaviest.directionLabelEn}. ${clearest.directionLabelEn} has lower traffic (+${clearest.delayMinutes}m delay). Switch lanes or routes ahead.`;
    return {
      id: `${Date.now()}-${signature}`,
      signature,
      severity: 'HEAVY',
      headline,
      escapeAdvice,
      spokenText: `Traffic ahead alert. ${headline}. Escape advice: ${escapeAdvice}`,
      createdAtMillis: Date.now(),
    };
  }

  const modList = sortedByDelay.filter((c) => c.severity === 'MODERATE');
  if (modList.length > 0 && clearest.severity === 'LOW') {
    const signature = `corridor:mod:${heaviest.id}:${clearest.id}`;
    if (isBn) {
      const headline = `সামনের রাস্তায় ধীরগতি: ${heaviest.directionLabelBn} (+${heaviest.delayMinutes} মি.)`;
      const escapeAdvice = `আপনার সামনের পথে ${clearest.directionLabelBn} অপেক্ষাকৃত ফাঁকা আছে। দ্রুত চলাচলের জন্য ঐ লেনে অবস্থান করুন।`;
      return {
        id: `${Date.now()}-${signature}`,
        signature,
        severity: 'MODERATE',
        headline,
        escapeAdvice,
        spokenText: `সামনের ট্রাফিক আপডেট। ${headline}। পরামর্শ: ${escapeAdvice}`,
        createdAtMillis: Date.now(),
      };
    }
    const headline = `Moderate slowdown ahead on ${heaviest.directionLabelEn} (+${heaviest.delayMinutes}m)`;
    const escapeAdvice = `${clearest.directionLabelEn} ahead is flowing clear. Prefer that lane for smoother driving.`;
    return {
      id: `${Date.now()}-${signature}`,
      signature,
      severity: 'MODERATE',
      headline,
      escapeAdvice,
      spokenText: `Traffic update ahead. ${headline}. Advice: ${escapeAdvice}`,
      createdAtMillis: Date.now(),
    };
  }

  return null;
}

export function buildRouteEscapeAlert(
  lanes: EvaluatedRouteLane[],
  selectedIndex: number,
  destinationName: string,
  language: AppLanguage,
): TrafficAlertItem | null {
  if (lanes.length === 0 || !destinationName.trim()) return null;
  const isBn = language === 'BANGLA';
  const bestLane = lanes[0];
  const worstLane = lanes[lanes.length - 1];
  const activeLane = lanes.find((l) => l.routeIndex === selectedIndex) ?? bestLane;

  // Trigger branch road / alternative escape alert ONLY when there is a long/heavy traffic jam AND destination is selected
  const hasLongHeavyJam = worstLane.severity === 'HEAVY' || worstLane.delayMinutes >= 8 || worstLane.jamPercent >= 25;
  const hasFasterAlternative =
    lanes.length > 1 && activeLane.routeIndex !== bestLane.routeIndex && (activeLane.durationMinutes - bestLane.durationMinutes >= 2 || worstLane.delayMinutes >= 8);

  if (!hasLongHeavyJam && !hasFasterAlternative) return null;

  const savedMins = Math.max(0, worstLane.durationMinutes - bestLane.durationMinutes);
  const signature = `route:branch-escape:${destinationName}:${bestLane.routeIndex}:${worstLane.severity}:${savedMins}`;

  if (isBn) {
    const headline = `ডেস্টিনেশন রুটে দীর্ঘ জ্যাম! শাখা রাস্তা ও বাইপাস দিয়ে এড়ান`;
    const escapeAdvice = `আপনার গন্তব্যের সামনের রাস্তায় বড় জ্যাম রয়েছে (${worstLane.delayMinutes} মিনিট বিলম্ব)। মূল সড়ক ছেড়ে শাখা সংযোগ সড়ক বা বাইপাস (${bestLane.label}) ব্যবহার করুন — এতে ${savedMins} মিনিট সময় বাঁচবে।`;
    return {
      id: `${Date.now()}-${signature}`,
      signature,
      severity: 'HEAVY',
      headline,
      escapeAdvice,
      spokenText: `সতর্কতা! গন্তব্য রুটে দীর্ঘ যানজট। ${escapeAdvice}`,
      createdAtMillis: Date.now(),
    };
  }

  const headline = `Long Traffic Jam Ahead on Destination Route: Escape via Branch Road / Bypass`;
  const escapeAdvice = `Heavy congestion detected on route to ${destinationName} (+${worstLane.delayMinutes} min delay). Escape via branch link road or bypass (${bestLane.label}) to save ${savedMins} mins.`;

  return {
    id: `${Date.now()}-${signature}`,
    signature,
    severity: 'HEAVY',
    headline,
    escapeAdvice,
    spokenText: `Alert. Long traffic jam on destination route. ${escapeAdvice}`,
    createdAtMillis: Date.now(),
  };
}
