/**
 * Maps & Geolocation Service
 * Computes Haversine distances to APMC markets and optionally enriches
 * driving distance/duration via Google Maps Distance Matrix API when MAPS_API_KEY is set.
 */

function toRad(deg) {
  return (deg * Math.PI) / 180;
}

export function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
}

export async function getNearbyMarkets(db, { lat = 20.006, lon = 73.79 } = {}) {
  const originLat = Number(lat) || 20.006;
  const originLon = Number(lon) || 73.79;
  const markets = db.prepare('SELECT * FROM markets WHERE latitude IS NOT NULL AND longitude IS NOT NULL').all();

  const withDistance = markets
    .map((m) => {
      const distanceKm = haversineKm(originLat, originLon, m.latitude, m.longitude);
      return {
        ...m,
        distanceKm,
        distanceMode: 'geodesic',
        directionsUrl: `https://www.google.com/maps/dir/?api=1&origin=${originLat},${originLon}&destination=${m.latitude},${m.longitude}`
      };
    })
    .sort((a, b) => a.distanceKm - b.distanceKm);

  const mapsKey = process.env.MAPS_API_KEY?.trim();
  if (mapsKey && withDistance.length > 0) {
    try {
      const destinations = withDistance.map((m) => `${m.latitude},${m.longitude}`).join('|');
      const url = `https://maps.googleapis.com/maps/api/distancematrix/json?origins=${originLat},${originLon}&destinations=${encodeURIComponent(
        destinations
      )}&key=${mapsKey}`;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timeout);

      if (res.ok) {
        const json = await res.json();
        const elements = json.rows?.[0]?.elements;
        if (Array.isArray(elements)) {
          elements.forEach((el, idx) => {
            if (el.status === 'OK' && withDistance[idx]) {
              withDistance[idx].drivingDistanceText = el.distance.text;
              withDistance[idx].drivingDurationText = el.duration.text;
              withDistance[idx].distanceMode = 'google-maps-live';
            }
          });
        }
      }
    } catch {
      // keep Haversine geodesic distances cleanly
    }
  }

  return {
    origin: { lat: originLat, lon: originLon },
    mapsApiConfigured: Boolean(mapsKey),
    markets: withDistance
  };
}
