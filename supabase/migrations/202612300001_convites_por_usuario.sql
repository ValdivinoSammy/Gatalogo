-- O convite continua ligado ao UUID mesmo se o jogador mudar de @.
drop function public.convidar_amigo(uuid, text);

create function public.convidar_amigo(sala uuid, usuario_destino text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  alvo uuid;
  apelido text := lower(btrim(usuario_destino));
begin
  if not exists (select from public.salas s where s.id = sala and s.mestre = auth.uid()) then
    raise exception 'Apenas o mestre pode convidar jogadores.';
  end if;
  if apelido is null or apelido !~ '^@?[a-z0-9_]{3,24}$' then
    raise exception 'Informe o @ do jogador no Gatálogo.';
  end if;
  select p.id into alvo
    from public.perfis p join auth.users u on u.id = p.id
    where p.usuario = ltrim(apelido, '@')
      and u.deleted_at is null and u.email_confirmed_at is not null;
  if alvo = auth.uid() then raise exception 'Você já é o mestre desta campanha.'; end if;
  if alvo is null then return; end if;
  insert into public.convites_campanha (sala_id, destinatario)
    select sala, alvo where not exists (
      select from public.sala_membros m where m.sala_id = sala and m.jogador = alvo
    )
    on conflict (destinatario, sala_id) do nothing;
end $$;

revoke execute on function public.convidar_amigo(uuid,text) from public, anon;
grant execute on function public.convidar_amigo(uuid,text) to authenticated;
