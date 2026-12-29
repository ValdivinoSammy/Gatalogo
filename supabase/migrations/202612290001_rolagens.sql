create table public.rolagens_salvas (
  id uuid primary key default gen_random_uuid(),
  dono uuid not null default auth.uid() references auth.users on delete cascade,
  ficha_id uuid,
  sala_id uuid references public.salas on delete cascade,
  nome text not null check (length(btrim(nome)) between 1 and 60),
  dados integer[] not null check (array_ndims(dados)=1 and cardinality(dados) between 1 and 1000
    and dados <@ array[4,6,8,10,12,20,100] and array_position(dados,null) is null),
  bonus integer not null default 0,
  check (num_nonnulls(ficha_id,sala_id)=1),
  foreign key(dono,ficha_id) references public.fichas(dono,id) on delete cascade
);
create index builds_ficha on public.rolagens_salvas(ficha_id);
create index builds_sala on public.rolagens_salvas(sala_id);
alter table public.rolagens_salvas enable row level security;
revoke all on public.rolagens_salvas from public,anon,authenticated;
grant select,insert,delete,update(nome,dados,bonus) on public.rolagens_salvas to authenticated;
create policy minhas_rolagens on public.rolagens_salvas for all to authenticated
  using (dono = (select auth.uid()))
  with check (dono = (select auth.uid()) and (sala_id is null or exists (
    select from public.salas s where s.id = sala_id and s.mestre = auth.uid()
  )));

-- A política de sala_fichas permite ao jogador consultar apenas seus vínculos.
create function public.mestre_da_ficha(personagem uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select from public.sala_fichas v join public.salas s on s.id=v.sala_id
    where v.ficha_id=personagem and s.mestre=auth.uid())
$$;
revoke execute on function public.mestre_da_ficha(uuid) from public,anon;
grant execute on function public.mestre_da_ficha(uuid) to authenticated;
create policy leitura_do_mestre on public.rolagens_salvas for select to authenticated
  using (ficha_id is not null and public.mestre_da_ficha(ficha_id));

create table public.historico_rolagens (
  id uuid primary key default gen_random_uuid(),
  sala_id uuid not null references public.salas on delete cascade,
  instante timestamptz not null default clock_timestamp(),
  personagem text not null,
  jogador text not null,
  pelo_mestre boolean not null,
  resultado jsonb not null
);
create index historico_sala on public.historico_rolagens(sala_id,instante desc);
alter table public.historico_rolagens enable row level security;
revoke all on public.historico_rolagens from public,anon,authenticated;
grant select on public.historico_rolagens to authenticated;
create policy historico_do_mestre on public.historico_rolagens for select to authenticated
  using (exists (select from public.salas s where s.id=sala_id and s.mestre=auth.uid()));
alter publication supabase_realtime add table public.historico_rolagens;

create function public.rolar_dados(sala uuid, personagem uuid, faces integer[], modificador integer, build uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  usuario uuid := auth.uid();
  mestre uuid;
  nome_personagem text;
  nome_jogador text;
  titulo text := 'Rolagem livre';
  valores integer[];
  resposta jsonb;
begin
  select s.mestre into mestre from public.salas s where s.id=sala;
  if usuario is null or mestre is null then raise exception 'Campanha indisponível.'; end if;
  if personagem is null then
    if mestre <> usuario then raise exception 'Apenas o mestre pode rolar sem ficha.'; end if;
  else
    select f.dados #>> '{personagemInfos,nome}', p.nome into nome_personagem, nome_jogador
      from public.sala_fichas v join public.fichas f on f.id=v.ficha_id
      left join public.perfis p on p.id=v.jogador
      where v.sala_id=sala and v.ficha_id=personagem and usuario in (v.jogador,mestre);
    if not found then raise exception 'Ficha indisponível nesta campanha.'; end if;
  end if;

  if build is not null then
    select r.dados,r.bonus,r.nome into faces,modificador,titulo from public.rolagens_salvas r
      where r.id=build and ((personagem is null and r.sala_id=sala) or r.ficha_id=personagem);
    if not found then raise exception 'Rolagem salva indisponível.'; end if;
  end if;
  if faces is null or modificador is null or cardinality(faces) not between 1 and 1000
     or array_ndims(faces)<>1 or not (faces <@ array[4,6,8,10,12,20,100])
     or array_position(faces,null) is not null then
    raise exception 'Escolha de 1 a 1000 dados válidos por vez.';
  end if;
  select array_agg(1+floor(random()*d)::integer order by i) into valores
    from unnest(faces) with ordinality as dados(d,i);
  resposta := jsonb_build_object('nome',titulo,'dados',faces,'valores',valores,'bonus',modificador,
    'total',(select sum(v) from unnest(valores) v)+modificador);
  if personagem is not null then
    insert into public.historico_rolagens(sala_id,personagem,jogador,pelo_mestre,resultado)
    values (sala,coalesce(nome_personagem,'Personagem'),coalesce(nullif(nome_jogador,''),'Jogador'),mestre=usuario,resposta);
  end if;
  return resposta;
end $$;

create function public.encerrar_historico(sala uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select from public.salas s where s.id=sala and s.mestre=auth.uid()) then
    raise exception 'Apenas o mestre pode encerrar o histórico.';
  end if;
  delete from public.historico_rolagens where sala_id=sala;
end $$;
revoke execute on function public.rolar_dados(uuid,uuid,integer[],integer,uuid),public.encerrar_historico(uuid) from public,anon;
grant execute on function public.rolar_dados(uuid,uuid,integer[],integer,uuid),public.encerrar_historico(uuid) to authenticated;
