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
   where mestre or (not coalesce((x->>'oculto')::boolean,false) and (vis='completa' or (vis='atual' and i=m.turno) or (vis='parcial' and x->>'pessoa' is not null) or (vis<>'atual' and x->>'pessoa'=auth.uid()::text)));
 return d||jsonb_build_object('introducao',m.introducao,'sistema',m.sistema,'regras',m.regras,
  'parametros',m.parametros-'estrutura'-'execucao','edicao',m.edicao,
  'nova',case when mestre then (select c.versao from public.criacoes c where c.id=m.origem and c.dono=auth.uid()) end,
  'origem',case when mestre then m.origem end,
  'efeitos',case when mestre then m.efeitos_mesa else '[]' end,
  'acoes',(select coalesce(jsonb_agg(to_jsonb(p)),'[]') from public.acoes_mesa p where p.sala_id=sala and (mestre or p.usuario=auth.uid())),
  'combate',jsonb_build_object('rodada',m.rodada,'turno',case when mestre then m.turno else (select i from jsonb_array_elements(lista) with ordinality z(x,i) where x->>'id'=atual->>'id') end,'lista',lista,'revisao',m.revisao_combate,
   'desfazer',mestre and m.anterior is not null,'minhaVez',m.turno>0 and atual->>'pessoa'=auth.uid()::text and not coalesce((atual->>'oculto')::boolean,false),'atual',case when m.turno>0 and exists(select from jsonb_array_elements(lista) el where el->>'id'=atual->>'id') then atual->>'id' end));
end $$;


