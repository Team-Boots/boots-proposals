'use client';

import { useEffect } from 'react';

interface Props {
  documentType: 'proposal' | 'contract' | 'report';
  documentId: string;
  slug: string;
}

export default function ViewTracker({ documentType, documentId, slug }: Props) {
  useEffect(() => {
    fetch('/api/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ document_type: documentType, document_id: documentId, slug }),
    }).catch(() => {});
  }, [documentType, documentId, slug]);

  return null;
}
