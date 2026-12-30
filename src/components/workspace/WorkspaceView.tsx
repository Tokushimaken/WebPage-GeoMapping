import { useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Compass,
  Edit3,
  MessageSquare,
  Upload,
} from 'lucide-react';
import type {
  AnnotationRecord,
  DatasetState,
  LocationRecord,
  ObjectRecord,
  StoryRecord,
} from '../../types/models';
import { AnnotationsPanel, StoryBuilderPanel } from './AnnotationsStoryPanel';
import { ExportAnalyticsPanel } from './ExportAnalyticsPanel';
import { GeocodingPanel } from './GeocodingPanel';
import { ImportPanel } from './ImportPanel';
import { ObjectLocationEditor } from './ObjectLocationEditor';

export type WorkspaceTab =
  | 'editor'
  | 'import'
  | 'geocoding'
  | 'annotations'
  | 'stories'
  | 'export';

interface WorkspaceViewProps {
  dataset: DatasetState;
  initialTab?: WorkspaceTab;
  onApplyImport: (
    objects: ObjectRecord[],
    locations: LocationRecord[],
    mode: 'merge' | 'replace',
  ) => void;
  onUpdateLocations: (locations: LocationRecord[]) => void;
  onSaveObject: (obj: ObjectRecord) => void;
  onDeleteObject: (objectId: string) => void;
  onSaveLocation: (loc: LocationRecord) => void;
  onDeleteLocation: (locationId: string) => void;
  onAddAnnotation: (ann: AnnotationRecord) => void;
  onDeleteAnnotation: (id: string) => void;
  onUpdateStories: (stories: StoryRecord[]) => void;
  onResetSample: () => void;
  onExported: (format: string) => void;
}

export function WorkspaceView({
  dataset,
  initialTab = 'editor',
  onApplyImport,
  onUpdateLocations,
  onSaveObject,
  onDeleteObject,
  onSaveLocation,
  onDeleteLocation,
  onAddAnnotation,
  onDeleteAnnotation,
  onUpdateStories,
  onResetSample,
  onExported,
}: WorkspaceViewProps) {
  const [tab, setTab] = useState<WorkspaceTab>(initialTab);

  const missingCoordsCount = dataset.locations.filter(
    (l) => l.latitude === null || l.longitude === null,
  ).length;

  return (
    <div className="workspace-shell">
      <nav className="workspace-nav" aria-label="Research Workspace sections">
        <div className="workspace-nav-title">No-Code Workspace</div>

        <button
          id="ws-tab-editor"
          type="button"
          className={`workspace-tab-btn${tab === 'editor' ? ' active' : ''}`}
          onClick={() => setTab('editor')}
        >
          <Edit3 size={15} />
          <span>Objects & Geo-Points</span>
        </button>

        <button
          id="ws-tab-import"
          type="button"
          className={`workspace-tab-btn${tab === 'import' ? ' active' : ''}`}
          onClick={() => setTab('import')}
        >
          <Upload size={15} />
          <span>Data Import & CSV</span>
        </button>

        <button
          id="ws-tab-geocoding"
          type="button"
          className={`workspace-tab-btn${tab === 'geocoding' ? ' active' : ''}`}
          onClick={() => setTab('geocoding')}
        >
          <Compass size={15} />
          <span>
            Geocoding Assistant
            {missingCoordsCount > 0 ? ` (${missingCoordsCount})` : ''}
          </span>
        </button>

        <button
          id="ws-tab-annotations"
          type="button"
          className={`workspace-tab-btn${tab === 'annotations' ? ' active' : ''}`}
          onClick={() => setTab('annotations')}
        >
          <MessageSquare size={15} />
          <span>Research Notes ({dataset.annotations.length})</span>
        </button>

        <button
          id="ws-tab-stories"
          type="button"
          className={`workspace-tab-btn${tab === 'stories' ? ' active' : ''}`}
          onClick={() => setTab('stories')}
        >
          <BookOpen size={15} />
          <span>Story Builder ({dataset.stories.length})</span>
        </button>

        <button
          id="ws-tab-export"
          type="button"
          className={`workspace-tab-btn${tab === 'export' ? ' active' : ''}`}
          onClick={() => setTab('export')}
        >
          <BarChart3 size={15} />
          <span>Export, Publish & GA4</span>
        </button>
      </nav>

      <main className="workspace-main">
        {tab === 'editor' && (
          <ObjectLocationEditor
            dataset={dataset}
            onSaveObject={onSaveObject}
            onDeleteObject={onDeleteObject}
            onSaveLocation={onSaveLocation}
            onDeleteLocation={onDeleteLocation}
          />
        )}
        {tab === 'import' && <ImportPanel onApplyImport={onApplyImport} />}
        {tab === 'geocoding' && (
          <GeocodingPanel
            locations={dataset.locations}
            onUpdateLocations={onUpdateLocations}
          />
        )}
        {tab === 'annotations' && (
          <AnnotationsPanel
            dataset={dataset}
            onAddAnnotation={onAddAnnotation}
            onDeleteAnnotation={onDeleteAnnotation}
          />
        )}
        {tab === 'stories' && (
          <StoryBuilderPanel dataset={dataset} onUpdateStories={onUpdateStories} />
        )}
        {tab === 'export' && (
          <ExportAnalyticsPanel
            dataset={dataset}
            onResetSample={onResetSample}
            onExported={onExported}
          />
        )}
      </main>
    </div>
  );
}
