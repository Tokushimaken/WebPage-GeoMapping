import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Compass,
  Download,
  Map as MapIcon,
  SlidersHorizontal,
  UserCircle2,
} from 'lucide-react';
import { AccountModal } from './components/auth/AccountModal';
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
import { authService } from './services/authService';
import { dataRepository } from './services/dataRepository';
import { downloadGeoJson } from './services/importExport';
import {
  getRolePermissions,
  ROLE_META,
  type UserAccount,
} from './types/auth';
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
import { isVisibleForRole } from './utils/media';

export function App() {
  const [dataset, setDataset] = useState<DatasetState>(() => structuredClone(SAMPLE_DATASET));
  const [currentUser, setCurrentUser] = useState<UserAccount>(() => authService.getCurrentUser());
  const [accounts, setAccounts] = useState<UserAccount[]>(() => authService.getAccounts());
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [accountPrompt, setAccountPrompt] = useState<string | null>(null);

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

  const permissions = useMemo(() => getRolePermissions(currentUser.role), [currentUser.role]);
  const roleMeta = ROLE_META[currentUser.role];

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3000);
  }, []);

  // Role-filtered view of objects, locations, annotations, and stories
  const roleDataset: DatasetState = useMemo(() => {
    const visibleObjects = dataset.objects.filter((o) =>
      isVisibleForRole(o.visible_roles, currentUser.role),
    );
    const visibleObjIds = new Set(visibleObjects.map((o) => o.object_id));
    const visibleLocations = dataset.locations.filter((l) => visibleObjIds.has(l.object_id));
    const visibleStories = dataset.stories.filter((s) =>
      isVisibleForRole(s.visible_roles, currentUser.role),
    );
    const visibleAnnotations = permissions.canViewAnnotations
      ? dataset.annotations.filter((a) => !a.object_id || visibleObjIds.has(a.object_id))
      : [];

    return {
      ...dataset,
      objects: visibleObjects,
      locations: visibleLocations,
      stories: visibleStories,
      annotations: visibleAnnotations,
    };
  }, [dataset, currentUser.role, permissions.canViewAnnotations]);

  // Clear selected object if switching to a role that cannot view it
  useEffect(() => {
    if (
      selectedObjectId &&
      !roleDataset.objects.some((o) => o.object_id === selectedObjectId)
    ) {
      setSelectedObjectId(null);
      setSelectedLocationId(null);
      setDrawerOpen(false);
    }
  }, [roleDataset.objects, selectedObjectId]);

  // Subscribe to AuthService account/session changes
  useEffect(() => {
    return authService.subscribe(() => {
      const nextUser = authService.getCurrentUser();
      setCurrentUser(nextUser);
      setAccounts([...authService.getAccounts()]);

      const nextPerms = getRolePermissions(nextUser.role);
      if (!nextPerms.canAccessWorkspace) {
        setViewMode((prev) => (prev === 'workspace' ? 'explore' : prev));
      }
      if (!nextPerms.canViewAnnotations) {
        setFilters((prev) => (prev.showAnnotations ? { ...prev, showAnnotations: false } : prev));
      }
    });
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

  const enrichedVisible = useMemo(() => enrichLocations(roleDataset), [roleDataset]);
  const facets = useMemo(() => extractFacets(enrichedVisible), [enrichedVisible]);
  const [yearMinBound, yearMaxBound] = useMemo(() => getYearBounds(roleDataset), [roleDataset]);
  const filteredLocations = useMemo(
    () => filterLocations(enrichedVisible, filters),
    [enrichedVisible, filters],
  );

  const filteredObjectCount = useMemo(
    () => new Set(filteredLocations.map((l) => l.object_id)).size,
    [filteredLocations],
  );

  const totalGeocodedCount = useMemo(
    () => enrichedVisible.filter((l) => l.latitude !== null && l.longitude !== null).length,
    [enrichedVisible],
  );

  const selectedObject = useMemo(
    () => roleDataset.objects.find((o) => o.object_id === selectedObjectId) ?? null,
    [roleDataset.objects, selectedObjectId],
  );

  const selectedObjectLocations = useMemo(
    () => enrichedVisible.filter((l) => l.object_id === selectedObjectId),
    [enrichedVisible, selectedObjectId],
  );

  const openAccountModal = useCallback((prompt?: string) => {
    setAccountPrompt(prompt ?? null);
    setAccountModalOpen(true);
  }, []);

  const handleOpenWorkspace = useCallback(
    (tab: WorkspaceTab = 'editor') => {
      if (!permissions.canAccessWorkspace) {
        openAccountModal(
          'Sign in as Contributor or Admin to open the Research Workspace and edit geo-points.',
        );
        return;
      }
      setWorkspaceInitialTab(tab);
      setViewMode('workspace');
    },
    [permissions.canAccessWorkspace, openAccountModal],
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
    setFilters(createDefaultFilters(roleDataset));
    analytics.trackEvent('filter_applied', { attribute: 'reset', value: 'all' });
  }, [roleDataset]);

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
      const firstLoc = enrichedVisible.find((l) => l.object_id === objectId);
      setViewMode('explore');
      if (!firstLoc) {
        showToast('This object is restricted to Researcher / Admin roles');
        return;
      }
      setSelectedObjectId(objectId);
      setDrawerOpen(true);
      if (firstLoc.latitude !== null && firstLoc.longitude !== null) {
        setSelectedLocationId(firstLoc.location_id);
        setFlyTarget({ lat: firstLoc.latitude, lng: firstLoc.longitude, zoom: 5.5, ts: Date.now() });
      }
      const obj = roleDataset.objects.find((o) => o.object_id === objectId);
      analytics.trackEvent('object_viewed', {
        object_id: objectId,
        title: obj?.title ?? objectId,
        source: 'story',
      });
    },
    [roleDataset.objects, enrichedVisible, showToast],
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
    downloadGeoJson(roleDataset);
    analytics.trackEvent('data_exported', {
      format: 'geojson',
      location_count: roleDataset.locations.length,
    });
    showToast('GeoJSON exported (ready for QGIS, Felt & ArcGIS)');
  };

  // Workspace mutation handlers (enforcing RBAC)
  const handleApplyImport = (
    objects: ObjectRecord[],
    locations: LocationRecord[],
    mode: 'merge' | 'replace',
  ) => {
    if (mode === 'replace' && !permissions.canImportReplace) {
      showToast('Admin role required to replace the entire dataset');
      return;
    }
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
    if (!permissions.canEditObjectsAndLocations) return;
    const exists = dataset.objects.some((o) => o.object_id === obj.object_id);
    const objects = exists
      ? dataset.objects.map((o) => (o.object_id === obj.object_id ? obj : o))
      : [...dataset.objects, obj];
    persistDataset({ ...dataset, objects });
    showToast(`Saved object ${obj.object_id}`);
  };

  const handleDeleteObject = (objectId: string) => {
    if (!permissions.canDeleteObjectsAndLocations) {
      showToast('Admin role required to delete objects');
      return;
    }
    persistDataset({
      ...dataset,
      objects: dataset.objects.filter((o) => o.object_id !== objectId),
      locations: dataset.locations.filter((l) => l.object_id !== objectId),
    });
    if (selectedObjectId === objectId) {
      setSelectedObjectId(null);
      setDrawerOpen(false);
    }
    showToast(`Deleted object ${objectId}`);
  };

  const handleSaveLocation = (loc: LocationRecord) => {
    if (!permissions.canEditObjectsAndLocations) return;
    const exists = dataset.locations.some((l) => l.location_id === loc.location_id);
    const locations = exists
      ? dataset.locations.map((l) => (l.location_id === loc.location_id ? loc : l))
      : [...dataset.locations, loc];
    persistDataset({ ...dataset, locations });
    showToast(`Saved geo-point ${loc.place_name}`);
  };

  const handleDeleteLocation = (locationId: string) => {
    if (!permissions.canDeleteObjectsAndLocations) {
      showToast('Admin role required to delete locations');
      return;
    }
    persistDataset({
      ...dataset,
      locations: dataset.locations.filter((l) => l.location_id !== locationId),
    });
    showToast(`Deleted location ${locationId}`);
  };

  const handleUpdateLocations = (locations: LocationRecord[]) => {
    if (!permissions.canRunGeocoding) return;
    const updatedMap = new Map(locations.map((l) => [l.location_id, l]));
    const merged = dataset.locations.map((l) => updatedMap.get(l.location_id) ?? l);
    persistDataset({ ...dataset, locations: merged });
    showToast('Geocoded coordinates saved');
  };

  const handleAddAnnotation = (ann: AnnotationRecord) => {
    if (!permissions.canAddAnnotations) return;
    persistDataset({ ...dataset, annotations: [ann, ...dataset.annotations] });
    showToast('Research note added');
  };

  const handleDeleteAnnotation = (id: string) => {
    const target = dataset.annotations.find((a) => a.annotation_id === id);
    if (!permissions.canDeleteAnyAnnotation && target?.author !== currentUser.name) {
      showToast('Admin role required to delete notes by other researchers');
      return;
    }
    persistDataset({
      ...dataset,
      annotations: dataset.annotations.filter((a) => a.annotation_id !== id),
    });
  };

  const handleUpdateStories = (stories: StoryRecord[]) => {
    if (!permissions.canEditStories) return;
    persistDataset({ ...dataset, stories });
  };

  const handleResetSample = () => {
    if (!permissions.canResetDataset) {
      showToast('Admin role required to reset the dataset');
      return;
    }
    void dataRepository.reset().then((sample) => {
      setDataset(sample);
      setFilters(createDefaultFilters(sample));
      setSelectedObjectId(null);
      setSelectedLocationId(null);
      setDrawerOpen(false);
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
          {permissions.canAccessWorkspace && (
            <button
              id="nav-workspace-btn"
              type="button"
              className={`mode-nav-btn${viewMode === 'workspace' ? ' active' : ''}`}
              onClick={() => handleOpenWorkspace('editor')}
              title="Open No-Code Research Workspace"
            >
              <SlidersHorizontal size={15} />
              <span>Research Workspace</span>
            </button>
          )}
        </nav>

        <div className="header-actions">
          {permissions.canAccessWorkspace && (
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
          )}

          <button
            id="header-account-btn"
            type="button"
            className="btn btn-sm header-account-btn"
            onClick={() => openAccountModal()}
            title="Switch user account or role (Viewer / Contributor / Admin)"
          >
            <UserCircle2 size={15} />
            <span className="header-account-name">
              {currentUser.name.replace(/^(Dr\.|Prof\.|Mag\.)\s+/i, '').split(' ')[0]}
            </span>
            <span
              className="pill"
              style={{ background: roleMeta.badgeBg, color: roleMeta.color }}
            >
              {roleMeta.shortLabel}
            </span>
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
              canViewAnnotations={permissions.canViewAnnotations}
              onClose={() => setSidebarOpen(false)}
              onUpdateFilters={handleUpdateFilters}
              onResetFilters={handleResetFilters}
            />

            <div style={{ flex: 1, position: 'relative', minWidth: 0, height: '100%' }}>
              <MapCanvas
                locations={filteredLocations}
                annotations={roleDataset.annotations}
                showRoutes={filters.showRoutes}
                showAnnotations={permissions.canViewAnnotations && filters.showAnnotations}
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
                annotations={roleDataset.annotations}
                activeLocationId={selectedLocationId}
                showVisibilityBadge={permissions.canAccessWorkspace}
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
          stories={roleDataset.stories}
          enrichedLocations={enrichedVisible}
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

      {viewMode === 'workspace' && permissions.canAccessWorkspace && (
        <WorkspaceView
          key={`${workspaceInitialTab}-${currentUser.role}`}
          dataset={roleDataset}
          currentUser={currentUser}
          accounts={accounts}
          permissions={permissions}
          initialTab={workspaceInitialTab}
          onNotify={showToast}
          onOpenAccountModal={openAccountModal}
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
              object_count: roleDataset.objects.length,
              location_count: roleDataset.locations.length,
            });
            showToast(`Exported dataset as ${format.toUpperCase()}`);
          }}
        />
      )}

      <AccountModal
        open={accountModalOpen}
        currentUser={currentUser}
        accounts={accounts}
        promptMessage={accountPrompt}
        onClose={() => {
          setAccountModalOpen(false);
          setAccountPrompt(null);
        }}
        onSignedIn={(user) => {
          const meta = ROLE_META[user.role];
          showToast(`Signed in as ${user.name} (${meta.shortLabel})`);
          if (accountPrompt && getRolePermissions(user.role).canAccessWorkspace) {
            setViewMode('workspace');
          }
        }}
      />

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
