const EARTH_RADIUS_KM = 6371;

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(EARTH_RADIUS_KM * c * 100) / 100;
}

/**
 * Computes urban delivery travel time in minutes from distance in km.
 * Assumes ~15 km/h effective average speed (4 min/km) plus 4 min pickup/handoff.
 * Minimum 5 minutes for very nearby kitchens, capped reasonably at 65 minutes.
 */
export function computeTravelMinutes(distanceKm: number): number {
  if (!Number.isFinite(distanceKm) || distanceKm < 0) return 15;
  return Math.min(65, Math.max(5, Math.round(distanceKm * 4 + 4)));
}

export function computeEtaMinutes(prepMinutes: number, distanceKm: number): {
  distance_km: number;
  travel_minutes: number;
  eta_minutes: number;
} {
  const travel_minutes = computeTravelMinutes(distanceKm);
  return {
    distance_km: distanceKm,
    travel_minutes,
    eta_minutes: Math.max(10, Math.round(prepMinutes + travel_minutes)),
  };
}
