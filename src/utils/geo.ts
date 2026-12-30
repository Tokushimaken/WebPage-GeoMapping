import * as turf from '@turf/turf';
import {
  LOCATION_TYPE_META,
  type ColorByDimension,
  type DatasetState,
  type EnrichedLocation,
  type FilterState,
  type LocationType,
} from '../types/models';

const CATEGORY_PALETTE = [
  '#B44332',
  '#246468',
  '#B38025',
  '#2E4A7D',
  '#3E6B4C',
  '#7C4B62',
  '#A65E2E',
  '#4A5E7A',
];

export function getColorForDimension(
  loc: EnrichedLocation,
  colorBy: ColorByDimension,
  categoryIndexMap: Map<string, number>,
): string {
  if (colorBy === 'location_type') {
    return LOCATION_TYPE_META[loc.location_type]?.color ?? '#246468';
  }
  const value =
    colorBy === 'material'
      ? loc.object.material
      : colorBy === 'creator_or_culture'
        ? loc.object.creator_or_culture
        : loc.related_market || 'Unassigned';

  if (!categoryIndexMap.has(value)) {
    categoryIndexMap.set(value, categoryIndexMap.size);
  }
  const idx = categoryIndexMap.get(value) ?? 0;
  return CATEGORY_PALETTE[idx % CATEGORY_PALETTE.length];
}

export function getYearBounds(dataset: DatasetState): [number, number] {
  if (dataset.objects.length === 0) return [-1000, 2026];
  const years = dataset.objects.map((o) => o.creation_year_num).filter((n) => Number.isFinite(n));
  if (years.length === 0) return [-1000, 2026];
  const min = Math.min(...years);
  const max = Math.max(...years, 2026);
  return [min, max];
}

export function createDefaultFilters(dataset: DatasetState): FilterState {
  const [yearMin, yearMax] = getYearBounds(dataset);
  return {
    search: '',
    locationTypes: [],
    persons: [],
    markets: [],
    materials: [],
    cultures: [],
    owners: [],
    customAttributes: {},
    yearMin,
    yearMax,
    onlyPermanent: false,
    showRoutes: true,
    showAnnotations: false,
    colorBy: 'location_type',
  };
}

export function enrichLocations(dataset: DatasetState): EnrichedLocation[] {
  const objById = new Map(dataset.objects.map((o) => [o.object_id, o]));
  const enriched: EnrichedLocation[] = [];
  for (const loc of dataset.locations) {
    const obj = objById.get(loc.object_id);
    if (!obj) continue;
    enriched.push({ ...loc, object: obj });
  }
  return enriched;
}

export function filterLocations(
  enriched: EnrichedLocation[],
  filters: FilterState,
): EnrichedLocation[] {
  const q = filters.search.trim().toLowerCase();

  return enriched.filter((item) => {
    if (item.latitude === null || item.longitude === null) return false;

    if (filters.locationTypes.length > 0 && !filters.locationTypes.includes(item.location_type)) {
      return false;
    }

    if (filters.persons.length > 0) {
      if (!item.related_person || !filters.persons.includes(item.related_person)) return false;
    }

    if (filters.markets.length > 0) {
      if (!item.related_market || !filters.markets.includes(item.related_market)) return false;
    }

    if (filters.materials.length > 0 && !filters.materials.includes(item.object.material)) {
      return false;
    }

    if (filters.cultures.length > 0 && !filters.cultures.includes(item.object.creator_or_culture)) {
      return false;
    }

    if (filters.owners.length > 0 && !filters.owners.includes(item.object.current_owner)) {
      return false;
    }

    if (filters.onlyPermanent && !item.is_permanent) {
      return false;
    }

    if (
      item.object.creation_year_num < filters.yearMin ||
      item.object.creation_year_num > filters.yearMax
    ) {
      return false;
    }

    // Dynamic custom attributes filter
    for (const [attrKey, selectedValues] of Object.entries(filters.customAttributes)) {
      if (selectedValues.length === 0) continue;
      const objVal = item.object.custom_attributes?.[attrKey];
      if (!objVal || !selectedValues.includes(objVal)) return false;
    }

    if (q) {
      const haystack = [
        item.object_id,
        item.object.title,
        item.object.title_original ?? '',
        item.object.material,
        item.object.creator_or_culture,
        item.object.current_owner,
        item.object.description,
        item.place_name,
        item.address,
        item.related_person ?? '',
        item.related_market ?? '',
        item.notes ?? '',
        ...Object.values(item.object.custom_attributes ?? {}),
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }

    return true;
  });
}

export interface FacetOption {
  value: string;
  count: number;
}

export interface ExtractedFacets {
  persons: FacetOption[];
  markets: FacetOption[];
  materials: FacetOption[];
  cultures: FacetOption[];
  owners: FacetOption[];
  locationTypes: { value: LocationType; count: number }[];
  customAttributes: Record<string, FacetOption[]>;
}

function countMapToSorted(map: Map<string, number>): FacetOption[] {
  return Array.from(map.entries())
    .map(([value, count]) => ({ value, count }))
    .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));
}

