import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Compass,
  Download,
  Globe,
  Map as MapIcon,
  SlidersHorizontal,
} from 'lucide-react';
import { ConsentBanner } from './components/common/ConsentBanner';
import { ObjectDetailDrawer } from './components/details/ObjectDetailDrawer';
import { FilterSidebar } from './components/filters/FilterSidebar';
import { QuickFilterRibbon } from './components/filters/QuickFilterRibbon';
import { MapCanvas, type MapFlyTarget } from './components/map/MapCanvas';
import { TimelineDock } from './components/map/TimelineDock';
import { StoriesView } from './components/stories/StoriesView';
import { WorkspaceView, type WorkspaceTab } from './components/workspace/WorkspaceView';
import { SAMPLE_DATASET } from './data/sampleDataset';
import { analytics } from './services/analytics';
import { dataRepository } from './services/dataRepository';
import { downloadGeoJson } from './services/importExport';
import type {
  AnnotationRecord,
  AppViewMode,
  DatasetState,
  EnrichedLocation,
  FilterState,
  LocationRecord,
  ObjectRecord,
  StoryRecord,
} from './types/models';
import {
  applyUrlFilters,
  buildShareableFilterUrl,
  createDefaultFilters,
  enrichLocations,
  extractFacets,
  filterLocations,
  getYearBounds,
} from './utils/geo';

