begin;
create table if not exists public.rn_marca (
 id integer primary key check (id=1),
 logo text check (length(logo)<=180000)
);
alter table public.rn_marca enable row level security;
revoke all on public.rn_marca from public,anon,authenticated;
grant select (id,logo) on public.rn_marca to anon,authenticated;
grant update (logo) on public.rn_marca to authenticated;
drop policy if exists ver_logo on public.rn_marca;
drop policy if exists editar_logo on public.rn_marca;
create policy ver_logo on public.rn_marca for select to anon,authenticated using (true);
create policy editar_logo on public.rn_marca for update to authenticated
 using (exists(select 1 from public.rn_acesso where usuario=(select auth.uid())))
 with check (exists(select 1 from public.rn_acesso where usuario=(select auth.uid())));
insert into public.rn_marca(id) values(1) on conflict do nothing;

create table if not exists public.rn_impressao (
 id integer primary key check (id=1),
 imagem text check (length(imagem)<=180000),
 intensidade integer not null default 10 check (intensidade between 3 and 30)
);
alter table public.rn_impressao enable row level security;
revoke all on public.rn_impressao from public,anon,authenticated;
grant select on public.rn_impressao to authenticated;
grant update (imagem,intensidade) on public.rn_impressao to authenticated;
drop policy if exists equipe_impressao on public.rn_impressao;
create policy equipe_impressao on public.rn_impressao for all to authenticated
 using (exists(select 1 from public.rn_acesso where usuario=(select auth.uid())))
 with check (exists(select 1 from public.rn_acesso where usuario=(select auth.uid())));
insert into public.rn_impressao(id) values(1) on conflict do nothing;
notify pgrst, 'reload schema';
commit;