export function extractFacets(allEnriched: EnrichedLocation[]): ExtractedFacets {
  const persons = new Map<string, number>();
  const markets = new Map<string, number>();
  const materials = new Map<string, number>();
  const cultures = new Map<string, number>();
  const owners = new Map<string, number>();
  const locTypes = new Map<LocationType, number>();
  const customMap = new Map<string, Map<string, number>>();

  const inc = <T,>(m: Map<T, number>, k: T) => m.set(k, (m.get(k) ?? 0) + 1);

  for (const item of allEnriched) {
    if (item.latitude === null || item.longitude === null) continue;
    inc(locTypes, item.location_type);
    if (item.related_person) inc(persons, item.related_person);
    if (item.related_market) inc(markets, item.related_market);
    if (item.object.material) inc(materials, item.object.material);
    if (item.object.creator_or_culture) inc(cultures, item.object.creator_or_culture);
    if (item.object.current_owner) inc(owners, item.object.current_owner);

    Object.entries(item.object.custom_attributes ?? {}).forEach(([k, v]) => {
      if (!v) return;
      if (!customMap.has(k)) customMap.set(k, new Map());
      inc(customMap.get(k)!, v);
    });
  }

  const customAttributes: Record<string, FacetOption[]> = {};
  customMap.forEach((counts, key) => {
    customAttributes[key] = countMapToSorted(counts);
  });

  return {
    persons: countMapToSorted(persons),
    markets: countMapToSorted(markets),
    materials: countMapToSorted(materials),
    cultures: countMapToSorted(cultures),
    owners: countMapToSorted(owners),
    locationTypes: (['creation', 'discovery', 'market', 'exhibition', 'collection'] as LocationType[]).map(
      (lt) => ({ value: lt, count: locTypes.get(lt) ?? 0 }),
    ),
    customAttributes,
  };
}

/**
 * Generates curved geodesic movement route LineStrings and directional arrow Point features
 * connecting stops of each object in chronological sequence_order.
 */
export function buildRoutesAndArrowsGeoJson(
  locations: EnrichedLocation[],
  highlightedObjectId: string | null,
) {
  const byObject = new Map<string, EnrichedLocation[]>();
  for (const loc of locations) {
    if (loc.latitude === null || loc.longitude === null) continue;
    const list = byObject.get(loc.object_id) ?? [];
    list.push(loc);
    byObject.set(loc.object_id, list);
  }

  const routeFeatures: GeoJSON.Feature<GeoJSON.LineString>[] = [];
  const arrowFeatures: GeoJSON.Feature<GeoJSON.Point>[] = [];

  byObject.forEach((stops, objectId) => {
    if (stops.length < 2) return;
    const sorted = [...stops].sort((a, b) => a.sequence_order - b.sequence_order);
    const isHighlighted = highlightedObjectId === objectId;

    for (let i = 0; i < sorted.length - 1; i++) {
      const a = sorted[i];
      const b = sorted[i + 1];
      if (
        a.longitude === null ||
        a.latitude === null ||
        b.longitude === null ||
        b.latitude === null
      ) {
        continue;
      }

      const start = turf.point([a.longitude, a.latitude]);
      const end = turf.point([b.longitude, b.latitude]);
      const distKm = turf.distance(start, end, { units: 'kilometers' });

      if (distKm < 0.1) continue;

      // Build curved great-circle segment
      const arc = turf.greatCircle(start, end, { npoints: 36 });
      const coords =
        arc.geometry.type === 'LineString'
          ? arc.geometry.coordinates
          : arc.geometry.coordinates[0];

      routeFeatures.push({
        type: 'Feature',
        geometry: {
          type: 'LineString',
          coordinates: coords,
        },
        properties: {
          object_id: objectId,
          title: a.object.title,
          from_place: a.place_name,
          to_place: b.place_name,
          highlighted: isHighlighted,
          dimmed: highlightedObjectId !== null && !isHighlighted,
        },
      });

      // Midpoint directional arrow bearing
      const midIdx = Math.floor(coords.length / 2);
      const prevPt = coords[Math.max(0, midIdx - 1)];
      const nextPt = coords[Math.min(coords.length - 1, midIdx + 1)];
      const bearing = turf.bearing(turf.point(prevPt), turf.point(nextPt));

      arrowFeatures.push({
        type: 'Feature',
        geometry: {
          type: 'Point',
          coordinates: coords[midIdx],
        },
        properties: {
          object_id: objectId,
          bearing,
          highlighted: isHighlighted,
          dimmed: highlightedObjectId !== null && !isHighlighted,
        },
      });
    }
  });

  return {
    routes: {
      type: 'FeatureCollection' as const,
      features: routeFeatures,
    },
    arrows: {
      type: 'FeatureCollection' as const,
      features: arrowFeatures,
    },
  };
}

/**
 * Parses URL query parameters into initial FilterState overrides for shareable filtered views.
 */
export function applyUrlFilters(base: FilterState): FilterState {
  if (typeof window === 'undefined') return base;
  const params = new URLSearchParams(window.location.search);
  const next = { ...base };

  const split = (key: string) =>
    (params.get(key) ?? '')
      .split('|')
      .map((s) => s.trim())
      .filter(Boolean);

  if (params.has('q')) next.search = params.get('q') ?? '';
  if (params.has('person')) next.persons = split('person');
  if (params.has('market')) next.markets = split('market');
  if (params.has('material')) next.materials = split('material');
  if (params.has('culture')) next.cultures = split('culture');
  if (params.has('owner')) next.owners = split('owner');
  if (params.has('type')) next.locationTypes = split('type') as LocationType[];
  if (params.get('permanent') === '1') next.onlyPermanent = true;

  return next;
}

export function buildShareableFilterUrl(filters: FilterState): string {
  const url = new URL(window.location.href);
  url.search = '';
  const p = url.searchParams;
  if (filters.search) p.set('q', filters.search);
  if (filters.persons.length) p.set('person', filters.persons.join('|'));
  if (filters.markets.length) p.set('market', filters.markets.join('|'));
  if (filters.materials.length) p.set('material', filters.materials.join('|'));
  if (filters.cultures.length) p.set('culture', filters.cultures.join('|'));
  if (filters.owners.length) p.set('owner', filters.owners.join('|'));
  if (filters.locationTypes.length) p.set('type', filters.locationTypes.join('|'));
  if (filters.onlyPermanent) p.set('permanent', '1');
  return url.toString();
}
