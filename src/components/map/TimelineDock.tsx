import { useEffect, useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';

interface TimelineDockProps {
  minBound: number;
  maxBound: number;
  yearMin: number;
  yearMax: number;
  drawerOpen?: boolean;
  onChange: (yearMin: number, yearMax: number) => void;
}

function formatHistoricalYear(year: number): string {
  if (year < 0) return `${Math.abs(year)} BCE`;
  return `${year} CE`;
}

export function TimelineDock({
  minBound,
  maxBound,
  yearMin,
  yearMax,
  drawerOpen = false,
  onChange,
}: TimelineDockProps) {
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing) return;
    const step = Math.max(10, Math.round((maxBound - minBound) / 36));
    const timer = window.setInterval(() => {
      onChange(minBound, yearMax + step >= maxBound ? maxBound : yearMax + step);
      if (yearMax + step >= maxBound) {
        setPlaying(false);
      }
    }, 650);
    return () => window.clearInterval(timer);
  }, [playing, minBound, maxBound, yearMax, onChange]);

  const handleTogglePlay = () => {
    if (!playing && yearMax >= maxBound) {
      onChange(minBound, Math.min(maxBound, minBound + Math.round((maxBound - minBound) / 8)));
    }
    setPlaying((p) => !p);
  };

  return (
    <div
      className={`map-floating-card timeline-dock${drawerOpen ? ' drawer-shifted' : ''}`}
      role="region"
      aria-label="Chronological Timeline Filter"
    >
      <button
        id="timeline-play-btn"
        type="button"
        className={`btn btn-sm${playing ? ' btn-primary' : ' btn-dark'}`}
        onClick={handleTogglePlay}
        title="Animate object biographies chronologically"
      >
        {playing ? <Pause size={13} /> : <Play size={13} />}
        <span>{playing ? 'Pause' : 'Play'}</span>
      </button>

      <div className="timeline-meta">
        <div className="timeline-label">Chronology (Creation)</div>
        <div className="timeline-range-val">
          {formatHistoricalYear(yearMin)} – {formatHistoricalYear(yearMax)}
        </div>
      </div>

      <div className="timeline-sliders">
        <input
          type="range"
          aria-label="Start year"
          min={minBound}
          max={maxBound}
          step={10}
          value={yearMin}
          onChange={(e) => {
            const v = Number(e.target.value);
            onChange(Math.min(v, yearMax), yearMax);
          }}
        />
        <input
          type="range"
          aria-label="End year"
          min={minBound}
          max={maxBound}
          step={10}
          value={yearMax}
          onChange={(e) => {
            const v = Number(e.target.value);
            onChange(yearMin, Math.max(v, yearMin));
          }}
        />
      </div>

      {(yearMin !== minBound || yearMax !== maxBound) && (
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => {
            setPlaying(false);
            onChange(minBound, maxBound);
          }}
          title="Reset timeline range"
        >
          <RotateCcw size={13} />
        </button>
      )}
    </div>
  );
}
