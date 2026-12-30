import { Filter, RotateCcw, Search, Share2, X } from 'lucide-react';
import { LOCATION_TYPE_META, type FilterState, type LocationType } from '../../types/models';
import type { ExtractedFacets } from '../../utils/geo';

interface QuickFilterRibbonProps {
  filters: FilterState;
  facets: ExtractedFacets;
  filteredLocationCount: number;
  filteredObjectCount: number;
  totalLocationCount: number;
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  onUpdateFilters: (patch: Partial<FilterState>, trackedAttr?: string, trackedVal?: string) => void;
  onResetFilters: () => void;
  onShareLink: () => void;
}

export function QuickFilterRibbon({
  filters,
  facets,
  filteredLocationCount,
  filteredObjectCount,
  totalLocationCount,
  sidebarOpen,
  onToggleSidebar,
  onUpdateFilters,
  onResetFilters,
  onShareLink,
}: QuickFilterRibbonProps) {
  const activeChips: Array<{ label: string; value: string; onRemove: () => void }> = [];

  filters.locationTypes.forEach((lt) =>
    activeChips.push({
      label: 'Type',
      value: LOCATION_TYPE_META[lt].label,
      onRemove: () =>
        onUpdateFilters(
          { locationTypes: filters.locationTypes.filter((x) => x !== lt) },
          'location_type',
          `remove:${lt}`,
        ),
    }),
  );
  filters.persons.forEach((p) =>
    activeChips.push({
      label: 'Person',
      value: p,
      onRemove: () =>
        onUpdateFilters(
          { persons: filters.persons.filter((x) => x !== p) },
          'person',
          `remove:${p}`,
        ),
    }),
  );
  filters.markets.forEach((m) =>
    activeChips.push({
      label: 'Market',
      value: m,
      onRemove: () =>
        onUpdateFilters(
          { markets: filters.markets.filter((x) => x !== m) },
          'market',
          `remove:${m}`,
        ),
    }),
  );
  filters.materials.forEach((mat) =>
    activeChips.push({
      label: 'Material',
      value: mat,
      onRemove: () =>
        onUpdateFilters(
          { materials: filters.materials.filter((x) => x !== mat) },
          'material',
          `remove:${mat}`,
        ),
    }),
  );
  filters.cultures.forEach((c) =>
    activeChips.push({
      label: 'Culture',
      value: c,
      onRemove: () =>
        onUpdateFilters(
          { cultures: filters.cultures.filter((x) => x !== c) },
          'culture',
          `remove:${c}`,
        ),
    }),
  );
  filters.owners.forEach((o) =>
    activeChips.push({
      label: 'Owner',
      value: o,
      onRemove: () =>
        onUpdateFilters(
          { owners: filters.owners.filter((x) => x !== o) },
          'owner',
          `remove:${o}`,
        ),
    }),
  );
  Object.entries(filters.customAttributes).forEach(([key, vals]) =>
    vals.forEach((v) =>
      activeChips.push({
        label: key,
        value: v,
        onRemove: () =>
          onUpdateFilters(
            {
              customAttributes: {
                ...filters.customAttributes,
                [key]: vals.filter((x) => x !== v),
              },
            },
            key,
            `remove:${v}`,
          ),
      }),
    ),
  );
  if (filters.onlyPermanent) {
    activeChips.push({
      label: 'Exhibition',
      value: 'Permanent Only',
      onRemove: () => onUpdateFilters({ onlyPermanent: false }, 'permanent', 'false'),
    });
  }

  return (
    <>
      <div className="quick-filter-ribbon" role="region" aria-label="Quick attribute filters">
        <button
          id="toggle-filter-sidebar-btn"
          type="button"
          className={`btn btn-sm${sidebarOpen ? ' btn-dark' : ''}`}
          onClick={onToggleSidebar}
        >
          <Filter size={14} />
          <span>Filters</span>
          {activeChips.length > 0 && (
            <span
              className="font-mono"
              style={{
                background: 'var(--accent-primary)',
                color: '#fff',
                borderRadius: 99,
                padding: '0 6px',
                fontSize: 11,
              }}
            >
              {activeChips.length}
            </span>
          )}
        </button>

        <div className="search-box">
          <Search size={14} />
          <input
            id="map-search-input"
            type="text"
            className="input"
            placeholder="Search ID, title, Hangul, person, place..."
            value={filters.search}
            onChange={(e) => onUpdateFilters({ search: e.target.value }, 'search', e.target.value)}
          />
          {filters.search && (
            <button
              type="button"
              className="search-clear-btn"
              aria-label="Clear search"
              onClick={() => onUpdateFilters({ search: '' }, 'search', '')}
            >
              <X size={14} />
            </button>
          )}
        </div>

        <div className="quick-select-group">
          <select
            id="quick-filter-person"
            className="select quick-select"
            aria-label="Quick filter by person"
            value={filters.persons[0] ?? ''}
            onChange={(e) => {
              const val = e.target.value;
              onUpdateFilters({ persons: val ? [val] : [] }, 'person', val || 'all');
            }}
          >
            <option value="">All Persons ({facets.persons.length})</option>
            {facets.persons.map((p) => (
              <option key={p.value} value={p.value}>
                {p.value} ({p.count})
              </option>
            ))}
          </select>

          <select
            id="quick-filter-market"
            className="select quick-select"
            aria-label="Quick filter by market"
            value={filters.markets[0] ?? ''}
            onChange={(e) => {
              const val = e.target.value;
              onUpdateFilters({ markets: val ? [val] : [] }, 'market', val || 'all');
            }}
          >
            <option value="">All Markets ({facets.markets.length})</option>
            {facets.markets.map((m) => (
              <option key={m.value} value={m.value}>
                {m.value} ({m.count})
              </option>
            ))}
          </select>

          <select
            id="quick-filter-material"
            className="select quick-select"
            aria-label="Quick filter by material"
            value={filters.materials[0] ?? ''}
            onChange={(e) => {
              const val = e.target.value;
              onUpdateFilters({ materials: val ? [val] : [] }, 'material', val || 'all');
            }}
          >
            <option value="">All Materials ({facets.materials.length})</option>
            {facets.materials.map((m) => (
              <option key={m.value} value={m.value}>
                {m.value} ({m.count})
              </option>
            ))}
          </select>

          <select
            id="quick-filter-type"
            className="select quick-select"
            aria-label="Quick filter by location type"
            value={filters.locationTypes[0] ?? ''}
            onChange={(e) => {
              const val = e.target.value as LocationType | '';
              onUpdateFilters(
                { locationTypes: val ? [val] : [] },
                'location_type',
                val || 'all',
              );
            }}
          >
            <option value="">All Location Types</option>
            {facets.locationTypes.map((lt) => (
              <option key={lt.value} value={lt.value}>
                {LOCATION_TYPE_META[lt.value].label} ({lt.count})
              </option>
            ))}
          </select>
        </div>

        <div className="ribbon-stats">
          <span className="stat-badge">
            <strong className="font-mono">{filteredLocationCount}</strong>
            <span>/ {totalLocationCount} points</span>
            <span style={{ color: 'var(--border-strong)' }}>·</span>
            <strong className="font-mono">{filteredObjectCount}</strong>
            <span>objects</span>
          </span>
          <button
            id="share-filtered-view-btn"
            type="button"
            className="btn btn-sm"
            onClick={onShareLink}
            title="Copy shareable link with active filters"
          >
            <Share2 size={13} />
            <span>Share View</span>
          </button>
        </div>
      </div>

      {activeChips.length > 0 && (
        <div className="active-chips-bar">
          <span style={{ color: 'var(--ink-muted)', fontWeight: 600 }}>Active Pre-Selection:</span>
          {activeChips.map((chip, idx) => (
            <span key={`${chip.label}-${chip.value}-${idx}`} className="filter-chip">
              <strong>{chip.label}</strong>
              <span>{chip.value}</span>
              <button type="button" onClick={chip.onRemove} aria-label={`Remove ${chip.value}`}>
                <X size={12} />
              </button>
            </span>
          ))}
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onResetFilters}
            style={{ marginLeft: 'auto' }}
          >
            <RotateCcw size={12} />
            <span>Reset All</span>
          </button>
        </div>
      )}
    </>
  );
}
