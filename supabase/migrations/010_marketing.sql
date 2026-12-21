-- Après 009_finance.sql
begin;
create table if not exists voltane.campaigns (
 id uuid primary key default gen_random_uuid(),
 creator uuid not null references auth.users(id) on delete cascade,
 scope text not null,
 title text not null check(length(title) between 1 and 90),
 publisher text not null check(length(publisher) between 1 and 100),
 description text not null check(length(description)<=500),
 steps jsonb not null,
 active boolean not null default true,
 created timestamptz not null default now(),
 received integer not null default 0
);
create table if not exists voltane.inquiries (
 id uuid primary key default gen_random_uuid(),
 campaign uuid not null references voltane.campaigns(id) on delete cascade,
 name text not null check(length(name) between 1 and 100),
 email text not null check(length(email) between 3 and 254),
 message text not null check(length(message)<=1000),
 sent timestamptz not null default now(),
 unique(campaign,email)
);
create index if not exists campaign_scope on voltane.campaigns(scope,creator);
create index if not exists inquiry_dates on voltane.inquiries(campaign,sent);
alter table voltane.campaigns enable row level security;
alter table voltane.inquiries enable row level security;
revoke all on voltane.campaigns,voltane.inquiries from public,anon,authenticated;

create or replace function public.sawda_form(form_id uuid, entry jsonb default null)
returns jsonb language plpgsql security definer set search_path='' as $form$
declare c voltane.campaigns; addr text;
begin
 select * into c from voltane.campaigns where id=form_id and active for update;
 if not found or exists(select from public.sawda_access where account=c.creator and suspended)
 or (c.scope like 'team:%' and not exists(select from voltane.members m where 'team:'||m.team::text=c.scope and m.person=c.creator and m.role='admin'))
 then raise exception 'Formulaire indisponible'; end if;
 if entry is null then
 return jsonb_build_object('title',c.title,'publisher',c.publisher,'description',c.description);
 end if;
 if coalesce(entry->>'website','')<>'' then return '{}'::jsonb;end if;
 addr:=lower(trim(entry->>'email'));
 if jsonb_typeof(entry->'message') is distinct from 'string' or trim(entry->>'message')=''
 or jsonb_typeof(entry->'name') is distinct from 'string' or jsonb_typeof(entry->'email') is distinct from 'string'
 or entry->'consent' is distinct from 'true'::jsonb or coalesce(trim(entry->>'name'),'')=''
 or coalesce(addr,'') !~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$'
 or length(addr)>254 or length(entry->>'name')>100 or length(entry->>'message')>1000
 then raise exception 'Données invalides';end if;
 if (select count(*) from voltane.inquiries where campaign=c.id and sent>now()-interval '1 hour')>=50
 or (select count(*) from voltane.inquiries where campaign=c.id)>=500
 then raise exception 'Limite atteinte';end if;
 insert into voltane.inquiries(campaign,name,email,message)
 values(c.id,trim(entry->>'name'),addr,trim(coalesce(entry->>'message','')))
 on conflict(campaign,email) do nothing;
 if found then update voltane.campaigns set received=received+1 where id=c.id;end if;
 return '{}'::jsonb;
end $form$;

create or replace function public.sawda_marketing(op text, workspace text, args jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' as $manage$
declare me uuid:=auth.uid(); c voltane.campaigns; shared boolean:=workspace like 'team:%';
begin
 if not voltane.enabled() or workspace is null then raise exception 'Accès refusé';end if;
 if shared then
 if not exists(select from voltane.members where team=substr(workspace,6)::uuid and person=me and role='admin')
 then raise exception 'Administration requise';end if;
 elsif workspace !~ '^private:[0-9]{1,6}$' then raise exception 'Espace invalide';end if;
 if op='create' then
 if jsonb_typeof(args->'steps') is distinct from 'array' or jsonb_array_length(args->'steps')>5
 or exists(select from jsonb_array_elements(args->'steps') x where jsonb_typeof(x->'action') is distinct from 'string'
 or length(trim(x->>'action')) not between 1 and 80 or jsonb_typeof(x->'delay') is distinct from 'number'
 or (x->>'delay') !~ '^[0-9]{1,3}$' or (x->>'delay')::int>365)
 then raise exception 'Séquence invalide';end if;
 insert into voltane.campaigns(creator,scope,title,publisher,description,steps)
 values(me,workspace,trim(args->>'title'),trim(args->>'publisher'),trim(coalesce(args->>'description','')),args->'steps');
 elsif op in ('toggle','dismiss','delete') then
 select * into c from voltane.campaigns where id=(args->>'id')::uuid and scope=workspace and (shared or creator=me) for update;
 if not found then raise exception 'Campagne introuvable';end if;
 if op='toggle' then update voltane.campaigns set active=(args->>'active')::boolean,creator=me where id=c.id;
 elsif op='delete' then
 if c.active then raise exception 'Suspendre avant suppression';end if;
 delete from voltane.campaigns where id=c.id;
 else delete from voltane.inquiries where campaign=c.id and id=(args->>'lead')::uuid;end if;
 elsif op is distinct from 'list' then raise exception 'Action inconnue';end if;
 return coalesce((select jsonb_agg((to_jsonb(f)-'creator'-'scope')||jsonb_build_object('inbox',
 coalesce((select jsonb_agg(to_jsonb(i) order by sent desc) from voltane.inquiries i where i.campaign=f.id),'[]')) order by f.created desc)
 from voltane.campaigns f where f.scope=workspace and (shared or f.creator=me)),'[]');
end $manage$;
revoke all on function public.sawda_form(uuid,jsonb),public.sawda_marketing(text,text,jsonb) from public,anon,authenticated;
grant execute on function public.sawda_form(uuid,jsonb) to anon,authenticated;
grant execute on function public.sawda_marketing(text,text,jsonb) to authenticated;
commit;
