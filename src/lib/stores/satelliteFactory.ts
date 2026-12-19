import { get, readable, writable, type Readable, type Writable } from 'svelte/store';
import { browser } from '$app/env';
import * as satellite from 'satellite.js';
import { EARTH_RADIUS_KM } from '#lib/scene-config.ts';
import { getSunElevationAt } from '#lib/utils/solar.ts';
import { parseTle, type TleData } from '#lib/utils/tle.ts';
import { simTime } from './simTime';
export type { TleData } from '#lib/utils/tle.ts';

export interface SatelliteState {
  catalogId: number;
  name: string;
  latitude: number;
  longitude: number;
  altitudeKm: number;
  /** Earth-fixed position (km): x toward 0° longitude, z toward the north pole. */
  ecfKm: { x: number; y: number; z: number };
  velocityKmh: number;
  visibility: 'daylight' | 'eclipsed' | 'unknown';
  footprintKm: number;
  timestamp: number;
  elementEpoch: number;
}
export interface SatelliteStore {
  data: Writable<SatelliteState | null>;
  status: Writable<'idle' | 'loading' | 'ready' | 'error'>;
  error: Writable<string | null>;
  at: (date: Date) => SatelliteState | null;
  start: () => void;
  stop: () => void;
}

// Stores that start or refresh within the same moment share one request.
let queued = new Set<number>();
let batch: Promise<Record<string, TleData>> | null = null;
function requestTle(catalogId: number): Promise<TleData | undefined> {
  queued.add(catalogId);
  batch ??= new Promise((resolve) => setTimeout(resolve, 50)).then(async () => {
    const ids = [...queued];
    queued = new Set();
    batch = null;
    const response = await fetch(`/api/satellites/tle?ids=${ids}`, {
      signal: AbortSignal.timeout(12_000)
    });
    if (!response.ok) throw new Error('Orbital data unavailable');
    return response.json();
  });
  return batch.then((tles) => tles[catalogId]);
}

/** Fetch only while a consumer is subscribed; tear down timers on the way out. */
export function createTleStore(catalogId: number): Readable<TleData | null> {
  return readable<TleData | null>(null, (set) => {
    if (!browser) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    async function refresh() {
      try {
        const raw = await requestTle(catalogId);
        if (!raw) throw new Error('Orbital data unavailable');
        const tle = parseTle(`${raw.name}\n${raw.line1}\n${raw.line2}`, catalogId, raw.fetchedAt);
        if (!stopped) set(tle);
      } catch {
        // Keep the last valid element set; its epoch still limits propagation.
      } finally {
        if (!stopped) timer = setTimeout(refresh, 60 * 60 * 1000);
      }
    }
    void refresh();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  });
}

/** A visualization validity window, not a guarantee of orbital accuracy. */
const TLE_MAX_AGE_DAYS = 7;
function isTleUsable(satrec: satellite.SatRec, date: Date): boolean {
  const jd = date.getTime() / 86_400_000 + 2440587.5;
  return (
    Number.isFinite(jd) &&
    Number.isFinite(satrec.jdsatepoch) &&
    Math.abs(jd - satrec.jdsatepoch) <= TLE_MAX_AGE_DAYS
  );
}

export function createTleBackedStore({
  catalogId,
  name,
  tleStore
}: {
  catalogId: number;
  name: string;
  tleStore: Readable<TleData | null>;
}): SatelliteStore {
  const data = writable<SatelliteState | null>(null);
  const status = writable<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const error = writable<string | null>(null);
  let timer: ReturnType<typeof setInterval> | undefined;
  let unsubscribe: (() => void) | undefined;
  let satrec: satellite.SatRec | null = null;
  let lastTime = NaN;
  let lastState: SatelliteState | null = null;

  function at(date: Date): SatelliteState | null {
    const time = date.getTime();
    if (time === lastTime) return lastState;
    lastTime = time;
    lastState = null;
    if (!satrec || !isTleUsable(satrec, date)) return null;
    try {
      const result = satellite.propagate(satrec, date);
      if (
        !result?.position ||
        !result.velocity ||
        typeof result.position === 'boolean' ||
        typeof result.velocity === 'boolean'
      )
        return null;
      const gmst = satellite.gstime(date);
      const geo = satellite.eciToGeodetic(result.position, gmst);
      const latitude = satellite.degreesLat(geo.latitude);
      const longitude = satellite.degreesLong(geo.longitude);
      const altitudeKm = geo.height;
      const velocityKmh =
        Math.hypot(result.velocity.x, result.velocity.y, result.velocity.z) * 3600;
      if (![latitude, longitude, altitudeKm, velocityKmh].every(Number.isFinite) || altitudeKm < 0)
        return null;
      const horizon = Math.acos(EARTH_RADIUS_KM / (EARTH_RADIUS_KM + altitudeKm));
      lastState = {
        catalogId,
        name,
        latitude,
        longitude,
        altitudeKm,
        ecfKm: satellite.eciToEcf(result.position, gmst),
        velocityKmh,
        visibility:
          getSunElevationAt(latitude, longitude, date) > (-horizon * 180) / Math.PI
            ? 'daylight'
            : 'eclipsed',
        footprintKm: 2 * EARTH_RADIUS_KM * horizon,
        timestamp: time / 1000,
        elementEpoch: (satrec.jdsatepoch - 2440587.5) * 86_400_000
      };
      return lastState;
    } catch {
      return null;
    }
  }
  function tick() {
    const state = at(get(simTime));
    data.set(state);
    status.set(state ? 'ready' : 'error');
    error.set(
      state
        ? null
        : satrec
          ? `No reliable position at this date. Satellite elements are used only within ${TLE_MAX_AGE_DAYS} days of their epoch.`
          : 'Orbital data unavailable. Try again later.'
    );
  }
  function start() {
    if (!browser || timer) return;
    status.set('loading');
    unsubscribe = tleStore.subscribe((tle) => {
      lastTime = NaN;
      satrec = tle ? satellite.twoline2satrec(tle.line1, tle.line2) : null;
      if (tle) tick();
    });
    timer = setInterval(tick, 500);
  }
  function stop() {
    clearInterval(timer);
    timer = undefined;
    unsubscribe?.();
    unsubscribe = undefined;
    satrec = null;
    lastTime = NaN;
    lastState = null;
    data.set(null);
    status.set('idle');
  }
  return { data, status, error, at, start, stop };
}
