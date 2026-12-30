import { useState } from 'react';
import { Compass, MapPin, Plus, Save, Trash2 } from 'lucide-react';
import { geocodeAddress } from '../../services/geocoding';
import {
  LOCATION_TYPE_META,
  type CoordinatePrecision,
  type DatasetState,
  type LocationRecord,
  type LocationType,
  type ObjectRecord,
} from '../../types/models';
import { enrichLocations } from '../../utils/geo';
import { MapCanvas } from '../map/MapCanvas';

interface ObjectLocationEditorProps {
  dataset: DatasetState;
  canDelete?: boolean;
  onSaveObject: (obj: ObjectRecord) => void;
  onDeleteObject: (objectId: string) => void;
  onSaveLocation: (loc: LocationRecord) => void;
  onDeleteLocation: (locationId: string) => void;
}

function emptyObject(nextIdx: number): ObjectRecord {
  return {
    object_id: `DOB-${String(nextIdx).padStart(4, '0')}`,
    title: '',
    title_original: '',
    creation_year_display: '',
    creation_year_num: 1850,
    material: '',
    creator_or_culture: '',
    current_owner: '',
    description: '',
    image_url: '',
    image_attribution: '',
    pdf_url: '',
    audio_url: '',
    video_url: '',
    custom_attributes: {},
  };
}

function emptyLocation(objectId: string, nextSeq: number, nextIdx: number): LocationRecord {
  return {
    location_id: `LOC-${String(nextIdx).padStart(4, '0')}`,
    object_id: objectId,
    sequence_order: nextSeq,
    location_type: 'exhibition',
    place_name: '',
    address: '',
    latitude: 48.2082,
    longitude: 16.3738,
    coord_precision: 'exact',
    date_start: '',
    date_end: '',
    is_permanent: false,
    related_person: '',
    related_market: '',
    notes: '',
  };
}

