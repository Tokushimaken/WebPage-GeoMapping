import { useEffect, useRef, useState, type DragEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Compass,
  Edit3,
  Eye,
  Images,
  Link2,
  MapPin,
  Plus,
  Save,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { geocodeAddress } from '../../services/geocoding';
import type { UserRole } from '../../types/auth';
import {
  LOCATION_TYPE_META,
  type CoordinatePrecision,
  type DatasetState,
  type LocationRecord,
  type LocationType,
  type ObjectImage,
  type ObjectRecord,
} from '../../types/models';
import { enrichLocations } from '../../utils/geo';
import {
  ALL_ROLES,
  compressUploadedImage,
  getEffectiveRoles,
  getObjectGalleryImages,
  getVisibilitySummary,
} from '../../utils/media';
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
    images: [],
    visible_roles: [...ALL_ROLES],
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

function normalizeObjectForEdit(obj: ObjectRecord): ObjectRecord {
  const clone = structuredClone(obj);
  clone.images = getObjectGalleryImages(clone);
  clone.visible_roles = getEffectiveRoles(clone.visible_roles);
  return clone;
}

export function ObjectLocationEditor({
  dataset,
  canDelete = true,
  onSaveObject,
  onDeleteObject,
  onSaveLocation,
  onDeleteLocation,
}: ObjectLocationEditorProps) {
  const [subMode, setSubMode] = useState<'locations' | 'objects'>('locations');

  // Slide-over Edit Drawer state (null = closed)
  const [editingLoc, setEditingLoc] = useState<LocationRecord | null>(null);
  const [editingObj, setEditingObj] = useState<ObjectRecord | null>(null);
  const [isNewRecord, setIsNewRecord] = useState(false);

  const [newAttrKey, setNewAttrKey] = useState('');
  const [newAttrVal, setNewAttrVal] = useState('');
  const [geocodingOne, setGeocodingOne] = useState(false);

  // Multi-image upload state inside Object Edit Drawer
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const [imageDragActive, setImageDragActive] = useState(false);
  const [uploadingImages, setUploadingImages] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [newImageUrl, setNewImageUrl] = useState('');
  const [newImageCaption, setNewImageCaption] = useState('');

  const enrichedAll = enrichLocations(dataset);

  // Close drawer with Escape
  useEffect(() => {
    if (!editingLoc && !editingObj) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setEditingLoc(null);
        setEditingObj(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editingLoc, editingObj]);

  const openEditLocation = (loc: LocationRecord) => {
    setEditingObj(null);
    setIsNewRecord(false);
    setEditingLoc(structuredClone(loc));
  };

  const openNewLocation = () => {
    const defaultObjId = dataset.objects[0]?.object_id ?? 'DOB-0001';
    const seq = dataset.locations.filter((l) => l.object_id === defaultObjId).length + 1;
    setEditingObj(null);
    setIsNewRecord(true);
    setEditingLoc(emptyLocation(defaultObjId, seq, dataset.locations.length + 1));
  };

  const openEditObject = (obj: ObjectRecord) => {
    setEditingLoc(null);
    setUploadError(null);
    setIsNewRecord(false);
    setEditingObj(normalizeObjectForEdit(obj));
  };

  const openNewObject = () => {
    setEditingLoc(null);
    setUploadError(null);
    setIsNewRecord(true);
    setEditingObj(emptyObject(dataset.objects.length + 1));
  };

  const handleGeocodeSingle = async () => {
    if (!editingLoc) return;
    const q = editingLoc.address || editingLoc.place_name;
    if (!q.trim()) return;
    setGeocodingOne(true);
    const hit = await geocodeAddress(q);
    if (hit) {
      setEditingLoc((prev) =>
        prev
          ? {
              ...prev,
              latitude: Number(hit.latitude.toFixed(5)),
              longitude: Number(hit.longitude.toFixed(5)),
              coord_precision: hit.precision,
            }
          : null,
      );
    }
    setGeocodingOne(false);
  };

  // Multi-image file upload handler (supports selecting or dropping multiple photos at once)
  const handleImageFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0 || !editingObj) return;
    setUploadError(null);
    setUploadingImages(true);
    const added: ObjectImage[] = [];

    for (const file of Array.from(fileList)) {
      if (!file.type.startsWith('image/')) {
        setUploadError(`Skipped "${file.name}" — only image files are supported.`);
        continue;
      }
      try {
        const dataUrl = await compressUploadedImage(file, 1200, 0.82);
        added.push({
          id: `img-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
          url: dataUrl,
          caption: file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' '),
          attribution: editingObj.image_attribution || '',
        });
      } catch (err) {
        setUploadError(err instanceof Error ? err.message : 'Image upload failed.');
      }
    }

    if (added.length > 0) {
      setEditingObj((prev) => {
        if (!prev) return null;
        const nextImages = [...(prev.images ?? []), ...added];
        return {
          ...prev,
          images: nextImages,
          image_url: nextImages[0]?.url ?? prev.image_url,
        };
      });
    }
    setUploadingImages(false);
  };

  const handleImageDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setImageDragActive(false);
    void handleImageFiles(e.dataTransfer.files);
  };

  const handleAddImageUrl = () => {
    if (!editingObj || !newImageUrl.trim()) return;
    const item: ObjectImage = {
      id: `img-${Date.now().toString(36)}`,
      url: newImageUrl.trim(),
      caption: newImageCaption.trim() || editingObj.title || 'Gallery photo',
      attribution: editingObj.image_attribution || '',
    };
    const nextImages = [...(editingObj.images ?? []), item];
    setEditingObj({
      ...editingObj,
      images: nextImages,
      image_url: nextImages[0]?.url ?? '',
    });
    setNewImageUrl('');
    setNewImageCaption('');
  };

  const updateGalleryImages = (nextImages: ObjectImage[]) => {
    setEditingObj((prev) =>
      prev
        ? {
            ...prev,
            images: nextImages,
            image_url: nextImages[0]?.url ?? '',
            image_attribution: nextImages[0]?.attribution || prev.image_attribution,
          }
        : null,
    );
  };

  const moveGalleryImage = (index: number, delta: number) => {
    if (!editingObj?.images) return;
    const target = index + delta;
    if (target < 0 || target >= editingObj.images.length) return;
    const next = [...editingObj.images];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    updateGalleryImages(next);
  };

  const setAsCoverImage = (index: number) => {
    if (!editingObj?.images || index <= 0) return;
    const next = [...editingObj.images];
    const [chosen] = next.splice(index, 1);
    next.unshift(chosen);
    updateGalleryImages(next);
  };

  const handleSaveLocationAndClose = () => {
    if (!editingLoc || !editingLoc.location_id || !editingLoc.place_name) return;
    onSaveLocation(editingLoc);
    setEditingLoc(null);
  };

  const handleSaveObjectAndClose = () => {
    if (!editingObj || !editingObj.object_id || !editingObj.title) return;
    const cleanImages = (editingObj.images ?? []).filter((im) => Boolean(im.url));
    const prepared: ObjectRecord = {
      ...editingObj,
      images: cleanImages,
      image_url: cleanImages[0]?.url ?? editingObj.image_url,
      image_attribution: cleanImages[0]?.attribution || editingObj.image_attribution,
      visible_roles: getEffectiveRoles(editingObj.visible_roles),
    };
    onSaveObject(prepared);
    setEditingObj(null);
  };

  const toggleObjectRole = (role: UserRole) => {
    if (!editingObj || role === 'admin') return;
    const current = getEffectiveRoles(editingObj.visible_roles);
    const next = current.includes(role)
      ? current.filter((r) => r !== role)
      : [...current, role];
    setEditingObj({ ...editingObj, visible_roles: getEffectiveRoles(next) });
  };

  return (
    <div className="workspace-container">
      {/* Header & Mode Toggle */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 16,
          flexWrap: 'wrap',
          gap: 10,
        }}
      >
        <div>
          <h2 style={{ margin: 0, fontSize: 22 }}>Objects &amp; Geo-Points Catalog</h2>
          <div style={{ fontSize: 13, color: 'var(--ink-secondary)' }}>
            Click <strong>Edit</strong> on any row or create a new record to open the slide-over editor with map picker, multi-image gallery upload, and role visibility settings.
          </div>
        </div>
        <div className="mode-nav">
          <button
            id="editor-subtab-locations"
            type="button"
            className={`mode-nav-btn${subMode === 'locations' ? ' active' : ''}`}
            onClick={() => setSubMode('locations')}
          >
            <MapPin size={14} />
            <span>Locations ({dataset.locations.length})</span>
          </button>
          <button
            id="editor-subtab-objects"
            type="button"
            className={`mode-nav-btn${subMode === 'objects' ? ' active' : ''}`}
            onClick={() => setSubMode('objects')}
          >
            <Images size={14} />
            <span>Objects ({dataset.objects.length})</span>
          </button>
        </div>
      </div>

      {/* LOCATIONS TABLE */}
      {subMode === 'locations' ? (
        <div className="panel-card">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 14,
              flexWrap: 'wrap',
              gap: 10,
            }}
          >
            <h3 style={{ margin: 0 }}>All Geo-Points / Locations ({dataset.locations.length})</h3>
            <button
              id="new-location-btn"
              type="button"
              className="btn btn-primary btn-sm"
              onClick={openNewLocation}
            >
              <Plus size={14} />
              <span>New Geo-Point</span>
            </button>
          </div>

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
                          id={`edit-loc-${loc.location_id}`}
                          type="button"
                          className="btn btn-sm"
                          onClick={() => openEditLocation(loc)}
                        >
                          <Edit3 size={12} />
                          <span>Edit</span>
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
      ) : (
        /* OBJECTS TABLE */
        <div className="panel-card">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 14,
              flexWrap: 'wrap',
              gap: 10,
            }}
          >
            <h3 style={{ margin: 0 }}>Catalogued Objects ({dataset.objects.length})</h3>
            <button
              id="new-object-btn"
              type="button"
              className="btn btn-primary btn-sm"
              onClick={openNewObject}
            >
              <Plus size={14} />
              <span>New Object</span>
            </button>
          </div>

          <div className="data-table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Photo</th>
                  <th>ID &amp; Title</th>
                  <th>Material</th>
                  <th>Visible To</th>
                  <th>Owner</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {dataset.objects.map((o) => {
                  const gallery = getObjectGalleryImages(o);
                  const vis = getVisibilitySummary(o.visible_roles);
                  return (
                    <tr key={o.object_id}>
                      <td>
                        <div className="table-thumb-wrap">
                          {gallery[0]?.url ? (
                            <img src={gallery[0].url} alt={o.title} className="table-thumb-img" />
                          ) : (
                            <div className="table-thumb-empty">
                              <Images size={14} />
                            </div>
                          )}
                          {gallery.length > 1 && (
                            <span className="table-thumb-count font-mono">{gallery.length}</span>
                          )}
                        </div>
                      </td>
                      <td>
                        <div className="font-mono" style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
                          {o.object_id}
                        </div>
                        <strong>{o.title}</strong>
                        {o.title_original && (
                          <div style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                            {o.title_original}
                          </div>
                        )}
                      </td>
                      <td>{o.material}</td>
                      <td>
                        <span className="pill" style={{ background: vis.bg, color: vis.color }}>
                          <Eye size={11} />
                          <span>{vis.label}</span>
                        </span>
                      </td>
                      <td>{o.current_owner}</td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button
                            id={`edit-obj-${o.object_id}`}
                            type="button"
                            className="btn btn-sm"
                            onClick={() => openEditObject(o)}
                          >
                            <Edit3 size={12} />
                            <span>Edit</span>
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
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* =====================================================================
          SLIDE-OVER EDIT DRAWER: GEO-POINT / LOCATION
         ===================================================================== */}
      {editingLoc && (
        <div
          className="edit-drawer-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Edit Geo-Point Drawer"
          onClick={() => setEditingLoc(null)}
        >
          <div className="edit-drawer-panel" onClick={(e) => e.stopPropagation()}>
            <div className="edit-drawer-header">
              <div>
                <div className="field-label" style={{ marginBottom: 2, color: 'var(--accent-primary)' }}>
                  {isNewRecord ? 'Create Geo-Point' : `Editing ${editingLoc.location_id}`}
                </div>
                <h2 style={{ margin: 0, fontSize: 20 }}>
                  {editingLoc.place_name || 'New Location Station'}
                </h2>
              </div>
              <button
                id="close-edit-loc-drawer-btn"
                type="button"
                className="btn btn-ghost btn-icon"
                onClick={() => setEditingLoc(null)}
                aria-label="Close location editor"
              >
                <X size={17} />
              </button>
            </div>

            <div className="edit-drawer-body">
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
                <label className="field-label">Full Address (incl. Postal Code &amp; Country)</label>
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

              <div style={{ marginTop: 12 }}>
                <div className="field-label">
                  Click Anywhere on the Map to Set Pin Coordinates Visually
                </div>
                <div
                  style={{
                    height: 200,
                    borderRadius: 'var(--radius-md)',
                    overflow: 'hidden',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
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
                      setEditingLoc((prev) => (prev ? { ...prev, latitude: lat, longitude: lng } : null))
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
                    onChange={(e) =>
                      setEditingLoc({ ...editingLoc, related_person: e.target.value })
                    }
                  />
                </div>
                <div>
                  <label className="field-label">Related Market / Trade Context (Filterable)</label>
                  <input
                    className="input"
                    placeholder="e.g. Vienna Art Market"
                    value={editingLoc.related_market ?? ''}
                    onChange={(e) =>
                      setEditingLoc({ ...editingLoc, related_market: e.target.value })
                    }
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
            </div>

            <div className="edit-drawer-footer">
              <button type="button" className="btn" onClick={() => setEditingLoc(null)}>
                Cancel
              </button>
              <button
                id="save-edit-loc-btn"
                type="button"
                className="btn btn-primary"
                disabled={!editingLoc.location_id || !editingLoc.place_name}
                onClick={handleSaveLocationAndClose}
              >
                <Save size={14} />
                <span>Save Geo-Point</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          SLIDE-OVER EDIT DRAWER: OBJECT (WITH MULTI-IMAGE GALLERY & ROLE VISIBILITY)
         ===================================================================== */}
      {editingObj && (
        <div
          className="edit-drawer-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Edit Object Drawer"
          onClick={() => setEditingObj(null)}
        >
          <div className="edit-drawer-panel" onClick={(e) => e.stopPropagation()}>
            <div className="edit-drawer-header">
              <div>
                <div className="field-label" style={{ marginBottom: 2, color: 'var(--accent-primary)' }}>
                  {isNewRecord ? 'Create Object' : `Editing ${editingObj.object_id}`}
                </div>
                <h2 style={{ margin: 0, fontSize: 20 }}>
                  {editingObj.title || 'New Catalogued Object'}
                </h2>
              </div>
              <button
                id="close-edit-obj-drawer-btn"
                type="button"
                className="btn btn-ghost btn-icon"
                onClick={() => setEditingObj(null)}
                aria-label="Close object editor"
              >
                <X size={17} />
              </button>
            </div>

            <div className="edit-drawer-body">
              {/* Role Visibility Section */}
              <div className="visibility-config-box">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                  <div className="field-label" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Eye size={13} /> Role Visibility (Who can see this object on the site)
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className={`btn btn-sm${getEffectiveRoles(editingObj.visible_roles).includes('viewer') ? ' btn-dark' : ''}`}
                      onClick={() =>
                        setEditingObj({ ...editingObj, visible_roles: ['viewer', 'contributor', 'admin'] })
                      }
                    >
                      Public (All)
                    </button>
                    <button
                      type="button"
                      className={`btn btn-sm${
                        !getEffectiveRoles(editingObj.visible_roles).includes('viewer') &&
                        getEffectiveRoles(editingObj.visible_roles).includes('contributor')
                          ? ' btn-dark'
                          : ''
                      }`}
                      onClick={() =>
                        setEditingObj({ ...editingObj, visible_roles: ['contributor', 'admin'] })
                      }
                    >
                      Contributors &amp; Admin
                    </button>
                    <button
                      type="button"
                      className={`btn btn-sm${
                        !getEffectiveRoles(editingObj.visible_roles).includes('viewer') &&
                        !getEffectiveRoles(editingObj.visible_roles).includes('contributor')
                          ? ' btn-dark'
                          : ''
                      }`}
                      onClick={() => setEditingObj({ ...editingObj, visible_roles: ['admin'] })}
                    >
                      Admin Only
                    </button>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 16, marginTop: 10, flexWrap: 'wrap', fontSize: 12.5 }}>
                  {(['viewer', 'contributor', 'admin'] as UserRole[]).map((role) => (
                    <label
                      key={role}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                        cursor: role === 'admin' ? 'not-allowed' : 'pointer',
                        opacity: role === 'admin' ? 0.7 : 1,
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={getEffectiveRoles(editingObj.visible_roles).includes(role)}
                        disabled={role === 'admin'}
                        onChange={() => toggleObjectRole(role)}
                        style={{ accentColor: 'var(--accent-primary)' }}
                      />
                      <span style={{ textTransform: 'capitalize' }}>
                        {role} {role === 'admin' ? '(always)' : ''}
                      </span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Core Metadata */}
              <div className="form-grid-3" style={{ marginTop: 14 }}>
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
                  <label className="field-label">Original Script (UTF-8 / Hangul)</label>
                  <input
                    className="input"
                    value={editingObj.title_original ?? ''}
                    onChange={(e) =>
                      setEditingObj({ ...editingObj, title_original: e.target.value })
                    }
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
                  <label className="field-label">Creation Year (Numeric)</label>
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
                    onChange={(e) =>
                      setEditingObj({ ...editingObj, current_owner: e.target.value })
                    }
                  />
                </div>
              </div>

              {/* Multi-Image Gallery & File Uploader */}
              <div style={{ marginTop: 16, paddingTop: 14, borderTop: '1px solid var(--border-subtle)' }}>
                <div className="field-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Images size={13} /> Object Photo Gallery ({editingObj.images?.length ?? 0} images)
                </div>

                {/* Upload Dropzone */}
                <div
                  id="object-gallery-dropzone"
                  className={`gallery-upload-zone${imageDragActive ? ' drag-active' : ''}`}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setImageDragActive(true);
                  }}
                  onDragLeave={() => setImageDragActive(false)}
                  onDrop={handleImageDrop}
                  onClick={() => imageInputRef.current?.click()}
                >
                  <input
                    ref={imageInputRef}
                    id="object-gallery-file-input"
                    type="file"
                    accept="image/*"
                    multiple
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      void handleImageFiles(e.target.files);
                      e.target.value = '';
                    }}
                  />
                  <Upload size={18} style={{ color: 'var(--accent-teal)' }} />
                  <div>
                    <strong>
                      {uploadingImages
                        ? 'Optimizing & adding images...'
                        : 'Upload multiple photos (Drag & Drop or Click)'}
                    </strong>
                    <div style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                      JPG, PNG, WebP — automatically resized for fast Gallery &amp; GitHub Pages loading
                    </div>
                  </div>
                </div>

                {/* Or Add Image by URL */}
                <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                  <input
                    id="add-gallery-url-input"
                    className="input"
                    placeholder="Or paste external image URL (https://...)"
                    value={newImageUrl}
                    onChange={(e) => setNewImageUrl(e.target.value)}
                  />
                  <input
                    className="input"
                    style={{ maxWidth: 200 }}
                    placeholder="Caption (optional)"
                    value={newImageCaption}
                    onChange={(e) => setNewImageCaption(e.target.value)}
                  />
                  <button
                    id="add-gallery-url-btn"
                    type="button"
                    className="btn btn-dark btn-sm"
                    disabled={!newImageUrl.trim()}
                    onClick={handleAddImageUrl}
                  >
                    <Link2 size={13} />
                    <span>Add URL</span>
                  </button>
                </div>

                {uploadError && (
                  <div className="notice-box notice-error" style={{ marginTop: 8 }}>
                    <div>{uploadError}</div>
                  </div>
                )}

                {/* Gallery Items Grid */}
                {(editingObj.images?.length ?? 0) > 0 && (
                  <div className="editor-gallery-grid">
                    {(editingObj.images ?? []).map((img, idx) => (
                      <div key={img.id || idx} className="editor-gallery-card">
                        <div className="editor-gallery-thumb">
                          <img src={img.url} alt={img.caption || `Image ${idx + 1}`} />
                          {idx === 0 && <span className="editor-cover-badge">Cover</span>}
                        </div>
                        <div style={{ padding: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
                          <input
                            className="input"
                            style={{ padding: '4px 7px', fontSize: 11.5 }}
                            placeholder="Caption..."
                            value={img.caption ?? ''}
                            onChange={(e) => {
                              const next = [...(editingObj.images ?? [])];
                              next[idx] = { ...img, caption: e.target.value };
                              updateGalleryImages(next);
                            }}
                          />
                          <input
                            className="input"
                            style={{ padding: '4px 7px', fontSize: 11 }}
                            placeholder="Attribution / License..."
                            value={img.attribution ?? ''}
                            onChange={(e) => {
                              const next = [...(editingObj.images ?? [])];
                              next[idx] = { ...img, attribution: e.target.value };
                              updateGalleryImages(next);
                            }}
                          />
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 4 }}>
                            <div style={{ display: 'flex', gap: 3 }}>
                              <button
                                type="button"
                                className="btn btn-sm btn-ghost"
                                style={{ padding: '3px 5px' }}
                                disabled={idx === 0}
                                title="Move left"
                                onClick={() => moveGalleryImage(idx, -1)}
                              >
                                <ArrowLeft size={12} />
                              </button>
                              <button
                                type="button"
                                className="btn btn-sm btn-ghost"
                                style={{ padding: '3px 5px' }}
                                disabled={idx === (editingObj.images?.length ?? 1) - 1}
                                title="Move right"
                                onClick={() => moveGalleryImage(idx, 1)}
                              >
                                <ArrowRight size={12} />
                              </button>
                              {idx > 0 && (
                                <button
                                  type="button"
                                  className="btn btn-sm btn-ghost"
                                  style={{ padding: '3px 6px', fontSize: 11 }}
                                  title="Set as primary cover photo"
                                  onClick={() => setAsCoverImage(idx)}
                                >
                                  <Star size={11} />
                                </button>
                              )}
                            </div>
                            <button
                              type="button"
                              className="btn btn-sm btn-ghost"
                              style={{ padding: '3px 6px', color: 'var(--accent-primary)' }}
                              title="Remove photo"
                              onClick={() => {
                                const next = (editingObj.images ?? []).filter((_, i) => i !== idx);
                                updateGalleryImages(next);
                              }}
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="form-grid-3" style={{ marginTop: 14 }}>
                <div>
                  <label className="field-label">PDF Publication URL</label>
                  <input
                    className="input"
                    value={editingObj.pdf_url ?? ''}
                    onChange={(e) => setEditingObj({ ...editingObj, pdf_url: e.target.value })}
                  />
                </div>
                <div>
                  <label className="field-label">Audio URL (optional)</label>
                  <input
                    className="input"
                    value={editingObj.audio_url ?? ''}
                    onChange={(e) => setEditingObj({ ...editingObj, audio_url: e.target.value })}
                  />
                </div>
                <div>
                  <label className="field-label">Video URL (optional)</label>
                  <input
                    className="input"
                    value={editingObj.video_url ?? ''}
                    onChange={(e) => setEditingObj({ ...editingObj, video_url: e.target.value })}
                  />
                </div>
              </div>

              <div style={{ marginTop: 12 }}>
                <label className="field-label">Scholarly Description &amp; Notes</label>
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
            </div>

            <div className="edit-drawer-footer">
              <button type="button" className="btn" onClick={() => setEditingObj(null)}>
                Cancel
              </button>
              <button
                id="save-edit-obj-btn"
                type="button"
                className="btn btn-primary"
                disabled={!editingObj.object_id || !editingObj.title}
                onClick={handleSaveObjectAndClose}
              >
                <Save size={14} />
                <span>Save Object</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
