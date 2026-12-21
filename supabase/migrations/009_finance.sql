-- Après 008_planning.sql
begin;
do $check$
begin
 perform passcode from voltane.invites limit 0;
end $check$;

create or replace function voltane.finance_event(h jsonb)
returns boolean language sql immutable set search_path='' as $$
 select coalesce(h->>'type' in ('PDF','Paiement'),false)
     or strpos(coalesce(h->>'text',''),'Montant · ')>0
$$;
revoke all on function voltane.finance_event(jsonb) from public,anon,authenticated;

create or replace function public.voltane_team(op text,args jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' as $team$
declare
 result jsonb;
 saved jsonb;
 items jsonb;
 member_role text;
begin
 if not voltane.enabled() then raise exception 'Accès suspendu'; end if;

 if op='save' then
  -- Same team lock as 008, before reading role and restoring hidden fields.
  select t.doc into saved from voltane.teams t
  where t.id=(args->>'team')::uuid and exists (
   select 1 from voltane.members m where m.team=t.id and m.person=auth.uid()
  ) for update;
  select role into member_role from voltane.members
   where team=(args->>'team')::uuid and person=auth.uid();
  if saved is null or member_role is null then raise exception 'Accès refusé'; end if;
  if member_role in ('agent','developer') then
   if jsonb_typeof(args#>'{doc,rows}') is distinct from 'array' then
    raise exception 'Données invalides';
   end if;
   if member_role='agent' then
    if (args->'doc') ?| array['goals','targets','bigDeal'] then
     raise exception 'Objectifs réservés aux responsables';
    end if;
    args:=jsonb_set(args,'{doc}',(args->'doc') || coalesce((
     select jsonb_object_agg(key,value) from jsonb_each(saved)
     where key in ('goals','targets','bigDeal')
    ),'{}'));
   end if;
   if exists (
    select 1 from jsonb_array_elements(args#>'{doc,rows}') r
    where r ?| array['amount','bills'] or exists (
     select 1 from jsonb_array_elements(r->'history') h where voltane.finance_event(h)
    )
   ) then raise exception 'Données financières réservées aux responsables'; end if;

   -- 008 already restores protected developer fields. Restore only owned records.
   with originals as (
    select x from jsonb_array_elements(saved->'rows') x
    where x->>'owner'=auth.uid()::text
      and (member_role='agent' or x->>'kind'='Tâches')
   )
   select coalesce(jsonb_agg(
    jsonb_set(r,'{history}',(r->'history') || coalesce((
      select jsonb_agg(h order by n)
      from jsonb_array_elements(x->'history') with ordinality as events(h,n)
      where voltane.finance_event(h)
    ),'[]'))
    || case when member_role='agent' and x ? 'amount' then jsonb_build_object('amount',x->'amount') else '{}'::jsonb end
    || case when member_role='agent' and x ? 'bills' then jsonb_build_object('bills',x->'bills') else '{}'::jsonb end
    order by pos),'[]') into items
   from jsonb_array_elements(args#>'{doc,rows}') with ordinality as incoming(r,pos)
   left join originals on x->>'id'=r->>'id' and x->>'kind'=r->>'kind';
   if exists (
    select 1 from jsonb_array_elements(saved->'rows') x
    join jsonb_array_elements(items) r on r->>'id'=x->>'id'
    where r->>'kind' is distinct from x->>'kind'
   ) then raise exception 'Type de fiche incompatible'; end if;
   args:=jsonb_set(args,'{doc,rows}',items);
  end if;
 end if;

 result:=voltane.voltane_team(op,args);
 if result->>'role' in ('agent','reader','developer') then
  select coalesce(jsonb_agg(
   jsonb_set(r-array['amount','bills'],'{history}',coalesce((
    select jsonb_agg(h order by n)
    from jsonb_array_elements(r->'history') with ordinality as events(h,n)
    where not voltane.finance_event(h)
   ),'[]')) order by pos),'[]') into items
  from jsonb_array_elements(result#>'{doc,rows}') with ordinality as records(r,pos);
  result:=jsonb_set(result,'{doc}',jsonb_set((result->'doc')-array['goals','targets','bigDeal'],'{rows}',items));
 end if;
 return result;
end $team$;
revoke all on function public.voltane_team(text,jsonb) from public,anon;
grant execute on function public.voltane_team(text,jsonb) to authenticated;
commit;
