import { SAMPLE_DATASET } from '../data/sampleDataset';
import type { DatasetState } from '../types/models';

const STORAGE_KEY = 'dob_geomapping_dataset_v4';

/**
 * DataRepository abstracts persistence so Phase 1 (GitHub Pages static JSON + LocalStorage)
 * can later be upgraded to Phase 2 (Supabase / PostgreSQL+PostGIS or Firebase) without rewriting UI.
 */
export interface IDataRepository {
  load(): Promise<DatasetState>;
  save(state: DatasetState): Promise<void>;
  reset(): Promise<DatasetState>;
}

export class StaticLocalDataRepository implements IDataRepository {
  async load(): Promise<DatasetState> {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as DatasetState;
        if (parsed && Array.isArray(parsed.objects) && Array.isArray(parsed.locations)) {
          return parsed;
        }
      }
    } catch {
      // Fallback to published static file or bundled sample dataset
    }

    try {
      const res = await fetch('./data/dataset.json', { cache: 'no-cache' });
      if (res.ok) {
        const remote = (await res.json()) as DatasetState;
        if (remote && Array.isArray(remote.objects) && Array.isArray(remote.locations)) {
          return remote;
        }
      }
    } catch {
      // Expected if no custom public/data/dataset.json has been published yet
    }

    return structuredClone(SAMPLE_DATASET);
  }

  async save(state: DatasetState): Promise<void> {
    const next: DatasetState = {
      ...state,
      updated_at: new Date().toISOString(),
    };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch (err) {
      console.warn('Could not persist dataset to localStorage:', err);
    }
  }

  async reset(): Promise<DatasetState> {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
    return structuredClone(SAMPLE_DATASET);
  }
}

export const dataRepository: IDataRepository = new StaticLocalDataRepository();
