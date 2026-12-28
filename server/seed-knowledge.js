// Seed / refresh the RAG knowledge base: embed each chunk in src/data/knowledge.js with Gemini
// and upsert it into the `knowledge` table (migration 008). Safe to re-run — rows match on slug.
// Run after editing the content:  node server/seed-knowledge.js
//
// Needs GEMINI_API_KEY and the Supabase service key in .env (server-side only).

import './env.js';
import { db } from './db.js';
import { embedText, embedReady, toVector, EMBED_DIM } from './embed.js';
import { KNOWLEDGE } from '../src/data/knowledge.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  if (!embedReady()) { console.error('GEMINI_API_KEY is not set — cannot embed.'); process.exit(1); }
  console.log(`Embedding ${KNOWLEDGE.length} chunks at ${EMBED_DIM} dims and upserting into "knowledge"…`);

  // keep the table in step with the file: drop rows whose slug is no longer present
  const live = await db.select('knowledge', {}, { select: 'slug' }).catch(() => []);
  const wanted = new Set(KNOWLEDGE.map((k) => k.slug));
  const stale = live.filter((r) => !wanted.has(r.slug)).map((r) => r.slug);
  if (stale.length) { await db.remove('knowledge', { slug: `in.(${stale.join(',')})` }); console.log(`Removed ${stale.length} stale chunk(s): ${stale.join(', ')}`); }

  let ok = 0;
  for (const k of KNOWLEDGE) {
    try {
      const vec = await embedText(`${k.title}. ${k.content}`, 'RETRIEVAL_DOCUMENT');
      await db.upsert('knowledge', { slug: k.slug, title: k.title, category: k.category, content: k.content, embedding: toVector(vec) }, 'slug');
      ok += 1;
      process.stdout.write(`  [${ok}/${KNOWLEDGE.length}] ${k.slug}\n`);
      await sleep(120); // gentle on the embedding quota
    } catch (e) {
      console.error(`  FAILED ${k.slug}: ${e.status ?? ''} ${e.message}`);
    }
  }
  console.log(`Done: ${ok}/${KNOWLEDGE.length} embedded and stored.`);
  process.exit(ok === KNOWLEDGE.length ? 0 : 2);
}

main().catch((e) => { console.error(e); process.exit(1); });
