import type { RawItem } from './types';

interface DriveFile {
  id: string;
  name?: string;
  mimeType?: string;
  modifiedTime?: string;
  exported_text?: string;
}

export function normalizeDriveFile(item: RawItem): string {
  const p = item.payload as unknown as DriveFile;
  const parts = [p.name, p.mimeType, p.exported_text?.slice(0, 2000)].filter(Boolean);
  return parts.join(' | ');
}

export const DRIVE_METHODS = ['files'] as const;
