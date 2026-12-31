import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import type {
  CoordinatePrecision,
  DatasetState,
  ImportPreviewResult,
  ImportValidationIssue,
  LocationRecord,
  LocationType,
  ObjectRecord,
} from '../types/models';

const VALID_LOCATION_TYPES: LocationType[] = [
  'creation',
  'discovery',
  'market',
  'exhibition',
  'collection',
];

const STANDARD_KEYS = new Set([
  'object_id',
  'title',
  'title_original',
  'creation_year_display',
  'creation_year_num',
  'material',
  'creator_or_culture',
  'current_owner',
  'description',
  'image_url',
  'image_attribution',
  'pdf_url',
  'audio_url',
  'video_url',
  'location_id',
  'sequence_order',
  'location_type',
  'place_name',
  'address',
  'latitude',
  'longitude',
  'coord_precision',
  'date_start',
  'date_end',
  'is_permanent',
  'related_person',
  'related_market',
  'notes',
  'visible_roles',
]);

function normalizeLocationType(raw?: string): LocationType {
  const val = (raw ?? '').trim().toLowerCase();
  if (VALID_LOCATION_TYPES.includes(val as LocationType)) return val as LocationType;
  if (val.includes('fund') || val.includes('excav') || val.includes('discov')) return 'discovery';
  if (val.includes('herstell') || val.includes('origin') || val.includes('creat')) return 'creation';
  if (val.includes('markt') || val.includes('trade') || val.includes('auction') || val.includes('market'))
    return 'market';
  if (val.includes('ausstell') || val.includes('exhib')) return 'exhibition';
  return 'collection';
}

function normalizePrecision(raw?: string): CoordinatePrecision {
  const val = (raw ?? '').trim().toLowerCase();
  if (val === 'exact' || val === 'city' || val === 'region' || val === 'approximate') {
    return val;
  }
  return 'exact';
}

function parseBool(raw: unknown): boolean {
  if (typeof raw === 'boolean') return raw;
  const s = String(raw ?? '')
    .trim()
    .toLowerCase();
  return s === 'true' || s === 'yes' || s === 'ja' || s === '1' || s === 'permanent' || s === 'dauerausstellung';
}

function parseOptionalNumber(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === '') return null;
  const normalized = String(raw).trim().replace(',', '.');
  const num = Number(normalized);
  return Number.isFinite(num) ? num : null;
}

function isValidIsoDate(val: string): boolean {
  if (!val) return true;
  return /^\d{4}-\d{2}-\d{2}$/.test(val.trim());
}

function detectSpecialUtf8(text: string): boolean {
  // Detects Umlauts, Hangul, CJK, Arabic, diacritics, etc.
  return /[^\x00-\x7F]/.test(text);
}

