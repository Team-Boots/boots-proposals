import { describe, it, expect } from 'vitest';
import { normalizeDriveFile } from '../../../src/integrations/google-drive';
import type { RawItem } from '../../../src/integrations/types';

describe('Google Drive field mapping', () => {
  it('normalizes a drive file with exported text', () => {
    const item: RawItem = {
      externalId: 'gdrive-601',
      documentType: 'google_drive.doc',
      normalizedText: '',
      payload: {
        id: 'gdrive-601',
        name: 'Project Requirements.gdoc',
        mimeType: 'application/vnd.google-apps.document',
        exported_text:
          'Scope: Implement warehouse automation system.',
      },
    };
    const text = normalizeDriveFile(item);
    expect(text).toContain('Project Requirements');
    expect(text).toContain('warehouse automation');
  });

  it('handles file without exported_text', () => {
    const item: RawItem = {
      externalId: 'gdrive-602',
      documentType: 'google_drive.sheet',
      normalizedText: '',
      payload: {
        id: 'gdrive-602',
        name: 'Budget.xlsx',
        mimeType: 'application/vnd.google-apps.spreadsheet',
      },
    };
    const text = normalizeDriveFile(item);
    expect(text).toContain('Budget.xlsx');
  });
});
