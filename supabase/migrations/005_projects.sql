-- Accès projet et tâches. Après 002_teams.sql.
begin;
alter table voltane.members drop constraint if exists members_role_check,
 add constraint members_role_check check(role in ('admin','manager','agent','developer','reader'));
alter table voltane.invites drop constraint if exists invites_role_check,
 add constraint invites_role_check check(role in ('admin','manager','agent','developer','reader'));

-- Aucune donnée commerciale, identité de collègue ou pièce jointe dans cette vue.
create or replace function voltane.developer_view(doc jsonb, me uuid)
returns jsonb language sql stable set search_path='' as $view$
 select jsonb_build_object('name',doc->'name','zone',doc->'zone','currency',doc->'currency',
 'weights',doc->'weights','stages',doc->'stages','rows',coalesce(jsonb_agg(
 case when r->>'kind'='Dossiers' then jsonb_build_object(
 'kind','Dossiers','id',r->'id','name',r->'name','stage',r->'stage','history','[]'::jsonb)
 else r - array['bills','amount','email','phone','wonOn','lostOn'] end
 ),'[]'))
 from jsonb_array_elements(doc->'rows') r
 where (r->>'kind'='Dossiers' and not coalesce((r->>'archived')::boolean,false))
 or (r->>'kind'='Tâches' and r->>'owner'=me::text);
$view$;
revoke all on function voltane.developer_view(jsonb,uuid) from public,anon,authenticated;

