import { getConfig } from '../config';
import type { EmbedResponse } from './types';

export async function embedBatch(texts: string[]): Promise<EmbedResponse> {
  const config = getConfig();
  if (!config.BOOTS_BRAIN_URL || !config.BRAIN_API_SECRET) {
    throw new Error('BOOTS_BRAIN_URL and BRAIN_API_SECRET required for embeddings');
  }

  const allEmbeddings: number[][] = [];
  let model = '';
  let dim = 0;
  const batchSize = config.EMBEDDING_BATCH_SIZE;

  for (let i = 0; i < texts.length; i += batchSize) {
    const batch = texts.slice(i, i + batchSize);
    const res = await fetch(`${config.BOOTS_BRAIN_URL}/internal/embed`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Brain-Secret': config.BRAIN_API_SECRET,
      },
      body: JSON.stringify({ texts: batch }),
    });

    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new Error(`Brain /internal/embed failed: ${res.status} ${body.slice(0, 200)}`);
    }

    const data = (await res.json()) as EmbedResponse;
    allEmbeddings.push(...data.embeddings);
    model = data.model;
    dim = data.dim;
  }

  return { embeddings: allEmbeddings, model, dim };
}

export async function embedSingle(text: string): Promise<{ embedding: number[]; model: string }> {
  const result = await embedBatch([text]);
  return { embedding: result.embeddings[0], model: result.model };
}
