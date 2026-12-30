import { useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Compass,
  Edit3,
  Lock,
  MessageSquare,
  Shield,
  Upload,
} from 'lucide-react';
import {
  ROLE_META,
  type RolePermissions,
  type UserAccount,
} from '../../types/auth';
import type {
  AnnotationRecord,
  DatasetState,
  LocationRecord,
  ObjectRecord,
  StoryRecord,
} from '../../types/models';
import { AccountsPanel } from './AccountsPanel';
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
  | 'export'
  | 'accounts';

interface WorkspaceViewProps {
  dataset: DatasetState;
  currentUser: UserAccount;
  accounts: UserAccount[];
  permissions: RolePermissions;
  initialTab?: WorkspaceTab;
  onNotify: (msg: string) => void;
  onOpenAccountModal: (prompt?: string) => void;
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
  currentUser,
  accounts,
  permissions,
  initialTab = 'editor',
  onNotify,
  onOpenAccountModal,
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
  const safeInitialTab: WorkspaceTab =
    (initialTab === 'stories' && !permissions.canEditStories) ||
    (initialTab === 'accounts' && !permissions.canManageAccounts)
      ? 'editor'
      : initialTab;

  const [tab, setTab] = useState<WorkspaceTab>(safeInitialTab);

  const missingCoordsCount = dataset.locations.filter(
    (l) => l.latitude === null || l.longitude === null,
  ).length;

  const roleMeta = ROLE_META[currentUser.role];

  return (
    <div className="workspace-shell">
      <nav className="workspace-nav" aria-label="Research Workspace sections">
        <div className="workspace-user-card">
          <div style={{ fontWeight: 600, fontSize: 13, color: 'var(--ink-primary)' }}>
            {currentUser.name}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 }}>
            <span className="pill" style={{ background: roleMeta.badgeBg, color: roleMeta.color }}>
              {roleMeta.shortLabel}
            </span>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ padding: '2px 6px', fontSize: 11.5 }}
              onClick={() => onOpenAccountModal()}
            >
              Switch
            </button>
          </div>
        </div>

        <div className="workspace-nav-title">No-Code Workspace</div>

        <button
          id="ws-tab-editor"
          type="button"
          className={`workspace-tab-btn${tab === 'editor' ? ' active' : ''}`}
          onClick={() => setTab('editor')}
        >
          <Edit3 size={15} />
          <span>Objects &amp; Geo-Points</span>
        </button>

        <button
          id="ws-tab-import"
          type="button"
          className={`workspace-tab-btn${tab === 'import' ? ' active' : ''}`}
          onClick={() => setTab('import')}
        >
          <Upload size={15} />
          <span>Data Import &amp; CSV</span>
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
          onClick={() => {
            if (!permissions.canEditStories) {
              onOpenAccountModal('Admin role is required to edit Exhibition Stories.');
              return;
            }
            setTab('stories');
          }}
        >
          {permissions.canEditStories ? <BookOpen size={15} /> : <Lock size={14} />}
          <span>Story Builder ({dataset.stories.length})</span>
        </button>

        <button
          id="ws-tab-export"
          type="button"
          className={`workspace-tab-btn${tab === 'export' ? ' active' : ''}`}
          onClick={() => setTab('export')}
        >
          <BarChart3 size={15} />
          <span>Export, Publish &amp; GA4</span>
        </button>

        <div className="workspace-nav-title" style={{ marginTop: 10 }}>
          Administration
        </div>

        <button
          id="ws-tab-accounts"
          type="button"
          className={`workspace-tab-btn${tab === 'accounts' ? ' active' : ''}`}
          onClick={() => {
            if (!permissions.canManageAccounts) {
              onOpenAccountModal('Admin role is required to manage User Accounts & Roles.');
              return;
            }
            setTab('accounts');
          }}
        >
          {permissions.canManageAccounts ? <Shield size={15} /> : <Lock size={14} />}
          <span>Accounts &amp; Roles ({accounts.length})</span>
        </button>
      </nav>

      <main className="workspace-main">
        {tab === 'editor' && (
          <ObjectLocationEditor
            dataset={dataset}
            canDelete={permissions.canDeleteObjectsAndLocations}
            onSaveObject={onSaveObject}
            onDeleteObject={onDeleteObject}
            onSaveLocation={onSaveLocation}
            onDeleteLocation={onDeleteLocation}
          />
        )}
        {tab === 'import' && (
          <ImportPanel canReplace={permissions.canImportReplace} onApplyImport={onApplyImport} />
        )}
        {tab === 'geocoding' && (
          <GeocodingPanel
            locations={dataset.locations}
            onUpdateLocations={onUpdateLocations}
          />
        )}
        {tab === 'annotations' && (
          <AnnotationsPanel
            dataset={dataset}
            currentUserName={currentUser.name}
            canDeleteAnyAnnotation={permissions.canDeleteAnyAnnotation}
            onAddAnnotation={onAddAnnotation}
            onDeleteAnnotation={onDeleteAnnotation}
          />
        )}
        {tab === 'stories' && permissions.canEditStories && (
          <StoryBuilderPanel dataset={dataset} onUpdateStories={onUpdateStories} />
        )}
        {tab === 'export' && (
          <ExportAnalyticsPanel
            dataset={dataset}
            canManagePublishAndAnalytics={permissions.canManageAnalyticsAndPublish}
            onResetSample={onResetSample}
            onExported={onExported}
          />
        )}
        {tab === 'accounts' && permissions.canManageAccounts && (
          <AccountsPanel
            currentUser={currentUser}
            accounts={accounts}
            onNotify={onNotify}
          />
        )}
      </main>
    </div>
  );
}
