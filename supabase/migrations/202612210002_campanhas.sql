create table public.sala_npcs (
  sala_id uuid not null references public.salas(id) on delete cascade,
  dono uuid not null default auth.uid(),
  ficha_id uuid not null,
  primary key (sala_id, ficha_id),
  foreign key (dono, ficha_id) references public.fichas(dono, id) on delete cascade
);
alter table public.sala_npcs enable row level security;
revoke all on public.sala_npcs from public, anon, authenticated;
grant select, insert, delete on public.sala_npcs to authenticated;
create policy npcs_do_mestre on public.sala_npcs for all to authenticated
  using (dono = (select auth.uid()) and exists (
    select from public.salas s where s.id = sala_id and s.mestre = (select auth.uid())
  ));

create or replace function public.fichas_da_sala(sala uuid)
returns table(id uuid, minha boolean, dados jsonb, foto text)
language sql stable security definer set search_path = '' as $$
  with participantes as (
    select v.ficha_id, s.mestre = auth.uid() as mestre
    from public.salas s join public.sala_fichas v on v.sala_id = s.id
    where s.id = sala and (s.mestre = auth.uid() or exists (
      select from public.sala_membros m where m.sala_id = sala and m.jogador = auth.uid()
    ))
    union all
    select n.ficha_id, true from public.sala_npcs n
    join public.salas s on s.id = n.sala_id
    where s.id = sala and s.mestre = auth.uid() and n.dono = auth.uid()
  )
  select f.id, f.dono = auth.uid(),
    case when f.dono = auth.uid() then f.dados || jsonb_build_object(
      'versao', f.versao, 'favoritar', f.favorita, 'arquivar', f.arquivada)
    when p.mestre then f.dados
    else jsonb_build_object(
      'personagemInfos', jsonb_build_object('nome', f.dados #>> '{personagemInfos,nome}',
                                           'cr', f.dados #>> '{personagemInfos,cr}'),
      'status', jsonb_build_object('PV', f.dados #>> '{status,PV}', 'PVMAX', f.dados #>> '{status,PVMAX}',
                                   'MMS', f.dados #>> '{status,MMS}', 'MMSMAX', f.dados #>> '{status,MMSMAX}')
    ) end,
    case when p.mestre or f.dono = auth.uid() then f.foto end
  from participantes p join public.fichas f on f.id = p.ficha_id
  order by f.id
$$;
revoke execute on function public.fichas_da_sala(uuid) from public, anon;
grant execute on function public.fichas_da_sala(uuid) to authenticated;
