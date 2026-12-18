-- Après 005_projects.sql
begin;
alter table public.sawda_access
 add column if not exists suspended boolean not null default false,
 add column if not exists trial_until timestamptz,
 add column if not exists gift_until timestamptz,
 add column if not exists linkedin boolean not null default false,
 add column if not exists last_seen timestamptz,
 add column if not exists visit_days int not null default 0;

create table if not exists voltane.feedback(
 id uuid primary key default gen_random_uuid(),
 account uuid not null references auth.users on delete cascade,
 message text not null check(length(message) between 1 and 2000),
 sent timestamptz not null default now(), handled boolean not null default false
);
revoke all on voltane.feedback from public,anon,authenticated;
create index if not exists feedback_sender on voltane.feedback(account,sent);

-- Attribution indicative figée à la création du compte.
create or replace function voltane.signup_source() returns trigger
language plpgsql security definer set search_path='' as $source$
begin
 if new.raw_user_meta_data->>'signup_source'='linkedin' then
 insert into public.sawda_access(account,linkedin) values(new.id,true)
 on conflict(account) do update set linkedin=true;
 end if;
 return new;
end $source$;
revoke all on function voltane.signup_source() from public,anon,authenticated;
drop trigger if exists sawda_signup on auth.users;
create trigger sawda_signup after insert on auth.users for each row execute function voltane.signup_source();

create or replace function voltane.enabled() returns boolean
language sql stable security definer set search_path='' as $enabled$
 select auth.uid() is not null and not exists(
 select from public.sawda_access where account=auth.uid() and suspended);
$enabled$;
revoke all on function voltane.enabled() from public,anon;
grant execute on function voltane.enabled() to authenticated;
drop policy if exists sawda_enabled on public.private_crm;
create policy sawda_enabled on public.private_crm as restrictive for all to authenticated
 using (voltane.enabled()) with check (voltane.enabled());
drop policy if exists sawda_enabled on storage.objects;
create policy sawda_enabled on storage.objects as restrictive for all to authenticated
 using (bucket_id<>'voltane-v7' or voltane.enabled())
 with check (bucket_id<>'voltane-v7' or voltane.enabled());

-- Conserver les contrôles par rôle de 005 dans le schéma privé.
do $move$
begin
 if to_regprocedure('voltane.voltane_team(text,jsonb)') is null then
 alter function public.voltane_team(text,jsonb) set schema voltane;
 end if;
