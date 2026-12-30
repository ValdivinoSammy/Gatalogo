alter table public.modelos_sala
 add column origem uuid, add column edicao integer, add column parametros jsonb,
 add column rodada integer not null default 0, add column turno integer not null default 0,
 add column iniciativas jsonb not null default '[]', add column revisao_combate uuid not null default gen_random_uuid();

create function public.campanha_sistema(titulo text, descricao text, obra uuid, atualizar uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare c public.criacoes; resp jsonb; alvo uuid; anterior public.modelos_sala;
begin
 select * into strict c from public.criacoes where id=obra and dono=auth.uid() and tipo='sistema';
 if atualizar is null then
   resp:=public.criar_campanha(titulo,descricao,c.conteudo->>'nome','',null);
   alvo:=(resp->>'id')::uuid;
 else
   alvo:=atualizar;
   select m.* into strict anterior from public.modelos_sala m join public.salas s on s.id=m.sala_id
     where s.id=alvo and s.mestre=auth.uid() and m.origem=obra for update of m;
   if anterior.rodada>0 or anterior.iniciativas<>'[]' then raise exception 'Encerre o combate e limpe a iniciativa primeiro.'; end if;
   if exists(select from public.fichas where campanha=alvo) and
     (anterior.parametros->'estrutura') is distinct from c.conteudo->'modelo'
     then raise exception 'A estrutura mudou. A versão da mesa foi preservada para proteger os personagens.'; end if;
   resp:='true';
 end if;
 update public.modelos_sala set origem=c.id, edicao=c.versao,sistema=c.conteudo->>'nome',
   modelo=case when anterior.parametros->'estrutura'=c.conteudo->'modelo' then anterior.modelo else c.conteudo->'modelo' end,
   parametros=(c.conteudo-'modelo'-'capa')||jsonb_build_object('estrutura',c.conteudo->'modelo')
   where sala_id=alvo;
 insert into public.eventos_sala(sala_id) values(alvo) on conflict(sala_id) do update set revisao=gen_random_uuid();
 return resp;
end $$;

create or replace function public.modelo_da_sala(sala uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare m public.modelos_sala; d jsonb; mestre boolean; vis text; lista jsonb; atual jsonb;
begin
 d:=public.estrutura_visivel(sala);
 if d is null then return null; end if;
 select * into strict m from public.modelos_sala where sala_id=sala;
 mestre:=d?'jogadores';
 vis:=m.parametros#>>'{mecanica,visibilidade}';
 atual:=m.iniciativas->(m.turno-1);
 select coalesce(jsonb_agg(case when mestre then x else x-'pessoa' end order by i),'[]') into lista
   from jsonb_array_elements(m.iniciativas) with ordinality a(x,i)
   where mestre or x->>'pessoa'=auth.uid()::text or vis='completa' or (vis='parcial' and x->>'pessoa' is not null);
 return d||jsonb_build_object('introducao',m.introducao,'sistema',m.sistema,'regras',m.regras,
  'parametros',m.parametros-'estrutura','edicao',m.edicao,
  'nova',case when mestre then (select c.versao from public.criacoes c where c.id=m.origem and c.dono=auth.uid()) end,
  'origem',case when mestre then m.origem end,
  'combate',jsonb_build_object('rodada',m.rodada,'turno',m.turno,'lista',lista,'revisao',m.revisao_combate,
   'atual',case when m.turno>0 and (mestre or vis='completa' or (vis='parcial' and atual->>'pessoa' is not null) or atual->>'pessoa'=auth.uid()::text) then atual->>'id' end));
end $$;

-- Os campos são resolvidos por identificador. Condições usam o estado antes do evento.
create function public.efeitos_sistema(d jsonb, config jsonb, evento text, regra text default null)
returns jsonb language plpgsql immutable set search_path='' as $$
declare r jsonb; c jsonb; a jsonb; x jsonb; v jsonb:=coalesce(d->'respostas','{}')||(d#>'{grupos,status,0,valores}');
 acum jsonb:='{}'; ok boolean; ou boolean; passa boolean; num numeric; delta numeric; chave text;
begin
 for x in select * from jsonb_array_elements((d#>'{grupos,atributos,0,valores}')||(d#>'{grupos,myMaster,0,valores}')) loop
   if x->>'id' is not null then v:=v||jsonb_build_object(x->>'id',coalesce(x->'valor',x->'bonus')); end if;
 end loop;
 v:=v||jsonb_build_object('vida%',coalesce(100*(v->>'PV')::numeric/nullif((v->>'PVMAX')::numeric,0),0));
 for r in select * from jsonb_array_elements(config->'regras') loop
  if r->>'evento' is distinct from evento or (regra is not null and r->>'id' is distinct from regra) then continue; end if;
  ou:=coalesce((r->>'ou')::boolean,false);
  ok:=not ou or jsonb_array_length(r->'condicoes')=0;
  for c in select * from jsonb_array_elements(r->'condicoes') loop
   if c->>'campo'='equipado' then
     passa:=exists(select from jsonb_array_elements(d#>'{grupos,inventario}') t,
       jsonb_array_elements(t->'valores') i where i->'equipado'='true' and i->>'nome'=c->>'item');
   else
     num:=coalesce(nullif(v->>(c->>'campo'),'')::numeric,0);
     passa:=case c->>'op' when '<=' then num<=(c->>'valor')::numeric when '>=' then num>=(c->>'valor')::numeric else num=(c->>'valor')::numeric end;
   end if;
   ok:=case when ou then ok or passa else ok and passa end;
  end loop;
  if ok then
   for a in select * from jsonb_array_elements(r->'acoes') loop
    chave:=a->>'alvo';
    delta:=(a->>'valor')::numeric;
    if coalesce(a->>'fonte','')<>'' then delta:=delta*coalesce(nullif(v->>(a->>'fonte'),'')::numeric,0); end if;
    acum:=acum||jsonb_build_object(chave,coalesce((acum->>chave)::numeric,0)+delta);
   end loop;
  end if;
 end loop;
 return acum;
end $$;

create function public.evento_sistema(sala uuid, evento text, ficha uuid default null, regra text default null)
returns void language plpgsql security definer set search_path='' as $$
declare config jsonb; f record; d jsonb; alteracoes jsonb; v jsonb; k text; delta numeric; atual numeric;
 sec text; x jsonb; indice int; campo text;
begin
 select parametros into strict config from public.modelos_sala where sala_id=sala;
 if not exists(select from jsonb_array_elements(config->'regras') r where r->>'evento'=evento) then return; end if;
 for f in select p.id,p.dados from public.fichas p join public.sala_fichas sf on sf.ficha_id=p.id
  where p.campanha=sala and sf.sala_id=sala and (ficha is null or p.id=ficha) order by p.id for update of p loop
  d:=f.dados;
  alteracoes:=public.efeitos_sistema(d,config,evento,regra);
  if alteracoes='{}' then
    if evento='uso' then raise exception 'Requisitos não atendidos.'; end if;
    continue;
  end if;
  v:=d#>'{grupos,status,0,valores}';
  for k,delta in select key,value::numeric from jsonb_each_text(alteracoes) loop
   if v?k then
    atual:=(v->>k)::numeric+delta;
    if atual<0 and evento='uso' then raise exception 'Recurso insuficiente.'; end if;
    v:=v||jsonb_build_object(k,greatest(0,atual));
   elsif exists(select from jsonb_array_elements(config#>'{estrutura,campos}') c where c->>'id'=k and c->>'tipo'='numero') then
    d:=jsonb_set(d,array['respostas',k],to_jsonb((coalesce(nullif(d->'respostas'->>k,'')::numeric,0)+delta)::text));
   end if;
  end loop;
  for k in select jsonb_object_keys(v) loop
    if v?(k||'MAX') then v:=v||jsonb_build_object(k,least((v->>k)::numeric,(v->>(k||'MAX'))::numeric)); end if;
  end loop;
  d:=jsonb_set(jsonb_set(d,'{grupos,status,0,valores}',v),'{status}',v);
  foreach sec in array array['atributos','myMaster'] loop
   campo:=case when sec='atributos' then 'valor' else 'bonus' end;
   for x,indice in select z,(i-1)::int from jsonb_array_elements(d#>array['grupos',sec,'0','valores']) with ordinality t(z,i) loop
    if alteracoes?(x->>'id') then
      atual:=(x->>campo)::numeric+(alteracoes->>(x->>'id'))::numeric;
      if sec='atributos' then atual:=greatest(0,least(atual,(d#>>'{grupos,atributos,0,regras,maxAtributo}')::numeric)); end if;
      d:=jsonb_set(d,array['grupos',sec,'0','valores',indice::text,campo],to_jsonb(atual));
    end if;
   end loop;
  end loop;
  update public.fichas set dados=d,versao=gen_random_uuid(),atualizada_em=(extract(epoch from clock_timestamp())*1000)::bigint where id=f.id;
 end loop;
end $$;

create function public.usar_regra(sala uuid, ficha uuid, regra text, revisao uuid)
returns void language plpgsql security definer set search_path='' as $$
begin
 perform 1 from public.modelos_sala where sala_id=sala for share;
 if not exists(select from public.sala_fichas sf join public.fichas f on f.id=sf.ficha_id
   where sf.sala_id=sala and f.id=ficha and f.campanha=sala and sf.jogador=auth.uid() and f.versao=revisao for update of f)
   then raise exception 'Atualize a ficha.'; end if;
 perform public.evento_sistema(sala,'uso',ficha,regra);
end $$;
revoke all on function public.efeitos_sistema(jsonb,jsonb,text,text),public.evento_sistema(uuid,text,uuid,text),
 public.usar_regra(uuid,uuid,text,uuid) from public,anon,authenticated;
grant execute on function public.usar_regra(uuid,uuid,text,uuid) to authenticated;

create function public.controlar_combate(sala uuid, comando text, alvo uuid default null, revisao uuid default null, atributo text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare m public.modelos_sala; mestre uuid; u uuid:=auth.uid(); op jsonb; lista jsonb; resposta jsonb:='true';
 f public.fichas; pericia jsonb; a jsonb; pontos integer:=0; bonus integer:=0; qtd integer; total integer; npc boolean; pessoa uuid; efeitos jsonb; velho integer; anterior uuid;
begin
 select s.mestre into strict mestre from public.salas s where s.id=sala and
   (s.mestre=u or exists(select from public.sala_membros where sala_id=sala and jogador=u));
 select * into strict m from public.modelos_sala where sala_id=sala for update;
 velho:=m.rodada;
 if m.turno>0 then anterior:=(m.iniciativas->(m.turno-1)->>'id')::uuid; end if;
 op:=m.parametros->'mecanica'; lista:=m.iniciativas;
 if (op->>'combate')::boolean is not true then raise exception 'Combate indisponível.'; end if;
 if comando='rolar' then
   if m.rodada>0 or coalesce(op->>'iniciativa','')='' then raise exception 'A iniciativa está fechada.'; end if;
   select * into strict f from public.fichas where id=alvo;
   npc:=exists(select from public.sala_npcs where sala_id=sala and ficha_id=alvo and dono=mestre);
   if npc then
     if u<>mestre then raise exception 'Somente o mestre.'; end if;
   else
     select jogador into strict pessoa from public.sala_fichas where sala_id=sala and ficha_id=alvo and u in (mestre,jogador);
   end if;
   if exists(select from jsonb_array_elements(lista) x where x->>'id'=alvo::text or x->>'pessoa'=pessoa::text)
     then raise exception 'Iniciativa já registrada.'; end if;
   select x into pericia from jsonb_array_elements(f.dados#>'{grupos,myMaster,0,valores}') x where x->>'id'=op->>'iniciativa';
   if not npc and pericia is null then raise exception 'Maestria indisponível.'; end if;
   if (m.modelo->'ativos')?'atributos' then
     atributo:=coalesce(nullif(m.parametros->'vinculos'->>(op->>'iniciativa'),''),atributo);
   else
     atributo:=null;
   end if;
   select x into a from jsonb_array_elements(f.dados#>'{grupos,atributos,0,valores}') x where x->>'id'=atributo;
   if not npc and a is null and (m.modelo->'ativos')?'atributos' and (op->>'usar'<>'nenhum' or op->>'modo'='abaixo') then raise exception 'Escolha um atributo.'; end if;
   efeitos:=case when npc then '{}'::jsonb else public.efeitos_sistema(f.dados,m.parametros,'passivo') end;
   pontos:=coalesce((a->>'valor')::int,0)+coalesce((efeitos->>atributo)::int,0);
   bonus:=coalesce((efeitos->>(op->>'iniciativa'))::int,0)+coalesce((pericia->>'bonus')::int,0)+case when op->>'usar'='bonus' then pontos else 0 end;
   qtd:=case when op->>'usar'='dados' then case when npc then greatest(1,pontos) else pontos end else (op->>'quantidade')::int end;
   if qtd not between 1 and 1000 then raise exception 'Quantidade inválida de dados.'; end if;
   resposta:=public.rolar_dados(sala,case when not npc then alvo end,array_fill((op->>'dado')::int,array[qtd]),bonus,null);
   total:=(resposta->>'total')::int;
   if op->>'modo'='maior' then select max(x::int)+bonus into total from jsonb_array_elements_text(resposta->'valores') x;
   elsif op->>'modo'='sucessos' then select count(*)+bonus into total from jsonb_array_elements_text(resposta->'valores') x where x::int>=coalesce((op->>'limiar')::int,4);
   elsif op->>'modo'='abaixo' then total:=(total<pontos)::int; end if;
   resposta:=resposta||jsonb_build_object('nome','Iniciativa · '||total);
   lista:=lista||jsonb_build_array(jsonb_build_object('pessoa',pessoa,'id',alvo,'nome',coalesce(nullif(f.dados#>>'{personagemInfos,nome}',''),'Personagem'),'valor',total));
   select jsonb_agg(x order by (x->>'valor')::bigint * case when op->>'ordem'='asc' then 1 else -1 end,
    case when op->>'desempate'='nome' then x->>'nome' end,i) into lista from jsonb_array_elements(lista) with ordinality a1(x,i);
 else
   if mestre<>u or revisao is distinct from m.revisao_combate then raise exception 'Atualize a mesa.'; end if;
   if comando='limpar' and m.rodada=0 then
     select coalesce(jsonb_agg(x),'[]') into lista from jsonb_array_elements(lista) x where alvo is not null and x->>'id'<>alvo::text;
   elsif comando='iniciar' and m.rodada=0 then m.rodada:=1;m.turno:=1;
   elsif comando='encerrar' then m.rodada:=0;m.turno:=0;
   elsif comando='proxima' and m.rodada>0 then m.rodada:=m.rodada+1;m.turno:=1;
   elsif comando='avancar' and m.rodada>0 then
     m.turno:=m.turno+1;
     if jsonb_array_length(lista)>0 and m.turno>jsonb_array_length(lista) then m.turno:=1;m.rodada:=m.rodada+1; end if;
   elsif comando='voltar' and m.turno>1 then m.turno:=m.turno-1;
   elsif comando='voltar' and m.rodada>1 then m.rodada:=m.rodada-1;m.turno:=greatest(1,jsonb_array_length(lista));
   else raise exception 'Ação indisponível.'; end if;
 end if;
 if comando in ('avancar','proxima','encerrar') and anterior is not null then perform public.evento_sistema(sala,'fimTurno',anterior); end if;
 if comando='iniciar' then perform public.evento_sistema(sala,'inicio'); end if;
 if m.rodada>velho then perform public.evento_sistema(sala,'rodada'); end if;
 if comando in ('avancar','proxima','iniciar') and lista->(m.turno-1) is not null then
  perform public.evento_sistema(sala,'turno',(lista->(m.turno-1)->>'id')::uuid);
 end if;
 if comando='encerrar' then perform public.evento_sistema(sala,'fim'); end if;
 update public.modelos_sala set rodada=m.rodada,turno=m.turno,iniciativas=lista,revisao_combate=gen_random_uuid() where sala_id=sala;
 insert into public.eventos_sala(sala_id) values(sala) on conflict(sala_id) do update set revisao=gen_random_uuid();
 return resposta;
end $$;
revoke all on function public.controlar_combate(uuid,text,uuid,uuid,text),public.campanha_sistema(text,text,uuid,uuid) from public,anon;
grant execute on function public.controlar_combate(uuid,text,uuid,uuid,text),public.campanha_sistema(text,text,uuid,uuid) to authenticated;

-- O nome do personagem pode ficar em branco.
do $$declare original text; begin
 original:=pg_get_functiondef('public.salvar_personagem(uuid,uuid,uuid,jsonb,text)'::regprocedure);
 execute replace(original,'length(trim(ficha#>>''{personagem,nome}'')) between 1 and 30','length(trim(ficha#>>''{personagem,nome}'')) between 0 and 30');
end $$;
