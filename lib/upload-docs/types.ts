// Shared types for the Upload Docs flow (steps 1-4) on /proposals/new/upload.
// PR 1 ships the dropzone + presign + persist; downstream PRs (2-5) will extend
// the Brief shape and step events. Keep this file slim — it is imported by
// both client components and API route handlers.

export const ALLOWED_MIME_TYPES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // .docx
  'application/msword', // .doc (some browsers still send this for .docx)
  'text/plain', // .txt, .md
  'text/markdown',
  'application/rtf',
  'text/rtf',
  'text/vtt', // Zoom transcripts
  'text/html',
] as const;

export const ALLOWED_EXTENSIONS = ['pdf', 'docx', 'txt', 'md', 'rtf', 'vtt', 'html'] as const;

export const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB

export type AllowedExtension = (typeof ALLOWED_EXTENSIONS)[number];

export interface PresignRequest {
  uploadSessionId: string; // client-generated UUID v4
  filename: string;
  mimeType: string;
  byteSize: number;
}

export interface PresignResponse {
  signedUrl: string;
  token: string;
  storageKey: string;
}

export interface PersistRequest {
  uploadSessionId: string;
  storageKey: string;
  filename: string;
  mimeType: string;
  byteSize: number;
}

export interface PersistResponse {
  uploadId: string;
}

export interface ProposalUploadRow {
  id: string;
  filename: string;
  mimeType: string;
  byteSize: number;
  createdAt: string;
}

// PR 3 — from-brief response shape. The route creates a proposal + context
// and returns the new id; the client navigates to /edit/[id] where the
// editor's existing prepopulate flow takes over.
export interface FromBriefResponse {
  proposalId: string;
}
