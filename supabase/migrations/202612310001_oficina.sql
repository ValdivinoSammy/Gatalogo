-- Comandos da mesa são serializados pelo bloqueio da sala e pela revisão.
alter table public.modelos_sala add column anterior jsonb, add column efeitos_mesa jsonb not null default '[]';

create or replace function public.controlar_combate(sala uuid, comando text, alvo uuid default null, revisao uuid default null, atributo text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare m public.modelos_sala; mestre uuid; u uuid:=auth.uid(); op jsonb; lista jsonb; resposta jsonb:='true';
 f public.fichas; pericia jsonb; a jsonb; pontos integer:=0; bonus integer:=0; qtd integer; total integer; npc boolean; pessoa uuid; efeitos jsonb; velho integer; anterior_id uuid;
 dados_nome text; dados jsonb; pos int; destino int; linha jsonb; antes jsonb; depois jsonb; snapshot jsonb; acao boolean:=false; passos int:=0;
begin
 select s.mestre into strict mestre from public.salas s where s.id=sala and
   (s.mestre=u or exists(select from public.sala_membros where sala_id=sala and jogador=u));
 select * into strict m from public.modelos_sala where sala_id=sala for update;
 velho:=m.rodada;
 if m.turno>0 then anterior_id:=(m.iniciativas->(m.turno-1)->>'id')::uuid; end if;
 op:=m.parametros->'mecanica'; lista:=m.iniciativas;
 if (op->>'combate')::boolean is not true then raise exception 'Combate indisponível.'; end if;

 if comando is null then raise exception 'Ação inválida'; end if;
 if coalesce((op->>'soRodadas')::boolean,false) and comando not in ('proxima','iniciar','encerrar','voltar') then raise exception 'Somente rodadas'; end if;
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

   if op->>'iniciativa'='livre' then
     qtd:=coalesce((op->>'qtd')::int,1); bonus:=coalesce((op->>'mod')::int,0);
     op:=op||jsonb_build_object('dado',coalesce((op->>'face')::int,20),'modo','soma');
   else
     if exists(select from jsonb_array_elements(m.modelo#>'{grupos,atributos,0,valores}') z where z->>'id'=op->>'iniciativa') then
       atributo:=op->>'iniciativa';
     elsif not npc and pericia is null then raise exception 'Maestria indisponível.';
     else atributo:=coalesce(nullif(m.parametros->'vinculos'->>(op->>'iniciativa'),''),atributo); end if;
     if not (m.modelo->'ativos'?'atributos') then atributo:=null; end if;
   select x into a from jsonb_array_elements(f.dados#>'{grupos,atributos,0,valores}') x where x->>'id'=atributo;
   if not npc and a is null and (m.modelo->'ativos')?'atributos' and (op->>'usar'<>'nenhum' or op->>'modo'='abaixo') then raise exception 'Escolha um atributo.'; end if;
   efeitos:=public.totais_mesa(sala,alvo);
   pontos:=coalesce((a->>'valor')::int,0)+coalesce((efeitos->>atributo)::int,0);
   bonus:=case when pericia is null then 0 else coalesce((efeitos->>(op->>'iniciativa'))::int,0) end+coalesce((pericia->>'bonus')::int,0)+case when op->>'usar'='bonus' then pontos else 0 end;
   qtd:=case when op->>'usar'='dados' then case when npc then greatest(1,pontos) else pontos end else (op->>'quantidade')::int end;

   end if;
   if qtd not between 1 and 1000 then raise exception 'Quantidade inválida de dados.'; end if;
   resposta:=public.rolar_dados(sala,case when not npc then alvo end,array_fill((op->>'dado')::int,array[qtd]),bonus,null);
   total:=(resposta->>'total')::int;
   if op->>'modo'='maior' then select max(x::int)+bonus into total from jsonb_array_elements_text(resposta->'valores') x;
   elsif op->>'modo'='sucessos' then select count(*)+bonus into total from jsonb_array_elements_text(resposta->'valores') x where x::int>=coalesce((op->>'limiar')::int,4);
   elsif op->>'modo'='abaixo' then total:=(total<pontos)::int; end if;
   resposta:=resposta||jsonb_build_object('nome','Iniciativa · '||total);

   lista:=lista||jsonb_build_array(jsonb_build_object('pessoa',pessoa,'id',alvo,'nome',coalesce(nullif(f.dados#>>'{personagemInfos,nome}',''),'Personagem'),'valor',total,
     'criterio',case op->>'desempate' when 'bonus' then bonus when 'atributo' then
      (select (x->>'valor')::int from jsonb_array_elements(f.dados#>'{grupos,atributos,0,valores}') x where x->>'id'=op->>'desempatar') end));
   if op->>'ordem' is distinct from 'manual' then
     if op->>'desempate'='rolar' and (select count(*) from jsonb_array_elements(lista) x where (x->>'valor')::int=total)>1 then
       select jsonb_agg(case when (x->>'valor')::int=total then x||jsonb_build_object('criterio',1+floor(random()*20)) else x end order by i)
        into lista from jsonb_array_elements(lista) with ordinality l(x,i);
     end if;
     select jsonb_agg(x order by (x->>'valor')::bigint * case when op->>'ordem'='asc' then 1 else -1 end,
       (x->>'criterio')::int desc nulls last,case when op->>'desempate'='nome' then x->>'nome' end,i)
       into lista from jsonb_array_elements(lista) with ordinality l(x,i);
   end if;
 else
   if revisao is distinct from m.revisao_combate then raise exception 'A mesa mudou. Atualize e tente novamente.'; end if;
   if u<>mestre and not (m.turno>0 and m.rodada>0 and comando='avancar' and not coalesce((lista->(m.turno-1)->>'oculto')::boolean,false) and coalesce((op->>'finalizar')::boolean,false) and
      exists(select from public.sala_fichas where sala_id=sala and ficha_id=coalesce((lista->(m.turno-1)->>'extra')::uuid,anterior_id) and jogador=u))
      then raise exception 'Somente o mestre ou o jogador da vez.'; end if;
   if comando='voltar' and m.anterior is not null then
     if exists(select from jsonb_each_text(m.anterior->'versoes') z left join public.fichas p on p.id=z.key::uuid and p.campanha=sala
        where p.versao is distinct from z.value::uuid) then raise exception 'Uma ficha mudou. Não é seguro desfazer este turno.'; end if;
     update public.fichas p set dados=z.value,versao=gen_random_uuid() from jsonb_each(m.anterior->'fichas') z where p.id=z.key::uuid and p.campanha=sala;
     m.efeitos_mesa:=m.anterior->'efeitos';m.turno:=(m.anterior->>'turno')::int;m.rodada:=(m.anterior->>'rodada')::int;lista:=m.anterior->'lista';
   elsif comando in ('iniciar','avancar','proxima','encerrar') then
     if comando in ('avancar','proxima') then
       perform 1 from public.fichas where campanha=sala order by id for update;
       select jsonb_object_agg(id,ff.dados) into antes from public.fichas ff where campanha=sala;
       snapshot:=jsonb_build_object('efeitos',m.efeitos_mesa,'turno',m.turno,'rodada',m.rodada,'lista',lista,'fichas',coalesce(antes,'{}'));
     end if;
     if comando='iniciar' and m.rodada=0 then
       m.rodada:=1; m.turno:=case when coalesce((op->>'soRodadas')::boolean,false) then 0 else 1 end;
     elsif comando='encerrar' and m.rodada>0 then
       m.rodada:=0; m.turno:=0;
       select coalesce(jsonb_agg(x-'adiado' order by i),'[]') into lista from jsonb_array_elements(lista) with ordinality q(x,i) where not (x?'extra');
     elsif comando='proxima' and m.rodada>0 and jsonb_array_length(lista)=0 then m.rodada:=m.rodada+1;
     elsif comando='avancar' and m.rodada>0 and jsonb_array_length(lista)>0 then m.turno:=m.turno+1;
     else raise exception 'Ação indisponível.'; end if;
     acao:=true;
   elsif comando='limpar' and m.rodada=0 then
     select coalesce(jsonb_agg(x order by i),'[]') into lista from jsonb_array_elements(lista) with ordinality q(x,i) where alvo is not null and x->>'id'<>alvo::text;
   elsif comando='ordenar' then
     select coalesce(jsonb_agg(x order by (x->>'valor')::numeric*case when op->>'ordem'='asc' then 1 else -1 end,
       (x->>'criterio')::int desc nulls last,case when op->>'desempate'='nome' then x->>'nome' end,i),'[]')
       into lista from jsonb_array_elements(lista) with ordinality q(x,i);
   else
     dados:=coalesce(atributo::jsonb,'{}');
     select x,(i-1)::int into linha,pos from jsonb_array_elements(lista) with ordinality q(x,i) where x->>'id'=alvo::text;
     if comando='adicionar' then
       if alvo is not null then
         if linha is not null then raise exception 'Participante já adicionado.'; end if;
         select jogador into pessoa from public.sala_fichas where sala_id=sala and ficha_id=alvo;
         if pessoa is null and not exists(select from public.sala_npcs where sala_id=sala and ficha_id=alvo) then raise exception 'Ficha fora da campanha.';end if;
         if exists(select from jsonb_array_elements(lista) e where e->>'pessoa'=pessoa::text) then raise exception 'Jogador já incluído.';end if;
         select dados2.dados#>>'{personagemInfos,nome}' into strict dados_nome from public.fichas dados2 where dados2.id=alvo;
       else dados_nome:=nullif(trim(dados->>'nome'),'');end if;
       if dados_nome is null then raise exception 'Dê um nome ao participante.'; end if;
       for j in 1..case when alvo is null then least(30,greatest(1,(dados->>'copias')::int)) else 1 end loop
        linha:=jsonb_build_object('id',coalesce(alvo,gen_random_uuid()),'pessoa',pessoa,'nome',left(dados_nome,80)||case when alvo is null and (dados->>'copias')::int>1 then ' '||j else '' end,
        'valor',coalesce((dados->>'valor')::int,0),'oculto',coalesce((dados->>'oculto')::boolean,false));
        destino:=greatest(0,least(jsonb_array_length(lista),(dados->>'pos')::int+j-1));
        lista:=jsonb_insert(lista,array[destino::text],linha);
       end loop;
     elsif linha is null then raise exception 'Participante ausente.';
     elsif comando='adiar' and alvo=anterior_id and not (linha?'adiado') then
       if not exists(select from jsonb_array_elements(lista) with ordinality q(x,i) where i>m.turno and not coalesce((x->>'pausa')::boolean,false)) then
         raise exception 'Não há outro participante disponível nesta rodada.';
       end if;
       lista:=(lista-pos)||jsonb_build_array(linha||'{"adiado":true}'::jsonb);
       acao:=true;
     elsif comando='mover' then
       destino:=greatest(0,least(jsonb_array_length(lista)-1,(dados->>'pos')::int));
       lista:=jsonb_insert(lista-pos,array[destino::text],linha);
     elsif comando='valor' then lista:=jsonb_set(lista,array[pos::text,'valor'],to_jsonb((dados->>'valor')::int));
     elsif comando='ocultar' then lista:=jsonb_set(lista,array[pos::text,'oculto'],to_jsonb(not coalesce((linha->>'oculto')::boolean,false)));
     elsif comando='extra' and m.turno>0 and not (linha?'extra') then lista:=jsonb_insert(lista,array[m.turno::text],(linha-'adiado')||jsonb_build_object('id',gen_random_uuid(),'extra',alvo,'nome',(linha->>'nome')||' · extra'));
     elsif comando='pausar' then lista:=jsonb_set(lista,array[pos::text,'pausa'],to_jsonb(not coalesce((linha->>'pausa')::boolean,false)));
     elsif comando='remover' then lista:=lista-pos;
     else raise exception 'Ação desconhecida.'; end if;
     if alvo=anterior_id and (comando='remover' or (comando='pausar' and (lista->pos->>'pausa')::boolean)) then
       acao:=true;if comando='pausar' then m.turno:=m.turno+1;end if;
     end if;
   end if;
   if not acao and anterior_id is not null and comando<>'voltar' then
     select i::int into m.turno from jsonb_array_elements(lista) with ordinality q(x,i) where x->>'id'=anterior_id::text;
   end if;
 end if;
 if acao then
   if anterior_id is not null and comando<>'adiar' then perform public.evento_sistema(sala,'fimTurno',coalesce((m.iniciativas->(select (i-1)::int from jsonb_array_elements(m.iniciativas) with ordinality q(x,i) where x->>'id'=anterior_id::text)->>'extra')::uuid,anterior_id));end if;
   if comando='avancar' and (lista->(m.turno-2))?'extra' then lista:=lista-(m.turno-2);m.turno:=m.turno-1;end if;
   if m.rodada>0 and jsonb_array_length(lista)>0 then
     loop
       if m.turno>jsonb_array_length(lista) then m.turno:=1;m.rodada:=m.rodada+1;end if;
       exit when not coalesce((lista->(m.turno-1)->>'pausa')::boolean,false);
       passos:=passos+1;
       if passos>=jsonb_array_length(lista) then raise exception 'Retome pelo menos um participante.'; end if;
       m.turno:=m.turno+1;
     end loop;
   elsif m.rodada>0 and comando='remover' then m.turno:=1;end if;
   if m.rodada>velho and velho>0 then
     update public.modelos_sala set efeitos_mesa=(select coalesce(jsonb_agg(x),'[]') from jsonb_array_elements(m.efeitos_mesa) x where (x->>'restante')::int<>1) where sala_id=sala;
   end if;
   if comando='iniciar' then perform public.evento_sistema(sala,'inicio');end if;
   if m.rodada>velho then perform public.evento_sistema(sala,'rodada');end if;
   if m.turno>0 and lista->(m.turno-1) is not null then
     if (lista->(m.turno-1))?'adiado' then
       lista:=lista#-array[(m.turno-1)::text,'adiado'];
     else
       perform public.evento_sistema(sala,'turno',coalesce(lista->(m.turno-1)->>'extra',lista->(m.turno-1)->>'id')::uuid);
     end if;
   end if;
   if comando='encerrar' then perform public.evento_sistema(sala,'fim');end if;
 end if;
 if snapshot is not null then
   select jsonb_object_agg(id,versao) into depois from public.fichas where campanha=sala;
   snapshot:=snapshot||jsonb_build_object('versoes',coalesce(depois,'{}'));
 end if;
 if comando='encerrar' then
   update public.acoes_mesa set disponivel=0,usos=0 where sala_id=sala;
   select coalesce(jsonb_agg(x),'[]') into m.efeitos_mesa from jsonb_array_elements(m.efeitos_mesa) x where (x->>'restante')::int=0;
 elsif acao and m.rodada>velho and velho>0 then
   select coalesce(jsonb_agg(jsonb_set(x,'{restante}',to_jsonb(greatest(0,(x->>'restante')::int-1)))),'[]') into m.efeitos_mesa from jsonb_array_elements(m.efeitos_mesa) x where (x->>'restante')::int<>1;
 end if;
 update public.modelos_sala set efeitos_mesa=m.efeitos_mesa,rodada=m.rodada,turno=m.turno,iniciativas=lista,revisao_combate=gen_random_uuid(),anterior=snapshot where sala_id=sala;
 insert into public.eventos_sala(sala_id) values(sala) on conflict(sala_id) do update set revisao=gen_random_uuid();
 return resposta;
end $$;

-- Solicitações são privadas. Apenas os procedimentos abaixo manipulam a fila.
create table public.acoes_mesa (
 id uuid primary key default gen_random_uuid(), sala_id uuid not null references public.salas on delete cascade,
 personagem_id uuid not null references public.fichas on delete cascade,
 usuario uuid not null references auth.users on delete cascade,
 dados jsonb not null, estado text not null default 'pendente', mensagem text,
 disponivel int not null default 0, usos int not null default 0
);
alter table public.acoes_mesa enable row level security;
revoke all on public.acoes_mesa from public,anon,authenticated;
create index acoes_por_sala on public.acoes_mesa(sala_id,personagem_id);

create function public.pedidos_mesa() returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'campanha',s.nome,'nome',p.dados->>'nome','ficha',f.dados#>>'{personagemInfos,nome}')),'[]')
 from public.acoes_mesa p join public.salas s on s.id=p.sala_id join public.fichas f on f.id=p.personagem_id
 where s.mestre=auth.uid() and p.estado='pendente'
$$;

create function public.acao_mesa(sala uuid, comando text, ficha uuid, payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare m public.modelos_sala; u uuid:=auth.uid(); gm boolean; f public.fichas; p public.acoes_mesa;
 permissoes jsonb; resultado jsonb:='true'; custo int; recurso text; n numeric; valor int; v jsonb; acao jsonb;
begin
 select mestre=u into strict gm from public.salas where id=sala and (mestre=u or exists(select from public.sala_membros where sala_id=sala and jogador=u));
 select * into strict m from public.modelos_sala where sala_id=sala for update;
 permissoes:=m.parametros->'permissoes';
 if comando in ('aprovar','recusar','revisar','usar','excluir') then
   select * into strict p from public.acoes_mesa where id=(payload->>'id')::uuid and sala_id=sala for update;
   if not gm and p.usuario<>u then raise exception 'Ação indisponível.';end if;
   ficha:=p.personagem_id;
 end if;
 select * into strict f from public.fichas where id=ficha and campanha=sala and (gm or dono=u) for update;
 if comando='efeito' and gm then
   if coalesce(trim(payload->>'nome'),'')='' or (payload->>'valor')::int is null then raise exception 'Informe nome e valor.';end if;
   if coalesce(payload->>'evento','passivo') not in ('passivo','turno','fimTurno','rodada')
      or coalesce(payload->>'vis','') not in ('secreta','parcial','publica')
      or nullif(payload->>'alvo','') is null then raise exception 'Confira o efeito.'; end if;
   m.efeitos_mesa:=m.efeitos_mesa||jsonb_build_array(jsonb_build_object('id',gen_random_uuid(),'nome',payload->>'nome',
     'evento',coalesce(payload->>'evento','passivo'),'condicoes',case when coalesce(payload->>'campo','')='' then '[]'::jsonb else jsonb_build_array(jsonb_build_object('campo',payload->>'campo','op',payload->>'op','valor',(payload->>'limiar')::numeric)) end,
     'acoes',jsonb_build_array(jsonb_build_object('alvo',payload->>'alvo','valor',(payload->>'valor')::int)),
     'ficha',ficha,'alvo',payload->>'alvo','valor',(payload->>'valor')::int,'vis',payload->>'vis','restante',greatest(0,(payload->>'rodadas')::int)));
   update public.modelos_sala set efeitos_mesa=m.efeitos_mesa where sala_id=sala;
 elsif comando='retirar' and gm then
   update public.modelos_sala set efeitos_mesa=(select coalesce(jsonb_agg(x),'[]') from jsonb_array_elements(m.efeitos_mesa) x where x->>'id'<>payload->>'id') where sala_id=sala;
 elsif comando='excluir' then
   delete from public.acoes_mesa where id=p.id;
 elsif comando in ('aprovar','recusar','revisar') and gm and p.estado='pendente' then
   if comando='aprovar' and p.dados->>'tipo'='troca' then
     if f.dados#>>array['respostas',p.dados->>'campo'] is distinct from p.dados->>'de' then raise exception 'A escolha mudou.';end if;
     update public.fichas set dados=jsonb_set(f.dados,array['respostas',p.dados->>'campo'],p.dados->'para'),versao=gen_random_uuid() where id=ficha;
   end if;
   update public.acoes_mesa set estado=case comando when 'aprovar' then 'aprovada' when 'revisar' then 'revisar' else 'recusada' end,
     mensagem=left(payload->>'comentario',400) where id=p.id;
 elsif comando in ('criar','usar') and f.dono=u then
   acao:=case when comando='usar' then p.dados else payload end;
   if not coalesce((permissoes->>'ativar')::boolean,false) or acao->>'tipo' not in ('equipamentos','habilidades','magias','personalizadas')
      or not coalesce((permissoes->>(acao->>'tipo'))::boolean,false)
      or not exists(select from jsonb_array_elements_text(m.modelo->'ativos') x where x=acao->>'modulo' and
         (x=acao->>'tipo' or (acao->>'tipo'='personalizadas' and exists(select from jsonb_array_elements(m.modelo->'abas') t where t->>'id'=x and x not in ('habilidades','magias','notas','companheiros','condicoes','moedas','missoes','talentos','resistencias','reputacao')))))
      then raise exception 'Automação não permitida.';end if;
   custo:=(acao->>'custo')::int; recurso:=acao->>'recurso';valor:=(acao->>'bonus')::int;
   v:=f.dados#>'{grupos,status,0,valores}';
   if not coalesce(trim(acao->>'nome')<>'' and custo between -100000 and 100000 and v?recurso and v?(recurso||'MAX')
     and (acao->>'recarga')::int>=0 and (acao->>'limite')::int>=0 and (acao->>'qtd')::int between 1 and 1000
     and (acao->>'dado')::int in (4,6,8,10,12,20,100) and valor is not null,false) then raise exception 'Confira os dados da habilidade.';end if;
   if comando='criar' then
     p.estado:=
      case when (permissoes->>'aprovar')::boolean or custo<0 or valor>0 then 'pendente' else 'aprovada' end;
     if acao?'substituir' then
       update public.acoes_mesa a set dados=acao-'substituir',estado=p.estado,mensagem=null
         where a.id=(acao->>'substituir')::uuid and a.sala_id=sala and a.usuario=u
         and a.personagem_id=ficha and a.dados->>'tipo'<>'troca';
       if not found then raise exception 'Habilidade indisponível.';end if;
     else
       insert into public.acoes_mesa(sala_id,personagem_id,usuario,dados,estado) values(sala,ficha,u,acao,p.estado);
     end if;
   else
     if p.estado<>'aprovada' or m.rodada<p.disponivel or ((acao->>'limite')::int>0 and p.usos>=(acao->>'limite')::int) then raise exception 'Habilidade indisponível.';end if;
     if (acao->>'recarga')::int>0 and m.rodada=0 then raise exception 'Inicie o combate para contar a recarga.';end if;
     n:=(v->>recurso)::numeric-custo;
     if n<0 then raise exception 'Recurso insuficiente.';end if;
     v:=jsonb_set(v,array[recurso],to_jsonb(least(n,(v->>(recurso||'MAX'))::numeric)));
     resultado:=public.rolar_dados(sala,case when not gm then ficha end,array_fill((acao->>'dado')::int,array[(acao->>'qtd')::int]),valor,null)
        ||jsonb_build_object('nome',acao->>'nome');
     update public.fichas set dados=jsonb_set(jsonb_set(f.dados,'{status}',v),'{grupos,status,0,valores}',v),versao=gen_random_uuid() where id=ficha;
     update public.acoes_mesa set usos=usos+1,disponivel=m.rodada+(acao->>'recarga')::int where id=p.id;
   end if;
 else raise exception 'Ação indisponível.';end if;
 update public.modelos_sala set anterior=null where sala_id=sala;
 insert into public.eventos_sala(sala_id) values(sala) on conflict(sala_id) do update set revisao=gen_random_uuid();
 return resultado;
end $$;
revoke all on function public.acao_mesa(uuid,text,uuid,jsonb), public.pedidos_mesa() from public,anon;
grant execute on function public.acao_mesa(uuid,text,uuid,jsonb), public.pedidos_mesa() to authenticated;
