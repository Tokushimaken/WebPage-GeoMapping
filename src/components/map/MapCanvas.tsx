import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import {
  ANNOTATION_STATUS_META,
  LOCATION_TYPE_META,
  type AnnotationRecord,
  type ColorByDimension,
  type EnrichedLocation,
} from '../../types/models';
import { buildRoutesAndArrowsGeoJson, getColorForDimension } from '../../utils/geo';

export type BasemapId = 'archival' | 'topo' | 'osm';

// Zero-API-key, watermark-free cartographic tile layers
const BASEMAP_STYLES: Record<BasemapId, maplibregl.StyleSpecification> = {
  archival: {
    version: 8,
    sources: {
      'esri-gray-base': {
        type: 'raster',
        tiles: [
          'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}',
        ],
        tileSize: 256,
        attribution: 'Tiles © Esri — OpenStreetMap contributors',
      },
      'esri-gray-ref': {
        type: 'raster',
        tiles: [
          'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
        ],
        tileSize: 256,
      },
    },
    layers: [
      { id: 'basemap-base', type: 'raster', source: 'esri-gray-base' },
      { id: 'basemap-ref', type: 'raster', source: 'esri-gray-ref' },
    ],
  },
  topo: {
    version: 8,
    sources: {
      'esri-topo': {
        type: 'raster',
        tiles: [
          'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',
        ],
        tileSize: 256,
        attribution: 'Tiles © Esri — World Topographic Map',
      },
    },
    layers: [{ id: 'basemap-layer', type: 'raster', source: 'esri-topo' }],
  },
  osm: {
    version: 8,
    sources: {
      osm: {
        type: 'raster',
        tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
        tileSize: 256,
        attribution: '© OpenStreetMap contributors',
      },
    },
    layers: [{ id: 'basemap-layer', type: 'raster', source: 'osm' }],
  },
};

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

interface ProjectedRouteSvg {
  key: string;
  d: string;
  color: string;
  width: number;
  opacity: number;
  arrowX: number;
  arrowY: number;
  arrowAngleDeg: number;
}

export interface MapFlyTarget {
  lat: number;
  lng: number;
  zoom?: number;
  ts: number;
}

interface MapCanvasProps {
  locations: EnrichedLocation[];
  annotations?: AnnotationRecord[];
  showRoutes: boolean;
  showAnnotations?: boolean;
  colorBy: ColorByDimension;
  selectedObjectId: string | null;
  selectedLocationId: string | null;
  drawerOpen?: boolean;
  flyTarget?: MapFlyTarget | null;
  onSelectLocation: (loc: EnrichedLocation) => void;
  onOpenFullBiography?: (loc: EnrichedLocation) => void;
  showLegend?: boolean;
  showBasemapSwitcher?: boolean;
  initialCenter?: [number, number];
  initialZoom?: number;
  numberedTourIds?: string[];
  onMapClickCoordinates?: (lat: number, lng: number) => void;
}

