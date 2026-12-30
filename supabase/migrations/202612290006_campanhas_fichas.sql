-- Campanhas novas recebem uma cópia imutável da estrutura na mesma transação.
alter table public.modelos_sala
  add column introducao text not null default '' check(length(introducao)<=6000),
  add column sistema text not null default 'Base' check(length(trim(sistema)) between 1 and 80),
  add column regras text not null default '' check(length(regras)<=12000);

create function public.modelo_base() returns jsonb language sql immutable set search_path='' as $$
  select '{
    "nome":"Ficha base","livre":false,"campos":[],"abas":[],
    "grupos":{
      "atributos":[{"id":"atributos-base","nome":"Personagem","regras":{},"valores":[
        {"nome":"Força","valor":0},{"nome":"Agilidade","valor":0},{"nome":"Vigor","valor":0},
        {"nome":"Inteligência","valor":0},{"nome":"Presença","valor":0}]}],
      "myMaster":[{"id":"myMaster-base","nome":"Personagem","regras":{},"valores":[]}],
      "status":[{"id":"status-base","nome":"Personagem","regras":{},"valores":{"PV":12,"PVMAX":12}}],
      "inventario":[{"id":"inventario-base","nome":"Mochila","regras":{"peso":false},"valores":[]}]
    }
  }'::jsonb
$$;