export function App() {
  const [dataset, setDataset] = useState<DatasetState>(() => structuredClone(SAMPLE_DATASET));
  const [viewMode, setViewMode] = useState<AppViewMode>('explore');
  const [workspaceInitialTab, setWorkspaceInitialTab] = useState<WorkspaceTab>('editor');
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 960 : true,
  );
  const [filters, setFilters] = useState<FilterState>(() =>
    applyUrlFilters(createDefaultFilters(SAMPLE_DATASET)),
  );
  const [selectedObjectId, setSelectedObjectId] = useState<string | null>(null);
  const [selectedLocationId, setSelectedLocationId] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  const [flyTarget, setFlyTarget] = useState<MapFlyTarget | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3000);
  }, []);

  // Load persisted or published dataset on mount
  useEffect(() => {
    let active = true;
    void dataRepository.load().then((loaded) => {
      if (!active) return;
      setDataset(loaded);
      const baseFilters = createDefaultFilters(loaded);
      setFilters(applyUrlFilters(baseFilters));
    });
    return () => {
      active = false;
    };
  }, []);

  const persistDataset = useCallback((next: DatasetState) => {
    setDataset(next);
    void dataRepository.save(next);
  }, []);

  const enrichedAll = useMemo(() => enrichLocations(dataset), [dataset]);
  const facets = useMemo(() => extractFacets(enrichedAll), [enrichedAll]);
  const [yearMinBound, yearMaxBound] = useMemo(() => getYearBounds(dataset), [dataset]);
  const filteredLocations = useMemo(
    () => filterLocations(enrichedAll, filters),
    [enrichedAll, filters],
  );

  const filteredObjectCount = useMemo(
    () => new Set(filteredLocations.map((l) => l.object_id)).size,
    [filteredLocations],
  );

  const totalGeocodedCount = useMemo(
    () => enrichedAll.filter((l) => l.latitude !== null && l.longitude !== null).length,
    [enrichedAll],
  );

  const selectedObject = useMemo(
    () => dataset.objects.find((o) => o.object_id === selectedObjectId) ?? null,
    [dataset.objects, selectedObjectId],
  );

  const selectedObjectLocations = useMemo(
    () => enrichedAll.filter((l) => l.object_id === selectedObjectId),
    [enrichedAll, selectedObjectId],
  );

  const handleUpdateFilters = useCallback(
    (patch: Partial<FilterState>, trackedAttr?: string, trackedVal?: string) => {
      setFilters((prev) => ({ ...prev, ...patch }));
      if (trackedAttr) {
        analytics.trackEvent('filter_applied', {
          attribute: trackedAttr,
          value: trackedVal ?? '',
        });
      }
    },
    [],
  );

  const handleResetFilters = useCallback(() => {
    setFilters(createDefaultFilters(dataset));
    analytics.trackEvent('filter_applied', { attribute: 'reset', value: 'all' });
  }, [dataset]);

  const handleSelectLocation = useCallback((loc: EnrichedLocation) => {
    setSelectedObjectId(loc.object_id);
    setSelectedLocationId(loc.location_id);
    if (loc.latitude !== null && loc.longitude !== null) {
      setFlyTarget({ lat: loc.latitude, lng: loc.longitude, zoom: 5.8, ts: Date.now() });
    }
    analytics.trackEvent('object_viewed', {
      object_id: loc.object_id,
      title: loc.object.title,
      location_id: loc.location_id,
    });
  }, []);

  const handleOpenFullBiography = useCallback((loc: EnrichedLocation) => {
    setSelectedObjectId(loc.object_id);
    setSelectedLocationId(loc.location_id);
    setDrawerOpen(true);
    if (loc.latitude !== null && loc.longitude !== null) {
      setFlyTarget({ lat: loc.latitude, lng: loc.longitude, zoom: 5.8, ts: Date.now() });
    }
  }, []);

  const handleInspectObjectFromStory = useCallback(
    (objectId: string) => {
      const firstLoc = enrichedAll.find((l) => l.object_id === objectId);
      setViewMode('explore');
      setSelectedObjectId(objectId);
      setDrawerOpen(true);
      if (firstLoc && firstLoc.latitude !== null && firstLoc.longitude !== null) {
        setSelectedLocationId(firstLoc.location_id);
        setFlyTarget({ lat: firstLoc.latitude, lng: firstLoc.longitude, zoom: 5.5, ts: Date.now() });
      }
      const obj = dataset.objects.find((o) => o.object_id === objectId);
      analytics.trackEvent('object_viewed', {
        object_id: objectId,
        title: obj?.title ?? objectId,
        source: 'story',
      });
    },
    [dataset.objects, enrichedAll],
  );

  const handleShareFilteredView = useCallback(() => {
    const shareUrl = buildShareableFilterUrl(filters);
    window.history.replaceState({}, '', shareUrl);
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(shareUrl);
    }
    showToast('Shareable filtered URL copied to clipboard');
  }, [filters, showToast]);

  const handleQuickExportGeoJson = () => {
    downloadGeoJson(dataset);
    analytics.trackEvent('data_exported', { format: 'geojson', location_count: dataset.locations.length });
    showToast('GeoJSON exported (ready for QGIS, Felt & ArcGIS)');
  };

  // Workspace mutation handlers
  const handleApplyImport = (
    objects: ObjectRecord[],
    locations: LocationRecord[],
    mode: 'merge' | 'replace',
  ) => {
    let nextObjects: ObjectRecord[];
    let nextLocations: LocationRecord[];

    if (mode === 'replace') {
      nextObjects = objects;
      nextLocations = locations;
    } else {
      const objMap = new Map(dataset.objects.map((o) => [o.object_id, o]));
      objects.forEach((o) => objMap.set(o.object_id, o));
      nextObjects = Array.from(objMap.values());

      const locMap = new Map(dataset.locations.map((l) => [l.location_id, l]));
      locations.forEach((l) => locMap.set(l.location_id, l));
      nextLocations = Array.from(locMap.values());
    }

    const nextDataset: DatasetState = {
      ...dataset,
      objects: nextObjects,
      locations: nextLocations,
    };
    persistDataset(nextDataset);
    setFilters(createDefaultFilters(nextDataset));
    showToast(`Imported ${objects.length} objects and ${locations.length} locations (${mode})`);
  };

  const handleSaveObject = (obj: ObjectRecord) => {
    const exists = dataset.objects.some((o) => o.object_id === obj.object_id);
    const objects = exists
      ? dataset.objects.map((o) => (o.object_id === obj.object_id ? obj : o))
      : [...dataset.objects, obj];
    persistDataset({ ...dataset, objects });
    showToast(`Saved object ${obj.object_id}`);
  };

  const handleDeleteObject = (objectId: string) => {
    persistDataset({
      ...dataset,
      objects: dataset.objects.filter((o) => o.object_id !== objectId),
      locations: dataset.locations.filter((l) => l.object_id !== objectId),
    });
    if (selectedObjectId === objectId) setSelectedObjectId(null);
    showToast(`Deleted object ${objectId}`);
  };

  const handleSaveLocation = (loc: LocationRecord) => {
    const exists = dataset.locations.some((l) => l.location_id === loc.location_id);
    const locations = exists
      ? dataset.locations.map((l) => (l.location_id === loc.location_id ? loc : l))
      : [...dataset.locations, loc];
    persistDataset({ ...dataset, locations });
    showToast(`Saved geo-point ${loc.place_name}`);
  };

  const handleDeleteLocation = (locationId: string) => {
    persistDataset({
      ...dataset,
      locations: dataset.locations.filter((l) => l.location_id !== locationId),
    });
    showToast(`Deleted location ${locationId}`);
  };

  const handleUpdateLocations = (locations: LocationRecord[]) => {
    persistDataset({ ...dataset, locations });
    showToast('Geocoded coordinates saved');
  };

  const handleAddAnnotation = (ann: AnnotationRecord) => {
    persistDataset({ ...dataset, annotations: [ann, ...dataset.annotations] });
    showToast('Research note added');
  };

  const handleDeleteAnnotation = (id: string) => {
    persistDataset({
      ...dataset,
      annotations: dataset.annotations.filter((a) => a.annotation_id !== id),
    });
  };

  const handleUpdateStories = (stories: StoryRecord[]) => {
    persistDataset({ ...dataset, stories });
  };

  const handleResetSample = () => {
    void dataRepository.reset().then((sample) => {
      setDataset(sample);
      setFilters(createDefaultFilters(sample));
      setSelectedObjectId(null);
      setSelectedLocationId(null);
      showToast('Restored curated sample dataset');
    });
  };

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand-lockup">
          <div className="brand-emblem" aria-hidden="true">
            <Compass size={19} />
          </div>
          <div className="brand-text">
            <h1 className="brand-title">Digital Object Biography</h1>
            <span className="brand-subtitle">GeoMapping Research &amp; Exhibition Platform</span>
          </div>
        </div>

        <nav className="mode-nav" aria-label="Application Modes">
          <button
            id="nav-explore-btn"
            type="button"
            className={`mode-nav-btn${viewMode === 'explore' ? ' active' : ''}`}
            onClick={() => setViewMode('explore')}
          >
            <MapIcon size={15} />
            <span>Explore Map</span>
          </button>
          <button
            id="nav-stories-btn"
            type="button"
            className={`mode-nav-btn${viewMode === 'stories' ? ' active' : ''}`}
            onClick={() => setViewMode('stories')}
          >
            <BookOpen size={15} />
            <span>Exhibition Stories</span>
          </button>
          <button
            id="nav-workspace-btn"
            type="button"
            className={`mode-nav-btn${viewMode === 'workspace' ? ' active' : ''}`}
            onClick={() => {
              setWorkspaceInitialTab('editor');
              setViewMode('workspace');
            }}
          >
            <SlidersHorizontal size={15} />
            <span>Research Workspace</span>
          </button>
        </nav>

        <div className="header-actions">
          <button
            id="header-export-geojson-btn"
            type="button"
            className="btn btn-sm"
            onClick={handleQuickExportGeoJson}
            title="Export GeoJSON for QGIS, Felt, or ArcGIS"
          >
            <Download size={14} />
            <span>GeoJSON</span>
          </button>
          <button
            id="header-ga4-btn"
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={() => {
              setWorkspaceInitialTab('export');
              setViewMode('workspace');
            }}
            title="Analytics & Publishing Settings"
          >
            <Globe size={14} />
            <span>GA4 &amp; Publish</span>
          </button>
        </div>
      </header>

      {viewMode === 'explore' && (
        <main className="explore-layout">
          <QuickFilterRibbon
            filters={filters}
            facets={facets}
            filteredLocationCount={filteredLocations.length}
            filteredObjectCount={filteredObjectCount}
            totalLocationCount={totalGeocodedCount}
            sidebarOpen={sidebarOpen}
            onToggleSidebar={() => setSidebarOpen((o) => !o)}
            onUpdateFilters={handleUpdateFilters}
            onResetFilters={handleResetFilters}
            onShareLink={handleShareFilteredView}
          />

          <div className="explore-body">
            <FilterSidebar
              open={sidebarOpen}
              filters={filters}
              facets={facets}
              onClose={() => setSidebarOpen(false)}
              onUpdateFilters={handleUpdateFilters}
              onResetFilters={handleResetFilters}
            />

            <div style={{ flex: 1, position: 'relative', minWidth: 0, height: '100%' }}>
              <MapCanvas
                locations={filteredLocations}
                annotations={dataset.annotations}
                showRoutes={filters.showRoutes}
                showAnnotations={filters.showAnnotations}
                colorBy={filters.colorBy}
                selectedObjectId={selectedObjectId}
                selectedLocationId={selectedLocationId}
                drawerOpen={drawerOpen}
                flyTarget={flyTarget}
                onSelectLocation={handleSelectLocation}
                onOpenFullBiography={handleOpenFullBiography}
              />

              <TimelineDock
                minBound={yearMinBound}
                maxBound={yearMaxBound}
                yearMin={filters.yearMin}
                yearMax={filters.yearMax}
                drawerOpen={drawerOpen}
                onChange={(yearMin, yearMax) =>
                  handleUpdateFilters({ yearMin, yearMax }, 'timeline_range', `${yearMin}:${yearMax}`)
                }
              />

              <ObjectDetailDrawer
                object={drawerOpen ? selectedObject : null}
                objectLocations={selectedObjectLocations}
                annotations={dataset.annotations}
                activeLocationId={selectedLocationId}
                onSelectStop={handleSelectLocation}
                onClose={() => {
                  setDrawerOpen(false);
                  setSelectedObjectId(null);
                  setSelectedLocationId(null);
                }}
              />
            </div>
          </div>
        </main>
      )}

      {viewMode === 'stories' && (
        <StoriesView
          stories={dataset.stories}
          enrichedLocations={enrichedAll}
          onChapterViewed={(storyId, chapterIndex, heading) =>
            analytics.trackEvent('story_chapter_viewed', {
              story_id: storyId,
              chapter_index: chapterIndex,
              heading,
            })
          }
          onInspectObject={handleInspectObjectFromStory}
        />
      )}

      {viewMode === 'workspace' && (
        <WorkspaceView
          key={workspaceInitialTab}
          dataset={dataset}
          initialTab={workspaceInitialTab}
          onApplyImport={handleApplyImport}
          onUpdateLocations={handleUpdateLocations}
          onSaveObject={handleSaveObject}
          onDeleteObject={handleDeleteObject}
          onSaveLocation={handleSaveLocation}
          onDeleteLocation={handleDeleteLocation}
          onAddAnnotation={handleAddAnnotation}
          onDeleteAnnotation={handleDeleteAnnotation}
          onUpdateStories={handleUpdateStories}
          onResetSample={handleResetSample}
          onExported={(format) => {
            analytics.trackEvent('data_exported', {
              format,
              object_count: dataset.objects.length,
              location_count: dataset.locations.length,
            });
            showToast(`Exported dataset as ${format.toUpperCase()}`);
          }}
        />
      )}

      <ConsentBanner />

      {toast && (
        <div className="toast-banner" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