create or replace function public.voltane_team(op text, args jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 me uuid:=auth.uid(); mail text; tid uuid:=(args->>'team')::uuid;
 access_role text; target uuid; doc0 jsonb; incoming jsonb; rev0 bigint;
 roster jsonb; items jsonb; addr text:=lower(trim(args->>'email'));
 invitation voltane.invites%rowtype;
begin
 select lower(email) into mail from auth.users where id=me and email_confirmed_at is not null;
 if nullif(mail,'') is null then raise exception 'Adresse vérifiée requise'; end if;
 if op='list' then
 return jsonb_build_object('teams',coalesce((
 select jsonb_agg(jsonb_build_object('id',t.id,'name',t.doc->>'name','role',m.role,'rev',t.rev) order by t.doc->>'name')
 from voltane.members m join voltane.teams t on t.id=m.team where m.person=me),'[]'),
 'invites',coalesce((select jsonb_agg(jsonb_build_object('id',i.id,'name',t.doc->>'name','role',i.role,'expires',i.expires))
 from voltane.invites i join voltane.teams t on t.id=i.team where i.email=mail and i.expires>now()),'[]'));
 end if;
 if op='create' then
 incoming:=args->'doc';
 if jsonb_typeof(incoming->'rows') is distinct from 'array' or coalesce(trim(incoming->>'name'),'')='' then raise exception 'Espace invalide'; end if;
 -- Les anciennes attributions privées ne donnent jamais accès à un compte.
 select coalesce(jsonb_agg(r||jsonb_build_object('owner',me)),'[]') into items from jsonb_array_elements(incoming->'rows') r;
 insert into voltane.teams(doc) values(jsonb_set(incoming,'{rows}',items)) returning id into tid;
 insert into voltane.members values(tid,me,'admin');
 elsif op='accept' or op='decline' then
 select team into tid from voltane.invites where id=(args->>'id')::uuid and email=mail;
 perform 1 from voltane.teams where id=tid for update;
 delete from voltane.invites where id=(args->>'id')::uuid and email=mail and expires>clock_timestamp() returning * into invitation;
 if not found then raise exception 'Invitation invalide ou expirée'; end if;
 if op='accept' then insert into voltane.members values(tid,me,invitation.role); end if;
 insert into voltane.audit values(tid,me,op,invitation.role,now());
 if op='decline' then return '{}'::jsonb; end if;
 end if;
 select t.doc,t.rev into doc0,rev0 from voltane.teams t where t.id=tid for update;
 select role into access_role from voltane.members where team=tid and person=me;
 if access_role is null then raise exception 'Accès refusé'; end if;

 if op in ('invite','cancel','role','remove') then
 if access_role<>'admin' then raise exception 'Administration requise'; end if;
 if op='invite' then
 if addr is null or addr !~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$' or exists(
 select 1 from voltane.members m join auth.users u on u.id=m.person where m.team=tid and lower(u.email)=addr)
 then raise exception 'Adresse invalide ou membre existant'; end if;
 insert into voltane.invites(team,email,role) values(tid,addr,args->>'role')
 on conflict(team,email) do update set id=excluded.id,role=excluded.role,expires=excluded.expires;
 elsif op='cancel' then
 delete from voltane.invites where team=tid and id=(args->>'id')::uuid;
 else
 target:=(args->>'id')::uuid;
 if target=me then raise exception 'Modification de son propre rôle interdite'; end if;
 if op='remove' then
 delete from voltane.members where team=tid and person=target;
 else
 update voltane.members set role=args->>'role' where team=tid and person=target;
 end if;
 if not found then raise exception 'Membre introuvable'; end if;
 if op='remove' or args->>'role'='reader' then
 select coalesce(jsonb_agg(case when r->>'owner'=target::text then r||jsonb_build_object('owner',me) else r end),'[]') into items from jsonb_array_elements(doc0->'rows') r;
 doc0:=jsonb_set(doc0,'{rows}',items);
 end if;
 end if;
 insert into voltane.audit values(tid,me,op,concat_ws(' ',args->>'id',addr,args->>'role'),now());
 elsif op='save' then
 if access_role='reader' then raise exception 'Lecture seule'; end if;
 if (args->>'rev')::bigint is distinct from rev0 then raise exception 'Modification concurrente. Actualisez la page.'; end if;
 incoming:=args->'doc';
 if jsonb_typeof(incoming->'rows') is distinct from 'array' or coalesce(trim(incoming->>'name'),'')='' then raise exception 'Données invalides'; end if;
 if access_role='developer' then
 if incoming-'rows' is distinct from voltane.developer_view(doc0,me)-'rows'
 then raise exception 'Configuration interdite'; end if;
 -- Les projets sont en lecture seule. La fusion conserve les autres lignes sous verrou.
 if exists (
 select 1 from jsonb_array_elements(incoming->'rows') r
 where r->>'kind' is distinct from 'Dossiers' and (
 r->>'kind' is distinct from 'Tâches' or r->>'owner' is distinct from me::text
 or r ?| array['amount','bills','wonOn','lostOn']
 or (nullif(r->>'link','') is not null and not exists(
 select 1 from jsonb_array_elements(doc0->'rows') p
 where p->>'id'=r->>'link' and
 ((p->>'kind'='Dossiers' and not coalesce((p->>'archived')::boolean,false))
 or exists(select 1 from jsonb_array_elements(doc0->'rows') old
 where old->>'id'=r->>'id' and old->>'link'=r->>'link' and old->>'owner'=me::text))))))
 then raise exception 'Tâche interdite'; end if;
 select coalesce(jsonb_agg(x),'[]') into items from (
 select r x from jsonb_array_elements(doc0->'rows') r where r->>'kind'<>'Tâches' or r->>'owner'<>me::text
 union all
 select r||coalesce((select old - array['name','id','kind','owner','link','created','tag','due','time','done','archived','history','high','blocked','trigger']
 from jsonb_array_elements(doc0->'rows') old where old->>'id'=r->>'id' and old->>'kind'='Tâches' and old->>'owner'=me::text),'{}')
 from jsonb_array_elements(incoming->'rows') r where r->>'kind'='Tâches'
 ) merged;
 incoming:=jsonb_set(doc0,'{rows}',items);
 end if;
 if access_role<>'admin' and (incoming-'rows') is distinct from (doc0-'rows') then raise exception 'Configuration réservée aux administrateurs'; end if;
 if access_role='agent' then
 if exists(select 1 from jsonb_array_elements(incoming->'rows') r where r->>'owner' is distinct from me::text) then raise exception 'Réaffectation interdite'; end if;
 select coalesce(jsonb_agg(r),'[]') into items from jsonb_array_elements(doc0->'rows') r where r->>'owner'<>me::text;
 incoming:=jsonb_set(incoming,'{rows}',(incoming->'rows')||items);
 end if;
 if exists(select 1 from jsonb_array_elements(incoming->'rows') r where jsonb_typeof(r->'id') is distinct from 'string' or jsonb_typeof(r->'name') is distinct from 'string' or jsonb_typeof(r->'history') is distinct from 'array') then raise exception 'Fiche invalide';end if;
 if exists(select 1 from jsonb_array_elements(incoming->'rows') r group by r->>'id' having count(*)>1 or coalesce(r->>'id','')='')
 or exists(select r->>'id' from jsonb_array_elements(doc0->'rows') r except select x->>'id' from jsonb_array_elements(incoming->'rows') x)
 then raise exception 'Identifiant invalide ou suppression interdite'; end if;
 doc0:=incoming;
 elsif op not in ('create','accept','load') or op is null then raise exception 'Action inconnue';
 end if;

 if op in ('save','role','remove','accept','create') then
 -- Les données saisies par un membre sont affichées aux autres utilisateurs.
 if jsonb_typeof(doc0->'stages') is distinct from 'array' or jsonb_array_length(doc0->'stages')<3
 or jsonb_typeof(doc0->'weights') is distinct from 'array'
 or coalesce(doc0->>'currency','') !~ '^[A-Z]{3}$'
 or not exists(select 1 from pg_catalog.pg_timezone_names where name=doc0->>'zone')
 or jsonb_typeof(doc0->'name') is distinct from 'string'
 or exists(select 1 from jsonb_array_elements(doc0->'stages') z where jsonb_typeof(z)<>'string')
 then raise exception 'Configuration invalide';end if;
 if exists(select 1 from jsonb_array_elements(doc0->'rows') r where
 jsonb_typeof(r->'history') is distinct from 'array' or jsonb_typeof(r->'name') is distinct from 'string'
 or jsonb_typeof(r->'id') is distinct from 'string'
 or exists(select 1 from jsonb_each(r) f where f.key in ('email','link','phone','tag','time','wonOn','due','created','trigger') and jsonb_typeof(f.value)<>'string')
 or exists(select 1 from jsonb_array_elements(r->'history') h where jsonb_typeof(h->'type') is distinct from 'string' or jsonb_typeof(h->'date') is distinct from 'string' or jsonb_typeof(h->'text') is distinct from 'string')
 or (r?'amount' and jsonb_typeof(r->'amount')<>'number')
 or (r?'stage' and jsonb_typeof(r->'stage')<>'number'))
 then raise exception 'Format de fiche invalide';end if;
 if exists(
 with records as (select r->>'id' id,r->>'owner' owner,r->>'kind' kind,nullif(r->>'link','') link from jsonb_array_elements(doc0->'rows') r)
 select 1 from records r left join records p on p.id=r.link
 left join voltane.members m on m.team=tid and m.person::text=r.owner
 where m.role is null or m.role='reader' or r.kind is null or r.kind not in ('Contacts','Organisations','Dossiers','Tâches')
 or (r.link is not null and (p.id is null or r.kind='Organisations'
 or (r.kind='Contacts' and p.kind<>'Organisations')
 or (r.kind='Dossiers' and p.kind not in ('Contacts','Organisations')) or p.kind='Tâches'
 or (m.role='agent' and p.owner<>r.owner))))
 then raise exception 'Attribution incompatible. Affectez aussi les fiches liées au collaborateur.'; end if;
 update voltane.teams set doc=doc0,rev=rev+1 where id=tid returning rev into rev0;
 end if;
 if access_role='agent' then
 select coalesce(jsonb_agg(r),'[]') into items from jsonb_array_elements(doc0->'rows') r where r->>'owner'=me::text;
 doc0:=jsonb_set(doc0,'{rows}',items);
 end if;
 if access_role='developer' then doc0:=voltane.developer_view(doc0,me); end if;
 select jsonb_agg(jsonb_build_object('id',m.person,'email',u.email,'role',m.role) order by u.email)
 into roster from voltane.members m join auth.users u on u.id=m.person
 where m.team=tid and (m.person=me or access_role in ('admin','manager'));
 return jsonb_build_object('id',tid,'rev',rev0,'role',access_role,'doc',doc0,'members',roster,
 'pending',case when access_role='admin' then coalesce((select jsonb_agg(jsonb_build_object('id',id,'email',email,'expires',expires,'role',role)) from voltane.invites where team=tid and expires>now()),'[]') else '[]'::jsonb end);
end $$;
revoke all on function public.voltane_team(text,jsonb) from public, anon;
grant execute on function public.voltane_team(text,jsonb) to authenticated;
commit;
