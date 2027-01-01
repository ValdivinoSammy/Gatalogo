-- Resumos para a navegação. Só a criação de campanha precisa dos modelos completos do dono.
create function public.catalogo_estudio(campanha boolean default false) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid := auth.uid();
begin
  if u is null or not exists(select from public.aceites_sistema where dono=u and versao=1) then
    return null;
  end if;
  if campanha then
    return (select coalesce(jsonb_agg(jsonb_build_object('id',id,'nome',conteudo->>'nome',
      'versao',versao,'modelo',conteudo->'modelo') order by atualizacao desc),'[]')
      from public.criacoes where dono=u and tipo='sistema');
  end if;
  return (select coalesce(jsonb_agg(jsonb_build_object(
    'id',c.id,'nome',c.conteudo->>'nome','tipo',c.tipo,'visibilidade',c.visibilidade,
    'categorias',c.conteudo->'categorias','versao',c.versao,'codigo',c.codigo,
    'descricao',case when c.dono=u then left(c.conteudo->>'descricao',240) end,
    'autor',p.usuario,'fotoAutor',p.foto,'meu',c.dono=u,'data',c.atualizacao,
    'curtido',r.curtiu,'curtidas',r.likes,'importacoes',r.copias,'tendencia',r.recentes)
    order by c.atualizacao desc),'[]')
    from public.criacoes c left join public.perfis p on p.id=c.dono
    cross join lateral (select count(*) filter(where x.acao='curtir') likes,
      count(*) filter(where x.acao='importar') copias,
      count(*) filter(where x.momento>now()-interval '7 days') recentes,
      coalesce(bool_or(x.pessoa=u and x.acao='curtir'),false) curtiu
      from public.reacoes_criacao x where x.obra=c.id) r
    where c.dono=u or c.visibilidade='publico');
end $$;

create function public.avatar_autor(caminho text) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select from public.perfis p join public.criacoes c on c.dono=p.id
    where p.foto=caminho and p.id::text=split_part(caminho,'/',1) and c.visibilidade='publico'
      and exists(select from public.aceites_sistema where dono=auth.uid() and versao=1))
$$;
create policy avatar_autor_publicado on storage.objects for select to authenticated
  using (bucket_id='gatalogo-fotos' and public.avatar_autor(name));

-- As imagens são gravadas na mesma transação da denúncia. Sem URLs públicas.
alter table public.denuncias_criacao add column provas jsonb not null default '[]';
create function public.denunciar_criacao(obra_id uuid, codigo_obra uuid, razao text, relato text, imagens jsonb)
returns boolean language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); imagem text;
begin
  if u is null or not exists(select from public.aceites_sistema where dono=u and versao=1)
    or not exists(select from public.criacoes where id=obra_id and dono<>u and codigo=codigo_obra and visibilidade<>'privado')
    then raise exception 'Publicação indisponível.'; end if;
  if razao is null or razao not in ('Direitos autorais','Privacidade','Abuso','Outro')
    or length(relato)>4000 or jsonb_typeof(imagens) is distinct from 'array' or jsonb_array_length(imagens)>3
    then raise exception 'Confira os dados da denúncia.'; end if;
  for imagem in select jsonb_array_elements_text(imagens) loop
    if imagem is null or length(imagem)>350000 or imagem !~ '^data:image/(webp|jpeg);base64,[A-Za-z0-9+/]+=*$'
      then raise exception 'Imagem inválida.'; end if;
  end loop;
  -- Serializa a cota por usuário sem bloquear denúncias de outras pessoas.
  perform 1 from public.aceites_sistema where dono=u and versao=1 for update;
  if (select count(*) from public.denuncias_criacao where pessoa=u and momento>now()-interval '1 hour')>=10
    then raise exception 'Limite de denúncias por hora atingido. Tente novamente mais tarde.'; end if;
  insert into public.denuncias_criacao(obra,pessoa,motivo,detalhe,provas)
    values(obra_id,u,razao,relato,imagens);
  return true;
end $$;

create function public.provas_denuncia(denuncia_id uuid) returns jsonb
language sql stable security definer set search_path='' as $$
  select provas from public.denuncias_criacao where id=denuncia_id and not resolvida
    and exists(select from public.moderadores_estudio where pessoa=auth.uid())
$$;
revoke all on function public.catalogo_estudio(boolean),public.avatar_autor(text),
  public.denunciar_criacao(uuid,uuid,text,text,jsonb),public.provas_denuncia(uuid) from public,anon;
grant execute on function public.catalogo_estudio(boolean),public.avatar_autor(text),
  public.denunciar_criacao(uuid,uuid,text,text,jsonb),public.provas_denuncia(uuid) to authenticated;