create function public.criar_campanha(titulo text, descricao text, sistema_nome text, instrucoes text, modelo_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  s public.salas;
  d jsonb;
begin
  if modelo_id is null then d := public.modelo_base();
  else
    select modelo into strict d from public.modelos_ficha where dono=auth.uid() and id=modelo_id;
  end if;
  insert into public.salas(nome,mestre) values(trim(titulo),auth.uid()) returning * into s;
  insert into public.modelos_sala(sala_id,modelo,introducao,sistema,regras)
    values(s.id,d,trim(descricao),trim(sistema_nome),trim(instrucoes));
  return jsonb_build_object('id',s.id,'nome',s.nome,'convite',s.convite);
end $$;

alter function public.modelo_da_sala(uuid) rename to estrutura_visivel;
revoke execute on function public.estrutura_visivel(uuid) from public,anon,authenticated;
create function public.modelo_da_sala(sala uuid) returns jsonb
language sql stable security definer set search_path='' as $$
  select public.estrutura_visivel(sala) || jsonb_build_object(
    'introducao',introducao,'sistema',sistema,'regras',regras)
  from public.modelos_sala where sala_id=sala
$$;

-- Aproveita os vínculos de rolagens e eventos. A leitura das fichas da campanha
-- passa exclusivamente pela função que aplica as permissões de cada jogador.
alter table public.fichas add column campanha uuid references public.salas on delete cascade;
create index fichas_campanha on public.fichas(campanha,dono) where campanha is not null;
create policy separar_biblioteca on public.fichas as restrictive for all to authenticated
  using (campanha is null) with check (campanha is null);

create function public.sala_com_modelo(sala uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select from public.modelos_sala where sala_id=sala
    and exists(select from public.sala_membros where sala_id=sala and jogador=auth.uid()))
$$;
create policy vinculo_avulso on public.sala_fichas as restrictive for insert to authenticated
  with check (not public.sala_com_modelo(sala_id) and exists(select from public.fichas f where f.id=ficha_id));
create policy manter_personagem on public.sala_fichas as restrictive for delete to authenticated
  using (exists(select from public.fichas f where f.id=ficha_id));
create policy npc_avulso on public.sala_npcs as restrictive for insert to authenticated
  with check (exists(select from public.fichas f where f.id=ficha_id));

create function public.recuperar_personagens() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  insert into public.sala_fichas(sala_id,jogador,ficha_id)
    select new.sala_id,new.jogador,id from public.fichas where campanha=new.sala_id and dono=new.jogador;
  return null;
end $$;
revoke execute on function public.recuperar_personagens() from public,anon,authenticated;
create trigger recuperar_personagens after insert on public.sala_membros
  for each row execute function public.recuperar_personagens();

-- Confere os campos adicionais sem aceitar novas definições do cliente.
create function public.conferir_respostas(campos jsonb, respostas jsonb) returns void
language plpgsql immutable set search_path='' as $$
declare
  k text;
  v jsonb;
  tipo text;
begin
  for k,v in select * from jsonb_each(respostas) loop
    select c->>'tipo' into tipo from jsonb_array_elements(campos) c where c->>'id'=k;
    if tipo is null or (tipo='marca' and jsonb_typeof(v)<>'boolean')
      or (tipo<>'marca' and jsonb_typeof(v)<>'string')
      or (tipo='numero' and v#>>'{}'<>'' and (v#>>'{}') !~ '^-?[0-9]+([.][0-9]+)?$')
      then raise exception 'Campo inválido'; end if;
  end loop;
end $$;

create function public.conferir_tabela(sec text,t jsonb,base jsonb,livre boolean)
returns void language plpgsql set search_path='' as $$
declare
  v jsonb := t->'valores';
  r jsonb := t->'regras';
  x jsonb;
  n integer := 0;
  chave text;
  total numeric := 0;
  limite numeric;
  valor numeric;
  bonus text := case when sec='atributos' then 'valor' else 'bonus' end;
begin
  if base is null then
    if jsonb_typeof(t->'nome') is distinct from 'string' or jsonb_typeof(t->'id') is distinct from 'string'
      or not livre or t->'propria' is distinct from 'true'::jsonb
      or coalesce(trim(t->>'nome'),'')='' or coalesce(t->>'id','')=''
      or jsonb_typeof(r) is distinct from 'object' or t ? 'oculta'
      then raise exception 'Tabela pessoal não permitida'; end if;
  elsif (t - 'valores' - 'respostas') is distinct from (base - 'valores' - 'oculta') then
    raise exception 'Estrutura protegida';
  end if;
  if exists(select from jsonb_array_elements(r->'campos') c
    where jsonb_typeof(c->'nome') is distinct from 'string' or trim(c->>'nome')=''
       or jsonb_typeof(c->'id') is distinct from 'string'
       or coalesce(c->>'tipo','') not in ('marca','texto','longo','numero')) then raise exception 'Campo inválido'; end if;
  perform public.conferir_respostas(r->'campos',t->'respostas');
  if sec='status' then
    if exists(select from jsonb_array_elements(r->'barras') b
      where jsonb_typeof(b->'nome') is distinct from 'string' or trim(b->>'nome')=''
        or jsonb_typeof(b->'id') is distinct from 'string' or b->>'id' in ('PV','PVMAX'))
      then raise exception 'Barra inválida'; end if;
    for chave in select 'PV' union all select b->>'id' from jsonb_array_elements(r->'barras') b loop
      if not coalesce((v->>chave)::numeric between 0 and (v->>(chave||'MAX'))::numeric,false)
        then raise exception 'Confira as barras de status'; end if;
    end loop;
    if exists(select from jsonb_object_keys(v) k where k not in ('PV','PVMAX')
      and not exists(select from jsonb_array_elements(r->'barras') b where k in (b->>'id',(b->>'id')||'MAX')))
      then raise exception 'Barra inválida'; end if;
    return;
  end if;
  if jsonb_typeof(v) is distinct from 'array' then raise exception 'Tabela inválida'; end if;
  if sec='inventario' then
    for x in select * from jsonb_array_elements(v) loop
      if jsonb_typeof(x->'nome') is distinct from 'string'
        or not coalesce((x->>'quantidade')::numeric>=1 and (x->>'quantidade')::numeric=trunc((x->>'quantidade')::numeric),false)
        or (x->>'peso')::numeric<0 or split_part(x->>'caminhoImagem','/',1)<>auth.uid()::text
        then raise exception 'Item inválido'; end if;
      total := total+(x->>'quantidade')::numeric;
    end loop;
    if total>(r->>'limiteItens')::numeric then raise exception 'Limite de itens excedido'; end if;
    return;
  end if;
  if (sec='atributos' and jsonb_array_length(v) not between 3 and 12)
    or jsonb_array_length(v)<>jsonb_array_length(base->'valores') then raise exception 'Quantidade inválida'; end if;
  limite := (r->>'maxAtributo')::numeric;
  for x in select * from jsonb_array_elements(v) loop
    valor := (x->>bonus)::numeric;
    if jsonb_typeof(x->'nome') is distinct from 'string' or valor is null or coalesce(trim(x->>'nome'),'')=''
      or (base is not null and x-bonus is distinct from (base->'valores'->n)-bonus)
      or (sec='atributos' and (valor<0 or valor>limite)) then raise exception 'Atributo ou maestria inválida'; end if;
    n := n+1;
  end loop;
end $$;
create function public.salvar_personagem(sala uuid, personagem uuid, revisao uuid, ficha jsonb, retrato text)
returns uuid language plpgsql security definer set search_path='' as $$
declare
  modelo_total jsonb;
  visivel jsonb;
  anterior jsonb;
  sec text;
  grupo jsonb;
  entrada jsonb;
  t jsonb;
  base jsonb;
  parcial jsonb;
  linha jsonb;
  identificador uuid := coalesce(personagem,gen_random_uuid());
  agora bigint := (extract(epoch from clock_timestamp())*1000)::bigint;
begin
  select m.modelo into strict modelo_total from public.modelos_sala m
    join public.sala_membros a using(sala_id)
    where m.sala_id=sala and a.jogador=auth.uid() for share of m,a;
  visivel := public.estrutura_visivel(sala)->'modelo';
  if personagem is not null then
    select dados into anterior from public.fichas where id=personagem and campanha=sala
      and dono=auth.uid() and versao=revisao for update;
    if not found then raise exception 'Reabra a ficha para carregar a versão atual'; end if;
  end if;
  if not coalesce(jsonb_typeof(ficha#>'{personagem,nome}')='string'
    and jsonb_typeof(ficha#>'{personagem,descri}')='string'
    and jsonb_typeof(ficha#>'{personagem,idade}') in ('string','number')
    and coalesce(nullif(ficha#>>'{personagem,idade}','')::numeric,0)>=0
    and (ficha->'personagem') - array['nome','idade','descri']::text[] = '{}'
    and length(trim(ficha#>>'{personagem,nome}')) between 1 and 30
    and jsonb_typeof(ficha->'grupos')='object' and jsonb_typeof(ficha->'respostas')='object'
    and jsonb_typeof(ficha->'registros')='object',false) then raise exception 'Ficha incompleta'; end if;
  if (ficha->'grupos') - array['atributos','myMaster','status','inventario']::text[] <> '{}'
    then raise exception 'Grupo inválido'; end if;
  perform public.conferir_respostas(visivel->'campos',ficha->'respostas');
  for sec,grupo in select * from jsonb_each(ficha->'registros') loop
    select x into base from jsonb_array_elements(visivel->'abas') x where x->>'id'=sec;
    if base is null or (not (base->>'repetir')::boolean and jsonb_array_length(grupo)>1)
      then raise exception 'Aba inválida'; end if;
    for linha in select * from jsonb_array_elements(grupo) loop
      perform public.conferir_respostas(base->'campos',linha-'id');
    end loop;
  end loop;
  foreach sec in array array['atributos','myMaster','status','inventario'] loop
    entrada := ficha->'grupos'->sec;
    parcial := visivel->'grupos'->sec;
    if jsonb_typeof(entrada) is distinct from 'array'
      or (select count(distinct x->>'id') from jsonb_array_elements(entrada) x)<>jsonb_array_length(entrada)
      then raise exception 'Grupo inválido'; end if;
    grupo := '[]';
    for base in select * from jsonb_array_elements(modelo_total->'grupos'->sec) loop
      select x into t from jsonb_array_elements(entrada) x where x->>'id'=base->>'id';
      if exists(select from jsonb_array_elements(parcial) y where y->>'id'=base->>'id') then
        if t is null then raise exception 'A visibilidade mudou. Reabra a ficha'; end if;
        perform public.conferir_tabela(sec,t,base,false);
      else
        if t is not null then raise exception 'A visibilidade mudou. Reabra a ficha'; end if;
        -- Preserva o conteúdo anterior mesmo quando o jogador não recebe a tabela.
        select x into t from jsonb_array_elements(anterior->'grupos'->sec) x where x->>'id'=base->>'id';
        if t is null then
          t := base-'oculta';
          if sec='status' then
            for linha in select * from jsonb_array_elements(base#>'{regras,barras}') loop
              t := jsonb_set(t,'{valores}',t->'valores' || jsonb_build_object(
                linha->>'id',linha->'inicial',(linha->>'id')||'MAX',linha->'inicial'));
            end loop;
          end if;
        end if;
      end if;
      grupo := grupo || jsonb_build_array(t);
    end loop;
    for t in select x from jsonb_array_elements(entrada) x where not exists(
      select from jsonb_array_elements(modelo_total->'grupos'->sec) y where y->>'id'=x->>'id') loop
      perform public.conferir_tabela(sec,t,null,coalesce((visivel->>'livre')::boolean,false));
      grupo := grupo || jsonb_build_array(t);
    end loop;
    ficha := jsonb_set(ficha,array['grupos',sec],grupo);
  end loop;
  ficha := jsonb_build_object('personagemInfos',ficha->'personagem','grupos',ficha->'grupos',
    'respostas',ficha->'respostas','registros',ficha->'registros','status',ficha#>'{grupos,status,0,valores}');
  if personagem is null then
    insert into public.fichas(id,dono,dados,foto,campanha,atualizada_em)
      values(identificador,auth.uid(),ficha,retrato,sala,agora);
    insert into public.sala_fichas(sala_id,jogador,ficha_id) values(sala,auth.uid(),identificador);
  else
    update public.fichas set dados=ficha,foto=retrato,versao=gen_random_uuid(),atualizada_em=agora where id=personagem;
  end if;
  return identificador;
end $$;

alter function public.fichas_da_sala(uuid) rename to fichas_internas;
revoke execute on function public.fichas_internas(uuid), public.conferir_respostas(jsonb,jsonb),
  public.conferir_tabela(text,jsonb,jsonb,boolean) from public,anon,authenticated;

create function public.fichas_da_sala(sala uuid)
returns table(id uuid,minha boolean,dados jsonb,foto text)
language plpgsql stable security definer set search_path='' as $$
declare
  visivel jsonb := public.estrutura_visivel(sala)->'modelo';
  sec text;
  grupo jsonb;
  item record;
begin
  for item in select x.*,f.campanha,f.dados#>'{grupos,status,0}' as principal
    from public.fichas_internas(sala) x join public.fichas f on f.id=x.id loop
    id := item.id; minha := item.minha; foto := item.foto; dados := item.dados;
    if item.campanha is not null then
      if minha then
        foreach sec in array array['atributos','myMaster','status','inventario'] loop
          select jsonb_agg(t order by i) into grupo from jsonb_array_elements(dados->'grupos'->sec) with ordinality a(t,i)
            where t->'propria'='true' or exists(
              select from jsonb_array_elements(visivel->'grupos'->sec) y where y->>'id'=t->>'id');
          dados := jsonb_set(dados,array['grupos',sec],grupo);
        end loop;
      elsif not (dados ? 'jogador') then
        dados := jsonb_build_object('personagemInfos',jsonb_build_object('nome',dados#>>'{personagemInfos,nome}'),
          'status',item.principal->'valores','recursos',jsonb_build_object(
            'corVida',item.principal#>'{regras,corVida}','barras',item.principal#>'{regras,barras}'));
      end if;
    end if;
    return next;
  end loop;
end $$;

create function public.imagem_item_campanha(caminho text) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select from public.sala_fichas v join public.salas s on s.id=v.sala_id
    join public.fichas f on f.id=v.ficha_id and f.campanha=s.id
    where s.mestre=auth.uid() and split_part(caminho,'/',1)=f.dono::text
    and f.dados#>'{grupos,inventario}' @> jsonb_build_array(jsonb_build_object(
      'valores',jsonb_build_array(jsonb_build_object('caminhoImagem',caminho)))))
$$;
create policy imagens_de_personagens on storage.objects for select to authenticated
  using (bucket_id='gatalogo-fotos' and public.imagem_item_campanha(name));

revoke execute on function public.modelo_base(),public.sala_com_modelo(uuid),public.modelo_da_sala(uuid),
  public.criar_campanha(text,text,text,text,uuid),public.salvar_personagem(uuid,uuid,uuid,jsonb,text),
  public.fichas_da_sala(uuid),public.imagem_item_campanha(text) from public,anon;
grant execute on function public.modelo_base(),public.sala_com_modelo(uuid),public.modelo_da_sala(uuid),
  public.criar_campanha(text,text,text,text,uuid),public.salvar_personagem(uuid,uuid,uuid,jsonb,text),
  public.fichas_da_sala(uuid),public.imagem_item_campanha(text) to authenticated;

-- perfis.usuario passou a colidir com a variável local usuario na consulta com JOIN.
do $$
declare
  codigo text := pg_get_functiondef('public.rolar_dados(uuid,uuid,integer[],integer,uuid)'::regprocedure);
begin
  if position('usuario in (v.jogador,mestre)' in codigo)>0 then
    execute replace(codigo,'usuario in (v.jogador,mestre)','auth.uid() in (v.jogador,mestre)');
  end if;
end $$;
