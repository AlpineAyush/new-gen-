-- 008_knowledge.sql
-- RAG knowledge base for the symptom-guide agent: hospital facts (timings, test prep,
-- admission, insurance, services) stored as text chunks with Gemini embeddings, searched
-- by cosine similarity via pgvector. The medical/operational content in src/data/knowledge.js
-- must be reviewed by the hospital before launch. Seed with: node server/seed-knowledge.js

create extension if not exists vector;

create table if not exists public.knowledge (
  id         uuid primary key default gen_random_uuid(),
  slug       text unique not null,
  title      text not null,
  category   text not null,
  content    text not null,
  embedding  vector(768),
  updated_at timestamptz not null default now()
);

-- Only the server (service key, which bypasses RLS) reads and writes this, like every other table.
alter table public.knowledge enable row level security;

create index if not exists knowledge_embedding_idx
  on public.knowledge using hnsw (embedding vector_cosine_ops);

drop trigger if exists t_knowledge on public.knowledge;
create trigger t_knowledge before update on public.knowledge
  for each row execute function public.touch_updated_at();

-- Top-k semantic search by cosine similarity. Called by the server over PostgREST RPC.
create or replace function public.match_knowledge(query_embedding vector(768), match_count int default 4)
returns table (slug text, title text, category text, content text, similarity double precision)
language sql
stable
as $$
  select k.slug, k.title, k.category, k.content,
         1 - (k.embedding <=> query_embedding) as similarity
  from public.knowledge k
  where k.embedding is not null
  order by k.embedding <=> query_embedding
  limit greatest(1, least(match_count, 10));
$$;
