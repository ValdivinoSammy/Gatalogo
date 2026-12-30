-- Catálogo autenticado. O código nunca sai na listagem pública de itens privados.
create table public.aceites_sistema(
 dono uuid references auth.users on delete cascade, versao integer, momento timestamptz default now(), primary key(dono,versao)
);
create table public.criacoes(
 id uuid primary key, dono uuid not null references auth.users on delete cascade,
 tipo text not null check(tipo in ('sistema','modelo')), codigo uuid unique not null default gen_random_uuid(),
 visibilidade text not null check(visibilidade in ('publico','privado','codigo')),
 versao int not null default 0, conteudo jsonb not null, atualizacao timestamptz not null default now()
);
create table public.edicoes_criacao(
 obra uuid references public.criacoes on delete cascade, versao integer, momento timestamptz default now(),
 conteudo jsonb not null, primary key(obra,versao)
);
create table public.reacoes_criacao(
 obra uuid references public.criacoes on delete cascade, pessoa uuid references auth.users on delete cascade,
 acao text check(acao in ('curtir','importar')), momento timestamptz default now(), primary key(obra,pessoa,acao)
);
create table public.denuncias_criacao(
 id uuid primary key default gen_random_uuid(), obra uuid references public.criacoes on delete set null,
 pessoa uuid references auth.users on delete set null, motivo text, detalhe text, momento timestamptz default now(),
 resolvida boolean default false
);
do $$declare t text; begin
 foreach t in array array['aceites_sistema','criacoes','edicoes_criacao','reacoes_criacao','denuncias_criacao'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from public,anon,authenticated',t);
 end loop;
end$$;
create index criacoes_dono on public.criacoes(dono);
create function public.estudio(acao text, dados jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid(); alvo uuid:=(dados->>'id')::uuid; o public.criacoes; item jsonb; v int;
begin
 if u is null then raise exception 'Entre na sua conta.'; end if;
 if acao='aceitar' then insert into public.aceites_sistema values(u,1,now()) on conflict do nothing; return 'true'; end if;
 if not exists(select from public.aceites_sistema where dono=u and versao=1) then
   if acao='listar' then return 'null'; end if;
   raise exception 'Leia e aceite os termos.';
 end if;
 if acao='listar' or acao='codigo' or acao='abrir' then
  return (select coalesce(jsonb_agg(
    (case when acao='listar' and c.dono<>u then c.conteudo - array['modelo','capitulos','regras','vinculos','mecanica','capa']
          else c.conteudo end) ||
    jsonb_build_object('id',c.id,'autor',p.usuario,'meu',c.dono=u,'codigo',c.codigo,'versao',c.versao,
      'data',c.atualizacao,'curtido',coalesce(r.curtiu,false),'curtidas',r.likes,'importacoes',r.copias,'tendencia',r.recentes,
      'historico',case when acao<>'listar' then (select jsonb_agg(e.momento order by e.versao) from public.edicoes_criacao e where e.obra=c.id) end)
    order by c.atualizacao desc),'[]') from public.criacoes c left join public.perfis p on p.id=c.dono
    cross join lateral (select count(*) filter(where x.acao='curtir') likes,count(*) filter(where x.acao='importar') copias,
      count(*) filter(where x.momento>now()-interval '7 days') recentes,bool_or(x.pessoa=u and x.acao='curtir') curtiu
      from public.reacoes_criacao x where x.obra=c.id) r
    where case when acao='listar' then c.dono=u or c.visibilidade='publico'
      else c.codigo=(dados->>'codigo')::uuid and (c.dono=u or c.visibilidade<>'privado') end);
 end if;
 select * into o from public.criacoes where id=alvo for update;
 if acao='salvar' then
  if o.id is not null and (o.dono<>u or o.tipo<>dados->>'tipo' or o.versao is distinct from (dados->>'versao')::int)
    then raise exception 'Versão desatualizada. Reabra a criação.'; end if;
  if not coalesce(jsonb_typeof(dados->'nome')='string' and jsonb_typeof(dados->'descricao')='string'
    and not exists(select from jsonb_array_elements(dados->'categorias') x where jsonb_typeof(x)<>'string')
    and jsonb_typeof(dados->'mecanica')='object' and jsonb_typeof(dados->'vinculos')='object'
    and not exists(select from jsonb_array_elements(dados->'regras') x where jsonb_typeof(x->'condicoes') is distinct from 'array' or jsonb_typeof(x->'acoes') is distinct from 'array')
    and not exists(select from jsonb_array_elements(dados->'modelo'->'abas') x where jsonb_typeof(x->'campos') is distinct from 'array')
    and public.validar_modelo(dados->'modelo') and length(trim(dados->>'nome')) between 1 and 80
    and jsonb_typeof(dados->'categorias')='array' and jsonb_typeof(dados->'capitulos')='array'
    and jsonb_typeof(dados->'regras')='array' and jsonb_typeof(dados->'modelo'->'ativos')='array',false)
    then raise exception 'Revise o modelo e o nome.'; end if;
  item:=dados-array['autor','meu','codigo','versao','data','curtido','curtidas','importacoes','tendencia','historico'];
  if item=o.conteudo then return to_jsonb(o.versao); end if;
  v:=coalesce(o.versao+1,0);
  if o.id is null then
   insert into public.criacoes(id,dono,tipo,visibilidade,conteudo) values(alvo,u,item->>'tipo',item->>'visibilidade',item);
  else
   update public.criacoes set conteudo=item,visibilidade=item->>'visibilidade',versao=v,atualizacao=now() where id=alvo;
  end if;
  insert into public.edicoes_criacao(obra,versao,conteudo) values(alvo,v,item);
  return to_jsonb(v);
 elsif acao='excluir' and o.dono=u then delete from public.criacoes where id=alvo; return 'true';
 end if;
 if o.id is null or o.codigo is distinct from (dados->>'codigo')::uuid or (o.dono<>u and o.visibilidade='privado')
   then raise exception 'Criação indisponível.'; end if;
 if acao='curtir' and o.visibilidade='publico' and (dados->>'marcar')::boolean is false then
   delete from public.reacoes_criacao r where obra=alvo and pessoa=u and r.acao='curtir';
 elsif acao='importar' or (acao='curtir' and o.visibilidade='publico') then
   insert into public.reacoes_criacao values(alvo,u,acao,now()) on conflict do nothing;
 elsif acao='denunciar' then
   insert into public.denuncias_criacao(obra,pessoa,motivo,detalhe) values(alvo,u,dados->>'motivo',dados->>'detalhe');
 else raise exception 'Operação indisponível.'; end if;
 return 'true';
end $$;
revoke all on function public.estudio(text,jsonb) from public,anon;
grant execute on function public.estudio(text,jsonb) to authenticated;
create table public.moderadores_estudio(pessoa uuid primary key references auth.users on delete cascade);
alter table public.moderadores_estudio enable row level security;
revoke all on public.moderadores_estudio from public,anon,authenticated;
create function public.moderar_estudio(denuncia uuid default null, ocultar boolean default false) returns jsonb
 language plpgsql security definer set search_path='' as $$
declare alvo uuid;
begin
 if not exists(select from public.moderadores_estudio where pessoa=auth.uid()) then return null; end if;
 if denuncia is not null then
  update public.denuncias_criacao set resolvida=true where id=denuncia and not resolvida returning obra into alvo;
  if ocultar then
    update public.criacoes set visibilidade='privado',conteudo=conteudo||'{"visibilidade":"privado"}'::jsonb where id=alvo;
  end if;
 end if;
 return (select coalesce(jsonb_agg(jsonb_build_object('id',d.id,'motivo',d.motivo,'detalhe',d.detalhe,
    'nome',c.conteudo->>'nome','codigo',c.codigo) order by d.momento),'[]')
    from public.denuncias_criacao d left join public.criacoes c on c.id=d.obra where not d.resolvida);
end $$;
revoke all on function public.moderar_estudio(uuid,boolean) from public,anon;
grant execute on function public.moderar_estudio(uuid,boolean) to authenticated;
