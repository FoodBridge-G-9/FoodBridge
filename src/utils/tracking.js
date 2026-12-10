// Live tracking helpers: distance, route lookup, ETA.
import { fetchWithRetry } from "./http.js";

export const TRACKING_KEY = "foodbridge-tracking-v1";

const R = 6371000;
const rad = (d) => (d * Math.PI) / 180;

export function haversine(a, b) {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const x =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

export function bearing(a, b) {
  const y = Math.sin(rad(b.lng - a.lng)) * Math.cos(rad(b.lat));
  const x =
    Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) -
    Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(rad(b.lng - a.lng));
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

// Road route from OSRM (public demo server). Returns [{lat,lng}] or null.
export async function fetchRoute(
  from,
  to,
  baseUrl = "https://router.project-osrm.org/route/v1/driving",
) {
  try {
    const url =
      `${baseUrl}/` +
      `${from.lng},${from.lat};${to.lng},${to.lat}?overview=full&geometries=geojson`;
    const res = await fetchWithRetry(url, { retries: 2, timeout: 7000 });
    const data = await res.json();
    const coords = data?.routes?.[0]?.geometry?.coordinates;
    if (!coords?.length) return null;
    return coords.map(([lng, lat]) => ({ lat, lng }));
  } catch {
    return null;
  }
}

// Distance (m) left along a route from the point closest to `pos`.
export function remainingAlongRoute(route, pos) {
  if (!route || route.length < 2) return null;
  let best = 0;
  let bestD = Infinity;
  route.forEach((p, i) => {
    const d = haversine(p, pos);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  });
  let total = bestD;
  for (let i = best; i < route.length - 1; i += 1) {
    total += haversine(route[i], route[i + 1]);
  }
  return total;
}

export function computeMetrics(track, destination) {
  if (!track?.position || !destination) return null;
  const meters =
    remainingAlongRoute(track.route, track.position) ??
    haversine(track.position, destination) * 1.3;
  const speed = Math.max(track.speedMps || 0, 0);
  // Use measured speed when sensible, otherwise assume ~25 km/h city driving.
  const mps = speed > 1.5 ? speed : 25 / 3.6;
  return { meters, etaSeconds: meters / mps };
}

export function formatDistance(m) {
  if (m == null) return "—";
  return m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1)} km`;
}

export function formatEta(sec) {
  if (sec == null) return "—";
  const min = Math.max(1, Math.round(sec / 60));
  if (min < 60) return `${min} min`;
  return `${Math.floor(min / 60)}h ${min % 60}m`;
}
