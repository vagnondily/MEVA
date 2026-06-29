create extension if not exists vector;

create table public.knowledge_documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  source_type text not null default 'text',
  chunk_count integer not null default 0,
  status text not null default 'ready',
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

grant select, insert, update, delete on public.knowledge_documents to authenticated;
grant all on public.knowledge_documents to service_role;

alter table public.knowledge_documents enable row level security;

create policy "Users manage own knowledge documents"
on public.knowledge_documents for all
using (auth.uid() = user_id) with check (auth.uid() = user_id);

create trigger knowledge_documents_set_updated_at
before update on public.knowledge_documents
for each row execute function public.set_updated_at();

create table public.knowledge_chunks (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.knowledge_documents(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  chunk_index integer not null,
  content text not null,
  embedding vector(1536) not null,
  created_at timestamptz not null default now()
);

grant select, insert, delete on public.knowledge_chunks to authenticated;
grant all on public.knowledge_chunks to service_role;

alter table public.knowledge_chunks enable row level security;

create policy "Users read own chunks"
on public.knowledge_chunks for select
using (auth.uid() = user_id);

create policy "Users insert own chunks"
on public.knowledge_chunks for insert
with check (auth.uid() = user_id);

create policy "Users delete own chunks"
on public.knowledge_chunks for delete
using (auth.uid() = user_id);

create index knowledge_chunks_embedding_idx
on public.knowledge_chunks using hnsw (embedding vector_cosine_ops);

create index knowledge_chunks_user_idx on public.knowledge_chunks (user_id);
create index knowledge_chunks_doc_idx on public.knowledge_chunks (document_id);

create or replace function public.match_knowledge_chunks(
  query_embedding vector(1536),
  match_count int default 5
)
returns table (
  id uuid,
  document_id uuid,
  document_title text,
  content text,
  similarity float
)
language sql stable security invoker
set search_path = public
as $$
  select
    c.id,
    c.document_id,
    d.title as document_title,
    c.content,
    1 - (c.embedding <=> query_embedding) as similarity
  from public.knowledge_chunks c
  join public.knowledge_documents d on d.id = c.document_id
  where c.user_id = auth.uid()
  order by c.embedding <=> query_embedding
  limit match_count;
$$;