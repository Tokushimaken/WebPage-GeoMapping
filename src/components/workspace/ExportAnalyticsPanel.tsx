import { useEffect, useState } from 'react';
import {
  Activity,
  BarChart3,
  CheckCircle2,
  Database,
  Download,
  FileJson,
  FileSpreadsheet,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import { analytics, type ConsentState, type LoggedAnalyticsEvent } from '../../services/analytics';
import {
  downloadCsvUtf8,
  downloadExcelWorkbook,
  downloadGeoJson,
  downloadProjectJson,
} from '../../services/importExport';
import type { DatasetState } from '../../types/models';

interface ExportAnalyticsPanelProps {
  dataset: DatasetState;
  canManagePublishAndAnalytics?: boolean;
  onResetSample: () => void;
  onExported: (format: string) => void;
}

export function ExportAnalyticsPanel({
  dataset,
  canManagePublishAndAnalytics = true,
  onResetSample,
  onExported,
}: ExportAnalyticsPanelProps) {
  const [gaIdInput, setGaIdInput] = useState(analytics.getMeasurementId());
  const [consent, setConsent] = useState<ConsentState>(analytics.getConsent());
  const [events, setEvents] = useState<LoggedAnalyticsEvent[]>(analytics.getEventLog());
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    return analytics.subscribe(() => {
      setConsent(analytics.getConsent());
      setEvents([...analytics.getEventLog()]);
    });
  }, []);

  const handleSaveGaId = () => {
    analytics.setMeasurementId(gaIdInput);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2600);
  };

  return (
    <div className="workspace-container">
      {/* Interoperability & GitHub Pages Publishing Exports */}
      <div className="panel-card">
        <h2>Interoperability Export & GitHub Pages Publishing</h2>
        <p className="panel-subtitle">
          Maintain full data sovereignty with open GIS standards. Export GeoJSON directly into{' '}
          <strong>QGIS</strong>, <strong>Felt</strong>, or <strong>ArcGIS StoryMaps</strong>, or save
          <code> dataset.json </code> into <code>public/data/dataset.json</code> in your GitHub
          repository to publish your updated catalogue to GitHub Pages.
        </p>

        <div className="form-grid-2">
          <button
            type="button"
            className="btn btn-dark"
            style={{ justifyContent: 'flex-start', padding: '12px 16px' }}
            onClick={() => {
              downloadGeoJson(dataset);
              onExported('geojson');
            }}
          >
            <Download size={16} />
            <div style={{ textAlign: 'left' }}>
              <div>Export GeoJSON (QGIS / Felt / ArcGIS)</div>
              <div style={{ fontSize: 11, opacity: 0.75 }}>
                Includes point layers + chronological route LineStrings
              </div>
            </div>
          </button>

          <button
            type="button"
            className="btn"
            style={{ justifyContent: 'flex-start', padding: '12px 16px' }}
            onClick={() => {
              downloadCsvUtf8(dataset);
              onExported('csv_utf8');
            }}
          >
            <FileSpreadsheet size={16} />
            <div style={{ textAlign: 'left' }}>
              <div>Export Master CSV (UTF-8 with BOM)</div>
              <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
                Preserves German umlauts & Korean Hangul in Excel
              </div>
            </div>
          </button>

          <button
            type="button"
            className="btn"
            style={{ justifyContent: 'flex-start', padding: '12px 16px' }}
            onClick={() => {
              downloadExcelWorkbook(dataset);
              onExported('xlsx');
            }}
          >
            <FileSpreadsheet size={16} />
            <div style={{ textAlign: 'left' }}>
              <div>Export Excel Workbook (.xlsx)</div>
              <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
                Two sheets: Locations (1 row/stop) + Objects Catalog
              </div>
            </div>
          </button>

          <button
            type="button"
            className="btn btn-primary"
            style={{ justifyContent: 'flex-start', padding: '12px 16px' }}
            disabled={!canManagePublishAndAnalytics}
            title={
              canManagePublishAndAnalytics
                ? 'Download dataset.json for GitHub Pages'
                : 'Admin role required to export publishing bundle'
            }
            onClick={() => {
              downloadProjectJson(dataset);
              onExported('project_json');
            }}
          >
            <FileJson size={16} />
            <div style={{ textAlign: 'left' }}>
              <div>
                {canManagePublishAndAnalytics
                  ? 'Download dataset.json (For GitHub Pages)'
                  : 'Publish dataset.json (Admin Only)'}
              </div>
              <div style={{ fontSize: 11, opacity: 0.88 }}>
                Commit to public/data/dataset.json to publish live
              </div>
            </div>
          </button>
        </div>

        <div style={{ marginTop: 16, paddingTop: 14, borderTop: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>
            Last updated: <span className="font-mono">{dataset.updated_at.slice(0, 19).replace('T', ' ')}</span>
          </div>
          <button
            type="button"
            className="btn btn-sm"
            disabled={!canManagePublishAndAnalytics}
            title={canManagePublishAndAnalytics ? 'Restore sample dataset' : 'Admin role required'}
            onClick={onResetSample}
          >
            <RotateCcw size={13} />
            <span>{canManagePublishAndAnalytics ? 'Reset to Sample Dataset' : 'Reset (Admin Only)'}</span>
          </button>
        </div>
      </div>

      {/* Google Analytics 4 (GA4) Configuration & Live Custom Events Monitor */}
      <div className="panel-card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
          <BarChart3 size={18} style={{ color: 'var(--accent-primary)' }} />
          <h2 style={{ margin: 0 }}>Google Analytics 4 (GA4) & GDPR Consent</h2>
        </div>
        <p className="panel-subtitle">
          GA4 is wired with GDPR opt-in consent and all 4 custom events activated:{' '}
          <code className="font-mono">filter_applied</code>,{' '}
          <code className="font-mono">object_viewed</code>,{' '}
          <code className="font-mono">story_chapter_viewed</code>, and{' '}
          <code className="font-mono">data_exported</code>. Enter your Measurement ID here or set{' '}
          <code className="font-mono">VITE_GA_MEASUREMENT_ID</code> in GitHub Actions Secrets when ready.
        </p>

        <div className="form-grid-2">
          <div>
            <label htmlFor="ga4-measurement-id-input" className="field-label">
              GA4 Measurement ID {!canManagePublishAndAnalytics && '(Admin Only)'}
            </label>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                id="ga4-measurement-id-input"
                className="input font-mono"
                placeholder="G-XXXXXXXXXX"
                disabled={!canManagePublishAndAnalytics}
                value={gaIdInput}
                onChange={(e) => setGaIdInput(e.target.value)}
              />
              <button
                type="button"
                className="btn btn-dark"
                disabled={!canManagePublishAndAnalytics}
                onClick={handleSaveGaId}
              >
                Save ID
              </button>
            </div>
            {savedNotice && (
              <div style={{ fontSize: 12, color: 'var(--accent-moss)', marginTop: 6, display: 'flex', alignItems: 'center', gap: 4 }}>
                <CheckCircle2 size={13} /> Measurement ID updated
              </div>
            )}
          </div>

          <div>
            <div className="field-label">GDPR Cookie Consent Status</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span className="stat-badge">
                <ShieldCheck size={14} style={{ color: consent === 'granted' ? 'var(--accent-moss)' : 'var(--accent-brass)' }} />
                <span style={{ textTransform: 'capitalize' }}>{consent}</span>
              </span>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => analytics.setConsent('granted')}
              >
                Grant Opt-In
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => analytics.setConsent('denied')}
              >
                Decline
              </button>
            </div>
          </div>
        </div>

        <div style={{ marginTop: 16 }}>
          <div className="field-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Activity size={13} /> Live Custom Event Inspector ({events.length} recorded this session)
          </div>
          {events.length === 0 ? (
            <div style={{ fontSize: 12.5, color: 'var(--ink-muted)', padding: '10px 0' }}>
              Interact with filters, objects, stories, or exports to see custom GA4 events captured here in real time.
            </div>
          ) : (
            <div className="data-table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Time</th>
                    <th>Event Name</th>
                    <th>Parameters</th>
                    <th>GA4 Status</th>
                  </tr>
                </thead>
                <tbody>
                  {events.slice(0, 12).map((ev) => (
                    <tr key={ev.id}>
                      <td className="font-mono" style={{ fontSize: 11.5 }}>
                        {ev.timestamp.slice(11, 19)}
                      </td>
                      <td className="font-mono" style={{ fontWeight: 600 }}>
                        {ev.name}
                      </td>
                      <td className="font-mono" style={{ fontSize: 11.5 }}>
                        {JSON.stringify(ev.params)}
                      </td>
                      <td>
                        <span
                          className="pill"
                          style={{
                            background: ev.dispatchedToGa4
                              ? 'rgba(62, 107, 76, 0.14)'
                              : 'rgba(179, 128, 37, 0.14)',
                            color: ev.dispatchedToGa4 ? 'var(--accent-moss)' : '#7c5613',
                          }}
                        >
                          {ev.dispatchedToGa4 ? 'Sent to GA4' : 'Queued (awaiting ID/opt-in)'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Phase 2 Readiness Note */}
      <div className="panel-card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
          <Database size={17} style={{ color: 'var(--accent-teal)' }} />
          <h3 style={{ margin: 0 }}>Phase 2 Readiness: Multi-User Contribution</h3>
        </div>
        <p style={{ margin: 0, fontSize: 13, color: 'var(--ink-secondary)' }}>
          All data access is encapsulated behind <code>DataRepository</code>. In Phase 1 you maintain
          all geo-points yourself at zero hosting cost on GitHub Pages. When ready for external
          contributors to submit or edit records with authentication and review workflows, connect a
          Supabase (PostgreSQL + PostGIS) or Firebase adapter to <code>DataRepository</code> without
          rewriting the map, filters, or stories.
        </p>
      </div>
    </div>
  );
}
