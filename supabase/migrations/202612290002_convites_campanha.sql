create table public.convites_campanha (
  id uuid primary key default gen_random_uuid(),
  sala_id uuid not null references public.salas(id) on delete cascade,
  destinatario uuid not null references auth.users(id) on delete cascade,
  criado_em timestamptz not null default now(),
  unique (destinatario, sala_id)
);

alter table public.convites_campanha enable row level security;
revoke all on public.convites_campanha from public, anon, authenticated;
grant select on public.convites_campanha to authenticated;
create policy convites_recebidos on public.convites_campanha for select to authenticated
  using (destinatario = (select auth.uid()));

-- A busca de e-mail fica no servidor. O retorno não revela quais contas existem.
create function public.convidar_amigo(sala uuid, email_destino text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  alvo uuid;
begin
  if not exists (select from public.salas s where s.id = sala and s.mestre = auth.uid()) then
    raise exception 'Apenas o mestre pode convidar jogadores.';
  end if;
  select u.id into alvo from auth.users u
    where lower(u.email) = lower(btrim(email_destino)) and u.deleted_at is null
      and u.email_confirmed_at is not null
    limit 1;
  if alvo = auth.uid() then raise exception 'Você já é o mestre desta campanha.'; end if;
  if alvo is null then return; end if;
  insert into public.convites_campanha (sala_id, destinatario)
    select sala, alvo where not exists (
      select from public.sala_membros m where m.sala_id = sala and m.jogador = alvo
    )
    on conflict (destinatario, sala_id) do nothing;
end $$;

create function public.meus_convites()
returns table(id uuid, campanha text, convidado_por text, criado_em timestamptz)
language sql stable security definer set search_path = '' as $$
  select c.id, s.nome, coalesce(nullif(btrim(p.nome),''), 'Mestre #' || left(s.mestre::text, 6)), c.criado_em
    from public.convites_campanha c
    join public.salas s on s.id = c.sala_id
    left join public.perfis p on p.id = s.mestre
    where c.destinatario = auth.uid()
    order by c.criado_em desc, c.id
$$;

create function public.responder_convite(convite_id uuid, aceitar boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  destino uuid;
begin
  delete from public.convites_campanha c
    where c.id = convite_id and c.destinatario = auth.uid()
    returning c.sala_id into destino;
  if not found then raise exception 'Este convite não está mais disponível.'; end if;
  if aceitar then
    insert into public.sala_membros(sala_id, jogador) values(destino, auth.uid()) on conflict do nothing;
  end if;
end $$;

create function public.limpar_convite_ao_entrar() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.convites_campanha where sala_id = new.sala_id and destinatario = new.jogador;
  return new;
end $$;

create trigger limpar_convite_ao_entrar after insert on public.sala_membros
  for each row execute function public.limpar_convite_ao_entrar();
revoke execute on function public.limpar_convite_ao_entrar() from public, anon, authenticated;
revoke execute on function public.convidar_amigo(uuid,text), public.meus_convites(),
  public.responder_convite(uuid,boolean) from public, anon;
grant execute on function public.convidar_amigo(uuid,text), public.meus_convites(),
  public.responder_convite(uuid,boolean) to authenticated;
alter publication supabase_realtime add table public.convites_campanha;
