import { useRef, useState, type DragEvent } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Globe,
  Upload,
} from 'lucide-react';
import {
  downloadCsvTemplate,
  importFromGoogleSheetUrl,
  parseImportedFile,
} from '../../services/importExport';
import type { ImportPreviewResult, LocationRecord, ObjectRecord } from '../../types/models';

interface ImportPanelProps {
  canReplace?: boolean;
  onApplyImport: (
    objects: ObjectRecord[],
    locations: LocationRecord[],
    mode: 'merge' | 'replace',
  ) => void;
}

export function ImportPanel({ canReplace = true, onApplyImport }: ImportPanelProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [sheetUrl, setSheetUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<ImportPreviewResult | null>(null);

  const handleFile = async (file: File) => {
    setError(null);
    setLoading(true);
    try {
      const res = await parseImportedFile(file);
      setPreview(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to parse uploaded file.');
    } finally {
      setLoading(false);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void handleFile(file);
  };

  const handleSheetFetch = async () => {
    if (!sheetUrl.trim()) return;
    setError(null);
    setLoading(true);
    try {
      const res = await importFromGoogleSheetUrl(sheetUrl);
      setPreview(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google Sheets import failed.');
    } finally {
      setLoading(false);
    }
  };

  const errors = preview?.issues.filter((i) => i.level === 'error') ?? [];
  const warnings = preview?.issues.filter((i) => i.level === 'warning') ?? [];

  return (
    <div className="workspace-container">
      <div className="panel-card">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: 12,
            flexWrap: 'wrap',
            marginBottom: 14,
          }}
        >
          <div>
            <h2>Data Import & Templates</h2>
            <p className="panel-subtitle">
              Drag and drop UTF-8 CSV tables, Excel workbooks (.xlsx), GeoJSON exports from QGIS/Felt,
              or full Project JSON backups. Follows the <strong>1 row = 1 location</strong> standard.
            </p>
          </div>
          <button type="button" className="btn btn-sm" onClick={downloadCsvTemplate}>
            <Download size={14} />
            <span>Download UTF-8 CSV Template</span>
          </button>
        </div>

        <div
          id="workspace-file-dropzone"
          className={`dropzone${dragActive ? ' drag-active' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={handleDrop}
          onClick={() => inputRef.current?.click()}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".csv,.xlsx,.xls,.geojson,.json"
            style={{ display: 'none' }}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleFile(f);
              e.target.value = '';
            }}
          />
          <Upload size={28} style={{ color: 'var(--accent-teal)', marginBottom: 8 }} />
          <div style={{ fontWeight: 600, fontSize: 15, marginBottom: 4 }}>
            {loading ? 'Parsing & validating file...' : 'Drop CSV (UTF-8), Excel (.xlsx), GeoJSON, or JSON here'}
          </div>
          <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>
            Supports Umlauts (ä, ö, ü), Korean Hangul (한국어), CJK, Arabic, and automatic detection of custom filter columns
          </div>
        </div>

        {/* Google Sheets Direct Import */}
        <div style={{ marginTop: 18, paddingTop: 16, borderTop: '1px solid var(--border-subtle)' }}>
          <label htmlFor="google-sheet-url-input" className="field-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Globe size={13} /> Import from Published Google Sheet (CSV / Share URL)
          </label>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              id="google-sheet-url-input"
              type="url"
              className="input"
              placeholder="https://docs.google.com/spreadsheets/d/.../edit"
              value={sheetUrl}
              onChange={(e) => setSheetUrl(e.target.value)}
            />
            <button
              type="button"
              className="btn btn-dark"
              disabled={loading || !sheetUrl.trim()}
              onClick={() => void handleSheetFetch()}
            >
              <FileSpreadsheet size={14} />
              <span>Fetch Sheet</span>
            </button>
          </div>
        </div>

        {error && (
          <div className="notice-box notice-error" style={{ marginTop: 14 }}>
            <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
            <div>{error}</div>
          </div>
        )}
      </div>

      {/* Validation Preview */}
      {preview && (
        <div className="panel-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <div>
              <h3>Import Validation Preview</h3>
              <div style={{ fontSize: 13, color: 'var(--ink-secondary)' }}>
                Detected <strong>{preview.objects.length}</strong> unique objects and{' '}
                <strong>{preview.locations.length}</strong> location rows ({preview.sourceFormat}).
                {preview.hasUtf8SpecialChars && (
                  <span style={{ color: 'var(--accent-teal)', marginLeft: 8, fontWeight: 600 }}>
                    UTF-8 international characters verified
                  </span>
                )}
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  onApplyImport(preview.objects, preview.locations, 'merge');
                  setPreview(null);
                }}
              >
                Merge with Current Dataset
              </button>
              <button
                type="button"
                className="btn btn-sm btn-primary"
                disabled={!canReplace}
                title={canReplace ? 'Replace entire dataset' : 'Admin role required to replace the entire dataset'}
                onClick={() => {
                  onApplyImport(preview.objects, preview.locations, 'replace');
                  setPreview(null);
                }}
              >
                {canReplace ? 'Replace Entire Dataset' : 'Replace (Admin Only)'}
              </button>
            </div>
          </div>

          {errors.length === 0 && warnings.length === 0 && (
            <div className="notice-box notice-info" style={{ marginTop: 12 }}>
              <CheckCircle2 size={16} style={{ flexShrink: 0, marginTop: 2 }} />
              <div>All rows passed validation with unique IDs, valid ISO dates, and coordinates.</div>
            </div>
          )}

          {(errors.length > 0 || warnings.length > 0) && (
            <div className="notice-box notice-warn" style={{ marginTop: 12, flexDirection: 'column' }}>
              <strong>
                Validation notes ({errors.length} errors, {warnings.length} warnings):
              </strong>
              <ul style={{ margin: '4px 0 0', paddingLeft: 18, fontSize: 12.5 }}>
                {preview.issues.slice(0, 8).map((iss, i) => (
                  <li key={i}>
                    Row {iss.row} [{iss.level}]: {iss.message}
                  </li>
                ))}
                {preview.issues.length > 8 && (
                  <li>…and {preview.issues.length - 8} more notices.</li>
                )}
              </ul>
            </div>
          )}

          <div className="data-table-wrap" style={{ marginTop: 14 }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Object ID</th>
                  <th>Title</th>
                  <th>Material</th>
                  <th>Year</th>
                  <th>Custom Filter Fields</th>
                </tr>
              </thead>
              <tbody>
                {preview.objects.slice(0, 8).map((obj) => (
                  <tr key={obj.object_id}>
                    <td className="font-mono">{obj.object_id}</td>
                    <td>
                      <strong>{obj.title}</strong>
                      {obj.title_original && (
                        <div style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                          {obj.title_original}
                        </div>
                      )}
                    </td>
                    <td>{obj.material}</td>
                    <td>{obj.creation_year_display}</td>
                    <td>{Object.keys(obj.custom_attributes).join(', ') || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