function parseRowRecords(
  rows: Record<string, unknown>[],
  sourceFormat: ImportPreviewResult['sourceFormat'],
): ImportPreviewResult {
  const issues: ImportValidationIssue[] = [];
  const objectMap = new Map<string, ObjectRecord>();
  const locations: LocationRecord[] = [];
  const seenLocationIds = new Set<string>();
  let fullSampleText = '';

  const looksLikeObjectsOnly =
    rows.length > 0 &&
    !('place_name' in rows[0]) &&
    !('address' in rows[0]) &&
    !('latitude' in rows[0]) &&
    !('location_type' in rows[0]);

  const effectiveFormat: ImportPreviewResult['sourceFormat'] =
    sourceFormat === 'csv-flat' && looksLikeObjectsOnly ? 'csv-objects' : sourceFormat;

  rows.forEach((rawRow, idx) => {
    const rowNum = idx + 2; // 1-indexed + header row
    const row: Record<string, string> = {};
    Object.entries(rawRow).forEach(([k, v]) => {
      const cleanKey = k.replace(/^\uFEFF/, '').trim();
      const cleanVal = v === null || v === undefined ? '' : String(v).trim();
      row[cleanKey] = cleanVal;
      fullSampleText += cleanVal;
    });

    const objectId = row.object_id || row.id || '';
    if (!objectId) {
      issues.push({
        row: rowNum,
        level: 'error',
        message: 'Missing required field "object_id". Row skipped.',
      });
      return;
    }

    // Collect dynamic custom attributes from any non-standard columns
    const customAttributes: Record<string, string> = {};
    Object.entries(row).forEach(([key, value]) => {
      if (!value) return;
      if (!STANDARD_KEYS.has(key) && key !== 'id') {
        const cleanLabel = key.startsWith('attr_') ? key.slice(5) : key;
        customAttributes[cleanLabel] = value;
      }
    });

    // Build / merge Object record
    if (!objectMap.has(objectId)) {
      const yearNum = parseOptionalNumber(row.creation_year_num);
      const yearDisplay = row.creation_year_display || (yearNum !== null ? String(yearNum) : 'Unknown');
      const parsedRoles = (row.visible_roles || '')
        .split(/[;,]/)
        .map((r) => r.trim().toLowerCase())
        .filter((r): r is 'viewer' | 'contributor' | 'admin' =>
          r === 'viewer' || r === 'contributor' || r === 'admin',
        );
      objectMap.set(objectId, {
        object_id: objectId,
        title: row.title || `Object ${objectId}`,
        title_original: row.title_original || undefined,
        creation_year_display: yearDisplay,
        creation_year_num: yearNum ?? 1800,
        material: row.material || 'Unspecified',
        creator_or_culture: row.creator_or_culture || 'Unknown',
        current_owner: row.current_owner || 'Unknown Institution',
        description: row.description || '',
        image_url: row.image_url || '',
        image_attribution: row.image_attribution || undefined,
        images: row.image_url
          ? [{ id: `${objectId}-img-1`, url: row.image_url, attribution: row.image_attribution || undefined }]
          : [],
        visible_roles: parsedRoles.length > 0 ? parsedRoles : ['viewer', 'contributor', 'admin'],
        pdf_url: row.pdf_url || undefined,
        audio_url: row.audio_url || undefined,
        video_url: row.video_url || undefined,
        custom_attributes: customAttributes,
      });
    } else if (effectiveFormat === 'csv-objects') {
      issues.push({
        row: rowNum,
        level: 'error',
        message: `Duplicate object_id "${objectId}" detected in objects table.`,
      });
    } else {
      // Merge any additional custom attributes onto the existing object
      const existing = objectMap.get(objectId)!;
      Object.assign(existing.custom_attributes, customAttributes);
    }

    // Build Location record if location fields exist
    if (!looksLikeObjectsOnly) {
      let locId = row.location_id || `LOC-${objectId}-${idx + 1}`;
      if (seenLocationIds.has(locId)) {
        issues.push({
          row: rowNum,
          level: 'warning',
          message: `Duplicate location_id "${locId}" auto-suffixed to maintain uniqueness.`,
        });
        locId = `${locId}-${rowNum}`;
      }
      seenLocationIds.add(locId);

      const lat = parseOptionalNumber(row.latitude);
      const lng = parseOptionalNumber(row.longitude);

      if ((lat === null || lng === null) && !row.address) {
        issues.push({
          row: rowNum,
          level: 'warning',
          message: `Location "${row.place_name || locId}" has neither coordinates nor an address.`,
        });
      } else if (lat === null || lng === null) {
        issues.push({
          row: rowNum,
          level: 'warning',
          message: `Location "${row.place_name || locId}" is missing coordinates — use the Geocoding Assistant after import.`,
        });
      }

      if (row.date_start && !isValidIsoDate(row.date_start)) {
        issues.push({
          row: rowNum,
          level: 'warning',
          message: `date_start "${row.date_start}" is not in YYYY-MM-DD format.`,
        });
      }
      if (row.date_end && !isValidIsoDate(row.date_end)) {
        issues.push({
          row: rowNum,
          level: 'warning',
          message: `date_end "${row.date_end}" is not in YYYY-MM-DD format.`,
        });
      }

      const seq = parseOptionalNumber(row.sequence_order);
      locations.push({
        location_id: locId,
        object_id: objectId,
        sequence_order: seq ?? locations.filter((l) => l.object_id === objectId).length + 1,
        location_type: normalizeLocationType(row.location_type),
        place_name: row.place_name || row.address || `Stop ${idx + 1}`,
        address: row.address || '',
        latitude: lat,
        longitude: lng,
        coord_precision: normalizePrecision(row.coord_precision),
        date_start: row.date_start || undefined,
        date_end: row.date_end || undefined,
        is_permanent: parseBool(row.is_permanent),
        related_person: row.related_person || undefined,
        related_market: row.related_market || undefined,
        notes: row.notes || undefined,
      });
    }
  });

  return {
    objects: Array.from(objectMap.values()),
    locations,
    issues,
    sourceFormat: effectiveFormat,
    hasUtf8SpecialChars: detectSpecialUtf8(fullSampleText),
  };
}

