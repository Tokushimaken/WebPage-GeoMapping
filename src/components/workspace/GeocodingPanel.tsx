import { useState } from 'react';
import { CheckCircle2, Compass, Loader2, MapPin, Search } from 'lucide-react';
import { batchGeocodeLocations, geocodeAddress } from '../../services/geocoding';
import type { LocationRecord } from '../../types/models';

interface GeocodingPanelProps {
  locations: LocationRecord[];
  onUpdateLocations: (next: LocationRecord[]) => void;
}

export function GeocodingPanel({ locations, onUpdateLocations }: GeocodingPanelProps) {
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0, label: '' });
  const [testQuery, setTestQuery] = useState('');
  const [testResult, setTestResult] = useState<string | null>(null);
  const [summary, setSummary] = useState<string | null>(null);

  const missingCoords = locations.filter((l) => l.latitude === null || l.longitude === null);

  const handleBatchGeocode = async () => {
    setRunning(true);
    setSummary(null);
    const hits = await batchGeocodeLocations(locations, (done, total, label) => {
      setProgress({ done, total, label });
    });

    if (hits.size > 0) {
      const updated = locations.map((loc) => {
        const hit = hits.get(loc.location_id);
        if (!hit) return loc;
        return {
          ...loc,
          latitude: Number(hit.latitude.toFixed(5)),
          longitude: Number(hit.longitude.toFixed(5)),
          coord_precision: hit.precision,
        };
      });
      onUpdateLocations(updated);
      setSummary(`Successfully geocoded and saved coordinates for ${hits.size} location(s).`);
    } else {
      setSummary('No new coordinates were resolved. Try refining addresses with postal codes and country names.');
    }
    setRunning(false);
  };

  const handleTestLookup = async () => {
    if (!testQuery.trim()) return;
    setTestResult('Searching OpenStreetMap Nominatim / Photon...');
    const hit = await geocodeAddress(testQuery);
    if (hit) {
      setTestResult(
        `Matched (${hit.provider}, ${hit.precision}): ${hit.latitude.toFixed(5)}, ${hit.longitude.toFixed(5)} — ${hit.displayName}`,
      );
    } else {
      setTestResult('No match found. Add postal code, city, and country or enter coordinates manually.');
    }
  };

  return (
    <div className="workspace-container">
      <div className="panel-card">
        <h2>Automatic Geocoding Assistant</h2>
        <p className="panel-subtitle">
          Automatically resolves full addresses (with postal code & country) into WGS84 Latitude/Longitude
          using OpenStreetMap Nominatim with Photon fallback. Resolved coordinates are permanently stored
          in your dataset so no live API dependency remains for visitors.
        </p>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, marginBottom: 14 }}>
          <div className="stat-badge">
            <MapPin size={14} style={{ color: 'var(--accent-primary)' }} />
            <span>
              <strong>{missingCoords.length}</strong> of {locations.length} locations missing coordinates
            </span>
          </div>

          <button
            type="button"
            className="btn btn-primary"
            disabled={running || missingCoords.length === 0}
            onClick={() => void handleBatchGeocode()}
          >
            {running ? <Loader2 size={14} /> : <Compass size={14} />}
            <span>
              {running
                ? `Geocoding ${progress.done}/${progress.total}...`
                : `Batch Geocode Missing (${missingCoords.length})`}
            </span>
          </button>
        </div>

        {running && (
          <div className="notice-box notice-info" style={{ marginBottom: 12 }}>
            <div>
              Resolving: <strong>{progress.label}</strong> ({progress.done}/{progress.total})
            </div>
          </div>
        )}

        {summary && (
          <div className="notice-box notice-info" style={{ marginBottom: 12 }}>
            <CheckCircle2 size={16} style={{ flexShrink: 0, marginTop: 2 }} />
            <div>{summary}</div>
          </div>
        )}

        {missingCoords.length === 0 ? (
          <div className="notice-box notice-info">
            <CheckCircle2 size={16} style={{ flexShrink: 0, marginTop: 2 }} />
            <div>
              All {locations.length} locations currently have valid WGS84 coordinates and are visible on the map.
            </div>
          </div>
        ) : (
          <div className="data-table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Location ID</th>
                  <th>Object ID</th>
                  <th>Place Name</th>
                  <th>Address</th>
                </tr>
              </thead>
              <tbody>
                {missingCoords.map((loc) => (
                  <tr key={loc.location_id}>
                    <td className="font-mono">{loc.location_id}</td>
                    <td className="font-mono">{loc.object_id}</td>
                    <td>{loc.place_name}</td>
                    <td>{loc.address || <em>No address provided</em>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="panel-card">
        <h3>Quick Address Test Lookup</h3>
        <p className="panel-subtitle">
          Test any museum address or historical place name before entering it into your master sheet.
        </p>
        <div style={{ display: 'flex', gap: 8 }}>
          <input
            type="text"
            className="input"
            placeholder="e.g. Heldenplatz, 1010 Wien, Austria"
            value={testQuery}
            onChange={(e) => setTestQuery(e.target.value)}
          />
          <button type="button" className="btn btn-dark" onClick={() => void handleTestLookup()}>
            <Search size={14} />
            <span>Lookup</span>
          </button>
        </div>
        {testResult && (
          <div className="font-mono" style={{ marginTop: 10, fontSize: 12, color: 'var(--ink-secondary)' }}>
            {testResult}
          </div>
        )}
      </div>
    </div>
  );
}
