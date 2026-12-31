import { useState } from 'react';
import { BookOpen, MessageSquare, Plus, Save, Trash2 } from 'lucide-react';
import {
  ANNOTATION_STATUS_META,
  type AnnotationRecord,
  type AnnotationStatus,
  type DatasetState,
  type StoryChapter,
  type StoryMode,
  type StoryRecord,
} from '../../types/models';

interface AnnotationsPanelProps {
  dataset: DatasetState;
  currentUserName?: string;
  canDeleteAnyAnnotation?: boolean;
  onAddAnnotation: (ann: AnnotationRecord) => void;
  onDeleteAnnotation: (id: string) => void;
}

export function AnnotationsPanel({
  dataset,
  currentUserName = 'Researcher',
  canDeleteAnyAnnotation = true,
  onAddAnnotation,
  onDeleteAnnotation,
}: AnnotationsPanelProps) {
  const [locationId, setLocationId] = useState(dataset.locations[0]?.location_id ?? '');
  const [author, setAuthor] = useState(currentUserName);
  const [status, setStatus] = useState<AnnotationStatus>('review');
  const [comment, setComment] = useState('');

  const handleCreate = () => {
    const loc = dataset.locations.find((l) => l.location_id === locationId);
    if (!comment.trim()) return;
    const ann: AnnotationRecord = {
      annotation_id: `ANN-${Date.now().toString().slice(-5)}`,
      object_id: loc?.object_id,
      location_id: loc?.location_id,
      latitude: loc?.latitude ?? 48.2082,
      longitude: loc?.longitude ?? 16.3738,
      author: author.trim() || 'Researcher',
      status,
      comment: comment.trim(),
      created_at: new Date().toISOString().slice(0, 10),
      internal_only: true,
    };
    onAddAnnotation(ann);
    setComment('');
  };

  return (
    <div className="workspace-container">
      <div className="panel-card">
        <h2>Research Annotations & Verification Notes</h2>
        <p className="panel-subtitle">
          Place internal verification remarks directly on locations. Toggle “Show Research Annotations”
          in the Explore Map filter sidebar to inspect them spatially; they stay hidden during public
          Exhibition Stories.
        </p>

        <div className="form-grid-3">
          <div>
            <label className="field-label">Attach to Location</label>
            <select
              className="select"
              value={locationId}
              onChange={(e) => setLocationId(e.target.value)}
            >
              {dataset.locations.map((l) => (
                <option key={l.location_id} value={l.location_id}>
                  {l.object_id} · {l.place_name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="field-label">Researcher / Author</label>
            <input className="input" value={author} onChange={(e) => setAuthor(e.target.value)} />
          </div>
          <div>
            <label className="field-label">Verification Status</label>
            <select
              className="select"
              value={status}
              onChange={(e) => setStatus(e.target.value as AnnotationStatus)}
            >
              {Object.entries(ANNOTATION_STATUS_META).map(([k, m]) => (
                <option key={k} value={k}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div style={{ marginTop: 12 }}>
          <label className="field-label">Note / Archival Reference</label>
          <textarea
            className="textarea"
            placeholder="e.g. Cross-check shipping manifest #1872 in museum ledger..."
            value={comment}
            onChange={(e) => setComment(e.target.value)}
          />
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 12 }}>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!comment.trim()}
            onClick={handleCreate}
          >
            <MessageSquare size={14} />
            <span>Add Research Note</span>
          </button>
        </div>
      </div>

      <div className="panel-card">
        <h3>Active Research Notes ({dataset.annotations.length})</h3>
        <div className="data-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Status</th>
                <th>Object</th>
                <th>Comment</th>
                <th>Author / Date</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {dataset.annotations.map((ann) => {
                const meta = ANNOTATION_STATUS_META[ann.status];
                return (
                  <tr key={ann.annotation_id}>
                    <td>
                      <span className="pill" style={{ background: `${meta.color}1A`, color: meta.color }}>
                        {meta.label}
                      </span>
                    </td>
                    <td className="font-mono">{ann.object_id ?? '—'}</td>
                    <td>{ann.comment}</td>
                    <td style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>
                      {ann.author} · {ann.created_at}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-sm btn-ghost"
                        disabled={!canDeleteAnyAnnotation && ann.author !== currentUserName}
                        title={
                          canDeleteAnyAnnotation || ann.author === currentUserName
                            ? 'Delete research note'
                            : 'Admin role required to delete notes by other researchers'
                        }
                        onClick={() => onDeleteAnnotation(ann.annotation_id)}
                      >
                        <Trash2 size={13} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

interface StoryBuilderPanelProps {
  dataset: DatasetState;
  onUpdateStories: (stories: StoryRecord[]) => void;
}

export function StoryBuilderPanel({ dataset, onUpdateStories }: StoryBuilderPanelProps) {
  const [selectedId, setSelectedId] = useState(dataset.stories[0]?.story_id ?? '');
  const activeStory = dataset.stories.find((s) => s.story_id === selectedId) ?? dataset.stories[0];

  const updateStory = (updated: StoryRecord) => {
    onUpdateStories(dataset.stories.map((s) => (s.story_id === updated.story_id ? updated : s)));
  };

  const handleNewStory = () => {
    const firstLoc = dataset.locations[0];
    const next: StoryRecord = {
      story_id: `STORY-${Date.now().toString().slice(-4)}`,
      title: 'Untitled Digital Exhibition',
      subtitle: 'Curated narrative tracing provenance across regions.',
      author: 'Research Curator',
      mode: 'sidecar',
      chapters: [
        {
          chapter_id: `CH-${Date.now().toString().slice(-4)}`,
          order: 1,
          heading: '1. Opening Chapter',
          subtitle: firstLoc?.place_name ?? 'Introduction',
          body: 'Describe the historical context and spatial movement of this object.',
          image_url: dataset.objects[0]?.image_url ?? '',
          object_id: firstLoc?.object_id,
          location_id: firstLoc?.location_id,
          center_lat: firstLoc?.latitude ?? 48.2082,
          center_lng: firstLoc?.longitude ?? 16.3738,
          zoom: 5.5,
          highlight_route: true,
        },
      ],
    };
    onUpdateStories([...dataset.stories, next]);
    setSelectedId(next.story_id);
  };

  const handleAddChapter = () => {
    if (!activeStory) return;
    const loc = dataset.locations[0];
    const ch: StoryChapter = {
      chapter_id: `CH-${Date.now().toString().slice(-5)}`,
      order: activeStory.chapters.length + 1,
      heading: `${activeStory.chapters.length + 1}. New Chapter`,
      subtitle: loc?.place_name ?? '',
      body: 'Write narrative text for this station...',
      object_id: loc?.object_id,
      location_id: loc?.location_id,
      center_lat: loc?.latitude ?? 48.2082,
      center_lng: loc?.longitude ?? 16.3738,
      zoom: 6,
      highlight_route: true,
    };
    updateStory({ ...activeStory, chapters: [...activeStory.chapters, ch] });
  };

  const updateChapter = (chapterId: string, patch: Partial<StoryChapter>) => {
    if (!activeStory) return;
    updateStory({
      ...activeStory,
      chapters: activeStory.chapters.map((c) => (c.chapter_id === chapterId ? { ...c, ...patch } : c)),
    });
  };

  const deleteChapter = (chapterId: string) => {
    if (!activeStory) return;
    updateStory({
      ...activeStory,
      chapters: activeStory.chapters
        .filter((c) => c.chapter_id !== chapterId)
        .map((c, idx) => ({ ...c, order: idx + 1 })),
    });
  };

  return (
    <div className="workspace-container">
      <div className="panel-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <h2>No-Code Exhibition Story Builder</h2>
            <p className="panel-subtitle" style={{ marginBottom: 0 }}>
              Design Sidecar Scrollytelling exhibitions and Guided Map Tours visually—changes appear immediately in the Exhibition Stories tab.
            </p>
          </div>
          <button type="button" className="btn btn-dark btn-sm" onClick={handleNewStory}>
            <Plus size={14} />
            <span>New Story</span>
          </button>
        </div>

        {activeStory && (
          <div style={{ marginTop: 16 }}>
            <div className="form-grid-3">
              <div>
                <label className="field-label">Select Story</label>
                <select
                  className="select"
                  value={activeStory.story_id}
                  onChange={(e) => setSelectedId(e.target.value)}
                >
                  {dataset.stories.map((s) => (
                    <option key={s.story_id} value={s.story_id}>
                      {s.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="field-label">Default Presentation Layout</label>
                <select
                  className="select"
                  value={activeStory.mode}
                  onChange={(e) => updateStory({ ...activeStory, mode: e.target.value as StoryMode })}
                >
                  <option value="sidecar">Sidecar Scrollytelling</option>
                  <option value="map_tour">Guided Map Tour</option>
                </select>
              </div>
              <div>
                <label className="field-label">Curator / Author</label>
                <input
                  className="input"
                  value={activeStory.author}
                  onChange={(e) => updateStory({ ...activeStory, author: e.target.value })}
                />
              </div>
            </div>

            <div className="form-grid-3" style={{ marginTop: 12 }}>
              <div>
                <label className="field-label">Story Title</label>
                <input
                  className="input"
                  value={activeStory.title}
                  onChange={(e) => updateStory({ ...activeStory, title: e.target.value })}
                />
              </div>
              <div>
                <label className="field-label">Subtitle</label>
                <input
                  className="input"
                  value={activeStory.subtitle}
                  onChange={(e) => updateStory({ ...activeStory, subtitle: e.target.value })}
                />
              </div>
              <div>
                <label className="field-label">Story Role Visibility</label>
                <select
                  className="select"
                  value={
                    !activeStory.visible_roles || activeStory.visible_roles.includes('viewer')
                      ? 'all'
                      : activeStory.visible_roles.includes('contributor')
                        ? 'researchers'
                        : 'admin'
                  }
                  onChange={(e) => {
                    const v = e.target.value;
                    updateStory({
                      ...activeStory,
                      visible_roles:
                        v === 'all'
                          ? ['viewer', 'contributor', 'admin']
                          : v === 'researchers'
                            ? ['contributor', 'admin']
                            : ['admin'],
                    });
                  }}
                >
                  <option value="all">Public (All Roles)</option>
                  <option value="researchers">Contributors &amp; Admin Only</option>
                  <option value="admin">Admin Only</option>
                </select>
              </div>
            </div>
          </div>
        )}
      </div>

      {activeStory && (
        <div className="panel-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <h3 style={{ display: 'flex', alignItems: 'center', gap: 7, margin: 0 }}>
              <BookOpen size={16} />
              <span>Chapters ({activeStory.chapters.length})</span>
            </h3>
            <button type="button" className="btn btn-primary btn-sm" onClick={handleAddChapter}>
              <Plus size={14} />
              <span>Add Chapter</span>
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {activeStory.chapters.map((ch) => (
              <div
                key={ch.chapter_id}
                style={{
                  padding: 16,
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--border-subtle)',
                  background: 'var(--bg-surface-soft)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <span className="pill font-mono" style={{ background: 'var(--bg-ink-panel)', color: '#fff' }}>
                    Chapter {ch.order}
                  </span>
                  <button
                    type="button"
                    className="btn btn-sm btn-ghost"
                    onClick={() => deleteChapter(ch.chapter_id)}
                  >
                    <Trash2 size={13} />
                    <span>Remove</span>
                  </button>
                </div>

                <div className="form-grid-2">
                  <div>
                    <label className="field-label">Heading</label>
                    <input
                      className="input"
                      value={ch.heading}
                      onChange={(e) => updateChapter(ch.chapter_id, { heading: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="field-label">Link to Station (Auto-Fills Map Focus)</label>
                    <select
                      className="select"
                      value={ch.location_id ?? ''}
                      onChange={(e) => {
                        const loc = dataset.locations.find((l) => l.location_id === e.target.value);
                        if (!loc) return;
                        const obj = dataset.objects.find((o) => o.object_id === loc.object_id);
                        updateChapter(ch.chapter_id, {
                          location_id: loc.location_id,
                          object_id: loc.object_id,
                          center_lat: loc.latitude ?? ch.center_lat,
                          center_lng: loc.longitude ?? ch.center_lng,
                          image_url: obj?.image_url || ch.image_url,
                        });
                      }}
                    >
                      <option value="">— Custom Camera Position —</option>
                      {dataset.locations.map((l) => (
                        <option key={l.location_id} value={l.location_id}>
                          {l.object_id} · {l.place_name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="form-grid-3" style={{ marginTop: 10 }}>
                  <div>
                    <label className="field-label">Camera Lat</label>
                    <input
                      type="number"
                      step="0.01"
                      className="input font-mono"
                      value={ch.center_lat}
                      onChange={(e) =>
                        updateChapter(ch.chapter_id, { center_lat: Number(e.target.value) })
                      }
                    />
                  </div>
                  <div>
                    <label className="field-label">Camera Lng</label>
                    <input
                      type="number"
                      step="0.01"
                      className="input font-mono"
                      value={ch.center_lng}
                      onChange={(e) =>
                        updateChapter(ch.chapter_id, { center_lng: Number(e.target.value) })
                      }
                    />
                  </div>
                  <div>
                    <label className="field-label">Zoom Level</label>
                    <input
                      type="number"
                      step="0.5"
                      min={1}
                      max={18}
                      className="input font-mono"
                      value={ch.zoom}
                      onChange={(e) =>
                        updateChapter(ch.chapter_id, { zoom: Number(e.target.value) })
                      }
                    />
                  </div>
                </div>

                <div style={{ marginTop: 10 }}>
                  <label className="field-label">Narrative Text</label>
                  <textarea
                    className="textarea"
                    value={ch.body}
                    onChange={(e) => updateChapter(ch.chapter_id, { body: e.target.value })}
                  />
                </div>
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 14 }}>
            <span style={{ fontSize: 12, color: 'var(--accent-moss)', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Save size={13} /> All story changes are saved automatically
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
