-- sawda CRM V8 · environnement de test uniquement
begin;
create table if not exists public.sawda_access (
 account uuid primary key references auth.users(id) on delete cascade,
 legacy boolean not null default false,
 owner_access boolean not null default false,
 customer text unique,
 plan text check (plan in ('Starter','Pro','Business')),
 yearly boolean not null default false,
 paid_until timestamptz,
 ending boolean not null default false
);
alter table public.sawda_access enable row level security;
revoke all on public.sawda_access from public,anon,authenticated;
grant select,insert,update on public.sawda_access to service_role;
-- Conserver uniquement les comptes présents à la première installation.
create table if not exists voltane.launch (singleton boolean primary key check(singleton), installed timestamptz not null default now());
revoke all on voltane.launch from public,anon,authenticated;
with first_run as (
 insert into voltane.launch(singleton) values(true) on conflict do nothing returning singleton
)
insert into public.sawda_access(account,legacy)
select u.id,true from auth.users u cross join first_run where u.email_confirmed_at is not null
on conflict(account) do nothing;

create or replace function public.sawda_status() returns jsonb
language plpgsql security definer set search_path='' as $status$
declare
 me uuid:=auth.uid();
 record_access public.sawda_access%rowtype;
 deadline timestamptz;
 stats jsonb;
begin
 select email_confirmed_at+interval '336 hours' into deadline from auth.users where id=me;
 if deadline is null then raise exception 'Adresse vérifiée requise'; end if;
 select * into record_access from public.sawda_access where account=me;
 if record_access.owner_access then
 select jsonb_build_object(
 'users',count(*),
 'newUsers',count(*) filter(where u.email_confirmed_at>now()-interval '30 days'),
 'trial',count(*) filter(where not coalesce(a.legacy or a.owner_access or a.paid_until>now(),false) and u.email_confirmed_at+interval '336 hours'>now()),
 'expired',count(*) filter(where not coalesce(a.legacy or a.owner_access or a.paid_until>now(),false) and u.email_confirmed_at+interval '336 hours'<=now()),
 'active',count(*) filter(where a.paid_until>now()),
 'monthly',coalesce(sum((case a.plan when 'Starter' then 9 when 'Pro' then 19 when 'Business' then 49 else 0 end) * (case when a.yearly then 10.0/12 else 1 end)) filter(where a.paid_until>now() and not a.ending),0)
 ) into stats from auth.users u left join public.sawda_access a on a.account=u.id where u.email_confirmed_at is not null;
 end if;
 return jsonb_build_object('days',greatest(0,ceil(extract(epoch from (deadline-now()))/86400)),
 'legacy',coalesce(record_access.legacy or record_access.owner_access,false),
 'plan',case when record_access.paid_until>now() then record_access.plan end,
 'until',record_access.paid_until,'yearly',record_access.yearly,'ending',record_access.ending,
 'linked',record_access.customer is not null,'stats',stats);
end;
$status$;
revoke all on function public.sawda_status() from public,anon;
grant execute on function public.sawda_status() to authenticated;
-- Laisser la lecture disponible, mais contrôler les écritures même via l'API.
create or replace function voltane.check_trial() returns trigger
language plpgsql security definer set search_path='' as $guard$
declare me uuid:=auth.uid();
begin
 if me is not null and not exists(
   select 1 from auth.users u left join public.sawda_access a on a.account=u.id
   where u.id=me and u.email_confirmed_at is not null
   and (a.owner_access or a.legacy or a.paid_until>now()
        or u.email_confirmed_at+interval '336 hours'>now())
 ) then raise exception 'Essai terminé. Ouvrez Abonnement.'; end if;
 return new;
end;
$guard$;
revoke all on function voltane.check_trial() from public,anon,authenticated;
drop trigger if exists sawda_trial on public.private_crm;
create trigger sawda_trial before insert or update on public.private_crm
for each row execute function voltane.check_trial();
drop trigger if exists sawda_trial on voltane.teams;
create trigger sawda_trial before insert or update on voltane.teams
for each row execute function voltane.check_trial();
commit;
