import type { UserRole } from '../types/auth';
import type { ObjectImage, ObjectRecord } from '../types/models';

export const ALL_ROLES: UserRole[] = ['viewer', 'contributor', 'admin'];

export function getEffectiveRoles(visibleRoles?: UserRole[]): UserRole[] {
  if (!visibleRoles || visibleRoles.length === 0) return ALL_ROLES;
  // Admin can always access all records
  return visibleRoles.includes('admin') ? visibleRoles : [...visibleRoles, 'admin'];
}

export function isVisibleForRole(visibleRoles: UserRole[] | undefined, role: UserRole): boolean {
  if (role === 'admin') return true;
  return getEffectiveRoles(visibleRoles).includes(role);
}

export function getVisibilitySummary(visibleRoles?: UserRole[]): {
  label: string;
  color: string;
  bg: string;
} {
  const roles = getEffectiveRoles(visibleRoles);
  if (roles.includes('viewer')) {
    return { label: 'Public (All)', color: '#3e6b4c', bg: 'rgba(62, 107, 76, 0.12)' };
  }
  if (roles.includes('contributor')) {
    return { label: 'Contributors & Admin', color: '#246468', bg: 'rgba(36, 100, 104, 0.12)' };
  }
  return { label: 'Admin Only', color: '#b44332', bg: 'rgba(180, 67, 50, 0.12)' };
}

export function getObjectGalleryImages(obj: ObjectRecord): ObjectImage[] {
  if (obj.images && obj.images.length > 0) {
    return obj.images.filter((img) => Boolean(img.url));
  }
  if (obj.image_url) {
    return [
      {
        id: `${obj.object_id}-primary`,
        url: obj.image_url,
        caption: obj.title,
        attribution: obj.image_attribution,
      },
    ];
  }
  return [];
}

/**
 * Resizes and compresses a user-uploaded image file client-side via Canvas into a compact
 * JPEG data URL so multi-image galleries work smoothly offline and on static GitHub Pages.
 */
export async function compressUploadedImage(
  file: File,
  maxDimension = 1200,
  quality = 0.82,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error(`Failed to read file "${file.name}"`));
    reader.onload = () => {
      const dataUrl = String(reader.result ?? '');
      const img = new Image();
      img.onerror = () => reject(new Error(`"${file.name}" is not a valid image.`));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          const ratio = Math.min(maxDimension / width, maxDimension / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        try {
          const compressed = canvas.toDataURL('image/jpeg', quality);
          resolve(compressed);
        } catch {
          resolve(dataUrl);
        }
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}