export function MapCanvas({
  locations,
  annotations = [],
  showRoutes,
  showAnnotations = false,
  colorBy,
  selectedObjectId,
  selectedLocationId,
  drawerOpen = false,
  flyTarget,
  onSelectLocation,
  onOpenFullBiography,
  showLegend = true,
  showBasemapSwitcher = true,
  initialCenter = [52, 36],
  initialZoom = 2.2,
  numberedTourIds,
  onMapClickCoordinates,
}: MapCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const popupRef = useRef<maplibregl.Popup | null>(null);
  const prevBasemapRef = useRef<BasemapId>('archival');
  const [basemap, setBasemap] = useState<BasemapId>('archival');
  const [mapReady, setMapReady] = useState(false);
  const [projectedRoutes, setProjectedRoutes] = useState<ProjectedRouteSvg[]>([]);

  // Pre-calculate curved geodesic routes via @turf/turf
  const routeGeo = useMemo(
    () => (showRoutes ? buildRoutesAndArrowsGeoJson(locations, selectedObjectId) : null),
    [locations, showRoutes, selectedObjectId],
  );

  // Project great-circle GeoJSON coordinates into crisp screen-space SVG paths + directional arrowheads
  const recomputeSvgRoutes = useCallback(() => {
    const map = mapRef.current;
    if (!map || !routeGeo || !showRoutes) {
      setProjectedRoutes([]);
      return;
    }

    const items: ProjectedRouteSvg[] = [];
    routeGeo.routes.features.forEach((feat, idx) => {
      const coords = feat.geometry.coordinates;
      if (!coords || coords.length < 2) return;

      const pts = coords.map(([lng, lat]) => map.project([lng, lat]));
      let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
      for (let i = 1; i < pts.length; i++) {
        // Avoid wrap-around streaks across antimeridian
        if (Math.abs(pts[i].x - pts[i - 1].x) > 400) {
          d += ` M ${pts[i].x.toFixed(1)} ${pts[i].y.toFixed(1)}`;
        } else {
          d += ` L ${pts[i].x.toFixed(1)} ${pts[i].y.toFixed(1)}`;
        }
      }

      const midIdx = Math.floor(pts.length / 2);
      const pPrev = pts[Math.max(0, midIdx - 1)];
      const pNext = pts[Math.min(pts.length - 1, midIdx + 1)];
      const angleDeg = (Math.atan2(pNext.y - pPrev.y, pNext.x - pPrev.x) * 180) / Math.PI;

      const highlighted = Boolean(feat.properties?.highlighted);
      const dimmed = Boolean(feat.properties?.dimmed);

      items.push({
        key: `${feat.properties?.object_id ?? 'r'}-${idx}`,
        d,
        color: highlighted ? '#B44332' : '#246468',
        width: highlighted ? 3.2 : 2.1,
        opacity: dimmed ? 0.22 : highlighted ? 0.95 : 0.78,
        arrowX: pts[midIdx].x,
        arrowY: pts[midIdx].y,
        arrowAngleDeg: angleDeg,
      });
    });

    setProjectedRoutes(items);
  }, [routeGeo, showRoutes]);

  // Pre-calculate legend items based on colorBy
  const legendItems = useMemo(() => {
    if (colorBy === 'location_type') {
      return Object.entries(LOCATION_TYPE_META).map(([key, meta]) => ({
        key,
        label: meta.label,
        color: meta.color,
      }));
    }
    const idxMap = new Map<string, number>();
    const seen = new Map<string, string>();
    for (const loc of locations) {
      const label =
        colorBy === 'material'
          ? loc.object.material
          : colorBy === 'creator_or_culture'
            ? loc.object.creator_or_culture
            : loc.related_market || 'Unassigned';
      if (!seen.has(label)) {
        seen.set(label, getColorForDimension(loc, colorBy, idxMap));
      }
    }
    return Array.from(seen.entries())
      .slice(0, 8)
      .map(([label, color]) => ({ key: label, label, color }));
  }, [colorBy, locations]);

  // Initialize MapLibre instance once
  useEffect(() => {
    if (!containerRef.current) return;
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: BASEMAP_STYLES[basemap],
      center: initialCenter,
      zoom: initialZoom,
      attributionControl: { compact: true },
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: true }), 'bottom-right');

    map.on('load', () => {
      setMapReady(true);
    });

    mapRef.current = map;
    setMapReady(true);

    return () => {
      setMapReady(false);
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      popupRef.current?.remove();
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Re-project SVG movement routes smoothly on every pan, zoom, and resize
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    recomputeSvgRoutes();
    map.on('move', recomputeSvgRoutes);
    map.on('resize', recomputeSvgRoutes);
    return () => {
      map.off('move', recomputeSvgRoutes);
      map.off('resize', recomputeSvgRoutes);
    };
  }, [mapReady, recomputeSvgRoutes]);

  // Optional click coordinate picker handler
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !onMapClickCoordinates) return;
    const handler = (e: maplibregl.MapMouseEvent) => {
      onMapClickCoordinates(
        Number(e.lngLat.lat.toFixed(5)),
        Number(e.lngLat.lng.toFixed(5)),
      );
    };
    map.on('click', handler);
    return () => {
      map.off('click', handler);
    };
  }, [onMapClickCoordinates]);

  // Only call setStyle when basemap ACTUALLY changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || prevBasemapRef.current === basemap) return;
    prevBasemapRef.current = basemap;
    map.setStyle(BASEMAP_STYLES[basemap]);
  }, [basemap]);

  // Close open popup when detail drawer opens or active station switches inside drawer
  useEffect(() => {
    if (drawerOpen) {
      popupRef.current?.remove();
      popupRef.current = null;
    }
  }, [drawerOpen, selectedLocationId]);

  // Render DOM markers for Locations + optional Research Annotations
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    const idxMap = new Map<string, number>();

    locations.forEach((loc) => {
      if (loc.latitude === null || loc.longitude === null) return;
      const color = getColorForDimension(loc, colorBy, idxMap);
      const isSelected = loc.location_id === selectedLocationId || loc.object_id === selectedObjectId;
      const isDimmed = selectedObjectId !== null && loc.object_id !== selectedObjectId;

      const el = document.createElement('button');
      el.type = 'button';
      el.className = `dob-marker${isSelected ? ' is-selected' : ''}${isDimmed ? ' is-dimmed' : ''}`;
      el.style.backgroundColor = color;
      el.setAttribute('aria-label', `${loc.object.title} — ${loc.place_name}`);

      const tourIdx = numberedTourIds ? numberedTourIds.indexOf(loc.location_id) : -1;
      el.textContent = tourIdx >= 0 ? String(tourIdx + 1) : String(loc.sequence_order);

      el.addEventListener('click', (e) => {
        e.stopPropagation();
        onSelectLocation(loc);

        if (!drawerOpen) {
          popupRef.current?.remove();
          const typeMeta = LOCATION_TYPE_META[loc.location_type];
          const dateBadge = loc.is_permanent
            ? 'Permanent Exhibition'
            : [loc.date_start, loc.date_end].filter(Boolean).join(' → ');

          const photoList = loc.object.images?.filter((im) => Boolean(im.url)) ?? [];
          const coverUrl = photoList[0]?.url || loc.object.image_url;
          const photoCount = photoList.length > 0 ? photoList.length : coverUrl ? 1 : 0;

          const popupEl = document.createElement('div');
          popupEl.innerHTML = `
            <div>
              ${
                coverUrl
                  ? `<div style="position:relative;">
                      <img class="popup-card-img" src="${escapeHtml(coverUrl)}" alt="${escapeHtml(loc.object.title)}" />
                      ${
                        photoCount > 1
                          ? `<span class="font-mono" style="position:absolute;bottom:6px;left:8px;background:rgba(27,35,42,0.82);color:#fff;font-size:10.5px;padding:2px 7px;border-radius:99px;">${photoCount} photos</span>`
                          : ''
                      }
                    </div>`
                  : ''
              }
              <div class="popup-card-body">
                <div class="popup-badge-row">
                  <span class="pill" style="background:${typeMeta.color}1A;color:${typeMeta.color}">${escapeHtml(typeMeta.label)}</span>
                  <span class="pill font-mono" style="background:#eee9de;color:#4e5b66">${escapeHtml(loc.object_id)}</span>
                </div>
                <h3 class="popup-title">${escapeHtml(loc.object.title)}</h3>
                ${loc.object.title_original ? `<div class="popup-original">${escapeHtml(loc.object.title_original)}</div>` : ''}
                <div class="popup-meta">
                  <div><strong>Place:</strong> ${escapeHtml(loc.place_name)}</div>
                  ${dateBadge ? `<div><strong>Date:</strong> ${escapeHtml(dateBadge)}</div>` : ''}
                  ${loc.related_person ? `<div><strong>Person:</strong> ${escapeHtml(loc.related_person)}</div>` : ''}
                </div>
                ${
                  onOpenFullBiography
                    ? `<button type="button" class="btn btn-primary btn-sm popup-open-bio-btn" style="width:100%;">Open Full Biography →</button>`
                    : ''
                }
              </div>
            </div>
          `;

          if (onOpenFullBiography) {
            const btn = popupEl.querySelector('.popup-open-bio-btn');
            btn?.addEventListener('click', (ev) => {
              ev.stopPropagation();
              popupRef.current?.remove();
              onOpenFullBiography(loc);
            });
          }

          // Anchor popup ABOVE the pin so it never clips behind the bottom Timeline Dock
          popupRef.current = new maplibregl.Popup({
            offset: 16,
            anchor: 'bottom',
            maxWidth: '280px',
          })
            .setLngLat([loc.longitude!, loc.latitude!])
            .setDOMContent(popupEl)
            .addTo(map);
        }
      });

      const marker = new maplibregl.Marker({ element: el })
        .setLngLat([loc.longitude, loc.latitude])
        .addTo(map);
      markersRef.current.push(marker);
    });

    if (showAnnotations) {
      annotations.forEach((ann) => {
        const meta = ANNOTATION_STATUS_META[ann.status];
        const el = document.createElement('button');
        el.type = 'button';
        el.className = 'dob-annotation-marker';
        el.style.backgroundColor = meta.color;
        el.title = `${meta.label}: ${ann.comment}`;
        el.textContent = '!';

        el.addEventListener('click', (e) => {
          e.stopPropagation();
          popupRef.current?.remove();
          popupRef.current = new maplibregl.Popup({
            offset: 14,
            anchor: 'bottom',
            maxWidth: '270px',
          })
            .setLngLat([ann.longitude, ann.latitude])
            .setHTML(`
              <div class="popup-card-body">
                <div class="popup-badge-row">
                  <span class="pill" style="background:${meta.color}1A;color:${meta.color}">Research Note · ${escapeHtml(meta.label)}</span>
                </div>
                <p style="margin:4px 0 6px;font-size:12.5px;">${escapeHtml(ann.comment)}</p>
                <div style="font-size:11px;color:#76828c;">By ${escapeHtml(ann.author)} · ${escapeHtml(ann.created_at)}</div>
              </div>
            `)
            .addTo(map);
        });

        const marker = new maplibregl.Marker({ element: el })
          .setLngLat([ann.longitude, ann.latitude])
          .addTo(map);
        markersRef.current.push(marker);
      });
    }
  }, [
    locations,
    annotations,
    showAnnotations,
    colorBy,
    selectedObjectId,
    selectedLocationId,
    drawerOpen,
    mapReady,
    onSelectLocation,
    onOpenFullBiography,
    numberedTourIds,
  ]);

  // Smooth camera flight with smart padding (clears top popup & right drawer & bottom timeline)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !flyTarget) return;
    map.flyTo({
      center: [flyTarget.lng, flyTarget.lat],
      zoom: flyTarget.zoom ?? 5.4,
      padding: {
        top: drawerOpen ? 50 : 255,
        bottom: 105,
        left: 40,
        right: drawerOpen ? 460 : 40,
      },
      duration: 950,
      essential: true,
    });
  }, [flyTarget, mapReady, drawerOpen]);

  return (
    <div className="map-stage">
      <div ref={containerRef} className="map-container" />

      {/* Projected SVG Geodesic Movement Routes & Directional Arrowheads */}
      {showRoutes && projectedRoutes.length > 0 && (
        <svg className="dob-routes-svg" aria-hidden="true">
          {projectedRoutes.map((route) => (
            <g key={route.key} opacity={route.opacity}>
              <path
                d={route.d}
                fill="none"
                stroke="#ffffff"
                strokeWidth={route.width + 2}
                strokeLinecap="round"
                opacity={0.65}
              />
              <path
                d={route.d}
                fill="none"
                stroke={route.color}
                strokeWidth={route.width}
                strokeDasharray="7 5"
                strokeLinecap="round"
              />
              <g
                transform={`translate(${route.arrowX.toFixed(1)}, ${route.arrowY.toFixed(1)}) rotate(${route.arrowAngleDeg.toFixed(1)})`}
              >
                <polygon
                  points="7,0 -5,-5 -2.5,0 -5,5"
                  fill={route.color}
                  stroke="#ffffff"
                  strokeWidth="1.2"
                />
              </g>
            </g>
          ))}
        </svg>
      )}

      {showBasemapSwitcher && (
        <div className="map-overlay-top-right">
          <div className="map-floating-card basemap-switcher" role="group" aria-label="Basemap style">
            {(
              [
                ['archival', 'Archival'],
                ['topo', 'Topographic'],
                ['osm', 'Standard'],
              ] as [BasemapId, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={`basemap-btn${basemap === id ? ' active' : ''}`}
                onClick={() => setBasemap(id)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      )}

      {showLegend && legendItems.length > 0 && (
        <div className="map-floating-card map-legend" aria-label="Map Legend">
          <div className="map-legend-title">
            Legend ·{' '}
            {colorBy === 'location_type'
              ? 'Location Type'
              : colorBy === 'material'
                ? 'Material'
                : colorBy === 'creator_or_culture'
                  ? 'Culture / Creator'
                  : 'Market'}
          </div>
          {legendItems.map((item) => (
            <div key={item.key} className="legend-item">
              <span className="facet-dot" style={{ backgroundColor: item.color }} />
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {item.label}
              </span>
            </div>
          ))}
          {showRoutes && (
            <div
              className="legend-item"
              style={{ marginTop: 7, paddingTop: 6, borderTop: '1px solid var(--border-subtle)' }}
            >
              <span
                style={{
                  width: 14,
                  height: 0,
                  borderTop: '2px dashed var(--accent-primary)',
                  flexShrink: 0,
                }}
              />
              <span>Historical Route</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
