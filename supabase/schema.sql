-- Nós no Mundo: banco (colar uma vez no SQL Editor do projeto nos-no-mundo)
create table if not exists public.viagens (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  destino text,
  inicio date,
  fim date,
  dados jsonb not null default '{}'::jsonb,
  criado_por uuid default auth.uid(),
  criado_em timestamptz not null default now()
);
create table if not exists public.membros (
  viagem_id uuid references public.viagens(id) on delete cascade,
  user_id uuid not null,
  primary key (viagem_id, user_id)
);
create table if not exists public.convites (
  viagem_id uuid references public.viagens(id) on delete cascade,
  email text not null,
  primary key (viagem_id, email)
);
create table if not exists public.itens (
  id uuid primary key default gen_random_uuid(),
  viagem_id uuid not null references public.viagens(id) on delete cascade,
  tipo text not null,
  dados jsonb not null default '{}'::jsonb,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index if not exists itens_viagem on public.itens (viagem_id, tipo);

create or replace function public.e_membro(v uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.membros where viagem_id = v and user_id = auth.uid())
$$;
grant execute on function public.e_membro(uuid) to authenticated;

create or replace function public.viagem_nova() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.membros (viagem_id, user_id) values (new.id, auth.uid()) on conflict do nothing;
  return new;
end $$;
drop trigger if exists viagem_nova on public.viagens;
create trigger viagem_nova after insert on public.viagens for each row execute function public.viagem_nova();

create or replace function public.aceitar_convites() returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  insert into public.membros (viagem_id, user_id)
    select c.viagem_id, auth.uid() from public.convites c
    where lower(c.email) = lower(auth.jwt() ->> 'email')
  on conflict do nothing;
  get diagnostics n = row_count;
  delete from public.convites where lower(email) = lower(auth.jwt() ->> 'email');
  return n;
end $$;
grant execute on function public.aceitar_convites() to authenticated;

create or replace function public.tocar_item() returns trigger language plpgsql as $$
begin new.atualizado_em := now(); return new; end $$;
drop trigger if exists tocar_item on public.itens;
create trigger tocar_item before update on public.itens for each row execute function public.tocar_item();

alter table public.viagens enable row level security;
alter table public.membros enable row level security;
alter table public.convites enable row level security;
alter table public.itens enable row level security;

drop policy if exists "ver viagem" on public.viagens;
create policy "ver viagem" on public.viagens for select to authenticated using (public.e_membro(id) or criado_por = auth.uid());
drop policy if exists "criar viagem" on public.viagens;
create policy "criar viagem" on public.viagens for insert to authenticated with check (criado_por = auth.uid());
drop policy if exists "editar viagem" on public.viagens;
create policy "editar viagem" on public.viagens for update to authenticated using (public.e_membro(id));
drop policy if exists "apagar viagem" on public.viagens;
create policy "apagar viagem" on public.viagens for delete to authenticated using (public.e_membro(id));

drop policy if exists "ver membros" on public.membros;
create policy "ver membros" on public.membros for select to authenticated using (public.e_membro(viagem_id));

drop policy if exists "convidar" on public.convites;
create policy "convidar" on public.convites for all to authenticated using (public.e_membro(viagem_id)) with check (public.e_membro(viagem_id));

drop policy if exists "itens da viagem" on public.itens;
create policy "itens da viagem" on public.itens for all to authenticated using (public.e_membro(viagem_id)) with check (public.e_membro(viagem_id));

grant select, insert, update, delete on public.viagens, public.membros, public.convites, public.itens to authenticated;

alter publication supabase_realtime add table public.itens;
alter publication supabase_realtime add table public.viagens;

insert into storage.buckets (id, name, public) values ('docs', 'docs', false) on conflict (id) do nothing;
drop policy if exists "docs da viagem ver" on storage.objects;
create policy "docs da viagem ver" on storage.objects for select to authenticated
  using (bucket_id = 'docs' and public.e_membro(((storage.foldername(name))[1])::uuid));
drop policy if exists "docs da viagem enviar" on storage.objects;
create policy "docs da viagem enviar" on storage.objects for insert to authenticated
  with check (bucket_id = 'docs' and public.e_membro(((storage.foldername(name))[1])::uuid));
drop policy if exists "docs da viagem apagar" on storage.objects;
create policy "docs da viagem apagar" on storage.objects for delete to authenticated
  using (bucket_id = 'docs' and public.e_membro(((storage.foldername(name))[1])::uuid));
