begin;

create table public.perfis (
  id uuid primary key default auth.uid() references auth.users on delete cascade,
  nome text not null default '' check (length(nome) <= 80),
  foto text check (split_part(foto, '/', 1) = id::text)
);

create table public.fichas (
  id uuid primary key,
  dono uuid not null default auth.uid() references auth.users on delete cascade,
  dados jsonb not null check (jsonb_typeof(dados) = 'object'),
  foto text check (split_part(foto, '/', 1) = dono::text),
  favorita boolean not null default false,
  arquivada boolean not null default false,
  atualizada_em bigint not null,
  versao uuid not null default gen_random_uuid(),
  unique (dono, id)
);

create table public.colecoes (
  id uuid primary key,
  dono uuid not null default auth.uid() references auth.users on delete cascade,
  nome text not null check (btrim(nome) <> ''),
  unique (dono, id)
);

create table public.colecao_fichas (
  dono uuid not null default auth.uid(),
  colecao_id uuid not null,
  ficha_id uuid not null,
  primary key (colecao_id, ficha_id),
  foreign key (dono, colecao_id) references public.colecoes(dono, id) on delete cascade,
  foreign key (dono, ficha_id) references public.fichas(dono, id) on delete cascade
);

alter table public.perfis enable row level security;
alter table public.fichas enable row level security;
alter table public.colecoes enable row level security;
alter table public.colecao_fichas enable row level security;
revoke all on public.perfis, public.fichas, public.colecoes, public.colecao_fichas from public, anon, authenticated;
grant select, insert, update on public.perfis to authenticated;
grant select, insert, update, delete on public.fichas, public.colecoes, public.colecao_fichas to authenticated;

create policy proprio_perfil on public.perfis for all to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy minhas_fichas on public.fichas for all to authenticated
  using (dono = (select auth.uid())) with check (dono = (select auth.uid()));
create policy minhas_colecoes on public.colecoes for all to authenticated
  using (dono = (select auth.uid())) with check (dono = (select auth.uid()));
create policy meus_vinculos on public.colecao_fichas for all to authenticated
  using (dono = (select auth.uid())) with check (dono = (select auth.uid()));

insert into public.perfis(id) select id from auth.users;
create function public.iniciar_perfil() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.perfis(id) values (new.id) on conflict do nothing;
  return new;
end $$;
revoke execute on function public.iniciar_perfil() from public, anon, authenticated;
create trigger novo_perfil after insert on auth.users
  for each row execute function public.iniciar_perfil();

insert into storage.buckets(id, name, public, allowed_mime_types)
  values ('gatalogo-fotos', 'gatalogo-fotos', false,
    array['image/jpeg','image/png','image/webp','image/gif','image/avif','image/bmp']);
create policy minhas_imagens on storage.objects for all to authenticated
  using (bucket_id = 'gatalogo-fotos' and split_part(name, '/', 1) = (select auth.uid())::text)
  with check (bucket_id = 'gatalogo-fotos' and split_part(name, '/', 1) = (select auth.uid())::text);

-- Cada sala tem um mestre. O convite é visível apenas para ele.
create table public.salas (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (length(btrim(nome)) between 1 and 80),
  mestre uuid not null default auth.uid() references auth.users on delete cascade,
  convite uuid not null unique default gen_random_uuid()
);
create table public.sala_membros (
  sala_id uuid references public.salas on delete cascade,
  jogador uuid references auth.users on delete cascade,
  primary key (sala_id, jogador)
);
create table public.sala_fichas (
  sala_id uuid not null,
  jogador uuid not null default auth.uid(),
  ficha_id uuid not null,
  primary key (sala_id, ficha_id),
  foreign key (sala_id, jogador) references public.sala_membros on delete cascade,
  foreign key (jogador, ficha_id) references public.fichas(dono, id) on delete cascade
);
alter table public.salas enable row level security;
alter table public.sala_membros enable row level security;
alter table public.sala_fichas enable row level security;
revoke all on public.salas, public.sala_membros, public.sala_fichas from public, anon, authenticated;
grant select, insert (nome) on public.salas to authenticated;
grant select, delete on public.sala_membros to authenticated;
grant select, insert, delete on public.sala_fichas to authenticated;
create policy salas_do_mestre on public.salas for all to authenticated
  using (mestre = (select auth.uid())) with check (mestre = (select auth.uid()));
