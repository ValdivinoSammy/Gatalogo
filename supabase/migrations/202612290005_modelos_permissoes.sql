-- Biblioteca privada. O modelo da sala é uma cópia independente da biblioteca.
create function public.validar_modelo(d jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
declare
  sec text;
  grupo jsonb;
  t jsonb;
  valores jsonb;
  limite numeric;
begin
  if not coalesce(jsonb_typeof(d->'nome')='string' and length(trim(d->>'nome')) between 1 and 60
    and jsonb_typeof(d->'abas')='array' and jsonb_typeof(d->'campos')='array'
    and jsonb_typeof(coalesce(d->'livre','false'))='boolean'
    and jsonb_typeof(d->'grupos')='object'
    and (d->'grupos') - array['atributos','myMaster','status','inventario']::text[] = '{}',false)
    then return false; end if;
  foreach sec in array array['atributos','myMaster','status','inventario'] loop
    grupo := d->'grupos'->sec;
    if jsonb_typeof(grupo) is distinct from 'array' or jsonb_array_length(grupo)=0
      or (select count(distinct x->>'id') from jsonb_array_elements(grupo) x) <> jsonb_array_length(grupo)
      or (select count(distinct lower(trim(x->>'nome'))) from jsonb_array_elements(grupo) x) <> jsonb_array_length(grupo)
      then return false; end if;
    for t in select * from jsonb_array_elements(grupo) loop
      if not coalesce(jsonb_typeof(t->'id')='string' and length(t->>'id')>0
        and jsonb_typeof(t->'nome')='string' and length(trim(t->>'nome'))>0
        and jsonb_typeof(t->'regras')='object' and not (t ? 'propria')
        and jsonb_typeof(coalesce(t->'oculta','false'))='boolean',false)
        then return false; end if;
      valores := t->'valores';
      if sec='status' then
        if not coalesce((valores->>'PV')::numeric >= 0 and (valores->>'PV')::numeric = (valores->>'PVMAX')::numeric,false)
          or exists(select from jsonb_array_elements(t#>'{regras,barras}') b
            where coalesce(trim(b->>'nome'),'')='' or coalesce((b->>'inicial')::numeric,-1)<0)
          then return false; end if;
      elsif jsonb_typeof(valores) is distinct from 'array' then return false;
      elsif sec='inventario' then
        limite := (t#>>'{regras,limiteItens}')::numeric;
        if valores <> '[]' or limite < 0 or limite <> trunc(limite) then return false; end if;
      else
        if exists(select from jsonb_array_elements(valores) x where coalesce(trim(x->>'nome'),'')='')
          then return false; end if;
        if sec='atributos' and (jsonb_array_length(valores) not between 3 and 12
          or (t#>>'{regras,maxAtributo}')::numeric < 0) then return false; end if;
      end if;
    end loop;
  end loop;
  return true;
end $$;

create table public.modelos_ficha (
  id uuid primary key,
  dono uuid not null default auth.uid() references auth.users on delete cascade,
  modelo jsonb not null check ((modelo->>'id') is not distinct from id::text and public.validar_modelo(modelo))
);
alter table public.modelos_ficha enable row level security;
revoke all on public.modelos_ficha from public, anon, authenticated;
grant select, insert(id,modelo), update(id,modelo), delete on public.modelos_ficha to authenticated;
create policy biblioteca_propria on public.modelos_ficha for all to authenticated
  using (dono=(select auth.uid())) with check (dono=(select auth.uid()));
create index modelos_dono on public.modelos_ficha(dono);

create table public.modelos_sala (
  sala_id uuid primary key references public.salas on delete cascade,
  modelo jsonb not null
);
create table public.excecoes_tabela (
  sala_id uuid references public.modelos_sala on delete cascade,
  secao text, tabela text, jogador uuid, visivel boolean not null,
  primary key(sala_id,secao,tabela,jogador),
  foreign key(sala_id,jogador) references public.sala_membros on delete cascade
);
alter table public.modelos_sala enable row level security;
alter table public.excecoes_tabela enable row level security;
revoke all on public.modelos_sala, public.excecoes_tabela from public, anon, authenticated;

create function public.vincular_modelo(sala uuid, modelo_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.modelos_sala(sala_id,modelo)
    select s.id,m.modelo from public.salas s join public.modelos_ficha m on m.dono=s.mestre
    where s.id=sala and s.mestre=auth.uid() and m.id=modelo_id;
  if not found then raise exception 'Modelo ou sala indisponível'; end if;
  insert into public.eventos_sala(sala_id) values(sala)
    on conflict(sala_id) do update set revisao=gen_random_uuid();
end $$;

-- Para todos altera o padrão inclusive para novos membros e limpa exceções anteriores.
create function public.definir_visibilidade(sala uuid, tipo text, alvo text, mostrar boolean, pessoa uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  d jsonb;
  pos integer;
begin
  select m.modelo into d from public.modelos_sala m join public.salas s on s.id=m.sala_id
    where s.id=sala and s.mestre=auth.uid() for update of m;
  select i-1 into pos from jsonb_array_elements(d->'grupos'->tipo) with ordinality a(t,i)
    where t->>'id'=alvo and i>1;
  if pos is null or mostrar is null then raise exception 'Tabela indisponível'; end if;
  if pessoa is null then
    update public.modelos_sala set modelo=jsonb_set(d,array['grupos',tipo,pos::text,'oculta'],to_jsonb(not mostrar))
      where sala_id=sala;
    delete from public.excecoes_tabela where sala_id=sala and secao=tipo and tabela=alvo;
  else
    insert into public.excecoes_tabela values(sala,tipo,alvo,pessoa,mostrar)
      on conflict(sala_id,secao,tabela,jogador) do update set visivel=excluded.visivel;
  end if;
  insert into public.eventos_sala(sala_id) values(sala)
    on conflict(sala_id) do update set revisao=gen_random_uuid();
end $$;

create function public.modelo_da_sala(sala uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  d jsonb;
  sou_mestre boolean;
  sec text;
  grupo jsonb;
begin
  select m.modelo,s.mestre=auth.uid() into d,sou_mestre
    from public.modelos_sala m join public.salas s on s.id=m.sala_id
    where s.id=sala and (s.mestre=auth.uid() or exists(
      select from public.sala_membros where sala_id=sala and jogador=auth.uid()));
  if d is null then return null; end if;
  if sou_mestre then
    return jsonb_build_object('modelo',d,'jogadores',coalesce((
      select jsonb_agg(jsonb_build_object('id',p.id,'nome',p.nome,'usuario',p.usuario,
        'excecoes',coalesce((select jsonb_agg(jsonb_build_object('tipo',e.secao,'id',e.tabela,'visivel',e.visivel))
          from public.excecoes_tabela e where e.sala_id=sala and e.jogador=p.id),'[]')) order by p.usuario)
      from public.sala_membros a join public.perfis p on p.id=a.jogador where a.sala_id=sala),'[]'));
  end if;
  foreach sec in array array['atributos','myMaster','status','inventario'] loop
    select jsonb_agg(t-'oculta' order by i) into grupo
      from jsonb_array_elements(d->'grupos'->sec) with ordinality a(t,i)
      left join public.excecoes_tabela e on e.sala_id=sala and e.secao=sec and e.tabela=t->>'id' and e.jogador=auth.uid()
      where i=1 or coalesce(e.visivel,not (t->>'oculta')::boolean,true);
    d := jsonb_set(d,array['grupos',sec],grupo);
  end loop;
  return jsonb_build_object('modelo',d);
end $$;

revoke execute on function public.validar_modelo(jsonb), public.vincular_modelo(uuid,uuid),
  public.definir_visibilidade(uuid,text,text,boolean,uuid), public.modelo_da_sala(uuid) from public, anon;
grant execute on function public.validar_modelo(jsonb), public.vincular_modelo(uuid,uuid),
  public.definir_visibilidade(uuid,text,text,boolean,uuid), public.modelo_da_sala(uuid) to authenticated;