end $move$;
revoke all on function voltane.voltane_team(text,jsonb) from public,anon,authenticated;
create or replace function public.voltane_team(op text,args jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' as $team$
begin
 if not voltane.enabled() then raise exception 'Accès suspendu'; end if;
 return voltane.voltane_team(op,args);
end $team$;

create or replace function voltane.check_trial() returns trigger
language plpgsql security definer set search_path='' as $guard$
begin
 if auth.uid() is not null and not exists(
 select from auth.users u left join public.sawda_access a on a.account=u.id
 where u.id=auth.uid() and u.email_confirmed_at is not null and not coalesce(a.suspended,false)
 and (a.owner_access or a.legacy or a.paid_until>now() or a.gift_until>now()
 or greatest(a.trial_until,u.email_confirmed_at+interval '336 hours')>now()))
 then raise exception 'Accès indisponible'; end if;
 return new;
end $guard$;

create or replace view voltane.accounts as
select u.id,u.email,u.created_at,u.last_sign_in_at,u.email_confirmed_at,
 coalesce(a.linkedin,false) linkedin,a.last_seen,a.visit_days,a.gift_until,a.paid_until,a.plan,a.ending,a.yearly,
 greatest(a.trial_until,u.email_confirmed_at+interval '336 hours') deadline,
 case when a.owner_access then 'Propriétaire'
 when a.suspended then 'Suspendu'
 when u.email_confirmed_at is null then 'Non confirmé'
 when a.paid_until>now() then 'Abonné'
 when a.legacy then 'Permanent'
 when a.gift_until>now() then 'Offert'
 when greatest(a.trial_until,u.email_confirmed_at+interval '336 hours')>now() then 'Essai'
 else 'Expiré' end state
from auth.users u left join public.sawda_access a on a.account=u.id;
revoke all on voltane.accounts from public,anon,authenticated;

create or replace function public.sawda_status() returns jsonb
language plpgsql security definer set search_path='' as $status$
declare a public.sawda_access%rowtype; deadline timestamptz; stats jsonb;
begin
 select email_confirmed_at+interval '336 hours' into deadline from auth.users where id=auth.uid();
 if deadline is null then raise exception 'Adresse vérifiée requise'; end if;
 select * into a from public.sawda_access where account=auth.uid();
 if a.suspended then return '{"suspended":true}'::jsonb; end if;
 deadline:=greatest(deadline,a.trial_until);
 if a.owner_access then
 select jsonb_build_object('users',count(*),
 'newUsers',count(*) filter(where email_confirmed_at>now()-interval '30 days'),
 'trial',count(*) filter(where state='Essai'),'expired',count(*) filter(where state='Expiré'),
 'active',count(*) filter(where paid_until>now()),
 'monthly',coalesce(sum((case plan when 'Starter' then 9 when 'Pro' then 19 when 'Business' then 49 else 0 end)
 * (case when yearly then 10.0/12 else 1 end)) filter(where paid_until>now() and not ending),0))
 into stats from voltane.accounts where email_confirmed_at is not null;
 end if;
 return jsonb_build_object('days',greatest(0,ceil(extract(epoch from (deadline-now()))/86400)),
 'legacy',coalesce(a.legacy or a.owner_access,false),
 'gift',case when a.gift_until>now() then a.gift_until end,
 'plan',case when a.paid_until>now() then a.plan end,'until',a.paid_until,
 'yearly',a.yearly,'ending',a.ending,'linked',a.customer is not null,'stats',stats);
end $status$;

create or replace function public.sawda_portal(op text,args jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' as $portal$
declare me uuid:=auth.uid(); target uuid; n int; msg text; result jsonb;
begin
 if not voltane.enabled() or not exists(select from auth.users where id=me and email_confirmed_at is not null)
 then raise exception 'Accès refusé'; end if;
 if op='visit' then
 insert into public.sawda_access as a(account,last_seen,visit_days) values(me,now(),1)
 on conflict(account) do update set last_seen=now(),
 visit_days=a.visit_days+case when (a.last_seen at time zone 'UTC')::date is distinct from (now() at time zone 'UTC')::date then 1 else 0 end
 where a.last_seen is null or a.last_seen<now()-interval '5 minutes';
 return '{}'::jsonb;
 elsif op='feedback' then
 msg:=trim(args->>'message');
 if coalesce(length(msg),0) not between 1 and 2000 then raise exception 'Message invalide'; end if;
 perform pg_advisory_xact_lock(hashtext(me::text));
 if (select count(*) from voltane.feedback where account=me and sent>now()-interval '1 hour')>=5
 then raise exception 'Limite de cinq retours par heure'; end if;
 insert into voltane.feedback(account,message) values(me,msg);
 return '{}'::jsonb;
 end if;
 if not exists(select from public.sawda_access where account=me and owner_access and not suspended)
 then raise exception 'Propriétaire requis'; end if;
 if op='list' then
 with matches as (
 select * from voltane.accounts where
 strpos(lower(coalesce(email,'')),lower(coalesce(args->>'search','')))>0
 and (coalesce(args->>'state','')='' or state=args->>'state')
 and (not coalesce((args->>'linkedin')::boolean,false) or linkedin)
 ), page as (select * from matches order by created_at desc,id limit 20 offset greatest(0,(args->>'offset')::int))
 select jsonb_build_object('total',(select count(*) from matches),
 'accounts',coalesce((select jsonb_agg(to_jsonb(p) order by created_at desc,id) from page p),'[]'),
 'linkedin',count(*) filter(where linkedin),'returning',count(*) filter(where visit_days>=2),
 'week',count(*) filter(where last_seen>now()-interval '7 days'),
 'pending',(select count(*) from voltane.feedback where not handled))
 into result from voltane.accounts;
 return result;
 elsif op='messages' then
 select jsonb_build_object('items',coalesce(jsonb_agg(to_jsonb(m) order by handled,sent desc),'[]')) into result
 from (select f.id,u.email,f.message,f.sent,f.handled from voltane.feedback f join auth.users u on u.id=f.account
 order by handled,sent desc,id limit 21 offset greatest(0,(args->>'offset')::int)) m;
 return result;
 elsif op='handle' then
 update voltane.feedback set handled=(args->>'handled')::boolean where id=(args->>'id')::uuid;
 if not found then raise exception 'Retour introuvable'; end if;
 return '{}'::jsonb;
 end if;
 target:=(args->>'id')::uuid;
 if target is null or target=me or not exists(select from auth.users where id=target)
 then raise exception 'Compte invalide'; end if;
 insert into public.sawda_access(account) values(target) on conflict do nothing;
 perform 1 from public.sawda_access where account=target and not owner_access for update;
 if not found then raise exception 'Compte protégé'; end if;
 if op in ('suspend','resume') then
 update public.sawda_access set suspended=(op='suspend') where account=target;
 elsif op in ('extend','gift') then
 n:=(args->>'days')::int;
 if n is null or n not between 1 and 365 then raise exception 'Durée invalide'; end if;
 if not exists(select from voltane.accounts where id=target and (state in ('Essai','Expiré') or (op='gift' and state='Offert')))
 then raise exception 'Accès incompatible'; end if;
 if op='extend' then
 update public.sawda_access set trial_until=greatest(now(),trial_until,
 (select email_confirmed_at from auth.users where id=target)+interval '336 hours')+n*interval '24 hours' where account=target;
 else
 update public.sawda_access set gift_until=greatest(now(),gift_until,
 (select deadline from voltane.accounts where id=target))+n*interval '24 hours' where account=target;
 end if;
 else raise exception 'Action inconnue'; end if;
 insert into voltane.audit values(null,me,op,concat_ws(' ',target::text,n),now());
 return '{}'::jsonb;
end $portal$;
revoke all on function public.voltane_team(text,jsonb),public.sawda_status(),public.sawda_portal(text,jsonb) from public,anon;
grant execute on function public.voltane_team(text,jsonb),public.sawda_status(),public.sawda_portal(text,jsonb) to authenticated;
commit;