export function ObjectLocationEditor({
  dataset,
  canDelete = true,
  onSaveObject,
  onDeleteObject,
  onSaveLocation,
  onDeleteLocation,
}: ObjectLocationEditorProps) {
  const [subMode, setSubMode] = useState<'objects' | 'locations'>('locations');
  const [editingObj, setEditingObj] = useState<ObjectRecord>(() =>
    dataset.objects[0] ? structuredClone(dataset.objects[0]) : emptyObject(1),
  );
  const [newAttrKey, setNewAttrKey] = useState('');
  const [newAttrVal, setNewAttrVal] = useState('');

  const [editingLoc, setEditingLoc] = useState<LocationRecord>(() =>
    dataset.locations[0]
      ? structuredClone(dataset.locations[0])
      : emptyLocation(dataset.objects[0]?.object_id ?? 'DOB-0001', 1, 1),
  );
  const [geocodingOne, setGeocodingOne] = useState(false);

  const enrichedAll = enrichLocations(dataset);

  const handleGeocodeSingle = async () => {
    const q = editingLoc.address || editingLoc.place_name;
    if (!q.trim()) return;
    setGeocodingOne(true);
    const hit = await geocodeAddress(q);
    if (hit) {
      setEditingLoc((prev) => ({
        ...prev,
        latitude: Number(hit.latitude.toFixed(5)),
        longitude: Number(hit.longitude.toFixed(5)),
        coord_precision: hit.precision,
      }));
    }
    setGeocodingOne(false);
  };

  return (
    <div className="workspace-container">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 10 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 22 }}>Visual No-Code Objects & Geo-Points Editor</h2>
          <div style={{ fontSize: 13, color: 'var(--ink-secondary)' }}>
            Maintain objects, provenance stops (1 row = 1 location), custom filter attributes, and pin coordinates directly in the browser.
          </div>
        </div>
        <div className="mode-nav">
          <button
            type="button"
            className={`mode-nav-btn${subMode === 'locations' ? ' active' : ''}`}
            onClick={() => setSubMode('locations')}
          >
            <MapPin size={14} />
            <span>Locations ({dataset.locations.length})</span>
          </button>
          <button
            type="button"
            className={`mode-nav-btn${subMode === 'objects' ? ' active' : ''}`}
            onClick={() => setSubMode('objects')}
          >
            <span>Objects ({dataset.objects.length})</span>
          </button>
        </div>
      </div>

      {subMode === 'locations' ? (
        <>
          <div className="panel-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3>Edit / Create Geo-Point (Location Station)</h3>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  const defaultObjId = dataset.objects[0]?.object_id ?? 'DOB-0001';
                  const seq = dataset.locations.filter((l) => l.object_id === defaultObjId).length + 1;
                  setEditingLoc(emptyLocation(defaultObjId, seq, dataset.locations.length + 1));
                }}
              >
                <Plus size={13} />
                <span>New Geo-Point</span>
              </button>
            </div>

            <div className="form-grid-3">
              <div>
                <label className="field-label">Location ID</label>
                <input
                  className="input font-mono"
                  value={editingLoc.location_id}
                  onChange={(e) => setEditingLoc({ ...editingLoc, location_id: e.target.value })}
                />
              </div>
              <div>
                <label className="field-label">Linked Object</label>
                <select
                  className="select"
                  value={editingLoc.object_id}
                  onChange={(e) => setEditingLoc({ ...editingLoc, object_id: e.target.value })}
                >
                  {dataset.objects.map((o) => (
                    <option key={o.object_id} value={o.object_id}>
                      {o.object_id} — {o.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="field-label">Route Sequence Order</label>
                <input
                  type="number"
                  min={1}
                  className="input font-mono"
                  value={editingLoc.sequence_order}
                  onChange={(e) =>
                    setEditingLoc({ ...editingLoc, sequence_order: Number(e.target.value) || 1 })
                  }
                />
              </div>
            </div>

            <div className="form-grid-2" style={{ marginTop: 12 }}>
              <div>
                <label className="field-label">Place / Institution Name</label>
                <input
                  className="input"
                  placeholder="e.g. Weltmuseum Wien"
                  value={editingLoc.place_name}
                  onChange={(e) => setEditingLoc({ ...editingLoc, place_name: e.target.value })}
                />
              </div>
              <div>
                <label className="field-label">Location Type</label>
                <select
                  className="select"
                  value={editingLoc.location_type}
                  onChange={(e) =>
                    setEditingLoc({ ...editingLoc, location_type: e.target.value as LocationType })
                  }
                >
                  {Object.entries(LOCATION_TYPE_META).map(([k, meta]) => (
                    <option key={k} value={k}>
                      {meta.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div style={{ marginTop: 12 }}>
              <label className="field-label">Full Address (incl. Postal Code & Country)</label>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  className="input"
                  placeholder="Heldenplatz, 1010 Wien, Austria"
                  value={editingLoc.address}
                  onChange={(e) => setEditingLoc({ ...editingLoc, address: e.target.value })}
                />
                <button
                  type="button"
                  className="btn btn-dark"
                  disabled={geocodingOne}
                  onClick={() => void handleGeocodeSingle()}
                >
                  <Compass size={14} />
                  <span>{geocodingOne ? 'Locating...' : 'Geocode'}</span>
                </button>
              </div>
            </div>

            <div className="form-grid-3" style={{ marginTop: 12 }}>
              <div>
                <label className="field-label">Latitude (WGS84)</label>
                <input
                  type="number"
                  step="0.00001"
                  className="input font-mono"
                  value={editingLoc.latitude ?? ''}
                  onChange={(e) =>
                    setEditingLoc({
                      ...editingLoc,
                      latitude: e.target.value === '' ? null : Number(e.target.value),
                    })
                  }
                />
              </div>
              <div>
                <label className="field-label">Longitude (WGS84)</label>
                <input
                  type="number"
                  step="0.00001"
                  className="input font-mono"
                  value={editingLoc.longitude ?? ''}
                  onChange={(e) =>
                    setEditingLoc({
                      ...editingLoc,
                      longitude: e.target.value === '' ? null : Number(e.target.value),
                    })
                  }
                />
              </div>
              <div>
                <label className="field-label">Coordinate Precision</label>
                <select
                  className="select"
                  value={editingLoc.coord_precision}
                  onChange={(e) =>
                    setEditingLoc({
                      ...editingLoc,
                      coord_precision: e.target.value as CoordinatePrecision,
                    })
                  }
                >
                  <option value="exact">Exact Address / Site</option>
                  <option value="city">City Level</option>
                  <option value="region">Region / Province</option>
                  <option value="approximate">Approximate</option>
                </select>
              </div>
            </div>

            {/* Interactive Click-to-Pick Map */}
            <div style={{ marginTop: 12 }}>
              <div className="field-label">
                Click Anywhere on the Map to Set Pin Coordinates Visually
              </div>
              <div style={{ height: 210, borderRadius: 'var(--radius-md)', overflow: 'hidden', border: '1px solid var(--border-subtle)' }}>
                <MapCanvas
                  locations={enrichedAll}
                  showRoutes={false}
                  colorBy="location_type"
                  selectedObjectId={editingLoc.object_id}
                  selectedLocationId={editingLoc.location_id}
                  showLegend={false}
                  showBasemapSwitcher={false}
                  initialCenter={[
                    editingLoc.longitude ?? 16.37,
                    editingLoc.latitude ?? 48.21,
                  ]}
                  initialZoom={4}
                  onSelectLocation={(loc) => setEditingLoc(structuredClone(loc))}
                  onMapClickCoordinates={(lat, lng) =>
                    setEditingLoc((prev) => ({ ...prev, latitude: lat, longitude: lng }))
                  }
                />
              </div>
            </div>

            <div className="form-grid-3" style={{ marginTop: 12 }}>
              <div>
                <label className="field-label">Start Date (YYYY-MM-DD)</label>
                <input
                  className="input font-mono"
                  placeholder="2025-04-15"
                  value={editingLoc.date_start ?? ''}
                  onChange={(e) => setEditingLoc({ ...editingLoc, date_start: e.target.value })}
                />
              </div>
              <div>
                <label className="field-label">End Date (YYYY-MM-DD)</label>
                <input
                  className="input font-mono"
                  placeholder="2025-10-19"
                  disabled={editingLoc.is_permanent}
                  value={editingLoc.date_end ?? ''}
                  onChange={(e) => setEditingLoc({ ...editingLoc, date_end: e.target.value })}
                />
              </div>
              <div style={{ display: 'flex', alignItems: 'flex-end', paddingBottom: 6 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={Boolean(editingLoc.is_permanent)}
                    onChange={(e) =>
                      setEditingLoc({ ...editingLoc, is_permanent: e.target.checked })
                    }
                    style={{ accentColor: 'var(--accent-primary)' }}
                  />
                  <span>Permanent Exhibition</span>
                </label>
              </div>
            </div>

            <div className="form-grid-2" style={{ marginTop: 12 }}>
              <div>
                <label className="field-label">Related Person (Filterable)</label>
                <input
                  className="input"
                  placeholder="e.g. Heinrich von Siebold"
                  value={editingLoc.related_person ?? ''}
                  onChange={(e) => setEditingLoc({ ...editingLoc, related_person: e.target.value })}
                />
              </div>
              <div>
                <label className="field-label">Related Market / Trade Context (Filterable)</label>
                <input
                  className="input"
                  placeholder="e.g. Vienna Art Market"
                  value={editingLoc.related_market ?? ''}
                  onChange={(e) => setEditingLoc({ ...editingLoc, related_market: e.target.value })}
                />
              </div>
            </div>

            <div style={{ marginTop: 12 }}>
              <label className="field-label">Station Notes</label>
              <textarea
                className="textarea"
                value={editingLoc.notes ?? ''}
                onChange={(e) => setEditingLoc({ ...editingLoc, notes: e.target.value })}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
              <button
                type="button"
                className="btn btn-primary"
                disabled={!editingLoc.location_id || !editingLoc.place_name}
                onClick={() => onSaveLocation(editingLoc)}
              >
                <Save size={14} />
                <span>Save Geo-Point</span>
              </button>
            </div>
          </div>

          {/* Existing Locations Table */}
          <div className="panel-card">
            <h3>All Locations ({dataset.locations.length})</h3>
            <div className="data-table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Object</th>
                    <th>Seq</th>
                    <th>Type</th>
                    <th>Place</th>
                    <th>Person / Market</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {dataset.locations.map((loc) => (
                    <tr key={loc.location_id}>
                      <td className="font-mono">{loc.location_id}</td>
                      <td className="font-mono">{loc.object_id}</td>
                      <td className="font-mono">{loc.sequence_order}</td>
                      <td>{LOCATION_TYPE_META[loc.location_type].label}</td>
                      <td>
                        <strong>{loc.place_name}</strong>
                      </td>
                      <td style={{ fontSize: 12 }}>
                        {[loc.related_person, loc.related_market].filter(Boolean).join(' · ') || '—'}
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => setEditingLoc(structuredClone(loc))}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-ghost"
                            disabled={!canDelete}
                            title={canDelete ? `Delete ${loc.location_id}` : 'Admin role required to delete'}
                            onClick={() => onDeleteLocation(loc.location_id)}
                            aria-label={`Delete ${loc.location_id}`}
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        /* Objects Editor */
        <>
          <div className="panel-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3>Edit / Create Object Metadata</h3>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setEditingObj(emptyObject(dataset.objects.length + 1))}
              >
                <Plus size={13} />
                <span>New Object</span>
              </button>
            </div>

            <div className="form-grid-3">
              <div>
                <label className="field-label">Unique Object ID</label>
                <input
                  className="input font-mono"
                  value={editingObj.object_id}
                  onChange={(e) => setEditingObj({ ...editingObj, object_id: e.target.value })}
                />
              </div>
              <div>
                <label className="field-label">Official / Research Name</label>
                <input
                  className="input"
                  value={editingObj.title}
                  onChange={(e) => setEditingObj({ ...editingObj, title: e.target.value })}
                />
              </div>
              <div>
                <label className="field-label">Original Script (UTF-8 / Hangul / Umlauts)</label>
                <input
                  className="input"
                  value={editingObj.title_original ?? ''}
                  onChange={(e) => setEditingObj({ ...editingObj, title_original: e.target.value })}
                />
              </div>
            </div>

            <div className="form-grid-3" style={{ marginTop: 12 }}>
              <div>
                <label className="field-label">Creation Year (Display Text)</label>
                <input
                  className="input"
                  placeholder="e.g. c. 1680"
                  value={editingObj.creation_year_display}
                  onChange={(e) =>
                    setEditingObj({ ...editingObj, creation_year_display: e.target.value })
                  }
                />
              </div>
              <div>
                <label className="field-label">Creation Year (Numeric for Timeline)</label>
                <input
                  type="number"
                  className="input font-mono"
                  value={editingObj.creation_year_num}
                  onChange={(e) =>
                    setEditingObj({
                      ...editingObj,
                      creation_year_num: Number(e.target.value) || 0,
                    })
                  }
                />
              </div>
              <div>
                <label className="field-label">Material (Standardized Filter)</label>
                <input
                  className="input"
                  value={editingObj.material}
                  onChange={(e) => setEditingObj({ ...editingObj, material: e.target.value })}
                />
              </div>
            </div>

            <div className="form-grid-2" style={{ marginTop: 12 }}>
              <div>
                <label className="field-label">Creator / Culture</label>
                <input
                  className="input"
                  value={editingObj.creator_or_culture}
                  onChange={(e) =>
                    setEditingObj({ ...editingObj, creator_or_culture: e.target.value })
                  }
                />
              </div>
              <div>
                <label className="field-label">Current Owner / Institution</label>
                <input
                  className="input"
                  value={editingObj.current_owner}
                  onChange={(e) => setEditingObj({ ...editingObj, current_owner: e.target.value })}
                />
              </div>
            </div>

            <div className="form-grid-2" style={{ marginTop: 12 }}>
              <div>
                <label className="field-label">Image URL</label>
                <input
                  className="input"
                  value={editingObj.image_url}
                  onChange={(e) => setEditingObj({ ...editingObj, image_url: e.target.value })}
                />
              </div>
              <div>
                <label className="field-label">PDF Publication URL</label>
                <input
                  className="input"
                  value={editingObj.pdf_url ?? ''}
                  onChange={(e) => setEditingObj({ ...editingObj, pdf_url: e.target.value })}
                />
              </div>
            </div>

            <div style={{ marginTop: 12 }}>
              <label className="field-label">Scholarly Description & Notes</label>
              <textarea
                className="textarea"
                value={editingObj.description}
                onChange={(e) => setEditingObj({ ...editingObj, description: e.target.value })}
              />
            </div>

            {/* Dynamic Custom Filterable Attributes */}
            <div style={{ marginTop: 14, paddingTop: 14, borderTop: '1px solid var(--border-subtle)' }}>
              <div className="field-label">
                Maintainable Custom Filter Attributes (automatically appear in Map Filter Sidebar)
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
                {Object.entries(editingObj.custom_attributes).map(([k, v]) => (
                  <span key={k} className="filter-chip">
                    <strong>{k}</strong>
                    <span>{v}</span>
                    <button
                      type="button"
                      onClick={() => {
                        const copy = { ...editingObj.custom_attributes };
                        delete copy[k];
                        setEditingObj({ ...editingObj, custom_attributes: copy });
                      }}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  className="input"
                  placeholder="Attribute name (e.g. Epoch, Collection, Dynasty)"
                  value={newAttrKey}
                  onChange={(e) => setNewAttrKey(e.target.value)}
                />
                <input
                  className="input"
                  placeholder="Value (e.g. Early Modern)"
                  value={newAttrVal}
                  onChange={(e) => setNewAttrVal(e.target.value)}
                />
                <button
                  type="button"
                  className="btn btn-dark"
                  onClick={() => {
                    if (!newAttrKey.trim() || !newAttrVal.trim()) return;
                    setEditingObj({
                      ...editingObj,
                      custom_attributes: {
                        ...editingObj.custom_attributes,
                        [newAttrKey.trim()]: newAttrVal.trim(),
                      },
                    });
                    setNewAttrKey('');
                    setNewAttrVal('');
                  }}
                >
                  <Plus size={14} />
                  <span>Add</span>
                </button>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 14 }}>
              <button
                type="button"
                className="btn btn-primary"
                disabled={!editingObj.object_id || !editingObj.title}
                onClick={() => onSaveObject(editingObj)}
              >
                <Save size={14} />
                <span>Save Object</span>
              </button>
            </div>
          </div>

          <div className="panel-card">
            <h3>Catalogued Objects ({dataset.objects.length})</h3>
            <div className="data-table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Title</th>
                    <th>Material</th>
                    <th>Owner</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {dataset.objects.map((o) => (
                    <tr key={o.object_id}>
                      <td className="font-mono">{o.object_id}</td>
                      <td>
                        <strong>{o.title}</strong>
                        {o.title_original && (
                          <div style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                            {o.title_original}
                          </div>
                        )}
                      </td>
                      <td>{o.material}</td>
                      <td>{o.current_owner}</td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => setEditingObj(structuredClone(o))}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-ghost"
                            disabled={!canDelete}
                            title={canDelete ? `Delete ${o.object_id}` : 'Admin role required to delete'}
                            onClick={() => onDeleteObject(o.object_id)}
                            aria-label={`Delete ${o.object_id}`}
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
