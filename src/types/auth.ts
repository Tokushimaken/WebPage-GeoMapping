export type UserRole = 'viewer' | 'contributor' | 'admin';

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  institution?: string;
  created_at: string;
  /** Optional local demo passcode (Phase 1/2a local-only; replaced by real auth in Phase 2b) */
  passcode?: string;
}

export interface RolePermissions {
  canViewExplore: boolean;
  canViewStories: boolean;
  canViewAnnotations: boolean;
  canAccessWorkspace: boolean;
  canEditObjectsAndLocations: boolean;
  canDeleteObjectsAndLocations: boolean;
  canImportMerge: boolean;
  canImportReplace: boolean;
  canRunGeocoding: boolean;
  canAddAnnotations: boolean;
  canDeleteAnyAnnotation: boolean;
  canEditStories: boolean;
  canManageAnalyticsAndPublish: boolean;
  canResetDataset: boolean;
  canManageAccounts: boolean;
}

export const ROLE_META: Record<
  UserRole,
  {
    label: string;
    shortLabel: string;
    description: string;
    color: string;
    badgeBg: string;
  }
> = {
  viewer: {
    label: 'Viewer (Public)',
    shortLabel: 'Viewer',
    description: 'Read-only access to Explore Map, filters, timeline, and Exhibition Stories.',
    color: '#4e5b66',
    badgeBg: '#eee9de',
  },
  contributor: {
    label: 'Contributor',
    shortLabel: 'Contributor',
    description:
      'Can add & edit objects/geo-points, merge CSV/Excel imports, run geocoding, and add research notes.',
    color: '#246468',
    badgeBg: 'rgba(36, 100, 104, 0.12)',
  },
  admin: {
    label: 'Admin (Curator)',
    shortLabel: 'Admin',
    description:
      'Full access including deletions, dataset replacement, Story Builder, GA4 & publishing, and user accounts.',
    color: '#b44332',
    badgeBg: 'rgba(180, 67, 50, 0.12)',
  },
};

export function getRolePermissions(role: UserRole): RolePermissions {
  switch (role) {
    case 'admin':
      return {
        canViewExplore: true,
        canViewStories: true,
        canViewAnnotations: true,
        canAccessWorkspace: true,
        canEditObjectsAndLocations: true,
        canDeleteObjectsAndLocations: true,
        canImportMerge: true,
        canImportReplace: true,
        canRunGeocoding: true,
        canAddAnnotations: true,
        canDeleteAnyAnnotation: true,
        canEditStories: true,
        canManageAnalyticsAndPublish: true,
        canResetDataset: true,
        canManageAccounts: true,
      };
    case 'contributor':
      return {
        canViewExplore: true,
        canViewStories: true,
        canViewAnnotations: true,
        canAccessWorkspace: true,
        canEditObjectsAndLocations: true,
        canDeleteObjectsAndLocations: false,
        canImportMerge: true,
        canImportReplace: false,
        canRunGeocoding: true,
        canAddAnnotations: true,
        canDeleteAnyAnnotation: false,
        canEditStories: false,
        canManageAnalyticsAndPublish: false,
        canResetDataset: false,
        canManageAccounts: false,
      };
    case 'viewer':
    default:
      return {
        canViewExplore: true,
        canViewStories: true,
        canViewAnnotations: false,
        canAccessWorkspace: false,
        canEditObjectsAndLocations: false,
        canDeleteObjectsAndLocations: false,
        canImportMerge: false,
        canImportReplace: false,
        canRunGeocoding: false,
        canAddAnnotations: false,
        canDeleteAnyAnnotation: false,
        canEditStories: false,
        canManageAnalyticsAndPublish: false,
        canResetDataset: false,
        canManageAccounts: false,
      };
  }
}
