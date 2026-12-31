import type { UserRole } from './auth';

export type LocationType =
  | 'discovery'
  | 'creation'
  | 'market'
  | 'exhibition'
  | 'collection';

export type CoordinatePrecision = 'exact' | 'city' | 'region' | 'approximate';

export type AnnotationStatus = 'open' | 'review' | 'verified';

export type ColorByDimension = 'location_type' | 'material' | 'creator_or_culture' | 'related_market';

export type AppViewMode = 'explore' | 'stories' | 'workspace';

export type StoryMode = 'sidecar' | 'map_tour';

export interface ObjectImage {
  id: string;
  url: string;
  caption?: string;
  attribution?: string;
}

export interface ObjectRecord {
  object_id: string;
  title: string;
  title_original?: string;
  creation_year_display: string;
  creation_year_num: number;
  material: string;
  creator_or_culture: string;
  current_owner: string;
  description: string;
  image_url: string;
  image_attribution?: string;
  /** Multiple gallery images (first image mirrors image_url for full backward compatibility) */
  images?: ObjectImage[];
  pdf_url?: string;
  audio_url?: string;
  video_url?: string;
  /** Roles allowed to view this object (defaults to all roles if omitted) */
  visible_roles?: UserRole[];
  /** Flexible user-maintainable key/value attributes that automatically become filterable */
  custom_attributes: Record<string, string>;
}

export interface LocationRecord {
  location_id: string;
  object_id: string;
  sequence_order: number;
  location_type: LocationType;
  place_name: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  coord_precision: CoordinatePrecision;
  /** ISO format YYYY-MM-DD */
  date_start?: string;
  /** ISO format YYYY-MM-DD */
  date_end?: string;
  is_permanent?: boolean;
  /** Filterable provenance actor / collector / trader / researcher */
  related_person?: string;
  /** Filterable market / trading context / auction house */
  related_market?: string;
  notes?: string;
}

export interface AnnotationRecord {
  annotation_id: string;
  object_id?: string;
  location_id?: string;
  latitude: number;
  longitude: number;
  author: string;
  status: AnnotationStatus;
  comment: string;
  created_at: string;
  internal_only: boolean;
}

export interface StoryChapter {
  chapter_id: string;
  order: number;
  heading: string;
  subtitle?: string;
  body: string;
  image_url?: string;
  image_caption?: string;
  audio_url?: string;
  video_url?: string;
  pdf_url?: string;
  object_id?: string;
  location_id?: string;
  center_lat: number;
  center_lng: number;
  zoom: number;
  highlight_route?: boolean;
  filter_person?: string;
  filter_market?: string;
}

export interface StoryRecord {
  story_id: string;
  title: string;
  subtitle: string;
  author: string;
  mode: StoryMode;
  /** Roles allowed to view this story (defaults to all roles if omitted) */
  visible_roles?: UserRole[];
  chapters: StoryChapter[];
}

export interface DatasetState {
  version: string;
  updated_at: string;
  objects: ObjectRecord[];
  locations: LocationRecord[];
  annotations: AnnotationRecord[];
  stories: StoryRecord[];
}

export interface FilterState {
  search: string;
  locationTypes: LocationType[];
  persons: string[];
  markets: string[];
  materials: string[];
  cultures: string[];
  owners: string[];
  /** key -> selected values */
  customAttributes: Record<string, string[]>;
  yearMin: number;
  yearMax: number;
  onlyPermanent: boolean;
  showRoutes: boolean;
  showAnnotations: boolean;
  colorBy: ColorByDimension;
}

export interface EnrichedLocation extends LocationRecord {
  object: ObjectRecord;
}

export interface ImportValidationIssue {
  row: number;
  level: 'error' | 'warning';
  message: string;
}

export interface ImportPreviewResult {
  objects: ObjectRecord[];
  locations: LocationRecord[];
  issues: ImportValidationIssue[];
  sourceFormat: 'csv-flat' | 'csv-objects' | 'csv-locations' | 'xlsx' | 'geojson' | 'json';
  hasUtf8SpecialChars: boolean;
}

export const LOCATION_TYPE_META: Record<
  LocationType,
  { label: string; color: string; short: string }
> = {
  creation: { label: 'Creation / Origin', color: '#246468', short: 'CR' },
  discovery: { label: 'Historical Discovery', color: '#B44332', short: 'DI' },
  market: { label: 'Market / Trade', color: '#B38025', short: 'MK' },
  exhibition: { label: 'Exhibition', color: '#2E4A7D', short: 'EX' },
  collection: { label: 'Collection / Archive', color: '#3E6B4C', short: 'CO' },
};

export const ANNOTATION_STATUS_META: Record<
  AnnotationStatus,
  { label: string; color: string }
> = {
  open: { label: 'Open Inquiry', color: '#B44332' },
  review: { label: 'Needs Verification', color: '#B38025' },
  verified: { label: 'Verified', color: '#3E6B4C' },
};