create policy participacoes on public.sala_membros for all to authenticated
  using (jogador = (select auth.uid()));
create policy vinculos_na_sala on public.sala_fichas for all to authenticated
  using (jogador = (select auth.uid())) with check (jogador = (select auth.uid()));

create function public.entrar_sala(codigo uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare destino uuid;
begin
  select id into destino from public.salas where convite = codigo and mestre <> auth.uid();
  if destino is null then raise exception 'Convite inválido'; end if;
  insert into public.sala_membros values (destino, auth.uid()) on conflict do nothing;
  return destino;
end $$;

create function public.minhas_salas() returns table(id uuid, nome text, convite uuid)
language sql stable security definer set search_path = '' as $$
  select s.id, s.nome, case when s.mestre = auth.uid() then s.convite end
  from public.salas s where s.mestre = auth.uid() or exists (
    select from public.sala_membros m where m.sala_id = s.id and m.jogador = auth.uid()
  ) order by s.nome
$$;

create function public.fichas_da_sala(sala uuid)
returns table(id uuid, minha boolean, dados jsonb, foto text)
language sql stable security definer set search_path = '' as $$
  select f.id, f.dono = auth.uid(),
    case when s.mestre = auth.uid() or f.dono = auth.uid() then f.dados
      else jsonb_build_object('personagemInfos', jsonb_build_object(
        'nome', f.dados #>> '{personagemInfos,nome}', 'cr', f.dados #>> '{personagemInfos,cr}'
      )) end,
    case when s.mestre = auth.uid() or f.dono = auth.uid() then f.foto end
  from public.salas s join public.sala_fichas v on v.sala_id = s.id
  join public.fichas f on v.ficha_id = f.id
  where s.id = sala and (s.mestre = auth.uid() or exists (
    select from public.sala_membros m where m.sala_id = sala and m.jogador = auth.uid()
  ))
$$;

create function public.mestre_pode_ver_foto(caminho text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select from public.fichas f join public.sala_fichas v on v.ficha_id = f.id
    join public.salas s on s.id = v.sala_id
    where s.mestre = auth.uid() and split_part(caminho, '/', 1) = f.dono::text
      and (f.foto = caminho or f.dados->'inventario' @> jsonb_build_array(jsonb_build_object('caminhoImagem', caminho)))
  )
$$;
create policy fotos_da_mesa on storage.objects for select to authenticated
  using (bucket_id = 'gatalogo-fotos' and public.mestre_pode_ver_foto(name));
revoke execute on function public.entrar_sala(uuid), public.minhas_salas(),
  public.fichas_da_sala(uuid), public.mestre_pode_ver_foto(text) from public, anon;
grant execute on function public.entrar_sala(uuid), public.minhas_salas(),
  public.fichas_da_sala(uuid), public.mestre_pode_ver_foto(text) to authenticated;

-- Só o identificador e a revisão são publicados em tempo real.
create table public.eventos_sala (
  sala_id uuid primary key references public.salas on delete cascade,
  revisao uuid not null default gen_random_uuid()
);
alter table public.eventos_sala enable row level security;
revoke all on public.eventos_sala from public, anon, authenticated;
grant select on public.eventos_sala to authenticated;
create policy eventos_participante on public.eventos_sala for select to authenticated
  using (exists (select from public.minhas_salas() s where s.id = sala_id));

create function public.notificar_salas() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'fichas' then
    update public.eventos_sala set revisao = gen_random_uuid()
      where sala_id in (select sala_id from public.sala_fichas where ficha_id = new.id);
  elsif tg_op = 'INSERT' then
    insert into public.eventos_sala(sala_id) values (new.sala_id)
      on conflict (sala_id) do update set revisao = gen_random_uuid();
  else
    update public.eventos_sala set revisao = gen_random_uuid() where sala_id = old.sala_id;
  end if;
  return null;
end $$;
revoke execute on function public.notificar_salas() from public, anon, authenticated;
create trigger ficha_alterada after update on public.fichas
  for each row execute function public.notificar_salas();
create trigger ficha_na_sala after insert or delete on public.sala_fichas
  for each row execute function public.notificar_salas();
alter publication supabase_realtime add table public.eventos_sala;
commit;
