import {
  Calendar,
  ExternalLink,
  FileText,
  Film,
  MapPin,
  MessageSquare,
  Music,
  Route,
  Tag,
  User,
  X,
} from 'lucide-react';
import {
  ANNOTATION_STATUS_META,
  LOCATION_TYPE_META,
  type AnnotationRecord,
  type EnrichedLocation,
  type ObjectRecord,
} from '../../types/models';
import { getObjectGalleryImages, getVisibilitySummary } from '../../utils/media';
import { ImageGallery } from './ImageGallery';

interface ObjectDetailDrawerProps {
  object: ObjectRecord | null;
  objectLocations: EnrichedLocation[];
  annotations: AnnotationRecord[];
  activeLocationId: string | null;
  showVisibilityBadge?: boolean;
  onSelectStop: (loc: EnrichedLocation) => void;
  onClose: () => void;
}

export function ObjectDetailDrawer({
  object,
  objectLocations,
  annotations,
  activeLocationId,
  showVisibilityBadge = false,
  onSelectStop,
  onClose,
}: ObjectDetailDrawerProps) {
  if (!object) return null;

  const sortedStops = [...objectLocations].sort((a, b) => a.sequence_order - b.sequence_order);
  const customEntries = Object.entries(object.custom_attributes ?? {}).filter(([, v]) => Boolean(v));
  const linkedAnnotations = annotations.filter((a) => a.object_id === object.object_id);
  const galleryImages = getObjectGalleryImages(object);
  const visSummary = getVisibilitySummary(object.visible_roles);

  return (
    <aside className="detail-drawer" aria-label="Object Biography Details">
      <div className="detail-drawer-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
          <span
            className="pill font-mono"
            style={{ background: 'var(--bg-ink-panel)', color: 'var(--ink-inverse)' }}
          >
            {object.object_id}
          </span>
          <span style={{ fontSize: 12.5, color: 'var(--ink-secondary)', fontWeight: 500 }}>
            Object Biography
          </span>
          {showVisibilityBadge && (
            <span className="pill" style={{ background: visSummary.bg, color: visSummary.color }}>
              {visSummary.label}
            </span>
          )}
        </div>
        <button
          id="close-detail-drawer-btn"
          type="button"
          className="btn btn-ghost btn-icon"
          onClick={onClose}
          aria-label="Close object details"
        >
          <X size={16} />
        </button>
      </div>

      <div className="detail-drawer-body">
        <ImageGallery images={galleryImages} title={object.title} />

        <div className="detail-content">
          <h2 className="detail-title">{object.title}</h2>
          {object.title_original && <div className="detail-original">{object.title_original}</div>}

          <div className="meta-grid">
            <div>
              <div className="meta-cell-label">Creation Date</div>
              <div className="meta-cell-val">{object.creation_year_display}</div>
            </div>
            <div>
              <div className="meta-cell-label">Material</div>
              <div className="meta-cell-val">{object.material}</div>
            </div>
            <div>
              <div className="meta-cell-label">Creator / Culture</div>
              <div className="meta-cell-val">{object.creator_or_culture}</div>
            </div>
            <div>
              <div className="meta-cell-label">Current Owner</div>
              <div className="meta-cell-val">{object.current_owner}</div>
            </div>
          </div>

          <p style={{ margin: '0 0 14px', color: 'var(--ink-secondary)', lineHeight: 1.62 }}>
            {object.description}
          </p>

          {/* Maintainable Custom Attributes */}
          {customEntries.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 14 }}>
              {customEntries.map(([k, v]) => (
                <span key={k} className="filter-chip" style={{ borderColor: 'var(--border-subtle)' }}>
                  <Tag size={11} style={{ color: 'var(--accent-teal)' }} />
                  <strong>{k.replace(/_/g, ' ')}</strong>
                  <span>{v}</span>
                </span>
              ))}
            </div>
          )}

          {/* Multimedia & Publications */}
          {(object.pdf_url || object.audio_url || object.video_url) && (
            <div>
              <h3 className="detail-section-title">
                <FileText size={15} />
                <span>Publications & Multimedia</span>
              </h3>
              <div className="media-links-row">
                {object.pdf_url && (
                  <a
                    href={object.pdf_url}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-sm"
                    style={{ textDecoration: 'none' }}
                  >
                    <FileText size={13} />
                    <span>Open PDF / Reference</span>
                    <ExternalLink size={11} />
                  </a>
                )}
                {object.video_url && (
                  <a
                    href={object.video_url}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-sm"
                    style={{ textDecoration: 'none' }}
                  >
                    <Film size={13} />
                    <span>Watch Video</span>
                    <ExternalLink size={11} />
                  </a>
                )}
              </div>
              {object.audio_url && (
                <div style={{ marginTop: 10 }}>
                  <div className="field-label" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                    <Music size={12} /> Audio Commentary
                  </div>
                  <audio controls src={object.audio_url} style={{ width: '100%' }} />
                </div>
              )}
            </div>
          )}

          {/* Chronological Provenance Journey */}
          <h3 className="detail-section-title">
            <Route size={15} />
            <span>Provenance & Movement Stations ({sortedStops.length})</span>
          </h3>

          <div className="journey-list">
            {sortedStops.map((stop) => {
              const meta = LOCATION_TYPE_META[stop.location_type];
              const isActive = stop.location_id === activeLocationId;
              const dateRange = stop.is_permanent
                ? `${stop.date_start || 'Ongoing'} · Permanent Exhibition`
                : [stop.date_start, stop.date_end].filter(Boolean).join(' → ');

              return (
                <button
                  key={stop.location_id}
                  type="button"
                  className={`journey-stop${isActive ? ' active' : ''}`}
                  onClick={() => onSelectStop(stop)}
                >
                  <span className="journey-index" style={{ backgroundColor: meta.color }}>
                    {stop.sequence_order}
                  </span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <span
                        className="pill"
                        style={{ background: `${meta.color}1A`, color: meta.color }}
                      >
                        {meta.label}
                      </span>
                      <span className="font-mono" style={{ fontSize: 10.5, color: 'var(--ink-muted)' }}>
                        {stop.coord_precision}
                      </span>
                    </div>
                    <div style={{ fontWeight: 600, marginTop: 4, color: 'var(--ink-primary)' }}>
                      {stop.place_name}
                    </div>
                    {stop.address && (
                      <div
                        style={{
                          fontSize: 12,
                          color: 'var(--ink-secondary)',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 4,
                          marginTop: 2,
                        }}
                      >
                        <MapPin size={11} style={{ flexShrink: 0 }} />
                        <span>{stop.address}</span>
                      </div>
                    )}
                    {dateRange && (
                      <div
                        style={{
                          fontSize: 11.5,
                          color: 'var(--ink-muted)',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 4,
                          marginTop: 3,
                        }}
                      >
                        <Calendar size={11} style={{ flexShrink: 0 }} />
                        <span className="font-mono">{dateRange}</span>
                      </div>
                    )}
                    {(stop.related_person || stop.related_market) && (
                      <div
                        style={{
                          fontSize: 11.5,
                          color: 'var(--ink-secondary)',
                          display: 'flex',
                          flexWrap: 'wrap',
                          gap: 8,
                          marginTop: 4,
                        }}
                      >
                        {stop.related_person && (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                            <User size={11} /> {stop.related_person}
                          </span>
                        )}
                        {stop.related_market && (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                            <Tag size={11} /> {stop.related_market}
                          </span>
                        )}
                      </div>
                    )}
                    {stop.notes && (
                      <p style={{ margin: '5px 0 0', fontSize: 12, color: 'var(--ink-secondary)' }}>
                        {stop.notes}
                      </p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Research Notes / Annotations */}
          {linkedAnnotations.length > 0 && (
            <div>
              <h3 className="detail-section-title">
                <MessageSquare size={15} />
                <span>Research Notes ({linkedAnnotations.length})</span>
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {linkedAnnotations.map((ann) => {
                  const meta = ANNOTATION_STATUS_META[ann.status];
                  return (
                    <div
                      key={ann.annotation_id}
                      style={{
                        padding: '10px 12px',
                        borderRadius: 'var(--radius-sm)',
                        background: 'var(--bg-surface-soft)',
                        border: '1px solid var(--border-subtle)',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                        <span className="pill" style={{ background: `${meta.color}1A`, color: meta.color }}>
                          {meta.label}
                        </span>
                        <span className="font-mono" style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
                          {ann.created_at}
                        </span>
                      </div>
                      <p style={{ margin: '4px 0', fontSize: 12.5 }}>{ann.comment}</p>
                      <div style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>— {ann.author}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