export async function parseImportedFile(file: File): Promise<ImportPreviewResult> {
  const lower = file.name.toLowerCase();

  if (lower.endsWith('.json') || lower.endsWith('.geojson')) {
    const text = await file.text();
    const parsed = JSON.parse(text);

    // Full DatasetState JSON
    if (Array.isArray(parsed.objects) && Array.isArray(parsed.locations)) {
      return {
        objects: parsed.objects as ObjectRecord[],
        locations: parsed.locations as LocationRecord[],
        issues: [],
        sourceFormat: 'json',
        hasUtf8SpecialChars: detectSpecialUtf8(text),
      };
    }

    // GeoJSON FeatureCollection
    if (parsed.type === 'FeatureCollection' && Array.isArray(parsed.features)) {
      const pointRows: Record<string, unknown>[] = [];
      for (const feat of parsed.features) {
        if (feat?.geometry?.type !== 'Point') continue;
        const [lng, lat] = feat.geometry.coordinates ?? [null, null];
        pointRows.push({
          ...(feat.properties ?? {}),
          latitude: lat,
          longitude: lng,
        });
      }
      return parseRowRecords(pointRows, 'geojson');
    }

    throw new Error('Unsupported JSON structure. Expected GeoJSON FeatureCollection or Project JSON.');
  }

  if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: 'array' });
    const firstSheet = wb.Sheets[wb.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet, { defval: '' });
    return parseRowRecords(rows, 'xlsx');
  }

  // Default: CSV (UTF-8 / UTF-8-BOM)
  const text = await file.text();
  return parseCsvText(text);
}

export function parseCsvText(text: string): ImportPreviewResult {
  const parsed = Papa.parse<Record<string, unknown>>(text, {
    header: true,
    skipEmptyLines: true,
  });

  const issues: ImportValidationIssue[] = parsed.errors.map((e) => ({
    row: (e.row ?? 0) + 2,
    level: 'warning',
    message: e.message,
  }));

  const result = parseRowRecords(parsed.data, 'csv-flat');
  return {
    ...result,
    issues: [...issues, ...result.issues],
  };
}

/**
 * Converts a standard Google Sheets sharing URL into a direct UTF-8 CSV export URL
 * and imports its rows.
 */
