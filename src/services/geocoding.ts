import type { CoordinatePrecision, LocationRecord } from '../types/models';

export interface GeocodeResult {
  latitude: number;
  longitude: number;
  displayName: string;
  precision: CoordinatePrecision;
  provider: 'nominatim' | 'photon';
}

export async function geocodeAddress(query: string): Promise<GeocodeResult | null> {
  const clean = query.trim();
  if (!clean) return null;

  // Primary: OpenStreetMap Nominatim (free, no API key)
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(clean)}`;
    const res = await fetch(url, {
      headers: {
        Accept: 'application/json',
      },
    });
    if (res.ok) {
      const data = (await res.json()) as Array<{
        lat: string;
        lon: string;
        display_name: string;
        addresstype?: string;
      }>;
      if (data.length > 0) {
        const hit = data[0];
        const t = (hit.addresstype ?? '').toLowerCase();
        const precision: CoordinatePrecision =
          t.includes('building') || t.includes('house') || t.includes('museum') || t.includes('road')
            ? 'exact'
            : t.includes('city') || t.includes('town') || t.includes('village')
              ? 'city'
              : 'region';
        return {
          latitude: Number(hit.lat),
          longitude: Number(hit.lon),
          displayName: hit.display_name,
          precision,
          provider: 'nominatim',
        };
      }
    }
  } catch {
    // Fallback to Photon
  }

  // Secondary fallback: Komoot Photon (OSM-based, generous CORS)
  try {
    const url = `https://photon.komoot.io/api/?limit=1&q=${encodeURIComponent(clean)}`;
    const res = await fetch(url);
    if (res.ok) {
      const data = (await res.json()) as {
        features?: Array<{
          geometry: { coordinates: [number, number] };
          properties?: { name?: string; city?: string; country?: string };
        }>;
      };
      const feat = data.features?.[0];
      if (feat) {
        const [lng, lat] = feat.geometry.coordinates;
        const p = feat.properties ?? {};
        return {
          latitude: lat,
          longitude: lng,
          displayName: [p.name, p.city, p.country].filter(Boolean).join(', '),
          precision: 'city',
          provider: 'photon',
        };
      }
    }
  } catch {
    return null;
  }

  return null;
}

export async function batchGeocodeLocations(
  locations: LocationRecord[],
  onProgress: (done: number, total: number, lastLabel: string) => void,
): Promise<Map<string, GeocodeResult>> {
  const results = new Map<string, GeocodeResult>();
  const targets = locations.filter(
    (l) => (l.latitude === null || l.longitude === null) && (l.address || l.place_name),
  );

  for (let i = 0; i < targets.length; i++) {
    const loc = targets[i];
    const query = loc.address || loc.place_name;
    onProgress(i, targets.length, query);
    const hit = await geocodeAddress(query);
    if (hit) {
      results.set(loc.location_id, hit);
    }
    // Polite 1100ms delay between requests to respect OSM Nominatim rate limits
    if (i < targets.length - 1) {
      await new Promise((r) => setTimeout(r, 1100));
    }
  }

  onProgress(targets.length, targets.length, 'Complete');
  return results;
}
