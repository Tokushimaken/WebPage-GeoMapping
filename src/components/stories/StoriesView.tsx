import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Compass,
  ExternalLink,
  FileText,
  Film,
  Map as MapIcon,
  Music,
} from 'lucide-react';
import type { EnrichedLocation, StoryMode, StoryRecord } from '../../types/models';
import { MapCanvas, type MapFlyTarget } from '../map/MapCanvas';

interface StoriesViewProps {
  stories: StoryRecord[];
  enrichedLocations: EnrichedLocation[];
  onChapterViewed: (storyId: string, chapterIndex: number, heading: string) => void;
  onInspectObject: (objectId: string) => void;
}

export function StoriesView({
  stories,
  enrichedLocations,
  onChapterViewed,
  onInspectObject,
}: StoriesViewProps) {
  const [selectedStoryId, setSelectedStoryId] = useState<string>(stories[0]?.story_id ?? '');
  const activeStory = useMemo(
    () => stories.find((s) => s.story_id === selectedStoryId) ?? stories[0] ?? null,
    [stories, selectedStoryId],
  );

  const [layoutMode, setLayoutMode] = useState<StoryMode>(activeStory?.mode ?? 'sidecar');
  const [activeChapterIdx, setActiveChapterIdx] = useState<number>(0);
  const chapterRefs = useRef<Array<HTMLElement | null>>([]);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const lastTrackedChapterRef = useRef<string>('');

  useEffect(() => {
    if (!activeStory) return;
    setLayoutMode(activeStory.mode);
    setActiveChapterIdx(0);
  }, [activeStory?.story_id]);

  const sortedChapters = useMemo(
    () => (activeStory ? [...activeStory.chapters].sort((a, b) => a.order - b.order) : []),
    [activeStory],
  );

  const activeChapter = sortedChapters[activeChapterIdx] ?? sortedChapters[0] ?? null;

  // Fire GA4 custom event whenever active story chapter changes (deduplicated)
  useEffect(() => {
    if (!activeStory || !activeChapter) return;
    const key = `${activeStory.story_id}:${activeChapter.chapter_id}`;
    if (lastTrackedChapterRef.current === key) return;
    lastTrackedChapterRef.current = key;
    onChapterViewed(activeStory.story_id, activeChapterIdx + 1, activeChapter.heading);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeStory?.story_id, activeChapter?.chapter_id]);

  // IntersectionObserver for Sidecar Scrollytelling
  useEffect(() => {
    if (layoutMode !== 'sidecar' || !scrollContainerRef.current) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const idx = Number((entry.target as HTMLElement).dataset.chapterIndex);
            if (!Number.isNaN(idx)) {
              setActiveChapterIdx(idx);
            }
          }
        });
      },
      {
        root: scrollContainerRef.current,
        threshold: 0.55,
      },
    );

    chapterRefs.current.forEach((el) => {
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, [layoutMode, sortedChapters]);

  const visibleLocations = useMemo(() => {
    if (!activeChapter) return enrichedLocations;
    return enrichedLocations.filter((loc) => {
      if (loc.latitude === null || loc.longitude === null) return false;
      if (activeChapter.filter_market && loc.related_market !== activeChapter.filter_market) {
        return false;
      }
      if (activeChapter.filter_person && loc.related_person !== activeChapter.filter_person) {
        return false;
      }
      return true;
    });
  }, [enrichedLocations, activeChapter]);

  const flyTarget: MapFlyTarget | null = useMemo(() => {
    if (!activeChapter) return null;
    return {
      lat: activeChapter.center_lat,
      lng: activeChapter.center_lng,
      zoom: activeChapter.zoom,
      ts: activeChapterIdx + 1,
    };
  }, [activeChapter, activeChapterIdx]);

  const numberedTourIds = useMemo(
    () =>
      layoutMode === 'map_tour'
        ? sortedChapters.map((c) => c.location_id).filter((id): id is string => Boolean(id))
        : undefined,
    [layoutMode, sortedChapters],
  );

  if (!activeStory) {
    return (
      <div className="workspace-main">
        <div className="panel-card" style={{ maxWidth: 620, margin: '40px auto' }}>
          <h2>No Exhibition Stories Yet</h2>
          <p className="panel-subtitle">
            Switch to the Research Workspace → Story Builder to create your first Sidecar narrative or Guided Map Tour.
          </p>
        </div>
      </div>
    );
  }

  return (
    <main className="stories-shell">
      <div className="stories-topbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <BookOpen size={16} style={{ color: 'var(--accent-primary)' }} />
          <label htmlFor="story-selector" className="field-label" style={{ margin: 0 }}>
            Exhibition Story:
          </label>
          <select
            id="story-selector"
            className="select"
            style={{ width: 'auto', minWidth: 260 }}
            value={activeStory.story_id}
            onChange={(e) => setSelectedStoryId(e.target.value)}
          >
            {stories.map((s) => (
              <option key={s.story_id} value={s.story_id}>
                {s.title} ({s.chapters.length} chapters)
              </option>
            ))}
          </select>
        </div>

        <div className="mode-nav" role="group" aria-label="Story presentation format">
          <button
            id="story-mode-sidecar-btn"
            type="button"
            className={`mode-nav-btn${layoutMode === 'sidecar' ? ' active' : ''}`}
            onClick={() => setLayoutMode('sidecar')}
          >
            <BookOpen size={14} />
            <span>Sidecar Scrollytelling</span>
          </button>
          <button
            id="story-mode-tour-btn"
            type="button"
            className={`mode-nav-btn${layoutMode === 'map_tour' ? ' active' : ''}`}
            onClick={() => setLayoutMode('map_tour')}
          >
            <Compass size={14} />
            <span>Guided Map Tour</span>
          </button>
        </div>
      </div>

      {layoutMode === 'sidecar' ? (
        <div className="sidecar-layout">
          <div ref={scrollContainerRef} className="sidecar-narrative">
            <header className="story-hero-card">
              <div className="field-label" style={{ color: 'var(--accent-primary)' }}>
                Digital Exhibition · Sidecar Narrative
              </div>
              <h1>{activeStory.title}</h1>
              <p style={{ margin: '0 0 8px', color: 'var(--ink-secondary)', fontSize: 15 }}>
                {activeStory.subtitle}
              </p>
              <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                Curated by {activeStory.author} · Scroll down to travel through each provenance chapter
              </div>
            </header>

            {sortedChapters.map((ch, idx) => {
              const isActive = idx === activeChapterIdx;
              return (
                <article
                  key={ch.chapter_id}
                  ref={(el) => {
                    chapterRefs.current[idx] = el;
                  }}
                  data-chapter-index={idx}
                  className={`story-chapter-card${isActive ? ' active' : ''}`}
                  onClick={() => setActiveChapterIdx(idx)}
                >
                  {ch.image_url && (
                    <img src={ch.image_url} alt={ch.heading} className="story-chapter-img" />
                  )}
                  <div className="story-chapter-body">
                    {ch.subtitle && (
                      <div className="field-label" style={{ color: 'var(--accent-teal)' }}>
                        {ch.subtitle}
                      </div>
                    )}
                    <h2>{ch.heading}</h2>
                    <p style={{ margin: '0 0 12px', color: 'var(--ink-secondary)', lineHeight: 1.65 }}>
                      {ch.body}
                    </p>
                    {ch.image_caption && (
                      <div style={{ fontSize: 11.5, color: 'var(--ink-muted)', marginBottom: 10 }}>
                        Figure: {ch.image_caption}
                      </div>
                    )}
                    {ch.audio_url && (
                      <div style={{ margin: '10px 0' }}>
                        <div className="field-label">
                          <Music size={11} /> Audio Guide
                        </div>
                        <audio controls src={ch.audio_url} style={{ width: '100%' }} />
                      </div>
                    )}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
                      {ch.object_id && (
                        <button
                          type="button"
                          className="btn btn-sm btn-dark"
                          onClick={(e) => {
                            e.stopPropagation();
                            onInspectObject(ch.object_id!);
                          }}
                        >
                          <MapIcon size={12} />
                          <span>Inspect {ch.object_id} on Explore Map</span>
                        </button>
                      )}
                      {ch.pdf_url && (
                        <a
                          href={ch.pdf_url}
                          target="_blank"
                          rel="noreferrer"
                          className="btn btn-sm"
                          style={{ textDecoration: 'none' }}
                        >
                          <FileText size={12} />
                          <span>PDF</span>
                          <ExternalLink size={11} />
                        </a>
                      )}
                      {ch.video_url && (
                        <a
                          href={ch.video_url}
                          target="_blank"
                          rel="noreferrer"
                          className="btn btn-sm"
                          style={{ textDecoration: 'none' }}
                        >
                          <Film size={12} />
                          <span>Video</span>
                          <ExternalLink size={11} />
                        </a>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          <div className="sidecar-map">
            <MapCanvas
              locations={visibleLocations}
              showRoutes={activeChapter?.highlight_route ?? true}
              colorBy="location_type"
              selectedObjectId={activeChapter?.object_id ?? null}
              selectedLocationId={activeChapter?.location_id ?? null}
              flyTarget={flyTarget}
              onSelectLocation={(loc) => onInspectObject(loc.object_id)}
              showLegend={true}
              showBasemapSwitcher={false}
              initialCenter={
                activeChapter ? [activeChapter.center_lng, activeChapter.center_lat] : [38, 36]
              }
              initialZoom={activeChapter?.zoom ?? 4}
            />
          </div>
        </div>
      ) : (
        /* Guided Map Tour Mode */
        <div className="map-tour-layout">
          <MapCanvas
            locations={visibleLocations}
            showRoutes={activeChapter?.highlight_route ?? true}
            colorBy="location_type"
            selectedObjectId={activeChapter?.object_id ?? null}
            selectedLocationId={activeChapter?.location_id ?? null}
            flyTarget={flyTarget}
            onSelectLocation={(loc) => onInspectObject(loc.object_id)}
            showLegend={false}
            showBasemapSwitcher={true}
            numberedTourIds={numberedTourIds}
            initialCenter={
              activeChapter ? [activeChapter.center_lng, activeChapter.center_lat] : [38, 36]
            }
            initialZoom={activeChapter?.zoom ?? 4}
          />

          {activeChapter && (
            <div className="map-tour-card">
              {activeChapter.image_url && (
                <img
                  src={activeChapter.image_url}
                  alt={activeChapter.heading}
                  style={{ width: '100%', height: 190, objectFit: 'cover', display: 'block' }}
                />
              )}
              <div style={{ padding: '16px 18px 18px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span
                    className="pill font-mono"
                    style={{ background: 'var(--accent-primary)', color: '#fff' }}
                  >
                    Stop {activeChapterIdx + 1} / {sortedChapters.length}
                  </span>
                  {activeChapter.subtitle && (
                    <span style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                      {activeChapter.subtitle}
                    </span>
                  )}
                </div>
                <h2 style={{ margin: '8px 0 8px', fontSize: 20 }}>{activeChapter.heading}</h2>
                <p style={{ margin: '0 0 14px', color: 'var(--ink-secondary)', fontSize: 13.5 }}>
                  {activeChapter.body}
                </p>

                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-sm"
                    disabled={activeChapterIdx === 0}
                    onClick={() => setActiveChapterIdx((i) => Math.max(0, i - 1))}
                  >
                    <ChevronLeft size={14} />
                    <span>Previous</span>
                  </button>
                  {activeChapter.object_id && (
                    <button
                      type="button"
                      className="btn btn-sm btn-ghost"
                      onClick={() => onInspectObject(activeChapter.object_id!)}
                    >
                      Details
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    disabled={activeChapterIdx >= sortedChapters.length - 1}
                    onClick={() =>
                      setActiveChapterIdx((i) => Math.min(sortedChapters.length - 1, i + 1))
                    }
                  >
                    <span>Next Stop</span>
                    <ChevronRight size={14} />
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="map-floating-card map-tour-strip" role="navigation" aria-label="Tour stops">
            {sortedChapters.map((ch, idx) => (
              <button
                key={ch.chapter_id}
                type="button"
                className={`tour-step-pill${idx === activeChapterIdx ? ' active' : ''}`}
                onClick={() => setActiveChapterIdx(idx)}
              >
                <span className="font-mono">{idx + 1}</span>
                <span>{ch.heading.replace(/^\d+\.\s*/, '')}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </main>
  );
}
