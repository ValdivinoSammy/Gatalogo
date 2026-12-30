alter table public.perfis
  add column usuario text not null default ('jogador_' || left(replace(gen_random_uuid()::text, '-', ''), 12))
    unique check (usuario ~ '^[a-z0-9_]{3,24}$'),
  add column sobre text not null default '' check (length(sobre) <= 240),
  add column redes text[] not null default '{}' check (
    cardinality(redes) <= 4 and coalesce(array_ndims(redes), 1) = 1
    and length(redes::text) <= 2100
  ),
  add column mostrar_campanhas boolean not null default false;

-- A lista inclui o mestre e os jogadores, mesmo quando ainda não têm fichas.
create function public.perfis_da_mesa(sala uuid)
returns table(usuario text, nome text, foto text, sobre text, redes text[],
              mestre boolean, eu boolean, mostrar_campanhas boolean, campanhas text[])
language sql stable security definer set search_path = '' as $$
  with minhas as (select id from public.minhas_salas()),
  membros as (
    select s.id as sala_id, s.mestre as pessoa, true as mestre from public.salas s
    union all
    select m.sala_id, m.jogador, false from public.sala_membros m
  )
  select p.usuario, p.nome, p.foto, p.sobre, p.redes, participante.mestre,
    p.id = auth.uid(), p.mostrar_campanhas or p.id = auth.uid(),
    array(
      select s.nome from membros x join public.salas s on s.id = x.sala_id
      where x.pessoa = p.id and (p.mostrar_campanhas or p.id = auth.uid()
        or s.id in (select id from minhas))
      order by s.nome
    )
  from membros participante join public.perfis p on p.id = participante.pessoa
  where participante.sala_id = sala and sala in (select id from minhas)
  order by participante.mestre desc, p.nome, p.usuario
$$;

create function public.avatar_compartilhado(caminho text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select from public.perfis p
    join public.minhas_salas() s on true
    where p.foto = caminho and split_part(caminho, '/', 1) = p.id::text
    and (exists (select from public.salas c where c.id = s.id and c.mestre = p.id)
      or exists (select from public.sala_membros m where m.sala_id = s.id and m.jogador = p.id))
  )
$$;

revoke execute on function public.perfis_da_mesa(uuid), public.avatar_compartilhado(text) from public, anon;
grant execute on function public.perfis_da_mesa(uuid), public.avatar_compartilhado(text) to authenticated;
create policy avatares_de_colegas on storage.objects for select to authenticated
  using (bucket_id = 'gatalogo-fotos' and public.avatar_compartilhado(name));
