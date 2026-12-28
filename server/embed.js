// Text embeddings for the RAG knowledge base (Google Gemini).
// Shared by the seed script (server/seed-knowledge.js) and the agent's search_knowledge tool (server/guide.js).
// Uses the same GEMINI_API_KEY as the guide; the model lives server-side only, never VITE_.

const GEMINI = 'https://generativelanguage.googleapis.com/v1beta';
const MODEL = (process.env.GEMINI_EMBED_MODEL || 'gemini-embedding-001').replace(/^models\//, '');
export const EMBED_DIM = 768; // must match the vector(768) column in migration 008

const key = () => (process.env.GEMINI_API_KEY || '').trim();
export const embedReady = () => !!key();

// A pgvector text literal: "[0.12,0.34,...]" — what PostgREST sends for a vector column / RPC arg.
export const toVector = (values) => `[${values.join(',')}]`;

/**
 * Embed one piece of text. taskType should be 'RETRIEVAL_DOCUMENT' when indexing knowledge,
 * and 'RETRIEVAL_QUERY' when embedding a user's question — this is what makes retrieval accurate.
 * Returns a plain number[] of length EMBED_DIM. Throws Error with .status on failure.
 */
export async function embedText(text, taskType = 'RETRIEVAL_QUERY') {
  const body = {
    model: `models/${MODEL}`,
    content: { parts: [{ text: String(text ?? '').slice(0, 8000) }] },
    outputDimensionality: EMBED_DIM,
    ...(taskType ? { taskType } : {}),
  };
  let res;
  try {
    res = await fetch(`${GEMINI}/models/${encodeURIComponent(MODEL)}:embedContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key() },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    const e = new Error('embedding service unreachable'); e.status = 0; throw e;
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) { const e = new Error(data?.error?.message || 'embedding failed'); e.status = res.status; throw e; }
  const values = data?.embedding?.values;
  if (!Array.isArray(values) || values.length !== EMBED_DIM) { const e = new Error('unexpected embedding shape'); e.status = 502; throw e; }
  return values;
}
