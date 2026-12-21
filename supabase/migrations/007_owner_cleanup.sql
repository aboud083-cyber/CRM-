begin;
drop trigger if exists sawda_signup on auth.users;
drop function if exists voltane.signup_source();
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
 ), page as (select * from matches order by created_at desc,id limit 20 offset greatest(0,(args->>'offset')::int))
 select jsonb_build_object('total',(select count(*) from matches),
 'accounts',coalesce((select jsonb_agg(to_jsonb(p)-'linkedin' order by created_at desc,id) from page p),'[]'),
 'returning',count(*) filter(where visit_days>=2),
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
commit;
