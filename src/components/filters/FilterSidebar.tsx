import { useState } from 'react';
import { ChevronDown, ChevronRight, RotateCcw, X } from 'lucide-react';
import {
  LOCATION_TYPE_META,
  type ColorByDimension,
  type FilterState,
  type LocationType,
} from '../../types/models';
import type { ExtractedFacets, FacetOption } from '../../utils/geo';

interface FilterSidebarProps {
  open: boolean;
  filters: FilterState;
  facets: ExtractedFacets;
  canViewAnnotations?: boolean;
  onClose: () => void;
  onUpdateFilters: (patch: Partial<FilterState>, trackedAttr?: string, trackedVal?: string) => void;
  onResetFilters: () => void;
}

function toggleInArray<T>(list: T[], val: T): T[] {
  return list.includes(val) ? list.filter((x) => x !== val) : [...list, val];
}

function FacetGroup({
  title,
  options,
  selected,
  defaultOpen = true,
  onToggle,
}: {
  title: string;
  options: FacetOption[];
  selected: string[];
  defaultOpen?: boolean;
  onToggle: (value: string) => void;
}) {
  const [expanded, setExpanded] = useState(defaultOpen);
  if (options.length === 0) return null;

  return (
    <div className="facet-section">
      <button
        type="button"
        className="facet-toggle-btn"
        onClick={() => setExpanded((e) => !e)}
      >
        <span>
          {title}
          {selected.length > 0 && (
            <span style={{ color: 'var(--accent-primary)', marginLeft: 6 }}>
              ({selected.length})
            </span>
          )}
        </span>
        {expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
      </button>

      {expanded && (
        <div className="facet-list">
          {options.map((opt) => (
            <label key={opt.value} className="facet-option">
              <span className="facet-option-left">
                <input
                  type="checkbox"
                  checked={selected.includes(opt.value)}
                  onChange={() => onToggle(opt.value)}
                  style={{ accentColor: 'var(--accent-primary)' }}
                />
                <span className="facet-option-label" title={opt.value}>
                  {opt.value}
                </span>
              </span>
              <span className="facet-count">{opt.count}</span>
            </label>
          ))}
        </div>
      )}
    </div>
  );
}

export function FilterSidebar({
  open,
  filters,
  facets,
  canViewAnnotations = false,
  onClose,
  onUpdateFilters,
  onResetFilters,
}: FilterSidebarProps) {
  return (
    <aside
      className={`filter-sidebar${open ? '' : ' collapsed'}`}
      aria-label="Attribute Filter Sidebar"
      aria-hidden={!open}
    >
      <div className="filter-sidebar-header">
        <h2>Attribute Filters</h2>
        <div style={{ display: 'flex', gap: 4 }}>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onResetFilters}
            title="Reset all filters"
          >
            <RotateCcw size={13} />
            <span>Reset</span>
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={onClose}
            aria-label="Collapse filter sidebar"
          >
            <X size={15} />
          </button>
        </div>
      </div>

      <div className="filter-sidebar-scroll">
        {/* Map Display Controls */}
        <div className="facet-section">
          <div className="field-label">Color Pins By</div>
          <select
            className="select"
            value={filters.colorBy}
            onChange={(e) =>
              onUpdateFilters(
                { colorBy: e.target.value as ColorByDimension },
                'color_by',
                e.target.value,
              )
            }
          >
            <option value="location_type">Location Type</option>
            <option value="material">Material</option>
            <option value="creator_or_culture">Creator / Culture</option>
            <option value="related_market">Market / Context</option>
          </select>

          <div style={{ marginTop: 10 }}>
            <label className="toggle-row">
              <span>Show Movement Routes & Arrows</span>
              <input
                type="checkbox"
                checked={filters.showRoutes}
                onChange={(e) =>
                  onUpdateFilters({ showRoutes: e.target.checked }, 'show_routes', String(e.target.checked))
                }
                style={{ accentColor: 'var(--accent-primary)' }}
              />
            </label>
            <label className="toggle-row">
              <span>Permanent Exhibitions Only</span>
              <input
                type="checkbox"
                checked={filters.onlyPermanent}
                onChange={(e) =>
                  onUpdateFilters(
                    { onlyPermanent: e.target.checked },
                    'only_permanent',
                    String(e.target.checked),
                  )
                }
                style={{ accentColor: 'var(--accent-primary)' }}
              />
            </label>
            {canViewAnnotations && (
              <label className="toggle-row">
                <span>Show Research Annotations</span>
                <input
                  type="checkbox"
                  checked={filters.showAnnotations}
                  onChange={(e) =>
                    onUpdateFilters(
                      { showAnnotations: e.target.checked },
                      'show_annotations',
                      String(e.target.checked),
                    )
                  }
                  style={{ accentColor: 'var(--accent-teal)' }}
                />
              </label>
            )}
          </div>
        </div>

        {/* Location Types with color swatches */}
        <div className="facet-section">
          <div className="facet-toggle-btn" style={{ cursor: 'default' }}>
            <span>Location Type</span>
          </div>
          <div className="facet-list">
            {facets.locationTypes.map((lt) => {
              const meta = LOCATION_TYPE_META[lt.value];
              return (
                <label key={lt.value} className="facet-option">
                  <span className="facet-option-left">
                    <input
                      type="checkbox"
                      checked={filters.locationTypes.includes(lt.value)}
                      onChange={() =>
                        onUpdateFilters(
                          { locationTypes: toggleInArray<LocationType>(filters.locationTypes, lt.value) },
                          'location_type',
                          lt.value,
                        )
                      }
                      style={{ accentColor: meta.color }}
                    />
                    <span className="facet-dot" style={{ backgroundColor: meta.color }} />
                    <span className="facet-option-label">{meta.label}</span>
                  </span>
                  <span className="facet-count">{lt.count}</span>
                </label>
              );
            })}
          </div>
        </div>

        <FacetGroup
          title="Person / Provenance Actor"
          options={facets.persons}
          selected={filters.persons}
          defaultOpen={true}
          onToggle={(val) =>
            onUpdateFilters({ persons: toggleInArray(filters.persons, val) }, 'person', val)
          }
        />

        <FacetGroup
          title="Market / Trade Context"
          options={facets.markets}
          selected={filters.markets}
          defaultOpen={true}
          onToggle={(val) =>
            onUpdateFilters({ markets: toggleInArray(filters.markets, val) }, 'market', val)
          }
        />

        <FacetGroup
          title="Material"
          options={facets.materials}
          selected={filters.materials}
          defaultOpen={true}
          onToggle={(val) =>
            onUpdateFilters({ materials: toggleInArray(filters.materials, val) }, 'material', val)
          }
        />

        <FacetGroup
          title="Creator / Culture"
          options={facets.cultures}
          selected={filters.cultures}
          defaultOpen={false}
          onToggle={(val) =>
            onUpdateFilters({ cultures: toggleInArray(filters.cultures, val) }, 'culture', val)
          }
        />

        <FacetGroup
          title="Current Owner / Institution"
          options={facets.owners}
          selected={filters.owners}
          defaultOpen={false}
          onToggle={(val) =>
            onUpdateFilters({ owners: toggleInArray(filters.owners, val) }, 'owner', val)
          }
        />

        {/* Dynamically discovered Custom Attributes */}
        {Object.entries(facets.customAttributes).map(([attrKey, opts]) => (
          <FacetGroup
            key={attrKey}
            title={attrKey.replace(/_/g, ' ')}
            options={opts}
            selected={filters.customAttributes[attrKey] ?? []}
            defaultOpen={false}
            onToggle={(val) => {
              const curr = filters.customAttributes[attrKey] ?? [];
              onUpdateFilters(
                {
                  customAttributes: {
                    ...filters.customAttributes,
                    [attrKey]: toggleInArray(curr, val),
                  },
                },
                attrKey,
                val,
              );
            }}
          />
        ))}
      </div>
    </aside>
  );
}