create or replace function public.efeitos_sistema(d jsonb, config jsonb, evento text, regra text default null)
returns jsonb language plpgsql immutable set search_path='' as $$
declare r jsonb; c jsonb; a jsonb; x jsonb; v jsonb:=coalesce(d->'respostas','{}')||coalesce(d#>'{grupos,status,0,respostas}','{}')||(d#>'{grupos,status,0,valores}');
 acum jsonb:='{}'; ok boolean; ou boolean; passa boolean; num numeric; delta numeric; chave text; alvo numeric; texto text; fixo boolean;
begin
 for x in select z from jsonb_array_elements((d#>'{grupos,atributos}')||(d#>'{grupos,myMaster}')) t,
       jsonb_array_elements(t->'valores') z where t->'propria' is distinct from 'true'::jsonb loop
   if x->>'id' is not null then v:=v||jsonb_build_object(x->>'id',coalesce(x->'valor',x->'bonus'));end if;
 end loop;
 v:=v||jsonb_build_object('vida%',coalesce(100*(v->>'PV')::numeric/nullif((v->>'PVMAX')::numeric,0),0),
   'peso',(select coalesce(sum(coalesce(nullif(i->>'peso','')::numeric,0)*(i->>'quantidade')::numeric),0) from jsonb_array_elements(d#>'{grupos,inventario}') t,jsonb_array_elements(t->'valores') i));
 for r in select * from jsonb_array_elements(coalesce(config->'execucao',config->'regras')) loop
  if r->>'evento' is distinct from evento or (regra is not null and r->>'id' is distinct from regra) then continue; end if;
  ou:=coalesce((r->>'ou')::boolean,false);
  ok:=not ou or jsonb_array_length(r->'condicoes')=0;
  for c,fixo in select z,false from jsonb_array_elements(r->'condicoes') z union all select z,true from jsonb_array_elements(r->'requisitos') z loop
   texto:=v->>(c->>'campo');
   if c->'atual'='true' and texto ~ '^-?[0-9]+([.][0-9]+)?$' then
     texto:=(texto::numeric+coalesce((config->'bonusAtuais'->>(c->>'campo'))::numeric,0))::text;
   end if;
   if c->>'campo'='equipado' then
     passa:=exists(select from jsonb_array_elements(d#>'{grupos,inventario}') t,jsonb_array_elements(t->'valores') i where i->'equipado'='true' and i->>'nome'=c->>'item');
   elsif c->>'campo'='registro' then
     passa:=exists(select from jsonb_each(d->'registros') t,jsonb_array_elements(t.value) l,jsonb_each_text(l) j where j.value=c->>'valor');
   elsif texto is null then passa:=false;
   elsif c->>'op'='inclui' then passa:=c->>'valor'=any(string_to_array(texto,' | '));
   elsif coalesce(c->>'outro','')='' and c->>'op' in ('=','!=') then
     passa:=case when c->>'op'='=' then texto=c->>'valor' else texto<>c->>'valor' end;
   elsif texto ~ '^-?[0-9]+([.][0-9]+)?$' then
     num:=texto::numeric;
     alvo:=case when coalesce(c->>'outro','')<>'' then nullif(v->>(c->>'outro'),'')::numeric*coalesce((c->>'fator')::numeric,1) else nullif(c->>'valor','')::numeric end;
     passa:=case c->>'op' when '<=' then num<=alvo when '>=' then num>=alvo when '>' then num>alvo when '<' then num<alvo when '!=' then num<>alvo else num=alvo end;
   else passa:=false;end if;
   ok:=case when ou and not fixo then ok or passa else ok and passa end;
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

-- A primeira etapa não depende do total. A segunda lê essa etapa sem realimentar a própria regra.
create function public.usa_bonus_atual(r jsonb) returns boolean language sql immutable set search_path='' as $$
 select coalesce(r->'condicoes' @> '[{"atual":true}]'::jsonb,false)
     or coalesce(r->'requisitos' @> '[{"atual":true}]'::jsonb,false)
$$;
create function public.bonus_etapa(sala uuid, alvo uuid, mestre boolean, somente_base boolean) returns jsonb
 language plpgsql stable security definer set search_path='' as $$
declare atuais jsonb; m public.modelos_sala; f record; r jsonb; resultado jsonb:='[]'; v jsonb; k text; n numeric; vistos text[]:='{}'; chave text;
begin
 select * into m from public.modelos_sala where sala_id=sala;
 if m.parametros is null then return '[]';end if;
 for f in select p.id,p.dados from public.fichas p where p.campanha=sala and (p.id=alvo or exists(select from public.sala_fichas sf where sf.sala_id=sala and sf.ficha_id=p.id)) order by p.id loop
  atuais:=null;
  for r in select z from jsonb_array_elements(coalesce(m.parametros->'execucao',m.parametros->'regras')) z where z->>'evento'='passivo' loop
    if f.id=alvo and r->>'destino'='aliados' or f.id<>alvo and coalesce(r->>'destino','proprio') not in ('grupo','aliados') then continue;end if;
    if f.id<>alvo and not exists(select from public.sala_fichas where sala_id=sala and ficha_id=alvo) then continue;end if;
    if public.usa_bonus_atual(r) then
      if somente_base then continue;end if;
      if atuais is null then
        select coalesce(jsonb_object_agg(campo,total),'{}') into atuais from (
          select x->>'alvo' campo,sum((x->>'valor')::numeric) total
          from jsonb_array_elements(public.bonus_etapa(sala,f.id,true,true)) x group by 1
        ) somas;
      end if;
    end if;
    v:=public.efeitos_sistema(f.dados,jsonb_build_object('regras',jsonb_build_array(r),'bonusAtuais',atuais),'passivo');
    for k,n in select key,value::numeric from jsonb_each_text(v) loop
     chave:=(r->>'id')||':'||k;
     if chave=any(vistos) and not coalesce((r->>'acumular')::boolean,false) then continue;end if;
     vistos:=array_append(vistos,chave);
     resultado:=resultado||jsonb_build_array(jsonb_build_object('id',r->>'id','aliado',f.id<>alvo,'nome',r->>'nome','alvo',k,'valor',n));
    end loop;
  end loop;
 end loop;
 for r in select x from jsonb_array_elements(m.efeitos_mesa) x where x->>'ficha'=alvo::text and (mestre or x->>'vis'<>'secreta') loop
    if public.efeitos_sistema((select dados from public.fichas where id=alvo),jsonb_build_object('regras',jsonb_build_array(r)),'passivo')='{}' then continue;end if;
    resultado:=resultado||jsonb_build_array(jsonb_build_object('nome',case when mestre or r->>'vis'='publica' then r->>'nome' else 'Modificador' end,
    'mesa',true,'alvo',r->>'alvo','valor',(r->>'valor')::numeric));
 end loop;
 return resultado;
end $$;

create function public.bonus_mesa(sala uuid, alvo uuid, mestre boolean) returns jsonb
 language sql stable security definer set search_path='' as $$
 select public.bonus_etapa(sala,alvo,mestre,false)
$$;
revoke all on function public.bonus_etapa(uuid,uuid,boolean,boolean),public.usa_bonus_atual(jsonb) from public,anon,authenticated;

create function public.totais_mesa(sala uuid, alvo uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_object_agg(k,n),'{}') from (select x->>'alvo' k,sum((x->>'valor')::numeric) n from jsonb_array_elements(public.bonus_mesa(sala,alvo,true)) x group by 1) a
$$;
revoke all on function public.bonus_mesa(uuid,uuid,boolean), public.totais_mesa(uuid,uuid) from public,anon,authenticated;

-- A ficha pública não precisa receber os modificadores secretos da mesa.
create function public.testar_maestria(sala uuid, personagem uuid, pericia text, escolha text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 m public.modelos_sala; op jsonb; d jsonb; p jsonb; a jsonb; atributo text;
 efeitos jsonb; pontos int:=0; modificador int; qtd int; faces int[]; mestre boolean; npc boolean;
begin
 select s.mestre=auth.uid() into strict mestre from public.salas s where s.id=sala;
 select * into strict m from public.modelos_sala where sala_id=sala for share;
 npc:=mestre and exists(select from public.sala_npcs where sala_id=sala and ficha_id=personagem and dono=auth.uid());
 if not npc and not exists(select from public.sala_fichas where sala_id=sala and ficha_id=personagem and (mestre or jogador=auth.uid())) then
   raise exception 'Ficha indisponível.';
 end if;
 op:=m.parametros->'mecanica';
 if op is null or not (m.modelo->'ativos' ?& array['dados','myMaster']) or
   ((op->>'combate')::boolean and not coalesce((op->>'soRodadas')::boolean,false) and op->>'iniciativa'=pericia) then
   raise exception 'Teste indisponível. Confira as opções da mesa.';
 end if;
 select dados into strict d from public.fichas where id=personagem and campanha=sala for share;
 select x into strict p from jsonb_array_elements(d#>'{grupos,myMaster}') t,
    jsonb_array_elements(t->'valores') x where x->>'id'=pericia and (mestre or t->'propria'='true' or exists(
    select from jsonb_array_elements(public.estrutura_visivel(sala)#>'{modelo,grupos,myMaster}') z where z->>'id'=t->>'id'));
 efeitos:=public.totais_mesa(sala,personagem);
 if m.modelo->'ativos'?'atributos' then
   atributo:=coalesce(nullif(m.parametros->'vinculos'->>pericia,''),escolha);
   select x into a from jsonb_array_elements(d#>'{grupos,atributos,0,valores}') x where x->>'id'=atributo;
   a:=coalesce(a,d#>'{grupos,atributos,0,valores,0}');
   pontos:=coalesce((a->>'valor')::int,0)+coalesce((efeitos->>(a->>'id'))::int,0);
 end if;
 qtd:=case when op->>'usar'='dados' then pontos else (op->>'quantidade')::int end;
 if qtd is null or qtd not between 1 and 1000 then raise exception 'A quantidade precisa ficar entre 1 e 1000 dados.';end if;
 modificador:=coalesce((p->>'bonus')::int,0)+coalesce((efeitos->>pericia)::int,0)+case when op->>'usar'='bonus' then pontos else 0 end;
 faces:=array_fill((op->>'dado')::int,array[qtd]);
 return public.rolar_dados(sala,case when not npc then personagem end,faces,modificador,null)
    ||jsonb_build_object('dados',faces,'bonus',modificador,'pontos',case when op->>'modo'='abaixo' then pontos else 0 end);
end $$;
revoke all on function public.testar_maestria(uuid,uuid,text,text) from public,anon;
grant execute on function public.testar_maestria(uuid,uuid,text,text) to authenticated;

create or replace function public.evento_sistema(sala uuid, evento text, ficha uuid default null, regra text default null)
returns void language plpgsql security definer set search_path='' as $$
declare atuais jsonb; config jsonb; locais jsonb; individuais jsonb; f record; d jsonb; alteracoes jsonb; v jsonb; k text; delta numeric; atual numeric;
 sec text; x jsonb; it int; indice int; campo text;
begin
 select parametros,efeitos_mesa into strict config,locais from public.modelos_sala where sala_id=sala;
 if not exists(select from jsonb_array_elements(coalesce(config->'regras','[]')||locais) r where r->>'evento'=evento) then return; end if;
 for f in select p.id,p.dados from public.fichas p
  where p.campanha=sala  and (ficha is null or p.id=ficha) order by p.id for update of p loop
  d:=f.dados;
  select coalesce(jsonb_agg(r),'[]') into individuais from jsonb_array_elements(locais) r where r->>'ficha'=f.id::text;
  atuais:=null;
  if exists(select from jsonb_array_elements(coalesce(config->'execucao',config->'regras','[]')) r
     where r->>'evento'=evento and public.usa_bonus_atual(r)) then
    select coalesce(jsonb_object_agg(campo_id,total),'{}') into atuais from (
      select e->>'alvo' campo_id,sum((e->>'valor')::numeric) total
      from jsonb_array_elements(public.bonus_etapa(sala,f.id,true,true)) e group by 1
    ) somas;
  end if;
  alteracoes:=public.efeitos_sistema(d,jsonb_build_object('regras',coalesce(config->'execucao',config->'regras','[]')||individuais,'bonusAtuais',atuais),evento,regra);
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
   elsif exists(select from jsonb_array_elements(config#>'{estrutura,grupos,status,0,regras,campos}') c where c->>'id'=k and c->>'tipo'='numero') then
    d:=jsonb_set(d,'{grupos,status,0,respostas}',coalesce(d#>'{grupos,status,0,respostas}','{}')||
       jsonb_build_object(k,(coalesce(nullif(d#>>array['grupos','status','0','respostas',k],'')::numeric,0)+delta)::text));
   elsif exists(select from jsonb_array_elements(config#>'{estrutura,campos}') c where c->>'id'=k and c->>'tipo'='numero' and c->>'exibir' is distinct from 'calculado') then
    d:=jsonb_set(d,array['respostas',k],to_jsonb((coalesce(nullif(d->'respostas'->>k,'')::numeric,0)+delta)::text));
   end if;
  end loop;
  for k in select jsonb_object_keys(v) loop
    if v?(k||'MAX') then v:=v||jsonb_build_object(k,least((v->>k)::numeric,(v->>(k||'MAX'))::numeric)); end if;
  end loop;
  d:=jsonb_set(jsonb_set(d,'{grupos,status,0,valores}',v),'{status}',v);
  foreach sec in array array['atributos','myMaster'] loop
   campo:=case when sec='atributos' then 'valor' else 'bonus' end;
   for it in 0..jsonb_array_length(d#>array['grupos',sec])-1 loop
   if d#>array['grupos',sec,it::text,'propria']='true' then continue;end if;
   for x,indice in select z,(i-1)::int from jsonb_array_elements(d#>array['grupos',sec,it::text,'valores']) with ordinality t(z,i) loop
    if alteracoes?(x->>'id') then
      atual:=(x->>campo)::numeric+(alteracoes->>(x->>'id'))::numeric;
      if sec='atributos' then atual:=greatest(0,least(atual,(d#>>array['grupos','atributos',it::text,'regras','maxAtributo'])::numeric)); end if;
      d:=jsonb_set(d,array['grupos',sec,it::text,'valores',indice::text,campo],to_jsonb(atual));
    end if;
   end loop;
   end loop;
  end loop;
  update public.fichas set dados=d,versao=gen_random_uuid(),atualizada_em=(extract(epoch from clock_timestamp())*1000)::bigint where id=f.id;
 end loop;
end $$;


create or replace function public.usar_regra(sala uuid, ficha uuid, regra text, revisao uuid)
returns void language plpgsql security definer set search_path='' as $$
begin
 perform 1 from public.modelos_sala where sala_id=sala for update;
 if not exists(select from public.sala_npcs sn join public.fichas n on n.id=sn.ficha_id where sn.sala_id=sala and n.id=ficha and n.campanha=sala and n.versao=revisao and sn.dono=auth.uid() for update of n) and not exists(select from public.sala_fichas sf join public.fichas f on f.id=sf.ficha_id
   where sf.sala_id=sala and f.id=ficha and f.campanha=sala and sf.jogador=auth.uid() and f.versao=revisao for update of f)
   then raise exception 'Atualize a ficha.'; end if;
 perform public.evento_sistema(sala,'uso',ficha,regra);
end $$;
create or replace function public.fichas_da_sala(sala uuid)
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
    if dados?'grupos' and exists(select from public.modelos_sala where sala_id=sala and parametros is not null) then
      dados:=dados||jsonb_build_object('efeitosMesa',public.bonus_mesa(sala,item.id,exists(select from public.salas where salas.id=sala and mestre=auth.uid())));
    end if;
    return next;
  end loop;
end $$;


-- Reutiliza a validação e o controle de versão das fichas da mesa.
do $$
declare original text:=pg_get_functiondef('public.salvar_personagem(uuid,uuid,uuid,jsonb,text)'::regprocedure);
begin
 if strpos(original,'join public.sala_membros a using(sala_id)')=0 or strpos(original,'insert into public.sala_fichas')=0 then raise exception 'Revisar salvar_personagem';end if;
 original:=replace(original,'join public.sala_membros a using(sala_id)','join public.salas a on a.id=m.sala_id');
 original:=replace(original,'and a.jogador=auth.uid() for share of m,a;', 'and (a.mestre=auth.uid() or exists(select from public.sala_membros where sala_id=sala and jogador=auth.uid())) for share of m,a;');
 original:=replace(original,'insert into public.sala_fichas(sala_id,jogador,ficha_id) values(sala,auth.uid(),identificador);',
 $npc$if exists(select from public.salas where id=sala and mestre=auth.uid()) then
     insert into public.sala_npcs(sala_id,dono,ficha_id) values(sala,auth.uid(),identificador);
   else
     insert into public.sala_fichas(sala_id,jogador,ficha_id) values(sala,auth.uid(),identificador);
   end if;$npc$);
 original:=replace(original,'perform public.conferir_respostas(visivel',$valid$
 for linha in select x from jsonb_array_elements(visivel->'campos') x loop
   sec:=linha->>'id';
   if linha->>'exibir'='calculado' then
     ficha:=ficha#-array['respostas',sec];
   elsif linha->>'formato'='entidade' and coalesce(ficha#>>array['respostas',sec],'')<>'' and not exists(
     select from jsonb_array_elements(visivel->'campos') c,jsonb_array_elements(c->'catalogo') o
     where c->>'id'=linha->>'referencia' and o->>'nome'=ficha#>>array['respostas',sec]
   ) then raise exception 'Referência inválida para %',linha->>'nome';end if;
 end loop;
 for linha in select x from jsonb_array_elements(visivel->'campos') x where jsonb_array_length(x->'catalogo')>0 loop
   sec:=linha->>'id';
   if coalesce(ficha#>>array['respostas',sec],'')<>'' and
     (coalesce(linha->>'formato','')<>'multi' and strpos(ficha#>>array['respostas',sec],' | ')>0 or
      exists(select from unnest(string_to_array(ficha#>>array['respostas',sec],' | ')) escolha
       where not exists(select from jsonb_array_elements(linha->'catalogo') o where o->>'nome'=escolha))) then raise exception 'Opção inválida para %',linha->>'nome';end if;
   if coalesce(anterior#>>array['respostas',sec],'')<>'' and
     anterior#>>array['respostas',sec] is distinct from ficha#>>array['respostas',sec] and
     not exists(select from public.salas where id=sala and mestre=auth.uid()) then
     if linha->>'troca'='fixa' then raise exception 'A escolha de % é permanente.',linha->>'nome';
     elsif linha->>'troca'='aprovar' then
       delete from public.acoes_mesa p where p.personagem_id=personagem and p.estado='pendente' and p.dados->>'tipo'='troca' and p.dados->>'campo'=sec;
       insert into public.acoes_mesa(sala_id,personagem_id,usuario,dados) values(sala,personagem,auth.uid(),
       jsonb_build_object('tipo','troca','nome','Alterar '||(linha->>'nome'),'campo',sec,'de',anterior#>>array['respostas',sec],'para',coalesce(ficha#>>array['respostas',sec],'')));
       ficha:=jsonb_set(ficha,array['respostas',sec],anterior#>array['respostas',sec]);
     end if;
   end if;
 end loop;
 perform public.conferir_respostas(visivel$valid$);
 if strpos(original,'Referência inválida')=0 or strpos(original,'insert into public.sala_npcs')=0 then raise exception 'Revisar validação de personagens';end if;
 execute original;
end $$;