export async function importFromGoogleSheetUrl(url: string): Promise<ImportPreviewResult> {
  const trimmed = url.trim();
  let csvUrl = trimmed;

  const sheetMatch = trimmed.match(/docs\.google\.com\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (sheetMatch && !trimmed.includes('output=csv') && !trimmed.includes('format=csv')) {
    const sheetId = sheetMatch[1];
    const gidMatch = trimmed.match(/gid=(\d+)/);
    const gidParam = gidMatch ? `&gid=${gidMatch[1]}` : '';
    csvUrl = `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv${gidParam}`;
  }

  const res = await fetch(csvUrl);
  if (!res.ok) {
    throw new Error(
      `Could not fetch Google Sheet (HTTP ${res.status}). Make sure the sheet is shared as "Anyone with the link" or "Published to the web as CSV".`,
    );
  }
  const text = await res.text();
  return parseCsvText(text);
}

// ============================================================================
// EXPORTS (GeoJSON for QGIS/Felt/ArcGIS, UTF-8 BOM CSV for Excel, XLSX, JSON)
// ============================================================================

export function buildGeoJson(dataset: DatasetState) {
  const objById = new Map(dataset.objects.map((o) => [o.object_id, o]));
  const features: Array<Record<string, unknown>> = [];

  // Point features (1 per location)
  for (const loc of dataset.locations) {
    if (loc.latitude === null || loc.longitude === null) continue;
    const obj = objById.get(loc.object_id);
    features.push({
      type: 'Feature',
      geometry: {
        type: 'Point',
        coordinates: [loc.longitude, loc.latitude],
      },
      properties: {
        feature_kind: 'location',
        location_id: loc.location_id,
        object_id: loc.object_id,
        sequence_order: loc.sequence_order,
        location_type: loc.location_type,
        place_name: loc.place_name,
        address: loc.address,
        coord_precision: loc.coord_precision,
        date_start: loc.date_start ?? '',
        date_end: loc.date_end ?? '',
        is_permanent: Boolean(loc.is_permanent),
        related_person: loc.related_person ?? '',
        related_market: loc.related_market ?? '',
        notes: loc.notes ?? '',
        title: obj?.title ?? '',
        title_original: obj?.title_original ?? '',
        creation_year_display: obj?.creation_year_display ?? '',
        creation_year_num: obj?.creation_year_num ?? null,
        material: obj?.material ?? '',
        creator_or_culture: obj?.creator_or_culture ?? '',
        current_owner: obj?.current_owner ?? '',
        description: obj?.description ?? '',
        image_url: obj?.image_url ?? '',
        pdf_url: obj?.pdf_url ?? '',
        ...(obj?.custom_attributes ?? {}),
      },
    });
  }

  // Movement route LineString features (1 per object with >=2 geocoded stops)
  const grouped = new Map<string, LocationRecord[]>();
  for (const loc of dataset.locations) {
    if (loc.latitude === null || loc.longitude === null) continue;
    const list = grouped.get(loc.object_id) ?? [];
    list.push(loc);
    grouped.set(loc.object_id, list);
  }

  grouped.forEach((stops, objectId) => {
    if (stops.length < 2) return;
    const sorted = [...stops].sort((a, b) => a.sequence_order - b.sequence_order);
    const obj = objById.get(objectId);
    features.push({
      type: 'Feature',
      geometry: {
        type: 'LineString',
        coordinates: sorted.map((s) => [s.longitude, s.latitude]),
      },
      properties: {
        feature_kind: 'movement_route',
        object_id: objectId,
        title: obj?.title ?? '',
        material: obj?.material ?? '',
        creator_or_culture: obj?.creator_or_culture ?? '',
        stop_count: sorted.length,
      },
    });
  });

  return {
    type: 'FeatureCollection',
    name: 'digital_object_biography',
    crs: {
      type: 'name',
      properties: { name: 'urn:ogc:def:crs:OGC:1.3:CRS84' },
    },
    features,
  };
}

export function buildFlatCsvRows(dataset: DatasetState): Record<string, string | number | boolean>[] {
  const objById = new Map(dataset.objects.map((o) => [o.object_id, o]));
  const customKeys = Array.from(
    new Set(dataset.objects.flatMap((o) => Object.keys(o.custom_attributes ?? {}))),
  );

  return dataset.locations.map((loc) => {
    const obj = objById.get(loc.object_id);
    const row: Record<string, string | number | boolean> = {
      object_id: loc.object_id,
      title: obj?.title ?? '',
      title_original: obj?.title_original ?? '',
      creation_year_display: obj?.creation_year_display ?? '',
      creation_year_num: obj?.creation_year_num ?? '',
      material: obj?.material ?? '',
      creator_or_culture: obj?.creator_or_culture ?? '',
      current_owner: obj?.current_owner ?? '',
      description: obj?.description ?? '',
      image_url: obj?.image_url ?? '',
      image_attribution: obj?.image_attribution ?? '',
      pdf_url: obj?.pdf_url ?? '',
      audio_url: obj?.audio_url ?? '',
      video_url: obj?.video_url ?? '',
      location_id: loc.location_id,
      sequence_order: loc.sequence_order,
      location_type: loc.location_type,
      place_name: loc.place_name,
      address: loc.address,
      latitude: loc.latitude ?? '',
      longitude: loc.longitude ?? '',
      coord_precision: loc.coord_precision,
      date_start: loc.date_start ?? '',
      date_end: loc.date_end ?? '',
      is_permanent: loc.is_permanent ? 'true' : 'false',
      related_person: loc.related_person ?? '',
      related_market: loc.related_market ?? '',
      notes: loc.notes ?? '',
      visible_roles: (obj?.visible_roles ?? ['viewer', 'contributor', 'admin']).join(';'),
    };
    for (const k of customKeys) {
      row[k] = obj?.custom_attributes?.[k] ?? '';
    }
    return row;
  });
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadGeoJson(dataset: DatasetState) {
  const gj = buildGeoJson(dataset);
  const blob = new Blob([JSON.stringify(gj, null, 2)], { type: 'application/geo+json;charset=utf-8' });
  triggerDownload(blob, 'digital-object-biography.geojson');
}

export function downloadCsvUtf8(dataset: DatasetState) {
  const rows = buildFlatCsvRows(dataset);
  const csv = Papa.unparse(rows);
  // Prepend UTF-8 BOM so Microsoft Excel preserves Umlauts & Korean Hangul seamlessly
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
  triggerDownload(blob, 'digital-object-biography-utf8.csv');
}

export function downloadExcelWorkbook(dataset: DatasetState) {
  const wb = XLSX.utils.book_new();
  const flatRows = buildFlatCsvRows(dataset);
  const wsLocations = XLSX.utils.json_to_sheet(flatRows);
  XLSX.utils.book_append_sheet(wb, wsLocations, 'Locations_1RowPerStop');

  const objRows = dataset.objects.map((o) => ({
    object_id: o.object_id,
    title: o.title,
    title_original: o.title_original ?? '',
    creation_year_display: o.creation_year_display,
    creation_year_num: o.creation_year_num,
    material: o.material,
    creator_or_culture: o.creator_or_culture,
    current_owner: o.current_owner,
    description: o.description,
    image_url: o.image_url,
    pdf_url: o.pdf_url ?? '',
    ...o.custom_attributes,
  }));
  const wsObjects = XLSX.utils.json_to_sheet(objRows);
  XLSX.utils.book_append_sheet(wb, wsObjects, 'Objects_Catalog');

  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([out], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  triggerDownload(blob, 'digital-object-biography.xlsx');
}

export function downloadProjectJson(dataset: DatasetState) {
  const blob = new Blob([JSON.stringify(dataset, null, 2)], { type: 'application/json;charset=utf-8' });
  triggerDownload(blob, 'dataset.json');
}

export function downloadCsvTemplate() {
  const sampleRows = [
    {
      object_id: 'DOB-0100',
      title: 'Example Porcelain Bowl',
      title_original: '백자 사발',
      creation_year_display: 'c. 1720',
      creation_year_num: 1720,
      material: 'Porcelain',
      creator_or_culture: 'Joseon Dynasty',
      current_owner: 'Weltmuseum Wien',
      description: 'Brief scholarly description with UTF-8 Umlauts (Österreich, Köln) and Hangul.',
      image_url: 'https://example.org/object-photo.jpg',
      image_attribution: 'Museum Archive (CC BY 4.0)',
      pdf_url: 'https://example.org/catalogue.pdf',
      audio_url: '',
      video_url: '',
      location_id: 'LOC-0100-1',
      sequence_order: 1,
      location_type: 'creation',
      place_name: 'Bunwon Kiln',
      address: 'Gwangju-si, Gyeonggi-do, South Korea',
      latitude: 37.4885,
      longitude: 127.3265,
      coord_precision: 'region',
      date_start: '1720-01-01',
      date_end: '1725-12-31',
      is_permanent: 'false',
      related_person: 'Heinrich von Siebold',
      related_market: 'East Asian Maritime Art Market',
      notes: '1 row = 1 location; add another row with the same object_id for the next stop.',
      Epoch: 'Early Modern',
    },
  ];
  const csv = Papa.unparse(sampleRows);
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
  triggerDownload(blob, 'dob-master-template-utf8.csv');
}
