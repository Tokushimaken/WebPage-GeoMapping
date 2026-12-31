import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, Images, Maximize2, X } from 'lucide-react';
import type { ObjectImage } from '../../types/models';

interface ImageGalleryProps {
  images: ObjectImage[];
  title: string;
}

export function ImageGallery({ images, title }: ImageGalleryProps) {
  const [activeIdx, setActiveIdx] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  // Reset active index when switching objects
  useEffect(() => {
    setActiveIdx(0);
    setLightboxOpen(false);
  }, [images.length, images[0]?.url]);

  // Keyboard navigation inside fullscreen lightbox
  useEffect(() => {
    if (!lightboxOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxOpen(false);
      if (e.key === 'ArrowRight' && images.length > 1) {
        setActiveIdx((i) => (i + 1) % images.length);
      }
      if (e.key === 'ArrowLeft' && images.length > 1) {
        setActiveIdx((i) => (i - 1 + images.length) % images.length);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxOpen, images.length]);

  if (images.length === 0) return null;

  const safeIdx = Math.min(activeIdx, images.length - 1);
  const current = images[safeIdx];
  const hasMultiple = images.length > 1;

  const goPrev = () => setActiveIdx((i) => (i - 1 + images.length) % images.length);
  const goNext = () => setActiveIdx((i) => (i + 1) % images.length);

  return (
    <>
      <div className="detail-hero-wrap">
        <div className="gallery-stage">
          <img
            src={current.url}
            alt={current.caption || title}
            className="detail-hero-img gallery-hero-clickable"
            onClick={() => setLightboxOpen(true)}
          />

          <button
            id="gallery-open-lightbox-btn"
            type="button"
            className="gallery-expand-btn"
            onClick={() => setLightboxOpen(true)}
            title="Open fullscreen gallery lightbox"
            aria-label="Open fullscreen gallery"
          >
            <Maximize2 size={14} />
          </button>

          {hasMultiple && (
            <>
              <button
                type="button"
                className="gallery-nav-btn gallery-nav-prev"
                onClick={goPrev}
                aria-label="Previous image"
              >
                <ChevronLeft size={16} />
              </button>
              <button
                type="button"
                className="gallery-nav-btn gallery-nav-next"
                onClick={goNext}
                aria-label="Next image"
              >
                <ChevronRight size={16} />
              </button>
              <div className="gallery-counter-badge font-mono">
                <Images size={12} />
                <span>
                  {safeIdx + 1} / {images.length}
                </span>
              </div>
            </>
          )}
        </div>

        {(current.caption || current.attribution) && (
          <div className="detail-attribution">
            {current.caption && (
              <div style={{ color: 'var(--ink-primary)', fontWeight: 500, marginBottom: current.attribution ? 2 : 0 }}>
                {current.caption}
              </div>
            )}
            {current.attribution && <div>{current.attribution}</div>}
          </div>
        )}

        {hasMultiple && (
          <div className="gallery-thumbs" role="tablist" aria-label="Object photo gallery">
            {images.map((img, idx) => (
              <button
                key={img.id || `${idx}`}
                type="button"
                role="tab"
                aria-selected={idx === safeIdx}
                className={`gallery-thumb-btn${idx === safeIdx ? ' active' : ''}`}
                onClick={() => setActiveIdx(idx)}
                title={img.caption || `Image ${idx + 1}`}
              >
                <img src={img.url} alt={img.caption || `${title} view ${idx + 1}`} />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Fullscreen Lightbox Modal (portaled to body so it covers header cleanly) */}
      {lightboxOpen &&
        createPortal(
          <div
            className="lightbox-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label="Fullscreen Image Gallery"
            onClick={() => setLightboxOpen(false)}
          >
            <div className="lightbox-shell" onClick={(e) => e.stopPropagation()}>
              <div className="lightbox-topbar">
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <strong style={{ fontFamily: 'var(--font-serif)', fontSize: 17, color: '#fff' }}>
                    {title}
                  </strong>
                  {hasMultiple && (
                    <span className="pill font-mono" style={{ background: 'rgba(255,255,255,0.16)', color: '#fff' }}>
                      {safeIdx + 1} / {images.length}
                    </span>
                  )}
                </div>
                <button
                  id="lightbox-close-btn"
                  type="button"
                  className="lightbox-icon-btn"
                  onClick={() => setLightboxOpen(false)}
                  aria-label="Close fullscreen gallery"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="lightbox-stage">
                {hasMultiple && (
                  <button
                    type="button"
                    className="lightbox-arrow lightbox-arrow-left"
                    onClick={goPrev}
                    aria-label="Previous photo"
                  >
                    <ChevronLeft size={22} />
                  </button>
                )}

                <img
                  src={current.url}
                  alt={current.caption || title}
                  className="lightbox-img"
                />

                {hasMultiple && (
                  <button
                    type="button"
                    className="lightbox-arrow lightbox-arrow-right"
                    onClick={goNext}
                    aria-label="Next photo"
                  >
                    <ChevronRight size={22} />
                  </button>
                )}
              </div>

              <div className="lightbox-footer">
                <div>
                  {current.caption && (
                    <div style={{ color: '#fff', fontSize: 14, fontWeight: 500 }}>{current.caption}</div>
                  )}
                  {current.attribution && (
                    <div style={{ color: 'rgba(247,245,239,0.7)', fontSize: 12, marginTop: 2 }}>
                      {current.attribution}
                    </div>
                  )}
                </div>

                {hasMultiple && (
                  <div className="lightbox-thumb-row">
                    {images.map((img, idx) => (
                      <button
                        key={img.id || `${idx}`}
                        type="button"
                        className={`gallery-thumb-btn${idx === safeIdx ? ' active' : ''}`}
                        onClick={() => setActiveIdx(idx)}
                      >
                        <img src={img.url} alt={img.caption || `View ${idx + 1}`} />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
