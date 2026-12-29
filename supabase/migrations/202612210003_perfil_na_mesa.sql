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
    when p.mestre then f.dados || jsonb_build_object('jogador',
      jsonb_build_object('nome', perfil.nome, 'foto', perfil.foto))
    else jsonb_build_object(
      'personagemInfos', jsonb_build_object('nome', f.dados #>> '{personagemInfos,nome}',
                                           'cr', f.dados #>> '{personagemInfos,cr}'),
      'status', jsonb_build_object('PV', f.dados #>> '{status,PV}', 'PVMAX', f.dados #>> '{status,PVMAX}',
                                   'MMS', f.dados #>> '{status,MMS}', 'MMSMAX', f.dados #>> '{status,MMSMAX}')
    ) end,
    case when p.mestre or f.dono = auth.uid() then f.foto end
  from participantes p join public.fichas f on f.id = p.ficha_id
  left join public.perfis perfil on perfil.id = f.dono and p.mestre
  order by f.id
$$;
revoke execute on function public.fichas_da_sala(uuid) from public, anon;
grant execute on function public.fichas_da_sala(uuid) to authenticated;

create function public.mestre_pode_ver_avatar(caminho text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select from public.perfis p
    join public.sala_fichas v on v.jogador = p.id
    join public.salas s on s.id = v.sala_id
    where s.mestre = auth.uid() and p.foto = caminho
      and split_part(caminho, '/', 1) = p.id::text
  )
$$;
revoke execute on function public.mestre_pode_ver_avatar(text) from public, anon;
grant execute on function public.mestre_pode_ver_avatar(text) to authenticated;
create policy avatares_da_mesa on storage.objects for select to authenticated
  using (bucket_id = 'gatalogo-fotos' and public.mestre_pode_ver_avatar(name));
