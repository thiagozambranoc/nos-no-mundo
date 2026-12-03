-- Notificações (Web Push). Rodar uma vez no SQL Editor do Supabase.
create table if not exists public.push_inscricoes (
  endpoint text primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  inscricao jsonb not null,
  aparelho text,
  desativado boolean not null default false,
  criado_em timestamptz not null default now()
);
alter table public.push_inscricoes enable row level security;
drop policy if exists "minhas inscricoes" on public.push_inscricoes;
create policy "minhas inscricoes" on public.push_inscricoes for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.push_inscricoes to authenticated;

-- Chaves do envio: só o servidor (chave secreta) lê. Ninguém do app tem acesso.
create table if not exists public.config (chave text primary key, valor jsonb not null);
alter table public.config enable row level security;
