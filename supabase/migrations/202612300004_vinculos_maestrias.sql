-- Mantém a validação e o bloqueio de versão da gravação original.
-- Se o mestre fixar um vínculo depois, descarte a preferência antiga.
do $$
declare
  original text := pg_get_functiondef('public.salvar_personagem(uuid,uuid,uuid,jsonb,text)'::regprocedure);
  trecho text := $sql$ficha := jsonb_build_object('personagemInfos',$sql$;
begin
  if strpos(original, trecho) = 0 then raise exception 'Revise salvar_personagem'; end if;
  execute replace(original, trecho, $sql$
  ficha := jsonb_build_object('vinculos', coalesce((
    select jsonb_object_agg(p.key,p.value)
    from public.modelos_sala m
    cross join lateral jsonb_each(ficha->'vinculos') p
    where m.sala_id=sala and m.parametros is not null
      and coalesce(m.parametros->'vinculos'->>p.key,'')=''
      and coalesce(m.modelo->'ativos' ?& array['atributos','myMaster'],true)
      and exists (select from jsonb_array_elements(m.modelo#>'{grupos,myMaster,0,valores}') x where x->>'id'=p.key)
      and exists (select from jsonb_array_elements(m.modelo#>'{grupos,atributos,0,valores}') x where x->'id'=p.value)
  ), '{}'::jsonb), 'personagemInfos',$sql$);
end $$;
